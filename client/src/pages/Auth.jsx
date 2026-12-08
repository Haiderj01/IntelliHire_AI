import React, { useEffect, useState } from 'react';
import api from '../api.js';
import Frame from '../components/Frame.jsx';

/* Technical-drawing hero: a resume sheet, a face-detection frame and a red callout */
function Blueprint() {
  return (
    <svg viewBox="0 0 640 380" className="w-full h-full max-h-[420px]" fill="none" stroke="#141414" strokeWidth="1.2" role="img" aria-label="Resume with face-detection frame">
      <line x1="40" y1="350" x2="600" y2="350" strokeWidth="1.6" />
      <rect x="150" y="30" width="250" height="320" fill="#F2F0E9" />
      <rect x="150" y="30" width="250" height="320" strokeDasharray="4 4" transform="translate(10 -10)" opacity=".5" />
      <rect x="172" y="52" width="70" height="70" />
      <circle cx="207" cy="82" r="14" /><path d="M180 118c3-18 15-24 27-24s24 6 27 24" />
      <rect x="258" y="56" width="120" height="9" fill="#141414" /><rect x="258" y="74" width="90" height="5" /><rect x="258" y="88" width="104" height="5" /><rect x="258" y="102" width="70" height="5" />
      {[150, 172, 194, 216, 238, 260, 282, 304].map((y) => <rect key={y} x="172" y={y} width={y % 44 === 0 ? 190 : 150} height="5" opacity=".75" />)}
      <rect x="172" y="320" width="64" height="14" fill="#141414" />
      {/* face-detection box */}
      <rect x="168" y="48" width="78" height="78" stroke="#FF3B00" strokeWidth="1.8" strokeDasharray="6 3" />
      <path d="M168 60v-12h12M246 60v-12h-12M168 114v12h12M246 114v12h-12" stroke="#FF3B00" strokeWidth="2.4" />
      {/* crosshair + dimension lines */}
      <path d="M470 150h-60" stroke="#FF3B00" /><circle cx="470" cy="150" r="3" fill="#FF3B00" stroke="none" />
      <line x1="150" y1="365" x2="400" y2="365" /><path d="M150 360v10M400 360v10" />
      <text x="275" y="378" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#141414" stroke="none" textAnchor="middle">RESUME.PDF · 250PX</text>
      <line x1="430" y1="30" x2="430" y2="350" strokeDasharray="2 5" opacity=".6" /><line x1="110" y1="30" x2="110" y2="350" strokeDasharray="2 5" opacity=".6" />
      <rect x="470" y="130" width="130" height="44" fill="#FF3B00" stroke="none" />
      <text x="480" y="148" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#fff" stroke="none">PROCTOR 04 · FACES: 1</text>
      <text x="480" y="162" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#fff" stroke="none">STATUS: CLEAR</text>
    </svg>
  );
}

export default function Auth({ onAuthenticated }) {
  const [mode, setMode] = useState('login');          // login | register | verify
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [otp, setOtp] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const switchMode = (m) => { setMode(m); setError(''); setInfo(''); };

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setInfo(''); setLoading(true);
    try {
      if (mode === 'register') {
        const { data } = await api.post('/api/register', form);
        setPendingEmail(data.email); setCooldown(60);
        setInfo(data.devMode ? 'Mail server not configured — the code was printed in the server console (dev mode).' : `We sent a 6-digit code to ${data.email}.`);
        setMode('verify');
      } else if (mode === 'login') {
        const { data } = await api.post('/api/login', { email: form.email, password: form.password });
        onAuthenticated(data);
      } else {
        const { data } = await api.post('/api/verify-email', { email: pendingEmail, otp });
        onAuthenticated(data);
      }
    } catch (err) {
      const d = err?.response?.data;
      if (d?.code === 'EMAIL_NOT_VERIFIED') {
        setPendingEmail(d.email || form.email); setCooldown(60); setOtp(''); setMode('verify');
        setInfo('Your email is not verified yet. We sent you a fresh code.');
      } else setError(d?.error || 'Something went wrong. Try again.');
    } finally { setLoading(false); }
  };

  const resend = async () => {
    setError(''); setInfo('');
    try { await api.post('/api/resend-otp', { email: pendingEmail }); setCooldown(60); setInfo('A new code is on its way.'); }
    catch (err) { setError(err?.response?.data?.error || 'Could not resend the code.'); setCooldown(err?.response?.data?.cooldown || 0); }
  };

  const title = mode === 'register' ? 'Create account' : mode === 'verify' ? 'Verify email' : 'Sign in';

  return (
    <Frame
      crosshair
      action={mode === 'verify' ? { label: 'Back', onClick: () => switchMode('login') } : { label: mode === 'login' ? 'Register' : 'Sign in', onClick: () => switchMode(mode === 'login' ? 'register' : 'login') }}
    >
      <div className="grid lg:grid-cols-[1.3fr_1fr] flex-1">
        <section className="flex flex-col lg:border-r border-[var(--line-strong)] min-w-0">
          <div className="flex-1 grid-bg relative flex items-center justify-center px-6 py-6 min-h-[300px]">
            <div className="absolute left-6 top-8 bottom-8 w-px bg-[var(--accent)] hidden md:block" />
            <Blueprint />
          </div>
          <div className="border-t border-[var(--line-strong)] px-6 md:px-10 py-8">
            <h1 className="display text-[clamp(2.4rem,5.6vw,4.9rem)]">An AI interviewer that reads your resume</h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[var(--ink-dim)]">
              Aptitude round first, then a timed interview that starts easy and gets harder — with live camera proctoring.
            </p>
          </div>
        </section>

        <section className="p-6 md:p-10 flex items-center justify-center">
          <form onSubmit={submit} className="cell w-full max-w-md p-7 md:p-8 animate-fade-up">
            <span className="eyebrow">{mode === 'verify' ? '§ 02 — Email check' : '§ 01 — Access'}</span>
            <h2 className="display text-4xl mt-3 mb-6">{title}</h2>

            {mode === 'register' && (
              <label className="block mb-4"><span className="mono-label text-[var(--ink-mute)]">Full name</span>
                <input className="field mt-2" name="name" value={form.name} onChange={set} placeholder="JANE DOE" required />
              </label>
            )}
            {mode !== 'verify' && (<>
              <label className="block mb-4"><span className="mono-label text-[var(--ink-mute)]">Email</span>
                <input className="field mt-2" type="email" name="email" value={form.email} onChange={set} placeholder="you@university.edu" required />
              </label>
              <label className="block mb-5"><span className="mono-label text-[var(--ink-mute)]">Password</span>
                <input className="field mt-2" type="password" name="password" value={form.password} onChange={set} placeholder="••••••••" minLength={6} required />
              </label>
            </>)}

            {mode === 'verify' && (
              <div className="mb-5">
                <p className="text-sm text-[var(--ink-dim)] mb-4">Enter the 6-digit code sent to <b className="font-mono">{pendingEmail}</b>. It expires in 10 minutes.</p>
                <input className="field text-center text-3xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="••••••" required />
                <button type="button" onClick={resend} disabled={cooldown > 0} className="mono-label mt-3 text-[var(--accent)] disabled:text-[var(--ink-mute)] underline underline-offset-4">
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            )}

            {info && <p className="mono-label text-[var(--ok)] mb-4 normal-case leading-relaxed">{info}</p>}
            {error && <p className="mono-label text-[var(--danger)] mb-4 normal-case leading-relaxed" role="alert">{error}</p>}

            <button type="submit" disabled={loading || (mode === 'verify' && otp.length !== 6)} className="btn btn-accent w-full">
              {loading ? 'Please wait…' : mode === 'register' ? 'Send verification code' : mode === 'verify' ? 'Verify & continue' : 'Sign in'} <span>→</span>
            </button>
          </form>
        </section>
      </div>
    </Frame>
  );
}