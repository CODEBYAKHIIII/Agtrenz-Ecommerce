import React, { useState, useEffect } from 'react';
import { logger } from '../../utils/logger';
import {
  Loader2,
  Mail,
  User,
  Lock,
  Globe,
  Briefcase,
  Phone,
  ChevronDown,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { validateEmail, validatePassword, validateFullName, validatePhone, normalizeFullName } from '../../utils/validation';
import { AuthCardHeader } from '../../components/auth/AuthCardHeader';
import { fetchSignupBusinessTypes, fetchSignupCountries, type SignupBusinessType, type SignupCountry } from '../../lib/signupDataService';

const SellerSignup: React.FC = () => {
  const existingEmailMessage = 'A user account already exists with this email address. Please use another email address.';
  const [isLoading, setIsLoading] = useState(false);
  const [countries, setCountries] = useState<SignupCountry[]>([]);
  const [businessTypes, setBusinessTypes] = useState<SignupBusinessType[]>([]);
  const [dataError, setDataError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [identityVerified, setIdentityVerified] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    countryId: '',
    businessTypeId: '',
    mobile: '',
    password: '',
  });
  const navigate = useNavigate();
  const { signUp, confirmSignUp, saveSignupProfile } = useAuth();

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        const [countryData, businessTypeData] = await Promise.all([
          fetchSignupCountries(),
          fetchSignupBusinessTypes(),
        ]);
        if (!active) return;
        setCountries(countryData);
        setBusinessTypes(businessTypeData);
        if (countryData.length === 0 || businessTypeData.length === 0) {
          setDataError('Required signup data is unavailable. Refresh the page and try again.');
        }
      } catch (error) {
        logger.error(error as Error, { context: 'Error fetching data for signup' });
        if (active) setDataError('Required signup data could not be loaded. Refresh the page and try again.');
      }
    };

    void fetchData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!otpStep || secondsRemaining <= 0) return;
    const timer = window.setTimeout(() => setSecondsRemaining((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [otpStep, secondsRemaining]);

  const selectedCountry = countries.find((country) => country.id === formData.countryId);

  const handlePasswordChange = (value: string) => {
    setFormData({ ...formData, password: value });
    if (value) {
      setPasswordErrors(validatePassword(value));
    } else {
      setPasswordErrors([]);
    }
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = formData.email.trim().toLowerCase();
    const normalizedFullName = normalizeFullName(formData.fullName);
    const sanitizedMobile = formData.mobile.replace(/\D/g, '');

    // Validate password
    const errors = validatePassword(formData.password);
    if (errors.length > 0) {
      setPasswordErrors(errors);
      return;
    }

    // Validate full name (first letter must be capital)
    const nameError = validateFullName(normalizedFullName);
    if (nameError) {
      setError(nameError);
      return;
    }

    // Validate email
    const emailError = validateEmail(normalizedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    if (!selectedCountry || !formData.businessTypeId) {
      setError('Please select a country and business type');
      return;
    }

    // Validate phone (required for sellers)
    const phoneError = validatePhone(sanitizedMobile);
    if (phoneError) {
      setError(phoneError);
      return;
    }

    if (dataError) {
      setError(dataError);
      return;
    }

    const phoneNumber = `${selectedCountry.phoneIsdCode}${sanitizedMobile}`;
    setIsLoading(true);
    const result = await signUp(
      normalizedEmail,
      formData.password,
      'seller',
      normalizedFullName,
      selectedCountry.currencyCode,
      phoneNumber,
      formData.countryId,
      formData.businessTypeId,
    );
    setIsLoading(false);

    if (!result.success) {
      const message = result.error?.message || 'Failed to sign up';
      const lowered = message.toLowerCase();
      const looksLikeExisting = lowered.includes('already exists') || lowered.includes('already registered') || lowered.includes('already been registered') || lowered.includes('duplicate key');
      setError(looksLikeExisting ? existingEmailMessage : message);
      return;
    }

    setIdentityVerified(false);
    setOtpStep(true);
    setSecondsRemaining(60);
  };

  const handleOtpSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!identityVerified && !/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }

    setIsLoading(true);
    if (!identityVerified) {
      const verification = await confirmSignUp(
        formData.email.trim().toLowerCase(),
        otp,
        formData.password,
        normalizeFullName(formData.fullName),
        'seller',
      );
      if (!verification.success) {
        setError(verification.error?.message || 'Could not verify the code.');
        setIsLoading(false);
        return;
      }
      setIdentityVerified(true);
    }

    const country = countries.find((item) => item.id === formData.countryId);
    const phone = country
      ? `${country.phoneIsdCode}${formData.mobile.replace(/\D/g, '')}`
      : undefined;
    const profileResult = await saveSignupProfile({
      fullName: normalizeFullName(formData.fullName),
      countryId: formData.countryId,
      businessTypeId: formData.businessTypeId,
      phone,
    });
    if (profileResult.success) {
      navigate('/seller/dashboard', { replace: true });
    } else {
      setError(`Your account is verified, but your profile could not be saved. ${profileResult.error?.message || 'Please retry.'}`);
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (secondsRemaining > 0 || isLoading) return;
    setError('');
    setIsLoading(true);
    const country = countries.find((item) => item.id === formData.countryId);
    const phone = country
      ? `${country.phoneIsdCode}${formData.mobile.replace(/\D/g, '')}`
      : undefined;
    const result = await signUp(
      formData.email.trim().toLowerCase(),
      formData.password,
      'seller',
      normalizeFullName(formData.fullName),
      country?.currencyCode,
      phone,
      formData.countryId,
      formData.businessTypeId,
    );
    if (result.success) {
      setOtp('');
      setIdentityVerified(false);
      setSecondsRemaining(60);
    } else {
      setError(result.error?.message || 'Could not resend the code.');
    }
    setIsLoading(false);
  };

  return (
    <div className="seller-auth-shell">
      <div className="auth-card auth-card--seller">
          <Link
            to="/"
            className="auth-top-link"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>

        <AuthCardHeader title="Create My Store" />

            <div className="bg-transparent p-0">
              <form onSubmit={otpStep ? handleOtpSubmit : handleDetailsSubmit} className="space-y-4">
                {error && (
                  <div className="auth-alert auth-alert--error">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                {dataError && !otpStep && (
                  <div className="auth-alert auth-alert--error" role="alert">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{dataError}</span>
                  </div>
                )}

                {otpStep ? (
                  <div className="space-y-4">
                    {identityVerified ? (
                      <p className="text-sm text-green-700" role="status">
                        Email verified. Save your seller profile to finish creating your account.
                      </p>
                    ) : (
                      <>
                        <p className="text-sm text-slate-600" role="status">
                          Enter the 6-digit verification code sent to <strong>{formData.email.trim().toLowerCase()}</strong>.
                        </p>
                        <div>
                          <label htmlFor="seller-signup-email-otp" className="auth-label">Email verification code</label>
                          <input
                            id="seller-signup-email-otp"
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
                        </div>
                      </>
                    )}
                    <button
                      type="submit"
                      disabled={isLoading || (!identityVerified && otp.length !== 6)}
                      className="auth-submit-btn-primary mt-2 flex items-center justify-center gap-2"
                    >
                      {isLoading
                        ? <Loader2 className="animate-spin" size={20} />
                        : identityVerified ? 'Retry profile save' : 'Verify code and create account'}
                    </button>
                    {!identityVerified && (
                      <div className="flex items-center justify-between text-sm">
                        <button type="button" className="auth-footer-link" onClick={() => setOtpStep(false)}>
                          Change signup details
                        </button>
                        <button
                          type="button"
                          className="auth-footer-link disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={isLoading || secondsRemaining > 0}
                          onClick={() => void handleResendCode()}
                        >
                          {secondsRemaining > 0 ? `Resend code in ${secondsRemaining}s` : 'Resend code'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                <div className="space-y-2">
                  <label className="auth-label">Business Country</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <select
                      required
                      value={formData.countryId}
                      onChange={(e) => setFormData({ ...formData, countryId: e.target.value })}
                      className="auth-select"
                      disabled={countries.length === 0 || Boolean(dataError)}
                    >
                      <option value="" disabled>Select your country</option>
                      {countries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.countryName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="auth-label">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input
                      type="text"
                      required
                      placeholder="Enter legal name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="auth-input"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="auth-label">Business Type</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <select
                      value={formData.businessTypeId}
                      onChange={(e) => setFormData({ ...formData, businessTypeId: e.target.value })}
                      className="auth-select"
                      required
                      disabled={businessTypes.length === 0 || Boolean(dataError)}
                    >
                      <option value="" disabled>Select business type</option>
                      {businessTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.typeName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="auth-label">Business Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="auth-input"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="auth-label">Mobile Number</label>
                  <div className="flex gap-2">
                    <div className="w-24 shrink-0 bg-slate-50 border border-slate-200 text-slate-600 rounded-lg px-3 h-9 text-sm font-semibold flex items-center justify-center select-none">
                      {selectedCountry?.phoneIsdCode || '+0'}
                    </div>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                      <input
                        type="tel"
                        required
                        placeholder="Mobile number"
                        value={formData.mobile}
                        onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        className="auth-input"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="auth-label">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Create a strong password"
                      value={formData.password}
                      onChange={(e) => handlePasswordChange(e.target.value)}
                      className={`auth-input auth-input--toggle ${
                        passwordErrors.length > 0 ? '!border-red-300 focus:!border-red-500 focus:!ring-red-500/15' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                    <div className="space-y-1 mt-2">
                      {passwordErrors.map((error, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs text-red-600">
                          <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                          <span>{error}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading || passwordErrors.length > 0 || Boolean(dataError) || !formData.countryId || !formData.businessTypeId}
                  className="auth-submit-btn-primary mt-2 flex items-center justify-center gap-2"
                >
                  {isLoading ? <Loader2 className="animate-spin" size={20} /> : 'Create account'}
                </button>

                <div className="text-center">
                  <p className="text-slate-600 text-xs">
                    Already a seller?{' '}
                    <Link to="/seller/login" className="auth-footer-link">
                      Sign in
                    </Link>
                  </p>
                </div>
                  </>
                )}
              </form>
            </div>
      </div>
    </div>
  );
};

export default SellerSignup;
