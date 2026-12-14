import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, LoaderCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { OtpCodeBoxes } from '../components/auth/OtpCodeBoxes';
import { isSellerPortalHost } from '../utils/sellerAppUrl';
import { supabase } from '../lib/supabaseClient';

const RESET_EMAIL_KEY = 'agtrenz_password_reset_email';
const RESET_RESEND_AT_KEY = 'agtrenz_password_reset_resend_at';
const RESET_VERIFIED_KEY = 'agtrenz_password_reset_verified';
const RESEND_SECONDS = 60;

const getFunctionError = async (error: unknown): Promise<string> => {
  const candidate = error as { context?: Response; message?: string };
  if (candidate.context instanceof Response) {
    try {
      const body = await candidate.context.clone().json();
      if (typeof body?.error === 'string') return body.error;
    } catch { /* use the SDK message below */ }
  }
  return candidate.message || 'We could not process your request. Please try again.';
};

const requestSellerResetCode = async (email: string): Promise<string | null> => {
  const { data, error } = await supabase.functions.invoke('seller-password-reset', {
    body: { email: email.trim().toLowerCase() },
  });
  if (error) return getFunctionError(error);
  if (!data?.success) return 'We could not send the verification code. Please try again.';
  return null;
};

const InlineStatus: React.FC<{ error?: string; success?: string }> = ({ error, success }) => {
  if (!error && !success) return null;
  return (
    <div role={error ? 'alert' : 'status'} className={`mb-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
      {error ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{error || success}</span>
    </div>
  );
};

export const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const { resetPassword } = useAuth();
  const sellerPortal = isSellerPortalHost();
  const [email, setEmail] = useState(() => sessionStorage.getItem(RESET_EMAIL_KEY) || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const normalizedEmail = email.trim().toLowerCase();

    setLoading(true);
    if (sellerPortal) {
      const requestError = await requestSellerResetCode(normalizedEmail);
      setLoading(false);
      if (requestError) {
        setError(requestError);
        return;
      }
      sessionStorage.setItem(RESET_EMAIL_KEY, normalizedEmail);
      sessionStorage.removeItem(RESET_VERIFIED_KEY);
      sessionStorage.setItem(RESET_RESEND_AT_KEY, String(Date.now() + RESEND_SECONDS * 1000));
      navigate('/forgot-password/verify');
      return;
    }

    const result = await resetPassword(normalizedEmail, '/new-password');
    setLoading(false);
    if (!result.success) {
      setError(result.error?.message || 'Unable to send password reset code.');
      return;
    }
    sessionStorage.setItem(RESET_EMAIL_KEY, normalizedEmail);
    navigate('/new-password');
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
        <Link to="/login" className="text-sm text-blue-700"><ArrowLeft className="inline h-4 w-4" /> Back to sign in</Link>
        <h1 className="text-2xl font-bold mt-6 mb-2">Reset your password</h1>
        <p className="text-sm text-gray-600 mb-5">Enter the email address registered to your seller account. We will check your account and send a verification code.</p>
        <InlineStatus error={error} />
        <form className="space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium" htmlFor="reset-email">Email address
            <input id="reset-email" className="auth-input mt-1" type="text" inputMode="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} disabled={loading} />
          </label>
          <button className="auth-submit-btn-blue w-full inline-flex items-center justify-center gap-2" disabled={loading || !email.trim()}>
            {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {loading ? 'Checking seller account…' : 'Continue'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const VerifyPasswordResetOtp: React.FC = () => {
  const navigate = useNavigate();
  const email = sessionStorage.getItem(RESET_EMAIL_KEY) || '';
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const until = Number(sessionStorage.getItem(RESET_RESEND_AT_KEY) || 0);
    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password', { replace: true });
      return;
    }
    const tick = () => {
      const until = Number(sessionStorage.getItem(RESET_RESEND_AT_KEY) || 0);
      setSecondsLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [email, navigate]);

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: 'recovery',
    });
    setLoading(false);
    if (verifyError) {
      setError(verifyError.message.toLowerCase().includes('expired')
        ? 'This verification code has expired. Request a new code.'
        : 'The verification code is incorrect. Check it and try again.');
      return;
    }
    sessionStorage.setItem(RESET_VERIFIED_KEY, 'true');
    navigate('/new-password', { replace: true });
  };

  const resend = async () => {
    if (secondsLeft > 0 || resending || loading) return;
    setError('');
    setResending(true);
    const requestError = await requestSellerResetCode(email);
    setResending(false);
    if (requestError) {
      setError(requestError);
      return;
    }
    sessionStorage.setItem(RESET_RESEND_AT_KEY, String(Date.now() + RESEND_SECONDS * 1000));
    setSecondsLeft(RESEND_SECONDS);
    setCode('');
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
        <Link to="/forgot-password" className="text-sm text-blue-700"><ArrowLeft className="inline h-4 w-4" /> Change email</Link>
        <h1 className="text-2xl font-bold mt-6 mb-2">Verify your email</h1>
        <p className="text-sm text-gray-600 mb-5">A 6-digit password reset code was sent to <strong>{email}</strong>.</p>
        <InlineStatus error={error} success={!error ? 'Verification code sent successfully. Check your inbox.' : undefined} />
        <form className="space-y-5" onSubmit={verify}>
          <OtpCodeBoxes value={code} onChange={setCode} length={6} label="6-digit verification code" />
          <button className="auth-submit-btn-blue w-full inline-flex items-center justify-center gap-2" disabled={loading}>
            {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {loading ? 'Verifying code…' : 'Verify OTP'}
          </button>
        </form>
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
          <span className="text-slate-500">{secondsLeft > 0 ? `Resend available in 00:${String(secondsLeft).padStart(2, '0')}` : 'Didn’t receive the code?'}</span>
          <button type="button" onClick={resend} disabled={secondsLeft > 0 || resending || loading} className="inline-flex items-center gap-1 font-semibold text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400">
            {resending && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            <RefreshCw className="h-3.5 w-3.5" /> Resend code
          </button>
        </div>
      </div>
    </div>
  );
};

export const NewPassword: React.FC = () => {
  const navigate = useNavigate();
  const { confirmPasswordReset } = useAuth();
  const sellerPortal = isSellerPortalHost();
  const [email] = useState(() => sessionStorage.getItem(RESET_EMAIL_KEY) || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!sellerPortal && email) {
      const tick = () => { const until = Number(sessionStorage.getItem(RESET_RESEND_AT_KEY) || 0); setSecondsLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))); };
      tick(); const timer = window.setInterval(tick, 1000); return () => window.clearInterval(timer);
    }
  }, [email, sellerPortal]);

  const resendBuyerReset = async () => {
    if (!email || secondsLeft > 0 || resending || loading) return;
    setResending(true); setError('');
    const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: new URL('/new-password', window.location.origin).toString() });
    setResending(false);
    if (result.error) { setError(result.error.message || 'Could not resend the recovery code.'); return; }
    sessionStorage.setItem(RESET_RESEND_AT_KEY, String(Date.now() + RESEND_SECONDS * 1000)); setSecondsLeft(RESEND_SECONDS);
  };

  useEffect(() => {
    if (sellerPortal && (!email || sessionStorage.getItem(RESET_VERIFIED_KEY) !== 'true')) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, navigate, sellerPortal]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    setLoading(true);
    if (sellerPortal) {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || data.user?.email?.toLowerCase() !== email.toLowerCase()) {
        setLoading(false);
        setError('Your password reset session is invalid or expired. Request a new verification code.');
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setLoading(false);
        setError(updateError.message || 'Unable to update your password.');
        return;
      }
      await supabase.auth.signOut();
      sessionStorage.removeItem(RESET_EMAIL_KEY);
      sessionStorage.removeItem(RESET_RESEND_AT_KEY);
      sessionStorage.removeItem(RESET_VERIFIED_KEY);
      setLoading(false);
      navigate('/login', { replace: true, state: { message: 'Password updated successfully. Sign in with your new password.' } });
      return;
    }

    const result = await confirmPasswordReset(email, code, password);
    setLoading(false);
    if (!result.success) {
      setError(result.error?.message || 'Unable to reset password.');
      return;
    }
    sessionStorage.removeItem(RESET_EMAIL_KEY);
    sessionStorage.removeItem(RESET_RESEND_AT_KEY);
    navigate('/login', { replace: true, state: { message: 'Password updated successfully. Sign in with your new password.' } });
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
        <Link to={sellerPortal ? '/forgot-password/verify' : '/forgot-password'} className="text-sm text-blue-700"><ArrowLeft className="inline h-4 w-4" /> Back</Link>
        <h1 className="text-2xl font-bold mt-6 mb-2">Choose a new password</h1>
        <p className="text-sm text-gray-600 mb-5">Create a strong password for your seller account.</p>
        <InlineStatus error={error} />
        <form className="space-y-4" onSubmit={submit}>
          {!sellerPortal && <><label className="block text-sm font-medium">Email<input className="auth-input mt-1" type="text" inputMode="email" value={email} readOnly /></label><OtpCodeBoxes value={code} onChange={setCode} length={6} label="Recovery code" /><div className="flex items-center justify-between text-sm"><span className="text-slate-500">{secondsLeft > 0 ? 'Resend available in 00:' + String(secondsLeft).padStart(2, '0') : 'Didn’t receive the code?'}</span><button type="button" onClick={() => void resendBuyerReset()} disabled={secondsLeft > 0 || resending || loading} className="font-semibold text-blue-700 disabled:text-slate-400">{resending ? 'Sending…' : 'Resend code'}</button></div></>}
          <label className="block text-sm font-medium" htmlFor="new-password">New password
            <input id="new-password" className="auth-input mt-1" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} />
          </label>
          <label className="block text-sm font-medium" htmlFor="confirm-new-password">Confirm new password
            <input id="confirm-new-password" className="auth-input mt-1" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={event => setConfirm(event.target.value)} />
          </label>
          <button className="auth-submit-btn-blue w-full inline-flex items-center justify-center gap-2" disabled={loading || (!sellerPortal && code.length !== 6)}>
            {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {loading ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
};
