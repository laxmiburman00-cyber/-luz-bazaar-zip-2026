import React, { useState, useEffect } from 'react';
import { Heart, Star, ShieldCheck, ShoppingCart, Zap, Shirt, Palette, Footprints, Check } from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { getCategoryFallback } from '../../utils/imageFallback';
import {
  getProductAvailableColors,
  getOutfitImageForColor,
  getDefaultColorForProduct,
  getOutfitColorTransform
} from '../../utils/productColors';
import { getProductDisplayLabels, isFootwearProduct } from '../../utils/productCategory';

interface BazaarProductCardProps {
  product: BazaarProduct;
  isWishlisted: boolean;
  selectedCurrency?: SupportedCurrency;
  onToggleWishlist: (product: BazaarProduct) => void;
  onSelectProduct: (product: BazaarProduct, selectedColor?: string) => void;
  onQuickAddToCart?: (product: BazaarProduct, selectedColor?: string) => void;
  onQuickBuyNow?: (product: BazaarProduct, selectedColor?: string) => void;
}

export const BazaarProductCard: React.FC<BazaarProductCardProps> = ({
  product,
  isWishlisted,
  selectedCurrency = 'INR',
  onToggleWishlist,
  onSelectProduct,
  onQuickAddToCart,
  onQuickBuyNow
}) => {
  const availableColors = getProductAvailableColors(product);
  const [selectedColor, setSelectedColor] = useState<string>(() => getDefaultColorForProduct(product));
  const [imgSrc, setImgSrc] = useState<string>(() =>
    getOutfitImageForColor(product, getDefaultColorForProduct(product))
  );
  const [fallbackAttempted, setFallbackAttempted] = useState(false);
  const [isFailed, setIsFailed] = useState(false);

  const colorSignature = availableColors.map((c) => `${c.name}:${c.image || ''}`).join('|');

  useEffect(() => {
    const validSelected = availableColors.some((c) => c.name === selectedColor)
      ? selectedColor
      : getDefaultColorForProduct(product);
    setSelectedColor(validSelected);
    setImgSrc(getOutfitImageForColor(product, validSelected));
    setFallbackAttempted(false);
    setIsFailed(false);
  }, [product.image, product.id, colorSignature]);

  const preloadColorVariants = () => {
    availableColors.forEach((c) => {
      if (!c.image) return;
      const pre = new Image();
      pre.referrerPolicy = 'no-referrer';
      pre.src = c.image;
    });
  };

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    const nextImg = getOutfitImageForColor(product, colorName);
    setImgSrc(nextImg);
    setFallbackAttempted(false);
    setIsFailed(false);
  };

  const handleImgError = () => {
    if (!fallbackAttempted) {
      setFallbackAttempted(true);
      const fallback =
        imgSrc !== product.image && product.image
          ? product.image
          : getCategoryFallback(product.category, product.subcategory, product.title);
      setImgSrc(fallback);
    } else {
      setIsFailed(true);
    }
  };

  const colorTransform = getOutfitColorTransform(selectedColor, product);

  const activeColorHex = availableColors.find(c => c.name === selectedColor)?.hex || '#475569';
  const productLabels = getProductDisplayLabels(product);
  const isShoes = isFootwearProduct(product);
  const isOutOfStock = product.inStock === false || product.stockCount === 0 || product.stockStatus === 'Out of Stock';

  return (
    <div 
      onClick={() => onSelectProduct(product, selectedColor)}
      className="min-w-0 w-full bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col group relative"
    >
      {/* Product Image Container */}
      <div className="relative aspect-4/5 bg-slate-100 overflow-hidden flex items-center justify-center">
        {isOutOfStock && (
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[1.5px] z-20 flex flex-col items-center justify-center p-2 text-center pointer-events-none">
            <span className="bg-rose-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-md border border-rose-400">
              Out of Stock
            </span>
            <span className="text-[10px] text-white/95 font-bold mt-1 bg-black/40 px-2 py-0.5 rounded-md">
              Currently Unavailable
            </span>
          </div>
        )}
        {isFailed ? (
          <div className="w-full h-full bg-gradient-to-br from-pink-50 via-slate-50 to-indigo-50 flex flex-col items-center justify-center p-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-white shadow-2xs border border-pink-200 flex items-center justify-center text-pink-700 mb-1.5">
              {isShoes ? <Footprints className="w-6 h-6" /> : <Shirt className="w-6 h-6" />}
            </div>
            <span className="text-[11px] font-black text-slate-900 line-clamp-1">
              {product.brand || 'Bazaar Fashion'}
            </span>
            <span className="text-[10px] text-pink-700 font-bold bg-pink-100/80 px-2 py-0.5 rounded-full mt-1">
              {product.subcategory || productLabels.fallbackSubcategory}
            </span>
          </div>
        ) : (
          <div className="relative w-full h-full overflow-hidden bg-slate-100">
            <img
              key={`${product.id}-${imgSrc}`}
              src={imgSrc}
              alt={`${product.title} (${selectedColor})`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={handleImgError}
              style={colorTransform.filter !== 'none' ? { filter: colorTransform.filter } : undefined}
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-all duration-300"
            />
            {colorTransform.overlayOpacity > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none transition-opacity duration-300"
                style={{
                  backgroundColor: colorTransform.overlayColor,
                  opacity: colorTransform.overlayOpacity,
                  mixBlendMode: colorTransform.blendMode || 'color'
                }}
              />
            )}
          </div>
        )}

        {/* Selected Color Pill (Top Left on Photo) */}
        <div 
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2 left-2 z-10 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs px-2 py-0.5 rounded-full shadow-2xs border border-slate-200"
          title={`Active Color: ${selectedColor}`}
        >
          <span 
            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0 shadow-2xs animate-pulse" 
            style={{ backgroundColor: activeColorHex }} 
          />
          <span className="text-[10px] font-black text-slate-800 truncate max-w-[85px]">
            {selectedColor}
          </span>
        </div>

        {/* Wishlist Heart Icon (Top Right) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs hover:bg-white flex items-center justify-center text-slate-600 hover:text-pink-600 transition-colors shadow-xs z-10 cursor-pointer"
          title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
        >
          <Heart 
            className={`w-4 h-4 ${isWishlisted ? 'fill-pink-600 text-pink-600' : 'text-slate-600'}`} 
          />
        </button>

        {/* Outfit Item Ke Side Me Colour Option Bar (Side Swatches on Outfit Photo) */}
        <div 
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={preloadColorVariants}
          onTouchStart={preloadColorVariants}
          className="absolute top-11 right-1.5 flex flex-col items-center gap-1.5 py-1.5 px-1 bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/90 z-10 transition-all hover:shadow-lg"
          title={productLabels.colorLabel}
        >
          <div className="flex items-center justify-center text-pink-600 mb-0.5" title="Available Colors">
            <Palette className="w-3 h-3 text-pink-600" />
          </div>

          {availableColors.slice(0, 4).map((c) => {
            const isSelected = selectedColor === c.name;
            const isLight = /^#f|^#e|^#d|^#c/i.test(c.hex);
            return (
              <button
                key={c.name}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectColor(c.name);
                }}
                className={`w-4.5 h-4.5 rounded-full transition-all cursor-pointer relative flex items-center justify-center border ${
                  isSelected 
                    ? 'border-pink-600 ring-2 ring-pink-600 ring-offset-1 scale-115 shadow-sm z-10' 
                    : 'border-slate-300/90 hover:scale-110 opacity-90 hover:opacity-100 hover:border-slate-500'
                }`}
                style={{ backgroundColor: c.hex }}
                title={`Select Color: ${c.name}`}
              >
                {isSelected && (
                  <Check className={`w-2.5 h-2.5 stroke-[3] ${isLight ? 'text-slate-900' : 'text-white drop-shadow-2xs'}`} />
                )}
              </button>
            );
          })}

          {availableColors.length > 4 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const currentIndex = availableColors.findIndex(c => c.name === selectedColor);
                const nextIndex = (currentIndex + 1) % availableColors.length;
                handleSelectColor(availableColors[nextIndex].name);
              }}
              className="text-[8px] font-black text-pink-700 hover:text-pink-900 leading-none pt-0.5 cursor-pointer"
              title={`+${availableColors.length - 4} more colors (Click to cycle)`}
            >
              +{availableColors.length - 4}
            </button>
          )}
        </div>

        {/* Mall & Timer Badges */}
        <div className="absolute bottom-2 left-2 flex items-center gap-1 flex-wrap">
          {product.isMall && (
            <span className="bg-indigo-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-0.5 shadow-xs">
              <ShieldCheck className="w-3 h-3 fill-white text-indigo-600" />
              <span>Mall</span>
            </span>
          )}

          {product.timer && (
            <span className="bg-amber-100/95 text-amber-900 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 shadow-xs border border-amber-300">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-ping"></span>
              <span>{product.timer}</span>
            </span>
          )}
        </div>
      </div>

      {/* Product Content Details */}
      <div className="p-2.5 flex-1 flex flex-col justify-between min-w-0">
        <div className="min-w-0">
          {/* Title */}
          <h3 className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-2 leading-snug group-hover:text-pink-700 transition-colors">
            {product.title}
          </h3>

          {/* Color Selector Strip (Clickable Colors) */}
          <div className="mt-1 flex items-center justify-between gap-1 text-[11px] min-w-0">
            <div className="flex items-center gap-1 text-slate-700 font-medium truncate min-w-0">
              <span 
                className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block shrink-0 shadow-2xs" 
                style={{ backgroundColor: activeColorHex }}
              />
              <span className="truncate text-[10px] text-slate-800 font-extrabold">{selectedColor}</span>
            </div>
            
            <div className="flex items-center gap-1 shrink-0">
              {availableColors.slice(0, 3).map((col) => {
                const isSelected = selectedColor === col.name;
                const isLight = /^#f|^#e|^#d|^#c/i.test(col.hex);
                return (
                  <button
                    key={col.name}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectColor(col.name);
                    }}
                    className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer border flex items-center justify-center ${
                      isSelected
                        ? 'border-pink-600 ring-1.5 ring-pink-600 ring-offset-1 scale-115 shadow-xs'
                        : 'border-slate-300 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: col.hex }}
                    title={col.name}
                  >
                    {isSelected && (
                      <Check className={`w-2 h-2 stroke-[3] ${isLight ? 'text-slate-900' : 'text-white'}`} />
                    )}
                  </button>
                );
              })}
              <span className="text-[9px] font-bold text-pink-700 bg-pink-50 px-1 py-0.2 rounded border border-pink-100 shrink-0">
                {availableColors.length} {availableColors.length === 1 ? 'Color' : 'Colors'}
              </span>
            </div>
          </div>

          {/* Pricing */}
          <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-sm sm:text-base font-extrabold text-slate-900 font-sans">
              {formatWorldwidePrice(product.price ?? 0, selectedCurrency)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <>
                <span className="text-[11px] text-slate-400 line-through">
                  {formatWorldwidePrice(product.originalPrice ?? 0, selectedCurrency)}
                </span>
                <span className="text-[11px] font-bold text-teal-700">
                  {product.discountPercent}% off
                </span>
              </>
            )}
          </div>

          {/* Rating & Clean Stock Status */}
          <div className="mt-2 flex items-center justify-between gap-1.5">
            <div className="bg-emerald-700 text-white text-[11px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 shrink-0">
              <span>{(product.rating ?? 4.8).toFixed(1)}</span>
              <Star className="w-2.5 h-2.5 fill-white" />
            </div>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                isOutOfStock
                  ? 'text-rose-700 bg-rose-50 border-rose-200'
                  : 'text-emerald-700 bg-emerald-50 border-emerald-200/80'
              }`}
            >
              {isOutOfStock ? 'Out of Stock' : 'In Stock'}
            </span>
          </div>
        </div>

        {/* Free Delivery & 100% Secure Prepaid */}
        <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1 text-[10px]">
          <span className="text-emerald-700 font-bold flex items-center gap-0.5">
            <span>Free Delivery</span>
          </span>
          <span className="bg-blue-50 text-blue-700 font-semibold px-1.5 py-0.5 rounded border border-blue-100 whitespace-nowrap">
            100% Prepaid
          </span>
        </div>

        {/* Add to Cart & Buy Now Action Buttons */}
        <div className="mt-2 pt-1.5 border-t border-slate-100">
          {isOutOfStock ? (
            <button
              type="button"
              disabled
              onClick={(e) => e.stopPropagation()}
              className="w-full py-1.5 px-2 bg-rose-50 text-rose-700 font-extrabold text-[11px] rounded-lg border border-rose-200 cursor-not-allowed flex items-center justify-center gap-1 opacity-90 shadow-2xs"
            >
              <span>Out of Stock</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onQuickAddToCart) {
                    onQuickAddToCart(product, selectedColor);
                  } else {
                    onSelectProduct(product, selectedColor);
                  }
                }}
                className="py-1.5 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-[11px] rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-200 whitespace-nowrap"
              >
                <ShoppingCart className="w-3 h-3 text-slate-600 shrink-0" />
                <span>Add Cart</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onQuickBuyNow) {
                    onQuickBuyNow(product, selectedColor);
                  } else {
                    onSelectProduct(product, selectedColor);
                  }
                }}
                className="py-1.5 px-1.5 bg-pink-700 hover:bg-pink-800 active:scale-95 text-white font-black text-[11px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Zap className="w-3 h-3 fill-white text-white shrink-0" />
                <span>Buy Now</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

