import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, CheckCircle, AlertCircle, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { validateEmail } from '../../utils/validation';
import { BrandLogo } from '../../components/common/BrandLogo';
import { buyerAppUrl } from '../../utils/sellerAppUrl';
import { FullScreenSkeletonOverlay } from '../../components/common/Skeleton';
import { supabase } from '../../lib/supabaseClient';

const SellerLogin: React.FC = () => {
  const { signIn, signOut, authRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [wrongRolePopup, setWrongRolePopup] = useState(false);

  // Resume verified seller accounts whose onboarding was interrupted.
  useEffect(() => {
    let active = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const pending = data.session?.user;
      if (!active || !pending?.email_confirmed_at) return;
      // Resume only an explicitly identified, unfinished seller signup.
      // A null app role alone is not enough to redirect: it can also occur for
      // unrelated or partially migrated accounts and must not block sign-in.
      const isPendingSeller =
        pending.user_metadata?.signup_role === 'seller' &&
        pending.user_metadata?.signup_completed !== true;
      if (active && isPendingSeller) {
        navigate('/seller/signup?resume=1', { replace: true });
      }
    })();
    return () => { active = false; };
  }, [navigate]);

  // Redirect users who already have a completed application profile.
  useEffect(() => {
    if (authRole === 'seller') navigate('/seller/dashboard', { replace: true });
    else if (authRole === 'admin') navigate('/admin', { replace: true });
    else if (authRole === 'user') navigate('/', { replace: true });
  }, [authRole, navigate]);

  // Check for success message from password reset
  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      setIsLoading(false);
      return;
    }

    const result = await signIn(email.trim().toLowerCase(), password);

    if (!result.success || result.error) {
      if (result.error?.code === 'PROFILE_INCOMPLETE') {
        setIsLoading(false);
        navigate('/seller/signup?resume=1', { replace: true });
        return;
      }
      const errorMessage = result.error?.message || '';
      if (errorMessage.includes('Incorrect username or password')) {
        setError('Invalid email or password. Please try again.');
      } else if (errorMessage.includes('User does not exist')) {
        setError('No account found with this email. Please sign up first.');
      } else if (errorMessage.includes('NotAuthorizedException')) {
        setError('Incorrect email or password.');
      } else if (errorMessage.toLowerCase().includes('failed to fetch') || errorMessage.toLowerCase().includes('networkerror') || errorMessage.toLowerCase().includes('timed out')) {
        setError('Network error — please check your internet connection and try again.');
      } else {
        setError(errorMessage || 'Failed to sign in');
      }
      setIsLoading(false);
      return;
    }

    const userRole = result.role;

    if (userRole === 'admin') {
      navigate('/admin');
    } else if (userRole === 'seller') {
      navigate('/seller/dashboard');
    } else {
      setWrongRolePopup(true);
      await signOut();
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-neutral-900 font-sans flex flex-col">
      {isLoading && <FullScreenSkeletonOverlay variant="seller-auth" label="Signing in" />}

      {/* ── Wrong-role popup modal ── */}
      {wrongRolePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-neutral-200 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setWrongRolePopup(false)}
              className="absolute top-3 right-3 p-1 rounded-full hover:bg-neutral-100"
            >
              <X className="w-5 h-5 text-neutral-400" />
            </button>
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center">
                <AlertCircle className="w-7 h-7 text-amber-600" />
              </div>
            </div>
            <h2 className="text-lg font-bold text-neutral-900 text-center mb-3">Account Type Mismatch</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">
              The email address you entered is linked to a <span className="font-semibold">Buyer</span> account.
              Seller access is restricted to accounts registered as sellers.
            </p>
            <p className="text-sm text-neutral-600 mt-3 leading-relaxed">
              Please log in through the <span className="font-semibold">Buyer Login</span> page using this email address.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={buyerAppUrl('/login')}
                className="w-full rounded-lg bg-[#2F631B] text-white py-2.5 text-sm font-semibold text-center hover:bg-[#244E14] transition-colors"
              >
                Go to Buyer Login
              </a>
              <button
                onClick={() => setWrongRolePopup(false)}
                className="w-full rounded-lg border border-neutral-300 text-neutral-700 py-2.5 text-sm font-semibold hover:bg-neutral-50 transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Identical Header matching SellerLanding & SellerSignup */}
      <header className="sticky top-0 z-30 h-16 bg-[#F7F8F7]/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B]"
          >
            <BrandLogo className="h-10 w-32 object-contain" />
          </Link>

          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-neutral-600 hidden sm:inline">New seller?</span>
            <Link
              to="/seller/signup"
              className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#2F631B] text-white text-sm font-semibold hover:bg-[#244E14] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B]"
            >
              Open Seller Account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-neutral-200 p-8">
          <div className="mb-6 text-center">
            <h1 className="font-display text-2xl font-bold text-neutral-950">Seller Portal Sign In</h1>
            <p className="text-sm text-neutral-500 mt-1">Manage your store, orders, and payouts.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {successMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle className="h-4 w-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="seller-email" className="text-xs font-semibold text-neutral-700">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                <input
                  id="seller-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-4 text-sm text-neutral-900 outline-none focus:border-[#2F631B] focus:ring-2 focus:ring-[#2F631B]/15 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="seller-password" className="text-xs font-semibold text-neutral-700">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                <input
                  id="seller-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-12 text-sm text-neutral-900 outline-none focus:border-[#2F631B] focus:ring-2 focus:ring-[#2F631B]/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <div className="flex justify-end pt-1">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-neutral-500 hover:text-[#2F631B] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 rounded-xl bg-[#2F631B] hover:bg-[#244E14] text-white py-3.5 text-sm font-bold shadow-lg shadow-[#2F631B]/25 transition-all"
            >
              Sign in
            </button>
          </form>

          <div className="text-center mt-6 pt-4 border-t border-neutral-100 text-xs text-neutral-600">
            New seller?{' '}
            <Link to="/seller/signup" className="text-[#2F631B] font-bold hover:underline">
              Create your store
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SellerLogin;
