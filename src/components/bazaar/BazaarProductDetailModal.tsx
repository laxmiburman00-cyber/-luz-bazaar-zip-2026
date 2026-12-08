import ReviewSection from './ReviewSection';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  X, 
  Heart, 
  ShoppingCart, 
  Zap, 
  Star, 
  ShieldCheck, 
  Truck, 
  RotateCcw, 
  Check, 
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Layers,
  ArrowLeft,
  Search,
  Palette,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Film,
  MapPin
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { handleImageFallback } from '../../utils/imageFallback';
import { BazaarCustomerReviews } from './BazaarCustomerReviews';
import { BazaarProductDescription } from './BazaarProductDescription';
import type { WorldwideAddress } from './BazaarAddressModal';
import {
  getProductAvailableColors,
  getOutfitImageForColor,
  getDefaultColorForProduct,
  getOutfitColorTransform
} from '../../utils/productColors';
import {
  getProductDisplayLabels,
  normalizeProductSizes,
  getDefaultSizeForProduct,
} from '../../utils/productCategory';

interface BazaarProductDetailModalProps {
  product: BazaarProduct | null;
  isOpen: boolean;
  onClose: () => void;
  isWishlisted: boolean;
  selectedCurrency?: SupportedCurrency;
  onToggleWishlist: (product: BazaarProduct) => void;
  onAddToCart: (product: BazaarProduct, selectedSize: string, resellMargin?: number, selectedColor?: string) => void;
  onBuyNow: (product: BazaarProduct, selectedSize: string, resellMargin?: number, selectedColor?: string) => void;
  currentPincode: string;
  deliveryAddress?: WorldwideAddress;
  onChangeAddress?: () => void;
  initialColor?: string;
  isAdmin?: boolean;
}

interface ProductAngle {
  url: string;
  label: string;
  frameClass: string;
  thumbFrameClass: string;
  isMacroCrop: boolean;
}

const PRODUCT_VIDEO_DURATION_MS = 12000;
const SCENE_DURATION_MS = 3000;

// Tailored focal presets used cleanly only when a product lacks separate back/side/macro photos
// so we NEVER display the wrong color photo inside a chosen color's angle views.
const ANGLE_FRAME_PRESETS: Array<{ frameClass: string; thumbFrameClass: string }> = [
  { frameClass: 'object-[50%_18%] scale-100', thumbFrameClass: 'object-[50%_18%] scale-100' },
  { frameClass: 'object-[50%_30%] scale-[1.08]', thumbFrameClass: 'object-[50%_30%] scale-[1.08]' },
  { frameClass: 'object-[78%_28%] scale-[1.22]', thumbFrameClass: 'object-[78%_28%] scale-[1.22]' },
  { frameClass: 'object-[50%_14%] scale-[1.48]', thumbFrameClass: 'object-[50%_14%] scale-[1.48]' },
  { frameClass: 'object-[50%_54%] scale-[1.82]', thumbFrameClass: 'object-[50%_54%] scale-[1.82]' }
];

// Generates all 5 multi-angle views prioritizing the selected color variant image first
// and keeping every frame strictly consistent with the chosen color.
function getProductMultiAngleImages(product: BazaarProduct, colorName?: string): ProductAngle[] {
  const displayMeta = getProductDisplayLabels(product);
  const labels = displayMeta.angleLabels;
  const isFootwear = displayMeta.kind === 'shoes';
  const primaryVariantImg = getOutfitImageForColor(product, colorName) || product.image;

  const chosenClean = String(colorName || '').trim().toLowerCase();
  const otherColorUrls = new Set<string>();
  if (product.colorImages) {
    for (const [k, url] of Object.entries(product.colorImages)) {
      if (k.trim().toLowerCase() !== chosenClean && url && url !== primaryVariantImg) {
        otherColorUrls.add(url);
      }
    }
  }

  const extraGallery: string[] = [];
  const availableColorCount = Object.keys(product.colorImages || {}).length;
  const allCandidates =
    availableColorCount <= 1 || primaryVariantImg === product.image
      ? [
          ...(Array.isArray(product.images) ? product.images : []),
          ...(Array.isArray(product.images_urls) ? product.images_urls : []),
          product.image,
        ]
      : [];

  // Include non-other-color gallery photos only when viewing the primary/single-color product;
  // for distinct color variants, use focal angles on primaryVariantImg so switching colors never shows a different model.
  for (const url of allCandidates) {
    if (!url || url === primaryVariantImg) continue;
    if (extraGallery.includes(url)) continue;
    if (!otherColorUrls.has(url)) {
      extraGallery.push(url);
    }
  }

  const baseFrame = isFootwear ? 'object-center scale-100' : 'object-[50%_20%] scale-100';

  return labels.map((label, idx) => {
    if (idx === 0) {
      return {
        url: primaryVariantImg,
        label,
        frameClass: baseFrame,
        thumbFrameClass: baseFrame,
        isMacroCrop: false
      };
    }

    const dedicatedUrl = extraGallery[idx - 1];
    if (dedicatedUrl) {
      return {
        url: dedicatedUrl,
        label,
        frameClass: baseFrame,
        thumbFrameClass: baseFrame,
        isMacroCrop: false
      };
    }

    const preset = ANGLE_FRAME_PRESETS[idx] || ANGLE_FRAME_PRESETS[0];
    return {
      url: primaryVariantImg,
      label,
      frameClass: preset.frameClass,
      thumbFrameClass: preset.thumbFrameClass,
      isMacroCrop: true
    };
  });
}

export const BazaarProductDetailModal: React.FC<BazaarProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  isWishlisted,
  selectedCurrency = 'INR',
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  currentPincode,
  deliveryAddress,
  onChangeAddress,
  initialColor
}) => {
  const [selectedSize, setSelectedSize] = useState<string>(() => getDefaultSizeForProduct(product));
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [mediaMode, setMediaMode] = useState<'image' | 'video'>('image');
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [videoElapsedMs, setVideoElapsedMs] = useState(0);
  const [nativeVideoFailed, setNativeVideoFailed] = useState(false);

  const [realReviewSummary, setRealReviewSummary] = useState<{ count: number; avgRating: number | null }>({
    count: 0,
    avgRating: null
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);

  const availableColors = product ? getProductAvailableColors(product) : [];
  const [selectedColor, setSelectedColor] = useState<string>(() =>
    getDefaultColorForProduct(product, initialColor)
  );

  // Reset active media, review summary, size, and color whenever a new product or initialColor opens
  useEffect(() => {
    setActiveImageIdx(0);
    setMediaMode('image');
    setIsVideoPlaying(true);
    setVideoElapsedMs(0);
    setNativeVideoFailed(false);
    setRealReviewSummary({ count: 0, avgRating: null });
    if (product) {
      setSelectedColor(getDefaultColorForProduct(product, initialColor));
      setSelectedSize(getDefaultSizeForProduct(product));
    }
  }, [product?.id, initialColor]);

  const outfitAngles = useMemo(() => {
    if (!product) return [];
    return getProductMultiAngleImages(product, selectedColor);
  }, [product, selectedColor]);

  // Preload active color's multi-angle photos AND all color variant cover photos for instant switching
  useEffect(() => {
    if (!isOpen) return;
    const urls = new Set<string>();
    outfitAngles.forEach((angle) => {
      if (angle.url) urls.add(angle.url);
    });
    availableColors.forEach((c) => {
      if (c.image) urls.add(c.image);
    });
    urls.forEach((url) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
    });
  }, [isOpen, outfitAngles, availableColors]);

  // Build 4 slow-motion luxury video scenes (12 seconds total) synced strictly to the selected color
  const videoScenes = useMemo(() => {
    if (!product || outfitAngles.length === 0) return [];
    const isFootwear = getProductDisplayLabels(product).kind === 'shoes';
    const sceneTitles = isFootwear
      ? ['360° Shoe Showcase', 'Side Silhouette', 'Upper Craftsmanship', 'Sole & Cushion Detail']
      : ['Runway Full Look', 'Back & Drape Flow', 'Side Silhouette', 'Neckline & Fabric Finish'];

    return [0, 1, 2, 3].map((sceneIdx) => {
      const sourceAngle = outfitAngles[sceneIdx] || outfitAngles[0];
      return {
        url: sourceAngle.url,
        title: sceneTitles[sceneIdx],
        camPreset: sceneIdx,
        objectPos: isFootwear ? 'object-center' : 'object-[50%_20%]'
      };
    });
  }, [product, outfitAngles]);

  const useNativeVideo = Boolean(
    product?.videoUrl &&
      !nativeVideoFailed &&
      (outfitAngles[0]?.url === product?.image || availableColors.length <= 1)
  );

  // 12-second smooth requestAnimationFrame loop for color-synced luxury video mode
  useEffect(() => {
    if (!isOpen || mediaMode !== 'video' || !isVideoPlaying || useNativeVideo) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = videoElapsedMs;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;
      elapsed = (elapsed + dt) % PRODUCT_VIDEO_DURATION_MS;
      setVideoElapsedMs(elapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, mediaMode, isVideoPlaying, useNativeVideo, selectedColor]);

  // Sync native HTML5 video play/pause/mute when applicable
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || mediaMode !== 'video' || !useNativeVideo) return;
    vid.muted = isVideoMuted;
    if (isVideoPlaying) {
      vid.play().catch(() => {
        vid.muted = true;
        setIsVideoMuted(true);
        vid.play().catch(() => {});
      });
    } else {
      vid.pause();
    }
  }, [mediaMode, isVideoPlaying, isVideoMuted, useNativeVideo]);

  // Subtle ambient studio audio when user explicitly unmutes the product video
  useEffect(() => {
    if (isOpen && mediaMode === 'video' && isVideoPlaying && !isVideoMuted && !useNativeVideo) {
      try {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current) {
          const ctx = new AudioCtx();
          const gain = ctx.createGain();
          gain.gain.value = 0.0001;

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;

          [146.83, 220.0, 293.66].forEach((freq) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(filter);
            osc.start();
          });

          filter.connect(gain);
          gain.connect(ctx.destination);
          audioCtxRef.current = ctx;
          audioGainRef.current = gain;
        }

        if (audioCtxRef.current.state === 'suspended') {
          void audioCtxRef.current.resume();
        }
        if (audioGainRef.current) {
          audioGainRef.current.gain.setTargetAtTime(0.03, audioCtxRef.current.currentTime, 0.2);
        }
      } catch {
        // Ignore if audio context is restricted
      }
    } else if (audioCtxRef.current && audioGainRef.current) {
      try {
        audioGainRef.current.gain.setTargetAtTime(0.0001, audioCtxRef.current.currentTime, 0.15);
      } catch {
        // Ignore cleanup noise
      }
    }
  }, [isOpen, mediaMode, isVideoPlaying, isVideoMuted, useNativeVideo]);

  useEffect(() => {
    if (!isOpen && audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      audioGainRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        audioGainRef.current = null;
      }
    };
  }, []);

  if (!isOpen || !product) return null;

  const productLabels = getProductDisplayLabels(product);
  const currentAngle = outfitAngles[activeImageIdx] || outfitAngles[0] || {
    url: product.image,
    label: 'Front Look',
    frameClass: 'object-center scale-100',
    thumbFrameClass: 'object-center scale-100',
    isMacroCrop: false
  };
  const sizes = normalizeProductSizes(product);
  const colorTransform = getOutfitColorTransform(selectedColor, product);

  const activeVideoSceneIdx = Math.min(3, Math.floor(videoElapsedMs / SCENE_DURATION_MS));
  const activeVideoScene = videoScenes[activeVideoSceneIdx] || videoScenes[0];
  const videoSecondsDisplay = Math.min(12, Math.floor(videoElapsedMs / 1000));
  const videoProgressPct = Math.min(100, Math.max(0, (videoElapsedMs / PRODUCT_VIDEO_DURATION_MS) * 100));

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    setActiveImageIdx(0);
    // If watching the video, seamlessly restart the new color version from 0:00
    if (mediaMode === 'video') {
      setVideoElapsedMs(0);
      setIsVideoPlaying(true);
    }
  };

  // Unified slide cycle across Front Look -> Video -> remaining 4 angles
  const totalMediaSlides = outfitAngles.length + 1;
  const currentUnifiedSlideIdx =
    mediaMode === 'video' ? 1 : activeImageIdx === 0 ? 0 : activeImageIdx + 1;

  const goToUnifiedSlide = (slideIdx: number) => {
    const wrapped = (slideIdx + totalMediaSlides) % totalMediaSlides;
    if (wrapped === 1) {
      setMediaMode('video');
      setVideoElapsedMs(0);
      setIsVideoPlaying(true);
    } else if (wrapped === 0) {
      setMediaMode('image');
      setActiveImageIdx(0);
    } else {
      setMediaMode('image');
      setActiveImageIdx(wrapped - 1);
    }
  };

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    goToUnifiedSlide(currentUnifiedSlideIdx - 1);
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    goToUnifiedSlide(currentUnifiedSlideIdx + 1);
  };

  const handleStageTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleStageTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = touchStartXRef.current - endX;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 42) return;
    if (deltaX > 0) {
      goToUnifiedSlide(currentUnifiedSlideIdx + 1);
    } else {
      goToUnifiedSlide(currentUnifiedSlideIdx - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col sm:items-center sm:justify-center sm:p-4 bg-white sm:bg-slate-900/60 sm:backdrop-blur-xs">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] sm:max-w-2xl sm:rounded-3xl overflow-hidden shadow-2xl border-0 sm:border border-slate-200 flex flex-col">
        
        {/* Top Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-white z-10 shrink-0">
          <div className="flex items-center gap-2.5 truncate">
            <button
              type="button"
              onClick={onClose}
              className="p-1 -ml-1 rounded-full hover:bg-slate-100 text-slate-800 transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <span className="text-xs sm:text-sm font-bold text-slate-800 truncate max-w-[200px] sm:max-w-xs">
              {product.title}
            </span>
          </div>

          <div className="flex items-center gap-3.5 shrink-0 text-slate-700">
            <button
              type="button"
              onClick={() => onToggleWishlist(product)}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-700 hover:text-pink-600 transition-colors cursor-pointer"
              title="Wishlist"
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-pink-600 text-pink-600' : 'text-slate-700'}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                onAddToCart(product, selectedSize, 0, selectedColor);
              }}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer relative"
              title="Cart"
            >
              <ShoppingCart className="w-5 h-5 text-slate-700" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          
          {/* Amazon / Flipkart Multi-Angle Gallery + Color-Synced 12s Product Video */}
          <div className="space-y-3">
            <div
              onTouchStart={handleStageTouchStart}
              onTouchEnd={handleStageTouchEnd}
              className="relative aspect-4/5 sm:aspect-square max-h-96 w-full rounded-2xl overflow-hidden bg-zinc-950 border border-slate-200 group select-none"
            >
              {mediaMode === 'video' ? (
                <div
                  onClick={() => setIsVideoPlaying((p) => !p)}
                  role="button"
                  tabIndex={0}
                  aria-label={isVideoPlaying ? 'Pause product video' : 'Play product video'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsVideoPlaying((p) => !p);
                    }
                  }}
                  className="relative w-full h-full cursor-pointer overflow-hidden bg-zinc-950"
                >
                  {/* Warm Studio Ambient Rim Lighting */}
                  <div
                    aria-hidden="true"
                    className="reel-studio-glow absolute -inset-8 bg-[radial-gradient(circle_at_30%_20%,rgba(255,244,229,0.22),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(236,72,153,0.12),transparent_50%)] pointer-events-none z-[1]"
                  />

                  {useNativeVideo && product.videoUrl ? (
                    <video
                      ref={videoRef}
                      key={`${product.id}-pdp-video`}
                      src={product.videoUrl}
                      poster={outfitAngles[0]?.url}
                      autoPlay
                      loop
                      muted={isVideoMuted}
                      playsInline
                      onTimeUpdate={(e) => {
                        const vid = e.currentTarget;
                        if (vid.duration && Number.isFinite(vid.duration)) {
                          setVideoElapsedMs((vid.currentTime / vid.duration) * PRODUCT_VIDEO_DURATION_MS);
                        }
                      }}
                      onError={() => setNativeVideoFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    activeVideoScene && (
                      <img
                        key={`${product.id}-${selectedColor}-scene-${activeVideoSceneIdx}`}
                        src={activeVideoScene.url}
                        alt={`${product.title} — ${selectedColor} (${activeVideoScene.title})`}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImageFallback(e, product.category, product.title, product.subcategory)}
                        style={colorTransform.filter !== 'none' ? { filter: colorTransform.filter } : undefined}
                        className={`w-full h-full object-cover ${activeVideoScene.objectPos} reel-cam-${activeVideoScene.camPreset} ${
                          !isVideoPlaying ? 'reel-paused' : ''
                        } transition-opacity duration-500`}
                      />
                    )
                  )}

                  {colorTransform.overlayOpacity > 0 && !useNativeVideo && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none z-[1]"
                      style={{
                        backgroundColor: colorTransform.overlayColor,
                        opacity: colorTransform.overlayOpacity,
                        mixBlendMode: colorTransform.blendMode || 'color'
                      }}
                    />
                  )}

                  {/* Cinematic Bottom Scrim for Controls */}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/85 pointer-events-none z-[2]" />

                  {/* Center Play Overlay when Paused */}
                  {!isVideoPlaying && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                      <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-2xl">
                        <Play className="w-7 h-7 fill-white ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Bottom Interactive Video Transport Bar */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-x-0 bottom-0 p-3 z-20 space-y-2 text-white"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="flex items-center gap-1.5 truncate">
                        <Film className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                        <span className="truncate">
                          {activeVideoScene?.title || 'Runway Showcase'} · {selectedColor}
                        </span>
                      </span>
                      <span className="tabular-nums text-white/85 shrink-0">
                        0:{videoSecondsDisplay.toString().padStart(2, '0')} / 0:12
                      </span>
                    </div>

                    {/* Interactive Progress Scrubber */}
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                        setVideoElapsedMs(ratio * PRODUCT_VIDEO_DURATION_MS);
                        if (useNativeVideo && videoRef.current && videoRef.current.duration) {
                          videoRef.current.currentTime = ratio * videoRef.current.duration;
                        }
                      }}
                      className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden cursor-pointer"
                    >
                      <div
                        className="h-full bg-pink-500 rounded-full transition-none"
                        style={{ width: `${videoProgressPct}%` }}
                      />
                    </div>

                    {/* Controls Row */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsVideoPlaying((p) => !p)}
                          className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {isVideoPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-white" />
                              <span>Play</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsVideoMuted((m) => !m)}
                          aria-label={isVideoMuted ? 'Unmute video' : 'Mute video'}
                          className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md text-white cursor-pointer"
                        >
                          {isVideoMuted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setMediaMode('image');
                          setActiveImageIdx(0);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white text-slate-900 text-[11px] font-bold cursor-pointer"
                      >
                        View Photos
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full bg-slate-100 overflow-hidden relative">
                  <img
                    key={`${product.id}-${selectedColor}-angle-${activeImageIdx}`}
                    src={currentAngle.url}
                    alt={`${product.title} — ${selectedColor} (${currentAngle.label})`}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImageFallback(e, product.category, product.title, product.subcategory)}
                    style={colorTransform.filter !== 'none' ? { filter: colorTransform.filter } : undefined}
                    className={`w-full h-full object-cover ${currentAngle.frameClass} transition-all duration-300`}
                  />
                  {colorTransform.overlayOpacity > 0 && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none z-[1]"
                      style={{
                        backgroundColor: colorTransform.overlayColor,
                        opacity: colorTransform.overlayOpacity,
                        mixBlendMode: colorTransform.blendMode || 'color'
                      }}
                    />
                  )}

                  {/* Bottom-Left Quick Video Launch Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMediaMode('video');
                      setVideoElapsedMs(0);
                      setIsVideoPlaying(true);
                    }}
                    className="absolute bottom-2.5 left-2.5 bg-black/80 hover:bg-black text-white text-[11px] font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-lg border border-white/20 cursor-pointer transition-transform active:scale-95 z-20"
                  >
                    <Play className="w-3 h-3 fill-pink-500 text-pink-500" />
                    <span>Watch Video (0:12)</span>
                  </button>

                  {/* Bottom-Right Active Angle Indicator */}
                  <div className="absolute bottom-2.5 right-2.5 bg-black/75 backdrop-blur-xs text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow z-20">
                    <span>{currentAngle.label}</span>
                    <span className="text-white/40">•</span>
                    <span className="tabular-nums">{activeImageIdx + 1}/{outfitAngles.length}</span>
                  </div>
                </div>
              )}

              {/* Selected Color Indicator (Top Left) */}
              <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-xs text-white text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow z-20 pointer-events-none">
                <span 
                  className="w-2.5 h-2.5 rounded-full border border-white/60 shrink-0" 
                  style={{ backgroundColor: availableColors.find(c => c.name === selectedColor)?.hex || '#475569' }} 
                />
                <span>Color: {selectedColor}</span>
              </div>

              {/* Floating Side Color Swatch Ribbon */}
              <div 
                className="absolute top-3 right-3 flex flex-col items-center gap-1.5 p-1.5 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200/90 z-20"
                title={productLabels.colorLabel}
              >
                <div className="flex items-center justify-center text-pink-600 mb-0.5" title="Available Colors">
                  <Palette className="w-3.5 h-3.5 text-pink-600" />
                </div>
                {availableColors.map((c) => {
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
                      className={`w-5 h-5 rounded-full transition-all cursor-pointer relative flex items-center justify-center border ${
                        isSelected 
                          ? 'border-pink-600 ring-2 ring-pink-600 ring-offset-2 scale-115 shadow-md z-10' 
                          : 'border-slate-300 hover:scale-110 opacity-85 hover:opacity-100 hover:border-slate-500'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={`Select Color: ${c.name}`}
                    >
                      {isSelected && (
                        <Check className={`w-3 h-3 stroke-[3] ${isLight ? 'text-slate-900' : 'text-white drop-shadow-xs'}`} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Prev / Next Arrows */}
              <button
                type="button"
                onClick={handlePrevImage}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-slate-800 flex items-center justify-center shadow-md transition-all cursor-pointer opacity-90 hover:scale-105 z-20"
                title="Previous view"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleNextImage}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-slate-800 flex items-center justify-center shadow-md transition-all cursor-pointer opacity-90 hover:scale-105 z-20"
                title="Next view"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Amazon / Flipkart Style Multi-View Strip (Front Look + Video + Back + Side + Neckline + Fabric Close-up) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between px-0.5">
                <span className="flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-pink-600" />
                  <span>{productLabels.angleHeading}</span>
                </span>
                <span className="text-slate-400 font-medium">5 Angles + 12s Video</span>
              </div>

              <div className="flex gap-2 justify-start overflow-x-auto pb-1 scrollbar-none">
                {/* Angle 1: Front Look */}
                {outfitAngles[0] && (
                  <button
                    key={`${outfitAngles[0].url}-0`}
                    type="button"
                    onClick={() => {
                      setMediaMode('image');
                      setActiveImageIdx(0);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1 transition-all cursor-pointer shrink-0 ${
                      mediaMode === 'image' && activeImageIdx === 0
                        ? 'border-2 border-pink-600 bg-pink-50/40 shadow-xs'
                        : 'border border-slate-200 hover:border-slate-300 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="relative w-14 h-16 rounded-lg overflow-hidden bg-slate-100">
                      <img
                        src={outfitAngles[0].url}
                        alt={outfitAngles[0].label}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImageFallback(e, product.category, product.title, product.subcategory)}
                        style={colorTransform.filter !== 'none' ? { filter: colorTransform.filter } : undefined}
                        className={`w-full h-full object-cover ${outfitAngles[0].thumbFrameClass}`}
                      />
                      {colorTransform.overlayOpacity > 0 && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            backgroundColor: colorTransform.overlayColor,
                            opacity: colorTransform.overlayOpacity,
                            mixBlendMode: colorTransform.blendMode || 'color'
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-extrabold whitespace-nowrap ${
                        mediaMode === 'image' && activeImageIdx === 0 ? 'text-pink-700' : 'text-slate-600'
                      }`}
                    >
                      {outfitAngles[0].label}
                    </span>
                  </button>
                )}

                {/* Dedicated Color-Synced 12s Product Video Thumbnail */}
                <button
                  type="button"
                  onClick={() => {
                    setMediaMode('video');
                    setVideoElapsedMs(0);
                    setIsVideoPlaying(true);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl p-1 transition-all cursor-pointer shrink-0 ${
                    mediaMode === 'video'
                      ? 'border-2 border-pink-600 bg-pink-50/40 shadow-xs'
                      : 'border border-slate-200 hover:border-slate-300 opacity-85 hover:opacity-100'
                  }`}
                >
                  <div className="relative w-14 h-16 rounded-lg overflow-hidden bg-zinc-900">
                    <img
                      src={outfitAngles[0]?.url || product.image}
                      alt={`${product.title} video`}
                      referrerPolicy="no-referrer"
                      style={colorTransform.filter !== 'none' ? { filter: colorTransform.filter } : undefined}
                      className="w-full h-full object-cover opacity-80"
                    />
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full bg-white/95 text-pink-600 flex items-center justify-center shadow">
                        <Play className="w-3.5 h-3.5 fill-pink-600 ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-bold px-1 rounded tabular-nums">
                      0:12
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-extrabold whitespace-nowrap ${
                      mediaMode === 'video' ? 'text-pink-700' : 'text-slate-600'
                    }`}
                  >
                    Product Video
                  </span>
                </button>

                {/* Remaining 4 Angles (Back Look, Side Look, Neckline & Details, Fabric Close-up) */}
                {outfitAngles.slice(1).map((angle, offset) => {
                  const realIdx = offset + 1;
                  const isActive = mediaMode === 'image' && activeImageIdx === realIdx;
                  return (
                    <button
                      key={`${angle.url}-${realIdx}`}
                      type="button"
                      onClick={() => {
                        setMediaMode('image');
                        setActiveImageIdx(realIdx);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-xl p-1 transition-all cursor-pointer shrink-0 ${
                        isActive
                          ? 'border-2 border-pink-600 bg-pink-50/40 shadow-xs'
                          : 'border border-slate-200 hover:border-slate-300 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="relative w-14 h-16 rounded-lg overflow-hidden bg-slate-100">
                        <img
                          src={angle.url}
                          alt={angle.label}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleImageFallback(e, product.category, product.title, product.subcategory)}
                          style={colorTransform.filter !== 'none' ? { filter: colorTransform.filter } : undefined}
                          className={`w-full h-full object-cover ${angle.thumbFrameClass}`}
                        />
                        {colorTransform.overlayOpacity > 0 && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              backgroundColor: colorTransform.overlayColor,
                              opacity: colorTransform.overlayOpacity,
                              mixBlendMode: colorTransform.blendMode || 'color'
                            }}
                          />
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-extrabold whitespace-nowrap ${
                          isActive ? 'text-pink-700' : 'text-slate-600'
                        }`}
                      >
                        {angle.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pricing & Ratings */}
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>100% Genuine Quality</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                {product.sellerName && !product.sellerName.toLowerCase().includes('cj') ? product.sellerName : 'Luz Global Direct'}
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
              {product.title}
            </h1>

            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-black text-slate-900 font-sans">
                {formatWorldwidePrice(product.price, selectedCurrency)}
              </span>
              {product.originalPrice && (
                <>
                  <span className="text-sm text-slate-400 line-through">
                    {formatWorldwidePrice(product.originalPrice, selectedCurrency)}
                  </span>
                  <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    {product.discountPercent}% off
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-1 flex-wrap">
              {realReviewSummary.count > 0 ? (
                <>
                  <div className="bg-emerald-700 text-white text-xs font-bold px-2 py-0.5 rounded flex items-center gap-1">
                    <span>{(realReviewSummary.avgRating ?? product.rating).toFixed(1)}</span>
                    <Star className="w-3 h-3 fill-white" />
                  </div>
                  <span className="text-xs text-slate-600 font-semibold">
                    {realReviewSummary.count} Verified {realReviewSummary.count === 1 ? 'Review' : 'Reviews'}
                  </span>
                </>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-pink-50 text-pink-700 border border-pink-200">
                  New Arrival
                </span>
              )}
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                product.inStock === false || product.stockCount === 0 || product.stockStatus === 'Out of Stock'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                {product.inStock === false || product.stockCount === 0 || product.stockStatus === 'Out of Stock'
                  ? 'Out of Stock'
                  : 'In Stock'}
              </span>
            </div>
          </div>

          {/* Color Selector (Amazon / Flipkart Style Variant Swatches) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-pink-700" />
                <label className="text-xs font-bold text-slate-800">
                  {productLabels.colorLabel}:
                </label>
              </div>
              <span className="text-xs font-black text-pink-700 bg-pink-50 px-2.5 py-0.5 rounded-full border border-pink-200">
                {selectedColor}
              </span>
            </div>

            <div className="flex gap-2 flex-wrap">
              {availableColors.map((colorItem) => {
                const isSelected = selectedColor === colorItem.name;
                return (
                  <button
                    key={colorItem.name}
                    type="button"
                    onClick={() => handleSelectColor(colorItem.name)}
                    className={`flex items-center gap-2 p-1.5 pr-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected 
                        ? 'border-pink-600 bg-pink-50 text-pink-900 ring-2 ring-pink-500/20 font-bold shadow-2xs' 
                        : 'border-slate-200 hover:border-slate-400 text-slate-700 bg-white'
                    }`}
                  >
                    {colorItem.image ? (
                      (() => {
                        const chipTransform = getOutfitColorTransform(colorItem.name, product);
                        return (
                          <div className="relative w-7 h-8 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                            <img
                              src={colorItem.image}
                              alt={colorItem.name}
                              referrerPolicy="no-referrer"
                              style={chipTransform.filter !== 'none' ? { filter: chipTransform.filter } : undefined}
                              className="w-full h-full object-cover"
                            />
                            {chipTransform.overlayOpacity > 0 && (
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                  backgroundColor: chipTransform.overlayColor,
                                  opacity: chipTransform.overlayOpacity,
                                  mixBlendMode: chipTransform.blendMode || 'color'
                                }}
                              />
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs shrink-0 ml-1"
                        style={{ backgroundColor: colorItem.hex }}
                      />
                    )}
                    <span 
                      className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0" 
                      style={{ backgroundColor: colorItem.hex }}
                    />
                    <span className="text-xs">{colorItem.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-pink-600 ml-0.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">{productLabels.sizeLabel}:</label>
              <span className="text-xs text-pink-700 font-semibold">
                {productLabels.fitHint}
              </span>
            </div>
            <div className="flex gap-2 flex-wrap">
              {sizes.map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-12 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    selectedSize === sz
                      ? 'border-pink-600 bg-pink-50 text-pink-700 font-extrabold shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Delivery & Pincode Checker */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => onChangeAddress?.()}
                className="flex items-center gap-2 text-slate-800 font-bold hover:text-pink-700 transition-colors cursor-pointer text-left min-w-0"
                title="Click to update delivery address"
              >
                <span className="w-7 h-7 rounded-lg bg-pink-50 border border-pink-100 flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4 text-pink-700" />
                </span>
                <span className="truncate">
                  Delivery to:{' '}
                  <strong>
                    {deliveryAddress?.city && deliveryAddress.city !== 'Patna'
                      ? `${deliveryAddress.city} - ${currentPincode || deliveryAddress.pincode || '832108'}`
                      : currentPincode || deliveryAddress?.pincode || '832108'}
                  </strong>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onChangeAddress?.()}
                className="px-2.5 py-1 rounded-lg bg-white border border-pink-200 text-pink-700 font-bold text-xs cursor-pointer hover:bg-pink-50 transition-colors shrink-0 flex items-center gap-1"
              >
                <MapPin className="w-3 h-3" />
                <span>Change</span>
              </button>
            </div>
            {deliveryAddress?.addressLine && !deliveryAddress.addressLine.includes('Main Bazar Road') && (
              <p className="text-[11px] text-slate-600 truncate">
                {deliveryAddress.addressLine}
                {deliveryAddress.state ? `, ${deliveryAddress.state}` : ''}
              </p>
            )}
            <p className="text-xs text-slate-500">
              Standard Delivery: 5-14 Business Days • Tracked shipping &amp; 100% Secure Prepaid Payment.
            </p>
          </div>

          {/* Clean Formatted Product Details (No raw HTML tags, SKUs, or supplier codes) */}
          <BazaarProductDescription 
            description={product.description} 
            fabric={product.fabric}
            category={product.category}
            title={product.title}
          />

          {/* Return & Trust Badges */}
          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="font-semibold text-emerald-900 text-[11px]">7 Days Easy Return & Exchange</span>
            </div>
            <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
              <span className="font-semibold text-indigo-900 text-[11px]">100% Quality Guaranteed</span>
            </div>
          </div>

          {/* Customer Ratings & Reviews Section */}
          <BazaarCustomerReviews product={product} onReviewsLoaded={setRealReviewSummary} />

        </div>

        {/* Sticky Action Footer */}
        <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2.5 z-10 shadow-lg">
          {product.inStock === false || product.stockCount === 0 || product.stockStatus === 'Out of Stock' ? (
            <div className="w-full flex items-center justify-between p-3 bg-rose-50 border border-rose-200 rounded-xl gap-2">
              <div className="min-w-0">
                <span className="text-xs font-black text-rose-800 uppercase tracking-wide flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping"></span>
                  <span>Out of Stock</span>
                </span>
                <span className="text-[11px] text-slate-500 line-clamp-1">
                  This style is currently out of stock. Please check back soon!
                </span>
              </div>
              <button
                type="button"
                disabled
                className="px-4 py-2.5 bg-rose-600 text-white font-extrabold text-xs rounded-xl opacity-75 cursor-not-allowed shrink-0 shadow-xs"
              >
                Out of Stock
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={() => {
                  onAddToCart(product, selectedSize, 0, selectedColor);
                }}
                className="px-4 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-slate-300 shrink-0"
              >
                <ShoppingCart className="w-4 h-4 text-slate-700" />
                <span className="hidden sm:inline">Add to Cart</span>
              </button>

              <button
                onClick={() => {
                  onBuyNow(product, selectedSize, 0, selectedColor);
                }}
                className="flex-1 py-3.5 bg-[#9c27b0] hover:bg-[#8e24aa] text-white font-bold text-base rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                <span className="text-white text-base tracking-tighter">▶▶</span>
                <span className="text-base font-bold">
                  {`Buy Now • ${selectedColor}`}
                </span>
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
