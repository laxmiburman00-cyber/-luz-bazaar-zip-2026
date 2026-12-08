import React, { useState, useMemo } from 'react';
import { 
  ArrowUpDown, 
  ChevronDown, 
  Filter, 
  Sparkles, 
  Flame, 
  Clock, 
  ChevronRight,
  ShieldCheck,
  Tag,
  Search,
  X,
  TrendingUp
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { BazaarProductCard } from './BazaarProductCard';
import { BazaarOutfitAdCarousel } from './BazaarOutfitAdCarousel';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { searchBazaarProducts } from '../../utils/bazaarSearch';
import { handleImageFallback } from '../../utils/imageFallback';
import { TermsConditionsModal } from './TermsConditionsModal';

interface BazaarHomeViewProps {
  products: BazaarProduct[];
  wishlist: string[];
  selectedCurrency?: SupportedCurrency;
  onToggleWishlist: (product: BazaarProduct) => void;
  onSelectProduct: (product: BazaarProduct, selectedColor?: string) => void;
  onSelectCategoryBubble: (categoryName: string) => void;
  searchQuery: string;
  onQuickAddToCart?: (product: BazaarProduct, selectedColor?: string) => void;
  onQuickBuyNow?: (product: BazaarProduct, selectedColor?: string) => void;
}

export const BazaarHomeView: React.FC<BazaarHomeViewProps> = ({
  products,
  wishlist,
  selectedCurrency = 'INR',
  onToggleWishlist,
  onSelectProduct,
  onSelectCategoryBubble,
  searchQuery,
  onQuickAddToCart,
  onQuickBuyNow
}) => {
  const [activeBubble, setActiveBubble] = useState<string>('all');
  const [selectedSort, setSelectedSort] = useState<'relevance' | 'low_high' | 'high_low' | 'rating'>('relevance');
  const [genderFilter, setGenderFilter] = useState<'all' | 'women' | 'men'>('all');
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [mallOnlyFilter, setMallOnlyFilter] = useState(false);
  const [isTermsOpen, setIsTermsOpen] = useState(false);

  // Dynamically derive category bubbles strictly from real imported outfits
  const dynamicCategoryBubbles = useMemo(() => {
    const firstImg =
      products[0]?.image || (Array.isArray(products[0]?.images) && products[0].images[0]) || '';

    const subMap = new Map<string, { name: string; image: string; count: number }>();
    for (const p of products) {
      const subName = (p.subcategory || '').trim();
      if (!subName) continue;
      const key = subName.toLowerCase();
      const img = p.image || (Array.isArray(p.images) && p.images[0]) || '';
      if (!subMap.has(key)) {
        subMap.set(key, { name: subName, image: img, count: 1 });
      } else {
        const entry = subMap.get(key)!;
        entry.count += 1;
        if (!entry.image && img) entry.image = img;
      }
    }

    const subBubbles = Array.from(subMap.values())
      .sort((a, b) => b.count - a.count)
      .map((s) => ({
        name: s.name,
        image: s.image || firstImg,
        catId: `sub:${s.name.toLowerCase()}`,
        subName: s.name,
      }));

    return [
      { name: 'All Products', image: firstImg, catId: 'all', subName: 'All' },
      ...subBubbles,
    ];
  }, [products]);

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    let list = [...products];

    // 1. Search filter with intelligent synonym & token expansion
    if (searchQuery.trim()) {
      list = searchBazaarProducts(list, searchQuery);
    }

    // 2. Category bubble filter (strictly matches real imported subcategory)
    if (activeBubble !== 'all' && !searchQuery.trim()) {
      if (activeBubble.startsWith('sub:')) {
        const targetSub = activeBubble.slice(4);
        list = list.filter(
          (p) => (p.subcategory || '').trim().toLowerCase() === targetSub
        );
      } else {
        list = list.filter((p) => p.category === activeBubble);
      }
    }

    // 3. Gender filter
    if (genderFilter === 'women') {
      list = list.filter(p => 
        p.category === 'women_western' || 
        p.category === 'ethnic_wear' || 
        p.subcategory.toLowerCase().includes('women') ||
        p.title.toLowerCase().includes('women') ||
        p.title.toLowerCase().includes('dress') ||
        p.title.toLowerCase().includes('skirt') ||
        p.title.toLowerCase().includes('crop top')
      );
    } else if (genderFilter === 'men') {
      list = list.filter(p => 
        p.category === 'men' || 
        p.title.toLowerCase().includes("men's") ||
        p.title.toLowerCase().includes('men ') ||
        !p.title.toLowerCase().includes('women')
      );
    }

    // 4. Mall filter
    if (mallOnlyFilter) {
      list = list.filter(p => p.isMall);
    }

    // 5. Sort
    if (selectedSort === 'low_high') {
      list.sort((a, b) => a.price - b.price);
    } else if (selectedSort === 'high_low') {
      list.sort((a, b) => b.price - a.price);
    } else if (selectedSort === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    }

    return list;
  }, [products, searchQuery, activeBubble, genderFilter, mallOnlyFilter, selectedSort]);

  // Recommended products if zero search results found
  const fallbackRecommendations = useMemo(() => {
    return products.slice(0, 8);
  }, [products]);

  // Exclusive New Arrivals (CJ Direct Outfits)
  const newArrivals = useMemo(() => {
    return products.filter(p => p.isNewArrival || p.sku?.startsWith('CJ'));
  }, [products]);

  return (
    <div className="w-full overflow-x-clip space-y-3 pb-24 animate-fadeIn">
      
      {/* 1. Horizontal Round Category Bubbles (Dynamically built from real imported outfits) */}
      <div className="bg-white py-2.5 border-b border-slate-100 overflow-x-auto scrollbar-none">
        <div className="flex gap-3 px-3 min-w-max">
          {dynamicCategoryBubbles.map((cat) => {
            const isSelected = activeBubble === cat.catId;
            return (
              <button
                key={cat.catId}
                onClick={() => {
                  setActiveBubble(cat.catId);
                  onSelectCategoryBubble(cat.name);
                }}
                className="flex flex-col items-center gap-1.5 group cursor-pointer"
              >
                <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-0.5 overflow-hidden border-2 transition-all ${
                  isSelected ? 'border-pink-600 scale-105 shadow-xs' : 'border-slate-200 group-hover:border-slate-300'
                }`}>
                  <img 
                    src={cat.image} 
                    alt={cat.name} 
                    onError={(e) => handleImageFallback(e, cat.catId, cat.name, cat.name)}
                    className="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform"
                  />
                </div>
                <span className={`text-[10px] sm:text-[11px] leading-tight text-center max-w-[74px] truncate font-medium ${
                  isSelected ? 'text-pink-700 font-extrabold' : 'text-slate-700'
                }`}>
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. 6-Slide Swipeable Outfit Ad Banners */}
      <BazaarOutfitAdCarousel
        products={products}
        selectedCurrency={selectedCurrency}
        onSelectProduct={(prod) => onSelectProduct(prod)}
        onFilterSubcategory={(sub) => {
          if (sub) {
            setActiveBubble(`sub:${sub.trim().toLowerCase()}`);
          }
        }}
      />

      {/* 3. Filter & Sort Bar */}
      <div className="bg-white border-y border-slate-200 py-2 px-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 select-none relative">
        
        {/* Sort Pill */}
        <div className="relative">
          <button
            onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <span>Sort: {selectedSort === 'relevance' ? 'Featured' : selectedSort === 'low_high' ? 'Price Low' : selectedSort === 'high_low' ? 'Price High' : 'Rating'}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {isSortMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-30 animate-scaleUp">
              <button
                onClick={() => { setSelectedSort('relevance'); setIsSortMenuOpen(false); }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-xs font-semibold"
              >
                Relevance / Featured
              </button>
              <button
                onClick={() => { setSelectedSort('low_high'); setIsSortMenuOpen(false); }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-xs font-semibold"
              >
                Price: Low to High
              </button>
              <button
                onClick={() => { setSelectedSort('high_low'); setIsSortMenuOpen(false); }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-xs font-semibold"
              >
                Price: High to Low
              </button>
              <button
                onClick={() => { setSelectedSort('rating'); setIsSortMenuOpen(false); }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-xs font-semibold"
              >
                Customer Rating
              </button>
            </div>
          )}
        </div>

        {/* Gender Filter Pills */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setGenderFilter(genderFilter === 'women' ? 'all' : 'women')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              genderFilter === 'women'
                ? 'bg-pink-50 border-pink-600 text-pink-700'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            Women
          </button>
          <button
            onClick={() => setGenderFilter(genderFilter === 'men' ? 'all' : 'men')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              genderFilter === 'men'
                ? 'bg-emerald-50 border-emerald-600 text-emerald-700'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            Men
          </button>
        </div>

        {/* Mall Only Filter */}
        <button
          onClick={() => setMallOnlyFilter(!mallOnlyFilter)}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
            mallOnlyFilter
              ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Mall Only</span>
        </button>

      </div>

      {/* 4. Responsive Product Grid (2 columns mobile, 3 tablet, 4 desktop) */}
      <div className="px-2 sm:px-0">
        
        {/* Active Search Banner with Quick Clear */}
        {searchQuery.trim() && (
          <div className="bg-emerald-50 border border-emerald-200/90 rounded-2xl p-3 mb-3 flex items-center justify-between shadow-2xs">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600/10 flex items-center justify-center text-emerald-700">
                <Search className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Showing <strong>{filteredProducts.length}</strong> results for &ldquo;<strong>{searchQuery}</strong>&rdquo;
                </p>
                <p className="text-[10px] text-emerald-700 font-medium">
                  Instant search across {products.length} verified imported outfits &amp; shoes
                </p>
              </div>
            </div>
            <button
              onClick={() => onSelectCategoryBubble('All Categories')}
              className="text-xs font-bold text-pink-700 hover:text-pink-800 flex items-center gap-1 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-pink-200 shadow-2xs hover:bg-pink-50/50 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        )}

        {/* NEW ARRIVALS: Animated Trending Now Global Showcase */}
        {!searchQuery.trim() && activeBubble === 'all' && newArrivals.length > 0 && (
          <div className="mb-4 relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 rounded-2xl p-3.5 sm:p-4 text-white shadow-lg border border-indigo-800/40 animate-fadeIn">
            {/* Subtle Animated Top Light Sweep */}
            <div
              aria-hidden="true"
              className="trend-top-beam absolute top-0 left-0 h-[2px] w-1/3 bg-gradient-to-r from-transparent via-emerald-300/80 to-transparent pointer-events-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-black shadow-md shadow-amber-500/20 shrink-0 mt-0.5 sm:mt-0">
                  <Sparkles className="w-4 h-4 fill-slate-950 text-slate-950" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-white tracking-wide leading-snug">
                    New Arrivals · Global Collection
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-300 leading-snug mt-0.5">
                    Standard Delivery: 5-14 Business Days · Quality Guaranteed
                  </p>
                </div>
              </div>

              {/* Animated Trending Now Luxury Badge (Rich Rose-Amber Accent, Single-line) */}
              <div className="relative overflow-hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white shadow-md shadow-pink-950/40 border border-white/25 whitespace-nowrap shrink-0">
                <span
                  aria-hidden="true"
                  className="trend-badge-sheen absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none"
                />
                <TrendingUp className="w-3.5 h-3.5 text-amber-100 trend-arrow-float shrink-0 relative z-10" />
                <span className="text-[11px] font-black tracking-wide text-white whitespace-nowrap relative z-10">
                  Trending Now
                </span>
                <span className="text-white/60 text-[10px] hidden sm:inline relative z-10" aria-hidden="true">
                  ·
                </span>
                <span className="text-[10px] font-bold text-amber-100 tabular-nums hidden sm:inline whitespace-nowrap relative z-10">
                  {newArrivals.length} Styles
                </span>
              </div>
            </div>

            {/* Horizontal Scrollable Carousel of New Outfits */}
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none pt-1">
              {newArrivals.map((prod) => (
                <div
                  key={`new-arr-${prod.id}`}
                  onClick={() => onSelectProduct(prod)}
                  className="w-36 sm:w-44 shrink-0 bg-white rounded-2xl overflow-hidden shadow-md border border-slate-100 flex flex-col justify-between cursor-pointer group hover:scale-[1.02] transition-all"
                >
                  <div className="relative aspect-3/4 w-full bg-slate-100 overflow-hidden">
                    <img
                      src={prod.image}
                      alt={prod.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImageFallback(e, prod.category, prod.title, prod.subcategory)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-1.5 left-1.5 flex flex-col gap-1 items-start">
                      <span className="bg-pink-600/95 backdrop-blur-xs text-white text-[9px] font-extrabold px-2 py-0.5 rounded-md shadow-xs">
                        New
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5 space-y-1">
                    <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-snug group-hover:text-pink-700 transition-colors">
                      {prod.title}
                    </h4>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-black text-slate-900">
                        {formatWorldwidePrice(prod.price, selectedCurrency)}
                      </span>
                      {prod.originalPrice && (
                        <span className="text-[10px] text-slate-400 line-through">
                          {formatWorldwidePrice(prod.originalPrice, selectedCurrency)}
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] text-emerald-700 font-bold flex items-center justify-between pt-0.5">
                      <span>{prod.inStock === false || prod.stockCount === 0 ? 'Out of Stock' : 'In Stock'}</span>
                      <span className="text-indigo-600 font-extrabold group-hover:translate-x-0.5 transition-transform">
                        View &rarr;
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1 text-[11px] text-slate-500">
          <span>Showing <strong className="text-slate-900 font-extrabold">{filteredProducts.length}</strong> outfits &amp; footwear</span>
          <span className="text-emerald-700 font-bold">100% Lowest Price Guaranteed</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="font-extrabold text-sm text-slate-800">No exact match for &ldquo;{searchQuery}&rdquo;</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No worries! We have {products.length} verified imported outfits &amp; shoes in stock. Check out our trending picks below or clear search:
              </p>
              <button
                onClick={() => {
                  setActiveBubble('all');
                  setGenderFilter('all');
                  setMallOnlyFilter(false);
                  onSelectCategoryBubble('All Categories');
                }}
                className="mt-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Show All {products.length} Products</span>
              </button>
            </div>

            {/* Recommended Trending Picks */}
            <div>
              <div className="flex items-center gap-1.5 mb-3 px-1">
                <TrendingUp className="w-4 h-4 text-pink-600" />
                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Trending Top Picks You May Like
                </h4>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {fallbackRecommendations.map((prod, idx) => (
                  <BazaarProductCard
                    key={`rec-${prod.id}-${idx}`}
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
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {filteredProducts.map((prod, idx) => (
              <BazaarProductCard
                key={`${prod.id}-${idx}`}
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
        )}
      </div>

      {/* Luz Bazaar Official Footer */}
      <footer className="mt-8 border-t border-slate-200 bg-white/80 py-6 px-4 text-center space-y-2.5">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-bold text-slate-800">
          <span>Luz Bazaar</span>
          <span>•</span>
          <span>100% Secure Payments via Razorpay</span>
          <span>•</span>
          <span>Global Fulfillments</span>
        </div>
        <p className="text-[11px] text-slate-500 max-w-md mx-auto">
          Operating on a direct-to-customer fulfillment model in partnership with verified logistics &amp; suppliers (Delhivery &amp; Global Express).
        </p>
        <div className="flex items-center justify-center gap-3 text-[11px] text-blue-600 font-semibold pt-1">
          <button
            type="button"
            onClick={() => setIsTermsOpen(true)}
            className="hover:underline cursor-pointer"
          >
            Terms &amp; Conditions
          </button>
          <span>•</span>
          <span className="text-slate-400">luz-bazaar.vercel.app</span>
        </div>
        <p className="text-[10px] text-slate-400 pt-1">
          © 2026 Luz Bazaar. All rights reserved.
        </p>
      </footer>

      {/* Terms & Conditions Modal */}
      <TermsConditionsModal
        isOpen={isTermsOpen}
        onClose={() => setIsTermsOpen(false)}
      />

    </div>
  );
};
