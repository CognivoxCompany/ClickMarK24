import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BarChart3, ShoppingBag, Eye, EyeOff, KeyRound, LogIn, Lock, Mail, MessageSquare, Package, ShieldCheck, Smartphone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// Design: Admin_Ui/Chai-Themed ClickMark24 Admin Login.png
const C = {
  brown: '#5c2809',
  brownDark: '#3a1605',
  orange: '#de6e0b',
  cream: '#f8eee4',
  card: '#fbf8f7',
  input: '#f7f6fb',
  inputBorder: '#dcdbe2',
  badge: '#fcf1e7',
  muted: '#4b464c',
};

function Logo({ light = false, size = 'md' }) {
  const text = size === 'lg' ? 'text-[2.5rem]' : 'text-4xl';
  const icon = size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  return (
    <div className="inline-flex flex-col">
      <div className="flex items-center gap-3">
        <img src="/logo-mark.png" alt="" className={`${icon} rounded-xl`} />
        <span className={`${text} whitespace-nowrap font-extrabold tracking-tight`} style={{ color: light ? '#fff' : C.brownDark }}>
          Click Mart <span style={{ color: C.orange }}>24</span>
        </span>
      </div>
      {light && <span className="ml-20 mt-1 h-1 w-40 -rotate-2 rounded-full" style={{ background: C.orange }} />}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-6 w-6" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function Login() {
  const { admin: user, loginAdmin: login, loginAdminWithGoogle, sendAdminOtp, verifyAdminOtp, resetAdminPassword, firebaseEnabled } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('email'); // email | phone
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/admin" replace />;

  // Runs a sign-in step with the shared loading / error handling.
  const run = async (fn, { goHome = true } = {}) => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await fn();
      if (goHome) navigate('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(() => login(email, password, remember));
  };

  const sendOtp = (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) return setError('Enter a valid 10-digit mobile number.');
    run(
      async () => {
        setConfirmation(await sendAdminOtp(digits, 'admin-recaptcha', remember));
        setOtp('');
        setInfo(`OTP sent to +91 ${digits}.`);
      },
      { goHome: false },
    );
  };

  const verifyOtp = (e) => {
    e.preventDefault();
    run(() => verifyAdminOtp(confirmation, otp.trim()));
  };

  const forgot = () => {
    if (!email.trim()) return setError('Type your email address above, then click "Forgot password?" again.');
    run(
      async () => {
        await resetAdminPassword(email);
        setInfo(`If ${email.trim()} has an account, a password reset link is on its way.`);
      },
      { goHome: false },
    );
  };

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
  };

  const inputWrap = 'flex items-center gap-3 rounded-xl border px-4 py-3.5 transition focus-within:ring-2';

  return (
    <div className="flex min-h-screen" style={{ background: C.cream }}>
      {/* Left: brand panel */}
      <aside
        className="relative hidden w-[42%] shrink-0 overflow-hidden lg:block"
        style={{ clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)', background: `linear-gradient(180deg, #41210d 0%, #48240f 55%, #3a1d0b 100%)` }}
      >
        <img src="/admin-login.jpg" alt="" className="absolute bottom-0 left-0 h-[55%] w-full object-cover object-bottom" />
        <div className="absolute inset-x-0 top-[45%] h-24" style={{ background: 'linear-gradient(180deg, #48240f, transparent)' }} />

        <div className="relative px-14 pt-24 xl:px-20">
          <Logo light size="lg" />
          <hr className="my-10 w-4/5 border-white/15" />
          <h2 className="text-4xl font-semibold leading-snug text-white">
            Manage your store
            <br />
            with ease.
          </h2>
          <div className="mt-8 flex w-fit items-stretch divide-x divide-white/20 text-white/90">
            {[
              { icon: Package, label: 'Orders' },
              { icon: Package, label: 'Products' },
              { icon: BarChart3, label: 'Reports' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-center gap-2 px-8 first:pl-6">
                <Icon className="h-8 w-8" strokeWidth={1.5} style={{ color: '#f3c99a' }} />
                <span className="text-base">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Right: login card */}
      <main className="relative flex flex-1 items-center justify-center px-5 py-10">
        <ShoppingBag className="pointer-events-none absolute bottom-10 right-10 hidden h-32 w-32 opacity-20 md:block" style={{ color: C.orange }} strokeWidth={1} />

        <div className="relative w-full max-w-[600px] rounded-[28px] px-7 py-10 shadow-[0_20px_60px_-20px_rgba(92,40,9,0.25)] sm:px-16" style={{ background: C.card }}>
          <div className="flex justify-center">
            <Logo />
          </div>

          <h1 className="mt-8 text-center text-4xl font-extrabold sm:text-5xl" style={{ color: C.brownDark }}>
            Welcome Back
          </h1>
          <p className="mt-3 text-center text-lg" style={{ color: C.muted }}>
            Sign in to your Click Mart 24 admin account
          </p>

          {mode === 'email' ? (
          <form onSubmit={submit} className="mt-10 space-y-6">
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-lg font-semibold" style={{ color: C.brownDark }}>
                <Mail className="h-5 w-5" /> Email Address
              </span>
              <div className={inputWrap} style={{ background: C.input, borderColor: C.inputBorder, '--tw-ring-color': C.orange }}>
                <Mail className="h-5 w-5 shrink-0" style={{ color: C.brownDark }} />
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@clickmart24.com"
                  className="w-full bg-transparent text-lg outline-none placeholder:text-slate-400"
                  style={{ color: C.brownDark }}
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-lg font-semibold" style={{ color: C.brownDark }}>
                <Lock className="h-5 w-5" /> Password
              </span>
              <div className={inputWrap} style={{ background: C.input, borderColor: C.inputBorder, '--tw-ring-color': C.orange }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full bg-transparent text-lg tracking-wide outline-none placeholder:text-slate-400"
                  style={{ color: C.brownDark }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="shrink-0 rounded p-0.5"
                  style={{ color: C.brownDark }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <Eye className="h-6 w-6" /> : <EyeOff className="h-6 w-6" />}
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2.5 whitespace-nowrap text-base sm:text-lg" style={{ color: C.brownDark }}>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-6 w-6 cursor-pointer rounded"
                  style={{ accentColor: C.brown }}
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={firebaseEnabled ? forgot : () => setInfo('Password reset needs Firebase (frontend/.env).')}
                className="whitespace-nowrap text-base underline underline-offset-2 hover:opacity-80 sm:text-lg"
                style={{ color: C.brown }}
              >
                Forgot password?
              </button>
            </div>

            {error && <p className="rounded-lg bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>}
            {info && <p className="rounded-lg px-4 py-2.5 text-sm" style={{ background: C.badge, color: C.brown }}>{info}</p>}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-xl py-4 text-xl font-semibold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
              style={{ background: C.brown }}
            >
              <LogIn className="h-6 w-6" />
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
          ) : (
            <form onSubmit={confirmation ? verifyOtp : sendOtp} className="mt-10 space-y-6">
              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-lg font-semibold" style={{ color: C.brownDark }}>
                  <Smartphone className="h-5 w-5" /> Mobile Number
                </span>
                <div className={inputWrap} style={{ background: C.input, borderColor: C.inputBorder, '--tw-ring-color': C.orange }}>
                  <span className="text-lg font-semibold" style={{ color: C.brownDark }}>+91</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    autoComplete="tel-national"
                    disabled={!!confirmation}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, '').slice(0, 11))}
                    placeholder="98765 43210"
                    className="w-full bg-transparent text-lg outline-none placeholder:text-slate-400 disabled:opacity-70"
                    style={{ color: C.brownDark }}
                  />
                  {confirmation && (
                    <button type="button" onClick={() => setConfirmation(null)} className="shrink-0 text-sm underline" style={{ color: C.brown }}>
                      Change
                    </button>
                  )}
                </div>
              </label>

              {confirmation && (
                <label className="block">
                  <span className="mb-2 flex items-center gap-2 text-lg font-semibold" style={{ color: C.brownDark }}>
                    <KeyRound className="h-5 w-5" /> OTP
                  </span>
                  <div className={inputWrap} style={{ background: C.input, borderColor: C.inputBorder, '--tw-ring-color': C.orange }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      autoFocus
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit code"
                      className="w-full bg-transparent text-lg tracking-[0.4em] outline-none placeholder:tracking-normal placeholder:text-slate-400"
                      style={{ color: C.brownDark }}
                    />
                  </div>
                </label>
              )}

              <label className="flex cursor-pointer items-center gap-2.5 text-base sm:text-lg" style={{ color: C.brownDark }}>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-6 w-6 cursor-pointer rounded" style={{ accentColor: C.brown }} />
                Remember me
              </label>

              {error && <p className="rounded-lg bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>}
              {info && <p className="rounded-lg px-4 py-2.5 text-sm" style={{ background: C.badge, color: C.brown }}>{info}</p>}

              <button
                type="submit"
                disabled={loading || (confirmation && otp.length !== 6)}
                className="flex w-full items-center justify-center gap-3 rounded-xl py-4 text-xl font-semibold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
                style={{ background: C.brown }}
              >
                {confirmation ? <LogIn className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
                {loading ? 'Please wait…' : confirmation ? 'Verify & Sign In' : 'Send OTP'}
              </button>
              {confirmation && (
                <button type="button" onClick={sendOtp} disabled={loading} className="w-full text-center text-base underline underline-offset-2" style={{ color: C.brown }}>
                  Resend OTP
                </button>
              )}
            </form>
          )}

          {firebaseEnabled && (
            <>
              <div className="my-6 flex items-center gap-4 text-sm" style={{ color: C.muted }}>
                <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => run(() => loginAdminWithGoogle(remember))}
                  className="flex items-center justify-center gap-3 rounded-xl border bg-white py-3.5 text-lg font-semibold transition hover:bg-slate-50 disabled:opacity-60"
                  style={{ borderColor: C.inputBorder, color: C.brownDark }}
                >
                  <GoogleIcon /> Google
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => switchMode(mode === 'email' ? 'phone' : 'email')}
                  className="flex items-center justify-center gap-3 rounded-xl border bg-white py-3.5 text-lg font-semibold transition hover:bg-slate-50 disabled:opacity-60"
                  style={{ borderColor: C.inputBorder, color: C.brownDark }}
                >
                  {mode === 'email' ? (
                    <>
                      <Smartphone className="h-6 w-6" /> OTP on mobile
                    </>
                  ) : (
                    <>
                      <Mail className="h-6 w-6" /> Email & password
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {/* Invisible reCAPTCHA used by Firebase phone sign-in */}
          <div id="admin-recaptcha" />

          <div className="mt-6 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-xl px-5 py-2 text-base" style={{ background: C.badge, color: C.brownDark }}>
              <ShieldCheck className="h-5 w-5" /> Secure admin access
            </span>
          </div>

          <hr className="mt-8 border-slate-200" />
          <p className="mt-6 text-center text-base" style={{ color: C.muted }}>
            © Click Mart 24. All rights reserved.
          </p>
        </div>
      </main>
    </div>
  );
}
