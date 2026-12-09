import React, { useMemo, useState } from 'react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { ChevronRight, PackageOpen, Sparkles } from 'lucide-react';
import { handleImageFallback } from '../../utils/imageFallback';
import { SupportedCurrency, formatPrice } from '../../utils/currency';

interface BazaarCategoriesViewProps {
  products: BazaarProduct[];
  selectedCurrency?: SupportedCurrency;
  onSelectSubcategory: (categoryName: string, subcategoryTitle: string) => void;
  onSelectProduct?: (product: BazaarProduct) => void;
  onOpenSearch?: () => void;
}

interface DynamicSubcategoryItem {
  name: string;
  image: string;
  count: number;
  searchTerm: string;
}

interface DynamicCategory {
  id: string;
  rawCategory: string;
  name: string;
  icon: string;
  totalCount: number;
  subcategories: {
    title: string;
    items: DynamicSubcategoryItem[];
  }[];
  previewProducts: BazaarProduct[];
}

function formatCategoryLabel(rawCat: string): string {
  const clean = (rawCat || '').trim();
  const lower = clean.toLowerCase();
  if (lower === 'men' || lower === 'mens' || lower === 'men fashion') return 'Men Outfits';
  if (lower === 'women_western' || lower === 'women' || lower === 'womens') return 'Women Outfits';
  if (lower === 'footwear' || lower === 'shoes' || lower === 'shoes & sneakers') return 'Shoes & Sneakers';
  if (lower === 'accessories') return 'Accessories';
  if (!clean) return 'Imported Products';
  return clean
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getSubcategoryUnitLabel(subName: string, count: number): string {
  const lower = (subName || '').toLowerCase();
  if (/\b(shoe|shoes|sneaker|sneakers|footwear|boot|boots|sandal|sandals|loafer|loafers)\b/.test(lower)) {
    return count === 1 ? 'Shoe Style' : 'Shoe Styles';
  }
  if (/\b(bag|handbag|watch|jewel|accessor|earbud|headphone|cookware)\b/.test(lower)) {
    return count === 1 ? 'Item' : 'Items';
  }
  return count === 1 ? 'Outfit' : 'Outfits';
}

export const BazaarCategoriesView: React.FC<BazaarCategoriesViewProps> = ({
  products,
  selectedCurrency = 'INR',
  onSelectSubcategory,
  onSelectProduct,
}) => {
  const dynamicCategories = useMemo<DynamicCategory[]>(() => {
    if (!Array.isArray(products) || products.length === 0) return [];

    // Group imported products strictly by their real category & subcategory
    const catMap = new Map<
      string,
      {
        rawCategory: string;
        name: string;
        icon: string;
        products: BazaarProduct[];
        subMap: Map<string, { name: string; image: string; count: number }>;
      }
    >();

    const globalSubMap = new Map<string, { name: string; image: string; count: number }>();

    for (const p of products) {
      const rawCat = (p.category || 'imported').trim();
      const catId = rawCat.toLowerCase().replace(/\s+/g, '_');
      const catLabel = formatCategoryLabel(rawCat);
      const subName = (p.subcategory || 'Imported Products').trim();
      const prodImg = p.image || (Array.isArray(p.images) && p.images[0]) || '';

      if (!catMap.has(catId)) {
        catMap.set(catId, {
          rawCategory: rawCat,
          name: catLabel,
          icon: prodImg,
          products: [],
          subMap: new Map(),
        });
      }

      const catEntry = catMap.get(catId)!;
      if (!catEntry.icon && prodImg) catEntry.icon = prodImg;
      catEntry.products.push(p);

      const subKey = subName.toLowerCase();
      if (!catEntry.subMap.has(subKey)) {
        catEntry.subMap.set(subKey, {
          name: subName,
          image: prodImg,
          count: 1,
        });
      } else {
        const existingSub = catEntry.subMap.get(subKey)!;
        existingSub.count += 1;
        if (!existingSub.image && prodImg) existingSub.image = prodImg;
      }

      if (!globalSubMap.has(subKey)) {
        globalSubMap.set(subKey, {
          name: subName,
          image: prodImg,
          count: 1,
        });
      } else {
        const gSub = globalSubMap.get(subKey)!;
        gSub.count += 1;
        if (!gSub.image && prodImg) gSub.image = prodImg;
      }
    }

    const allSubItems: DynamicSubcategoryItem[] = Array.from(globalSubMap.values())
      .sort((a, b) => b.count - a.count)
      .map((s) => ({
        name: s.name,
        image: s.image,
        count: s.count,
        searchTerm: s.name,
      }));

    const firstProdImg =
      products[0]?.image || (Array.isArray(products[0]?.images) && products[0].images[0]) || '';

    const categories: DynamicCategory[] = [
      {
        id: 'all_imported',
        rawCategory: 'all',
        name: 'All Products',
        icon: firstProdImg,
        totalCount: products.length,
        subcategories: [
          {
            title: `All Imported Categories (${allSubItems.length})`,
            items: allSubItems,
          },
        ],
        previewProducts: products.slice(0, 6),
      },
    ];

    for (const [catId, entry] of catMap.entries()) {
      const subItems: DynamicSubcategoryItem[] = Array.from(entry.subMap.values())
        .sort((a, b) => b.count - a.count)
        .map((s) => ({
          name: s.name,
          image: s.image,
          count: s.count,
          searchTerm: s.name,
        }));

      const groupLabel =
        catId === 'footwear' || catId === 'shoes' || catId === 'shoes_&_sneakers'
          ? `Shoes & Footwear (${entry.products.length})`
          : catId === 'accessories'
            ? `Accessories (${entry.products.length})`
            : `${entry.name} (${entry.products.length})`;

      categories.push({
        id: catId,
        rawCategory: entry.rawCategory,
        name: entry.name,
        icon: entry.icon,
        totalCount: entry.products.length,
        subcategories: [
          {
            title: groupLabel,
            items: subItems,
          },
        ],
        previewProducts: entry.products.slice(0, 6),
      });
    }

    return categories;
  }, [products]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all_imported');

  const currentCategory =
    dynamicCategories.find((c) => c.id === selectedCategoryId) || dynamicCategories[0];

  if (!currentCategory) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 my-4">
        <PackageOpen className="w-10 h-10 text-slate-400 mx-auto" />
        <h3 className="text-sm font-black text-slate-900">No Imported Products Yet</h3>
        <p className="text-xs text-slate-500">
          Import outfits and shoes from CJ Dropshipping to see their live categories here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-120px)] bg-white overflow-hidden pb-16">
      {/* Left Vertical Categories Sidebar — strictly real imported categories */}
      <aside className="w-24 sm:w-28 bg-slate-50 border-r border-slate-200 overflow-y-auto shrink-0 select-none">
        <div className="divide-y divide-slate-200/60">
          {dynamicCategories.map((cat) => {
            const isActive = cat.id === currentCategory.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`w-full py-3 px-1.5 flex flex-col items-center text-center transition-all relative cursor-pointer ${
                  isActive
                    ? 'bg-white text-pink-700 font-extrabold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60 font-medium'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-0 bottom-0 w-1 bg-pink-700 rounded-r"></span>
                )}

                <div
                  className={`w-12 h-12 rounded-full p-0.5 overflow-hidden mb-1 border ${
                    isActive ? 'border-pink-600 shadow-xs' : 'border-slate-200'
                  }`}
                >
                  <img
                    src={cat.icon}
                    alt={cat.name}
                    onError={(e) => handleImageFallback(e, cat.id, cat.icon)}
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>

                <span className="text-[11px] leading-tight line-clamp-2">{cat.name}</span>
                <span className="text-[9px] text-slate-400 font-semibold mt-0.5">
                  {cat.totalCount} items
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Column: Live Imported Subcategories & Outfit Preview */}
      <main className="flex-1 min-w-0 bg-white overflow-y-auto p-3 sm:p-4 space-y-6">
        <div className="border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 block truncate">
              {currentCategory.name}
            </span>
            <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
              <Sparkles className="w-3 h-3" />
              Verified Imported Catalog ({currentCategory.totalCount})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectSubcategory(currentCategory.rawCategory, 'All')}
            className="text-xs text-pink-700 font-bold flex items-center gap-0.5 cursor-pointer shrink-0 hover:underline"
          >
            View All <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Subcategory Badges built from real imported outfits */}
        {currentCategory.subcategories.map((subGroup, idx) => (
          <div key={idx} className="space-y-3">
            <h4 className="text-sm font-black text-slate-900 tracking-tight">{subGroup.title}</h4>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 text-center">
              {subGroup.items.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onSelectSubcategory(currentCategory.rawCategory, item.searchTerm)}
                  className="group flex flex-col items-center text-center cursor-pointer min-w-0"
                >
                  <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-100 overflow-hidden border border-slate-200 group-hover:border-pink-600 group-hover:shadow-md transition-all mb-1.5 p-0.5">
                    <img
                      src={item.image}
                      alt={item.name}
                      onError={(e) => handleImageFallback(e, currentCategory.id, item.image)}
                      className="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800 group-hover:text-pink-700 leading-tight line-clamp-2">
                    {item.name}
                  </span>
                  <span className="text-[9px] font-semibold text-slate-400 mt-0.5">
                    {item.count} {getSubcategoryUnitLabel(item.name, item.count)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* Quick Tap Imported Outfits in Selected Category */}
        {currentCategory.previewProducts.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Imported {currentCategory.name}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {currentCategory.previewProducts.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() =>
                    onSelectProduct
                      ? onSelectProduct(prod)
                      : onSelectSubcategory(currentCategory.rawCategory, prod.subcategory || 'All')
                  }
                  className="min-w-0 text-left rounded-xl border border-slate-200/80 hover:border-pink-400 bg-slate-50/50 hover:bg-white p-2 transition-all cursor-pointer flex flex-col gap-1.5"
                >
                  <div className="aspect-square w-full rounded-lg overflow-hidden bg-slate-100">
                    <img
                      src={prod.image}
                      alt={prod.title}
                      onError={(e) => handleImageFallback(e, prod.category, prod.image)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] font-bold text-slate-800 line-clamp-2 leading-tight">
                    {prod.title}
                  </p>
                  <span className="text-[11px] font-black text-pink-700">
                    {formatPrice(prod.price, selectedCurrency)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
