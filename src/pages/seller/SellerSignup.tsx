import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import {
  ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Globe2, LockKeyhole,
  Mail, Phone, ShieldCheck, Store, UserRound, AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  normalizeFullName,
} from '../../utils/validation';
import { BrandLogo } from '../../components/common/BrandLogo';
import {
  fetchSignupBusinessTypes, fetchSignupCountries,
  type SignupBusinessType, type SignupCountry,
} from '../../lib/signupDataService';
import { FullScreenSkeletonOverlay } from '../../components/common/Skeleton';
import { OtpCodeBoxes } from '../../components/auth/OtpCodeBoxes';

type SignupStep = 'account' | 'otp' | 'business';

const fieldClass = 'w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#2F631B] focus:ring-2 focus:ring-[#2F631B]/10';
const labelClass = 'mb-1 block text-[11px] font-semibold text-slate-700';

const SellerSignup: React.FC = () => {
  const navigate = useNavigate();
  const { signUp, confirmSignUp, saveSignupProfile } = useAuth();
  const [step, setStep] = useState<SignupStep>('account');
  const [countries, setCountries] = useState<SignupCountry[]>([]);
  const [businessTypes, setBusinessTypes] = useState<SignupBusinessType[]>([]);
  const [loading, setLoading] = useState(false);
  const [businessLoading, setBusinessLoading] = useState(false);
  const [error, setError] = useState('');
  const [otp, setOtp] = useState('');
  const [resending, setResending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(60);
  const resendKey = 'agtrenz_seller_signup_resend_at';
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    fullName: '', email: '', password: '', countryId: '', mobile: '',
    businessTypeId: '', businessName: '', businessEmail: '', acceptedTerms: false,
  });

  useEffect(() => { if (step !== 'otp') return; const tick = () => { const until = Number(sessionStorage.getItem(resendKey) || 0); setResendSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000))); }; if (!sessionStorage.getItem(resendKey)) sessionStorage.setItem(resendKey, String(Date.now() + 60000)); tick(); const timer = window.setInterval(tick, 1000); return () => window.clearInterval(timer); }, [step]);
  const resendOtp = async () => { if (resendSeconds > 0 || resending || loading) return; setError(''); setResending(true); const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: form.email.trim().toLowerCase() }); setResending(false); if (resendError) { setError(resendError.message || 'Could not resend the verification code.'); return; } sessionStorage.setItem(resendKey, String(Date.now() + 60000)); setResendSeconds(60); setOtp(''); };
  const selectedCountry = useMemo(
    () => countries.find((country) => country.id === form.countryId),
    [countries, form.countryId],
  );

  useEffect(() => {
    let active = true;
    const resume = async () => {
      try {
        const saved = localStorage.getItem('agtrenz_seller_signup');
        if (saved) {
          const draft = JSON.parse(saved);
          if (active) setForm(current => ({ ...current, ...draft, password: '', mobile: draft.mobile || '' }));
        }
        const { data: { session } } = await supabase.auth.getSession();
        const authUser = session?.user;
        // Older verified seller accounts may not have signup_role metadata.
        // Only allow metadata-less recovery when the seller login explicitly
        // redirects here with resume=1.
        const resumeRequested = new URLSearchParams(window.location.search).get('resume') === '1';
        const signupRole = authUser?.user_metadata?.signup_role;
        if (
          authUser?.email_confirmed_at &&
          authUser.user_metadata?.signup_completed !== true &&
          (signupRole === 'seller' || (!signupRole && resumeRequested))
        ) {
          const { data: appRole, error: roleError } = await supabase.rpc('get_my_app_role');
          if (roleError) throw roleError;
          if (appRole === null && active) {
            setForm(current => ({
              ...current,
              email: authUser.email || current.email,
              fullName: authUser.user_metadata?.full_name || current.fullName,
              password: '',
            }));
            setStep('business');
          }
        }
      } catch {
        localStorage.removeItem('agtrenz_seller_signup');
      }
    };
    void resume();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const { password: _password, ...safeDraft } = form;
    localStorage.setItem('agtrenz_seller_signup', JSON.stringify(safeDraft));
  }, [form]);

  useEffect(() => {
    fetchSignupCountries()
      .then((rows) => {
        setCountries(rows);
        setForm((current) => ({
          ...current,
          countryId: current.countryId || rows.find((country) => country.countryCodeAlpha2 === 'IN')?.id || rows[0]?.id || '',
        }));
      })
      .catch(() => setError('Country information could not be loaded. Please refresh and try again.'));
  }, []);

  useEffect(() => {
    if (step !== 'business' || !form.countryId) return;
    let active = true;
    setBusinessLoading(true);
    setBusinessTypes([]);
    setForm((current) => ({ ...current, businessTypeId: '' }));
    fetchSignupBusinessTypes(form.countryId)
      .then((rows) => { if (active) setBusinessTypes(rows); })
      .catch(() => { if (active) setError('Business types for this country could not be loaded.'); })
      .finally(() => { if (active) setBusinessLoading(false); });
    return () => { active = false; };
  }, [step, form.countryId]);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const name = normalizeFullName(form.fullName);

    setLoading(true);
    const result = await signUp(form.email, form.password, 'seller', name);
    setLoading(false);
    if (!result.success) {
      setError(result.error?.message || 'Unable to send the verification code.');
      return;
    }
    localStorage.setItem('agtrenz_seller_signup', JSON.stringify({
      ...form, password: '', fullName: name, email: form.email.trim().toLowerCase(),
    }));
    sessionStorage.setItem(resendKey, String(Date.now() + 60000)); setResendSeconds(60);
    setStep('otp');
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const result = await confirmSignUp(
      form.email, otp, form.password, normalizeFullName(form.fullName), 'seller',
    );
    setLoading(false);
    if (!result.success) {
      setError(result.error?.message || 'Email verification failed. Check the code and try again.');
      return;
    }
    setStep('business');
  };

  const handleComplete = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.acceptedTerms) { setError('Please accept the terms and policies to continue.'); return; }

    setLoading(true);
    const phone = selectedCountry
      ? selectedCountry.phoneIsdCode + form.mobile.replace(/\D/g, '')
      : form.mobile.replace(/\D/g, '');
    const result = await saveSignupProfile({
      fullName: normalizeFullName(form.fullName),
      countryId: form.countryId,
      businessTypeId: form.businessTypeId,
      phone,
      businessName: form.businessName.trim(),
      businessEmail: form.businessEmail.trim() || undefined,
      role: 'seller',
    });
    setLoading(false);
    if (!result.success) {
      const message = result.error?.message || '';
      if (message.includes('users_phone_unique') || message.includes('duplicate key value violates unique constraint') || message.toLowerCase().includes('already registered to another agtrenz account')) {
        setError('This mobile number is already registered to another AGTRENZ account. Use a different number, or sign in to the account that already uses it.');
      } else {
        const friendlyMessage = message.includes('Enter a valid phone number')
          ? 'Enter a valid mobile number, including the correct country code.'
          : message.toLowerCase().includes('network') || message.toLowerCase().includes('fetch')
            ? 'We could not connect to AGTRENZ. Check your internet connection and try again.'
            : 'We could not save your seller details. Your email is verified and your progress is saved. Please try again.';
        setError(friendlyMessage);
      }
      return;
    }
    localStorage.removeItem('agtrenz_seller_signup');
    localStorage.removeItem('agtrenz_pending_signup');
    await supabase.auth.updateUser({ data: { signup_completed: true } });
    navigate('/seller/dashboard', { replace: true });
  };

  const title = step === 'account'
    ? 'Create your seller account'
    : step === 'otp' ? 'Verify your email' : 'Tell us about your business';
  const subtitle = step === 'account'
    ? 'Start selling with AGTRENZ. It only takes a moment.'
    : step === 'otp'
      ? `We sent a 6-digit verification code to ${form.email}.`
      : 'Add your business details to finish setting up your seller account.';

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-slate-900">
      {loading && <FullScreenSkeletonOverlay variant="seller-auth" label={step === 'account' ? 'Creating your account' : step === 'otp' ? 'Verifying email' : 'Saving seller profile'} />}
      <header className="h-14 border-b border-[#e5e9e3] bg-white/95">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/seller" aria-label="Back to seller portal" className="rounded-sm">
            <BrandLogo className="h-9 w-auto max-w-[138px] object-contain" alt="AGTRENZ" />
          </Link>
          <Link to="/seller/login" className="text-sm font-semibold text-[#2F631B] hover:text-[#244E14]">
            Sign in <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-68px)] max-w-5xl items-center gap-6 px-4 py-2 lg:min-h-[calc(100svh-56px)] lg:grid-cols-[0.9fr_1.1fr] lg:px-6">
        <aside className="hidden lg:block">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#eaf2e6] px-3 py-1.5 text-[11px] font-semibold text-[#2F631B]">
            <Globe2 size={15} /> SELL WITH AGTRENZ
          </div>
          <h1 className="max-w-lg text-[28px] font-bold leading-[1.08] tracking-tight text-slate-950 xl:text-[34px]">
            Take your business <span className="text-[#2F631B]">further.</span>
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-5 text-slate-600">
            Reach more customers, manage your store, and grow your business from one place.
          </p>
          <div className="mt-4 space-y-2.5">
            {[
              { icon: Store, title: 'Your store, your control', text: 'Manage products, orders and your business profile.' },
              { icon: Globe2, title: 'Reach more customers', text: 'Make your products available to a wider audience.' },
              { icon: ShieldCheck, title: 'A trusted marketplace', text: 'A clear seller onboarding and verification process.' },
            ].map(({ icon: Icon, title: itemTitle, text }) => (
              <div key={itemTitle} className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#eaf2e6] text-[#2F631B]">
                  <Icon size={16} />
                </span>
                <div>
                  <h2 className="text-[13px] font-semibold text-slate-900">{itemTitle}</h2>
                  <p className="mt-0.5 text-xs leading-4 text-slate-500">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="mx-auto w-full max-w-[440px] rounded-xl border border-[#e4e9e1] bg-white p-3.5 shadow-[0_8px_24px_rgba(31,54,25,0.05)] sm:p-4">
          <div className="mb-3">
            <div className="mb-1.5 flex h-8 w-8 items-center justify-center rounded-md bg-[#eaf2e6] text-[#2F631B]">
              {step === 'account' ? <UserRound size={18} /> : step === 'otp' ? <Mail size={18} /> : <Store size={18} />}
            </div>
            <h2 className="text-lg font-bold tracking-tight text-slate-950">{title}</h2>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{subtitle}</p>
          </div>

          {error && (
            <div role="alert" className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              <AlertCircle size={17} className="mt-0.5 shrink-0" /> <span>{error}</span>
            </div>
          )}

          {step === 'account' && (
            <form onSubmit={handleContinue} className="space-y-2">
              <div>
                <label htmlFor="seller-country" className={labelClass}>Country</label>
                <select id="seller-country" className={fieldClass} value={form.countryId} onChange={(e) => update('countryId', e.target.value)}>
                  <option value="">Select your country</option>
                  {countries.map((country) => <option key={country.id} value={country.id}>{country.countryName}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="seller-full-name" className={labelClass}>Full name</label>
                <div className="relative">
                  <UserRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="seller-full-name" autoComplete="name" className={fieldClass + ' pl-10'} placeholder="Enter your full name" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="seller-email" className={labelClass}>Email address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="seller-email" autoComplete="email" type="text" inputMode="email" className={fieldClass + ' pl-10'} placeholder="you@example.com" value={form.email} onChange={(e) => update('email', e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="seller-password" className={labelClass}>Password</label>
                <div className="relative">
                  <LockKeyhole size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="seller-password" autoComplete="new-password" type={showPassword ? 'text' : 'password'} className={fieldClass + ' pl-10 pr-11'} placeholder="Create a password" value={form.password} onChange={(e) => update('password', e.target.value)} />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button type="submit" className="inline-flex h-9 min-w-[116px] items-center justify-center gap-2 rounded-lg bg-[#2F631B] px-4 text-xs font-semibold text-white transition hover:bg-[#244E14] disabled:opacity-60">
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerify} className="space-y-6">
              <OtpCodeBoxes value={otp} onChange={setOtp} length={6} label="Email verification code" />
              <div className="flex items-center justify-between text-xs"><span className="text-slate-500">{resendSeconds > 0 ? 'Resend available in 00:' + String(resendSeconds).padStart(2, '0') : 'Didn’t receive the code?'}</span><button type="button" onClick={() => void resendOtp()} disabled={resendSeconds > 0 || resending || loading} className="font-semibold text-[#2F631B] disabled:text-slate-400">{resending ? 'Sending…' : 'Resend code'}</button></div>
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={() => { setError(''); setStep('account'); }} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="submit" disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2F631B] px-5 text-sm font-semibold text-white hover:bg-[#244E14] disabled:cursor-not-allowed disabled:opacity-50">
                  Verify email <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          {step === 'business' && (
            <form onSubmit={handleComplete} className="space-y-4">
              <div className="rounded-lg border border-[#e4e9e1] bg-[#f7faf5] px-3.5 py-3 text-sm text-slate-700">
                <span className="font-semibold">Country:</span> {selectedCountry?.countryName || '—'}
                <span className="ml-2 text-xs text-slate-500">· selected during account setup</span>
              </div>
              <div>
                <label htmlFor="seller-mobile" className={labelClass}>Mobile number</label>
                <div className="flex">
                  <span className="inline-flex h-9 min-w-[68px] items-center justify-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700">
                    <Phone size={13} className="mr-1 text-slate-400" />{selectedCountry?.phoneIsdCode || '+--'}
                  </span>
                  <input id="seller-mobile" autoComplete="tel-national" type="tel" className={fieldClass + ' rounded-l-none'} placeholder="Mobile number" value={form.mobile} onChange={(e) => update('mobile', e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="seller-business-type" className={labelClass}>Business type</label>
                <select id="seller-business-type" className={fieldClass} value={form.businessTypeId} onChange={(e) => update('businessTypeId', e.target.value)} disabled={businessLoading || businessTypes.length === 0}>
                  <option value="">{businessLoading ? 'Loading business types…' : businessTypes.length ? 'Select your business type' : 'No business types available for this country'}</option>
                  {businessTypes.map((type) => <option key={type.id} value={type.id}>{type.typeName}</option>)}
                </select>
                {!businessLoading && businessTypes.length === 0 && <p className="mt-1.5 text-xs text-amber-700">Business structures are not configured for this country yet. Please contact support.</p>}
              </div>
              <div>
                <label htmlFor="seller-business-name" className={labelClass}>Business / shop name</label>
                <div className="relative">
                  <Store size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="seller-business-name" className={fieldClass + ' pl-10'} placeholder="Enter your business or shop name" value={form.businessName} onChange={(e) => update('businessName', e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="seller-business-email" className={labelClass}>Business email <span className="font-normal text-slate-400">(optional)</span></label>
                <div className="relative">
                  <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="seller-business-email" type="text" inputMode="email" className={fieldClass + ' pl-10'} placeholder="Business contact email" value={form.businessEmail} onChange={(e) => update('businessEmail', e.target.value)} />
                </div>
              </div>
              <label className="flex items-start gap-2.5 pt-1 text-xs leading-5 text-slate-600">
                <input type="checkbox" className="mt-0.5 accent-[#2F631B]" checked={form.acceptedTerms} onChange={(e) => update('acceptedTerms', e.target.checked)} />
                <span>I agree to the Terms of Service, Seller Policy and Privacy Policy.</span>
              </label>
              <div className="flex justify-between gap-3 pt-1">
                <button type="button" onClick={() => { setError(''); setStep('otp'); }} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="submit" disabled={businessLoading || businessTypes.length === 0} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2F631B] px-5 text-sm font-semibold text-white hover:bg-[#244E14] disabled:cursor-not-allowed disabled:opacity-50">
                  Complete registration <CheckCircle2 size={16} />
                </button>
              </div>
            </form>
          )}

          <div className="mt-3 border-t border-slate-100 pt-2.5 text-center text-xs text-slate-500">
            Already have a seller account? <Link to="/seller/login" className="font-semibold text-[#2F631B] hover:underline">Sign in</Link>
          </div>
        </section>
      </main>
    </div>
  );
};

export default SellerSignup;
