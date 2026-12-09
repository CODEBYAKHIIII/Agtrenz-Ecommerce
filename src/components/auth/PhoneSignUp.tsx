import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Phone, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthCardHeader } from './AuthCardHeader';
import { BuyerAuthLayout } from './BuyerAuthLayout';
import { normalizeFullName, validateFullName, validatePhone } from '../../utils/validation';
import { useAuth } from '../../contexts/AuthContext';
import { fetchSignupCountries, type SignupCountry } from '../../lib/signupDataService';

const SIGNUP_DATA_KEY = 'buyerPhoneSignupData';
const PHONE_SIGNUP_PATH = '/buyer-signup-via-phone';
const PHONE_SIGNUP_OTP_PATH = `${PHONE_SIGNUP_PATH}/otp`;

interface PhoneSignupDetails {
  fullName: string;
  phone: string;
  countryId: string;
}

export const BuyerPhoneSignUp: React.FC = () => {
  const navigate = useNavigate();
  const { sendPhoneCode } = useAuth();
  const [countries, setCountries] = useState<SignupCountry[]>([]);
  const [countryId, setCountryId] = useState('');
  const [countriesError, setCountriesError] = useState('');
  const [mobile, setMobile] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchSignupCountries()
      .then((data) => {
        if (!active) return;
        setCountries(data);
        if (data.length === 0) setCountriesError('No countries are currently available. Please try again later.');
      })
      .catch((loadError: unknown) => {
        console.error('Error loading countries for phone signup:', loadError);
        if (active) setCountriesError('Countries could not be loaded. Refresh the page and try again.');
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedCountry = countries.find((country) => country.id === countryId);

  const handleCreateAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!selectedCountry) {
      setError('Select your country.');
      return;
    }

    const normalizedFullName = normalizeFullName(fullName);
    const nameError = validateFullName(normalizedFullName);
    if (nameError) {
      setError(nameError);
      return;
    }

    const phoneError = validatePhone(mobile);
    if (phoneError) {
      setError(phoneError);
      return;
    }

    const phone = `${selectedCountry.phoneIsdCode}${mobile.replace(/\D/g, '')}`;
    if (phone.replace(/\D/g, '').length > 15) {
      setError('The complete phone number must be no more than 15 digits.');
      return;
    }

    const details: PhoneSignupDetails = { fullName: normalizedFullName, phone, countryId };
    setLoading(true);
    const result = await sendPhoneCode(phone);
    if (!result.success) {
      setError(result.error?.message || 'Could not send a verification code.');
      setLoading(false);
      return;
    }

    sessionStorage.setItem(SIGNUP_DATA_KEY, JSON.stringify(details));
    navigate(PHONE_SIGNUP_OTP_PATH);
    setLoading(false);
  };

  return (
    <BuyerAuthLayout pageTitle="Create account with your phone">
      <div className="auth-card auth-card--buyer">
        <Link to="/signup" className="auth-top-link">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to email signup
        </Link>
        <AuthCardHeader
          title="Sign up using Mobile number"
          subtitle="Enter your name and mobile number to create a buyer account."
        />
        <form className="space-y-4" onSubmit={handleCreateAccount} noValidate>
          {error && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="space-y-2">
            <label htmlFor="buyer-signup-full-name" className="auth-label">Full name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
              <input
                id="buyer-signup-full-name"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                maxLength={100}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="auth-input"
                placeholder="Enter your full name"
              />
            </div>
          </div>
          <div className="grid grid-cols-[minmax(120px,0.42fr)_minmax(0,1fr)] items-end gap-3">
            <div className="space-y-2">
              <label htmlFor="buyer-signup-country-code" className="auth-label">Country</label>
              <div className="relative">
                <select
                  id="buyer-signup-country-code"
                  name="countryId"
                  autoComplete="tel-country-code"
                  required
                  value={countryId}
                  onChange={(event) => setCountryId(event.target.value)}
                  className="auth-select !pl-3 !pr-8"
                  disabled={countries.length === 0 || Boolean(countriesError)}
                >
                  <option value="">Select your country</option>
                  {countries.map((country) => (
                    <option key={country.id} value={country.id}>
                      {country.countryName} ({country.phoneIsdCode})
                    </option>
                  ))}
                </select>
              </div>
              {countriesError && <p className="text-xs text-red-600" role="alert">{countriesError}</p>}
            </div>
            <div className="space-y-2">
              <label htmlFor="buyer-signup-mobile" className="auth-label">Mobile number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                <input
                  id="buyer-signup-mobile"
                  name="mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  required
                  value={mobile}
                  onChange={(event) => setMobile(event.target.value.replace(/[^\d\s()-]/g, ''))}
                  className="auth-input"
                  placeholder="Mobile number"
                />
              </div>
            </div>
          </div>
          <div id="firebase-phone-recaptcha" />
          <button type="submit" disabled={loading || countries.length === 0 || !countryId} className="auth-submit-btn-primary">
            {loading ? 'Sending code...' : 'Create account'}
          </button>
          <p className="text-center text-xs text-slate-500">
            We’ll text a verification code to confirm your number and create your buyer account.
          </p>
        </form>
        <div className="mt-4 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="auth-footer-link">Sign in</Link>
        </div>
      </div>
    </BuyerAuthLayout>
  );
};

export const BuyerPhoneSignUpOtp: React.FC = () => {
  const navigate = useNavigate();
  const { sendPhoneCode, verifyPhoneCode, saveSignupProfile } = useAuth();
  const [details, setDetails] = useState<PhoneSignupDetails | null>(null);
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [identityVerified, setIdentityVerified] = useState(false);

  useEffect(() => {
    const storedDetails = sessionStorage.getItem(SIGNUP_DATA_KEY);
    if (!storedDetails) {
      navigate(PHONE_SIGNUP_PATH, { replace: true });
      return;
    }

    try {
      const parsed = JSON.parse(storedDetails) as Partial<PhoneSignupDetails>;
      if (
        typeof parsed.fullName !== 'string' ||
        typeof parsed.phone !== 'string' ||
        typeof parsed.countryId !== 'string'
      ) {
        throw new Error('Invalid phone signup details');
      }
      setDetails({ fullName: parsed.fullName, phone: parsed.phone, countryId: parsed.countryId });
    } catch {
      sessionStorage.removeItem(SIGNUP_DATA_KEY);
      navigate(PHONE_SIGNUP_PATH, { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsRemaining]);

  const maskedPhone = details
    ? `${details.phone.slice(0, Math.max(0, details.phone.length - 4)).replace(/\d(?=\d{2})/g, '•')}${details.phone.slice(-4)}`
    : '';

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!identityVerified && !/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    if (!identityVerified) {
      const result = await verifyPhoneCode(otp, { fullName: details?.fullName, allowCreate: true });
      if (!result.success) {
        setError(result.error?.message || 'Could not verify the code.');
        setLoading(false);
        return;
      }
      setIdentityVerified(true);
    }

    const profileResult = await saveSignupProfile({
      fullName: details?.fullName || '',
      countryId: details?.countryId || '',
    });
    if (!profileResult.success) {
      setError(`Your phone is verified, but your profile could not be saved. ${profileResult.error?.message || 'Please retry.'}`);
      setLoading(false);
      return;
    }

    sessionStorage.removeItem(SIGNUP_DATA_KEY);
    navigate('/', { replace: true });
  };

  const handleResend = async () => {
    if (!details || loading) return;
    setError('');
    setLoading(true);
    const result = await sendPhoneCode(details.phone);
    if (!result.success) {
      setError(result.error?.message || 'Could not resend the verification code.');
      setLoading(false);
      return;
    }
    setOtp('');
    setSecondsRemaining(60);
    setLoading(false);
  };

  return (
    <BuyerAuthLayout pageTitle="Verify your mobile number">
      <div className="auth-card auth-card--buyer">
        <button
          type="button"
          onClick={() => navigate(PHONE_SIGNUP_PATH)}
          className="auth-top-link"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change signup details
        </button>
        <AuthCardHeader
          title="Verify your mobile number"
          subtitle={maskedPhone ? `Enter the 6-digit code sent to ${maskedPhone}.` : 'Enter your 6-digit verification code.'}
        />
        <form className="space-y-4" onSubmit={handleVerify} noValidate>
          <div className="flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800" role="status">
            <Phone className="h-4 w-4 shrink-0" />
            <span>We sent a verification code to {maskedPhone}.</span>
          </div>
          {error && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {identityVerified ? (
            <p className="text-sm text-green-700" role="status">
              Phone verified. Save your profile to finish creating your account.
            </p>
          ) : (
            <div className="space-y-2">
              <label htmlFor="buyer-signup-otp" className="auth-label">6-digit verification code</label>
              <input
                id="buyer-signup-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="auth-input !pl-3 text-center !text-xl !tracking-[0.45em]"
                placeholder="000000"
                aria-label="6-digit verification code"
              />
            </div>
          )}
          <div id="firebase-phone-recaptcha" />
          <button type="submit" disabled={loading || !details || (!identityVerified && otp.length !== 6)} className="auth-submit-btn-primary">
            {loading ? (identityVerified ? 'Saving profile...' : 'Verifying...') : (identityVerified ? 'Retry profile save' : 'Verify and create account')}
          </button>
          {!identityVerified && <div className="text-center text-sm text-slate-500">
            {secondsRemaining > 0 ? (
              <span>
                Resend code in {String(Math.floor(secondsRemaining / 60)).padStart(2, '0')}:
                {String(secondsRemaining % 60).padStart(2, '0')}
              </span>
            ) : (
              <button type="button" onClick={handleResend} className="auth-footer-link">
                Resend code
              </button>
            )}
          </div>}
          <Link to="/signup" className="flex items-center justify-center gap-1 text-xs text-slate-500 hover:text-[#0c3976]">
            Use email signup instead
          </Link>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};
