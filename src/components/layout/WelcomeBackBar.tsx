import { BrandLogo } from '../common/BrandLogo';
import { LoadingLink } from '../common/LoadingLink';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
  }
  return (parts[0] || 'U').slice(0, 2).toUpperCase();
}

interface WelcomeBackBarProps {
  isLoggedIn: boolean;
  displayName?: string;
}

export function WelcomeBackBar({ isLoggedIn, displayName }: WelcomeBackBarProps) {
  const name = (displayName || 'User').trim();
  const initials = getInitials(name);

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-3">
      <div className="max-w-7xl mx-auto">
        {!isLoggedIn ? (
          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E6E4] bg-white px-4 py-3.5 sm:px-5 shadow-xs">
            <BrandLogo className="h-8 w-24 flex-shrink-0 object-contain" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-gray-600">
                Welcome to <BrandLogo className="inline-block h-5 w-16 align-middle object-contain" />
              </p>
              <p className="mt-0.5 text-xs text-gray-500">Sign in for deals, orders &amp; more.</p>
            </div>
            <div className="flex flex-shrink-0 gap-2">
              <LoadingLink
                to="/login"
                navId="welcome-login"
                loadingText="Loading..."
                className="inline-flex items-center justify-center rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
              >
                Login
              </LoadingLink>
              <LoadingLink
                to="/signup"
                navId="welcome-signup"
                loadingText="Loading..."
                className="inline-flex items-center justify-center rounded-lg border border-[#D4D8D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap"
              >
                Sign Up
              </LoadingLink>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E6E4] bg-white px-4 py-3.5 sm:px-5 shadow-xs">
            <div
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-[#111315] text-sm font-bold text-[#34D399] tracking-tight"
              aria-hidden
            >
              {initials}
            </div>
            <p className="min-w-0 text-sm text-gray-600">
              Welcome back,{' '}
              <span className="font-display font-bold uppercase text-[#111315]">{name}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
