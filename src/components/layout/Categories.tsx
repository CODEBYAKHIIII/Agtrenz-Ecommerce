import React, { useEffect, useState } from 'react';
import { ArrowRight, Baby, Dumbbell, Gem, Gift, Home, Layers3, Shirt, ShoppingBag, Smartphone, Sparkles, Watch } from 'lucide-react';
import { LoadingLink } from '../common/LoadingLink';
import { backend } from '../../lib/backendUnavailable';
import type { CategoryNode } from '../../lib/productService';

const getCategoryIcon = (name: string) => {
  const value = name.toLowerCase();
  if (/fashion|cloth|dress|apparel|wear|lingerie|shirt/.test(value)) return Shirt;
  if (/beauty|skin|makeup|cosmetic|care/.test(value)) return Sparkles;
  if (/jewel|luxury|accessor/.test(value)) return Gem;
  if (/watch|clock/.test(value)) return Watch;
  if (/electronic|mobile|phone|computer|tech/.test(value)) return Smartphone;
  if (/home|living|kitchen|furniture/.test(value)) return Home;
  if (/baby|kid|child|toy/.test(value)) return Baby;
  if (/sport|fitness|gym/.test(value)) return Dumbbell;
  if (/gift/.test(value)) return Gift;
  if (/bag|shop|store/.test(value)) return ShoppingBag;
  return Layers3;
};

export const Categories: React.FC = () => {
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    // Fetch only top-level categories for this homepage shortcut rail.
    // Subcategory/product-type failures must not hide the main category icons.
    backend.from('categories')
      .select('id, name, slug, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error('[Homepage Categories] Failed to load categories:', error.message);
        } else {
          setCategories((data || []).map((row: any) => ({
            id: row.id,
            name: row.name,
            slug: row.slug,
            parent_id: null,
            level: 1,
            display_order: row.sort_order ?? 0,
            is_active: row.is_active,
          })));
        }
        setLoading(false);
      }).catch((error) => {
        if (!cancelled) {
          console.error('[Homepage Categories] Unexpected load error:', error);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);
  const tones = ['bg-emerald-50 text-emerald-700','bg-rose-50 text-rose-700','bg-sky-50 text-sky-700','bg-amber-50 text-amber-700','bg-violet-50 text-violet-700'];
  return (
    <section aria-labelledby="homepage-categories-title" className="bg-white py-6 md:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-2 flex justify-end">
          <LoadingLink to="/all-categories" navId="homepage-all-categories" showSpinner={false} className="flex items-center gap-1 text-sm font-semibold text-[#0F766E] hover:text-[#115E59] whitespace-nowrap">View all <ArrowRight className="h-4 w-4" /></LoadingLink>
        </div>
        <div className="category-horizontal-swipe flex flex-nowrap justify-start gap-x-4 md:gap-x-5 overflow-x-auto overflow-y-hidden pb-1">
          {loading ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 animate-pulse"><div className="h-[56px] w-[56px] rounded-full bg-gray-100" /><div className="h-3 w-16 rounded bg-gray-100" /></div>) : categories.map((category, index) => {
            const Icon = getCategoryIcon(category.name);
            return <LoadingLink key={category.id} to={'/category/' + category.id} navId={'home-category-' + category.id} showSpinner={false} className="group flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center" title={category.name}>
              <span className={'flex h-[56px] w-[56px] items-center justify-center rounded-full border border-transparent shadow-sm transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#99C8C0] group-hover:shadow-md ' + tones[index % tones.length]}><Icon className="h-6 w-6 stroke-[1.6]" /></span>
              <span className="w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] md:text-xs font-semibold leading-tight text-[#26332F] group-hover:text-[#0F766E]">{category.name}</span>
            </LoadingLink>;
          })}
        </div>
      </div>
    </section>
  );
};