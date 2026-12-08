import { useEffect, useRef, useState } from "react";
import api, { clearAuthentication } from "../utils/axiosAuth";

export default function PasswordReset({ onClose, onComplete }) {
  const [phone, setPhone] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [grant, setGrant] = useState(null);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const pending = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const expired = challenge && now >= challenge.expiresAt;
  async function run(work) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { await work(); }
    catch (e) { setError(e.response?.data?.detail || "Unable to complete recovery. Please try again."); }
    finally { pending.current = false; setBusy(false); }
  }
  function requestCode(e) {
    e?.preventDefault();
    return run(async () => {
      const { data } = await api.post("/auth/password-reset/request", { phone });
      const stamp = Date.now();
      setChallenge({ ...data, expiresAt: stamp + data.expires_in * 1000, resendAt: stamp + data.resend_after * 1000 });
      setNow(stamp); setCode(""); setGrant(null); setPassword(""); setConfirmation("");
    });
  }
  function verify(e) {
    e.preventDefault();
    return run(async () => {
      const { data } = await api.post("/auth/password-reset/verify", {
        challenge_id: challenge.challenge_id, browser_token: challenge.browser_token, code
      });
      setGrant(data.reset_token); setCode("");
    });
  }
  function complete(e) {
    e.preventDefault();
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    return run(async () => {
      const { data } = await api.post("/auth/password-reset/complete", {
        challenge_id: challenge.challenge_id, browser_token: challenge.browser_token,
        reset_token: grant, new_password: password
      });
      clearAuthentication(); setPassword(""); setConfirmation(""); setGrant(null); setChallenge(null);
      onComplete(data.message);
    });
  }
  return <div className="space-y-4">
    <h3 className="text-lg font-bold text-violet-950">Reset password</h3>
    {!challenge ? <form className="space-y-4" onSubmit={requestCode}>
      <label className="block">Registered mobile number
        <input className="app-input w-full px-4 py-3" aria-label="Registered mobile number" autoComplete="tel" inputMode="tel" required value={phone} onChange={e => setPhone(e.target.value)} />
      </label>
      <button className="app-button-primary w-full" disabled={busy}>{busy ? "Please wait…" : "Send reset code"}</button>
    </form> : <>
      <p>{challenge.message}</p>
      {expired ? <p role="status">Reset code expired. Request a new code.</p> :
        <p role="status">Expires in {Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000))} seconds.</p>}
      {!grant ? <form className="space-y-4" onSubmit={verify}>
        <input className="app-input w-full px-4 py-3" aria-label="Password reset code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
        <button className="app-button-primary w-full" disabled={busy || expired || code.length !== 6}>{busy ? "Please wait…" : "Verify reset code"}</button>
      </form> : <form className="space-y-4" onSubmit={complete}>
        <p>Choose at least 12 characters. A longer passphrase is easier to remember.</p>
        <input className="app-input w-full px-4 py-3" aria-label="New password" type="password" autoComplete="new-password" minLength={12} required value={password} onChange={e => setPassword(e.target.value)} />
        <input className="app-input w-full px-4 py-3" aria-label="Confirm new password" type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={e => setConfirmation(e.target.value)} />
        <button className="app-button-primary w-full" disabled={busy || expired}>{busy ? "Please wait…" : "Save new password"}</button>
      </form>}
      <button type="button" disabled={busy || now < challenge.resendAt} onClick={requestCode}>Resend reset code{now < challenge.resendAt ? ` in ${Math.ceil((challenge.resendAt - now) / 1000)}s` : ""}</button>
    </>}
    {error && <p role="alert" className="app-alert-error">{error}</p>}
    <button type="button" disabled={busy} onClick={onClose}>Back to sign in</button>
  </div>;
}
