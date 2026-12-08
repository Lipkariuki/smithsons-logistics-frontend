import { logApiError } from "../utils/logSafeError";
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios, { acceptLogin, restoreSession } from "../utils/axiosAuth";
import PasswordReset from "../components/PasswordReset";
import { jwtDecode } from "jwt-decode";

const Login = () => {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const pending = useRef(false);
  const recoveryActive = useRef(false);
  const [recovering, setRecovering] = useState(false);
  const [notice, setNotice] = useState("");
  function finish(data) {
    acceptLogin(data);
    const role = jwtDecode(data.access_token).role;
    const homes = { admin: "/admin/dashboard", owner: "/partner/dashboard", driver: "/driver/home" };
    if (homes[role]) navigate(homes[role], { replace: true });
  }
  useEffect(() => {
    let active = true;
    if (new URLSearchParams(window.location.search).has("reauthenticate")) return;
    restoreSession().then(data => { if (active && !recoveryActive.current) finish(data); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);
  function remember(data) {
    setChallenge({ ...data, sentAt: Date.now() });
    setCode("");
    setPassword("");
    setClock(Date.now());
  }
  async function handleCode(e, resend = false) {
    e?.preventDefault();
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const { data } = await axios.post(resend ? "/auth/otp/resend" : "/auth/otp/verify",
        { challenge_id: challenge.challenge_id, ...(resend ? {} : { code }) });
      if (resend) remember(data); else finish(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to verify your code. Please try again.");
    } finally { pending.current = false; setBusy(false); }
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    if (pending.current) return;
    pending.current = true; setBusy(true);
    setError("");

    try {
      const params = new URLSearchParams();
      params.append("username", phone);
      params.append("password", password);

      const response = await axios.post(new URLSearchParams(window.location.search).has("reauthenticate") ? "/auth/login?reauthenticate=true" : "/auth/login", params, {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      if (response.data.otp_required) remember(response.data);
      else finish(response.data);
    } catch (err) {
      logApiError("Login failed:", err);
      setError(err.response?.status === 401 ? "Invalid phone or password" : err.response?.data?.detail || "Unable to sign in. Please try again.");
    } finally { pending.current = false; setBusy(false); }
  };



  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 px-4">
      <div className="w-full max-w-md rounded-[2rem] border border-violet-100 bg-white/95 p-8 shadow-[0_24px_70px_-28px_rgba(88,28,135,0.45)]">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-extrabold text-violet-900">Smithsons Logistics</h1>
          <p className="text-sm text-violet-700/80">Powering Every Trip. Empowering Every Partner.</p>
        </div>
        <h2 className="mb-2 text-center text-2xl font-bold text-violet-950">Welcome Back</h2>
        <p className="mb-6 text-center text-violet-700/80">Login to your dashboard</p>

        {notice && <p role="status">{notice}</p>}
        {recovering ? <PasswordReset onClose={() => { setRecovering(false); recoveryActive.current = false; }} onComplete={message => { setRecovering(false); recoveryActive.current = false; setNotice(message); setPassword(""); setChallenge(null); }} /> : <>
        {challenge ? <form onSubmit={handleCode} className="space-y-4">
          <p>Enter the six-digit code sent to your phone.</p>
          <input aria-label="Six-digit code" className="app-input w-full px-4 py-3" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
          <p role="status">{clock >= challenge.sentAt + 300000 ? "Code expired. Sign in again." : `Code expires in ${Math.max(0, Math.ceil((challenge.sentAt + 300000 - clock) / 1000))} seconds.`}</p>
          {error && <p role="alert" className="app-alert-error">{error}</p>}
          <button className="app-button-primary w-full" disabled={busy || code.length !== 6 || clock >= challenge.sentAt + 300000}>{busy ? "Please wait…" : "Verify code"}</button>
          <button type="button" disabled={busy || clock < challenge.sentAt + 60000 || clock >= challenge.sentAt + 300000} onClick={() => handleCode(null, true)}>Resend code{clock < challenge.sentAt + 60000 ? ` in ${Math.ceil((challenge.sentAt + 60000 - clock) / 1000)}s` : ""}</button>
          <button type="button" disabled={busy} onClick={() => { setChallenge(null); setError(""); }}>Back to sign in</button>
        </form> : <form onSubmit={handleLogin} className="space-y-4">
          <input
            type="text"
            placeholder="Phone"
            className="app-input w-full px-4 py-3"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            className="app-input w-full px-4 py-3"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && (
            <p className="app-alert-error text-center">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="app-button-primary w-full py-3"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>}

        <div className="mt-4 text-center text-sm text-violet-700/80">
          <button type="button" className="font-medium text-violet-700 hover:underline" onClick={() => { recoveryActive.current = true; setRecovering(true); setError(""); setChallenge(null); setPassword(""); }}>Forgot password?</button>
        </div>
        </>}

      </div>
    </div>
  );
};

export default Login;
