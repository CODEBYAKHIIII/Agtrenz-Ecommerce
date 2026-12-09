import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, ChevronLeft, Phone } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BuyerAuthLayout } from './BuyerAuthLayout';
import { AuthCardHeader } from './AuthCardHeader';
import { useAuth } from '../../contexts/AuthContext';
import { validatePhone } from '../../utils/validation';

const PHONE_STORAGE_KEY = 'buyerPhoneSignInNumber';
const PHONE_LOGIN_PATH = '/buyer-signin-via-phone';
const OTP_LOGIN_PATH = `${PHONE_LOGIN_PATH}/otp`;

export const PHONE_DIAL_CODES = [
  { country: 'United Kingdom', code: '+44' },
  { country: 'United States', code: '+1' },
  { country: 'India', code: '+91' },
  { country: 'Kenya', code: '+254' },
  { country: 'Australia', code: '+61' },
  { country: 'Canada', code: '+1' },
  { country: 'United Arab Emirates', code: '+971' },
  { country: 'Nigeria', code: '+234' },
  { country: 'South Africa', code: '+27' },
  { country: 'France', code: '+33' },
  { country: 'Germany', code: '+49' },
  { country: 'Pakistan', code: '+92' },
  { country: 'Bangladesh', code: '+880' },
  { country: 'Singapore', code: '+65' },
  { country: 'New Zealand', code: '+64' },
];

export const BuyerPhoneSignIn: React.FC = () => {
  const navigate = useNavigate();
  const { sendPhoneCode } = useAuth();
  const [dialCode, setDialCode] = useState('+44');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!/^\+[1-9]\d{0,2}$/.test(dialCode.trim())) {
      setError('Enter a valid country calling code, such as +44.');
      return;
    }

    const mobileError = validatePhone(mobile);
    if (mobileError) {
      setError(mobileError);
      return;
    }

    const fullNumber = `${dialCode.trim()}${mobile.replace(/\D/g, '')}`;
    if (fullNumber.replace(/\D/g, '').length > 15) {
      setError('The complete phone number must be no more than 15 digits.');
      return;
    }

    setLoading(true);
    const result = await sendPhoneCode(fullNumber);
    if (!result.success) {
      setError(result.error?.message || 'Could not send a verification code.');
      setLoading(false);
      return;
    }

    sessionStorage.setItem(PHONE_STORAGE_KEY, fullNumber);
    navigate(OTP_LOGIN_PATH);
    setLoading(false);
  };

  return (
    <BuyerAuthLayout pageTitle="Sign in with your phone">
      <div className="auth-card auth-card--buyer">
        <Link to="/login" className="auth-top-link">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to email sign in
        </Link>
        <AuthCardHeader
          title="Sign in using Mobile number"
          subtitle="Enter your number and we’ll text you a one-time verification code."
        />
        <form className="space-y-4" onSubmit={handleContinue} noValidate>
          {error && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="grid grid-cols-[minmax(88px,0.32fr)_minmax(0,1fr)] items-end gap-3">
            <div className="space-y-2">
              <label htmlFor="phone-country-code" className="auth-label">Code</label>
              <input
                id="phone-country-code"
                name="countryCode"
                type="tel"
                inputMode="tel"
                list="buyer-phone-dial-codes"
                autoComplete="tel-country-code"
                value={dialCode}
                onChange={(event) => setDialCode(event.target.value)}
                className="auth-input !pl-3"
                placeholder="+44"
                aria-label="Country calling code"
              />
              <datalist id="buyer-phone-dial-codes">
                {PHONE_DIAL_CODES.map(({ country, code }) => (
                  <option key={`${country}-${code}`} value={code}>{country}</option>
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <label htmlFor="buyer-mobile-number" className="auth-label">Mobile number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                <input
                  id="buyer-mobile-number"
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
          <button type="submit" disabled={loading} className="auth-submit-btn-primary">
            {loading ? 'Sending code...' : 'Next'}
          </button>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};

export const BuyerPhoneSignInOtp: React.FC = () => {
  const navigate = useNavigate();
  const { sendPhoneCode, verifyPhoneCode } = useAuth();
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [error, setError] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const storedPhone = sessionStorage.getItem(PHONE_STORAGE_KEY) || '';
    setPhone(storedPhone);
    if (!storedPhone) {
      navigate(PHONE_LOGIN_PATH, { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsRemaining]);

  const maskedPhone = phone
    ? `${phone.slice(0, Math.max(0, phone.length - 4)).replace(/\d(?=\d{2})/g, '•')}${phone.slice(-4)}`
    : '';

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    const result = await verifyPhoneCode(otp);
    if (!result.success) {
      setError(result.error?.message || 'Could not verify the code.');
      setLoading(false);
      return;
    }
    sessionStorage.removeItem(PHONE_STORAGE_KEY);
    navigate('/', { replace: true });
  };

  const handleResend = async () => {
    if (!phone || loading) return;
    setError('');
    setLoading(true);
    const result = await sendPhoneCode(phone);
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
    <BuyerAuthLayout pageTitle="Verify your phone">
      <div className="auth-card auth-card--buyer">
        <button
          type="button"
          onClick={() => navigate(PHONE_LOGIN_PATH)}
          className="auth-top-link"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change mobile number
        </button>
        <AuthCardHeader
          title="Enter verification code"
          subtitle={maskedPhone ? `Enter the 6-digit code for ${maskedPhone}.` : 'Enter your 6-digit verification code.'}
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
          <div className="space-y-2">
            <label htmlFor="buyer-phone-otp" className="auth-label">6-digit code</label>
            <input
              id="buyer-phone-otp"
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
          <div id="firebase-phone-recaptcha" />
          <button type="submit" disabled={loading} className="auth-submit-btn-primary">
            {loading ? 'Verifying...' : 'Verify and sign in'}
          </button>
          <div className="text-center text-sm text-slate-500">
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
          </div>
          <Link to="/login" className="flex items-center justify-center gap-1 text-xs text-slate-500 hover:text-[#0c3976]">
            <ChevronLeft className="h-3.5 w-3.5" />
            Use email and password instead
          </Link>
        </form>
      </div>
    </BuyerAuthLayout>
  );
};
