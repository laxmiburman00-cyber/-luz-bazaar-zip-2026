import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Heart,
  ShoppingCart,
  Camera,
  MapPin,
  User,
  ChevronRight,
  ChevronDown,
  X,
  TrendingUp,
  Mic,
  MicOff,
  AlertCircle
} from 'lucide-react';
import { UserProfile } from '../../types';
import { SupportedCurrency, CURRENCY_CONFIGS, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { BazaarProduct } from '../../data/bazaarProducts';
import { searchBazaarProducts } from '../../utils/bazaarSearch';
import { handleImageFallback } from '../../utils/imageFallback';
import type { BazaarTab } from './BazaarBottomNav';

interface BazaarHeaderProps {
  user: UserProfile;
  cartCount: number;
  wishlistCount: number;
  currentPincode: string;
  currentCity: string;
  currentCountry?: string;
  selectedCurrency?: SupportedCurrency;
  onCurrencyChange?: (curr: SupportedCurrency) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenAuth: () => void;
  onOpenPincodeModal: () => void;
  onOpenCustomerCare: () => void;
  onOpenReferModal: () => void;
  onOpenBankSettlement?: () => void;
  onOpenFast2SmsStatus?: () => void;
  onOpenCJDropship?: () => void;
  onCameraSearchClick?: () => void;
  isFirebaseConnected?: boolean;
  products?: BazaarProduct[];
  onSelectProduct?: (product: BazaarProduct) => void;
  activeTab?: BazaarTab;
  onSelectTab?: (tab: BazaarTab) => void;
  orderCount?: number;
}

const POPULAR_SEARCH_CHIPS = [
  'Casual Shirts',
  'T-Shirts',
  'Hoodies & Sweats',
  'Dresses & Gowns',
  'Jackets & Coats',
  'Jeans',
  'Tops & Tunics',
  'Shoes & Sneakers',
  'Activewear & Fitness',
  'Co-ord Sets & Tracksuits'
];

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapVoiceRecognitionError(errorCode?: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Please allow microphone access in your browser settings to use voice search.';
    case 'audio-capture':
      return 'No microphone was detected on your device. Please connect or enable a microphone and try again.';
    case 'no-speech':
      return "Didn't catch any speech. Tap the microphone and speak clearly (e.g., shirts, jeans, t-shirts, shoes).";
    case 'network':
      return 'Voice recognition could not connect. Please check your internet connection and try again.';
    case 'language-not-supported':
      return 'Voice recognition language is not supported on this browser.';
    default:
      return 'Could not complete voice search. Please try again or type your search above.';
  }
}

export const BazaarHeader: React.FC<BazaarHeaderProps> = ({
  user,
  cartCount,
  wishlistCount,
  currentPincode,
  currentCity,
  currentCountry = 'India',
  selectedCurrency = 'INR',
  onCurrencyChange,
  searchQuery,
  setSearchQuery,
  onOpenCart,
  onOpenWishlist,
  onOpenAuth,
  onOpenPincodeModal,
  onOpenCustomerCare,
  onOpenReferModal,
  onCameraSearchClick,
  products = [],
  onSelectProduct,
  activeTab,
  onSelectTab,
  orderCount = 0
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isCurrencyDropdownOpen, setIsCurrencyDropdownOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const currencyRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const hasSpeechResultRef = useRef(false);
  const userStoppedVoiceRef = useRef(false);

  const activeCurrencyConfig = CURRENCY_CONFIGS[selectedCurrency] || CURRENCY_CONFIGS.INR;
  const isLoggedIn = Boolean(
    user.id &&
    user.id !== 'CUST-NEW' &&
    user.id !== 'CUST-GUEST' &&
    user.id !== 'CUST-SHOPPER' &&
    !user.id.startsWith('usr_luz_pro') &&
    (
      user.isVerified ||
      (user.phone && user.phone.replace(/\D/g, '').length >= 8 && user.phone !== '9876543210') ||
      (user.email && user.email !== 'investor.pro@coinflow.in' && !user.email.includes('guest'))
    )
  );

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatar]);

  // Cleanup active speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        userStoppedVoiceRef.current = true;
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  // Close search drawer / currency menu on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setIsSearchFocused(false);
        if (!searchQuery.trim() && !isListening) {
          setIsSearchOpen(false);
        }
      }
      if (currencyRef.current && !currencyRef.current.contains(target)) {
        setIsCurrencyDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [searchQuery, isListening]);

  // Focus search input when expanded via Search icon
  useEffect(() => {
    if (isSearchOpen && !isListening) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isSearchOpen, isListening]);

  const stopVoiceSearch = () => {
    userStoppedVoiceRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    setIsListening(false);
    setVoiceInterim('');
  };

  const handleToggleVoiceSearch = () => {
    setIsSearchOpen(true);

    if (isListening) {
      stopVoiceSearch();
      return;
    }

    setVoiceError(null);
    setVoiceInterim('');
    hasSpeechResultRef.current = false;
    userStoppedVoiceRef.current = false;

    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      setVoiceError('Voice search is not supported in this browser. Please try Chrome, Edge, or Safari, or type your outfit search above.');
      return;
    }

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setVoiceError('Voice search requires a secure HTTPS connection to access your microphone.');
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore prior instance abort
      }
      recognitionRef.current = null;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
        setIsSearchOpen(true);
      };

      recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const piece = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalTranscript += piece;
          } else {
            interimTranscript += piece;
          }
        }

        const rawText = (finalTranscript || interimTranscript).trim();
        const cleanedText = rawText.replace(/[.,!?;:]+$/g, '').trim();

        if (cleanedText) {
          hasSpeechResultRef.current = true;
          setSearchQuery(cleanedText);
          setVoiceInterim(cleanedText);
          setIsSearchOpen(true);
          if (activeTab && activeTab !== 'home') {
            onSelectTab?.('home');
          }
        }

        if (finalTranscript.trim()) {
          setIsSearchFocused(false);
          setVoiceInterim('');
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setVoiceInterim('');
        if (event.error === 'aborted' && userStoppedVoiceRef.current) {
          return;
        }
        setVoiceError(mapVoiceRecognitionError(event.error));
      };

      recognition.onend = () => {
        setIsListening(false);
        setVoiceInterim('');
        recognitionRef.current = null;
        if (hasSpeechResultRef.current) {
          setIsSearchFocused(false);
          if (activeTab && activeTab !== 'home') {
            onSelectTab?.('home');
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setVoiceInterim('');
      recognitionRef.current = null;
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'SecurityError') {
        setVoiceError(mapVoiceRecognitionError('not-allowed'));
      } else {
        setVoiceError('Unable to start microphone listening. Please check microphone permissions and try again.');
      }
    }
  };

  const matchingProducts = React.useMemo(() => {
    if (!searchQuery.trim() || products.length === 0) return [];
    return searchBazaarProducts(products, searchQuery).slice(0, 5);
  }, [products, searchQuery]);

  const showSearchPanel = isSearchOpen || Boolean(searchQuery.trim()) || isListening || Boolean(voiceError);

  return (
    <>
      <header className="sticky top-0 z-40" ref={searchContainerRef}>
        {/* Primary Luxury Soft-Light-Blue Header Banner */}
        <div
          className="relative overflow-hidden border-t border-white/30 border-b border-white/40 shadow-[0_8px_28px_-10px_rgba(32,124,189,0.28)]"
          style={{
            background: 'linear-gradient(118deg, #62BBF4 0%, #7ACBFD 50%, #96DAFD 100%)'
          }}
        >
          {/* Subtle atmospheric sunlit sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 20% 0%, rgba(255, 255, 255, 0.32) 0%, transparent 60%), radial-gradient(ellipse at 85% 100%, rgba(255, 232, 102, 0.14) 0%, transparent 52%)'
            }}
          />

          <div className="relative max-w-7xl mx-auto px-3 sm:px-8 py-3.5 sm:py-5 flex items-center justify-between gap-2 sm:gap-4">
            {/* Left / Brand Banner Lockup */}
            <button
              type="button"
              onClick={() => {
                stopVoiceSearch();
                setVoiceError(null);
                setSearchQuery('');
                setIsSearchOpen(false);
                setIsSearchFocused(false);
                onSelectTab?.('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE64D] rounded-lg px-1 -mx-1 py-0.5 cursor-pointer"
              aria-label="LUZ BAZAAR World Market Place Home"
            >
              <div className="flex items-baseline gap-1.5 sm:gap-2.5 leading-none">
                <span className="font-luxury text-[17px] min-[380px]:text-[20px] sm:text-[32px] md:text-[36px] font-bold tracking-[0.08em] sm:tracking-[0.18em] text-white uppercase [text-shadow:0_2px_12px_rgba(10,74,128,0.24)] whitespace-nowrap">
                  LUZ
                </span>
                <span className="font-luxury text-[17px] min-[380px]:text-[20px] sm:text-[32px] md:text-[36px] font-bold tracking-[0.08em] sm:tracking-[0.18em] text-[#FFE64D] uppercase [text-shadow:0_2px_12px_rgba(10,74,128,0.26)] whitespace-nowrap">
                  BAZAAR
                </span>
              </div>

              <div
                aria-hidden="true"
                className="w-10 sm:w-20 h-[1.5px] bg-gradient-to-r from-[#FFE64D] via-white/90 to-transparent mt-1 sm:mt-1.5 mb-1 sm:mb-1.5 transition-all duration-200 group-hover:w-20 sm:group-hover:w-28"
              />

              <span className="block text-[8px] min-[380px]:text-[9px] sm:text-[11px] font-semibold tracking-[0.16em] min-[380px]:tracking-[0.22em] sm:tracking-[0.38em] text-white uppercase leading-none [text-shadow:0_1px_6px_rgba(10,74,128,0.20)] whitespace-nowrap">
                WORLD MARKET PLACE
              </span>
            </button>

            {/* Right / Essential Minimal Action Icons */}
            <nav
              aria-label="Store quick actions"
              className="flex items-center gap-0.5 sm:gap-2.5 shrink-0"
            >
              {/* 1. Search Icon */}
              <button
                type="button"
                onClick={() => {
                  const next = !showSearchPanel;
                  if (!next) {
                    stopVoiceSearch();
                    setVoiceError(null);
                  }
                  setIsSearchOpen(next);
                  setIsSearchFocused(next);
                }}
                aria-label="Search marketplace"
                aria-expanded={showSearchPanel}
                title="Search"
                className={`relative w-9 h-9 min-[360px]:w-10 min-[360px]:h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE64D] ${
                  showSearchPanel
                    ? 'bg-white/25 text-[#FFE64D]'
                    : 'text-white hover:text-[#FFE64D] hover:bg-white/15'
                }`}
              >
                <Search className="w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] [filter:drop-shadow(0_1px_4px_rgba(10,74,128,0.22))]" strokeWidth={1.4} />
              </button>

              {/* 2. Wishlist (Heart) Icon */}
              <button
                type="button"
                onClick={onOpenWishlist}
                aria-label={`Wishlist (${wishlistCount} items)`}
                title="Wishlist"
                className="relative w-9 h-9 min-[360px]:w-10 min-[360px]:h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[#FFE64D] hover:text-white hover:bg-white/15 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE64D]"
              >
                <Heart
                  className="w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] [filter:drop-shadow(0_1px_4px_rgba(10,74,128,0.22))]"
                  strokeWidth={1.4}
                  fill={wishlistCount > 0 ? 'rgba(255, 230, 77, 0.25)' : 'none'}
                />
                {wishlistCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-white text-[#0D5694] text-[9px] font-bold tabular-nums flex items-center justify-center shadow-xs">
                    {wishlistCount}
                  </span>
                )}
              </button>

              {/* 3. Shopping Cart Icon */}
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Shopping Cart (${cartCount} items)`}
                title="Shopping Cart"
                className="relative w-9 h-9 min-[360px]:w-10 min-[360px]:h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white hover:text-[#FFE64D] hover:bg-white/15 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE64D]"
              >
                <ShoppingCart className="w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] [filter:drop-shadow(0_1px_4px_rgba(10,74,128,0.22))]" strokeWidth={1.4} />
                {cartCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[#FFE64D] text-[#0B4678] text-[9px] font-extrabold tabular-nums flex items-center justify-center shadow-xs">
                    {cartCount}
                  </span>
                )}
              </button>

              {/* 4. User Profile / Login Icon */}
              <button
                type="button"
                onClick={onOpenAuth}
                aria-label={isLoggedIn ? `Account: ${user.name}` : 'Login / Sign Up'}
                title={isLoggedIn ? `Account: ${user.name}` : 'Login / Sign Up'}
                className="relative w-9 h-9 min-[360px]:w-10 min-[360px]:h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[#FFE64D] hover:text-white hover:bg-white/15 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE64D]"
              >
                {isLoggedIn && user.avatar && !avatarFailed ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover border border-white/80 shadow-xs"
                  />
                ) : (
                  <User className="w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] [filter:drop-shadow(0_1px_4px_rgba(10,74,128,0.22))]" strokeWidth={1.4} />
                )}
              </button>
            </nav>
          </div>
        </div>

        {/* Collapsible Luxury Search Drawer (Opens on Search Icon Click or Active Query) */}
        {showSearchPanel && (
          <div className="bg-white/95 backdrop-blur-md border-b border-sky-100 shadow-lg animate-fadeIn">
            <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3">
              <div className="relative">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-sky-500 absolute left-3.5 pointer-events-none" strokeWidth={1.75} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      if (voiceError) setVoiceError(null);
                      setSearchQuery(e.target.value);
                    }}
                    onFocus={() => setIsSearchFocused(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setIsSearchFocused(false);
                        if (activeTab && activeTab !== 'home') {
                          onSelectTab?.('home');
                        }
                      } else if (e.key === 'Escape') {
                        stopVoiceSearch();
                        setIsSearchFocused(false);
                        setIsSearchOpen(false);
                      }
                    }}
                    placeholder="Search shirts, jeans, t-shirts, shoes, or tap mic..."
                    className="w-full bg-sky-50/60 border border-sky-200/80 focus:border-sky-400 focus:bg-white rounded-xl pl-10 pr-36 sm:pr-40 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-300/40 transition-all"
                  />
                  <div className="absolute right-2.5 flex items-center gap-1.5 text-slate-400">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setVoiceError(null);
                          setSearchQuery('');
                          setIsSearchFocused(true);
                          searchInputRef.current?.focus();
                        }}
                        className="hover:text-slate-700 cursor-pointer p-1 rounded-full hover:bg-slate-100 transition-colors"
                        title="Clear Search"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleToggleVoiceSearch}
                      aria-label={isListening ? 'Stop voice search' : 'Search by voice'}
                      aria-pressed={isListening}
                      title={isListening ? 'Stop listening' : 'Voice search (shirts, jeans, t-shirts, shoes)'}
                      className={`p-1.5 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        isListening
                          ? 'bg-rose-500 text-white shadow-sm ring-4 ring-rose-500/20 animate-pulse'
                          : 'text-sky-600 hover:text-sky-800 hover:bg-sky-100/80'
                      }`}
                    >
                      <Mic className="w-4 h-4" strokeWidth={1.85} />
                    </button>
                    {onCameraSearchClick && (
                      <button
                        type="button"
                        onClick={onCameraSearchClick}
                        className="hover:text-sky-600 cursor-pointer p-1 rounded-full hover:bg-sky-50 transition-colors"
                        title="Search by Photo"
                        aria-label="Search by Photo"
                      >
                        <Camera className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        stopVoiceSearch();
                        setVoiceError(null);
                        setIsSearchFocused(false);
                        setIsSearchOpen(false);
                      }}
                      className="text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer pl-1"
                    >
                      Done
                    </button>
                  </div>
                </div>

                {/* Live Voice Listening Indicator */}
                {isListening && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-2 bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 animate-fadeIn"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-sky-950 truncate">
                          Listening... Speak outfit name
                        </p>
                        <p className="text-[11px] text-sky-700 truncate">
                          {voiceInterim
                            ? `“${voiceInterim}”`
                            : 'Try “casual shirts”, “blue jeans”, “t-shirts”, or “shoes”'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={stopVoiceSearch}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-xs font-semibold text-slate-700 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>
                )}

                {/* Graceful Voice Permission / Browser Error Banner */}
                {voiceError && !isListening && (
                  <div
                    role="alert"
                    className="mt-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2 text-xs flex items-start justify-between gap-2.5 animate-fadeIn"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {voiceError.toLowerCase().includes('permission') ? (
                        <MicOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <span className="leading-relaxed">{voiceError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVoiceError(null)}
                      aria-label="Dismiss voice search error"
                      className="text-amber-700 hover:text-amber-950 p-0.5 rounded cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Smart Suggestions & Instant Product Matches */}
                {isSearchFocused && (
                  <div className="mt-2 bg-white rounded-xl shadow-xl border border-sky-100 overflow-hidden divide-y divide-slate-100">
                    <div className="p-3 bg-sky-50/40">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-sky-900/70 tracking-wide flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5 text-sky-600" />
                          Popular Searches
                        </span>
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setIsSearchFocused(false)}
                            className="text-[11px] text-sky-700 font-semibold hover:underline cursor-pointer"
                          >
                            Close
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {POPULAR_SEARCH_CHIPS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              stopVoiceSearch();
                              setVoiceError(null);
                              setSearchQuery(chip);
                              setIsSearchFocused(false);
                              if (activeTab && activeTab !== 'home') {
                                onSelectTab?.('home');
                              }
                            }}
                            className="px-2.5 py-1 rounded-md bg-white border border-sky-200/80 text-xs font-medium text-slate-700 hover:border-sky-400 hover:text-sky-800 hover:bg-sky-50 transition-colors cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>

                    {searchQuery.trim() && (
                      <div className="p-2 max-h-72 overflow-y-auto">
                        <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 flex items-center justify-between">
                          <span>Instant Matches</span>
                          <span className="text-sky-700 font-bold tabular-nums">{matchingProducts.length} shown</span>
                        </div>
                        {matchingProducts.length > 0 ? (
                          <div className="divide-y divide-slate-100">
                            {matchingProducts.map((p) => (
                              <div
                                key={p.id}
                                onClick={() => {
                                  if (onSelectProduct) {
                                    onSelectProduct(p);
                                  } else {
                                    setSearchQuery(p.title);
                                  }
                                  setIsSearchFocused(false);
                                }}
                                className="flex items-center gap-3 p-2 hover:bg-sky-50/60 rounded-lg cursor-pointer transition-colors group"
                              >
                                <div className="w-11 h-13 rounded-md bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                                  <img
                                    src={p.image}
                                    alt={p.title}
                                    referrerPolicy="no-referrer"
                                    onError={(e) => handleImageFallback(e, p.category, p.image)}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-slate-800 truncate group-hover:text-sky-800">
                                    {p.title}
                                  </p>
                                  <div className="flex items-center gap-2 mt-0.5 text-xs tabular-nums">
                                    <span className="font-bold text-slate-900">
                                      {formatWorldwidePrice(p.price, selectedCurrency)}
                                    </span>
                                    {p.originalPrice && p.originalPrice > p.price && (
                                      <span className="text-[11px] text-slate-400 line-through">
                                        {formatWorldwidePrice(p.originalPrice, selectedCurrency)}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-400 truncate block">
                                    {p.subcategory || p.category}
                                  </span>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-sky-600 shrink-0" />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-4 text-center text-xs text-slate-500">
                            Press enter to search &ldquo;<strong>{searchQuery}</strong>&rdquo;
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Subtle Non-Sticky Storefront Utility Bar */}
      <div className="bg-[#F3FAFF] border-b border-sky-100/90 text-xs text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenPincodeModal}
            className="flex items-center gap-1.5 text-left hover:text-sky-800 transition-colors cursor-pointer min-w-0"
          >
            <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" strokeWidth={1.6} />
            <span className="truncate">
              {currentCity?.trim() || currentPincode?.trim() ? (
                <>
                  Delivering to{' '}
                  <strong className="font-semibold text-slate-800">
                    {[currentCity?.trim(), currentCountry?.trim()].filter(Boolean).join(', ')}
                    {currentPincode?.trim() ? ` - ${currentPincode.trim()}` : ''}
                  </strong>
                </>
              ) : (
                <>
                  Delivering to <strong className="font-semibold text-slate-800">{currentCountry || 'India'}</strong> ·{' '}
                  <span className="text-sky-700 font-semibold">Set Address</span>
                </>
              )}
            </span>
          </button>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-[11px]">
            {/* Currency Switcher */}
            <div className="relative" ref={currencyRef}>
              <button
                type="button"
                onClick={() => setIsCurrencyDropdownOpen(!isCurrencyDropdownOpen)}
                className="flex items-center gap-1 font-medium text-slate-700 hover:text-sky-800 cursor-pointer whitespace-nowrap"
                title="Change Global Currency"
              >
                <span>{activeCurrencyConfig.flag}</span>
                <span>{activeCurrencyConfig.code} ({activeCurrencyConfig.symbol})</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {isCurrencyDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-sky-100 py-1.5 z-50 text-slate-800 animate-fadeIn">
                  <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 border-b border-slate-100">
                    Select Currency
                  </div>
                  {(Object.keys(CURRENCY_CONFIGS) as SupportedCurrency[]).map((c) => {
                    const cfg = CURRENCY_CONFIGS[c];
                    const isSel = selectedCurrency === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          onCurrencyChange?.(c);
                          setIsCurrencyDropdownOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-sky-50 transition-colors cursor-pointer ${
                          isSel ? 'bg-sky-50 text-sky-800 font-semibold' : ''
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>{cfg.flag}</span>
                          <span>{cfg.name}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">{cfg.code}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <span aria-hidden="true" className="text-sky-200 hidden sm:inline">·</span>

            <button
              type="button"
              onClick={onOpenCustomerCare}
              className="hidden sm:inline font-medium text-slate-600 hover:text-sky-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Support
            </button>

            <span aria-hidden="true" className="text-sky-200 hidden sm:inline">·</span>

            <button
              type="button"
              onClick={onOpenReferModal}
              className="hidden sm:inline font-medium text-slate-600 hover:text-sky-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Refer &amp; Earn
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
