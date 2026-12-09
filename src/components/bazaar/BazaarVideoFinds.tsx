import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Heart,
  Share2,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Check,
  Film
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { getProductDisplayLabels } from '../../utils/productCategory';
import { SupportedCurrency, formatPrice } from '../../utils/currency';

interface BazaarVideoFindsProps {
  products: BazaarProduct[];
  selectedCurrency?: SupportedCurrency;
  onSelectProduct: (product: BazaarProduct, selectedColor?: string) => void;
  onQuickBuy: (product: BazaarProduct, selectedColor?: string) => void;
}

interface ReelClip {
  url: string;
  label: string;
  colorName?: string;
  camPreset: number;
}

interface VideoFeedItem {
  id: string;
  creatorName: string;
  avatar: string;
  caption: string;
  likes: number;
  product: BazaarProduct;
  videoUrl?: string;
  clips: ReelClip[];
  kind: 'shoes' | 'outfit' | 'accessory';
}

const CLIP_DURATION_MS = 3400;

function buildProductClips(prod: BazaarProduct, kind: 'shoes' | 'outfit' | 'accessory'): ReelClip[] {
  const seen = new Set<string>();
  const rawClips: ReelClip[] = [];

  const pushUrl = (url: string | undefined, label: string, colorName?: string) => {
    const clean = typeof url === 'string' ? url.trim() : '';
    if (!clean || clean.startsWith('data:text') || seen.has(clean)) return;
    seen.add(clean);
    rawClips.push({
      url: clean,
      label,
      colorName,
      camPreset: rawClips.length % 4
    });
  };

  // 1. Prioritize color variant images so users see authentic color switches in motion
  if (prod.colorImages && typeof prod.colorImages === 'object') {
    for (const [colorName, imgUrl] of Object.entries(prod.colorImages)) {
      pushUrl(imgUrl, `${colorName} Look`, colorName);
    }
  }

  // 2. Primary cover image & gallery angles
  pushUrl(prod.image, kind === 'shoes' ? 'Signature Profile' : 'Editorial Fit');

  if (Array.isArray(prod.images)) {
    prod.images.forEach((imgUrl, idx) => {
      pushUrl(imgUrl, kind === 'shoes' ? `Angle ${idx + 2}` : `Lookbook Frame ${idx + 2}`);
    });
  }

  if (Array.isArray(prod.images_urls)) {
    prod.images_urls.forEach((imgUrl, idx) => {
      pushUrl(imgUrl, `Studio Detail ${idx + 1}`);
    });
  }

  const capped = rawClips.slice(0, 6);

  // If a product only has 1 or 2 photos, build multi-cut slow-motion framing passes
  // so every single outfit, shirt, tracksuit, or shoe has an active 3+ scene reel.
  if (capped.length === 1) {
    const base = capped[0];
    return [
      { ...base, label: base.label || 'Editorial Fit', camPreset: 0 },
      { ...base, label: kind === 'shoes' ? 'Sole & Silhouette' : 'Runway Silhouette', camPreset: 1 },
      { ...base, label: kind === 'shoes' ? 'Craft & Finish' : 'Fabric & Texture', camPreset: 3 }
    ];
  }

  if (capped.length === 2) {
    return [
      { ...capped[0], camPreset: 0 },
      { ...capped[1], camPreset: 1 },
      { ...capped[0], label: kind === 'shoes' ? 'Detail Focus' : 'Tailored Finish', camPreset: 2 }
    ];
  }

  return capped;
}

export const BazaarVideoFinds: React.FC<BazaarVideoFindsProps> = ({
  products,
  selectedCurrency = 'INR',
  onSelectProduct,
  onQuickBuy
}) => {
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [prevClip, setPrevClip] = useState<ReelClip | null>(null);
  const [clipProgress, setClipProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [videoLoadFailed, setVideoLoadFailed] = useState<Record<string, boolean>>({});
  const [stageTransition, setStageTransition] = useState<'up' | 'down' | null>(null);
  const [playIndicator, setPlayIndicator] = useState<'play' | 'pause' | null>(null);
  const [heartBurst, setHeartBurst] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);
  const lastTapRef = useRef<number>(0);
  const indicatorTimeoutRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);

  const videoItems: VideoFeedItem[] = useMemo(() => {
    return products
      .map((prod, idx) => {
        const labels = getProductDisplayLabels(prod);
        const clips = buildProductClips(prod, labels.kind);
        if (clips.length === 0 && !prod.videoUrl) return null;

        const creators = [
          { name: 'Luz Style Studio', avatar: prod.image || clips[0]?.url || '' },
          {
            name: labels.kind === 'shoes' ? 'Sneaker & Footwear Drop' : 'Global Outfit Lookbook',
            avatar: prod.image || clips[0]?.url || ''
          },
          { name: 'Streetwear & Fit Check', avatar: prod.image || clips[0]?.url || '' },
          { name: 'LUZ Verified Lookbook', avatar: prod.image || clips[0]?.url || '' }
        ];
        const creator = creators[idx % creators.length];
        const item: VideoFeedItem = {
          id: `vf-${prod.id}`,
          creatorName: creator.name,
          avatar: creator.avatar,
          caption: `${prod.title} — ${prod.subcategory || `Imported ${labels.noun}`} • ${prod.fabric || 'Premium Finish'}`,
          likes: 1200 + (idx + 1) * 437,
          product: prod,
          videoUrl: prod.videoUrl,
          clips,
          kind: labels.kind
        };
        return item;
      })
      .filter((item): item is VideoFeedItem => item !== null);
  }, [products]);

  const safeIdx = videoItems.length > 0 ? activeVideoIdx % videoItems.length : 0;
  const currentItem = videoItems[safeIdx] || null;

  // Reset clip index & progress cleanly whenever switching products
  useEffect(() => {
    setActiveClipIdx(0);
    setPrevClip(null);
    setClipProgress(0);
    setIsPlaying(true);
  }, [safeIdx]);

  // Preload active product clips + adjacent products' first frames for zero-lag swipe
  useEffect(() => {
    if (videoItems.length === 0) return;
    const urlsToPreload: string[] = [];
    const cur = videoItems[safeIdx];
    const next = videoItems[(safeIdx + 1) % videoItems.length];
    const prev = videoItems[(safeIdx - 1 + videoItems.length) % videoItems.length];

    cur?.clips.forEach((c) => urlsToPreload.push(c.url));
    next?.clips.slice(0, 2).forEach((c) => urlsToPreload.push(c.url));
    prev?.clips.slice(0, 1).forEach((c) => urlsToPreload.push(c.url));

    urlsToPreload.forEach((url) => {
      if (!url || brokenUrls[url]) return;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
    });
  }, [safeIdx, videoItems, brokenUrls]);

  // Manage soft Web Audio ambient runway pad when unmuted on Lookbook Reels
  useEffect(() => {
    const hasNativeVideo = Boolean(currentItem?.videoUrl && !videoLoadFailed[currentItem.id]);

    if (!isMuted && isPlaying && !hasNativeVideo && currentItem) {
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
          filter.frequency.value = 340;

          // Warm subtle studio chord pad (C3 + G3 + Eb4)
          [130.81, 196.0, 311.13].forEach((freq) => {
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

        const ctx = audioCtxRef.current;
        const gain = audioGainRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        if (gain) {
          gain.gain.setTargetAtTime(0.035, ctx.currentTime, 0.25);
        }
      } catch {
        // Audio context blocked or unsupported; silently keep visual playback running
      }
    } else if (audioCtxRef.current && audioGainRef.current) {
      try {
        audioGainRef.current.gain.setTargetAtTime(0.0001, audioCtxRef.current.currentTime, 0.15);
      } catch {
        // Ignore cleanup noise
      }
    }
  }, [isMuted, isPlaying, currentItem, videoLoadFailed]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        audioGainRef.current = null;
      }
      if (indicatorTimeoutRef.current) {
        window.clearTimeout(indicatorTimeoutRef.current);
      }
    };
  }, []);

  const hasNativeVideo = Boolean(currentItem?.videoUrl && !videoLoadFailed[currentItem.id]);

  // Smooth 60fps progress loop advancing Lookbook Reel scenes automatically
  useEffect(() => {
    if (!currentItem || hasNativeVideo || !isPlaying) return;
    const totalClips = currentItem.clips.length;
    if (totalClips === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = (clipProgress / 100) * CLIP_DURATION_MS;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;
      elapsed += dt;

      if (elapsed >= CLIP_DURATION_MS) {
        elapsed = 0;
        setClipProgress(0);
        setActiveClipIdx((prevIdx) => {
          const nextIdx = (prevIdx + 1) % totalClips;
          setPrevClip(currentItem.clips[prevIdx] || null);
          return nextIdx;
        });
      } else {
        setClipProgress((elapsed / CLIP_DURATION_MS) * 100);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentItem, hasNativeVideo, isPlaying, activeClipIdx]);

  // Keep native HTML5 <video> element play/pause & mute state synced
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !hasNativeVideo) return;
    vid.muted = isMuted;
    if (isPlaying) {
      vid.play().catch(() => {
        // Retry muted autoplay if browser rejected unmuted start
        vid.muted = true;
        setIsMuted(true);
        vid.play().catch(() => {});
      });
    } else {
      vid.pause();
    }
  }, [isPlaying, isMuted, hasNativeVideo, safeIdx]);

  const navigateReel = useCallback(
    (direction: 'next' | 'prev') => {
      if (videoItems.length <= 1) return;
      setStageTransition(direction === 'next' ? 'up' : 'down');
      setActiveVideoIdx((prev) =>
        direction === 'next'
          ? (prev + 1) % videoItems.length
          : (prev - 1 + videoItems.length) % videoItems.length
      );
      window.setTimeout(() => setStageTransition(null), 300);
    },
    [videoItems.length]
  );

  // Keyboard navigation (ArrowUp / ArrowDown / Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        navigateReel('next');
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        navigateReel('prev');
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateReel]);

  const triggerPlayFeedback = (nextState: boolean) => {
    setPlayIndicator(nextState ? 'play' : 'pause');
    if (indicatorTimeoutRef.current) window.clearTimeout(indicatorTimeoutRef.current);
    indicatorTimeoutRef.current = window.setTimeout(() => {
      setPlayIndicator(null);
    }, 550);
  };

  const togglePlayPause = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      triggerPlayFeedback(next);
      return next;
    });
  };

  const handleStageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 260 && currentItem) {
      // Double tap likes the reel cleanly
      setLikedMap((prev) => ({ ...prev, [currentItem.id]: true }));
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 650);
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;
    togglePlayPause();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const deltaY = touchStartYRef.current - endY;
    touchStartYRef.current = null;
    if (Math.abs(deltaY) < 48) return;
    if (deltaY > 0) {
      navigateReel('next');
    } else {
      navigateReel('prev');
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaY) < 24) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 520) return;
    wheelLockRef.current = now;
    if (e.deltaY > 0) {
      navigateReel('next');
    } else {
      navigateReel('prev');
    }
  };

  const handleShare = async () => {
    if (!currentItem) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}#product-${currentItem.product.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: currentItem.product.title,
          text: `${currentItem.product.title} — ${formatPrice(currentItem.product.price, selectedCurrency)} on LUZ Bazaar`,
          url: shareUrl
        });
        return;
      }
    } catch {
      // Fallback to clipboard copy if user dismissed native share or unsupported
    }

    try {
      await navigator.clipboard?.writeText(shareUrl);
      setShareToast('Reel link copied!');
    } catch {
      setShareToast('Ready to share!');
    }
    window.setTimeout(() => setShareToast(null), 2200);
  };

  if (!currentItem) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
        <Sparkles className="w-8 h-8 text-pink-600 mx-auto" />
        <h3 className="text-sm font-black text-slate-900">No Product Reels Available</h3>
        <p className="text-xs text-slate-500">
          Import outfits and shoes first to showcase lookbook reels here.
        </p>
      </div>
    );
  }

  const clips = currentItem.clips;
  const activeClip = clips[activeClipIdx % Math.max(clips.length, 1)] || clips[0];
  const isLiked = Boolean(likedMap[currentItem.id]);
  const objectPositionClass =
    currentItem.kind === 'shoes' ? 'object-center' : 'object-[50%_20%]';

  return (
    <div className="max-w-md mx-auto space-y-2">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        className={`h-[calc(100vh-145px)] min-h-[540px] max-h-[820px] bg-zinc-950 rounded-2xl overflow-hidden relative shadow-2xl flex flex-col justify-between select-none touch-pan-x ${
          stageTransition === 'up'
            ? 'reel-enter-up'
            : stageTransition === 'down'
              ? 'reel-enter-down'
              : ''
        }`}
      >
        {/* Full-Bleed Video / Luxury Lookbook Stage */}
        <div
          onClick={handleStageTap}
          role="button"
          tabIndex={0}
          aria-label={isPlaying ? 'Pause product reel' : 'Play product reel'}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              togglePlayPause();
            }
          }}
          className="absolute inset-0 bg-zinc-950 cursor-pointer overflow-hidden"
        >
          {/* Warm Studio Ambient Rim Lighting */}
          <div
            aria-hidden="true"
            className="reel-studio-glow absolute -inset-10 bg-[radial-gradient(circle_at_30%_20%,rgba(255,244,229,0.22),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(236,72,153,0.12),transparent_50%)] pointer-events-none z-[1]"
          />

          {hasNativeVideo && currentItem.videoUrl ? (
            <video
              ref={videoRef}
              key={`${currentItem.id}-video`}
              src={currentItem.videoUrl}
              poster={activeClip?.url}
              autoPlay
              loop
              muted={isMuted}
              playsInline
              onTimeUpdate={(e) => {
                const vid = e.currentTarget;
                if (vid.duration && Number.isFinite(vid.duration)) {
                  setClipProgress((vid.currentTime / vid.duration) * 100);
                }
              }}
              onError={() =>
                setVideoLoadFailed((prev) => ({ ...prev, [currentItem.id]: true }))
              }
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              {/* Soft Crossfade Outgoing Clip Buffer */}
              {prevClip && !brokenUrls[prevClip.url] && (
                <img
                  src={prevClip.url}
                  alt=""
                  referrerPolicy="no-referrer"
                  aria-hidden="true"
                  className={`absolute inset-0 w-full h-full object-cover ${objectPositionClass} opacity-60 transition-opacity duration-500`}
                />
              )}

              {/* Active Slow-Motion Camera Choreography Clip */}
              {activeClip && !brokenUrls[activeClip.url] ? (
                <img
                  key={`${currentItem.id}-${activeClipIdx}-${activeClip.url}`}
                  src={activeClip.url}
                  alt={`${currentItem.product.title} — ${activeClip.label}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenUrls((prev) => ({ ...prev, [activeClip.url]: true }))
                  }
                  className={`relative w-full h-full object-cover ${objectPositionClass} reel-cam-${activeClip.camPreset} ${
                    !isPlaying ? 'reel-paused' : ''
                  } transition-opacity duration-500`}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-slate-900 text-zinc-300 px-8 text-center">
                  <Film className="w-10 h-10 text-pink-500 mb-3 opacity-80" />
                  <p className="text-sm font-bold text-white line-clamp-2">
                    {currentItem.product.title}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    {currentItem.product.subcategory}
                  </p>
                </div>
              )}
            </>
          )}

          {/* Measured Editorial Contrast Scrims (Top + Bottom Legibility) */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/90 pointer-events-none z-[2]" />

          {/* Center Play / Pause Brief Feedback */}
          {playIndicator && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-2xl animate-scaleUp">
                {playIndicator === 'play' ? (
                  <Play className="w-7 h-7 fill-white ml-0.5" />
                ) : (
                  <Pause className="w-7 h-7 fill-white" />
                )}
              </div>
            </div>
          )}

          {/* Persistent Subtle Center Play Button Only When Paused */}
          {!isPlaying && !playIndicator && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-2xl">
                <Play className="w-7 h-7 fill-white ml-0.5" />
              </div>
            </div>
          )}

          {/* Double-Tap Heart Burst */}
          {heartBurst && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <Heart className="w-20 h-20 fill-rose-500 text-rose-500 drop-shadow-2xl animate-scaleUp" />
            </div>
          )}
        </div>

        {/* Top Reels Progress Bars & Controls */}
        <div className="relative z-10 px-3.5 pt-3 pb-2 space-y-2.5 text-white pointer-events-none">
          {/* Segmented Reels Progress Bar */}
          {!hasNativeVideo ? (
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {clips.map((clip, i) => {
                const widthPct =
                  i < activeClipIdx
                    ? 100
                    : i === activeClipIdx
                      ? Math.min(100, Math.max(0, clipProgress))
                      : 0;
                return (
                  <button
                    key={`${currentItem.id}-bar-${i}`}
                    type="button"
                    aria-label={`View scene ${i + 1}: ${clip.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPrevClip(activeClip);
                      setActiveClipIdx(i);
                      setClipProgress(0);
                    }}
                    className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden cursor-pointer py-1 -my-1 bg-clip-content"
                  >
                    <div
                      className="h-full bg-white rounded-full transition-none"
                      style={{ width: `${widthPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="w-full h-1 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full bg-white rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, clipProgress))}%` }}
              />
            </div>
          )}

          {/* Top Bar Meta + Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-extrabold text-xs uppercase tracking-wider text-white drop-shadow">
                Video Finds Live
              </span>
              <span className="text-white/60 text-xs" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] font-semibold text-white/85 tabular-nums whitespace-nowrap">
                {safeIdx + 1} / {videoItems.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlayPause();
                }}
                aria-label={isPlaying ? 'Pause reel' : 'Play reel'}
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Share Toast Banner */}
        {shareToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-black/80 backdrop-blur-md text-white text-xs font-semibold px-3.5 py-1.5 rounded-full border border-white/20 flex items-center gap-1.5 shadow-lg pointer-events-none animate-fadeIn">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{shareToast}</span>
          </div>
        )}

        {/* Right Floating Actions (Heart, Share, Prev, Next) */}
        <div className="relative z-10 self-end mr-3 flex flex-col items-center gap-3.5 my-auto text-white">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLikedMap((prev) => ({
                ...prev,
                [currentItem.id]: !prev[currentItem.id]
              }));
            }}
            aria-label="Like product reel"
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center border border-white/20 group-hover:scale-105 transition-transform">
              <Heart
                className={`w-5 h-5 ${
                  isLiked ? 'fill-rose-500 text-rose-500' : 'text-white'
                }`}
              />
            </div>
            <span className="text-[11px] font-bold tabular-nums drop-shadow">
              {(currentItem.likes + (isLiked ? 1 : 0)).toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleShare();
            }}
            aria-label="Share product reel"
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center border border-white/20 group-hover:scale-105 transition-transform">
              <Share2 className="w-5 h-5 text-white" />
            </div>
            <span className="text-[11px] font-bold drop-shadow">Share</span>
          </button>

          {videoItems.length > 1 && (
            <div className="flex flex-col items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigateReel('prev');
                }}
                aria-label="Previous product video"
                className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center border border-white/25 text-white transition-transform active:scale-95 cursor-pointer"
              >
                <ChevronUp className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigateReel('next');
                }}
                aria-label="Next product video"
                className="px-2.5 py-1.5 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-full text-[11px] font-bold text-white border border-white/30 flex items-center gap-0.5 transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Product Overlay Card & Creator Caption */}
        <div className="relative z-10 p-4 space-y-3">
          {/* Creator Info & Scene Label */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={currentItem.avatar}
                  alt={currentItem.creatorName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full border border-white object-cover shrink-0 bg-zinc-800"
                />
                <span className="font-extrabold text-xs text-white truncate drop-shadow">
                  @{currentItem.creatorName}
                </span>
              </div>
              {activeClip?.label && !hasNativeVideo && (
                <span className="text-[11px] font-semibold text-white/90 shrink-0 drop-shadow">
                  {activeClip.label}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-100 line-clamp-2 leading-relaxed drop-shadow">
              {currentItem.caption}
            </p>
          </div>

          {/* Product Direct Buy Card */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-2.5 flex items-center justify-between gap-3 shadow-xl border border-white/40">
            <button
              type="button"
              onClick={() => onSelectProduct(currentItem.product, activeClip?.colorName)}
              className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer group"
            >
              <img
                src={activeClip?.url || currentItem.product.image}
                alt={currentItem.product.title}
                referrerPolicy="no-referrer"
                className="w-12 h-14 object-cover rounded-xl border border-slate-200 shrink-0 group-hover:scale-[1.03] transition-transform"
              />

              <div className="flex-1 min-w-0">
                <h5 className="text-xs font-bold text-slate-900 truncate group-hover:text-pink-700 transition-colors">
                  {currentItem.product.title}
                </h5>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-sm font-black text-slate-900 tabular-nums">
                    {formatPrice(currentItem.product.price, selectedCurrency)}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-bold">
                    Free Delivery
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onQuickBuy(currentItem.product, activeClip?.colorName)}
              className="px-4 py-2.5 bg-pink-700 hover:bg-pink-800 text-white text-xs font-black rounded-xl shadow-md cursor-pointer shrink-0 transition-transform active:scale-95 whitespace-nowrap"
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-500">
        Swipe up or tap Next to explore all {videoItems.length} product reels · Tap video to pause
      </p>
    </div>
  );
};
