import type { CSSProperties, ReactNode } from 'react';

// ============================================================================
// Skeleton loader primitives + composites.
// Style matches the app convention: Tailwind `animate-pulse` on muted gray
// blocks. Use these instead of spinners for content-fetch loading states
// (grids, lists, tables, detail pages, forms, dashboards, full pages).
// Keep real spinners for button submit / inline action states.
// ============================================================================

type Rounded = 'none' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

const ROUNDED: Record<Rounded, string> = {
  none: '',
  sm: 'rounded',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  full: 'rounded-full',
};

interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
  rounded?: Rounded;
}

/** Base pulsing block. Compose these to build any skeleton shape. */
export function Skeleton({ className = '', style, rounded = 'md' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-[#E9EEEC] ${ROUNDED[rounded]} ${className}`}
      style={style}
    />
  );
}

/** A run of text lines with the last line shortened, like a paragraph. */
export function SkeletonText({
  lines = 3,
  className = '',
  lineClassName = 'h-3',
}: {
  lines?: number;
  className?: string;
  lineClassName?: string;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          rounded="sm"
          className={`${lineClassName} ${i === lines - 1 ? 'w-2/3' : 'w-full'}`}
        />
      ))}
    </div>
  );
}

/** Single product card placeholder — mirrors ProductCard layout. */
export function ProductCardSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-white border border-gray-100 rounded-xl overflow-hidden ${className}`}>
      <Skeleton rounded="none" className="aspect-[3/4] w-full" />
      <div className="p-3 space-y-2">
        <Skeleton rounded="sm" className="h-3 w-11/12" />
        <Skeleton rounded="sm" className="h-3 w-2/3" />
        <Skeleton rounded="sm" className="h-4 w-1/2 mt-1" />
      </div>
    </div>
  );
}

/** Responsive grid of product card skeletons. */
export function ProductGridSkeleton({
  count = 8,
  className = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Vertical list of row placeholders (orders, notifications, addresses…). */
export function ListSkeleton({
  rows = 5,
  withAvatar = true,
  withThumb = false,
  className = '',
  rowClassName = '',
}: {
  rows?: number;
  withAvatar?: boolean;
  withThumb?: boolean;
  className?: string;
  rowClassName?: string;
}) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`flex items-center gap-3 bg-white border border-gray-100 rounded-xl p-3 sm:p-4 ${rowClassName}`}
        >
          {withThumb && <Skeleton rounded="lg" className="w-16 h-16 flex-shrink-0" />}
          {withAvatar && !withThumb && <Skeleton rounded="full" className="w-10 h-10 flex-shrink-0" />}
          <div className="flex-1 min-w-0 space-y-2">
            <Skeleton rounded="sm" className="h-3.5 w-1/2" />
            <Skeleton rounded="sm" className="h-3 w-3/4" />
            <Skeleton rounded="sm" className="h-2.5 w-1/3" />
          </div>
          <Skeleton rounded="md" className="h-6 w-16 flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** Data table placeholder with a header row and body rows. */
export function TableSkeleton({
  rows = 6,
  columns = 5,
  className = '',
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-gray-200 rounded-lg overflow-hidden ${className}`}>
      <div
        className="bg-gray-50 border-b border-gray-200 px-4 py-3 grid gap-3"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} rounded="sm" className="h-3 w-3/4" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="px-4 py-4 border-b border-gray-100 grid gap-3 items-center"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton
              key={c}
              rounded="sm"
              className={`h-3 ${c === 0 ? 'w-11/12' : 'w-2/3'}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Row of dashboard stat-card placeholders. */
export function StatCardsSkeleton({
  count = 4,
  className = 'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
          <Skeleton rounded="sm" className="h-3 w-1/2" />
          <Skeleton rounded="md" className="h-6 sm:h-7 w-2/3" />
          <Skeleton rounded="sm" className="h-2.5 w-1/3" />
        </div>
      ))}
    </div>
  );
}

/** Form placeholder — label + field pairs, with an optional submit bar. */
export function FormSkeleton({
  fields = 5,
  className = '',
  withSubmit = true,
}: {
  fields?: number;
  className?: string;
  withSubmit?: boolean;
}) {
  return (
    <div className={`space-y-5 ${className}`}>
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton rounded="sm" className="h-3 w-32" />
          <Skeleton rounded="lg" className="h-10 w-full" />
        </div>
      ))}
      {withSubmit && <Skeleton rounded="lg" className="h-11 w-40" />}
    </div>
  );
}

/** Product/order detail placeholder — media block beside info column. */
export function DetailSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 ${className}`}>
      <Skeleton rounded="2xl" className="aspect-square w-full" />
      <div className="space-y-4">
        <Skeleton rounded="sm" className="h-6 w-3/4" />
        <Skeleton rounded="sm" className="h-4 w-1/3" />
        <Skeleton rounded="md" className="h-8 w-1/2 mt-2" />
        <SkeletonText lines={4} className="mt-4" />
        <div className="flex gap-3 pt-4">
          <Skeleton rounded="lg" className="h-12 w-40" />
          <Skeleton rounded="lg" className="h-12 w-40" />
        </div>
      </div>
    </div>
  );
}

export type PageSkeletonVariant =
  | 'home'
  | 'auth'
  | 'seller-auth'
  | 'seller-dashboard'
  | 'seller-table'
  | 'seller-form'
  | 'seller-list'
  | 'grid'
  | 'list'
  | 'detail'
  | 'form'
  | 'table'
  | 'plain';

/** Map a route pathname to the closest matching full-screen skeleton layout. */
export function inferSkeletonVariant(path?: string | null): PageSkeletonVariant {
  const cleanPath = String(path || '/')
    .split('?')[0]
    .split('#')[0]
    .replace(/\/+$/, '') || '/';

  if (cleanPath === '/') return 'home';

  if (cleanPath === '/seller/login' || cleanPath === '/seller/signup' || cleanPath === '/login' || cleanPath === '/signup') return 'seller-auth';
  if (cleanPath === '/seller/dashboard' || cleanPath.startsWith('/seller/dashboard/')) return 'seller-dashboard';
  if (cleanPath.startsWith('/seller/products/new')) return 'seller-form';
  if (cleanPath.startsWith('/seller/products')) return 'seller-table';
  if (cleanPath.startsWith('/seller/orders') || cleanPath.startsWith('/seller/wallet')) return 'seller-table';
  if (cleanPath.startsWith('/seller/notifications')) return 'seller-list';
  if (cleanPath.startsWith('/seller/tutorial') || cleanPath.startsWith('/seller/help')) return 'seller-list';

  if (
    cleanPath === '/login' ||
    cleanPath === '/login/otp' ||
    cleanPath === '/signup' ||
    cleanPath === '/signup/otp' ||
    cleanPath === '/seller/login' ||
    cleanPath === '/seller/signup' ||
    cleanPath === '/forgot-password' ||
    cleanPath === '/new-password' ||
    cleanPath === '/seller/forgot-password' ||
    cleanPath === '/seller/new-password'
  ) {
    return 'auth';
  }

  if (
    cleanPath.startsWith('/products/section') ||
    cleanPath === '/products/featured' ||
    cleanPath === '/products/hot-deals' ||
    cleanPath.startsWith('/category') ||
    cleanPath === '/wishlist'
  ) {
    return 'grid';
  }

  if (cleanPath.startsWith('/products/') && !cleanPath.endsWith('/review')) {
    return 'detail';
  }

  if (
    cleanPath === '/orders' ||
    cleanPath.startsWith('/orders/') ||
    cleanPath === '/notifications' ||
    cleanPath === '/cart' ||
    cleanPath === '/user/addresses'
  ) {
    return 'list';
  }

  if (
    cleanPath.startsWith('/checkout') ||
    cleanPath === '/profile' ||
    cleanPath === '/settings' ||
    cleanPath === '/contact' ||
    cleanPath.endsWith('/review')
  ) {
    return 'form';
  }

  if (
    cleanPath.startsWith('/admin') ||
    cleanPath.startsWith('/seller/dashboard') ||
    cleanPath.startsWith('/seller/orders') ||
    cleanPath.startsWith('/seller/products') ||
    cleanPath.startsWith('/seller/wallet') ||
    cleanPath.startsWith('/seller/warehouse') ||
    cleanPath.startsWith('/seller/verify') ||
    cleanPath.startsWith('/seller/notifications')
  ) {
    return 'table';
  }

  return 'plain';
}


function SellerAuthSkeleton() {
  return (
    <div className="min-h-[100dvh] bg-[#F7F8F7] text-slate-900">
      <header className="h-14 border-b border-[#e5e9e3] bg-white px-5 sm:px-8 flex items-center justify-between">
        <Skeleton rounded="sm" className="h-9 w-[138px]" />
        <Skeleton rounded="sm" className="h-4 w-16" />
      </header>
      <main className="mx-auto grid min-h-[calc(100dvh-56px)] max-w-5xl items-center gap-6 px-4 py-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-6">
        <section className="hidden lg:block space-y-4">
          <Skeleton rounded="full" className="h-7 w-36" />
          <Skeleton rounded="md" className="h-9 w-80" />
          <Skeleton rounded="sm" className="h-4 w-72" />
          <div className="pt-4 space-y-4">{[0,1,2].map(i => <div key={i} className="flex gap-3"><Skeleton rounded="lg" className="h-10 w-10 shrink-0"/><div className="flex-1 space-y-2"><Skeleton rounded="sm" className="h-4 w-44"/><Skeleton rounded="sm" className="h-3 w-64"/></div></div>)}</div>
        </section>
        <section className="w-full max-w-xl mx-auto rounded-2xl border border-neutral-200 bg-white p-5 sm:p-7 shadow-sm space-y-5">
          <div className="space-y-2"><Skeleton rounded="md" className="h-6 w-56"/><Skeleton rounded="sm" className="h-3 w-64"/></div>
          <div className="flex gap-2"><Skeleton rounded="full" className="h-7 flex-1"/><Skeleton rounded="full" className="h-7 flex-1"/><Skeleton rounded="full" className="h-7 flex-1"/></div>
          <FormSkeleton fields={5} />
        </section>
      </main>
    </div>
  );
}

function SellerPortalSkeleton({ variant }: { variant: PageSkeletonVariant }) {
  return (
    <div className="min-h-screen bg-gray-100" aria-hidden="true">
      <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-5 lg:px-8">
        <Skeleton rounded="sm" className="h-8 w-32" />
        <div className="flex items-center gap-3"><Skeleton rounded="full" className="h-8 w-8"/><Skeleton rounded="sm" className="h-4 w-24"/></div>
      </header>
      <div className="flex min-h-[calc(100vh-56px)]">
        <aside className="hidden lg:block w-64 shrink-0 bg-slate-900 p-5 space-y-4">{Array.from({length:9}).map((_,i)=><Skeleton key={i} rounded="lg" className="h-10 w-full bg-white/10" />)}</aside>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="space-y-2"><Skeleton rounded="md" className="h-7 w-56"/><Skeleton rounded="sm" className="h-4 w-72"/></div>
          {variant === 'seller-dashboard' ? <><StatCardsSkeleton count={4}/><div className="grid lg:grid-cols-2 gap-5"><Skeleton rounded="xl" className="h-64 w-full"/><Skeleton rounded="xl" className="h-64 w-full"/></div></> : variant === 'seller-form' ? <div className="rounded-xl bg-white border border-gray-200 p-5 sm:p-7"><div className="flex gap-3 mb-7">{Array.from({length:5}).map((_,i)=><Skeleton key={i} rounded="full" className="h-8 flex-1"/>)}</div><FormSkeleton fields={7}/></div> : variant === 'seller-list' ? <ListSkeleton rows={6}/> : <><div className="flex flex-wrap gap-3"><Skeleton rounded="lg" className="h-10 w-36"/><Skeleton rounded="lg" className="h-10 w-28"/><Skeleton rounded="lg" className="h-10 w-28"/></div><TableSkeleton rows={7} columns={5}/></>}
        </main>
      </div>
    </div>
  );
}

function StorefrontHeaderSkeleton() {
  return (
    <header className="sticky top-0 z-[80] bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[46px] flex items-center justify-between gap-3">
        <Skeleton rounded="sm" className="h-[26px] w-[125px] bg-[#E3E9E7]" />
        <div className="hidden lg:flex flex-1 max-w-[520px] mx-6 min-w-[180px]">
          <Skeleton rounded="lg" className="h-9 w-full bg-[#F0F3F2] border border-[#DDE3E1]" />
        </div>
        <div className="hidden md:flex items-center gap-4">
          <Skeleton rounded="sm" className="h-3 w-28" />
          <Skeleton rounded="sm" className="h-3 w-24" />
          <Skeleton rounded="full" className="h-6 w-6" />
          <Skeleton rounded="full" className="h-6 w-6" />
          <Skeleton rounded="lg" className="h-7 w-20 bg-[#0F766E]/20" />
        </div>
        <div className="flex md:hidden items-center gap-2">
          <Skeleton rounded="full" className="h-7 w-7" />
          <Skeleton rounded="full" className="h-7 w-7" />
          <Skeleton rounded="full" className="h-7 w-7" />
        </div>
      </div>
      <div className="lg:hidden bg-white border-t border-gray-100 px-4 py-2">
        <Skeleton rounded="lg" className="h-9 w-full bg-[#F0F3F2] border border-[#DDE3E1]" />
      </div>
    </header>
  );
}

function AuthPageSkeleton() {
  return (
    <div className="min-h-[100dvh] bg-[#f3f6fb] flex flex-col">
      <div className="h-[68px] bg-[#0c3976] px-6 sm:px-12 flex items-center shadow-sm">
        <div className="h-7 w-28 rounded bg-white/25 animate-pulse" />
      </div>
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-[calc(100dvh-68px)]">
        <div className="hidden lg:flex flex-col justify-center px-14 xl:px-20 bg-gradient-to-br from-[#0c3976] to-[#092b5a] space-y-5">
          <div className="h-9 w-72 rounded bg-white/20 animate-pulse" />
          <div className="h-9 w-96 rounded bg-white/20 animate-pulse" />
          <div className="h-4 w-80 rounded bg-white/15 animate-pulse mt-4" />
          <div className="h-4 w-64 rounded bg-white/15 animate-pulse" />
        </div>
        <div className="flex flex-col items-center justify-start px-5 pt-5 pb-8 sm:px-10">
          <div className="w-full max-w-[480px] rounded-[18px] bg-white border border-[#e0e8f2] shadow-lg p-6 sm:p-8 space-y-5">
            <Skeleton rounded="sm" className="h-4 w-28" />
            <div className="space-y-2">
              <Skeleton rounded="md" className="h-6 w-48" />
              <Skeleton rounded="sm" className="h-3.5 w-64" />
            </div>
            <div className="space-y-2 pt-1">
              <Skeleton rounded="sm" className="h-3.5 w-28" />
              <div className="flex gap-2">
                <Skeleton rounded="lg" className="h-11 w-[76px]" />
                <Skeleton rounded="lg" className="h-11 flex-1" />
              </div>
            </div>
            <div className="space-y-2">
              <Skeleton rounded="sm" className="h-3.5 w-24" />
              <Skeleton rounded="lg" className="h-11 w-full" />
            </div>
            <Skeleton rounded="lg" className="h-11 w-full" />
            <div className="flex justify-center pt-1">
              <Skeleton rounded="sm" className="h-3.5 w-44" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full-screen skeleton shell tailored to the page type (`home`, `auth`, `grid`,
 * `list`, `detail`, `form`, `table`, or `plain`).
 */
export function PageSkeleton({
  variant = 'list',
  children,
  className = '',
}: {
  variant?: PageSkeletonVariant;
  children?: ReactNode;
  className?: string;
}) {
  if (!children && (variant === 'seller-dashboard' || variant === 'seller-table' || variant === 'seller-form' || variant === 'seller-list')) {
    return <div className={className} role="status" aria-busy="true"><span className="sr-only">Loading</span><SellerPortalSkeleton variant={variant} /></div>;
  }

  if (!children && (variant === 'auth' || variant === 'seller-auth')) {
    return (
      <div className={className} aria-busy="true" role="status">
        <span className="sr-only">Loading</span>
        {variant === 'seller-auth' ? <SellerAuthSkeleton /> : <AuthPageSkeleton />}
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-[#F7F8F7] flex flex-col ${className}`} aria-busy="true" role="status">
      <span className="sr-only">Loading</span>
      <StorefrontHeaderSkeleton />
      {variant === 'home' && !children && (
        <div className="hidden md:block bg-[#0c3976] border-b border-white/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-4 w-20 rounded bg-white/15 animate-pulse" />
            ))}
          </div>
        </div>
      )}
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children ??
          (variant === 'home' ? (
            <div className="space-y-8">
              <Skeleton rounded="2xl" className="h-44 sm:h-64 lg:h-80 w-full" />
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                  <Skeleton rounded="md" className="h-6 w-48" />
                  <Skeleton rounded="sm" className="h-4 w-20" />
                </div>
                <ProductGridSkeleton count={8} />
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                  <Skeleton rounded="md" className="h-6 w-36" />
                  <Skeleton rounded="sm" className="h-4 w-20" />
                </div>
                <ProductGridSkeleton count={4} />
              </div>
            </div>
          ) : variant === 'grid' ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 overflow-hidden border-b border-gray-100 bg-white py-2">
                {Array.from({ length: 7 }).map((_, i) => (
                  <Skeleton key={i} rounded="lg" className="aspect-[3/4] w-[88px] sm:w-[108px] shrink-0" />
                ))}
              </div>
              <div className="flex items-center justify-between border-b border-gray-200 bg-white py-2">
                <Skeleton rounded="lg" className="h-8 w-24" />
                <Skeleton rounded="lg" className="h-8 w-32" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-4">
                <aside className="hidden md:block rounded-lg border border-gray-200 bg-white p-4 space-y-5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="space-y-3 border-b border-gray-100 pb-4 last:border-0">
                      <Skeleton rounded="sm" className="h-4 w-20 bg-[#DDE5E2]" />
                      <Skeleton rounded="sm" className="h-3 w-full" />
                      <Skeleton rounded="sm" className="h-8 w-full bg-[#F1F4F3]" />
                      <Skeleton rounded="sm" className="h-3 w-4/5" />
                    </div>
                  ))}
                </aside>
                <div className="min-w-0">
                  <ProductGridSkeleton count={8} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4" />
                </div>
              </div>
            </div>
          ) : variant === 'detail' ? (
            <div className="space-y-8">
              <Skeleton rounded="sm" className="h-4 w-56" />
              <DetailSkeleton />
              <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-3">
                <Skeleton rounded="md" className="h-5 w-44" />
                <SkeletonText lines={4} />
              </div>
            </div>
          ) : variant === 'form' ? (
            <div className="max-w-2xl mx-auto bg-white border border-gray-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <Skeleton rounded="md" className="h-6 w-48" />
                <Skeleton rounded="sm" className="h-3.5 w-72" />
              </div>
              <FormSkeleton fields={5} />
            </div>
          ) : variant === 'table' ? (
            <div className="space-y-6">
              <StatCardsSkeleton count={4} />
              <TableSkeleton rows={8} columns={5} />
            </div>
          ) : variant === 'plain' ? (
            <div className="max-w-4xl mx-auto bg-white border border-gray-200 rounded-xl p-6 sm:p-8 space-y-6">
              <Skeleton rounded="md" className="h-7 w-56" />
              <Skeleton rounded="sm" className="h-3.5 w-36" />
              <SkeletonText lines={4} />
              <SkeletonText lines={5} />
              <SkeletonText lines={4} />
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-4">
              <Skeleton rounded="md" className="h-7 w-48" />
              <ListSkeleton rows={6} withThumb />
            </div>
          ))}
      </div>
    </div>
  );
}

/** Fixed full-viewport skeleton overlay for transitions and blocking waits. */
export function FullScreenSkeletonOverlay({
  variant = 'plain',
  label = 'Loading',
}: {
  variant?: PageSkeletonVariant;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      className="fixed inset-0 z-[1200] bg-[#F7F8F7] overflow-y-auto"
    >
      <span className="sr-only">{label}</span>
      <PageSkeleton variant={variant} />
    </div>
  );
}

export default Skeleton;
