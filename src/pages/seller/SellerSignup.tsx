import React, { useState, useEffect } from 'react';
import { logger } from '../../utils/logger';
import {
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
  CheckCircle2,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { validateEmail, validatePassword, validateFullName, validatePhone, normalizeFullName } from '../../utils/validation';
import { BrandLogo } from '../../components/common/BrandLogo';
import { fetchSignupBusinessTypes, fetchSignupCountries, type SignupBusinessType, type SignupCountry } from '../../lib/signupDataService';
import { FullScreenSkeletonOverlay } from '../../components/common/Skeleton';
import { OtpCodeBoxes } from '../../components/auth/OtpCodeBoxes';

type SignupStep = 'details' | 'mobile_otp' | 'email_otp' | 'business_details';

const SellerSignup: React.FC = () => {
  const existingEmailMessage = 'A user account already exists with this email address. Please use another email address.';
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Processing...');
  const [countries, setCountries] = useState<SignupCountry[]>([]);
  const [businessTypes, setBusinessTypes] = useState<SignupBusinessType[]>([]);
  const [dataError, setDataError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [step, setStep] = useState<SignupStep>('details');

  // OTP states
  const [mobileOtp, setMobileOtp] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [mobileSecondsRemaining, setMobileSecondsRemaining] = useState(60);
  const [emailSecondsRemaining, setEmailSecondsRemaining] = useState(60);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    countryId: '',
    mobile: '',
    password: '',
    businessTypeId: '',
    businessName: '',
    businessEmail: '',
    acceptedTerms: false,
  });

  const navigate = useNavigate();
  const { signUp, confirmSignUp, saveSignupProfile, sendPhoneCode, verifyPhoneCode } = useAuth();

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
        if (countryData.length > 0) {
          setFormData(prev => ({ ...prev, countryId: prev.countryId || countryData[0].id }));
        }
        if (businessTypeData.length > 0) {
          setFormData(prev => ({ ...prev, businessTypeId: prev.businessTypeId || businessTypeData[0].id }));
        }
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

  // Timers for OTP resend
  useEffect(() => {
    if (step === 'mobile_otp' && mobileSecondsRemaining > 0) {
      const timer = window.setTimeout(() => setMobileSecondsRemaining(r => r - 1), 1000);
      return () => window.clearTimeout(timer);
    }
  }, [step, mobileSecondsRemaining]);

  useEffect(() => {
    if (step === 'email_otp' && emailSecondsRemaining > 0) {
      const timer = window.setTimeout(() => setEmailSecondsRemaining(r => r - 1), 1000);
      return () => window.clearTimeout(timer);
    }
  }, [step, emailSecondsRemaining]);

  const selectedCountry = countries.find((country) => country.id === formData.countryId);

  const handlePasswordChange = (value: string) => {
    setFormData({ ...formData, password: value });
    if (value) {
      setPasswordErrors(validatePassword(value));
    } else {
      setPasswordErrors([]);
    }
  };

  // Step 1: Submit Initial Details -> Send Mobile OTP
  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = formData.email.trim().toLowerCase();
    const normalizedFullName = normalizeFullName(formData.fullName);
    const sanitizedMobile = formData.mobile.replace(/\D/g, '');

    const errors = validatePassword(formData.password);
    if (errors.length > 0) {
      setPasswordErrors(errors);
      return;
    }

    const nameError = validateFullName(normalizedFullName);
    if (nameError) {
      setError(nameError);
      return;
    }

    const emailError = validateEmail(normalizedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    if (!selectedCountry) {
      setError('Please select your business country.');
      return;
    }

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
    setLoadingLabel('Sending mobile verification code...');

    try {
      const phoneResult = await sendPhoneCode(phoneNumber);
      setIsLoading(false);
      if (!phoneResult.success) {
        setError(phoneResult.error?.message || 'Could not send SMS verification code. Please check your phone number.');
        return;
      }
      setStep('mobile_otp');
      setMobileSecondsRemaining(60);
    } catch (err: unknown) {
      setIsLoading(false);
      setError((err as Error)?.message || 'Failed to send verification code.');
    }
  };

  // Step 2: Verify Mobile OTP -> Send Email OTP
  const handleVerifyMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(mobileOtp)) {
      setError('Please enter the valid 6-digit code sent to your mobile.');
      return;
    }

    setIsLoading(true);
    setLoadingLabel('Verifying mobile number...');

    try {
      const verifyResult = await verifyPhoneCode(mobileOtp, {
        fullName: normalizeFullName(formData.fullName),
        allowCreate: true,
      });

      if (!verifyResult.success) {
        setError(verifyResult.error?.message || 'Invalid verification code.');
        setIsLoading(false);
        return;
      }

      // Now trigger email signup OTP
      setLoadingLabel('Sending email verification code...');
      const emailResult = await signUp(
        formData.email.trim().toLowerCase(),
        formData.password,
        'seller',
        normalizeFullName(formData.fullName),
        selectedCountry?.currencyCode,
        `${selectedCountry?.phoneIsdCode}${formData.mobile.replace(/\D/g, '')}`,
        formData.countryId,
        formData.businessTypeId,
      );

      setIsLoading(false);
      if (!emailResult.success) {
        const message = emailResult.error?.message || 'Failed to send email verification';
        const lowered = message.toLowerCase();
        const looksLikeExisting = lowered.includes('already exists') || lowered.includes('already registered') || lowered.includes('duplicate key');
        setError(looksLikeExisting ? existingEmailMessage : message);
        return;
      }

      setStep('email_otp');
      setEmailSecondsRemaining(60);
    } catch (err: unknown) {
      setIsLoading(false);
      setError((err as Error)?.message || 'Mobile verification failed.');
    }
  };

  // Step 3: Verify Email OTP -> Proceed to Business Details
  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(emailOtp)) {
      setError('Please enter the valid 6-digit code sent to your email.');
      return;
    }

    setIsLoading(true);
    setLoadingLabel('Verifying email address...');

    const verification = await confirmSignUp(
      formData.email.trim().toLowerCase(),
      emailOtp,
      formData.password,
      normalizeFullName(formData.fullName),
      'seller',
    );

    setIsLoading(false);
    if (!verification.success) {
      setError(verification.error?.message || 'Could not verify the email code.');
      return;
    }

    // Move to Business Details step
    setStep('business_details');
  };

  // Step 4: Business Details Submit -> Complete Signup & Dashboard
  const handleBusinessDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.businessTypeId) {
      setError('Please select a business registration type.');
      return;
    }
    if (!formData.businessName.trim()) {
      setError('Please enter your business or brand name.');
      return;
    }
    if (!formData.acceptedTerms) {
      setError('You must accept terms & policies and confirm you are above 18 years old.');
      return;
    }

    setIsLoading(true);
    setLoadingLabel('Setting up your seller store...');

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

    setIsLoading(false);
    if (profileResult.success) {
      navigate('/seller/dashboard', { replace: true });
    } else {
      setError(`Your account was verified, but your business profile could not be saved. ${profileResult.error?.message || 'Please retry.'}`);
    }
  };

  // Resend Mobile OTP
  const handleResendMobileCode = async () => {
    if (mobileSecondsRemaining > 0 || isLoading) return;
    setError('');
    setIsLoading(true);
    setLoadingLabel('Resending SMS code...');
    const country = countries.find((item) => item.id === formData.countryId);
    const phoneNumber = `${country?.phoneIsdCode || ''}${formData.mobile.replace(/\D/g, '')}`;
    const result = await sendPhoneCode(phoneNumber);
    setIsLoading(false);
    if (result.success) {
      setMobileOtp('');
      setMobileSecondsRemaining(60);
    } else {
      setError(result.error?.message || 'Could not resend code.');
    }
  };

  // Resend Email OTP
  const handleResendEmailCode = async () => {
    if (emailSecondsRemaining > 0 || isLoading) return;
    setError('');
    setIsLoading(true);
    setLoadingLabel('Resending email code...');
    const country = countries.find((item) => item.id === formData.countryId);
    const phoneNumber = `${country?.phoneIsdCode || ''}${formData.mobile.replace(/\D/g, '')}`;
    const result = await signUp(
      formData.email.trim().toLowerCase(),
      formData.password,
      'seller',
      normalizeFullName(formData.fullName),
      country?.currencyCode,
      phoneNumber,
      formData.countryId,
      formData.businessTypeId,
    );
    setIsLoading(false);
    if (result.success) {
      setEmailOtp('');
      setEmailSecondsRemaining(60);
    } else {
      setError(result.error?.message || 'Could not resend email code.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a1628] text-white flex flex-col">
      {isLoading && <FullScreenSkeletonOverlay variant="auth" label={loadingLabel} />}
      {/* Hidden container required by Firebase phone auth reCAPTCHA */}
      <div id="firebase-phone-recaptcha" className="hidden"></div>

      {/* Unchanged Header */}
      <header className="h-20 bg-[#0c3976] border-b border-blue-900/60 px-6 sm:px-12 flex items-center justify-between shrink-0 shadow-lg">
        <Link to="/" className="inline-flex items-center">
          <BrandLogo className="h-10 w-36 object-contain" />
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm text-blue-200 hidden sm:inline">Already selling with us?</span>
          <Link
            to="/seller/login"
            className="rounded-lg bg-white/10 hover:bg-white/20 text-white px-4 py-2 text-sm font-semibold transition-colors border border-white/20"
          >
            Seller Sign In
          </Link>
        </div>
      </header>

      {/* Full screen split design */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-5rem)]">
        {/* Left Side Half Section: Attractive Design & Value Props */}
        <div className="lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-[#0c3976] via-[#092b5a] to-[#051630] p-8 sm:p-12 lg:p-16 flex flex-col justify-center border-r border-blue-900/40">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold mb-6 border border-blue-400/30">
              <ShieldCheck className="w-4 h-4" /> Global Seller Partner Network
            </div>
            
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.2] mb-6">
              Start your global business journey with <span className="text-blue-400">Agtrenz</span>
            </h1>

            <p className="text-blue-200/90 text-base sm:text-lg mb-8 leading-relaxed">
              Join thousands of successful entrepreneurs scaling their brands internationally with our enterprise-grade marketplace infrastructure.
            </p>

            <ul className="space-y-4 text-blue-100 font-medium">
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-500/30 flex items-center justify-center text-blue-300 shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span>Expose products to millions of buyers worldwide</span>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-500/30 flex items-center justify-center text-blue-300 shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span>Maximize potential with global availability</span>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-500/30 flex items-center justify-center text-blue-300 shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span>No premium plan drama &amp; 100% free signup and selling</span>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-500/30 flex items-center justify-center text-blue-300 shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span>Worldwide shipping &amp; fast payout</span>
              </li>
            </ul>

            <div className="mt-12 pt-8 border-t border-blue-800/60 flex items-center gap-6">
              <div>
                <p className="text-2xl font-bold text-white">0%</p>
                <p className="text-xs text-blue-300">Listing Fees</p>
              </div>
              <div className="h-8 w-px bg-blue-800/60" />
              <div>
                <p className="text-2xl font-bold text-white">190+</p>
                <p className="text-xs text-blue-300">Destination Countries</p>
              </div>
              <div className="h-8 w-px bg-blue-800/60" />
              <div>
                <p className="text-2xl font-bold text-white">24/7</p>
                <p className="text-xs text-blue-300">Seller Support</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Half Section: Seller Signup Card & Steps */}
        <div className="lg:col-span-6 bg-slate-50 text-slate-900 p-6 sm:p-12 lg:p-16 flex items-center justify-center">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8 sm:p-10">
            
            {/* Step indicator */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                  {step === 'details' && 'Step 1 of 4 • Account Credentials'}
                  {step === 'mobile_otp' && 'Step 2 of 4 • Mobile Verification'}
                  {step === 'email_otp' && 'Step 3 of 4 • Email Verification'}
                  {step === 'business_details' && 'Step 4 of 4 • Business Profile'}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                  Create account and unlock global opportunities.
                </h2>
              </div>
            </div>

            {error && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-700 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {dataError && step === 'details' && (
              <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-800 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{dataError}</span>
              </div>
            )}

            {/* STEP 1: INITIAL DETAILS FORM */}
            {step === 'details' && (
              <form onSubmit={handleDetailsSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Business Country</label>
                  <div className="relative">
                    <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <select
                      required
                      value={formData.countryId}
                      onChange={(e) => setFormData({ ...formData, countryId: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-10 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                      disabled={countries.length === 0 || Boolean(dataError)}
                    >
                      <option value="" disabled>Select your country</option>
                      {countries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.countryName} ({c.currencyCode})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="text"
                      required
                      placeholder="Enter your legal full name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Business Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="email"
                      required
                      placeholder="you@yourbusiness.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Mobile Number</label>
                  <div className="flex gap-2">
                    <div className="w-28 shrink-0 bg-slate-100 border border-slate-300 text-slate-800 rounded-xl px-3 text-xs font-bold flex items-center justify-center select-none shadow-sm">
                      {selectedCountry?.phoneIsdCode || '+0'}
                    </div>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="tel"
                        required
                        placeholder="Mobile number"
                        value={formData.mobile}
                        onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Create a strong password (8+ chars)"
                      value={formData.password}
                      onChange={(e) => handlePasswordChange(e.target.value)}
                      className={`w-full rounded-xl border bg-white py-3 pl-10 pr-12 text-sm text-slate-900 outline-none transition-all ${
                        passwordErrors.length > 0 ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15' : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/15'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {passwordErrors.length > 0 && (
                    <div className="space-y-1 mt-1.5">
                      {passwordErrors.map((errText, idx) => (
                        <p key={idx} className="text-xs text-red-600 flex items-center gap-1">
                          <AlertCircle size={12} /> {errText}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading || passwordErrors.length > 0 || !formData.countryId}
                  className="w-full mt-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3.5 text-sm font-bold shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2"
                >
                  Continue &amp; Verify Phone
                </button>
              </form>
            )}

            {/* STEP 2: MOBILE OTP VERIFICATION */}
            {step === 'mobile_otp' && (
              <form onSubmit={handleVerifyMobileOtp} className="space-y-6">
                <div className="space-y-2">
                  <p className="text-sm text-slate-600">
                    We sent a 6-digit verification code via SMS to your mobile number ending with <strong>{formData.mobile.slice(-4)}</strong>.
                  </p>
                  <OtpCodeBoxes
                    value={mobileOtp}
                    onChange={setMobileOtp}
                    length={6}
                    label="Enter mobile OTP code"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || mobileOtp.length !== 6}
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3.5 text-sm font-bold shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2"
                >
                  Verify Phone Number
                </button>

                <div className="flex items-center justify-between text-xs pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('details')}
                    className="text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1"
                  >
                    <ArrowLeft size={14} /> Back to details
                  </button>
                  <button
                    type="button"
                    disabled={mobileSecondsRemaining > 0 || isLoading}
                    onClick={() => void handleResendMobileCode()}
                    className="text-blue-600 hover:text-blue-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {mobileSecondsRemaining > 0 ? `Resend code in ${mobileSecondsRemaining}s` : 'Resend Code'}
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: EMAIL OTP VERIFICATION */}
            {step === 'email_otp' && (
              <form onSubmit={handleVerifyEmailOtp} className="space-y-6">
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                    <span>Mobile number successfully verified!</span>
                  </div>
                  <p className="text-sm text-slate-600 pt-2">
                    We sent a 6-digit verification code to your email <strong>{formData.email.trim().toLowerCase()}</strong>.
                  </p>
                  <OtpCodeBoxes
                    value={emailOtp}
                    onChange={setEmailOtp}
                    length={6}
                    label="Enter email verification code"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || emailOtp.length !== 6}
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3.5 text-sm font-bold shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2"
                >
                  Verify Email &amp; Continue
                </button>

                <div className="flex items-center justify-between text-xs pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('mobile_otp')}
                    className="text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1"
                  >
                    <ArrowLeft size={14} /> Back to phone verification
                  </button>
                  <button
                    type="button"
                    disabled={emailSecondsRemaining > 0 || isLoading}
                    onClick={() => void handleResendEmailCode()}
                    className="text-blue-600 hover:text-blue-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {emailSecondsRemaining > 0 ? `Resend code in ${emailSecondsRemaining}s` : 'Resend Code'}
                  </button>
                </div>
              </form>
            )}

            {/* STEP 4: BUSINESS DETAILS */}
            {step === 'business_details' && (
              <form onSubmit={handleBusinessDetailsSubmit} className="space-y-5">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                  <span>Email &amp; phone verified successfully! Now set up your store.</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Business / Registration Type</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <select
                      value={formData.businessTypeId}
                      onChange={(e) => setFormData({ ...formData, businessTypeId: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-10 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                      required
                      disabled={businessTypes.length === 0}
                    >
                      <option value="" disabled>Select business type</option>
                      {businessTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.typeName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Business Name / Brand</label>
                  <div className="relative">
                    <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Acme Global Trading LLC"
                      value={formData.businessName}
                      onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Business Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="email"
                      required
                      placeholder="support@yourbusiness.com"
                      value={formData.businessEmail}
                      onChange={(e) => setFormData({ ...formData, businessEmail: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={formData.acceptedTerms}
                      onChange={(e) => setFormData({ ...formData, acceptedTerms: e.target.checked })}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-600 leading-relaxed">
                      I accept the{' '}
                      <Link to="/terms" className="text-blue-600 font-semibold hover:underline" target="_blank">
                        Terms &amp; Policies
                      </Link>{' '}
                      and confirm that I am above 18 years old and authorized to conduct business.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !formData.acceptedTerms || !formData.businessName.trim()}
                  className="w-full mt-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3.5 text-sm font-bold shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2"
                >
                  Continue to Seller Dashboard
                </button>
              </form>
            )}

            <div className="text-center mt-6 pt-4 border-t border-slate-100">
              <p className="text-slate-500 text-xs">
                Already have a seller account?{' '}
                <Link to="/seller/login" className="text-blue-600 font-bold hover:underline">
                  Sign in
                </Link>
              </p>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};

export default SellerSignup;
