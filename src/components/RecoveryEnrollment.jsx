import { useEffect, useRef, useState } from "react";
import api from "../utils/axiosAuth";

export default function RecoveryEnrollment() {
  const [status, setStatus] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    api.get("/auth/recovery-enrollment/status").then(({ data }) => {
      if (active) setStatus(data);
    }).catch(() => {}); // Optional rollout card; old/disabled backend keeps ordinary Users intact.
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  if (!status?.available) return null;
  async function run(work) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { await work(); }
    catch (e) { setError(e.response?.data?.detail || "Unable to verify your phone. Please try again."); }
    finally { pending.current = false; setBusy(false); }
  }
  function request() {
    return run(async () => {
      const { data } = await api.post("/auth/recovery-enrollment/request");
      const stamp = Date.now();
      setChallenge({ ...data, expiresAt: stamp + data.expires_in * 1000, resendAt: stamp + data.resend_after * 1000 });
      setNow(stamp); setCode("");
    });
  }
  function verify(e) {
    e.preventDefault();
    return run(async () => {
      const { data } = await api.post("/auth/recovery-enrollment/verify", {
        challenge_id: challenge.challenge_id, browser_token: challenge.browser_token, code
      });
      setStatus({ available: true, verified: true, eligible_after: data.eligible_after });
      setChallenge(null); setCode("");
    });
  }
  const expired = challenge && now >= challenge.expiresAt;
  return <section className="app-card p-4 space-y-3" aria-label="Recovery phone verification">
    <h2 className="app-section-title">Verify your recovery phone</h2>
    {status.verified ? <p role="status">Phone verified. Password recovery becomes eligible at {new Date(status.eligible_after).toLocaleString("en-KE")}. Password reset must also be enabled before use.</p> : <>
      <p>Verify your existing registered phone ending {status.phone_suffix}. This starts a 24-hour cooling period. Your password stays unchanged.</p>
      {!challenge ? <button type="button" className="app-button-primary" disabled={busy} onClick={request}>{busy ? "Sending…" : "Send phone verification code"}</button> : <>
        <form onSubmit={verify} className="space-y-3">
          <label className="block">Six-digit phone verification code
            <input aria-label="Phone verification code" className="app-input" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
          </label>
          <p role="status">{expired ? "Code expired. Request a new code." : `Expires in ${Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000))} seconds.`}</p>
          <button className="app-button-primary" disabled={busy || expired || code.length !== 6}>{busy ? "Verifying…" : "Verify recovery phone"}</button>
        </form>
        <button type="button" disabled={busy || now < challenge.resendAt} onClick={request}>Resend phone verification code{now < challenge.resendAt ? ` in ${Math.ceil((challenge.resendAt - now) / 1000)}s` : ""}</button>
      </>}
    </>}
    {error && <p role="alert" className="app-alert-error">{error}</p>}
  </section>;
}
