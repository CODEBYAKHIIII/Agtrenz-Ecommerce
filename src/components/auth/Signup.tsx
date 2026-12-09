import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, User } from 'lucide-react';
import { useAppNavigation } from '../../App';
import { useAuth } from '../../contexts/AuthContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import type { SignupCountry } from '../../lib/signupDataService';
import { normalizeFullName, validateFullName } from '../../utils/validation';
import { LoadingLink } from '../common/LoadingLink';
import { FullScreenSkeletonOverlay } from '../common/Skeleton';
import { AuthCardHeader } from './AuthCardHeader';
import { BuyerAuthLayout } from './BuyerAuthLayout';
import { CountryPhoneRow } from './CountryPhoneRow';
import { OtpCodeBoxes } from './OtpCodeBoxes';
import {
  BUYER_SIGNUP_STORAGE_KEY,
  FALLBACK_PHONE_COUNTRIES,
  formatCountdown,
  formatPhoneForDisplay,
  loadPhoneCountries,
  toE164Phone,
  toUserFriendlyAuthError,
  validateBuyerMobile,
  type BuyerPhoneSignupState,
} from './buyerPhoneAuthHelpers';

interface SignupProps {
  role?: 'user';
}

export const Signup: React.FC<SignupProps> = () => {
  const navigate = useNavigate();
  const { authRole, sendPhoneCode } = useAuth();

  const [countries, setCountries] = useState<SignupCountry[]>(FALLBACK_PHONE_COUNTRIES);
  const [selectedCountryId, setSelectedCountryId] = useState<string>(FALLBACK_PHONE_COUNTRIES[0].id);
  const [mobile, setMobile] = useState('');
  const [fullName, setFullName] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [mobileError, setMobileError] = useState('');
  const [nameError, setNameError] = useState('');
  const [termsError, setTermsError] = useState('');
  const [formError, setFormError] = useState('');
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
  const dialCode = selectedCountry?.phoneIsdCode || '+44';
  const normalizedCurrentName = normalizeFullName(fullName);
  const isMobileReady = validateBuyerMobile(dialCode, mobile) === null;
  const isNameReady = validateFullName(normalizedCurrentName) === null;
  const isSignupFormReady = isMobileReady && isNameReady && agreedTerms;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');

    const dialCode = selectedCountry?.phoneIsdCode || '+44';
    const nextMobileError = validateBuyerMobile(dialCode, mobile);
    const normalizedName = normalizeFullName(fullName);
    const nextNameError = validateFullName(normalizedName) || '';
    const nextTermsError = agreedTerms
      ? ''
      : 'Please agree to the Terms & Conditions, Privacy Policy, and confirm you are above 18 years old.';

    setMobileError(nextMobileError || '');
    setNameError(nextNameError);
    setTermsError(nextTermsError);

    if (nextMobileError || nextNameError || nextTermsError) {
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

      const payload: BuyerPhoneSignupState = {
        fullName: normalizedName,
        phone: e164Phone,
        displayPhone,
        countryId: selectedCountry?.id || '',
        previewMode,
      };
      sessionStorage.setItem(BUYER_SIGNUP_STORAGE_KEY, JSON.stringify(payload));
      navigate('/signup/otp');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setFormError(toUserFriendlyAuthError(msg, 'Unable to start verification right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <BuyerAuthLayout>
      {loading && <FullScreenSkeletonOverlay variant="auth" label="Sending OTP" />}
      <div className="auth-card auth-card--buyer">
        <LoadingLink to="/" navId="signup-back-home" className="auth-top-link">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </LoadingLink>

        <AuthCardHeader
          showLogo={false}
          title="Create your account"
          subtitle="Enter your mobile number and name to continue."
        />

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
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
            countryInputId="buyer-signup-country-code"
            mobileInputId="buyer-signup-mobile"
          />

          <div className="space-y-1.5">
            <label htmlFor="buyer-signup-name" className="auth-label block">
              Full name
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={16}
                aria-hidden="true"
              />
              <input
                id="buyer-signup-name"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                disabled={loading}
                maxLength={100}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (nameError) setNameError('');
                  if (formError) setFormError('');
                }}
                placeholder="Enter your full name"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'buyer-signup-name-error' : undefined}
                className={`auth-input !pl-9 ${
                  nameError ? '!border-red-400 focus:!border-red-500 focus:!ring-red-500/15' : ''
                }`}
              />
            </div>
            {nameError && (
              <p id="buyer-signup-name-error" className="text-xs text-red-600" role="alert">
                {nameError}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                id="buyer-signup-terms"
                type="checkbox"
                checked={agreedTerms}
                disabled={loading}
                onChange={(e) => {
                  setAgreedTerms(e.target.checked);
                  if (termsError) setTermsError('');
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#0c3976] focus:ring-[#0c3976]"
              />
              <span className="text-xs leading-relaxed text-slate-600">
                By continuing, I agree to the{' '}
                <LoadingLink
                  to="/terms-and-conditions"
                  navId="signup-terms-link"
                  className="font-medium text-[#0c3976] hover:underline"
                >
                  Terms &amp; Conditions
                </LoadingLink>
                ,{' '}
                <LoadingLink
                  to="/privacy-policy"
                  navId="signup-privacy-link"
                  className="font-medium text-[#0c3976] hover:underline"
                >
                  Privacy Policy
                </LoadingLink>{' '}
                and I am above 18 years old
              </span>
            </label>
            {termsError && (
              <p className="text-xs text-red-600" role="alert">
                {termsError}
              </p>
            )}
          </div>

          <div id="firebase-phone-recaptcha" />

          <button
            type="submit"
            disabled={loading || !isSignupFormReady}
            className="auth-submit-btn-primary inline-flex items-center justify-center gap-2"
          >
            Continue
          </button>

          <div className="pt-1 text-center text-xs text-slate-600">
            I already have an account.{' '}
            <LoadingLink to="/login" navId="signup-to-login" className="auth-footer-link">
              Login
            </LoadingLink>
          </div>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};

export const BuyerSignupOtp: React.FC = () => {
  const navigate = useNavigate();
  const { navigateWithLoading, navigatingId } = useAppNavigation();
  const { sendPhoneCode, verifyPhoneCode, saveSignupProfile } = useAuth();

  const [details, setDetails] = useState<BuyerPhoneSignupState | null>(null);
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [identityVerified, setIdentityVerified] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem(BUYER_SIGNUP_STORAGE_KEY);
    if (!raw) {
      navigate('/signup', { replace: true });
      return;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<BuyerPhoneSignupState>;
      if (
        typeof parsed.fullName !== 'string' ||
        typeof parsed.phone !== 'string' ||
        typeof parsed.displayPhone !== 'string'
      ) {
        throw new Error('Missing signup details');
      }
      const hydrated: BuyerPhoneSignupState = {
        fullName: parsed.fullName,
        phone: parsed.phone,
        displayPhone: parsed.displayPhone,
        countryId: typeof parsed.countryId === 'string' ? parsed.countryId : '',
        previewMode: Boolean(parsed.previewMode),
      };
      setDetails(hydrated);
      setStatusMessage(`OTP sent to ${hydrated.displayPhone}`);
    } catch {
      sessionStorage.removeItem(BUYER_SIGNUP_STORAGE_KEY);
      navigate('/signup', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsRemaining]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!details) return;
    setError('');

    if (!identityVerified && !/^\d{6}$/.test(otp)) {
      setError('Please enter the 6-digit OTP sent to your mobile number.');
      return;
    }

    setLoading(true);
    try {
      if (details.previewMode || !isFirebaseConfigured) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        setError('Live SMS verification is currently unavailable in preview mode. Connect authentication credentials to complete signup.');
        setLoading(false);
        return;
      }

      if (!identityVerified) {
        const result = await verifyPhoneCode(otp, { fullName: details.fullName, allowCreate: true });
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
        setIdentityVerified(true);
      }

      const profileResult = await saveSignupProfile({
        fullName: details.fullName,
        countryId: details.countryId,
      });
      if (!profileResult.success) {
        setError('Your mobile number was verified, but we could not finish saving your profile. Please tap Verify again.');
        setLoading(false);
        return;
      }

      sessionStorage.removeItem(BUYER_SIGNUP_STORAGE_KEY);
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(toUserFriendlyAuthError(msg, 'We could not verify your OTP right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!details || secondsRemaining > 0 || loading || resending) return;
    setError('');
    setResending(true);
    try {
      if (!details.previewMode && isFirebaseConfigured) {
        const result = await sendPhoneCode(details.phone);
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
      setStatusMessage(`OTP sent to ${details.displayPhone}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(toUserFriendlyAuthError(msg, 'We could not resend the OTP right now. Please try again.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <BuyerAuthLayout>
      {(loading || resending || !details) && (
        <FullScreenSkeletonOverlay variant="auth" label="Verifying registration" />
      )}
      <div className="auth-card auth-card--buyer">
        <button
          type="button"
          onClick={() => navigateWithLoading('/signup', undefined, 'signup-otp-back')}
          disabled={Boolean(navigatingId)}
          className="auth-top-link"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change mobile number
        </button>

        <AuthCardHeader
          showLogo={false}
          title="Enter verification code"
          subtitle="Enter the 6-digit OTP to complete your registration."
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

          {identityVerified ? (
            <p className="text-sm text-emerald-700 font-medium" role="status">
              Mobile number verified. Click below to finish saving your account.
            </p>
          ) : (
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
          )}

          <div id="firebase-phone-recaptcha" />

          <button
            type="submit"
            disabled={loading || resending || !details || (!identityVerified && otp.length !== 6)}
            className="auth-submit-btn-primary inline-flex items-center justify-center gap-2"
          >
            {identityVerified ? 'Complete Signup' : 'Verify & Create Account'}
          </button>

          {!identityVerified && (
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
          )}

          <div className="pt-1 text-center text-xs text-slate-600 border-t border-slate-100">
            I already have an account.{' '}
            <LoadingLink to="/login" navId="signup-otp-to-login" className="auth-footer-link">
              Login
            </LoadingLink>
          </div>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};
