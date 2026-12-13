import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { StorefrontHeader } from '../components/layout/StorefrontHeader';
import { Footer } from '../components/layout/Footer';
import { ProductCard } from '../components/products/ProductCard';
import {
  SlidersHorizontal, X, Star,
  Grid3X3, LayoutList, ChevronDown, AlertCircle
} from 'lucide-react';
import { PageSkeleton } from '../components/common/Skeleton';
import { fetchCategoryContext, fetchProducts, resolveProductDisplayImage } from '../lib/productService';
import { fetchPublicProductPrices } from '../lib/pricingService';
import { useCurrency } from '../contexts/CurrencyContext';
import { useAuth } from '../contexts/AuthContext';
import { useDestinationCountry } from '../hooks/useDestinationCountry';

interface CategoryInfo {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  level: number;
}

interface FilterOptions {
  priceRange: [number, number];
  rating: number | null;
  inStock: boolean;
  selectedSubcategory: string | null;
  sortBy: 'featured' | 'price-low-high' | 'price-high-low' | 'rating' | 'newest';
}

export const CategoryProducts: React.FC = () => {
  const { categoryId } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();
  const { user, currentAuthUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<CategoryInfo | null>(null);
  const [subcategories, setSubcategories] = useState<CategoryInfo[]>([]);
  const [parentById, setParentById] = useState<Record<string, string | null>>({});
  const [products, setProducts] = useState<any[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [publicPriceMap, setPublicPriceMap] = useState<Record<string, number>>({});
  const [publicMrpMap, setPublicMrpMap] = useState<Record<string, number>>({});
  const [publicPriceLoading, setPublicPriceLoading] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [gridView, setGridView] = useState<'grid' | 'list'>('grid');

  const [filters, setFilters] = useState<FilterOptions>({
    priceRange: [0, 100000],
    rating: null,
    inStock: false,
    selectedSubcategory: null,
    sortBy: 'featured',
  });

  const selectedCountry = useDestinationCountry({
    userId: user?.id || currentAuthUser?.userId || null,
    userCountry: user?.country || '',
  });

  // Load category context + products
  useEffect(() => {
    if (!categoryId) return;
    const load = async () => {
      setLoading(true);
      setFetchError(null);
      setFilters(prev => ({ ...prev, selectedSubcategory: null }));

      try {
        const ctx = await fetchCategoryContext(categoryId);

        if (ctx.category) {
          setCategory(ctx.category);
          setSubcategories(ctx.children);
          setParentById(ctx.parentById || {});

          const { data: prods } = await fetchProducts({
            categoryIds: ctx.allCategoryIds,
            approvalStatus: 'approved',
            isActive: true,
            limit: 500,
          });

          // Enrich products with resolved category names
          const enriched = (prods || []).map((p: any) => ({
            ...p,
            category_name: ctx.categoryNames?.[p.category] || '',
            sub_category_name: ctx.categoryNames?.[p.sub_category] || '',
            product_type_name: ctx.categoryNames?.[p.product_type] || '',
          }));
          setProducts(enriched);
        } else {
          setCategory(null);
          setParentById({});
          setProducts([]);
        }
      } catch (err) {
        console.error('Error loading category:', err);
        setFetchError('Failed to load products. Please try again.');
        setCategory(null);
        setParentById({});
        setProducts([]);
      }

      setLoading(false);
    };
    load();
  }, [categoryId]);

  useEffect(() => {
    const loadPublicPrices = async () => {
      if (!selectedCountry) {
        setPublicPriceMap({});
        setPublicMrpMap({});
        setPublicPriceLoading(true);
        return;
      }

      if (products.length === 0) {
        setPublicPriceMap({});
        setPublicMrpMap({});
        setPublicPriceLoading(false);
        return;
      }

      setPublicPriceLoading(true);
      const { data } = await fetchPublicProductPrices(
        products.map((p) => p.id),
        selectedCountry
      );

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
  }, [products, selectedCountry]);

  // Compute dynamic price ceiling from loaded products
  const dynamicPriceMax = useMemo(() => {
    if (products.length === 0) return 100000;
    const maxPrice = Math.max(...products.map((p) => p.price || 0));
    // Round up to a nice step boundary
    return Math.ceil(maxPrice / 500) * 500 || 100000;
  }, [products]);

  // Reset price range when products change (new category loaded)
  useEffect(() => {
    setFilters(prev => ({ ...prev, priceRange: [0, dynamicPriceMax] }));
  }, [dynamicPriceMax]);

  // Filter + sort products
  const filteredProducts = useMemo(() => {
    let filtered = [...products];

    // Subcategory filter
    if (filters.selectedSubcategory) {
      filtered = filtered.filter(
        (p) =>
          p.category === filters.selectedSubcategory ||
          p.sub_category === filters.selectedSubcategory ||
          p.product_type === filters.selectedSubcategory
      );
    }

    // Price filter
    filtered = filtered.filter(
      (p) => p.price >= filters.priceRange[0] && p.price <= filters.priceRange[1]
    );

    // Rating filter
    if (filters.rating) {
      filtered = filtered.filter((p) => (p.rating || 0) >= filters.rating!);
    }

    // Stock filter
    if (filters.inStock) {
      filtered = filtered.filter((p) => p.stock > 0);
    }

    // Sort
    switch (filters.sortBy) {
      case 'price-low-high':
        filtered.sort((a, b) => a.price - b.price);
        break;
      case 'price-high-low':
        filtered.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'newest':
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      default:
        break;
    }

    return filtered;
  }, [products, filters]);

  // Compute product counts per subcategory
  const subcategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const sub of subcategories) {
      counts[sub.id] = products.filter(
        (p) => p.category === sub.id || p.sub_category === sub.id || p.product_type === sub.id
      ).length;
    }
    return counts;
  }, [products, subcategories]);

  // Get unique brands from products for display
  const brands = useMemo(() => {
    const bSet = new Set<string>();
    products.forEach((p) => { if (p.brand) bSet.add(p.brand); });
    return Array.from(bSet).sort();
  }, [products]);

  const isNodeInsideSubtree = useCallback((nodeId: string | null | undefined, subtreeRootId: string) => {
    if (!nodeId) return false;

    let current: string | null | undefined = nodeId;
    const visited = new Set<string>();

    while (current) {
      if (current === subtreeRootId) return true;
      if (visited.has(current)) break;
      visited.add(current);
      current = parentById[current] || null;
    }

    return false;
  }, [parentById]);

  const belongsToSubcategorySection = useCallback((product: any, subcategoryId: string) => {
    return (
      isNodeInsideSubtree(product.category, subcategoryId) ||
      isNodeInsideSubtree(product.sub_category, subcategoryId) ||
      isNodeInsideSubtree(product.product_type, subcategoryId)
    );
  }, [isNodeInsideSubtree]);

  const subcategoryProductSections = useMemo(() => {
    return subcategories
      .map((subcategory) => ({
        subcategory,
        products: filteredProducts.filter((product) =>
          belongsToSubcategorySection(product, subcategory.id)
        ),
      }))
      .filter((section) => section.products.length > 0);
  }, [subcategories, filteredProducts, belongsToSubcategorySection]);

  const uncategorizedProducts = useMemo(() => {
    if (subcategories.length === 0) return filteredProducts;

    return filteredProducts.filter((product) => {
      return !subcategories.some((subcategory) =>
        belongsToSubcategorySection(product, subcategory.id)
      );
    });
  }, [filteredProducts, subcategories, belongsToSubcategorySection]);

  // --- Loading state ---
  if (loading) {
    return <PageSkeleton variant="grid" />;
  }

  // --- Not found / error state ---
  if (fetchError || !category) {
    return (
      <div className="min-h-screen bg-white flex flex-col overflow-x-hidden">
        <StorefrontHeader />
        <main className="flex-grow max-w-7xl mx-auto px-4 py-16 w-full">
          <div className="text-center">
            {fetchError ? (
              <>
                <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <h1 className="text-2xl font-bold text-gray-900 mb-4">Something went wrong</h1>
                <p className="text-gray-500 mb-6">{fetchError}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="bg-amber-500 text-white px-6 py-2.5 rounded-lg font-semibold hover:bg-amber-600 transition"
                >
                  Try Again
                </button>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-gray-900 mb-4">Category Not Found</h1>
                <p className="text-gray-500 mb-6">The category you're looking for doesn't exist or has been removed.</p>
                <button
                  onClick={() => navigate('/')}
                  className="bg-amber-500 text-white px-6 py-2.5 rounded-lg font-semibold hover:bg-amber-600 transition"
                >
                  Back to Home
                </button>
              </>
            )}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const handlePriceChange = (type: 'min' | 'max', value: number) => {
    const [min, max] = filters.priceRange;
    if (type === 'min') {
      setFilters((prev) => ({ ...prev, priceRange: [Math.min(value, max), max] }));
    } else {
      setFilters((prev) => ({ ...prev, priceRange: [min, Math.max(value, min)] }));
    }
  };

  const resetFilters = () => {
    setFilters({
      priceRange: [0, dynamicPriceMax],
      rating: null,
      inStock: false,
      selectedSubcategory: null,
      sortBy: 'featured',
    });
  };

  const activeFilterCount = [
    filters.selectedSubcategory,
    filters.rating,
    filters.inStock,
    filters.priceRange[0] > 0 || filters.priceRange[1] < dynamicPriceMax,
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen w-full max-w-full bg-gray-50 pb-16 md:pb-0 overflow-x-hidden">
      <StorefrontHeader />



      {/* ── Image-based subcategory rail ── */}
      {subcategories.length > 0 && (
        <section className="w-full bg-white border-b border-gray-100">
          <div className="w-full px-4 sm:px-6 py-2">
            <div className="category-horizontal-swipe flex items-start gap-2.5 overflow-x-auto overflow-y-hidden">
              {subcategories.map((sub) => {
                const imageProduct = products.find((product) =>
                  belongsToSubcategorySection(product, sub.id) &&
                  Boolean(resolveProductDisplayImage(product))
                );
                const imageUrl = imageProduct ? resolveProductDisplayImage(imageProduct) : '';
                const isSelected = filters.selectedSubcategory === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setFilters((prev) => ({
                      ...prev,
                      selectedSubcategory: prev.selectedSubcategory === sub.id ? null : sub.id,
                    }))}
                    title={sub.name}
                    aria-pressed={isSelected}
                    className={`relative h-[92px] w-[108px] sm:h-[104px] sm:w-[120px] shrink-0 overflow-hidden rounded-lg bg-gray-100 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${isSelected ? 'ring-2 ring-[#0F766E] ring-offset-1' : ''}`}
                  >
                    {imageUrl ? (
                      <img src={imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-gray-100 via-gray-200 to-gray-300" />
                    )}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-r from-black/70 to-black/55 px-1.5 py-1 text-center text-[11px] sm:text-xs font-semibold leading-tight text-white">
                      {sub.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Sort Bar + Mobile Filter Toggle ── */}
      <div
        className="bg-white border-b border-gray-200 sticky z-[60]"
        style={{ top: 'var(--bz-header-offset)' }}
      >
        <div className="w-full px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Mobile filter button */}
            <button
              onClick={() => setShowMobileFilters(true)}
              className="md:hidden flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              <SlidersHorizontal size={14} />
              Filters
              {activeFilterCount > 0 && (
                <span className="bg-amber-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 ml-1">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Sort dropdown */}
            <div className="relative">
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters((prev) => ({ ...prev, sortBy: e.target.value as FilterOptions['sortBy'] }))}
                className="appearance-none bg-white border border-gray-300 text-sm text-gray-700 rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-low-high">Price: Low to High</option>
                <option value="price-high-low">Price: High to Low</option>
                <option value="rating">Avg. Customer Review</option>
                <option value="newest">Newest Arrivals</option>
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Grid toggle */}
          <div className="hidden sm:flex items-center gap-1 border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setGridView('grid')}
              className={`p-1.5 transition ${gridView === 'grid' ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <Grid3X3 size={16} />
            </button>
            <button
              onClick={() => setGridView('list')}
              className={`p-1.5 transition ${gridView === 'list' ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <LayoutList size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Content: Sidebar + Products ── */}
      <div className="w-full px-4 sm:px-6 py-3">
        <div className="flex w-full min-w-0 gap-4">

          {/* ── Desktop filters (subcategory list intentionally omitted; chips above are the single category navigation) ── */}
          <aside className="hidden md:block w-56 shrink-0">
            <div className="sticky space-y-5" style={{ top: 'calc(var(--bz-header-offset) + 3.5rem)' }}>
              <div>
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide mb-3">Price</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Min: {formatPrice(filters.priceRange[0])}</label>
                    <input type="range" min="0" max={dynamicPriceMax} step="500" value={filters.priceRange[0]} onChange={(e) => handlePriceChange('min', Number(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-amber-500" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Max: {formatPrice(filters.priceRange[1])}</label>
                    <input type="range" min="0" max={dynamicPriceMax} step="500" value={filters.priceRange[1]} onChange={(e) => handlePriceChange('max', Number(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-amber-500" />
                  </div>
                </div>
              </div>
              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide mb-2">Customer Review</h3>
                <div className="space-y-1.5">
                  {[4, 3, 2, 1].map((r) => (
                    <button key={r} onClick={() => setFilters((prev) => ({ ...prev, rating: prev.rating === r ? null : r }))} className={`flex items-center gap-1.5 text-sm transition w-full ${filters.rating === r ? 'text-amber-600 font-medium' : 'text-gray-600 hover:text-gray-900'}`}>
                      <span className="flex">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={12} className={i < r ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />)}</span>
                      <span>& Up</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-gray-200 pt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={filters.inStock} onChange={() => setFilters((prev) => ({ ...prev, inStock: !prev.inStock }))} className="accent-amber-500 w-3.5 h-3.5" />
                  <span className="text-sm text-gray-700">In Stock Only</span>
                </label>
              </div>
              {brands.length > 0 && (
                <div className="border-t border-gray-200 pt-4">
                  <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide mb-2">Brand</h3>
                  <ul className="space-y-1 max-h-40 overflow-y-auto">{brands.slice(0, 15).map((brand) => <li key={brand} className="text-sm text-gray-600">{brand}</li>)}</ul>
                </div>
              )}
              {activeFilterCount > 0 && <button onClick={resetFilters} className="text-sm text-amber-600 hover:text-amber-700 font-medium transition">Clear all filters</button>}
            </div>
          </aside>

          {/* ── Products Grid ── */}
          <div className="flex-1 min-w-0">
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                <h2 className="text-lg font-semibold text-gray-900 mb-2">No products found</h2>
                <p className="text-sm text-gray-500 mb-4">
                  Try adjusting your filters or browse a different category.
                </p>
                {activeFilterCount > 0 && (
                  <button
                    onClick={resetFilters}
                    className="bg-amber-500 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-amber-600 transition"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {!filters.selectedSubcategory && subcategories.length > 0 ? (
                  <div className="space-y-8">
                    {subcategoryProductSections.map((section) => (
                      <section key={section.subcategory.id} className="space-y-3">
                        <div className="flex items-end justify-between border-b border-gray-200 pb-2">
                          <h2 className="text-base md:text-lg font-bold text-gray-900">
                            {section.subcategory.name}
                          </h2>
                          <span className="text-xs text-gray-500">
                            {section.products.length} product{section.products.length !== 1 ? 's' : ''}
                          </span>
                        </div>

                        <div
                          className={
                            gridView === 'grid'
                              ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4'
                              : 'space-y-3'
                          }
                        >
                          {section.products.map((product) => (
                            <ProductCard
                              key={`${section.subcategory.id}-${product.id}`}
                              product={product}
                              publicUnitPrice={publicPriceMap[product.id]}
                              markupMrp={publicMrpMap[product.id]}
                              priceLoading={publicPriceLoading}
                            />
                          ))}
                        </div>
                      </section>
                    ))}

                    {uncategorizedProducts.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-end justify-between border-b border-gray-200 pb-2">
                          <h2 className="text-base md:text-lg font-bold text-gray-900">Other in {category.name}</h2>
                          <span className="text-xs text-gray-500">
                            {uncategorizedProducts.length} product{uncategorizedProducts.length !== 1 ? 's' : ''}
                          </span>
                        </div>

                        <div
                          className={
                            gridView === 'grid'
                              ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4'
                              : 'space-y-3'
                          }
                        >
                          {uncategorizedProducts.map((product) => (
                            <ProductCard
                              key={`other-${product.id}`}
                              product={product}
                              publicUnitPrice={publicPriceMap[product.id]}
                              markupMrp={publicMrpMap[product.id]}
                              priceLoading={publicPriceLoading}
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                ) : (
                  <div
                    className={
                      gridView === 'grid'
                        ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4'
                        : 'space-y-3'
                    }
                  >
                    {filteredProducts.map((product) => (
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
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Mobile Filter Drawer ── */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowMobileFilters(false)}
          />
          {/* Drawer */}
          <div className="absolute left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-white shadow-xl overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">Filters</h2>
              <button onClick={() => setShowMobileFilters(false)}>
                <X size={20} className="text-gray-500" />
              </button>
            </div>

            <div className="p-4 space-y-6">
              {/* Price */}
              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide mb-3">Price</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">
                      Min: {formatPrice(filters.priceRange[0])}
                    </label>
                    <input
                      type="range" min="0" max={dynamicPriceMax} step="500"
                      value={filters.priceRange[0]}
                      onChange={(e) => handlePriceChange('min', Number(e.target.value))}
                      className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">
                      Max: {formatPrice(filters.priceRange[1])}
                    </label>
                    <input
                      type="range" min="0" max={dynamicPriceMax} step="500"
                      value={filters.priceRange[1]}
                      onChange={(e) => handlePriceChange('max', Number(e.target.value))}
                      className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Rating */}
              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide mb-2">Customer Review</h3>
                <div className="space-y-2">
                  {[4, 3, 2, 1].map((r) => (
                    <button
                      key={r}
                      onClick={() => setFilters((prev) => ({ ...prev, rating: prev.rating === r ? null : r }))}
                      className={`flex items-center gap-1.5 text-sm w-full ${
                        filters.rating === r ? 'text-amber-600 font-medium' : 'text-gray-600'
                      }`}
                    >
                      <div className="flex">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={12} className={i < r ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />
                        ))}
                      </div>
                      <span>& Up</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* In Stock */}
              <div className="border-t border-gray-200 pt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.inStock}
                    onChange={() => setFilters((prev) => ({ ...prev, inStock: !prev.inStock }))}
                    className="accent-amber-500 w-3.5 h-3.5"
                  />
                  <span className="text-sm text-gray-700">In Stock Only</span>
                </label>
              </div>

              {/* Apply / Reset */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  onClick={resetFilters}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                >
                  Reset
                </button>
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="flex-1 py-2.5 text-sm font-medium text-white bg-amber-500 rounded-lg hover:bg-amber-600 transition"
                >
                  Show Results
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default CategoryProducts;