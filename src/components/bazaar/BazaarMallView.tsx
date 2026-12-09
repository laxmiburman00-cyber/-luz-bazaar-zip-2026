import React from 'react';
import { 
  Globe, 
  Sparkles, 
  Clock, 
  ChevronRight, 
  Star, 
  Zap, 
  Flame,
  Award
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { BazaarProductCard } from './BazaarProductCard';
import { SupportedCurrency } from '../../utils/firestoreShopping';
import { formatPrice } from '../../utils/currency';
import { getProductDisplayLabels } from '../../utils/productCategory';

interface BazaarMallViewProps {
  products: BazaarProduct[];
  wishlist: string[];
  selectedCurrency?: SupportedCurrency;
  onToggleWishlist: (product: BazaarProduct) => void;
  onSelectProduct: (product: BazaarProduct, selectedColor?: string) => void;
  onSelectBrand: (brandName: string) => void;
  onQuickAddToCart?: (product: BazaarProduct, selectedColor?: string) => void;
  onQuickBuyNow?: (product: BazaarProduct, selectedColor?: string) => void;
}

const BRAND_BORDER_PALETTE = [
  "border-purple-600 text-purple-900",
  "border-indigo-600 text-indigo-900",
  "border-emerald-600 text-emerald-800 font-bold",
  "border-cyan-600 text-cyan-700 font-bold",
  "border-blue-700 text-blue-800 font-black",
  "border-amber-600 text-amber-900"
];

export const BazaarMallView: React.FC<BazaarMallViewProps> = ({
  products,
  wishlist,
  selectedCurrency = 'INR',
  onToggleWishlist,
  onSelectProduct,
  onSelectBrand,
  onQuickAddToCart,
  onQuickBuyNow
}) => {
  const mallProducts = products.filter(p => p.isMall);
  const displayMallProducts = mallProducts.length > 0 ? mallProducts : products;
  const budgetBuys = displayMallProducts.filter(p => p.price <= 1499).slice(0, 16);

  const dynamicTopBrands = Array.from(
    new Set<string>(
      products
        .map(p => (p.brand || '').trim())
        .filter((b): b is string => Boolean(b))
    )
  ).slice(0, 6).map((name, idx) => ({
    name,
    logoText: name.toUpperCase(),
    border: BRAND_BORDER_PALETTE[idx % BRAND_BORDER_PALETTE.length]
  }));

  const featuredProd = displayMallProducts[0];

  return (
    <div className="w-full overflow-x-clip space-y-6 pb-24 animate-fadeIn">
      
      {/* Mall Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-emerald-900 text-white rounded-2xl p-5 shadow-lg relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[#56BDF8] via-[#7ED3FC] to-[#A5E3FF] text-[10px] font-black uppercase tracking-wider mb-2.5 border border-[#FFE64D]/90 shadow-[0_4px_14px_-3px_rgba(98,187,244,0.55)]">
            <span className="w-4.5 h-4.5 rounded-full bg-[#FFE64D] flex items-center justify-center shrink-0 shadow-xs">
              <Globe className="w-3 h-3 text-sky-900 stroke-[2.4]" />
            </span>
            <span className="px-1.5 py-0.5 rounded-full bg-[#FFE64D] text-sky-950 font-black leading-none tracking-normal">
              100%
            </span>
            <span className="text-sky-950 font-black tracking-wider">
              Global Fashion
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            LUZ MALL — Direct Imported Fashion &amp; Footwear
          </h2>
          <p className="text-xs text-indigo-100 max-w-md mt-1">
            Enjoy verified imported outfits &amp; sneakers, hassle-free 7-day returns, and direct factory pricing with free express shipping.
          </p>
        </div>
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 w-40 h-40 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none"></div>
      </div>

      {/* Budget Buys Section */}
      {budgetBuys.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Value Buys
              </h3>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                Under {formatPrice(1499, selectedCurrency)}
              </span>
            </div>

            <button className="text-xs text-pink-700 font-bold flex items-center gap-0.5 hover:underline cursor-pointer">
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Horizontal Carousel */}
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x">
            {budgetBuys.map((prod, idx) => (
              <div key={`budget-${prod.id}-${idx}`} className="w-40 sm:w-48 shrink-0 snap-start">
                <BazaarProductCard
                  product={prod}
                  isWishlisted={wishlist.includes(prod.id)}
                  selectedCurrency={selectedCurrency}
                  onToggleWishlist={onToggleWishlist}
                  onSelectProduct={onSelectProduct}
                  onQuickAddToCart={onQuickAddToCart}
                  onQuickBuyNow={onQuickBuyNow}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Imported Outfit Collections */}
      {dynamicTopBrands.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
            Imported Labels
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {dynamicTopBrands.map((brand, idx) => (
              <button
                key={idx}
                onClick={() => onSelectBrand(brand.name)}
                className={`p-3 rounded-xl border-2 bg-white flex items-center justify-center text-center shadow-2xs hover:shadow-md transition-all cursor-pointer group ${brand.border}`}
              >
                <span className="text-xs font-black tracking-tight group-hover:scale-105 transition-transform truncate">
                  {brand.logoText}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Imported Outfit Banner */}
      {featuredProd && (
        <div className="rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-amber-50 relative">
          <div className="grid grid-cols-1 sm:grid-cols-2 items-center p-5 gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                {featuredProd.subcategory || `Featured ${getProductDisplayLabels(featuredProd).noun}`}
              </span>
              <h4 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-2 line-clamp-2">
                {featuredProd.title}
              </h4>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                {featuredProd.fabric ? `Crafted in ${featuredProd.fabric}. ` : ''}Verified imported stock with tracked worldwide delivery.
              </p>
              <button 
                onClick={() => onSelectProduct(featuredProd)}
                className="mt-3 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                View {getProductDisplayLabels(featuredProd).noun} Details
              </button>
            </div>
            <div className="flex justify-center">
              <img 
                src={featuredProd.image} 
                alt={featuredProd.title} 
                className="rounded-xl max-h-48 object-cover shadow-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* All Mall Verified Products Feed */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-1.5">
            <Award className="w-5 h-5 text-indigo-600" />
            <span>Mall Certified Products</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {mallProducts.length} items
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {mallProducts.map((prod, idx) => (
            <BazaarProductCard
              key={`mall-${prod.id}-${idx}`}
              product={prod}
              isWishlisted={wishlist.includes(prod.id)}
              selectedCurrency={selectedCurrency}
              onToggleWishlist={onToggleWishlist}
              onSelectProduct={onSelectProduct}
              onQuickAddToCart={onQuickAddToCart}
              onQuickBuyNow={onQuickBuyNow}
            />
          ))}
        </div>
      </section>

    </div>
  );
};
