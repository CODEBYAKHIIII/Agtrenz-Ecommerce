import React, { useEffect, useState } from 'react';
import { ChevronRight, Layers3 } from 'lucide-react';
import { LoadingLink } from '../common/LoadingLink';
import { fetchCategoryTree, type CategoryNode } from '../../lib/productService';

/** Homepage category browser backed by the same active 3-level category tree as the storefront mega menu. */
export const Categories: React.FC = () => {
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchCategoryTree().then(({ data, error }) => {
      if (cancelled) return;
      if (!error) setCategories(data);
      setLoading(false);
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  if (!loading && categories.length === 0) return null;

  return (
    <section aria-labelledby="homepage-categories-title" className="bg-white py-8 md:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 border-b border-[#E2E6E4] pb-3 mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">Explore the store</p>
            <h2 id="homepage-categories-title" className="mt-1 text-xl md:text-2xl font-bold text-[#111315]">Shop by Category</h2>
          </div>
          <LoadingLink to="/all-categories" navId="homepage-all-categories" showSpinner={false} className="text-sm font-semibold text-[#0F766E] hover:text-[#115E59] whitespace-nowrap">
            View all categories
          </LoadingLink>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-36 rounded-xl bg-gray-100 animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {categories.map((category) => (
              <article key={category.id} className="rounded-xl border border-[#E2E6E4] bg-white p-4 hover:border-[#99C8C0] transition-colors">
                <LoadingLink to={`/category/${category.slug}`} navId={`home-category-${category.id}`} showSpinner={false} className="flex items-center justify-between gap-3 text-base font-bold text-[#111315] hover:text-[#0F766E]">
                  <span>{category.name}</span><ChevronRight className="h-4 w-4 shrink-0" />
                </LoadingLink>
                {!!category.children?.length && (
                  <div className="mt-3 space-y-3">
                    {category.children.map((sub) => (
                      <div key={sub.id}>
                        <LoadingLink to={`/category/${sub.slug}`} navId={`home-subcategory-${sub.id}`} showSpinner={false} className="flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-[#0F766E]">
                          <Layers3 className="h-3.5 w-3.5 text-gray-400 shrink-0" />{sub.name}
                        </LoadingLink>
                        {!!sub.children?.length && (
                          <div className="mt-1.5 ml-5 flex flex-wrap gap-x-3 gap-y-1">
                            {sub.children.map((type) => (
                              <LoadingLink key={type.id} to={`/category/${type.slug}`} navId={`home-product-type-${type.id}`} showSpinner={false} className="text-xs text-gray-500 hover:text-[#0F766E]">
                                {type.name}
                              </LoadingLink>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
