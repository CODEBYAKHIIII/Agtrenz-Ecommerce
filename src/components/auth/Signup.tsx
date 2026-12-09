import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Mail, Lock, User, AlertCircle, Eye, EyeOff, Globe, ChevronDown, ArrowLeft, Phone } from 'lucide-react';
import { validateEmail, validatePassword, validateFullName, normalizeFullName } from '../../utils/validation';
import { AuthCardHeader } from './AuthCardHeader';
import { BuyerAuthLayout } from './BuyerAuthLayout';
import { fetchSignupCountries, type SignupCountry } from '../../lib/signupDataService';

interface SignupProps {
  role?: 'user' | 'seller';
}

export const Signup: React.FC<SignupProps> = ({ role = 'user' }) => {
  const existingEmailMessage = 'A user account already exists with this email address. Please use another email address.';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [countryId, setCountryId] = useState('');
  const [countries, setCountries] = useState<SignupCountry[]>([]);
  const [countryError, setCountryError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [identityVerified, setIdentityVerified] = useState(false);
  const { signUp, confirmSignUp, saveSignupProfile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!otpStep || secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [otpStep, secondsRemaining]);

  useEffect(() => {
    let active = true;
    const loadCountries = async () => {
      try {
        const data = await fetchSignupCountries();
        if (!active) return;
        setCountries(data);
        if (data.length === 0) setCountryError('No countries are currently available. Please try again later.');
      } catch (loadError) {
        console.error('Error loading countries:', loadError);
        if (active) setCountryError('Countries could not be loaded. Refresh the page and try again.');
      }
    };
    void loadCountries();
    return () => {
      active = false;
    };
  }, []);

  const selectedCountry = countries.find((country) => country.id === countryId);

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (value) {
      setPasswordErrors(validatePassword(value));
    } else {
      setPasswordErrors([]);
    }
  };

  const handleFullNameChange = (value: string) => {
    setFullName(value);
    setError('');
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFullName = normalizeFullName(fullName);

    const emailError = validateEmail(normalizedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    // Validate full name
    const nameError = validateFullName(normalizedFullName);
    if (nameError) {
      setError(nameError);
      return;
    }

    // Validate password
    const pwErrors = validatePassword(password);
    if (pwErrors.length > 0) {
      setPasswordErrors(pwErrors);
      return;
    }

    if (!selectedCountry) {
      setError('Please select your country');
      return;
    }

    setLoading(true);

    try {
      const result = await signUp(
        normalizedEmail,
        password,
        role,
        normalizedFullName,
        selectedCountry.currencyCode,
        undefined,
        countryId,
      );

      if (result.success) {
        setIdentityVerified(false);
        setOtpStep(true);
        setSecondsRemaining(60);
        setLoading(false);
      } else {
        const msg = result.error?.message || 'Failed to sign up';
        const lowered = msg.toLowerCase();
        const looksLikeExisting = lowered.includes('already exists') || lowered.includes('already registered') || lowered.includes('already been registered') || lowered.includes('duplicate key');
        setError(looksLikeExisting ? existingEmailMessage : msg);
        setLoading(false);
      }
    } catch (err: any) {
      const msg = err.message || '';
      const lowered = msg.toLowerCase();
      const looksLikeExisting = lowered.includes('already exists') || lowered.includes('already registered') || lowered.includes('already been registered') || lowered.includes('duplicate key');
      setError(looksLikeExisting ? existingEmailMessage : (msg || 'An error occurred during signup'));
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identityVerified && !/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }

    setLoading(true);
    if (!identityVerified) {
      const result = await confirmSignUp(
        email.trim().toLowerCase(),
        otp,
        password,
        normalizeFullName(fullName),
        role,
      );
      if (!result.success) {
        setError(result.error?.message || 'Could not verify the code.');
        setLoading(false);
        return;
      }
      setIdentityVerified(true);
    }

    const profileResult = await saveSignupProfile({
      fullName: normalizeFullName(fullName),
      countryId,
    });
    if (profileResult.success) {
      navigate('/', { replace: true });
    } else {
      setError(`Your account is verified, but your profile could not be saved. ${profileResult.error?.message || 'Please retry.'}`);
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (secondsRemaining > 0 || loading) return;
    setError('');
    setLoading(true);
    const result = await signUp(
      email.trim().toLowerCase(),
      password,
      role,
      normalizeFullName(fullName),
      selectedCountry?.currencyCode,
      undefined,
      countryId || undefined,
    );
    if (result.success) {
      setOtp('');
      setIdentityVerified(false);
      setSecondsRemaining(60);
    } else {
      setError(result.error?.message || 'Could not resend the code.');
    }
    setLoading(false);
  };

  const getLoginLink = () => {
    if (role === 'seller') return '/seller/login';
    return '/login';
  };

  return (
    <>

      <BuyerAuthLayout pageTitle="Create account">
      <div className="auth-card auth-card--buyer">
        <Link
          to="/"
          className="auth-top-link"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
        <AuthCardHeader title="Create your account" />

        <form className="space-y-4" onSubmit={otpStep ? handleOtpSubmit : handleDetailsSubmit}>
            {error && (
              <div className="auth-alert auth-alert--error">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {otpStep ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600" role="status">
                  Enter the 6-digit verification code sent to <strong>{email.trim().toLowerCase()}</strong>.
                </p>
                <div>
                  <label htmlFor="signup-email-otp" className="auth-label block mb-2">
                    Email verification code
                  </label>
                  {identityVerified ? (
                    <p className="text-sm text-green-700" role="status">
                      Email verified. Save your profile to finish creating your account.
                    </p>
                  ) : (
                    <input
                      id="signup-email-otp"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="auth-input text-center text-xl tracking-[0.35em]"
                      placeholder="000000"
                    />
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading || (!identityVerified && otp.length !== 6)}
                  className="auth-submit-btn-primary disabled:opacity-50"
                >
                  {loading ? (identityVerified ? 'Saving profile...' : 'Verifying...') : (identityVerified ? 'Retry profile save' : 'Verify code and create account')}
                </button>
                <div className="flex items-center justify-between text-sm">
                  {!identityVerified && (
                    <>
                      <button type="button" className="auth-footer-link" onClick={() => setOtpStep(false)}>
                        Change signup details
                      </button>
                      <button
                        type="button"
                        className="auth-footer-link disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={loading || secondsRemaining > 0}
                        onClick={() => void handleResendCode()}
                      >
                        {secondsRemaining > 0 ? `Resend code in ${secondsRemaining}s` : 'Resend code'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="country" className="auth-label block mb-2">
                  Country
                </label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <select
                    id="country"
                    value={countryId}
                    onChange={(event) => setCountryId(event.target.value)}
                    className="auth-select"
                  >
                    <option value="">Select your country</option>
                    {countries.map((country) => (
                      <option key={country.id} value={country.id}>
                        {country.countryName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 pointer-events-none" />
                </div>
                {selectedCountry && (
                  <p className="mt-1 text-xs text-gray-500">
                    Currency: <span className="text-black font-semibold">{selectedCountry.currencyCode}</span>
                  </p>
                )}
                {countryError && <p className="mt-1 text-xs text-red-600" role="alert">{countryError}</p>}
              </div>

              <div>
                <label htmlFor="fullName" className="auth-label block mb-2">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => handleFullNameChange(e.target.value)}
                    className="auth-input"
                    placeholder="Enter your full name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="auth-label block mb-2">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="auth-input"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="auth-label block mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => handlePasswordChange(e.target.value)}
                    className={`auth-input auth-input--toggle ${
                      passwordErrors.length > 0 ? '!border-red-300 focus:!border-red-500 focus:!ring-red-500/15' : ''
                    }`}
                    placeholder="Create a strong password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {passwordErrors.length === 0 && (
                  <p className="auth-field-hint">
                    Use 8+ characters with a mix of letters, numbers &amp; symbols.
                  </p>
                )}
                {passwordErrors.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {passwordErrors.map((err, idx) => (
                      <p key={idx} className="text-xs text-red-600 flex items-start gap-2">
                        <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                        {err}
                      </p>
                    ))}
                  </div>
                )}
              </div>

            <div>
              <button
                type="submit"
                disabled={loading || passwordErrors.length > 0 || !fullName || !email || !password || !countryId || countries.length === 0}
                className="auth-submit-btn-primary disabled:opacity-50"
              >
                {loading ? 'Sending verification code...' : 'Create account'}
              </button>
            </div>

            {role === 'user' && (
              <Link
                to="/buyer-signup-via-phone"
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#0c3976]/20 bg-[#0c3976]/5 px-3 text-sm font-semibold text-[#0c3976] transition-colors hover:bg-[#0c3976]/10"
              >
                <Phone className="h-4 w-4" />
                Sign up using Phone number
              </Link>
            )}
            </div>
            )}

            {!otpStep && (
            <div className="text-center text-xs text-slate-600">
              Already have an account?{' '}
              <Link to={getLoginLink()} className="auth-footer-link">
                Sign in
              </Link>
            </div>
            )}
          </form>
      </div>
    </BuyerAuthLayout>
    </>
  );
};
