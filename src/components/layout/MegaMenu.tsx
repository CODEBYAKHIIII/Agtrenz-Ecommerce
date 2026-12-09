import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, X, ChevronRight } from 'lucide-react';
import { fetchCategoryTree, type CategoryNode } from '../../lib/productService';
import { LoadingLink } from '../common/LoadingLink';

/* ------------------------------------------------------------------ */
/*  Amazon-style 3-level Mega Menu                                     */
/*  Desktop : hover-triggered dropdown                                */
/*  Mobile  : full-screen slide panel                                 */
/* ------------------------------------------------------------------ */

const FALLBACK_CATEGORY_TREE: CategoryNode[] = [
  { id: 'electronics', name: 'Electronics', slug: 'electronics', parent_id: null, level: 1, display_order: 1, is_active: true, children: [] },
  { id: 'fashion', name: 'Fashion', slug: 'fashion', parent_id: null, level: 1, display_order: 2, is_active: true, children: [] },
  { id: 'home-garden', name: 'Home & Garden', slug: 'home-garden', parent_id: null, level: 1, display_order: 3, is_active: true, children: [] },
  { id: 'beauty-personal-care', name: 'Beauty & Personal Care', slug: 'beauty-personal-care', parent_id: null, level: 1, display_order: 4, is_active: true, children: [] },
  { id: 'grocery-gourmet', name: 'Grocery & Gourmet', slug: 'grocery-gourmet', parent_id: null, level: 1, display_order: 5, is_active: true, children: [] },
  { id: 'sports-outdoors', name: 'Sports & Outdoors', slug: 'sports-outdoors', parent_id: null, level: 1, display_order: 6, is_active: true, children: [] },
  { id: 'jewellery-luxury', name: 'Jewellery & Luxury', slug: 'jewellery-luxury', parent_id: null, level: 1, display_order: 7, is_active: true, children: [] },
  { id: 'home-appliances', name: 'Home Appliances', slug: 'home-appliances', parent_id: null, level: 1, display_order: 8, is_active: true, children: [] },
  { id: 'books', name: 'Books', slug: 'books', parent_id: null, level: 1, display_order: 9, is_active: true, children: [] },
  { id: 'toys-baby', name: 'Toys & Baby', slug: 'toys-baby', parent_id: null, level: 1, display_order: 10, is_active: true, children: [] },
];

export const MegaMenu: React.FC = () => {
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [activeMain, setActiveMain] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileDrill, setMobileDrill] = useState<CategoryNode | null>(null);
  const [mobileDept, setMobileDept] = useState<CategoryNode | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setActiveMain(null);
    setMobileDrill(null);
    setMobileDept(null);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  /* ---- Fetch once ------------------------------------------------ */
  useEffect(() => {
    let cancelled = false;

    const loadTree = async (attempt = 0) => {
      const { data, error } = await fetchCategoryTree();
      if (cancelled) return;

      if (!error && data.length > 0) {
        setTree(data);
        return;
      }

      if (attempt < 1) {
        setTimeout(() => {
          void loadTree(attempt + 1);
        }, 400);
      } else {
        setTree(FALLBACK_CATEGORY_TREE);
      }
    };

    void loadTree();

    return () => {
      cancelled = true;
    };
  }, []);

  /* ---- Desktop hover handlers ------------------------------------ */
  const handleMainEnter = useCallback((id: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setActiveMain(id);
  }, []);

  const handleMainLeave = useCallback(() => {
    closeTimer.current = setTimeout(() => setActiveMain(null), 200);
  }, []);

  const handleDropdownEnter = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  const handleDropdownLeave = useCallback(() => {
    closeTimer.current = setTimeout(() => setActiveMain(null), 200);
  }, []);

  /* Close on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setActiveMain(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* Close mobile panel on route change (link click) */
  const closeMobile = () => {
    setMobileDrill(null);
    setMobileDept(null);
    setMobileOpen(false);
  };

  const activeCat = tree.find((c) => c.id === activeMain);

  /* ================================================================ */
  /*  RENDER                                                          */
  /* ================================================================ */
  return (
    <>
      {/* ======== DESKTOP NAV BAR ======== */}
      <nav
        ref={barRef}
        className="hidden md:block bg-[#0c3976] border-b border-white/20 relative z-40"
        onMouseLeave={handleMainLeave}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-10 space-x-1 overflow-x-auto scrollbar-hide"
               style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {/* "All" button — opens side panel like Amazon */}
            <button
              className="flex items-center px-3 py-1 text-sm font-semibold text-white hover:bg-white/15 rounded transition whitespace-nowrap shrink-0"
              onClick={() => {
                setMobileOpen(true);
                setMobileDrill(null);
                setMobileDept(null);
              }}
              onMouseEnter={() => {
                if (tree.length > 0) handleMainEnter(tree[0].id);
              }}
            >
              <Menu className="h-4 w-4 mr-1.5 text-white" />
              All
            </button>

            <div className="w-px h-5 bg-white/25 shrink-0" />

            {tree.map((main) => (
              <LoadingLink
                key={main.id}
                to={`/category/${main.slug}`}
                navId={`mega-main-${main.id}`}
                showSpinner={false}
                onMouseEnter={() => handleMainEnter(main.id)}
                className={`px-3 py-1 text-sm font-medium rounded transition whitespace-nowrap shrink-0 ${
                  activeMain === main.id
                    ? 'bg-white/20 text-white'
                    : 'text-white/95 hover:bg-white/15 hover:text-white'
                }`}
              >
                {main.name}
              </LoadingLink>
            ))}
          </div>
        </div>

        {/* ---- Desktop dropdown panel ---- */}
        {activeMain && activeCat && activeCat.children && activeCat.children.length > 0 && (
          <div
            className="absolute left-0 right-0 bg-white border-t border-gray-200 shadow-xl z-50"
            onMouseEnter={handleDropdownEnter}
            onMouseLeave={handleDropdownLeave}
          >
            <div className="max-w-7xl mx-auto px-6 py-6">
              {/* Category heading */}
              <LoadingLink
                to={`/category/${activeCat.slug}`}
                navId={`mega-cat-head-${activeCat.id}`}
                loadingText="Loading..."
                className="inline-block text-lg font-bold text-[#111315] hover:text-[#0F766E] transition mb-4"
              >
                {activeCat.name}
              </LoadingLink>

              {/* Departments grid — 3 to 5 columns based on count */}
              <div
                className={`grid gap-x-8 gap-y-6 ${
                  activeCat.children.length <= 3
                    ? 'grid-cols-3'
                    : activeCat.children.length <= 4
                    ? 'grid-cols-4'
                    : 'grid-cols-5'
                }`}
              >
                {activeCat.children.map((dept) => (
                  <div key={dept.id}>
                    <LoadingLink
                      to={`/category/${dept.slug}`}
                      navId={`mega-dept-${dept.id}`}
                      loadingText="Loading..."
                      className="block text-sm font-bold text-[#111315] hover:text-[#0F766E] transition mb-2 pb-1 border-b border-gray-100"
                    >
                      {dept.name}
                    </LoadingLink>
                    {dept.children && dept.children.length > 0 && (
                      <ul className="space-y-1">
                        {dept.children.map((sub) => (
                          <li key={sub.id}>
                            <LoadingLink
                              to={`/category/${sub.slug}`}
                              navId={`mega-sub-${sub.id}`}
                              loadingText="Loading..."
                              className="block text-sm text-gray-600 hover:text-[#0F766E] transition py-0.5"
                            >
                              {sub.name}
                            </LoadingLink>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* ======== MOBILE: Category bar + "All" trigger ======== */}
      <div className="md:hidden bg-[#0c3976] border-b border-white/20">
        <div className="flex items-center h-10 px-4 space-x-2 overflow-x-auto scrollbar-hide"
             style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <button
            onClick={() => setMobileOpen(true)}
            className="flex items-center px-3 py-1 text-sm font-semibold text-white bg-white/15 rounded whitespace-nowrap shrink-0"
          >
            <Menu className="h-4 w-4 mr-1.5 text-white" />
            All
          </button>

          <div className="w-px h-5 bg-white/25 flex-shrink-0" />

          {tree.map((main) => (
            <button
              key={main.id}
              onClick={() => {
                setMobileDrill(main);
                setMobileDept(null);
                setMobileOpen(true);
              }}
              className="px-3 py-1 text-sm font-medium text-white/95 rounded whitespace-nowrap shrink-0 hover:bg-white/15"
            >
              {main.name}
            </button>
          ))}
        </div>
      </div>

      {/* ======== Side panel (mobile + desktop "All" click) ======== */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[100] flex">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50"
            onClick={closeMobile}
          />

          {/* Panel */}
          <div className="relative w-[85vw] max-w-sm bg-white h-full overflow-y-auto animate-slideInLeft">
            {/* Panel header */}
            <div className="sticky top-0 bg-[#0c3976] text-white px-4 py-3 flex items-center justify-between z-10">
              {mobileDrill ? (
                <button
                  onClick={() => {
                    if (mobileDept) {
                      setMobileDept(null);
                    } else {
                      setMobileDrill(null);
                    }
                  }}
                  className="flex items-center text-sm font-medium"
                >
                  <ChevronRight className="h-4 w-4 rotate-180 mr-1" />
                  Back
                </button>
              ) : (
                <span className="font-bold text-sm">Shop by Category</span>
              )}
              <button onClick={closeMobile}>
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Panel heading */}
            {mobileDrill && (
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                <LoadingLink
                  to={`/category/${mobileDept?.slug || mobileDrill.slug}`}
                  navId={`mega-mobile-head-${mobileDept?.id || mobileDrill.id}`}
                  loadingText="Loading..."
                  className="text-base font-bold text-[#111315] hover:text-[#0F766E]"
                >
                  {mobileDept ? mobileDept.name : mobileDrill.name}
                </LoadingLink>
              </div>
            )}

            {/* LIST */}
            <ul className="divide-y divide-gray-100">
              {/* Level: all main categories */}
              {!mobileDrill &&
                tree.map((main) => (
                  <li key={main.id}>
                    <button
                      onClick={() => {
                        setMobileDrill(main);
                        setMobileDept(null);
                      }}
                      className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-800 hover:bg-gray-50"
                    >
                      <span className="font-medium">{main.name}</span>
                      {main.children && main.children.length > 0 && (
                        <ChevronRight className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                  </li>
                ))}

              {/* Level: departments inside a main category */}
              {mobileDrill && !mobileDept && (
                <>
                  {/* "See all" link */}
                  <li>
                    <LoadingLink
                      to={`/category/${mobileDrill.slug}`}
                      navId={`mega-mobile-all-${mobileDrill.id}`}
                      loadingText="Loading..."
                      className="block px-4 py-3 text-sm font-semibold text-[#0F766E] hover:bg-emerald-50"
                    >
                      See all in {mobileDrill.name}
                    </LoadingLink>
                  </li>
                  {mobileDrill.children?.map((dept) => (
                    <li key={dept.id}>
                      {dept.children && dept.children.length > 0 ? (
                        <button
                          onClick={() => setMobileDept(dept)}
                          className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-800 hover:bg-gray-50"
                        >
                          <span>{dept.name}</span>
                          <ChevronRight className="h-4 w-4 text-gray-400" />
                        </button>
                      ) : (
                        <LoadingLink
                          to={`/category/${dept.slug}`}
                          navId={`mega-mobile-dept-${dept.id}`}
                          loadingText="Loading..."
                          className="block px-4 py-3 text-sm text-gray-800 hover:bg-gray-50"
                        >
                          {dept.name}
                        </LoadingLink>
                      )}
                    </li>
                  ))}
                </>
              )}

              {/* Level: subcategories inside a department */}
              {mobileDept && (
                <>
                  <li>
                    <LoadingLink
                      to={`/category/${mobileDept.slug}`}
                      navId={`mega-mobile-dept-all-${mobileDept.id}`}
                      loadingText="Loading..."
                      className="block px-4 py-3 text-sm font-semibold text-[#0F766E] hover:bg-emerald-50"
                    >
                      See all in {mobileDept.name}
                    </LoadingLink>
                  </li>
                  {mobileDept.children?.map((sub) => (
                    <li key={sub.id}>
                      <LoadingLink
                        to={`/category/${sub.slug}`}
                        navId={`mega-mobile-sub-${sub.id}`}
                        loadingText="Loading..."
                        className="block px-4 py-3 text-sm text-gray-800 hover:bg-gray-50"
                      >
                        {sub.name}
                      </LoadingLink>
                    </li>
                  ))}
                </>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Slide-in animation */}
      <style>{`
        @keyframes slideInLeft {
          from { transform: translateX(-100%); }
          to   { transform: translateX(0); }
        }
        .animate-slideInLeft {
          animation: slideInLeft 0.25s ease-out;
        }
      `}</style>
    </>
  );
};
