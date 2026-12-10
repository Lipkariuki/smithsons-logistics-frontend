import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../utils/axiosAuth";

export default function UserPhoneVerification() {
  const { pathname } = useLocation();
  const authenticatedPage = /^\/(admin|partner|driver)(\/|$)/.test(pathname);
  const [status, setStatus] = useState(null);
  const [claim, setClaim] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(null);
  const pending = useRef(false);
  const claimedId = useRef(null);
  const viewGeneration = useRef(0);
  useEffect(() => {
    ++viewGeneration.current;
    if (!authenticatedPage) { setStatus(null); setClaim(null); setCode(""); setComplete(null); claimedId.current = null; return; }
    let active = true;
    let timer;
    async function load() {
      try {
        const { data } = await api.get("/auth/phone-verification/status");
        if (!active) return;
        setStatus(data);
        if (!data.enabled || data.phone_verified) clearInterval(timer);
        if (data.challenge_id && claimedId.current && data.challenge_id !== claimedId.current) {
          setClaim(null); setCode(""); claimedId.current = null;
        }
      } catch { /* Optional rollout feature; existing pages retain their own errors. */ }
    }
    load();
    timer = setInterval(load, 15000);
    window.addEventListener("focus", load);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", load); };
  }, [authenticatedPage, pathname]);
  async function run(work) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { await work(); }
    catch (e) { setError(e.response?.data?.detail || "Unable to verify your phone. Please try again."); }
    finally { pending.current = false; setBusy(false); }
  }
  function enterCode() {
    return run(async () => {
      const generation = viewGeneration.current;
      const { data } = await api.post("/auth/phone-verification/claim", { challenge_id: status.challenge_id });
      if (generation !== viewGeneration.current) return;
      claimedId.current = data.challenge_id; setClaim(data); setCode("");
    });
  }
  function verify(e) {
    e.preventDefault();
    return run(async () => {
      const generation = viewGeneration.current;
      const { data } = await api.post("/auth/phone-verification/verify", {
        challenge_id: claim.challenge_id, browser_token: claim.browser_token, code
      });
      if (generation !== viewGeneration.current) return;
      setComplete(data); setClaim(null); setCode(""); claimedId.current = null;
      setStatus({ enabled: true, phone_verified: true });
    });
  }
  if (!authenticatedPage || !status?.enabled || (!complete && (status.phone_verified || !status.next_resend_at))) return null;
  return <section className="app-card mx-4 my-3 p-4 space-y-3" aria-label="Verify your registered phone">
    <h2 className="app-section-title">Verify your phone</h2>
    {complete ? <>
      <p role="status">Phone verified. Recovery becomes eligible at {new Date(complete.eligible_after).toLocaleString("en-KE")}. Password recovery must also be enabled.</p>
      <button type="button" onClick={() => setComplete(null)}>Close</button>
    </> : <>
      <p>Your administrator requested verification. Enter your code here yourself; never share it with anyone.</p>
      {status.status === "Sending" ? <p role="status">Sending your verification SMS…</p> : !status.challenge_id ? <p role="status">Code expired or unavailable. Ask your administrator to resend it.</p> : !claim ?
        <button className="app-button-primary" type="button" disabled={busy} onClick={enterCode}>{busy ? "Opening…" : "Enter verification code"}</button> :
        <form onSubmit={verify} className="space-y-3">
          <label className="block">Six-digit verification code
            <input className="app-input" aria-label="Your phone verification code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
          </label>
          <p>Expires at {new Date(claim.expires_at).toLocaleTimeString("en-KE")}. Your password will stay unchanged.</p>
          <button className="app-button-primary" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : "Verify my phone"}</button>
        </form>}
    </>}
    {error && <p role="alert" className="app-alert-error">{error}</p>}
  </section>;
}
