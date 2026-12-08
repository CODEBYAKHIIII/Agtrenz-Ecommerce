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
          <MoreHorizontal size={32} className="text-[#4B5563] group-hover:text-[#539d35] transition-colors" strokeWidth={2} />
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

const imageMap: { [key: string]: string } = {
  'Electronics': '/images/ELECTRONICS.png',
  'Fashion': '/images/FASHION.png',
  'Beauty & Health': '/images/BEAUTY_AND_PERSONAL_CARE.png',
  'Beauty & Personal Care': '/images/BEAUTY_AND_PERSONAL_CARE.png',
  'Home & Garden': '/images/HOME_AND_GARDEN.png',
  'Grocery': '/images/GROCERY.png',
  'Grocery & Gourmet Food': '/images/GROCERY_AND_GOURMET_FOOD.png',
  'Grocery & Gourmet': '/images/GROCERY_AND_GOURMET_FOOD.png',
  'Health, Household & Baby Care': '/images/HEALTH_HOUSEHOLD_AND_BABY_CARE.png',
  'Health, Household & Baby': '/images/HEALTH_HOUSEHOLD_AND_BABY_CARE.png',
  'Sports & Outdoors': '/images/SPORTS_AND_OUTDOORS.png',
  'Sports, Fitness & Outdoors': '/images/SPORTS_AND_OUTDOORS.png',
  'Books': '/images/BOOKS.png',
  'Books & Media': '/images/BOOKS.png',
  'Toys, Games & Baby Products': '/images/TOYS_GAMES_AND_BABY_PRODUCTS.png',
  'Toys & Baby': '/images/TOYS_GAMES_AND_BABY_PRODUCTS.png',
  'Automotive & Industrial': '/images/AUTOMOTIVE_AND_INDUSTRIAL.png',
  'Automotive': '/images/AUTOMOTIVE_AND_INDUSTRIAL.png',
  'Jewellery & Luxury': '/images/JEWELLERY_AND_LUXURY.png',
  'Medical Equipment & Supplies': '/images/MEDICAL_EQUIPMENT_AND_SUPPLIES.png',
  'Safety & PPE': '/images/SAFETY_AND_PPE.png',
  'Software & Digital Products': '/images/SOFTWARE_AND_DIGITAL_PRODUCTS.png',
  'Industrial & Lab Supplies': '/images/INDUSTRIAL_AND_LAB_SUPPLIES.png',
  'Office Supplies & Stationery': '/images/OFFICE_SUPPLIES_AND_STATIONERY.png',
  'Gifts & Celebrations': '/images/GIFTS_AND_CELEBRATIONS.png',
  'Combo Offers': '/images/COMBO_OFFERS.png',
  'Home Appliances': '/images/HOME_APPLIANCES.png',
  'Musical Instruments': '/images/MUSICAL_INSTRUMENTS.png',
  'Garden & Outdoor Living': '/images/GARDEN_AND_OUTDOOR_LIVING.png',
  'Travel & Luggage': '/images/TRAVEL_AND_LUGGAGE.png',
};

const FALLBACK_CATEGORIES: CategoryItem[] = [
  { id: 'electronics', name: 'Electronics', image_url: '/images/ELECTRONICS.png' },
  { id: 'fashion', name: 'Fashion', image_url: '/images/FASHION.png' },
  { id: 'beauty-personal-care', name: 'Beauty & Personal Care', image_url: '/images/BEAUTY_AND_PERSONAL_CARE.png' },
  { id: 'home-garden', name: 'Home & Garden', image_url: '/images/HOME_AND_GARDEN.png' },
  { id: 'grocery-gourmet', name: 'Grocery & Gourmet', image_url: '/images/GROCERY_AND_GOURMET_FOOD.png' },
  { id: 'health-household-baby', name: 'Health, Household & Baby', image_url: '/images/HEALTH_HOUSEHOLD_AND_BABY_CARE.png' },
  { id: 'sports-outdoors', name: 'Sports & Outdoors', image_url: '/images/SPORTS_AND_OUTDOORS.png' },
  { id: 'books', name: 'Books', image_url: '/images/BOOKS.png' },
  { id: 'toys-baby', name: 'Toys & Baby', image_url: '/images/TOYS_GAMES_AND_BABY_PRODUCTS.png' },
  { id: 'automotive-industrial', name: 'Automotive & Industrial', image_url: '/images/AUTOMOTIVE_AND_INDUSTRIAL.png' },
  { id: 'jewellery-luxury', name: 'Jewellery & Luxury', image_url: '/images/JEWELLERY_AND_LUXURY.png' },
  { id: 'home-appliances', name: 'Home Appliances', image_url: '/images/HOME_APPLIANCES.png' },
  { id: 'musical-instruments', name: 'Musical Instruments', image_url: '/images/MUSICAL_INSTRUMENTS.png' },
  { id: 'office-supplies', name: 'Office Supplies & Stationery', image_url: '/images/OFFICE_SUPPLIES_AND_STATIONERY.png' },
  { id: 'gifts-celebrations', name: 'Gifts & Celebrations', image_url: '/images/GIFTS_AND_CELEBRATIONS.png' },
  { id: 'travel-luggage', name: 'Travel & Luggage', image_url: '/images/TRAVEL_AND_LUGGAGE.png' },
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
            image_url: imageMap[c.name] || c.image_url,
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
    <div className="bg-[#539d35] py-6">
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
