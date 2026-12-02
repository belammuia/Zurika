import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/useWorkspace';
import { clearSession, login } from '../api';
import { isSupportedRole } from '../constants/roles';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { setUser, refreshClaims } = useWorkspace();

  async function signIn(event) {
    event.preventDefault();
    setNotice('');
    if (!email.trim() || !password) { setNotice('Enter your email address and password to continue.'); return; }
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      if (!isSupportedRole(user.role)) {
        clearSession();
        setNotice('This account type cannot sign in to the Zurika claims workspace.');
        return;
      }
      setUser(user);
      try { await refreshClaims(user.role); } catch { /* Dashboard reports data loading errors. */ }
      navigate('/', { replace: true });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to sign in. Check your details and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="login-screen">
    <form className="login-card" onSubmit={signIn}>
      <div className="login-brand"><span className="brand-symbol">Z</span><span className="brand-name">zurika<span>.</span></span></div>
      <div className="eyebrow">MOTOR INSURANCE CLAIMS</div>
      <h1>Welcome back</h1>
      <p className="login-lead">Sign in to your Zurika workspace.</p>
      <label className="field login-field"><span>Email address</span><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="username" required /></label>
      <label className="field login-field"><span>Password</span><div className="password-field"><input type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
      {notice && <div className="login-notice" role="alert">{notice}</div>}
      <button className="btn-primary login-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <div className="login-security">Protected access · Zurika Motor Insurance</div>
    </form>
  </main>;
}
