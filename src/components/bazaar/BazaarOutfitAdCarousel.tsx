import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { handleImageFallback } from '../../utils/imageFallback';
import { getProductDisplayLabels } from '../../utils/productCategory';

interface BazaarOutfitAdCarouselProps {
  products: BazaarProduct[];
  selectedCurrency: SupportedCurrency;
  onSelectProduct: (product: BazaarProduct) => void;
  onFilterSubcategory: (subcategory: string) => void;
}

interface OutfitAdSlide {
  id: string;
  kicker: string;
  headline: string;
  subline: string;
  ctaLabel: string;
  themeClass: string;
  accentTextClass: string;
  ctaClass: string;
  product: BazaarProduct;
  secondaryImage?: string;
}

const SLIDE_THEMES = [
  {
    themeClass: 'bg-slate-900 text-white border-slate-800',
    accentTextClass: 'text-amber-300',
    ctaClass: 'bg-white text-slate-950 hover:bg-amber-300',
  },
  {
    themeClass: 'bg-zinc-900 text-white border-zinc-800',
    accentTextClass: 'text-sky-300',
    ctaClass: 'bg-sky-300 text-slate-950 hover:bg-white',
  },
  {
    themeClass: 'bg-stone-900 text-stone-50 border-stone-800',
    accentTextClass: 'text-amber-200',
    ctaClass: 'bg-amber-200 text-stone-950 hover:bg-white',
  },
  {
    themeClass: 'bg-indigo-950 text-white border-indigo-900',
    accentTextClass: 'text-emerald-300',
    ctaClass: 'bg-emerald-300 text-slate-950 hover:bg-white',
  },
  {
    themeClass: 'bg-neutral-900 text-white border-neutral-800',
    accentTextClass: 'text-rose-300',
    ctaClass: 'bg-white text-neutral-950 hover:bg-rose-200',
  },
  {
    themeClass: 'bg-slate-950 text-white border-slate-800',
    accentTextClass: 'text-yellow-300',
    ctaClass: 'bg-yellow-300 text-slate-950 hover:bg-white',
  },
];

const AD_ANGLE_COPY: Array<{
  matchSubs: string[];
  kicker: string;
  headline: string;
  ctaLabel: string;
}> = [
  {
    matchSubs: ['casual shirts', 'shirts'],
    kicker: 'Tailored Menswear',
    headline: 'Crisp Button-Downs for Everyday Sharp Looks',
    ctaLabel: 'Shop Shirts',
  },
  {
    matchSubs: ['dresses & gowns', 'dresses', 'tops & tunics'],
    kicker: 'Women Studio Edit',
    headline: 'Effortless Silhouettes & Evening Statement Cuts',
    ctaLabel: 'Shop Women',
  },
  {
    matchSubs: ['jackets & coats', 'hoodies & sweats'],
    kicker: 'Layering Drop',
    headline: 'Heavyweight Fleece, Bomber & Street Jackets',
    ctaLabel: 'Explore Outerwear',
  },
  {
    matchSubs: ['jeans', 'jeans & trousers'],
    kicker: 'Denim Archive',
    headline: 'Wide-Leg, Cargo & Straight-Fit Street Denim',
    ctaLabel: 'Shop Denim',
  },
  {
    matchSubs: ['co-ord sets & tracksuits', 'activewear & fitness'],
    kicker: 'Matched Co-ord Sets',
    headline: 'Ready-to-Wear Two-Piece Track & Lounge Sets',
    ctaLabel: 'Shop Sets',
  },
  {
    matchSubs: ['t-shirts', 'shoes & sneakers', 'casual wear'],
    kicker: 'Daily Essentials',
    headline: 'Oversized Tees, Sneakers & Minimal Street Fits',
    ctaLabel: 'Shop Essentials',
  },
];

export const BazaarOutfitAdCarousel: React.FC<BazaarOutfitAdCarouselProps> = ({
  products,
  selectedCurrency,
  onSelectProduct,
  onFilterSubcategory,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Build 6 distinct swipeable outfit ad slides from real imported products
  const slides = useMemo<OutfitAdSlide[]>(() => {
    if (!Array.isArray(products) || products.length === 0) return [];

    const chosen: BazaarProduct[] = [];
    const usedIds = new Set<string>();
    const usedSubcats = new Set<string>();

    // First pass: pick one standout outfit per unique subcategory for visual variety
    for (const angle of AD_ANGLE_COPY) {
      const found = products.find((p) => {
        if (usedIds.has(p.id) || !p.image) return false;
        const sub = (p.subcategory || '').toLowerCase();
        return angle.matchSubs.some((m) => sub.includes(m));
      });
      if (found) {
        chosen.push(found);
        usedIds.add(found.id);
        usedSubcats.add((found.subcategory || '').toLowerCase());
      }
      if (chosen.length >= 6) break;
    }

    // Second pass: fill up to 6 slides with distinct subcategories/outfits
    for (const p of products) {
      if (chosen.length >= 6) break;
      if (usedIds.has(p.id) || !p.image) continue;
      const sub = (p.subcategory || '').toLowerCase();
      if (!usedSubcats.has(sub) || chosen.length < 6) {
        chosen.push(p);
        usedIds.add(p.id);
        usedSubcats.add(sub);
      }
    }

    return chosen.slice(0, 6).map((prod, idx) => {
      const theme = SLIDE_THEMES[idx % SLIDE_THEMES.length];
      const subLower = (prod.subcategory || '').toLowerCase();
      const matchedAngle = AD_ANGLE_COPY.find((a) =>
        a.matchSubs.some((m) => subLower.includes(m))
      );

      const discountText =
        prod.discountPercent && prod.discountPercent > 0
          ? `${prod.discountPercent}% Off`
          : 'New Drop';

      const secondaryImg = Array.isArray(prod.images)
        ? prod.images.find((img) => img && img !== prod.image)
        : undefined;

      const productLabels = getProductDisplayLabels(prod);

      return {
        id: `ad-slide-${prod.id}`,
        kicker: `${matchedAngle?.kicker || prod.subcategory || `Imported ${productLabels.noun}`} · ${discountText}`,
        headline: matchedAngle?.headline || prod.title,
        subline: prod.title,
        ctaLabel: matchedAngle?.ctaLabel || `Shop ${productLabels.noun}`,
        themeClass: theme.themeClass,
        accentTextClass: theme.accentTextClass,
        ctaClass: theme.ctaClass,
        product: prod,
        secondaryImage: secondaryImg,
      };
    });
  }, [products]);

  const scrollToSlide = (targetIdx: number) => {
    const container = scrollContainerRef.current;
    if (!container || slides.length === 0) return;
    const bounded = ((targetIdx % slides.length) + slides.length) % slides.length;
    const child = container.children[bounded] as HTMLElement | undefined;
    if (child) {
      container.scrollTo({
        left: child.offsetLeft,
        behavior: 'smooth',
      });
    }
    setActiveIndex(bounded);
  };

  // Keep active dot synchronized during manual touch/mouse horizontal swipe
  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || container.clientWidth === 0) return;
    const idx = Math.round(container.scrollLeft / container.clientWidth);
    if (idx !== activeIndex && idx >= 0 && idx < slides.length) {
      setActiveIndex(idx);
    }
  };

  // Gentle auto-advance every 5 seconds unless user is hovering/touching
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      const nextIdx = (activeIndex + 1) % slides.length;
      scrollToSlide(nextIdx);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeIndex, slides.length, isPaused]);

  if (slides.length === 0) return null;

  return (
    <section
      aria-label="Featured Outfit Campaigns"
      className="px-2 sm:px-0 relative group"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      {/* Horizontal Swipeable Track (6 Outfit Ad Slides) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none scroll-smooth rounded-2xl"
      >
        {slides.map((slide, idx) => (
          <div
            key={slide.id}
            className={`w-full shrink-0 snap-center relative overflow-hidden rounded-2xl border ${slide.themeClass} min-h-[168px] sm:min-h-[210px] grid grid-cols-12 items-stretch`}
          >
            {/* Left Editorial Ad Copy */}
            <div className="col-span-7 p-4 sm:p-6 flex flex-col justify-between z-10">
              <div className="space-y-1.5 sm:space-y-2">
                <p className={`text-[10px] sm:text-xs font-semibold uppercase tracking-widest ${slide.accentTextClass}`}>
                  {slide.kicker}
                </p>
                <h2 className="text-sm sm:text-xl font-extrabold leading-snug tracking-tight text-balance line-clamp-2">
                  {slide.headline}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 line-clamp-1 sm:line-clamp-2">
                  {slide.subline}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => onSelectProduct(slide.product)}
                  className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${slide.ctaClass}`}
                >
                  <span>{slide.ctaLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onFilterSubcategory(slide.product.subcategory)}
                  className="text-[11px] sm:text-xs font-semibold text-white/90 hover:text-white underline-offset-4 hover:underline cursor-pointer tabular-nums whitespace-nowrap"
                >
                  {formatWorldwidePrice(slide.product.price, selectedCurrency)}
                  {slide.product.originalPrice && (
                    <span className="ml-1.5 text-slate-400 line-through font-normal">
                      {formatWorldwidePrice(slide.product.originalPrice, selectedCurrency)}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Right Outfit Lookbook Imagery */}
            <div
              onClick={() => onSelectProduct(slide.product)}
              className="col-span-5 relative h-full min-h-[168px] sm:min-h-[210px] cursor-pointer overflow-hidden bg-slate-800"
            >
              <img
                src={slide.product.image}
                alt={slide.product.title}
                referrerPolicy="no-referrer"
                onError={(e) =>
                  handleImageFallback(
                    e,
                    slide.product.category,
                    slide.product.title,
                    slide.product.subcategory
                  )
                }
                className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-105"
              />
              {/* Subtle edge blend so left typography stays ultra crisp */}
              <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-black/45 to-transparent pointer-events-none" />

              {/* Secondary peek frame on larger screens */}
              {slide.secondaryImage && (
                <div className="hidden sm:block absolute bottom-3 right-3 w-14 h-16 rounded-lg overflow-hidden border border-white/40 shadow-lg bg-slate-900">
                  <img
                    src={slide.secondaryImage}
                    alt={`${slide.product.title} alternate angle`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Subtle slide counter */}
              <span className="absolute top-2.5 right-2.5 text-[10px] font-mono tabular-nums text-white/90 bg-black/45 backdrop-blur-xs px-2 py-0.5 rounded-md">
                {String(idx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Left / Right Swipe Buttons (visible on hover on desktop, accessible tap targets) */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous outfit ad"
            onClick={() => scrollToSlide(activeIndex - 1)}
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-20"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next outfit ad"
            onClick={() => scrollToSlide(activeIndex + 1)}
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-20"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}

      {/* Slide Indicator Dots */}
      {slides.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-2">
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={`dot-${slide.id}`}
                type="button"
                aria-label={`Go to outfit ad ${idx + 1}`}
                onClick={() => scrollToSlide(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  isActive
                    ? 'w-5 bg-slate-900'
                    : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
