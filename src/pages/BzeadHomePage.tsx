import React, { useState, useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppNavigation } from '../App';
import { useAuth } from '../contexts/AuthContext';
import { FullScreenSkeletonOverlay, ProductGridSkeleton } from '../components/common/Skeleton';
import { LoadingLink } from '../components/common/LoadingLink';
import { StorefrontHeader } from '../components/layout/StorefrontHeader';
import { MegaMenu } from '../components/layout/MegaMenu';
import { Categories } from '../components/layout/Categories';
import { HeroCarousel } from '../components/layout/HeroCarousel';
import { Footer } from '../components/layout/Footer';
import { VideoAdsBanner } from '../components/layout/VideoAdsBanner';
import { ProductCard } from '../components/products/ProductCard';
import type { HeaderDetectedLocation } from '../components/layout/Header';
import {
  getActiveSponsoredProductsBySection,
} from '../lib/sponsoredProductsService';
import { fetchPublicProductPrices } from '../lib/pricingService';
import { fetchProductsBySection } from '../lib/productService';
import { sellerAppUrl } from '../utils/sellerAppUrl';

/** Max products shown per homepage section row (Featured / Hot Deals / Trending). */
const HOMEPAGE_SECTION_MAX = 100;
import { useDestinationCountry } from '../hooks/useDestinationCountry';
import { backend } from '../lib/backendUnavailable';
import type { Product } from '../types';

const AdBanner: React.FC<{ src: string; alt: string; link?: string }> = ({ src, alt, link }) => {
  const img = (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className="w-full rounded-xl border border-[#E2E6E4] shadow-xs"
      style={{ maxHeight: '150px', objectFit: 'cover' }}
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
    />
  );
  return link ? <a href={link} className="block">{img}</a> : img;
};

/** Auto-rotating ad banner carousel — rotates every 7s if more than one banner */
const AdBannerCarousel: React.FC<{ banners: { id: string; src: string; alt: string; link?: string }[] }> = ({ banners }) => {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => setCurrent((p) => (p + 1) % banners.length), 7000);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) return null;

  return (
    <div className="w-full my-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative overflow-hidden rounded-xl">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${current * 100}%)` }}
        >
          {banners.map((b) => (
            <div key={b.id} className="w-full flex-shrink-0">
              <AdBanner src={b.src} alt={b.alt} link={b.link} />
            </div>
          ))}
        </div>
        {banners.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
            {banners.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className={`h-1.5 rounded-full transition-all ${i === current ? 'bg-[#0F766E] w-4' : 'bg-gray-300 w-1.5'}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const ProductSectionRow: React.FC<{
  title: string;
  products: Product[];
  seeMoreLink: string;
  publicPriceMap: Record<string, number>;
  publicMrpMap: Record<string, number>;
  publicPriceLoading?: boolean;
  loading?: boolean;
  maxVisible?: number;
  isSponsored?: boolean;
}> = ({ title, products, seeMoreLink, publicPriceMap, publicMrpMap, publicPriceLoading = false, loading, maxVisible = 8, isSponsored = false }) => (
  <section className="py-7">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between border-b border-[#E2E6E4] pb-3 mb-5">
        <h2 className="font-sans text-xl md:text-2xl font-bold tracking-tight text-[#111315]">{title}</h2>
        <div className="flex items-center gap-3">
          {isSponsored && (
            <span className="text-[11px] leading-none font-semibold uppercase tracking-wider text-gray-500">
              Sponsored
            </span>
          )}
          <LoadingLink
            to={seeMoreLink}
            navId={`see-more-${title}`}
            loadingText="Loading..."
            className="flex items-center gap-1.5 text-[#0F766E] hover:text-[#115E59] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <span>See More</span>
            <ArrowRight className="h-4 w-4" />
          </LoadingLink>
        </div>
      </div>

      {loading ? (
        <ProductGridSkeleton count={4} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4" />
      ) : products.length === 0 ? (
        <div className="bg-white border border-[#E2E6E4] rounded-xl py-10 px-4 text-center">
          <p className="text-sm text-gray-500 font-medium">No products yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.slice(0, maxVisible).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              publicUnitPrice={publicPriceMap[product.id]}
              markupMrp={publicMrpMap[product.id]}
              priceLoading={publicPriceLoading}
            />
          ))}
        </div>
      )}
    </div>
  </section>
);

export const BzeadHomePage: React.FC = () => {
  const { user, currentAuthUser } = useAuth();
  const { navigatingId, triggerExternalLoading } = useAppNavigation();
  const isLoggedIn = !!user;

  const [featured, setFeatured] = useState<Product[]>([]);
  const [deals, setDeals] = useState<Product[]>([]);
  const [trending, setTrending] = useState<Product[]>([]);
  const [genz, setGenz] = useState<Product[]>([]);
  const [publicPriceMap, setPublicPriceMap] = useState<Record<string, number>>({});
  const [publicMrpMap, setPublicMrpMap] = useState<Record<string, number>>({});
  const [publicPriceLoading, setPublicPriceLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasSponsored, setHasSponsored] = useState(false);
  type AdItem = { id: string; src: string; alt: string; link: string };
  const [adSlot1, setAdSlot1] = useState<AdItem[]>([]);
  const [adSlot2, setAdSlot2] = useState<AdItem[]>([]);
  const [adSlot3, setAdSlot3] = useState<AdItem[]>([]);
  const [detectedCountry, setDetectedCountry] = useState(() => {
    const cached = localStorage.getItem('beauzead_detected_country');
    return cached || '';
  });

  const handleLocationDetected = (location: HeaderDetectedLocation) => {
    setDetectedCountry(location.country || '');
  };

  const selectedCountry = useDestinationCountry({
    userId: user?.id || currentAuthUser?.userId || null,
    userCountry: user?.country || '',
  }) || detectedCountry;

  useEffect(() => {
    let cancelled = false;
    let timerId: ReturnType<typeof setInterval> | null = null;

    const loadSponsored = async (showLoading = false) => {
      if (showLoading) setLoading(true);
      const active = await getActiveSponsoredProductsBySection();

      const noSponsoredData =
        active.featured.length === 0 &&
        active['hot-deals'].length === 0 &&
        active.trending.length === 0 &&
        active.genz.length === 0;

      if (noSponsoredData) {
        const [featuredFallback, dealsFallback, trendingFallback] = await Promise.all([
          fetchProductsBySection('featured', HOMEPAGE_SECTION_MAX),
          fetchProductsBySection('hot-deals', HOMEPAGE_SECTION_MAX),
          fetchProductsBySection('trending', HOMEPAGE_SECTION_MAX),
        ]);

        if (!cancelled) {
          setFeatured((featuredFallback.data || []) as Product[]);
          setDeals((dealsFallback.data || []) as Product[]);
          setTrending((trendingFallback.data || []) as Product[]);
          setGenz(active.genz);
          setHasSponsored(false);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setFeatured(active.featured);
        setDeals(active['hot-deals']);
        setTrending(active.trending);
        setGenz(active.genz);
        setHasSponsored(true);
        setLoading(false);
      }
    };

    (async () => {
      await loadSponsored(true);
      timerId = setInterval(() => {
        void loadSponsored(false);
      }, 60000);
    })();

    return () => {
      cancelled = true;
      if (timerId) clearInterval(timerId);
    };
  }, []);

  useEffect(() => {
    backend
      .from('banners')
      .select('id, title, image_url, link, ad_slot')
      .eq('is_active', true)
      .eq('banner_type', 'ad')
      .order('position', { ascending: true })
      .then(({ data, error }) => {
        if (error || !data || data.length === 0) {
        setAdSlot1([]);
        setAdSlot2([]);
        setAdSlot3([]);
          return;
        }
        const toItem = (b: any): AdItem => ({ id: b.id, src: b.image_url, alt: b.title, link: b.link || '' });
        setAdSlot1(data.filter((b) => b.ad_slot === 1).map(toItem));
        setAdSlot2(data.filter((b) => b.ad_slot === 2).map(toItem));
        setAdSlot3(data.filter((b) => b.ad_slot === 3).map(toItem));
      });
  }, []);

  useEffect(() => {
    const loadPublicPrices = async () => {
      if (!selectedCountry) {
        setPublicPriceMap({});
        setPublicMrpMap({});
        setPublicPriceLoading(true);
        return;
      }

      const productIds = Array.from(new Set([
        ...featured.map((product) => product.id),
        ...deals.map((product) => product.id),
        ...trending.map((product) => product.id),
        ...genz.map((product) => product.id),
      ]));

      if (productIds.length === 0) {
        setPublicPriceMap({});
        setPublicMrpMap({});
        setPublicPriceLoading(false);
        return;
      }

      setPublicPriceLoading(true);
      const { data } = await fetchPublicProductPrices(productIds, selectedCountry);

      const map: Record<string, number> = {};
      const mrpMap: Record<string, number> = {};
      (data || []).forEach((item) => {
        map[item.productId] = item.publicUnitPrice;
        if (item.markupMrp > 0) mrpMap[item.productId] = item.markupMrp;
      });

      setPublicPriceMap(map);
      setPublicMrpMap(mrpMap);
      setPublicPriceLoading(false);
    };

    void loadPublicPrices();
  }, [featured, deals, trending, genz, selectedCountry]);

  const featuredMax = Math.min(featured.length, HOMEPAGE_SECTION_MAX);
  const dealsMax = Math.min(deals.length, HOMEPAGE_SECTION_MAX);
  const trendingMax = Math.min(trending.length, HOMEPAGE_SECTION_MAX);

  return (
    // overflow-x-clip (not -hidden) prevents this wrapper from becoming a scroll container,
    // which would otherwise demote the sticky <Header> inside it (sticky needs a non-scrolling ancestor).
    <div className="bzead-home-canvas min-h-screen pb-16 md:pb-0 overflow-x-clip">
      {loading && <FullScreenSkeletonOverlay variant="home" label="Loading marketplace" />}
      <StorefrontHeader enableLocationAutoDetect onLocationDetected={handleLocationDetected} />

      {/* Categories Mega Menu */}
      <MegaMenu />

      {/* Round category shortcuts directly below the storefront header. */}
      <Categories />

      {/* Hero Carousel */}
      <HeroCarousel />

      {/* Shades of Luxury */}
      <ProductSectionRow
        title="Shades of Luxury"
        products={featured}
        seeMoreLink="/products/featured"
        publicPriceMap={publicPriceMap}
        publicMrpMap={publicMrpMap}
        publicPriceLoading={publicPriceLoading}
        loading={loading}
        maxVisible={featuredMax}
        isSponsored={hasSponsored}
      />

      {/* Ad Banner Slot 1 */}
      <AdBannerCarousel banners={adSlot1} />

      {/* HOT DEALS IN LINGERIE */}
      <ProductSectionRow
        title="Hot Deals in Lingerie"
        products={deals}
        seeMoreLink="/products/hot-deals"
        publicPriceMap={publicPriceMap}
        publicMrpMap={publicMrpMap}
        publicPriceLoading={publicPriceLoading}
        loading={loading}
        maxVisible={dealsMax}
        isSponsored={hasSponsored}
      />

      {/* Ad Banner Slot 2 */}
      <AdBannerCarousel banners={adSlot2} />

      {/* Daily Wear Dresses */}
      <ProductSectionRow
        title="Daily Wear Dresses"
        products={trending}
        seeMoreLink="/products/section/trending"
        publicPriceMap={publicPriceMap}
        publicMrpMap={publicMrpMap}
        publicPriceLoading={publicPriceLoading}
        loading={loading}
        maxVisible={trendingMax}
        isSponsored={hasSponsored}
      />

      {/* GENZ ZONE */}
      <ProductSectionRow
        title="Gen Z Zone"
        products={genz}
        seeMoreLink="/products/section/genz-zone"
        publicPriceMap={publicPriceMap}
        publicMrpMap={publicMrpMap}
        publicPriceLoading={publicPriceLoading}
        loading={loading}
        maxVisible={Math.min(genz.length, HOMEPAGE_SECTION_MAX)}
        isSponsored={hasSponsored}
      />

      {/* Ad Banner Slot 3 */}
      <AdBannerCarousel banners={adSlot3} />

      {/* Become a Seller CTA - Only show for guests and regular users */}
      {(!isLoggedIn || user?.role === 'user') && (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-10">
        <div className="relative overflow-hidden rounded-2xl bg-[#111315] bzead-seller-grid border border-white/10 py-14 px-6 sm:px-10 text-center">
          <div className="relative z-10 max-w-3xl mx-auto">
            <h2 className="font-display text-3xl md:text-4xl font-bold text-white mb-4 tracking-tight">
              Start Selling on AGTRENZ
            </h2>
            <p className="text-base md:text-lg text-gray-300 mb-8 leading-relaxed">
              Join thousands of successful sellers and grow your business globally
            </p>
            <button
              type="button"
              onClick={() => triggerExternalLoading(sellerAppUrl('/seller'), 'home-seller-cta')}
              disabled={Boolean(navigatingId)}
              className="inline-flex items-center justify-center gap-2 bg-[#0F766E] hover:bg-[#0D9488] text-white text-base px-7 py-3 rounded-lg font-semibold transition-colors shadow-sm disabled:opacity-80"
            >
              Get Started Now
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Video Ads — above footer */}
      <VideoAdsBanner />

      {/* Footer */}
      <Footer />

      {/* Mobile Navigation */}
    </div>
  );
};
