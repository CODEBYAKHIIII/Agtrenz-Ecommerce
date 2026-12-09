import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, X } from 'lucide-react';
import { useAppNavigation } from '../../App';
import { useAuth } from '../../contexts/AuthContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import type { SignupCountry } from '../../lib/signupDataService';
import { sellerAppUrl } from '../../utils/sellerAppUrl';
import { LoadingLink } from '../common/LoadingLink';
import { FullScreenSkeletonOverlay } from '../common/Skeleton';
import { AuthCardHeader } from './AuthCardHeader';
import { BuyerAuthLayout } from './BuyerAuthLayout';
import { CountryPhoneRow } from './CountryPhoneRow';
import { OtpCodeBoxes } from './OtpCodeBoxes';
import {
  BUYER_LOGIN_STORAGE_KEY,
  FALLBACK_PHONE_COUNTRIES,
  formatCountdown,
  formatPhoneForDisplay,
  loadPhoneCountries,
  toE164Phone,
  toUserFriendlyAuthError,
  validateBuyerMobile,
  type BuyerPhoneLoginState,
} from './buyerPhoneAuthHelpers';

interface LoginProps {
  role?: 'user';
}

export const Login: React.FC<LoginProps> = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { authRole, sendPhoneCode } = useAuth();

  const [countries, setCountries] = useState<SignupCountry[]>(FALLBACK_PHONE_COUNTRIES);
  const [selectedCountryId, setSelectedCountryId] = useState<string>(FALLBACK_PHONE_COUNTRIES[0].id);
  const [mobile, setMobile] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (authRole === 'user') {
      navigate('/', { replace: true });
    } else if (authRole === 'seller') {
      navigate('/seller/dashboard', { replace: true });
    } else if (authRole === 'admin') {
      navigate('/admin', { replace: true });
    }
  }, [authRole, navigate]);

  useEffect(() => {
    const state = location.state as { message?: unknown; from?: unknown } | null;
    if (typeof state?.message === 'string' && state.message) {
      setSuccessMessage(state.message);
      window.history.replaceState(
        typeof state.from === 'string' ? { from: state.from } : {},
        document.title,
      );
    }
  }, [location.state]);

  useEffect(() => {
    let active = true;
    void loadPhoneCountries().then((loaded) => {
      if (!active || loaded.length === 0) return;
      setCountries(loaded);
      setSelectedCountryId((currentId) => {
        if (loaded.some((c) => c.id === currentId)) return currentId;
        const ukMatch = loaded.find((c) => c.countryCodeAlpha2 === 'GB');
        return (ukMatch || loaded[0]).id;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedCountry = countries.find((c) => c.id === selectedCountryId) || countries[0];

  const handleContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const dialCode = selectedCountry?.phoneIsdCode || '+44';
    const nextMobileError = validateBuyerMobile(dialCode, mobile);
    setMobileError(nextMobileError || '');
    if (nextMobileError) {
      return;
    }

    const e164Phone = toE164Phone(dialCode, mobile);
    const displayPhone = formatPhoneForDisplay(dialCode, mobile);

    setLoading(true);
    try {
      let previewMode = false;
      if (isFirebaseConfigured) {
        const result = await sendPhoneCode(e164Phone);
        if (!result.success) {
          setFormError(
            toUserFriendlyAuthError(
              result.error?.message,
              'We could not send an OTP to this mobile number. Please try again.',
            ),
          );
          setLoading(false);
          return;
        }
      } else {
        previewMode = true;
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      }

      const payload: BuyerPhoneLoginState = {
        phone: e164Phone,
        displayPhone,
        previewMode,
      };
      sessionStorage.setItem(BUYER_LOGIN_STORAGE_KEY, JSON.stringify(payload));
      const from = (location.state as { from?: unknown } | null)?.from;
      navigate('/login/otp', {
        state: typeof from === 'string' ? { from } : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setFormError(toUserFriendlyAuthError(msg, 'Unable to send verification code right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <BuyerAuthLayout>
      {loading && <FullScreenSkeletonOverlay variant="auth" label="Sending OTP" />}
      <div className="auth-card auth-card--buyer">
        <LoadingLink to="/" navId="login-back-home" className="auth-top-link">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </LoadingLink>

        <AuthCardHeader
          showLogo={false}
          title="Welcome back"
          subtitle="Sign in with your mobile number to continue."
        />

        <form className="space-y-4" onSubmit={handleContinue} noValidate>
          {successMessage && (
            <div className="auth-alert auth-alert--success" role="status">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {formError && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <CountryPhoneRow
            countries={countries}
            selectedCountryId={selectedCountryId}
            onCountryChange={(id) => {
              setSelectedCountryId(id);
              if (mobileError) setMobileError('');
              if (formError) setFormError('');
            }}
            mobile={mobile}
            onMobileChange={(val) => {
              setMobile(val);
              if (mobileError) setMobileError('');
              if (formError) setFormError('');
            }}
            error={mobileError}
            disabled={loading}
            countryInputId="buyer-login-country-code"
            mobileInputId="buyer-login-mobile"
          />

          <div id="firebase-phone-recaptcha" />

          <button
            type="submit"
            disabled={loading}
            className="auth-submit-btn-primary inline-flex items-center justify-center gap-2"
          >
            Continue
          </button>

          <div className="text-center text-xs text-slate-600">
            Have trouble logging in?{' '}
            <LoadingLink to="/contact" navId="login-get-help" className="auth-footer-link">
              Get Help
            </LoadingLink>
          </div>

          <div className="pt-1 text-center text-xs text-slate-600 border-t border-slate-100">
            Don&apos;t have an account?{' '}
            <LoadingLink to="/signup" navId="login-to-signup" className="auth-footer-link">
              Signup
            </LoadingLink>
          </div>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};

export const BuyerLoginOtp: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { navigateWithLoading, navigatingId } = useAppNavigation();
  const { sendPhoneCode, verifyPhoneCode, signOut } = useAuth();

  const [loginState, setLoginState] = useState<BuyerPhoneLoginState | null>(null);
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [wrongRolePopup, setWrongRolePopup] = useState<'seller' | 'admin' | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem(BUYER_LOGIN_STORAGE_KEY);
    if (!raw) {
      navigate('/login', { replace: true });
      return;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<BuyerPhoneLoginState>;
      if (typeof parsed.phone !== 'string' || typeof parsed.displayPhone !== 'string') {
        throw new Error('Missing login phone state');
      }
      const hydrated: BuyerPhoneLoginState = {
        phone: parsed.phone,
        displayPhone: parsed.displayPhone,
        previewMode: Boolean(parsed.previewMode),
      };
      setLoginState(hydrated);
      setStatusMessage(`OTP sent to ${hydrated.displayPhone}`);
    } catch {
      sessionStorage.removeItem(BUYER_LOGIN_STORAGE_KEY);
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsRemaining]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!loginState) return;
    setError('');

    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter the 6-digit OTP sent to your mobile number.');
      return;
    }

    setLoading(true);
    try {
      if (loginState.previewMode || !isFirebaseConfigured) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        setError('Live SMS verification is currently unavailable in preview mode. Connect authentication credentials to complete sign in.');
        setLoading(false);
        return;
      }

      const result = await verifyPhoneCode(otp, { allowCreate: false });
      if (!result.success) {
        setError(
          toUserFriendlyAuthError(
            result.error?.message,
            'The OTP entered is invalid or expired. Please try again.',
          ),
        );
        setLoading(false);
        return;
      }

      if (result.role === 'seller' || result.role === 'admin') {
        setWrongRolePopup(result.role);
        await signOut();
        setLoading(false);
        return;
      }

      sessionStorage.removeItem(BUYER_LOGIN_STORAGE_KEY);
      const from = (location.state as { from?: unknown } | null)?.from;
      const safeFrom = typeof from === 'string' && from.startsWith('/') ? from : null;
      navigate(safeFrom || '/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(toUserFriendlyAuthError(msg, 'We could not verify your OTP right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!loginState || secondsRemaining > 0 || loading || resending) return;
    setError('');
    setResending(true);
    try {
      if (!loginState.previewMode && isFirebaseConfigured) {
        const result = await sendPhoneCode(loginState.phone);
        if (!result.success) {
          setError(
            toUserFriendlyAuthError(
              result.error?.message,
              'We could not resend the OTP right now. Please try again.',
            ),
          );
          setResending(false);
          return;
        }
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      }
      setOtp('');
      setSecondsRemaining(60);
      setStatusMessage(`OTP sent to ${loginState.displayPhone}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(toUserFriendlyAuthError(msg, 'We could not resend the OTP right now. Please try again.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <BuyerAuthLayout>
      {(loading || resending || !loginState) && (
        <FullScreenSkeletonOverlay variant="auth" label="Processing verification" />
      )}
      {wrongRolePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-200">
            <button
              type="button"
              onClick={() => setWrongRolePopup(null)}
              className="absolute top-3 right-3 p-1 rounded-full hover:bg-gray-100"
              aria-label="Close"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center">
                <AlertCircle className="w-7 h-7 text-amber-600" />
              </div>
            </div>
            <h2 className="text-lg font-bold text-gray-900 text-center mb-3">Account Type Mismatch</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              This mobile number is linked to a{' '}
              <span className="font-semibold">{wrongRolePopup === 'seller' ? 'Seller' : 'Admin'}</span>{' '}
              account. Please sign in through the Seller Portal instead.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={sellerAppUrl('/login')}
                className="w-full rounded-lg bg-blue-600 text-white py-2.5 text-sm font-semibold text-center hover:bg-blue-700 transition-colors"
              >
                Go to Seller Login
              </a>
              <button
                type="button"
                onClick={() => setWrongRolePopup(null)}
                className="w-full rounded-lg border border-gray-300 text-gray-700 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="auth-card auth-card--buyer">
        <button
          type="button"
          onClick={() => navigateWithLoading('/login', undefined, 'login-otp-back')}
          disabled={Boolean(navigatingId)}
          className="auth-top-link"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change mobile number
        </button>

        <AuthCardHeader
          showLogo={false}
          title="Enter verification code"
          subtitle="Enter the 6-digit OTP to sign in to your account."
        />

        <form className="space-y-4" onSubmit={handleVerify} noValidate>
          {statusMessage && (
            <div className="auth-alert auth-alert--success" role="status">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="font-medium">{statusMessage}</span>
            </div>
          )}

          {error && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <OtpCodeBoxes
            value={otp}
            onChange={(nextOtp) => {
              setOtp(nextOtp);
              if (error) setError('');
            }}
            disabled={loading || resending}
            hasError={Boolean(error)}
            label="Enter 6-digit OTP"
          />

          <div id="firebase-phone-recaptcha" />

          <button
            type="submit"
            disabled={loading || resending || !loginState || otp.length !== 6}
            className="auth-submit-btn-primary inline-flex items-center justify-center gap-2"
          >
            Verify &amp; Login
          </button>

          <div className="text-center text-xs text-slate-600">
            {secondsRemaining > 0 ? (
              <span className="tabular-nums text-slate-500">
                Resend OTP in {formatCountdown(secondsRemaining)}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={resending || loading}
                className="auth-footer-link disabled:opacity-50"
              >
                Resend OTP
              </button>
            )}
          </div>

          <div className="pt-1 text-center text-xs text-slate-600 border-t border-slate-100">
            Don&apos;t have an account?{' '}
            <LoadingLink to="/signup" navId="login-otp-to-signup" className="auth-footer-link">
              Signup
            </LoadingLink>
          </div>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};
