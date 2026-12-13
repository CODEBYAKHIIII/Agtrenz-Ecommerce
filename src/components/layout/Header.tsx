import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShoppingCart, Heart, User, LogOut, Package, ChevronDown, ChevronRight, Menu, Bell, Settings, X, MapPin, Store, Headphones } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import { resolveCurrencyFromCountry, SUPPORTED_CURRENCIES } from '../../utils/currency';
import { detectLocationWithCaching, getLocationLabel, type ResolvedLocation } from '../../lib/locationService';
import { backend } from '../../lib/backendUnavailable';
import logger from '../../utils/logger';
import { useAppNavigation } from '../../App';
import { BrandLogo } from '../common/BrandLogo';
import { LoadingLink } from '../common/LoadingLink';
import { FullScreenSkeletonOverlay, Skeleton } from '../common/Skeleton';
import { sellerAppUrl } from '../../utils/sellerAppUrl';
import { Search } from './Search';

export interface HeaderDetectedLocation {
  city: ResolvedLocation['city'];
  state: ResolvedLocation['state'];
  country: ResolvedLocation['country'];
  countryCode: ResolvedLocation['countryCode'];
  latitude: ResolvedLocation['latitude'];
  longitude: ResolvedLocation['longitude'];
  provider?: ResolvedLocation['provider'];
  resolvedAt?: ResolvedLocation['resolvedAt'];
}

interface HeaderProps {
  enableLocationAutoDetect?: boolean;
  onLocationDetected?: (location: HeaderDetectedLocation) => void;
}

export const Header: React.FC<HeaderProps> = ({
  enableLocationAutoDetect = true,
  onLocationDetected,
}) => {
  const { user, currentAuthUser, authRole, signOut } = useAuth();
  const { totalItems } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { currency, setCurrency, setDetectedCurrency, loading: currencyLoading, switchingCurrency } = useCurrency();
  const { startNavigation, navigatingId, navigateWithLoading, triggerExternalLoading } = useAppNavigation();
  const navigationLoading = Boolean(navigatingId);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showLoginDropdown, setShowLoginDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationText, setLocationText] = useState('Detect location for delivery options');
  const [profileCountryId, setProfileCountryId] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const userId = user?.id || currentAuthUser?.userId || null;

  // Signed-in buyers always have a profile country (required at signup). Show the
  // profile country in the header location area and never auto-detect for them.
  useEffect(() => {
    const loadProfileCountry = async () => {
      if (!userId || authRole !== 'user') {
        setProfileCountryId(null);
        return;
      }

      const { data: profileRow } = await backend
        .from('profiles')
        .select('country_id')
        .eq('id', userId)
        .maybeSingle();

      const countryId = String((profileRow as { country_id?: string | null } | null)?.country_id || '').trim();
      if (!countryId) {
        setProfileCountryId(null);
        return;
      }

      setProfileCountryId(countryId);

      const { data: countryRow } = await backend
        .from('countries')
        .select('country_name, short_code, country_code, iso2')
        .eq('id', countryId)
        .maybeSingle();

      const name = String(
        (countryRow as { country_name?: string | null } | null)?.country_name
        || (countryRow as { short_code?: string | null } | null)?.short_code
        || (countryRow as { country_code?: string | null } | null)?.country_code
        || (countryRow as { iso2?: string | null } | null)?.iso2
        || ''
      ).trim();

      if (name) setLocationText(name);
    };

    void loadProfileCountry();
  }, [userId, authRole]);

  // For a signed-in buyer: if the freshly detected country differs from the saved
  // profile country, update the profile country (and currency) in the DB so pricing
  // follows the user's real location. Returns true if the profile was changed.
  const syncProfileCountryToDetected = async (location: HeaderDetectedLocation): Promise<boolean> => {
    if (authRole !== 'user' || !userId) return false;

    const iso2 = String(location.countryCode || '').trim().toUpperCase();
    const name = String(location.country || '').trim();
    if (!iso2 && !name) return false;

    // Resolve the detected country to a countries row (id + currency).
    let query = backend.from('countries').select('id, currency_code');
    query = iso2
      ? query.eq('iso2', iso2)
      : query.ilike('country_name', name);
    const { data: countryRow } = await query.limit(1).maybeSingle();

    const detectedCountryId = String((countryRow as { id?: string | null } | null)?.id || '').trim();
    if (!detectedCountryId) return false;

    // Same country as profile → nothing to do.
    if (profileCountryId && detectedCountryId === profileCountryId) return false;

    const newCurrency = String((countryRow as { currency_code?: string | null } | null)?.currency_code || '')
      .toUpperCase()
      .trim();

    const updatePayload: Record<string, string> = { country_id: detectedCountryId };
    if (newCurrency) updatePayload.currency = newCurrency;

    const { error: updateError } = await backend
      .from('profiles')
      .update(updatePayload)
      .eq('id', userId);

    if (updateError) {
      logger.error(updateError as unknown as Error, { context: 'Profile country auto-update failed' });
      return false;
    }

    setProfileCountryId(detectedCountryId);
    if (newCurrency) setDetectedCurrency(newCurrency);
    // Tell pricing hooks (useDestinationCountry) to re-resolve from the updated profile.
    window.dispatchEvent(new Event('beauzead:location-updated'));
    return true;
  };

  const requestAndApplyLocation = async (forceRefresh = false) => {
    if (locationLoading) return;

    // Signed-in buyers never auto-detect — they always have a profile country.
    // Only an explicit manual click (forceRefresh) is allowed.
    if (!forceRefresh && authRole === 'user' && userId) {
      setLocationError(null);
      return;
    }

    setLocationLoading(true);
    setLocationError(null);

    try {
      const result = await detectLocationWithCaching({ userId, forceRefresh });
      if (result.error || !result.data) {
        // Detection failed: keep showing the profile country (already in locationText).
        setLocationError(result.error || 'Unable to detect your location.');
        return;
      }

      const location = result.data;
      let currencyCode = await resolveCurrencyFromCountry(location.countryCode || '');
      if (!currencyCode && location.country) {
        currencyCode = await resolveCurrencyFromCountry(location.country);
      }
      if (currencyCode) setDetectedCurrency(currencyCode);

      // Signed-in buyer: align profile country with the detected location when different.
      await syncProfileCountryToDetected(location);

      const visibleText = getLocationLabel(location);
      setLocationText(visibleText || 'Location detected');

      onLocationDetected?.(location);
    } catch (error) {
      logger.error(error as Error, { context: 'Location detection failed' });
      setLocationError('Unable to detect your location.');
    } finally {
      setLocationLoading(false);
    }
  };

  useEffect(() => {
    if (!enableLocationAutoDetect) return;

    // Signed-in buyers never auto-detect and never read localStorage — their
    // country comes from the DB profile (shown by the loadProfileCountry effect).
    if (authRole === 'user' && userId) {
      return;
    }

    // Guests only: hydrate the label from the cached detected location.
    const cachedLocation = localStorage.getItem('beauzead_detected_location');
    if (cachedLocation) {
      try {
        const parsed = JSON.parse(cachedLocation) as HeaderDetectedLocation;
        const visibleText = [parsed.city, parsed.state, parsed.country].filter(Boolean).join(', ');
        if (visibleText) {
          setLocationText(visibleText);
        }
      } catch {
        // Ignore invalid cached location
      }
    }

    // Auto-detect location for guests during initial header load.
    void requestAndApplyLocation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enableLocationAutoDetect, userId, authRole]);

  // Check if user is logged in (either user profile or auth user exists)
  const isLoggedIn = user || currentAuthUser;
  const canUseManualCurrencySelector = authRole !== 'seller' && authRole !== 'admin';

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
        setShowLoginDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setShowProfileDropdown(false);
    setShowLoginDropdown(false);
    setShowMobileMenu(false);
  }, [location.pathname, location.search]);

  const handleNavigation = (link: string, navId?: string) => {
    navigateWithLoading(link, undefined, navId || link);
  };

  const handleSignOut = () => {
    setShowLogoutDialog(true);
  };

  const handleSignOutConfirm = async () => {
    setIsLoggingOut(true);
    try {
      const roleBeforeSignout = await signOut();
      setShowProfileDropdown(false);
      setShowMobileMenu(false);
      setShowLogoutDialog(false);
      const dest = (roleBeforeSignout === 'admin' || roleBeforeSignout === 'seller') ? '/seller' : '/';
      startNavigation(() => navigate(dest));
    } catch (error) {
      logger.error(error as Error, { context: 'Logout error' });
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Get display name from user
  const getDisplayName = () => {
    if (user?.full_name) return user.full_name;
    if (user?.email) {
      // Extract name from email (before @)
      return user.email.split('@')[0];
    }
    return 'User';
  };

  const getProfilePath = () => {
    if (authRole === 'seller') return '/seller/profile';
    if (authRole === 'admin') return '/admin/profile';
    return '/profile';
  };

  const getOrdersPath = () => {
    if (authRole === 'seller') return '/seller/orders';
    if (authRole === 'admin') return '/admin/orders';
    return '/orders';
  };

  const getSettingsPath = () => {
    if (authRole === 'admin') return '/admin/settings';
    if (authRole === 'seller') return '/seller/profile';
    return '/settings';
  };

  const profilePath = getProfilePath();
  const ordersPath = getOrdersPath();
  const settingsPath = getSettingsPath();

  return (
    <header className="sticky top-0 z-[80] bg-[#0c3976] border-b border-white/20 shadow-sm relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between min-h-[62px] gap-3">
          {/* Logo */}
          <LoadingLink
            to="/"
            navId="header-logo"
            showSpinner={false}
            className="flex items-center shrink-0"
            aria-label="Bzead home"
          >
            <BrandLogo className="h-[34px] w-[143px] object-contain" />
          </LoadingLink>

          {/* Search sits in the main header row on desktop. */}
          <div className="hidden lg:block flex-1 max-w-[520px] mx-6 min-w-[180px]">
            <Search compact />
          </div>

          {/* Desktop Right Side Actions */}
          <div className="hidden md:flex items-center space-x-4">
            {enableLocationAutoDetect && (
              <button
                type="button"
                onClick={() => void requestAndApplyLocation(true)}
                className="max-w-[220px] flex items-center gap-2 text-white/95 hover:text-white transition-colors duration-200"
                title={locationError || locationText}
              >
                <MapPin className="h-4 w-4 text-white shrink-0" />
                {locationLoading ? (
                  <Skeleton rounded="sm" className="h-3 w-28 bg-white/25" />
                ) : (
                  <span className="text-xs truncate">
                    {locationError || locationText}
                  </span>
                )}
              </button>
            )}

            {/* Currency Selector */}
            <div className="relative">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={`h-6 min-w-[70px] appearance-none bg-[#3F7B27] text-white border border-white/30 rounded-lg px-2.5 py-1 pr-6 text-xs font-semibold hover:border-white focus:outline-none focus:border-white transition-colors duration-200 cursor-pointer ${currencyLoading || switchingCurrency ? 'opacity-50 pointer-events-none' : ''}`}
                disabled={currencyLoading || switchingCurrency || !canUseManualCurrencySelector}
              >
                {SUPPORTED_CURRENCIES.map((curr) => (
                  <option key={curr.code} value={curr.code} className="bg-[#3F7B27] text-white">
                    {curr.symbol} {curr.code}
                  </option>
                ))}
              </select>
            </div>

            {/* Become a Seller Button */}
            <button
              type="button"
              onClick={() => triggerExternalLoading(sellerAppUrl('/seller'), 'header-seller')}
              disabled={navigationLoading}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-white hover:text-white/80 transition-colors duration-200 whitespace-nowrap disabled:opacity-70"
            >
              Become a Seller
            </button>

            {/* Wishlist */}
            <button
              type="button"
              onClick={() => handleNavigation(isLoggedIn ? '/wishlist' : '/login', 'header-wishlist')}
              disabled={navigationLoading}
              aria-busy={navigatingId === 'header-wishlist' || undefined}
              className="relative flex items-center justify-center h-[27px] w-[29px] p-0 hover:bg-white/15 rounded-lg transition-colors duration-200 disabled:opacity-70"
              aria-label="Wishlist"
            >
              <Heart className="h-5 w-5 text-white transition-colors" />
              {wishlistItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#111315] text-white text-[11px] font-bold rounded-full h-5 w-5 flex items-center justify-center tabular-nums">
                  {wishlistItems.length}
                </span>
              )}
            </button>

            {/* Cart */}
            <button
              type="button"
              id="cart-icon"
              onClick={() => handleNavigation(isLoggedIn ? '/cart' : '/login', 'header-cart')}
              disabled={navigationLoading}
              aria-busy={navigatingId === 'header-cart' || undefined}
              className="relative flex items-center justify-center h-[27px] w-[29px] p-0 hover:bg-white/15 rounded-lg transition-colors duration-200 disabled:opacity-70"
              aria-label="Cart"
            >
              <ShoppingCart className="h-5 w-5 text-white transition-colors" />
              {isLoggedIn && totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#111315] text-white text-[11px] font-bold rounded-full h-5 w-5 flex items-center justify-center tabular-nums">
                  {totalItems}
                </span>
              )}
            </button>

            {/* User Profile / Login */}
            {isLoggedIn ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onMouseEnter={() => setShowProfileDropdown(true)}
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="flex h-[28.5px] items-center space-x-1 px-[6.5px] rounded-lg transition-colors duration-200 bg-[#3F7B27] hover:bg-[#356920] border border-white/25"
                  disabled={navigationLoading}
                >
                  <User className="h-5 w-5 text-white" />
                  <span className="text-white font-semibold text-sm">
                    Profile
                  </span>
                  <ChevronDown className="h-4 w-4 text-white" />
                </button>

                {showProfileDropdown && (
                  <div 
                    className="absolute right-0 mt-2 w-52 bg-white border border-gray-200 rounded-xl shadow-lg py-2 animate-fadeIn"
                    onMouseLeave={() => setShowProfileDropdown(false)}
                  >
                    <button
                      type="button"
                      onClick={() => handleNavigation(ordersPath, 'header-menu-orders')}
                      disabled={navigationLoading}
                      className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-all duration-200 disabled:opacity-70 flex items-center gap-2"
                    >
                      <Package className="h-4 w-4 text-[#D4AF37]" />
                      My Orders
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigation(profilePath, 'header-menu-profile')}
                      disabled={navigationLoading}
                      className="w-full text-left px-4 py-3 text-sm text-gray-900 hover:bg-gray-50 transition-all duration-200 disabled:opacity-70 flex items-center gap-2"
                    >
                      <User className="h-4 w-4 text-[#D4AF37]" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigation('/notifications', 'header-menu-notifications')}
                      disabled={navigationLoading}
                      className="w-full text-left px-4 py-3 text-sm text-gray-900 hover:bg-gray-50 transition-all duration-200 disabled:opacity-70 flex items-center gap-2"
                    >
                      <Bell className="h-4 w-4 text-[#D4AF37]" />
                      Notifications
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigation(settingsPath, 'header-menu-settings')}
                      disabled={navigationLoading}
                      className="w-full text-left px-4 py-3 text-sm text-gray-900 hover:bg-gray-50 transition-all duration-200 disabled:opacity-70 flex items-center gap-2"
                    >
                      <Settings className="h-4 w-4 text-[#D4AF37]" />
                      Settings
                    </button>
                    <div className="border-t border-gray-200 my-1"></div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      data-no-global-confirm="true"
                      disabled={navigationLoading || isLoggingOut}
                      className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-gray-50 hover:text-red-300 transition-all duration-200 disabled:opacity-50 flex items-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onMouseEnter={() => setShowLoginDropdown(true)}
                  onClick={() => {
                    setShowLoginDropdown(false);
                    navigateWithLoading('/login', undefined, 'header-login');
                  }}
                  disabled={navigationLoading}
                  aria-busy={navigatingId === 'header-login' || undefined}
                  className="inline-flex h-[28.5px] min-w-[72px] items-center justify-center gap-1.5 px-[15px] bg-white text-[#2F611B] font-semibold rounded-lg hover:bg-[#F3F8F0] transition-all duration-200 text-sm shadow-sm disabled:opacity-80"
                >
                  Login
                </button>

                {showLoginDropdown && (
                  <div
                    className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-lg py-2 animate-fadeIn"
                    onMouseLeave={() => setShowLoginDropdown(false)}
                  >
                    <div className="px-4 py-2 text-xs text-gray-500 font-medium uppercase">
                      Quick Access
                    </div>
                    <LoadingLink
                      to="/signup"
                      navId="header-signup"
                      loadingText="Loading..."
                      className="flex items-center px-4 py-3 text-sm text-gray-900 hover:bg-gray-50 transition-all duration-200"
                    >
                      <User className="inline h-4 w-4 mr-3 text-[#D4AF37]" />
                      Sign Up
                    </LoadingLink>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile Right Side - Cart, Wishlist, Menu */}
          <div className="flex md:hidden items-center gap-0">
            {enableLocationAutoDetect && (
              <button
                type="button"
                onClick={() => void requestAndApplyLocation(true)}
                className={`mobile-header-icon-btn ${locationLoading ? 'animate-pulse' : ''}`}
                title={locationError || locationText}
                aria-label="Update location"
              >
                <MapPin className="h-[18px] w-[18px]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavigation(isLoggedIn ? '/wishlist' : '/login', 'mobile-wishlist')}
              disabled={navigationLoading}
              aria-busy={navigatingId === 'mobile-wishlist' || undefined}
              className="mobile-header-icon-btn disabled:opacity-70"
              aria-label="Wishlist"
            >
              <Heart className="h-[18px] w-[18px]" />
              {wishlistItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#111315] text-white text-[10px] font-bold rounded-full h-4 min-w-[16px] px-0.5 flex items-center justify-center leading-none tabular-nums">
                  {wishlistItems.length}
                </span>
              )}
            </button>

            <button
              type="button"
              id="cart-icon"
              onClick={() => handleNavigation(isLoggedIn ? '/cart' : '/login', 'mobile-cart')}
              disabled={navigationLoading}
              aria-busy={navigatingId === 'mobile-cart' || undefined}
              className="mobile-header-icon-btn disabled:opacity-70"
              aria-label="Cart"
            >
              <ShoppingCart className="h-[18px] w-[18px]" />
              {isLoggedIn && totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#111315] text-white text-[10px] font-bold rounded-full h-4 min-w-[16px] px-0.5 flex items-center justify-center leading-none tabular-nums">
                  {totalItems}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className={`mobile-header-menu-btn ${showMobileMenu ? 'mobile-header-menu-btn--open' : ''}`}
              aria-label={showMobileMenu ? 'Close menu' : 'Open menu'}
              aria-expanded={showMobileMenu}
            >
              {showMobileMenu ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
            </button>
          </div>
        </div>
      </div>

      <div className="lg:hidden">
        <Search />
      </div>

      {/* Mobile Menu Panel */}
      {showMobileMenu && (
        <div className="md:hidden absolute left-0 right-0 top-full z-50 px-3 pt-2 pb-3">
          <div className="mobile-menu-panel animate-fadeIn">
            {enableLocationAutoDetect && (
              <button
                type="button"
                onClick={() => void requestAndApplyLocation(true)}
                className="mobile-menu-location-pill"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-white" />
                {locationLoading ? (
                  <Skeleton rounded="sm" className="h-3 w-32 bg-white/25" />
                ) : (
                  <span className="truncate">
                    {locationError || locationText}
                  </span>
                )}
              </button>
            )}

            <div className="mobile-menu-currency-row">
              <span className="mobile-menu-currency-label">Currency</span>
              <div className="relative flex-1">
                {currencyLoading || switchingCurrency ? (
                  <Skeleton rounded="sm" className="h-8 w-full bg-white/25" />
                ) : (
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="mobile-menu-currency-select"
                    disabled={!canUseManualCurrencySelector}
                  >
                    {SUPPORTED_CURRENCIES.map((curr) => (
                      <option key={curr.code} value={curr.code}>
                        {curr.symbol} {curr.code}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {isLoggedIn ? (
              <>
                <div className="mobile-menu-user-name">{getDisplayName()}</div>
                <div className="mobile-menu-links">
                  <LoadingLink
                    to={profilePath}
                    navId="mobile-menu-profile"
                    loadingText="Loading..."
                    className="mobile-menu-link-row"
                  >
                    <User className="h-4 w-4 shrink-0 text-white" />
                    <span className="flex-1">Profile</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
                  </LoadingLink>
                  <LoadingLink
                    to={ordersPath}
                    navId="mobile-menu-orders"
                    loadingText="Loading..."
                    className="mobile-menu-link-row"
                  >
                    <Package className="h-4 w-4 shrink-0 text-white" />
                    <span className="flex-1">Track Order</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
                  </LoadingLink>
                  <LoadingLink
                    to="/notifications"
                    navId="mobile-menu-notifications"
                    loadingText="Loading..."
                    className="mobile-menu-link-row"
                  >
                    <Bell className="h-4 w-4 shrink-0 text-white" />
                    <span className="flex-1">Notifications</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
                  </LoadingLink>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    data-no-global-confirm="true"
                    className="mobile-menu-link-row mobile-menu-link-row--danger w-full text-left"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span className="flex-1">Log Out</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
                  </button>
                </div>
              </>
            ) : (
              <div className="mobile-menu-auth-row">
                <LoadingLink
                  to="/login"
                  navId="mobile-menu-login"
                  loadingText="Loading..."
                  className="mobile-menu-login-btn"
                >
                  Login
                </LoadingLink>
                <LoadingLink
                  to="/signup"
                  navId="mobile-menu-signup"
                  loadingText="Loading..."
                  className="mobile-menu-signup-btn"
                >
                  Sign Up
                </LoadingLink>
              </div>
            )}

            <div className="mobile-menu-links">
              <button
                type="button"
                onClick={() => triggerExternalLoading(sellerAppUrl('/seller'), 'mobile-menu-seller')}
                disabled={navigationLoading}
                className="mobile-menu-link-row w-full text-left disabled:opacity-70"
              >
                <Store className="h-4 w-4 shrink-0 text-white" />
                <span className="flex-1">Become a Seller</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
              </button>
              <LoadingLink
                to="/contact"
                navId="mobile-menu-contact"
                className="mobile-menu-link-row"
              >
                <Headphones className="h-4 w-4 shrink-0 text-white" />
                <span className="flex-1">Help &amp; Support</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
              </LoadingLink>
              {!isLoggedIn && (
                <LoadingLink
                  to="/login"
                  state={{ from: '/orders' }}
                  navId="mobile-menu-track-order"
                  className="mobile-menu-link-row"
                >
                  <Package className="h-4 w-4 shrink-0 text-white" />
                  <span className="flex-1">Track Order</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/60" />
                </LoadingLink>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Dialog */}
      {showLogoutDialog && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] p-4" onClick={() => !isLoggingOut && setShowLogoutDialog(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-[calc(100vw-2rem)] sm:max-w-sm w-full p-5 sm:p-6 animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Confirm Logout</h2>
              <button onClick={() => setShowLogoutDialog(false)} disabled={isLoggingOut} className="text-gray-400 hover:text-gray-600 disabled:opacity-50 transition-colors"><X size={20} /></button>
            </div>
            <p className="text-gray-500 text-sm mb-6">Are you sure you want to log out of your account?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowLogoutDialog(false)} disabled={isLoggingOut} className="px-5 py-2.5 text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50 font-semibold text-sm transition-all disabled:opacity-50">Cancel</button>
              <button onClick={handleSignOutConfirm} data-no-global-confirm="true" disabled={isLoggingOut} className="px-5 py-2.5 bg-red-500 text-white rounded-xl hover:bg-red-600 font-semibold text-sm transition-all disabled:opacity-50 flex items-center gap-2 min-w-[120px] justify-center">
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {isLoggingOut && <FullScreenSkeletonOverlay variant="home" label="Logging out" />}

    </header>
  );
};
