import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal, Package } from 'lucide-react';
import { fetchCategories } from '../../lib/productService';

interface CategoryItem {
  id: string;
  name: string;
  image_url?: string;
}

/**
 * CategoryItem Component
 * Displays a single category as a circular shortcut with image and name
 * Perfect alignment with fixed dimensions for professional appearance
 */
const CategoryItem: React.FC<{ category: CategoryItem; isMore?: boolean }> = ({
  category,
  isMore = false,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <Link
      to={isMore ? '/all-categories' : `/category/${category.id}`}
      className="group flex flex-col items-center w-full text-center no-underline focus:outline-none"
    >
      {/* Circle - responsive crisp white frame */}
      <div className="w-[68px] h-[68px] sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-white border border-white/80 shadow-sm overflow-hidden flex items-center justify-center transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#ECFCCB] group-hover:shadow-md">
        {isMore ? (
          <MoreHorizontal size={32} className="text-[#4B5563] group-hover:text-[#0c3976] transition-colors" strokeWidth={2} />
        ) : category.image_url && !imgError ? (
          <img
            src={category.image_url}
            alt={category.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-full"
            onError={() => setImgError(true)}
          />
        ) : (
          <Package size={28} className="text-gray-300" strokeWidth={1.5} />
        )}
      </div>

      {/* Label */}
      <p className="mt-2.5 text-[11px] sm:text-xs font-semibold text-white group-hover:text-[#ECFCCB] transition-colors leading-snug line-clamp-2 min-h-[34px] px-1">
        {category.name}
      </p>
    </Link>
  );
};

const FALLBACK_CATEGORIES: CategoryItem[] = [
  { id: 'electronics', name: 'Electronics' },
  { id: 'fashion', name: 'Fashion' },
  { id: 'beauty-personal-care', name: 'Beauty & Personal Care' },
  { id: 'home-garden', name: 'Home & Garden' },
  { id: 'grocery-gourmet', name: 'Grocery & Gourmet' },
  { id: 'health-household-baby', name: 'Health, Household & Baby' },
  { id: 'sports-outdoors', name: 'Sports & Outdoors' },
  { id: 'books', name: 'Books' },
  { id: 'toys-baby', name: 'Toys & Baby' },
  { id: 'automotive-industrial', name: 'Automotive & Industrial' },
  { id: 'jewellery-luxury', name: 'Jewellery & Luxury' },
  { id: 'home-appliances', name: 'Home Appliances' },
  { id: 'musical-instruments', name: 'Musical Instruments' },
  { id: 'office-supplies', name: 'Office Supplies & Stationery' },
  { id: 'gifts-celebrations', name: 'Gifts & Celebrations' },
  { id: 'travel-luggage', name: 'Travel & Luggage' },
];

export const Categories: React.FC = () => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  useEffect(() => {
    fetchCategories().then(({ data }) => {
      if (data && data.length > 0) {
        setCategories(
          data.map((c: any) => ({
            id: c.id,
            name: c.name,
            image_url: c.image_url,
          }))
        );
      } else {
        setCategories(FALLBACK_CATEGORIES);
      }
    });
  }, []);

  // Show first 16 categories across 2 rows of 8
  const visible = categories.slice(0, 16);

  return (
    <div className="bg-[#0c3976] py-6">
      <style>{`
        .category-grid {
          display: grid;
          grid-template-columns: repeat(8, minmax(0, 1fr));
          gap: 14px 10px;
          justify-items: center;
        }

        @media (max-width: 1024px) {
          .category-grid {
            grid-template-columns: repeat(6, minmax(0, 1fr));
          }
        }

        @media (max-width: 768px) {
          .category-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 12px 8px;
          }
        }

        @media (max-width: 480px) {
          .category-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 12px 8px;
          }
        }
      `}</style>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="category-grid">
          {visible.map((category) => (
            <CategoryItem key={category.id} category={category} />
          ))}
        </div>
      </div>
    </div>
  );
};
