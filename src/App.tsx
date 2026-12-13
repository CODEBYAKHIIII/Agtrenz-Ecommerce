import { lazy, Suspense, useEffect, useState, useTransition, createContext, useContext, useCallback, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate, useParams, type NavigateOptions } from 'react-router-dom';
import { FullScreenSkeletonOverlay, inferSkeletonVariant, PageSkeleton } from './components/common/Skeleton';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CartProvider, useCart } from './contexts/CartContext';
import { WishlistProvider } from './contexts/WishlistContext';
import { CurrencyProvider } from './contexts/CurrencyContext';
import { useWishlistSync } from './hooks/useWishlistSync';
import { GlobalActionConfirmation } from './components/common/GlobalActionConfirmation';
import ErrorBoundary from './components/ErrorBoundary';
import { OfflineScreen, useOnlineStatus } from './components/OfflineScreen';
import { BzeadHomePage } from './pages/BzeadHomePage';
import { ForgotPassword, NewPassword } from './pages/AuthPasswordReset';
import { FloatingCartShortcut } from './components/layout/FloatingCartShortcut';
import { buyerAppUrl, isSellerPortalHost, sellerAppUrl } from './utils/sellerAppUrl';

// ── Navigation loading context ─────────────────────────────────────────
// Exposes startNavigation, navigateWithLoading, navigateBackWithLoading,
// and navigatingId so links and buttons trigger a full-screen skeleton.
interface AppNavigationCtx {
  isPending: boolean;
  navigatingId: string | null;
  pendingPath: string | null;
  startNavigation: (fn: () => void) => void;
  navigateWithLoading: (to: string, options?: NavigateOptions, id?: string) => void;
  navigateBackWithLoading: (id?: string) => void;
  triggerExternalLoading: (url: string, id?: string) => void;
}
const AppNavigationContext = createContext<AppNavigationCtx>({
  isPending: false,
  navigatingId: null,
  pendingPath: null,
  startNavigation: (fn) => fn(),
  navigateWithLoading: () => undefined,
  navigateBackWithLoading: () => undefined,
  triggerExternalLoading: (url) => {
    window.location.assign(url);
  },
});
export const useAppNavigation = () => useContext(AppNavigationContext);

function extractPathFromUrl(url: string): string {
  try {
    return new URL(url, window.location.origin).pathname || '/';
  } catch {
    return '/';
  }
}

const NavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isPending, startTransition] = useTransition();
  const [navigatingId, setNavigatingId] = useState<string | null>(null);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const navTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const startNavigation = useCallback((fn: () => void) => startTransition(fn), []);

  useEffect(() => {
    setNavigatingId(null);
    setPendingPath(null);
    if (safetyTimerRef.current) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => () => {
    if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
    if (safetyTimerRef.current) window.clearTimeout(safetyTimerRef.current);
  }, []);

  const navigateWithLoading = useCallback(
    (to: string, options?: NavigateOptions, id?: string) => {
      const currentFull = `${location.pathname}${location.search}${location.hash}`;
      if (to === currentFull) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
      if (safetyTimerRef.current) window.clearTimeout(safetyTimerRef.current);

      const targetId = id || to;
      setNavigatingId(targetId);
      setPendingPath(to);

      navTimerRef.current = window.setTimeout(() => {
        startTransition(() => {
          navigate(to, options);
        });
      }, 150);

      safetyTimerRef.current = window.setTimeout(() => {
        setNavigatingId(null);
        setPendingPath(null);
      }, 2500);
    },
    [location.hash, location.pathname, location.search, navigate],
  );

  const navigateBackWithLoading = useCallback(
    (id?: string) => {
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
      if (safetyTimerRef.current) window.clearTimeout(safetyTimerRef.current);

      setNavigatingId(id || 'nav-back');
      setPendingPath('/');

      navTimerRef.current = window.setTimeout(() => {
        startTransition(() => {
          if (window.history.length > 1) {
            navigate(-1);
          } else {
            navigate('/');
          }
        });
      }, 150);

      safetyTimerRef.current = window.setTimeout(() => {
        setNavigatingId(null);
        setPendingPath(null);
      }, 2500);
    },
    [navigate],
  );

  const triggerExternalLoading = useCallback((url: string, id?: string) => {
    if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
    if (safetyTimerRef.current) window.clearTimeout(safetyTimerRef.current);
    setNavigatingId(id || url);
    setPendingPath(extractPathFromUrl(url));
    navTimerRef.current = window.setTimeout(() => {
      window.location.assign(url);
    }, 150);
    safetyTimerRef.current = window.setTimeout(() => {
      setNavigatingId(null);
      setPendingPath(null);
    }, 3000);
  }, []);

  return (
    <AppNavigationContext.Provider
      value={{
        isPending,
        navigatingId,
        pendingPath,
        startNavigation,
        navigateWithLoading,
        navigateBackWithLoading,
        triggerExternalLoading,
      }}
    >
      {children}
    </AppNavigationContext.Provider>
  );
};

// ── Retry wrapper for lazy imports (handles chunk-load failures after deploys) ──
function lazyRetry<T extends { default: React.ComponentType<any> }>(
  factory: () => Promise<T>,
): React.LazyExoticComponent<T['default']> {
  return lazy(() =>
    factory().catch(() =>
      // First retry after a short delay
      new Promise<T>((resolve) => setTimeout(resolve, 1500)).then(() =>
        factory().catch(() => {
          // Final retry failed — force reload to get fresh chunks
          const reloadKey = 'bzead_chunk_reload';
          if (!sessionStorage.getItem(reloadKey)) {
            sessionStorage.setItem(reloadKey, Date.now().toString());
            window.location.reload();
          }
          // Return a minimal fallback so the promise chain resolves
          return factory();
        })
      )
    )
  );
}

// ── Lazy-loaded page components (code-splitting) ──────────────────────
// Named-only exports use .then() wrapper; default exports load directly.

// Auth
const Login = lazyRetry(() => import('./components/auth/Login').then(m => ({ default: m.Login })));
const BuyerLoginOtp = lazyRetry(() => import('./components/auth/Login').then(m => ({ default: m.BuyerLoginOtp })));
const Signup = lazyRetry(() => import('./components/auth/Signup').then(m => ({ default: m.Signup })));
const BuyerSignupOtp = lazyRetry(() => import('./components/auth/Signup').then(m => ({ default: m.BuyerSignupOtp })));

// User pages
const MyOrders = lazyRetry(() => import('./pages/user/MyOrders').then(m => ({ default: m.MyOrders })));
const NotificationsPage = lazyRetry(() => import('./pages/user/Notifications'));
const WishlistPage = lazyRetry(() => import('./pages/user/Wishlist').then(m => ({ default: m.WishlistPage })));
const CartPage = lazyRetry(() => import('./pages/user/Cart').then(m => ({ default: m.CartPage })));
const UserSettings = lazyRetry(() => import('./pages/user/Settings').then(m => ({ default: m.UserSettings })));
const Profile = lazyRetry(() => import('./pages/user/Profile'));
const OrderDetails = lazyRetry(() => import('./pages/user/OrderDetails'));
const WriteReview = lazyRetry(() => import('./pages/user/WriteReview'));
const UserAddressManagement = lazyRetry(() => import('./pages/user/AddressManagement'));
const Checkout = lazyRetry(() => import('./pages/user/Checkout'));
const ShippingAddressPage = lazyRetry(() => import('./pages/user/ShippingAddress'));
const OrderSummaryPage = lazyRetry(() => import('./pages/user/OrderSummary'));
const OrderConfirmationPage = lazyRetry(() => import('./pages/user/OrderConfirmation'));

// Seller pages

const SellerDashboardWrapper = lazyRetry(() => import('./pages/seller/SellerDashboardWrapper').then(m => ({ default: m.SellerDashboardWrapper })));
const SellerLanding = lazyRetry(() => import('./pages/seller/SellerLanding').then(m => ({ default: m.SellerLanding })));
const SellerSignup = lazyRetry(() => import('./pages/seller/SellerSignup'));
const SellerLogin = lazyRetry(() => import('./pages/seller/SellerLogin'));
const SellerProductListingWrapper = lazyRetry(() => import('./pages/seller/SellerProductListingWrapper'));
const SellerOrderManagementWrapper = lazyRetry(() => import('./pages/seller/SellerOrderManagementWrapper'));
const SellerWalletWrapper = lazyRetry(() => import('./pages/seller/SellerWalletWrapper'));
const SellerVerificationWrapper = lazyRetry(() => import('./pages/seller/SellerVerificationWrapper'));
const SellerNotificationsWrapper = lazyRetry(() => import('./pages/seller/SellerNotificationsWrapper'));
const SellerTutorial = lazyRetry(() => import('./pages/seller/SellerTutorial'));
const SellerHelp = lazyRetry(() => import('./pages/seller/SellerHelp'));
const SellerLayout = lazyRetry(() => import('./pages/seller/SellerLayout'));
const WarehouseCreation = lazyRetry(() => import('./pages/seller/WarehouseCreation'));

// Admin pages
const AdminLayout = lazyRetry(() => import('./pages/admin/AdminLayout'));
const AdminOverview = lazyRetry(() => import('./pages/admin/modules/AdminOverview'));
const SellerManagement = lazyRetry(() => import('./pages/admin/modules/SellerManagement'));
const ProductManagement = lazyRetry(() => import('./pages/admin/modules/ProductManagement').then(m => ({ default: m.ProductManagement })));
const OrderManagement = lazyRetry(() => import('./pages/admin/modules/OrderManagement'));

const ComplaintManagement = lazyRetry(() => import('./pages/admin/modules/ComplaintManagement'));
const AccountsManagement = lazyRetry(() => import('./pages/admin/modules/AccountsManagement'));
const ReportsManagement = lazyRetry(() => import('./pages/admin/modules/ReportsManagement'));
const AdminManagement = lazyRetry(() => import('./pages/admin/modules/AdminManagement'));
const ProfilePage = lazyRetry(() => import('./pages/admin/modules/ProfilePage'));
const SettingsPage = lazyRetry(() => import('./pages/admin/modules/SettingsPage'));
const AdminNotificationsPage = lazyRetry(() => import('./pages/admin/modules/NotificationsPage'));
const SellerKYCSubmissionManagement = lazyRetry(() => import('./pages/admin/modules/SellerKYCSubmissionManagement').then(m => ({ default: m.SellerKYCSubmissionManagement })));
const ProductVariantManagement = lazyRetry(() => import('./pages/admin/modules/ProductVariantManagement'));
const SponsoredProductsManagement = lazyRetry(() => import('./pages/admin/modules/SponsoredProductsManagement'));
const BannerManagement = lazyRetry(() => import('./pages/admin/modules/BannerManagement'));
const SearchManagement = lazyRetry(() => import('./pages/admin/modules/SearchManagement'));
const AuditLogs = lazyRetry(() => import('./pages/admin/modules/AuditLogs'));
const SystemHealth = lazyRetry(() => import('./pages/admin/modules/SystemHealth'));
const AdminAddressManagement = lazyRetry(() => import('./pages/admin/components/AdminAddressManagement'));
const ShippingManagementPage = lazyRetry(() => import('./pages/admin/modules/ShippingManagementPage'));
const CategoryManagement = lazyRetry(() => import('./pages/admin/modules/CategoryManagement'));
const AdminSellerWarehouses = lazyRetry(() => import('./pages/admin/modules/AdminSellerWarehouses'));


// Public pages
const ProductDetailsPage = lazyRetry(() => import('./pages/ProductDetailsPage'));
const CategoryProducts = lazyRetry(() => import('./pages/CategoryProducts').then(m => ({ default: m.CategoryProducts })));
const SectionProducts = lazyRetry(() => import('./pages/SectionProducts').then(m => ({ default: m.SectionProducts })));
const PrivacyPolicy = lazyRetry(() => import('./pages/PrivacyPolicy'));
const TermsService = lazyRetry(() => import('./pages/TermsService'));
const ShippingPolicy = lazyRetry(() => import('./pages/ShippingPolicy'));
const RefundPolicy = lazyRetry(() => import('./pages/RefundPolicy'));
const TermsAndConditions = lazyRetry(() => import('./pages/TermsAndConditions'));
const About = lazyRetry(() => import('./pages/About'));
const Contact = lazyRetry(() => import('./pages/Contact'));
const NotFound = lazyRetry(() => import('./pages/NotFound'));

// ── Page loading fallback ─────────────────────────────────────────────
const PageLoader: React.FC = () => {
  const location = useLocation();
  return <PageSkeleton variant={inferSkeletonVariant(location.pathname)} />;
};

// ── Global full-screen skeleton transition overlay ────────────────────
// Shows during route pre-navigation delays and lazy-chunk transitions.
const NavigationProgress: React.FC = () => {
  const { isPending, navigatingId, pendingPath } = useAppNavigation();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname, location.search, location.hash]);

  const visible = isPending || Boolean(navigatingId);
  if (!visible) return null;

  return <FullScreenSkeletonOverlay variant={inferSkeletonVariant(pendingPath || location.pathname)} />;
};

const LegacySectionRedirect: React.FC<{ to: '/products/section/featured' | '/products/section/hot-deals' }> = ({ to }) => {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
};

/** Share link fallback — if the host does not intercept this route, redirect to product page */
const ShareRedirect: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/products/${slug}`} replace />;
};

/** Root deep-link entrypoint used by share redirects (/?product=<slug>) */
const RootEntry: React.FC = () => {
  const location = useLocation();
  const productRef = new URLSearchParams(location.search).get('product')?.trim();

  if (isSellerPortalHost()) return <SellerLanding />;

  if (productRef) {
    return <Navigate to={`/products/${encodeURIComponent(productRef)}`} replace />;
  }

  return <BzeadHomePage />;
};

const ExternalRedirect: React.FC<{ href: string }> = ({ href }) => {
  useEffect(() => {
    window.location.replace(href);
  }, [href]);
  return <PageLoader />;
};

const SellerPasswordNotice: React.FC = () => (
  <div className="seller-auth-shell">
    <div className="auth-card text-center">
      <h1 className="mb-3 text-xl font-semibold">Password assistance</h1>
      <p className="mb-6 text-sm text-gray-600">
        Seller and administrator password changes must be handled through the authorized backend process.
        Contact your system administrator for assistance.
      </p>
      <a href="/login" className="auth-submit-btn-blue inline-flex items-center justify-center">
        Back to sign in
      </a>
    </div>
  </div>
);

// ═══════════════════════════════════════════════════════════════════════
// RouteGuard — strict role-based access control
//
// Guest:  Public pages only. Cart/wishlist/checkout → redirect to /login.
// User:   Public + user pages. Cannot access seller/admin dashboards.
// Seller: ONLY /seller/* protected pages. Everything else → /seller/dashboard.
// Admin:  ONLY /admin/* pages. Everything else → /admin.
// ═══════════════════════════════════════════════════════════════════════
const RouteGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authRole, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const [guardTimeoutReached, setGuardTimeoutReached] = useState(false);

  useEffect(() => {
    if (!loading) {
      setGuardTimeoutReached(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setGuardTimeoutReached(true);
    }, 12_000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const effectiveLoading = loading && !guardTimeoutReached;

  useEffect(() => {
    if (effectiveLoading) return;

    const authFlowPages = ['/new-password', '/seller/new-password', '/forgot-password', '/seller/forgot-password'];
    if (authFlowPages.includes(path)) return;

    // ── Route categories ──
    const publicPages = [
      '/', '/seller',
      '/privacy-policy', '/terms-of-service', '/shipping-policy',
      '/refund-policy', '/terms-and-conditions', '/about', '/contact',
    ];
    const publicPrefixes = ['/products', '/category'];
    const isPublicPage =
      publicPages.includes(path) ||
      publicPrefixes.some((p) => path === p || path.startsWith(`${p}/`));

    const userAuthPages = !isSellerPortalHost()
      ? ['/login', '/login/otp', '/signup', '/signup/otp']
      : [];
    const sellerAuthPages = [
      ...(isSellerPortalHost() ? ['/login', '/signup'] : []),
      '/seller/login', '/seller/signup',
    ];
    const isUserAuthPage = userAuthPages.includes(path);
    const isSellerAuthPage = sellerAuthPages.includes(path);

    const sellerProtectedPrefixes = [
      '/seller/dashboard', '/seller/products', '/seller/orders',
      '/seller/wallet', '/seller/verify', '/seller/notifications',
      '/seller/warehouse', '/seller/tutorial', '/seller/help',
    ];
    const isSellerProtectedPage = sellerProtectedPrefixes.some(
      (p) => path === p || path.startsWith(`${p}/`)
    );
    const isAdminPage = path.startsWith('/admin');
    const userProtectedPrefixes = [
      '/orders', '/profile', '/wishlist', '/cart', '/checkout',
      '/settings', '/notifications', '/user',
    ];
    const isUserProtectedPage = userProtectedPrefixes.some(
      (p) => path === p || path.startsWith(`${p}/`)
    );

    // ═══ ADMIN — locked to /admin/* only ═══
    if (authRole === 'admin') {
      if (!isAdminPage) {
        navigate('/admin', { replace: true });
      }
      return;
    }

    // ═══ SELLER — locked to seller protected pages only ═══
    if (authRole === 'seller') {
      if (!isSellerProtectedPage) {
        navigate('/seller/dashboard', { replace: true });
      }
      return;
    }

    // ═══ USER — public + user pages, blocked from seller/admin ═══
    if (authRole === 'user') {
      if (isSellerProtectedPage || isAdminPage) {
        navigate('/', { replace: true });
        return;
      }
      // Seller auth pages — let SellerAuthRouteGuard show the "switch account" modal
      if (isSellerAuthPage) return;
      // Already logged in — redirect away from user login/signup
      if (isUserAuthPage) {
        navigate('/', { replace: true });
        return;
      }
      // Everything else (public + user protected) — allowed
      return;
    }

    // ═══ GUEST — public + auth pages only ═══
    if (isPublicPage || isUserAuthPage || isSellerAuthPage) return;

    // Guest trying to access protected pages → redirect to appropriate login
    if (isUserProtectedPage) {
      navigate('/login', { replace: true, state: { from: path } });
      return;
    }
    if (isSellerProtectedPage || isAdminPage) {
      navigate('/seller/login', { replace: true });
      return;
    }
    // Unknown path — let NotFound component handle it
  }, [authRole, path, effectiveLoading, navigate]);

  if (effectiveLoading) return <PageLoader />;
  return <>{children}</>;
};

// Auto-sync wishlist when user logs in
const WishlistAutoSync: React.FC = () => {
  useWishlistSync();
  return null;
};

// Auto-sync cart when user logs in
const CartAutoSync: React.FC = () => {
  const { user, currentAuthUser, authRole } = useAuth();
  const { syncCartWithBackend } = useCart();

  useEffect(() => {
    if (authRole && authRole !== 'user') return;
    const userId = user?.id || currentAuthUser?.userId;
    if (userId) {
      syncCartWithBackend(userId);
    }
  }, [authRole, user?.id, currentAuthUser?.userId, syncCartWithBackend]);

  return null;
};

// SellerAuthRouteGuard — blocks "user" role from seller auth pages.
// Guest / seller / admin → render children normally.
// User → show "Account Switch Required" modal.
const SellerAuthRouteGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authRole, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
      navigate('/seller/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleCancel = () => {
    navigate('/', { replace: true });
  };

  if (loading || isLoggingOut) return <PageLoader />;

  // Guest, seller, or admin — allow through
  if (!authRole || authRole === 'seller' || authRole === 'admin') {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-gray-200">
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Account Switch Required</h2>
        <p className="mt-2 text-sm sm:text-base text-gray-600">
          Please log out of your customer account before continuing to seller authentication.
        </p>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full rounded-lg bg-red-600 text-white py-2.5 font-semibold hover:bg-red-700 transition-colors disabled:opacity-60"
          >
            {isLoggingOut ? 'Logging out...' : 'Logout'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isLoggingOut}
            className="w-full rounded-lg bg-blue-600 text-white py-2.5 font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

function App() {
  const isOnline = useOnlineStatus();

  if (!isOnline) {
    return <OfflineScreen />;
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <CurrencyProvider>
          <CartProvider>
            <WishlistProvider>
              <Router>
                <NavigationProvider>
                  <WishlistAutoSync />
                  <CartAutoSync />
                  <NavigationProgress />
                  <GlobalActionConfirmation />
                  <FloatingCartShortcut />
                      <RouteGuard>
                        <ErrorBoundary>
                          <Suspense fallback={<PageLoader />}>
                            <Routes>
                  <Route path="/" element={<RootEntry />} />
                  <Route path="/all-categories" element={<Navigate to="/" replace />} />
                  <Route path="/products/featured" element={<LegacySectionRedirect to="/products/section/featured" />} />
                  <Route path="/products/hot-deals" element={<LegacySectionRedirect to="/products/section/hot-deals" />} />
                  <Route path="/products/section/:section" element={<SectionProducts />} />
                  <Route path="/products/:productId" element={<ProductDetailsPage />} />
                  {/* Share link fallback — redirect to product page (OG handled by edge function) */}
                  <Route path="/share/:slug" element={<ShareRedirect />} />
                  <Route path="/category/:categoryId" element={<CategoryProducts />} />

                  {/* Legal Pages */}
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/terms-of-service" element={<TermsService />} />
                  <Route path="/shipping-policy" element={<ShippingPolicy />} />
                  <Route path="/refund-policy" element={<RefundPolicy />} />
                  <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/contact" element={<Contact />} />

                  {/* User Routes */}
                  <Route
                    path="/login"
                    element={isSellerPortalHost()
                      ? <SellerAuthRouteGuard><SellerLogin /></SellerAuthRouteGuard>
                      : <Login role="user" />}
                  />
                  <Route
                    path="/login/otp"
                    element={isSellerPortalHost()
                      ? <ExternalRedirect href={buyerAppUrl('/login/otp')} />
                      : <BuyerLoginOtp />}
                  />
                  <Route
                    path="/signup"
                    element={isSellerPortalHost()
                      ? <SellerAuthRouteGuard><SellerSignup /></SellerAuthRouteGuard>
                      : <Signup role="user" />}
                  />
                  <Route
                    path="/signup/otp"
                    element={isSellerPortalHost()
                      ? <ExternalRedirect href={buyerAppUrl('/signup/otp')} />
                      : <BuyerSignupOtp />}
                  />
                  {isSellerPortalHost() && (
                    <>
                      <Route path="/new-password" element={<NewPassword />} />
                      <Route path="/forgot-password" element={<ForgotPassword />} />
                    </>
                  )}
                  {!isSellerPortalHost() && <>
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/new-password" element={<NewPassword />} />
                  </>}
                  <Route path="/orders" element={<MyOrders />} />
                  <Route path="/orders/:orderId" element={<OrderDetails />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/wishlist" element={<WishlistPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/settings" element={<UserSettings />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/products/:productId/review" element={<WriteReview />} />
                  <Route path="/user/addresses" element={<UserAddressManagement />} />

                  {/* Checkout Flow Routes */}
                  <Route path="/checkout/shipping" element={<ShippingAddressPage />} />
                  <Route path="/checkout/review" element={<OrderSummaryPage />} />
                  <Route path="/checkout/payment" element={<Checkout />} />
                  <Route path="/checkout/confirmation" element={<OrderConfirmationPage />} />

                  {/* Seller Routes */}
                  <Route path="/seller" element={<SellerLanding />} />
                  <Route
                    path="/seller/login"
                    element={isSellerPortalHost()
                      ? <Navigate to="/login" replace />
                      : <ExternalRedirect href={sellerAppUrl('/login')} />}
                  />
                  <Route
                    path="/seller/signup"
                    element={isSellerPortalHost()
                      ? <Navigate to="/signup" replace />
                      : <ExternalRedirect href={sellerAppUrl('/signup')} />}
                  />
                  <Route path="/seller/new-password" element={isSellerPortalHost()
                    ? <Navigate to="/new-password" replace />
                    : <ExternalRedirect href={sellerAppUrl('/new-password')} />}
                  />
                  <Route
                    path="/seller/forgot-password"
                    element={isSellerPortalHost()
                      ? <Navigate to="/forgot-password" replace />
                      : <ExternalRedirect href={sellerAppUrl('/forgot-password')} />}
                  />
                  <Route path="/seller/analytics" element={<Navigate to="/seller/dashboard" replace />} />
                  <Route path="/seller/profile" element={<Navigate to="/seller/dashboard" replace />} />
                  <Route path="/seller/dashboard" element={<SellerDashboardWrapper />} />
                  <Route path="/seller/products" element={<SellerProductListingWrapper />} />
                  <Route path="/seller/products/new/:step" element={<SellerProductListingWrapper />} />
                  <Route path="/seller/warehouse" element={<SellerLayout><WarehouseCreation /></SellerLayout>} />
                  <Route path="/seller/products/pickup-location" element={<Navigate to="/seller/warehouse" replace />} />
                  <Route path="/seller/orders" element={<SellerOrderManagementWrapper />} />
                  <Route path="/seller/wallet" element={<SellerWalletWrapper />} />
                  <Route path="/seller/verify" element={<SellerLayout><SellerVerificationWrapper /></SellerLayout>} />
                  <Route path="/seller/promotions" element={<Navigate to="/seller/dashboard" replace />} />
                  <Route path="/seller/notifications" element={<SellerNotificationsWrapper />} />
                  <Route path="/seller/tutorial" element={<SellerLayout><SellerTutorial /></SellerLayout>} />
                  <Route path="/seller/help" element={<SellerLayout><SellerHelp /></SellerLayout>} />
                  {/* Admin Routes — admin login only via seller login page */}
                  <Route path="/admin/login" element={isSellerPortalHost()
                    ? <Navigate to="/login" replace />
                    : <ExternalRedirect href={sellerAppUrl('/login')} />}
                  />
                  <Route path="/admin/signup" element={isSellerPortalHost()
                    ? <Navigate to="/login" replace />
                    : <ExternalRedirect href={sellerAppUrl('/login')} />}
                  />
                  <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />

                  {/* Admin Layout Routes */}
                  <Route element={<AdminLayout />}>
                    <Route path="/admin" element={<AdminOverview />} />
                    <Route path="/admin/sellers" element={<SellerManagement />} />
                    <Route path="/admin/products" element={<ProductManagement />} />
                    <Route path="/admin/sponsored-products" element={<SponsoredProductsManagement />} />
                    <Route path="/admin/variants" element={<ProductVariantManagement />} />
                    <Route path="/admin/orders" element={<OrderManagement />} />

                    <Route path="/admin/complaints" element={<ComplaintManagement />} />
                    <Route path="/admin/accounts" element={<AccountsManagement />} />
                    <Route path="/admin/reports" element={<ReportsManagement />} />
                    <Route path="/admin/admins" element={<AdminManagement />} />
                    <Route path="/admin/profile" element={<ProfilePage />} />
                    <Route path="/admin/settings" element={<SettingsPage />} />
                    <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
                    <Route path="/admin/search" element={<SearchManagement />} />
                    <Route path="/admin/audit-logs" element={<AuditLogs />} />
                    <Route path="/admin/health" element={<SystemHealth />} />
                    <Route path="/admin/addresses" element={<AdminAddressManagement />} />
                    <Route path="/admin/seller-kyc" element={<SellerKYCSubmissionManagement />} />
                    <Route path="/admin/shipping-management" element={<ShippingManagementPage />} />
                    <Route path="/admin/intl-rates" element={<ShippingManagementPage />} />
                    <Route path="/admin/banners" element={<BannerManagement />} />
                    <Route path="/admin/categories" element={<CategoryManagement />} />
                    <Route path="/admin/seller-warehouses" element={<AdminSellerWarehouses />} />

                  </Route>
                  {/* 404 */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
                          </Suspense>
                        </ErrorBoundary>
                      </RouteGuard>
                </NavigationProvider>
              </Router>
            </WishlistProvider>
          </CartProvider>
        </CurrencyProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
