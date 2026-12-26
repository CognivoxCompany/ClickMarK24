import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Bike, ChevronRight, Eye, EyeOff, Headset, IndianRupee, KeyRound, Lock, LogIn, Phone, ChartNoAxesCombined, Truck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import { BrandMark, HEADER_BG } from '../../components/delivery/kit';

const FEATURES = [
  { icon: Truck, top: 'Get', bottom: 'Delivery Orders' },
  { icon: IndianRupee, top: 'Track', bottom: 'Your Earnings' },
  { icon: ChartNoAxesCombined, top: 'Manage', bottom: 'Your Deliveries' },
];

const RECAPTCHA_ID = 'delivery-recaptcha';
const fieldClass =
  'mt-4 flex items-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 py-3.5 focus-within:border-accent-500 focus-within:ring-2 focus-within:ring-accent-500/20';

// Email + password, or mobile number + OTP (Firebase). In dev, the demo password also works (see lib/deliveryApi.js).
export default function DeliveryLogin() {
  const { delivery, loginDelivery, sendDeliveryOtp, verifyDeliveryOtp, resetDeliveryPassword, devLoginEnabled } = useAuth();
  const navigate = useNavigate();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [confirmation, setConfirmation] = useState(null); // set once the OTP is sent
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [helpPhone, setHelpPhone] = useState('');

  // Store phone for "Contact Admin" (public endpoint, no login needed).
  useEffect(() => {
    apiFetch('/api/customer/store')
      .then((s) => setHelpPhone(s.phone))
      .catch(() => {});
  }, []);

  if (delivery) return <Navigate to="/delivery" replace />;

  const digits = login.replace(/\D/g, '');
  const isPhone = !login.includes('@') && digits.length >= 10;
  // A mobile number signs in with an OTP. Dev login also accepts mobile + demo password.
  const usesOtp = isPhone && !(devLoginEnabled && password);
  const showPassword = !isPhone || devLoginEnabled;

  const run = async (fn) => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (confirmation) {
        await verifyDeliveryOtp(confirmation, otp.trim());
        return navigate('/delivery');
      }
      if (usesOtp) {
        setConfirmation(await sendDeliveryOtp(digits.slice(-10), RECAPTCHA_ID, remember));
        return setInfo(`OTP sent to +91 ${digits.slice(-10)}.`);
      }
      await loginDelivery(login, password, remember);
      navigate('/delivery');
    });
  };

  const forgot = () =>
    run(async () => {
      if (!login.includes('@')) return setInfo('Enter your email above, then tap Forgot Password. Or ask the store admin to reset it.');
      await resetDeliveryPassword(login);
      setInfo(`We sent a password reset link to ${login.trim()}.`);
    });

  const changeLogin = (value) => {
    setLogin(value);
    setConfirmation(null);
    setOtp('');
  };

  return (
    <div className="min-h-screen md:flex md:items-center md:justify-center md:bg-[#efe2d6] md:p-8">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-cream md:min-h-0 md:overflow-hidden md:rounded-3xl md:shadow-2xl md:shadow-brand-900/20">
        {/* Hero */}
        <div className={`relative overflow-hidden px-6 pb-16 pt-8 text-white ${HEADER_BG}`}>
          <BrandMark />
          <h1 className="relative z-10 mt-6 text-3xl font-extrabold leading-tight">
            Delivery Partner
            <br />
            <span className="text-accent-400">Login</span>
          </h1>
          <p className="relative z-10 mt-3 max-w-[15rem] text-sm text-brand-100">
            Login to manage your deliveries, view orders and earn with Click Mart 24.
          </p>
          <div className="pointer-events-none absolute -bottom-6 -right-6 flex h-48 w-48 items-center justify-center rounded-full bg-accent-500/25">
            <Bike className="h-28 w-28 text-accent-400" strokeWidth={1.5} />
          </div>
          <div className="pointer-events-none absolute -bottom-10 -left-10 h-24 w-56 rounded-full bg-accent-500/60 blur-2xl" />
        </div>

        {/* Form */}
        <form onSubmit={submit} className="relative z-10 -mt-8 flex-1 rounded-t-[2rem] bg-cream px-6 pb-8 pt-7">
          <h2 className="text-center text-3xl font-extrabold text-brand-900">Welcome Back!</h2>
          <p className="mt-1 text-center text-slate-600">Login as Delivery Partner</p>

          <label className={`${fieldClass} mt-6`}>
            <Phone className="h-5 w-5 shrink-0 text-brand-600" />
            <input
              required
              autoComplete="username"
              placeholder="Email or Mobile Number"
              value={login}
              onChange={(e) => changeLogin(e.target.value)}
              className="w-full bg-transparent text-base outline-none placeholder:text-slate-500"
            />
          </label>

          {confirmation ? (
            <label className={fieldClass}>
              <KeyRound className="h-5 w-5 shrink-0 text-brand-600" />
              <input
                required
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-transparent text-base tracking-widest outline-none placeholder:tracking-normal placeholder:text-slate-500"
              />
            </label>
          ) : (
            showPassword && (
              <label className={fieldClass}>
                <Lock className="h-5 w-5 shrink-0 text-brand-600" />
                <input
                  required={!isPhone}
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={isPhone ? 'Password (leave empty for OTP)' : 'Password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-base outline-none placeholder:text-slate-500"
                />
                <button type="button" aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw((v) => !v)} className="text-brand-900">
                  {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </label>
            )
          )}

          <div className="mt-4 flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-slate-800">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-5 w-5 accent-accent-500" />
              Remember Me
            </label>
            {confirmation ? (
              <button type="button" onClick={() => changeLogin(login)} className="font-semibold text-accent-600">
                Change number
              </button>
            ) : (
              <button type="button" onClick={forgot} className="font-semibold text-accent-600">
                Forgot Password?
              </button>
            )}
          </div>

          {error && <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          {info && <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{info}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-linear-to-b from-accent-500 to-accent-600 py-3.5 text-lg font-bold text-white shadow-lg shadow-accent-600/30 transition hover:brightness-105 disabled:opacity-60"
          >
            <LogIn className="h-6 w-6" />
            {loading ? 'Please wait…' : confirmation ? 'Verify & Login' : usesOtp ? 'Send OTP' : 'Login'}
          </button>
          <div id={RECAPTCHA_ID} />

          {devLoginEnabled && (
            <p className="mt-3 text-center text-xs text-slate-500">Dev login on: a staff email or mobile with the demo password works.</p>
          )}

          <div className="mt-7 grid grid-cols-3 divide-x divide-slate-200">
            {FEATURES.map(({ icon: Icon, top, bottom }) => (
              <div key={bottom} className="flex flex-col items-center px-1 text-center">
                <span className="mb-2 rounded-2xl bg-accent-400/20 p-3">
                  <Icon className="h-7 w-7 text-accent-600" />
                </span>
                <p className="text-sm font-bold text-slate-900">{top}</p>
                <p className="text-xs text-slate-700">{bottom}</p>
              </div>
            ))}
          </div>

          <a
            href={helpPhone ? `tel:${helpPhone}` : undefined}
            className="mt-7 flex items-center justify-between rounded-2xl border border-accent-500/60 bg-brand-50 px-5 py-3.5"
          >
            <span className="flex items-center gap-3 font-bold text-brand-900">
              <Headset className="h-6 w-6 text-accent-600" /> Need Help? Contact Admin
            </span>
            <ChevronRight className="h-5 w-5 text-brand-900" />
          </a>
        </form>
      </div>
    </div>
  );
}
