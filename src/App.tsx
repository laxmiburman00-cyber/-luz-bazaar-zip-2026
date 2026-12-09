import React, { useState, useEffect, useRef } from 'react';
import { UserProfile } from './types';

import { BazaarHeader } from './components/bazaar/BazaarHeader';
import { BazaarBottomNav, BazaarTab } from './components/bazaar/BazaarBottomNav';
import { BazaarHomeView } from './components/bazaar/BazaarHomeView';
import { BazaarCategoriesView } from './components/bazaar/BazaarCategoriesView';
import { BazaarMallView } from './components/bazaar/BazaarMallView';
import { BazaarVideoFinds } from './components/bazaar/BazaarVideoFinds';
import { BazaarOrdersView } from './components/bazaar/BazaarOrdersView';
import { BazaarCartDrawer, CartItem as BazaarCartItem } from './components/bazaar/BazaarCartDrawer';
import { BazaarAuthModal } from './components/bazaar/BazaarAuthModal';
import { BazaarMarketingAuth } from './components/bazaar/BazaarMarketingAuth';
import { BazaarCustomerCareModal } from './components/bazaar/BazaarCustomerCareModal';
import { getDefaultSizeForProduct, getProductDisplayLabels } from './utils/productCategory';
import { getDefaultColorForProduct, normalizeProductColorVariants } from './utils/productColors';
import { BazaarProductDetailModal } from './components/bazaar/BazaarProductDetailModal';
import { BazaarAddressModal, WorldwideAddress } from './components/bazaar/BazaarAddressModal';
import { BazaarReferModal } from './components/bazaar/BazaarReferModal';
import { BazaarQuickCheckoutModal } from './components/bazaar/BazaarQuickCheckoutModal';
import { BazaarOrderSuccessModal } from './components/bazaar/BazaarOrderSuccessModal';
import { BazaarOrderTrackModal } from './components/bazaar/BazaarOrderTrackModal';
import { BazaarDropshipBankSettlementModal } from './components/bazaar/BazaarDropshipBankSettlementModal';
import { BazaarFast2SmsStatusModal } from './components/bazaar/BazaarFast2SmsStatusModal';
import { BazaarCJDropshipModal } from './components/bazaar/BazaarCJDropshipModal';
import { AdminPanel, AdminTabId } from './components/admin/AdminPanel';
import { BAZAAR_PRODUCTS, CJ_MEN_LEATHER_JACKET, BazaarProduct, OrderItem as BazaarOrderItem } from './data/bazaarProducts';
import {
  auth,
  logOut,
  onAuthStateChanged,
  ensureFirebaseConnected,
  consumeGoogleRedirectResult,
  isRealAuthenticatedFirebaseUser,
  getStoredActiveSession,
  persistLocalActiveSession,
  getCurrentAuthenticatedUserId,
  getFirebaseAuthHeaders,
  sanitizeUserEmail,
  registerAccountInDatabase
} from './firebase';
import {
  SupportedCurrency,
  createOrderInFirestore,
  subscribeToUserOrders,
  syncCartToFirestore,
  fetchCartFromFirestore,
  subscribeToUserCart,
  fetchUserProfileFromFirestore,
  saveUserProfileToFirestore,
  updateOrderStatusInFirestore,
  updateOrderNotesInFirestore,
  clearLegacySharedOrdersCache,
  loadUserOrdersFromCache,
  saveUserOrdersToCache,
  clearLegacySharedCartCache,
  loadUserCartFromCache,
  saveUserCartToCache
} from './utils/firestoreShopping';
import {
  clearStoredDevAdminKey,
  getStoredDevAdminKey,
  setStoredDevAdminKey,
  verifyDeveloperAdminAccess
} from './utils/adminAuthFetch';

const INITIAL_GUEST_USER: UserProfile = {
  id: '',
  name: '',
  email: '',
  phone: '',
  avatar: '',
  country: 'India',
  role: 'shopper',
  isVerified: false,
  createdAt: new Date().toISOString()
};

function readLocalStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function isDeveloperOnlyHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (host.startsWith('ais-dev-')) return true;
  return false;
}

function parseAdminIntentFromUrl(): { wantsAdmin: boolean; tab: AdminTabId; devAccessKey: string } {
  if (typeof window === 'undefined') {
    return { wantsAdmin: false, tab: 'dashboard', devAccessKey: '' };
  }
  const search = window.location.search;
  const searchLower = search.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(search);
  const devAccessKey = (params.get('dev_access') || '').trim();

  let tab: AdminTabId = 'dashboard';
  if (searchLower.includes('admin=products') || pathname.includes('/admin/products')) tab = 'products';
  else if (searchLower.includes('admin=orders') || pathname.includes('/admin/orders')) tab = 'orders';
  else if (searchLower.includes('admin=settings') || pathname.includes('/admin/settings')) tab = 'settings';

  const wantsAdmin =
    Boolean(devAccessKey) ||
    searchLower.includes('admin=products') ||
    searchLower.includes('admin=panel') ||
    searchLower.includes('admin=orders') ||
    searchLower.includes('admin=settings') ||
    searchLower.includes('admin=dashboard') ||
    pathname.startsWith('/admin');

  return { wantsAdmin, tab, devAccessKey };
}

export default function App() {
  const initialAdminIntent = React.useMemo(() => parseAdminIntentFromUrl(), []);
  const wantsAdminRef = React.useRef<boolean>(initialAdminIntent.wantsAdmin);
  const [allowDeveloperAdmin, setAllowDeveloperAdmin] = useState<boolean>(() => isDeveloperOnlyHost());
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTabId>(() => initialAdminIntent.tab);

  const [appMode, setAppMode] = useState<'bazaar_shopping' | 'admin_products'>(() => {
    if (typeof window !== 'undefined') {
      if (initialAdminIntent.devAccessKey) {
        setStoredDevAdminKey(initialAdminIntent.devAccessKey);
        try {
          window.history.replaceState({}, '', '/');
        } catch {
          // Ignore
        }
      }
      if (initialAdminIntent.wantsAdmin && isDeveloperOnlyHost()) {
        return 'admin_products';
      }
    }
    return 'bazaar_shopping';
  });

  // Bazaar Shopping Navigation & Data States
  const [bazaarTab, setBazaarTab] = useState<BazaarTab>('home');
  const [bazaarProducts, setBazaarProducts] = useState<BazaarProduct[]>(() => {
    const seen = new Set<string>();
    return BAZAAR_PRODUCTS.filter((p) => {
      if (!p.sku || !p.sku.startsWith('CJ')) return false;
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    }).map((p) =>
      normalizeProductColorVariants({
        ...p,
        price: Math.max(399, p.price)
      })
    );
  });
  const [bazaarSearchQuery, setBazaarSearchQuery] = useState('');
  const [bazaarWishlist, setBazaarWishlist] = useState<string[]>(['prod-cj-cjmz247124206fu', 'prod-cj-cjcs247123901aq']);
  const [bazaarOrders, setBazaarOrders] = useState<BazaarOrderItem[]>([]);
  const [isOrdersLoading, setIsOrdersLoading] = useState<boolean>(false);
  const ordersOwnerRef = useRef<string | null>(null);
  const [bazaarCart, setBazaarCart] = useState<BazaarCartItem[]>(() => {
    clearLegacySharedCartCache();
    const initialSessionUid = getStoredActiveSession()?.uid;
    return initialSessionUid ? loadUserCartFromCache(initialSessionUid) : [];
  });
  const cartOwnerRef = useRef<string | null>(getStoredActiveSession()?.uid || null);
  const cartHydratedOwnerRef = useRef<string | null>(null);
  const skipNextCloudCartSyncRef = useRef<boolean>(false);
  const [selectedCurrency, setSelectedCurrency] = useState<SupportedCurrency>(() => {
    const saved = localStorage.getItem('luz_selected_currency');
    return (saved as SupportedCurrency) || 'INR';
  });

  const [currentDeliveryAddress, setCurrentDeliveryAddress] = useState<WorldwideAddress>(() => {
    const parsed = readLocalStorageJson<WorldwideAddress | null>('luz_delivery_address', null);
    if (parsed && typeof parsed === 'object') {
      if (parsed.phone === '9876543210') parsed.phone = '';
      return parsed;
    }
    return {
      name: 'Customer',
      phone: '',
      country: 'India',
      addressLine: '',
      city: '',
      state: '',
      pincode: ''
    };
  });

  useEffect(() => {
    localStorage.setItem('luz_selected_currency', selectedCurrency);
  }, [selectedCurrency]);

  useEffect(() => {
    localStorage.setItem('luz_delivery_address', JSON.stringify(currentDeliveryAddress));
  }, [currentDeliveryAddress]);

  // Bazaar Modal Open States
  const [showEntranceGateway, setShowEntranceGateway] = useState<boolean>(false);
  const [isBazaarCartOpen, setIsBazaarCartOpen] = useState(false);
  const [isBazaarAuthOpen, setIsBazaarAuthOpen] = useState(false);
  const [isBazaarCustomerCareOpen, setIsBazaarCustomerCareOpen] = useState(false);
  const [isBazaarProductDetailOpen, setIsBazaarProductDetailOpen] = useState(false);
  const [isBazaarAddressOpen, setIsBazaarAddressOpen] = useState(false);
  const [isBazaarReferOpen, setIsBazaarReferOpen] = useState(false);
  const [selectedBazaarProduct, setSelectedBazaarProduct] = useState<BazaarProduct | null>(null);
  const [selectedProductInitialColor, setSelectedProductInitialColor] = useState<string>('Standard');
  const [selectedCareOrder, setSelectedCareOrder] = useState<BazaarOrderItem | null>(null);

  // Bazaar Quick Checkout & Tracking Flow
  const [isBazaarQuickCheckoutOpen, setIsBazaarQuickCheckoutOpen] = useState(false);
  const [quickCheckoutProduct, setQuickCheckoutProduct] = useState<BazaarProduct | null>(null);
  const [quickCheckoutSize, setQuickCheckoutSize] = useState('M');
  const [quickCheckoutColor, setQuickCheckoutColor] = useState<string>('Standard');
  const [pendingCheckout, setPendingCheckout] = useState<
    | { type: 'cart' }
    | { type: 'quick'; product: BazaarProduct; selectedSize: string; selectedColor: string }
    | null
  >(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem('luz_pending_checkout');
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && (parsed.type === 'cart' || parsed.type === 'quick')) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });
  const pendingCheckoutRef = useRef<
    | { type: 'cart' }
    | { type: 'quick'; product: BazaarProduct; selectedSize: string; selectedColor: string }
    | null
  >(pendingCheckout);
  pendingCheckoutRef.current = pendingCheckout;
  const [authRedirectNotice, setAuthRedirectNotice] = useState<string | null>(null);
  const justAuthenticatedRef = useRef(false);
  const [isOrderSuccessOpen, setIsOrderSuccessOpen] = useState(false);
  const [latestPlacedOrder, setLatestPlacedOrder] = useState<BazaarOrderItem | null>(null);
  const [isOrderTrackOpen, setIsOrderTrackOpen] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState<BazaarOrderItem | null>(null);
  const [isBankSettlementOpen, setIsBankSettlementOpen] = useState(false);
  const [isFast2SmsModalOpen, setIsFast2SmsModalOpen] = useState(false);
  const [isCJDropshipModalOpen, setIsCJDropshipModalOpen] = useState(false);

  // Sync active storefront catalog from server backend API
  useEffect(() => {
    fetch('/api/storefront/products')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && Array.isArray(data.products) && data.products.length > 0) {
          setBazaarProducts((prev) => {
            const map = new Map<string, BazaarProduct>();
            data.products.forEach((p: BazaarProduct) => map.set(p.id, normalizeProductColorVariants(p)));
            prev.forEach((p) => {
              if (!map.has(p.id)) map.set(p.id, normalizeProductColorVariants(p));
            });
            return Array.from(map.values());
          });
        }
      })
      .catch(() => {
        fetch('/api/products')
          .then((res) => res.json())
          .then((data) => {
            if (data && data.success && Array.isArray(data.products) && data.products.length > 0) {
              setBazaarProducts((prev) => {
                const map = new Map<string, BazaarProduct>();
                data.products.forEach((p: BazaarProduct) => map.set(p.id, normalizeProductColorVariants(p)));
                prev.forEach((p) => {
                  if (!map.has(p.id)) map.set(p.id, normalizeProductColorVariants(p));
                });
                return Array.from(map.values());
              });
            }
          })
          .catch(() => {});
      });
  }, []);

  const activeStorefrontProducts = React.useMemo(
    () => bazaarProducts.filter((p) => p.status !== 'disabled'),
    [bazaarProducts]
  );

  // Remove legacy global shared orders & cart caches on boot
  useEffect(() => {
    clearLegacySharedOrdersCache();
    clearLegacySharedCartCache();
  }, []);

  // User State
  const [user, setUser] = useState<UserProfile>(() => {
    const storedSession = getStoredActiveSession();
    const saved = localStorage.getItem('luz_marketing_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const cleanPhone = (parsed.phone || storedSession?.phone || '').replace(/\D/g, '');
        const validPhone = cleanPhone && cleanPhone !== '9876543210' ? (parsed.phone || storedSession?.phone || '') : '';
        const candidateId =
          parsed.id &&
          parsed.id !== 'CUST-NEW' &&
          parsed.id !== 'CUST-GUEST' &&
          parsed.id !== 'CUST-SHOPPER' &&
          !String(parsed.id).startsWith('usr_luz_pro')
            ? parsed.id
            : storedSession?.uid || (validPhone ? `CUST-${cleanPhone.slice(-10)}` : '');
        const resolvedEmail = sanitizeUserEmail(parsed.email) || sanitizeUserEmail(storedSession?.email);
        const rawCleanedName = (
          parsed.name && parsed.name !== 'Customer' && parsed.name !== 'Guest Customer'
            ? parsed.name
            : storedSession?.displayName || ''
        ).trim();
        const hasValidAccount = Boolean(
          candidateId &&
            candidateId !== 'CUST-NEW' &&
            candidateId !== 'CUST-GUEST' &&
            candidateId !== 'CUST-SHOPPER' &&
            (parsed.isVerified ||
              Boolean(validPhone) ||
              Boolean(resolvedEmail && resolvedEmail.includes('@') && !resolvedEmail.includes('guest')) ||
              Boolean(storedSession?.uid))
        );

        if (hasValidAccount) {
          return {
            id: candidateId,
            name: rawCleanedName || 'Customer',
            email: resolvedEmail,
            phone: validPhone,
            avatar: parsed.avatar || '',
            city: parsed.city || '',
            state: parsed.state || '',
            gender: parsed.gender,
            addressLine: parsed.addressLine || '',
            pincode: parsed.pincode || '',
            country: parsed.country || 'India',
            role: parsed.role === 'admin' ? 'admin' : 'shopper',
            isVerified: true,
            rewardPoints: parsed.rewardPoints ?? 100,
            createdAt: parsed.createdAt || new Date().toISOString()
          };
        }
      } catch {
        // Ignore malformed cache
      }
    }
    if (storedSession?.uid) {
      return {
        ...INITIAL_GUEST_USER,
        id: storedSession.uid,
        name: storedSession.displayName || 'Customer',
        email: sanitizeUserEmail(storedSession.email),
        phone: storedSession.phone || '',
        isVerified: true
      };
    }
    return INITIAL_GUEST_USER;
  });

  useEffect(() => {
    try {
      const hasAccount = Boolean(
        user.id &&
          user.id !== 'CUST-NEW' &&
          user.id !== 'CUST-GUEST' &&
          user.id !== 'CUST-SHOPPER' &&
          !user.id.startsWith('usr_luz_pro') &&
          user.isVerified
      );
      if (hasAccount) {
        localStorage.setItem('luz_marketing_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('luz_marketing_user');
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  // Real-time Firebase Authentication & Cloud State Sync
  const [currentFbUser, setCurrentFbUser] = useState<any>(null);

  const activeUserId = React.useMemo(
    () => getCurrentAuthenticatedUserId(user, currentFbUser),
    [user.id, user.isVerified, currentFbUser]
  );
  const isUserAuthenticated = Boolean(activeUserId);
  const isAdminUser = React.useMemo(
    () =>
      Boolean(
        user.role === 'admin' ||
          (currentFbUser?.emailVerified && currentFbUser?.email?.toLowerCase() === 'shabdkumar038@gmail.com') ||
          Boolean(getStoredDevAdminKey())
      ),
    [user.role, currentFbUser]
  );

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const clearPendingCheckout = () => {
    pendingCheckoutRef.current = null;
    setPendingCheckout(null);
    setAuthRedirectNotice(null);
    try {
      sessionStorage.removeItem('luz_pending_checkout');
    } catch {
      // Ignore
    }
  };

  const redirectToAuthForCheckout = (
    intent:
      | { type: 'cart' }
      | { type: 'quick'; product: BazaarProduct; selectedSize: string; selectedColor: string },
    message: string = 'Please log in or create an account to continue to checkout.'
  ) => {
    pendingCheckoutRef.current = intent;
    setPendingCheckout(intent);
    try {
      sessionStorage.setItem('luz_pending_checkout', JSON.stringify(intent));
    } catch {
      // Ignore
    }
    setAuthRedirectNotice(message);
    setIsBazaarCartOpen(false);
    setIsBazaarQuickCheckoutOpen(false);
    setIsBazaarProductDetailOpen(false);
    setIsBazaarAuthOpen(false);
    setShowEntranceGateway(true);
    showToast(message);
  };

  const resumePendingCheckout = () => {
    const intent = pendingCheckoutRef.current;
    if (!intent) return false;
    pendingCheckoutRef.current = null;
    setPendingCheckout(null);
    setAuthRedirectNotice(null);
    try {
      sessionStorage.removeItem('luz_pending_checkout');
    } catch {
      // Ignore
    }
    setIsBazaarAuthOpen(false);
    setShowEntranceGateway(false);

    if (intent.type === 'cart') {
      setAppMode('bazaar_shopping');
      setIsBazaarCartOpen(true);
    } else if (intent.type === 'quick') {
      setAppMode('bazaar_shopping');
      setQuickCheckoutProduct(intent.product);
      setQuickCheckoutSize(intent.selectedSize);
      setQuickCheckoutColor(intent.selectedColor);
      setIsBazaarQuickCheckoutOpen(true);
    }
    return true;
  };

  useEffect(() => {
    if (isUserAuthenticated) {
      setShowEntranceGateway(false);
    }
  }, [isUserAuthenticated]);

  // Isolate cached Order History strictly per authenticated userId
  useEffect(() => {
    if (!activeUserId) {
      ordersOwnerRef.current = null;
      setBazaarOrders([]);
      setIsOrdersLoading(false);
      return;
    }
    ordersOwnerRef.current = activeUserId;
    const userCachedOrders = loadUserOrdersFromCache(activeUserId);
    setBazaarOrders(userCachedOrders);
    setIsOrdersLoading(userCachedOrders.length === 0);
  }, [activeUserId]);

  useEffect(() => {
    if (!activeUserId || ordersOwnerRef.current !== activeUserId) return;
    saveUserOrdersToCache(activeUserId, bazaarOrders);
  }, [bazaarOrders, activeUserId]);

  // Isolate Cart strictly per authenticated userId
  useEffect(() => {
    if (!activeUserId) {
      if (cartOwnerRef.current !== null) {
        cartOwnerRef.current = null;
        cartHydratedOwnerRef.current = null;
        setBazaarCart([]);
      }
      return;
    }
    if (cartOwnerRef.current !== activeUserId) {
      cartOwnerRef.current = activeUserId;
      skipNextCloudCartSyncRef.current = true;
      const userCachedCart = loadUserCartFromCache(activeUserId);
      setBazaarCart(userCachedCart);
      if (!isRealAuthenticatedFirebaseUser(currentFbUser) || currentFbUser?.uid !== activeUserId) {
        cartHydratedOwnerRef.current = activeUserId;
      } else {
        cartHydratedOwnerRef.current = null;
      }
    } else if (!isRealAuthenticatedFirebaseUser(currentFbUser) || currentFbUser?.uid !== activeUserId) {
      cartHydratedOwnerRef.current = activeUserId;
    }
  }, [activeUserId, currentFbUser]);

  useEffect(() => {
    if (!activeUserId || cartOwnerRef.current !== activeUserId) return;
    saveUserCartToCache(activeUserId, bazaarCart);
  }, [bazaarCart, activeUserId]);

  // Sync authenticated user's own backend orders
  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;
    setIsOrdersLoading(true);

    (async () => {
      try {
        const authHeaders = await getFirebaseAuthHeaders();
        if (!authHeaders.Authorization && !authHeaders['X-Luz-Session']) {
          if (!cancelled) setIsOrdersLoading(false);
          return;
        }
        const res = await fetch('/api/orders/my', { headers: authHeaders });
        if (!res.ok) {
          if (!cancelled) setIsOrdersLoading(false);
          return;
        }
        const data = await res.json();
        if (cancelled || !data?.success || !Array.isArray(data.orders)) {
          if (!cancelled) setIsOrdersLoading(false);
          return;
        }

        const scopedServerOrders = data.orders.filter(
          (srvOrd: any) => !srvOrd.userId || srvOrd.userId === activeUserId
        );

        const byOrderKey = new Map<string, any>();
        for (const srvOrd of scopedServerOrders) {
          if (srvOrd.orderId) byOrderKey.set(srvOrd.orderId, srvOrd);
          if (srvOrd.orderNumber) byOrderKey.set(srvOrd.orderNumber, srvOrd);
        }

        setBazaarOrders((prev) => {
          const prevScoped = prev.filter((o) => !o.userId || o.userId === activeUserId);
          const seenKeys = new Set<string>();

          const updatedExisting = prevScoped.map((o) => {
            if (o.id) seenKeys.add(o.id);
            if (o.orderNumber) seenKeys.add(o.orderNumber);
            const match = byOrderKey.get(o.orderNumber) || byOrderKey.get(o.id);
            if (!match) return o;
            return {
              ...o,
              userId: activeUserId,
              cjOrderId: match.cjOrderId || o.cjOrderId,
              cjOrderStatus: match.cjOrderStatus || o.cjOrderStatus,
              trackingId: match.trackingId || o.trackingId,
              trackingUrl: match.trackingUrl || o.trackingUrl,
              courierPartner: match.courierPartner || o.courierPartner,
              currentLocation: match.currentLocation || o.currentLocation,
              status: match.trackingId
                ? 'Shipped'
                : o.status === 'Confirmed' && match.status === 'Paid'
                  ? 'Paid'
                  : o.status,
              order_status: match.trackingId ? 'Shipped' : match.order_status || o.order_status
            };
          });

          const missingFromLocal: BazaarOrderItem[] = [];
          for (const srvOrd of scopedServerOrders) {
            const srvId = String(srvOrd.orderId || srvOrd.id || srvOrd.orderNumber || '');
            const srvNum = String(srvOrd.orderNumber || srvId);
            if ((srvId && seenKeys.has(srvId)) || (srvNum && seenKeys.has(srvNum))) continue;
            if (srvId) seenKeys.add(srvId);
            if (srvNum) seenKeys.add(srvNum);

            const firstItem = Array.isArray(srvOrd.cartItems) && srvOrd.cartItems[0] ? srvOrd.cartItems[0] : {};
            const createdIso = srvOrd.createdAt || new Date().toISOString();
            const cust = srvOrd.customerDetails || {};
            missingFromLocal.push({
              id: srvId || `ord-${Date.now()}`,
              userId: activeUserId,
              orderNumber: srvNum,
              date: new Date(createdIso).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              }),
              isoDate: createdIso,
              status: srvOrd.status || srvOrd.order_status || 'Confirmed',
              order_status: srvOrd.order_status || srvOrd.status || 'Confirmed',
              product: {
                id: firstItem.id || firstItem.productId || 'prod-custom',
                title: firstItem.title || firstItem.name || 'Luz Global Order Item',
                category: 'Shopping',
                subcategory: 'Global Essentials',
                price: Number(firstItem.price) || Number(srvOrd.totalAmount) || 0,
                originalPrice: Math.round((Number(firstItem.price) || Number(srvOrd.totalAmount) || 0) * 1.4),
                discountPercent: 30,
                rating: 4.8,
                reviewsCount: 140,
                image:
                  firstItem.image ||
                  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
                description: 'Order fulfilled via Luz Bazaar Worldwide Marketplace'
              },
              quantity: Number(firstItem.quantity) || 1,
              selectedSize: firstItem.selectedSize || firstItem.size || 'Standard',
              selectedColor: firstItem.selectedColor || firstItem.color || undefined,
              totalPrice: Number(srvOrd.totalAmount) || 0,
              paymentMethod: srvOrd.paymentMethod || 'Razorpay',
              deliveryDate: 'Standard Delivery: 5-14 Business Days',
              trackingId: srvOrd.trackingId || `TRK-${srvNum}`,
              trackingUrl: srvOrd.trackingUrl || undefined,
              courierPartner: srvOrd.courierPartner || 'Delhivery Express Worldwide',
              currentLocation: srvOrd.currentLocation || undefined,
              customerName: cust.name || 'Customer',
              customerPhone: cust.phone || '',
              deliveryAddress: [cust.address, cust.city, cust.state, cust.pincode].filter(Boolean).join(', '),
              pincode: cust.pincode || undefined,
              cjOrderId: srvOrd.cjOrderId || undefined,
              cjOrderStatus: srvOrd.cjOrderStatus || undefined
            });
          }

          return [...updatedExisting, ...missingFromLocal].sort((a, b) => {
            const ta = new Date(a.isoDate || a.date || 0).getTime() || 0;
            const tb = new Date(b.isoDate || b.date || 0).getTime() || 0;
            return tb - ta;
          });
        });
      } catch {
        // Non-fatal
      } finally {
        if (!cancelled) setIsOrdersLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bazaarTab, activeUserId]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const redirectResult = await consumeGoogleRedirectResult();
      if (!mounted) return;
      if (redirectResult.user) {
        justAuthenticatedRef.current = true;
        setShowEntranceGateway(false);
        setIsBazaarAuthOpen(false);
        const returnedToCheckout = resumePendingCheckout();
        const name = redirectResult.user.displayName || redirectResult.user.email?.split('@')[0] || 'Customer';
        if (redirectResult.popupNotice) {
          showToast(`Signed in as ${name}. Tip: Allow popups for faster Google login.`);
        } else if (returnedToCheckout) {
          showToast(`Signed in as ${name} — continuing checkout`);
        } else {
          showToast(`Signed in with Google as ${name}`);
        }
      } else if (redirectResult.error) {
        setAuthRedirectNotice(redirectResult.error);
        setIsBazaarAuthOpen(false);
        setShowEntranceGateway(true);
        showToast(redirectResult.error);
      }
      await ensureFirebaseConnected();
    })();

    const checkRemoteDeveloperAccess = async (hasUserOrKey: boolean) => {
      if (isDeveloperOnlyHost()) {
        setAllowDeveloperAdmin(true);
        return;
      }
      if (!hasUserOrKey && !getStoredDevAdminKey()) {
        if (wantsAdminRef.current) {
          try {
            window.history.replaceState({}, '', '/');
          } catch {
            // Ignore
          }
        }
        return;
      }

      const ok = await verifyDeveloperAdminAccess();
      if (ok) {
        setAllowDeveloperAdmin(true);
        if (wantsAdminRef.current) {
          setAdminInitialTab(initialAdminIntent.tab);
          setAppMode('admin_products');
        }
      } else {
        clearStoredDevAdminKey();
        setAllowDeveloperAdmin(false);
        if (wantsAdminRef.current) {
          try {
            window.history.replaceState({}, '', '/');
          } catch {
            // Ignore
          }
        }
      }
    };

    checkRemoteDeveloperAccess(Boolean(getStoredDevAdminKey()));

    let authSeq = 0;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      const currentSeq = ++authSeq;
      if (isRealAuthenticatedFirebaseUser(fbUser) && fbUser) {
        setCurrentFbUser(fbUser);
        setShowEntranceGateway(false);
        await checkRemoteDeveloperAccess(true);
        if (!mounted || currentSeq !== authSeq || !isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== fbUser.uid) {
          return;
        }
        try {
          const cloudProfile = await fetchUserProfileFromFirestore(fbUser.uid);
          if (!mounted || currentSeq !== authSeq || !isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== fbUser.uid) {
            return;
          }
          const aliasMatch = (fbUser.email || '').match(/^phone\.(\d{10})@luzbazaar\.com$/i);
          const fallbackAliasPhone = aliasMatch ? `+91 ${aliasMatch[1]}` : '';
          const resolvedName =
            cloudProfile?.name ||
            fbUser.displayName ||
            (fbUser.email && sanitizeUserEmail(fbUser.email) ? fbUser.email.split('@')[0] : 'Customer');
          const resolvedEmail = sanitizeUserEmail(cloudProfile?.email) || sanitizeUserEmail(fbUser.email);
          const resolvedPhone = cloudProfile?.phone || fbUser.phoneNumber || fallbackAliasPhone;

          if (!cloudProfile) {
            saveUserProfileToFirestore(fbUser.uid, {
              name: resolvedName,
              email: resolvedEmail,
              phone: resolvedPhone,
              avatar: fbUser.photoURL || ''
            }).catch(() => {});
          }

          if (resolvedEmail || resolvedPhone) {
            void registerAccountInDatabase({
              uid: fbUser.uid,
              email: resolvedEmail || undefined,
              phone: resolvedPhone || undefined,
              displayName: resolvedName,
              provider: 'firebase'
            });
          }

          setUser((prev) => {
            const nextName = cloudProfile?.name || fbUser.displayName || prev.name;
            const nextEmail =
              sanitizeUserEmail(cloudProfile?.email) || sanitizeUserEmail(fbUser.email) || sanitizeUserEmail(prev.email);
            const nextPhone = cloudProfile?.phone || fbUser.phoneNumber || prev.phone || fallbackAliasPhone;
            const isVerifiedAdminEmail = Boolean(
              fbUser.emailVerified && fbUser.email?.toLowerCase() === 'shabdkumar038@gmail.com'
            );
            const resolvedRole: UserProfile['role'] =
              cloudProfile?.role === 'admin' || isVerifiedAdminEmail ? 'admin' : 'shopper';
            persistLocalActiveSession({
              uid: fbUser.uid,
              email: nextEmail,
              displayName: nextName || 'Customer',
              phone: nextPhone,
              provider: 'firebase'
            });
            return {
              ...prev,
              id: fbUser.uid,
              role: resolvedRole,
              name: nextName,
              email: nextEmail,
              avatar: cloudProfile?.avatar || fbUser.photoURL || prev.avatar,
              phone: nextPhone,
              isVerified: true
            };
          });

          const cloudCart = await fetchCartFromFirestore(fbUser.uid);
          if (!mounted || currentSeq !== authSeq) return;
          cartOwnerRef.current = fbUser.uid;
          cartHydratedOwnerRef.current = fbUser.uid;
          if (cloudCart !== null) {
            skipNextCloudCartSyncRef.current = true;
            setBazaarCart(cloudCart);
            saveUserCartToCache(fbUser.uid, cloudCart);
          } else {
            const localUserCart = loadUserCartFromCache(fbUser.uid);
            skipNextCloudCartSyncRef.current = localUserCart.length === 0;
            setBazaarCart(localUserCart);
          }

          if (pendingCheckoutRef.current) {
            resumePendingCheckout();
          }
        } catch (err) {
          console.warn('Firebase profile restore note:', err);
        }
      } else {
        setCurrentFbUser(null);
        const fallbackSession = getStoredActiveSession();
        if (fallbackSession?.uid) {
          setShowEntranceGateway(false);
          const restoredEmail = sanitizeUserEmail(fallbackSession.email);
          if (restoredEmail || fallbackSession.phone) {
            void registerAccountInDatabase({
              uid: fallbackSession.uid,
              email: restoredEmail || undefined,
              phone: fallbackSession.phone || undefined,
              displayName: fallbackSession.displayName,
              provider: fallbackSession.provider || 'session',
              sessionToken: fallbackSession.sessionToken
            });
          }
          setUser((prev) => ({
            ...prev,
            id: fallbackSession.uid,
            name: fallbackSession.displayName || prev.name,
            email: restoredEmail || sanitizeUserEmail(prev.email),
            phone: fallbackSession.phone || prev.phone,
            isVerified: true
          }));
        }
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Real-time Firestore Orders Subscription
  useEffect(() => {
    if (!isRealAuthenticatedFirebaseUser(currentFbUser)) {
      return;
    }

    const uid = currentFbUser.uid;
    setIsOrdersLoading(true);
    const unsubscribe = subscribeToUserOrders(uid, (firestoreOrders) => {
      setBazaarOrders((prev) => {
        const cloudIds = new Set(firestoreOrders.map((o) => o.id));
        const localOnlyForUser = prev.filter((o) => o.userId === uid && !cloudIds.has(o.id));
        return [...firestoreOrders, ...localOnlyForUser];
      });
      setIsOrdersLoading(false);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [currentFbUser]);

  // Real-time Firestore Cart Subscription
  useEffect(() => {
    if (!isRealAuthenticatedFirebaseUser(currentFbUser)) {
      return;
    }

    const uid = currentFbUser.uid;
    const unsubscribe = subscribeToUserCart(uid, (cloudCart) => {
      if (!isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== uid) {
        return;
      }
      cartOwnerRef.current = uid;
      cartHydratedOwnerRef.current = uid;
      if (cloudCart !== null) {
        skipNextCloudCartSyncRef.current = true;
        setBazaarCart(cloudCart);
        saveUserCartToCache(uid, cloudCart);
      }
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [currentFbUser]);

  // Sync active user's cart to Firestore
  useEffect(() => {
    if (
      !isRealAuthenticatedFirebaseUser(currentFbUser) ||
      cartOwnerRef.current !== currentFbUser.uid ||
      cartHydratedOwnerRef.current !== currentFbUser.uid
    ) {
      return;
    }
    if (skipNextCloudCartSyncRef.current) {
      skipNextCloudCartSyncRef.current = false;
      return;
    }
    syncCartToFirestore(currentFbUser.uid, bazaarCart, selectedCurrency).catch((err) => {
      console.warn('Cart sync note:', err);
    });
  }, [bazaarCart, selectedCurrency, currentFbUser]);

  // Bazaar Shopping Handlers
  const handleToggleBazaarWishlist = (product: BazaarProduct) => {
    setBazaarWishlist((prev) => {
      const exists = prev.includes(product.id);
      showToast(exists ? 'Removed from Wishlist' : `Added ${product.title.slice(0, 20)}... to Wishlist`);
      return exists ? prev.filter((id) => id !== product.id) : [...prev, product.id];
    });
  };

  const handleBazaarAddToCart = (
    product: BazaarProduct,
    selectedSize?: string,
    _resellMargin?: number,
    selectedColor?: string
  ) => {
    const resolvedSize = getDefaultSizeForProduct(
      product,
      selectedSize === 'Free Size' || !selectedSize ? undefined : selectedSize
    );
    const productLabels = getProductDisplayLabels(product);
    const finalColor = getDefaultColorForProduct(product, selectedColor);
    const productToStore: BazaarProduct = {
      ...product,
      resellMargin: 0
    };
    setBazaarCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.product.id === product.id &&
          item.selectedSize === resolvedSize &&
          (item.selectedColor || 'Standard') === finalColor
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id &&
          item.selectedSize === resolvedSize &&
          (item.selectedColor || 'Standard') === finalColor
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product: productToStore, selectedSize: resolvedSize, selectedColor: finalColor, quantity: 1 }];
    });
    showToast(`Added ${finalColor} ${productLabels.cartToastItem} to Cart`);
  };

  const handleBazaarBuyNow = (
    product: BazaarProduct,
    selectedSize?: string,
    _resellMargin?: number,
    selectedColor?: string
  ) => {
    const resolvedSize = getDefaultSizeForProduct(
      product,
      selectedSize === 'Free Size' || !selectedSize ? undefined : selectedSize
    );
    const resolvedColor = getDefaultColorForProduct(product, selectedColor);
    if (!isUserAuthenticated) {
      redirectToAuthForCheckout(
        { type: 'quick', product, selectedSize: resolvedSize, selectedColor: resolvedColor },
        'Please log in or create an account to place your order.'
      );
      return;
    }
    setIsBazaarProductDetailOpen(false);
    setQuickCheckoutProduct(product);
    setQuickCheckoutSize(resolvedSize);
    setQuickCheckoutColor(resolvedColor);
    setIsBazaarQuickCheckoutOpen(true);
  };

  const handleBazaarUpdateQuantity = (productId: string, newQty: number, selectedSize?: string) => {
    if (newQty <= 0) {
      handleBazaarRemoveItem(productId, selectedSize);
      return;
    }
    setBazaarCart((prev) =>
      prev.map((item) => {
        const match = selectedSize
          ? item.product.id === productId && item.selectedSize === selectedSize
          : item.product.id === productId;
        return match ? { ...item, quantity: newQty } : item;
      })
    );
  };

  const handleBazaarRemoveItem = (productId: string, selectedSize?: string) => {
    setBazaarCart((prev) =>
      prev.filter((item) => {
        if (selectedSize) {
          return !(item.product.id === productId && item.selectedSize === selectedSize);
        }
        return item.product.id !== productId;
      })
    );
    showToast('Item removed from cart');
  };

  const handleBazaarCheckoutSuccess = (newOrder: BazaarOrderItem) => {
    const ownerUid = activeUserId || getCurrentAuthenticatedUserId();
    if (!ownerUid) {
      redirectToAuthForCheckout({ type: 'cart' }, 'Please log in or create an account to place your order.');
      return;
    }
    const orderWithUser: BazaarOrderItem = {
      ...newOrder,
      userId: ownerUid
    };

    setBazaarOrders((prev) => [orderWithUser, ...prev.filter((o) => !o.userId || o.userId === ownerUid)]);
    setBazaarCart([]);
    setLatestPlacedOrder(orderWithUser);
    setIsOrderSuccessOpen(true);
    showToast(`Order Placed! Tracking ID: ${orderWithUser.trackingId}`);

    if (isRealAuthenticatedFirebaseUser(currentFbUser) && ownerUid === currentFbUser.uid) {
      createOrderInFirestore(currentFbUser.uid, orderWithUser, selectedCurrency).catch((err) => {
        console.warn('Order cloud sync note:', err);
      });
    }
  };

  const handleQuickOrderPlaced = (newOrder: BazaarOrderItem) => {
    const ownerUid = activeUserId || getCurrentAuthenticatedUserId();
    if (!ownerUid) {
      redirectToAuthForCheckout(
        {
          type: 'quick',
          product: newOrder.product,
          selectedSize: newOrder.selectedSize || getDefaultSizeForProduct(newOrder.product),
          selectedColor: newOrder.selectedColor || 'Standard'
        },
        'Please log in or create an account to place your order.'
      );
      return;
    }
    const orderWithUser: BazaarOrderItem = {
      ...newOrder,
      userId: ownerUid
    };

    setBazaarOrders((prev) => [orderWithUser, ...prev.filter((o) => !o.userId || o.userId === ownerUid)]);
    setLatestPlacedOrder(orderWithUser);
    setIsOrderSuccessOpen(true);
    showToast(`Order Placed! Tracking ID: ${orderWithUser.trackingId}`);

    if (isRealAuthenticatedFirebaseUser(currentFbUser) && ownerUid === currentFbUser.uid) {
      createOrderInFirestore(currentFbUser.uid, orderWithUser, selectedCurrency).catch((err) => {
        console.warn('Quick order cloud sync note:', err);
      });
    }
  };

  const handleUpdateOrderStatus = (
    orderId: string,
    newStatus: BazaarOrderItem['status'],
    extraDetails?: Partial<BazaarOrderItem>
  ) => {
    let targetOrderForAutomation: BazaarOrderItem | null = null;
    setBazaarOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          const updated = {
            ...o,
            ...(extraDetails || {}),
            status: newStatus,
            order_status: newStatus,
            currentLocation:
              newStatus === 'Delivered'
                ? 'Delivered to Doorstep (Signed with OTP)'
                : newStatus === 'Out for Delivery'
                  ? 'Out for delivery in local area'
                  : newStatus === 'Paid'
                    ? 'Surat Central Fulfillment Center (Handed over to Express Courier)'
                    : o.currentLocation,
            deliveredAt:
              newStatus === 'Delivered'
                ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : o.deliveredAt,
            dropshipSui:
              newStatus === 'Paid'
                ? {
                    dispatched: true,
                    orderId: o.orderNumber,
                    supplierOrderId: `SUI_SUPP_${o.orderNumber}`,
                    supplierDashboardStatus: 'POSTED_TO_SUPPLIER_DASHBOARD_LIVE',
                    dispatchedAt: new Date().toISOString()
                  }
                : o.dropshipSui
          };
          if (newStatus === 'Paid') {
            targetOrderForAutomation = updated;
          }
          return updated;
        }
        return o;
      })
    );
    setTrackedOrder((prev) =>
      prev && prev.id === orderId ? { ...prev, ...(extraDetails || {}), status: newStatus, order_status: newStatus } : prev
    );

    if (newStatus === 'Paid') {
      const orderToPass = targetOrderForAutomation || bazaarOrders.find((o) => o.id === orderId);
      if (orderToPass) {
        getFirebaseAuthHeaders()
          .then((hdrs) =>
            fetch('/api/dropship-sui/dispatch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...hdrs },
              body: JSON.stringify({
                orderId: orderToPass.id,
                orderNumber: orderToPass.orderNumber,
                order_status: 'Paid',
                status: 'Paid',
                customerDetails: {
                  name: orderToPass.customerName,
                  phone: orderToPass.customerPhone,
                  address: orderToPass.deliveryAddress,
                  country: 'India'
                },
                productDetails: [
                  {
                    id: orderToPass.product.id,
                    title: orderToPass.product.title,
                    name: orderToPass.product.title,
                    price: orderToPass.product.price,
                    quantity: orderToPass.quantity,
                    size: orderToPass.selectedSize,
                    color: orderToPass.selectedColor,
                    image: orderToPass.product.image
                  }
                ],
                totalAmount: orderToPass.totalPrice,
                paymentMethod: orderToPass.paymentMethod
              })
            })
          )
          .then((res) => res.json())
          .catch((err) => console.warn('DROPSHIP_SUI automation call note:', err));
      }
    }

    if (isRealAuthenticatedFirebaseUser(currentFbUser)) {
      updateOrderStatusInFirestore(currentFbUser.uid, orderId, newStatus).catch(() => {});
    }

    showToast(
      `Order status: ${
        newStatus === 'Delivered' ? 'Delivered successfully' : newStatus === 'Paid' ? 'Order Confirmed' : newStatus
      }`
    );
  };

  const handleCancelOrder = async (orderId: string, reason: string) => {
    const cancelDate = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    setBazaarOrders((prev) => {
      const updated = prev.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            status: 'Cancelled' as const,
            cancellationReason: reason,
            cancellationDate: cancelDate,
            currentLocation: 'Cancelled by user • Courier dispatch halted'
          };
        }
        return o;
      });
      if (activeUserId) {
        saveUserOrdersToCache(activeUserId, updated);
      }
      return updated;
    });

    setTrackedOrder((prev) =>
      prev && prev.id === orderId
        ? {
            ...prev,
            status: 'Cancelled' as const,
            cancellationReason: reason,
            cancellationDate: cancelDate,
            currentLocation: 'Cancelled by user • Courier dispatch halted'
          }
        : prev
    );

    if (isRealAuthenticatedFirebaseUser(currentFbUser)) {
      await updateOrderStatusInFirestore(currentFbUser.uid, orderId, 'Cancelled', reason).catch((err) => {
        console.warn('Order cancellation cloud sync note:', err);
      });
    }

    showToast('Parcel Cancelled Successfully.');
  };

  const handleUpdateOrderNotes = async (orderId: string, notes: string) => {
    setBazaarOrders((prev) => {
      const updated = prev.map((o) => (o.id === orderId ? { ...o, deliveryNotes: notes } : o));
      if (activeUserId) {
        saveUserOrdersToCache(activeUserId, updated);
      }
      return updated;
    });

    setTrackedOrder((prev) => (prev && prev.id === orderId ? { ...prev, deliveryNotes: notes } : prev));

    if (isRealAuthenticatedFirebaseUser(currentFbUser)) {
      await updateOrderNotesInFirestore(currentFbUser.uid, orderId, notes).catch((err) => {
        console.warn('Order notes cloud sync note:', err);
      });
    }

    showToast(notes ? 'Delivery instructions saved for your courier executive.' : 'Delivery instructions cleared.');
  };

  const handleOpenProductDetail = (product: BazaarProduct, selectedColor?: string) => {
    setSelectedBazaarProduct(product);
    setSelectedProductInitialColor(getDefaultColorForProduct(product, selectedColor));
    setIsBazaarProductDetailOpen(true);
  };

  const handleOpenCustomerCareForOrder = (order: BazaarOrderItem) => {
    setSelectedCareOrder(order);
    setIsBazaarCustomerCareOpen(true);
  };

  const handleClearSession = (reopenLoginModal: boolean) => {
    justAuthenticatedRef.current = false;
    clearPendingCheckout();
    setIsBazaarAuthOpen(false);
    setShowEntranceGateway(false);
    setIsBazaarCartOpen(false);
    setIsBazaarQuickCheckoutOpen(false);
    const previousUid = activeUserId;
    ordersOwnerRef.current = null;
    cartOwnerRef.current = null;
    cartHydratedOwnerRef.current = null;
    setCurrentFbUser(null);
    setUser(INITIAL_GUEST_USER);
    setBazaarOrders([]);
    setBazaarCart([]);
    setIsOrdersLoading(false);
    setTrackedOrder(null);
    setLatestPlacedOrder(null);
    setSelectedCareOrder(null);
    setCurrentDeliveryAddress({
      name: '',
      phone: '',
      country: 'India',
      addressLine: '',
      city: '',
      state: '',
      pincode: ''
    });
    try {
      localStorage.removeItem('luz_marketing_user');
      localStorage.removeItem('luz_user_profile');
      localStorage.removeItem('luz_delivery_address');
      localStorage.removeItem('luz_bazaar_cart');
      if (previousUid) {
        localStorage.removeItem(`luz_bazaar_orders_${previousUid}`);
      }
    } catch {
      // Ignore storage errors
    }
    clearLegacySharedOrdersCache();
    logOut().catch(() => {});
    if (reopenLoginModal) {
      setShowEntranceGateway(true);
    } else {
      showToast('Logged out successfully');
    }
  };

  // Developer Admin Workspace
  if (appMode === 'admin_products' && allowDeveloperAdmin) {
    return (
      <>
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white font-medium px-4 py-2.5 rounded-lg shadow-lg text-xs">
            {toastMessage}
          </div>
        )}
        <AdminPanel
          initialTab={adminInitialTab}
          products={bazaarProducts}
          onProductsChange={setBazaarProducts}
          orders={bazaarOrders}
          onOrdersChange={setBazaarOrders}
          onBackToStorefront={() => {
            setAppMode('bazaar_shopping');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onShowToast={showToast}
        />
      </>
    );
  }

  return (
    <div className="main-container min-h-screen bg-slate-100/80 text-slate-900 font-sans antialiased flex flex-col selection:bg-pink-600 selection:text-white pb-16">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-24px)] sm:max-w-md w-max bg-slate-900/95 border border-sky-300/30 text-white font-medium px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 text-xs backdrop-blur-md">
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white shrink-0 cursor-pointer text-sm leading-none px-1"
          >
            ×
          </button>
        </div>
      )}

      {/* Top Header Navigation */}
      <BazaarHeader
        user={user}
        cartCount={bazaarCart.reduce((a, b) => a + b.quantity, 0)}
        wishlistCount={bazaarWishlist.length}
        currentPincode={currentDeliveryAddress.pincode}
        currentCity={currentDeliveryAddress.city}
        currentCountry={currentDeliveryAddress.country}
        selectedCurrency={selectedCurrency}
        onCurrencyChange={setSelectedCurrency}
        searchQuery={bazaarSearchQuery}
        setSearchQuery={setBazaarSearchQuery}
        products={activeStorefrontProducts}
        onSelectProduct={handleOpenProductDetail}
        onOpenCart={() => setIsBazaarCartOpen(true)}
        onOpenWishlist={() => {
          setBazaarTab('home');
          showToast(`Wishlist: ${bazaarWishlist.length} items`);
        }}
        onOpenAuth={() => {
          if (!isUserAuthenticated) {
            setShowEntranceGateway(true);
          } else {
            setIsBazaarAuthOpen(true);
          }
        }}
        onOpenPincodeModal={() => setIsBazaarAddressOpen(true)}
        onOpenCustomerCare={() => {
          setSelectedCareOrder(null);
          setIsBazaarCustomerCareOpen(true);
        }}
        onOpenReferModal={() => setIsBazaarReferOpen(true)}
        onOpenBankSettlement={() => setIsBankSettlementOpen(true)}
        onOpenFast2SmsStatus={() => setIsFast2SmsModalOpen(true)}
        onOpenCJDropship={() => setIsCJDropshipModalOpen(true)}
        onCameraSearchClick={() => {
          showToast('Visual Search: Snap or upload a photo to find matching outfits & shoes!');
        }}
        isFirebaseConnected={true}
        activeTab={bazaarTab}
        onSelectTab={setBazaarTab}
        orderCount={isUserAuthenticated ? bazaarOrders.length : 0}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full flex-1 px-3 sm:px-6 lg:px-8 py-3 pb-32 sm:pb-36 overflow-x-clip">
        {bazaarTab === 'home' && (
          <BazaarHomeView
            products={activeStorefrontProducts}
            wishlist={bazaarWishlist}
            selectedCurrency={selectedCurrency}
            onToggleWishlist={handleToggleBazaarWishlist}
            onSelectProduct={handleOpenProductDetail}
            onQuickAddToCart={(prod, color) => handleBazaarAddToCart(prod, undefined, undefined, color)}
            onQuickBuyNow={(prod, color) => handleBazaarBuyNow(prod, undefined, undefined, color)}
            onSelectCategoryBubble={(catName) => {
              if (
                catName === 'All Categories' ||
                catName === 'All Outfits' ||
                catName === 'All Products' ||
                catName === 'All'
              ) {
                setBazaarSearchQuery('');
                setBazaarTab('home');
              }
            }}
            searchQuery={bazaarSearchQuery}
          />
        )}

        {bazaarTab === 'categories' && (
          <BazaarCategoriesView
            products={activeStorefrontProducts}
            selectedCurrency={selectedCurrency}
            onSelectProduct={handleOpenProductDetail}
            onSelectSubcategory={(cat, sub) => {
              if (sub === 'All' && (cat === 'all' || cat === 'All Outfits' || cat === 'All Products')) {
                setBazaarSearchQuery('');
              } else {
                setBazaarSearchQuery(sub === 'All' ? cat.replace(/[_-]+/g, ' ') : sub);
              }
              setBazaarTab('home');
            }}
            onOpenSearch={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {bazaarTab === 'mall' && (
          <BazaarMallView
            products={activeStorefrontProducts}
            wishlist={bazaarWishlist}
            selectedCurrency={selectedCurrency}
            onToggleWishlist={handleToggleBazaarWishlist}
            onSelectProduct={handleOpenProductDetail}
            onQuickAddToCart={(prod, color) => handleBazaarAddToCart(prod, undefined, undefined, color)}
            onQuickBuyNow={(prod, color) => handleBazaarBuyNow(prod, undefined, undefined, color)}
            onSelectBrand={(brandName) => {
              setBazaarSearchQuery(brandName);
              setBazaarTab('home');
              showToast(`Showing official ${brandName} catalog`);
            }}
          />
        )}

        {bazaarTab === 'video_finds' && (
          <BazaarVideoFinds
            products={activeStorefrontProducts}
            selectedCurrency={selectedCurrency}
            onSelectProduct={handleOpenProductDetail}
            onQuickBuy={(prod, color) => handleBazaarBuyNow(prod, undefined, undefined, color)}
          />
        )}

        {bazaarTab === 'orders' && (
          <BazaarOrdersView
            orders={isUserAuthenticated ? bazaarOrders : []}
            isAuthenticated={isUserAuthenticated}
            isLoading={isOrdersLoading}
            userPhone={user.phone || currentDeliveryAddress.phone}
            selectedCurrency={selectedCurrency}
            onOpenCustomerCareForOrder={handleOpenCustomerCareForOrder}
            onExploreProducts={() => setBazaarTab('home')}
            onOpenLogin={() => {
              setAuthRedirectNotice(null);
              setIsBazaarAuthOpen(false);
              setShowEntranceGateway(true);
            }}
            onRequestReturn={(order) => {
              handleOpenCustomerCareForOrder(order);
            }}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onCancelOrder={handleCancelOrder}
            onOpenBankSettlement={() => setIsBankSettlementOpen(true)}
            onOpenTrackOrderModal={(order) => {
              setTrackedOrder(order);
              setIsOrderTrackOpen(true);
            }}
            onUpdateOrderNotes={handleUpdateOrderNotes}
          />
        )}
      </main>

      {/* Bottom 5-Tab Navigation Bar */}
      <BazaarBottomNav
        activeTab={bazaarTab}
        onSelectTab={setBazaarTab}
        orderCount={isUserAuthenticated ? bazaarOrders.length : 0}
      />

      {/* Cart Drawer */}
      <BazaarCartDrawer
        isOpen={isBazaarCartOpen}
        onClose={() => setIsBazaarCartOpen(false)}
        cart={bazaarCart}
        currentUserId={activeUserId}
        isAuthenticated={isUserAuthenticated}
        selectedCurrency={selectedCurrency}
        onUpdateQuantity={handleBazaarUpdateQuantity}
        onRemoveItem={handleBazaarRemoveItem}
        onCheckoutSuccess={handleBazaarCheckoutSuccess}
        onRequireAuth={() => {
          redirectToAuthForCheckout({ type: 'cart' }, 'Please log in or create an account to place your cart order.');
        }}
        currentAddress={currentDeliveryAddress}
        onOpenAddressModal={() => {
          setIsBazaarCartOpen(false);
          setIsBazaarAddressOpen(true);
        }}
        isAdmin={isAdminUser}
      />

      {/* Account & Profile Modal */}
      <BazaarAuthModal
        isOpen={isBazaarAuthOpen}
        onClose={() => {
          setIsBazaarAuthOpen(false);
          if (!isUserAuthenticated && !justAuthenticatedRef.current) {
            clearPendingCheckout();
          }
        }}
        user={user}
        isAuthenticated={isUserAuthenticated}
        initialTab={!isUserAuthenticated ? 'auth' : undefined}
        redirectNotice={authRedirectNotice}
        deliveryAddress={currentDeliveryAddress}
        selectedCurrency={selectedCurrency}
        onCurrencyChange={setSelectedCurrency}
        onLoginSuccess={(updatedUser) => {
          justAuthenticatedRef.current = true;
          const cleanPhone = (updatedUser.phone || '').replace(/\D/g, '');
          const customerId = updatedUser.id || (cleanPhone ? `CUST-${cleanPhone.slice(-10)}` : user.id);
          if (ordersOwnerRef.current !== customerId) {
            ordersOwnerRef.current = customerId;
            setBazaarOrders(loadUserOrdersFromCache(customerId));
          }
          if (cartOwnerRef.current !== customerId) {
            const hadGuestCheckoutCart =
              cartOwnerRef.current === null &&
              pendingCheckoutRef.current?.type === 'cart' &&
              bazaarCart.length > 0;
            const ownerCart = loadUserCartFromCache(customerId);
            cartOwnerRef.current = customerId;
            if (hadGuestCheckoutCart) {
              const mergedCart = [...ownerCart];
              bazaarCart.forEach((guestItem) => {
                const idx = mergedCart.findIndex(
                  (c) =>
                    c.product.id === guestItem.product.id &&
                    c.selectedSize === guestItem.selectedSize &&
                    (c.selectedColor || 'Standard') === (guestItem.selectedColor || 'Standard')
                );
                if (idx >= 0) {
                  mergedCart[idx] = { ...mergedCart[idx], quantity: mergedCart[idx].quantity + guestItem.quantity };
                } else {
                  mergedCart.push(guestItem);
                }
              });
              saveUserCartToCache(customerId, mergedCart);
              setBazaarCart(mergedCart);
            } else {
              skipNextCloudCartSyncRef.current = true;
              setBazaarCart(ownerCart);
            }
          }
          const mergedUser: UserProfile = {
            ...user,
            ...updatedUser,
            id: customerId,
            isVerified: true
          };
          persistLocalActiveSession({
            uid: customerId,
            email: mergedUser.email || '',
            displayName: mergedUser.name || 'Customer',
            phone: mergedUser.phone || '',
            provider: cleanPhone ? 'phone' : 'email'
          });
          setUser(mergedUser);
          setShowEntranceGateway(false);
          localStorage.setItem('luz_marketing_user', JSON.stringify(mergedUser));

          if (updatedUser.phone || updatedUser.addressLine || updatedUser.city) {
            const mergedAddr = {
              ...currentDeliveryAddress,
              name: updatedUser.name || currentDeliveryAddress.name,
              phone: updatedUser.phone || currentDeliveryAddress.phone,
              city: updatedUser.city || currentDeliveryAddress.city,
              state: updatedUser.state || currentDeliveryAddress.state,
              addressLine: updatedUser.addressLine || currentDeliveryAddress.addressLine,
              pincode: updatedUser.pincode || currentDeliveryAddress.pincode,
              country: updatedUser.country || currentDeliveryAddress.country
            };
            setCurrentDeliveryAddress(mergedAddr);
            localStorage.setItem('luz_delivery_address', JSON.stringify(mergedAddr));
          }
          const returnedToCheckout = resumePendingCheckout();
          showToast(
            returnedToCheckout
              ? `Signed in as ${updatedUser.name || 'Customer'} — continuing checkout`
              : `Welcome, ${updatedUser.name || 'Customer'}`
          );
        }}
        onUpdateProfile={(updatedUser) => {
          const cleanPhone = (updatedUser.phone || '').replace(/\D/g, '');
          const customerId = updatedUser.id || (cleanPhone ? `CUST-${cleanPhone.slice(-10)}` : user.id);
          const mergedUser: UserProfile = {
            ...user,
            ...updatedUser,
            id: customerId,
            isVerified: true
          };
          persistLocalActiveSession({
            uid: customerId,
            email: mergedUser.email || '',
            displayName: mergedUser.name || 'Customer',
            phone: mergedUser.phone || '',
            provider: 'profile'
          });
          setUser(mergedUser);
          localStorage.setItem('luz_marketing_user', JSON.stringify(mergedUser));

          const mergedAddr = {
            ...currentDeliveryAddress,
            name: updatedUser.name || currentDeliveryAddress.name,
            phone: updatedUser.phone || currentDeliveryAddress.phone,
            city: updatedUser.city || currentDeliveryAddress.city,
            state: updatedUser.state || currentDeliveryAddress.state,
            addressLine: updatedUser.addressLine || currentDeliveryAddress.addressLine,
            pincode: updatedUser.pincode || currentDeliveryAddress.pincode,
            country: updatedUser.country || currentDeliveryAddress.country
          };
          setCurrentDeliveryAddress(mergedAddr);
          localStorage.setItem('luz_delivery_address', JSON.stringify(mergedAddr));
          showToast('Profile & delivery address saved');
        }}
        onLogout={() => handleClearSession(false)}
        onSwitchAccount={() => handleClearSession(true)}
      />

      {/* Login / Sign Up Modal (Phone OTP + Email + Google) */}
      {showEntranceGateway && (
        <BazaarMarketingAuth
          isEntranceGateway={true}
          redirectNotice={authRedirectNotice}
          selectedCurrency={selectedCurrency}
          onClose={() => {
            setShowEntranceGateway(false);
            if (!isUserAuthenticated && !justAuthenticatedRef.current) {
              clearPendingCheckout();
            }
          }}
          onLoginSuccess={(updatedUser) => {
            justAuthenticatedRef.current = true;
            const cleanPhone = (updatedUser.phone || '').replace(/\D/g, '');
            const customerId = updatedUser.id || (cleanPhone ? `CUST-${cleanPhone.slice(-10)}` : 'CUST-SHOPPER');
            if (ordersOwnerRef.current !== customerId) {
              ordersOwnerRef.current = customerId;
              setBazaarOrders(loadUserOrdersFromCache(customerId));
            }
            if (cartOwnerRef.current !== customerId) {
              const hadGuestCheckoutCart =
                cartOwnerRef.current === null &&
                pendingCheckoutRef.current?.type === 'cart' &&
                bazaarCart.length > 0;
              const ownerCart = loadUserCartFromCache(customerId);
              cartOwnerRef.current = customerId;
              if (hadGuestCheckoutCart) {
                const mergedCart = [...ownerCart];
                bazaarCart.forEach((guestItem) => {
                  const idx = mergedCart.findIndex(
                    (c) =>
                      c.product.id === guestItem.product.id &&
                      c.selectedSize === guestItem.selectedSize &&
                      (c.selectedColor || 'Standard') === (guestItem.selectedColor || 'Standard')
                  );
                  if (idx >= 0) {
                    mergedCart[idx] = { ...mergedCart[idx], quantity: mergedCart[idx].quantity + guestItem.quantity };
                  } else {
                    mergedCart.push(guestItem);
                  }
                });
                saveUserCartToCache(customerId, mergedCart);
                setBazaarCart(mergedCart);
              } else {
                skipNextCloudCartSyncRef.current = true;
                setBazaarCart(ownerCart);
              }
            }
            const mergedUser: UserProfile = {
              ...user,
              ...updatedUser,
              id: customerId,
              isVerified: true
            };
            persistLocalActiveSession({
              uid: customerId,
              email: mergedUser.email || '',
              displayName: mergedUser.name || 'Customer',
              phone: mergedUser.phone || '',
              provider: cleanPhone ? 'phone' : 'email'
            });
            setUser(mergedUser);
            localStorage.setItem('luz_marketing_user', JSON.stringify(mergedUser));

            if (updatedUser.phone) {
              const mergedAddr = {
                ...currentDeliveryAddress,
                name: updatedUser.name || currentDeliveryAddress.name,
                phone: updatedUser.phone
              };
              setCurrentDeliveryAddress(mergedAddr);
              localStorage.setItem('luz_delivery_address', JSON.stringify(mergedAddr));
            }
            const returnedToCheckout = resumePendingCheckout();
            showToast(
              returnedToCheckout
                ? `Signed in as ${updatedUser.name || 'Customer'} — continuing checkout`
                : `Welcome, ${updatedUser.name || 'Customer'}`
            );
            setShowEntranceGateway(false);
          }}
        />
      )}

      {/* 24/7 Customer Care & Help Support Modal */}
      <BazaarCustomerCareModal
        isOpen={isBazaarCustomerCareOpen}
        onClose={() => {
          setIsBazaarCustomerCareOpen(false);
          setSelectedCareOrder(null);
        }}
        selectedOrder={selectedCareOrder}
      />

      {/* Product Details Modal */}
      <BazaarProductDetailModal
        product={selectedBazaarProduct}
        isOpen={isBazaarProductDetailOpen}
        onClose={() => {
          setIsBazaarProductDetailOpen(false);
          setSelectedBazaarProduct(null);
        }}
        isWishlisted={selectedBazaarProduct ? bazaarWishlist.includes(selectedBazaarProduct.id) : false}
        selectedCurrency={selectedCurrency}
        onToggleWishlist={handleToggleBazaarWishlist}
        onAddToCart={handleBazaarAddToCart}
        onBuyNow={handleBazaarBuyNow}
        currentPincode={currentDeliveryAddress.pincode}
        deliveryAddress={currentDeliveryAddress}
        onChangeAddress={() => setIsBazaarAddressOpen(true)}
        initialColor={selectedProductInitialColor}
        isAdmin={isAdminUser}
      />

      {/* Delivery Address & Pincode Selector Modal */}
      <BazaarAddressModal
        isOpen={isBazaarAddressOpen}
        onClose={() => setIsBazaarAddressOpen(false)}
        currentAddress={currentDeliveryAddress}
        userId={activeUserId || user.id}
        onSaveAddress={(newAddr) => {
          setCurrentDeliveryAddress(newAddr);
          showToast(`Delivery address saved: ${newAddr.city}, ${newAddr.country} (${newAddr.pincode})`);
        }}
      />

      {/* Refer & Earn Modal */}
      <BazaarReferModal
        isOpen={isBazaarReferOpen}
        onClose={() => setIsBazaarReferOpen(false)}
        referralCode="LUZ942"
        selectedCurrency={selectedCurrency}
      />

      {/* Quick Checkout Modal */}
      {quickCheckoutProduct && (
        <BazaarQuickCheckoutModal
          isOpen={isBazaarQuickCheckoutOpen}
          onClose={() => {
            setIsBazaarQuickCheckoutOpen(false);
            setQuickCheckoutProduct(null);
          }}
          product={quickCheckoutProduct}
          currentUserId={activeUserId}
          isAuthenticated={isUserAuthenticated}
          initialSize={quickCheckoutSize}
          initialColor={quickCheckoutColor}
          selectedCurrency={selectedCurrency}
          onOrderPlaced={handleQuickOrderPlaced}
          onPhoneAuthenticated={(authUser) => {
            const customerId = authUser.id || user.id;
            if (ordersOwnerRef.current !== customerId) {
              ordersOwnerRef.current = customerId;
              setBazaarOrders(loadUserOrdersFromCache(customerId));
            }
            const mergedUser: UserProfile = {
              ...user,
              ...authUser,
              id: customerId,
              isVerified: true
            };
            persistLocalActiveSession({
              uid: customerId,
              email: mergedUser.email || '',
              displayName: mergedUser.name || 'Customer',
              phone: mergedUser.phone || '',
              provider: 'phone'
            });
            setUser(mergedUser);
            setShowEntranceGateway(false);
            localStorage.setItem('luz_marketing_user', JSON.stringify(mergedUser));
          }}
          onRequireAuth={() => {
            redirectToAuthForCheckout(
              {
                type: 'quick',
                product: quickCheckoutProduct,
                selectedSize: quickCheckoutSize,
                selectedColor: quickCheckoutColor
              },
              'Please log in or create an account to place your order.'
            );
          }}
        />
      )}

      {/* Order Success Modal */}
      <BazaarOrderSuccessModal
        isOpen={isOrderSuccessOpen}
        order={latestPlacedOrder}
        selectedCurrency={selectedCurrency}
        onClose={() => setIsOrderSuccessOpen(false)}
        onTrackOrder={(order) => {
          setIsOrderSuccessOpen(false);
          setTrackedOrder(order);
          setIsOrderTrackOpen(true);
        }}
        onContinueShopping={() => {
          setIsOrderSuccessOpen(false);
          setBazaarTab('home');
        }}
      />

      {/* Order Tracking Modal */}
      <BazaarOrderTrackModal
        isOpen={isOrderTrackOpen}
        order={trackedOrder}
        userPhone={user.phone || currentDeliveryAddress.phone}
        selectedCurrency={selectedCurrency}
        onClose={() => {
          setIsOrderTrackOpen(false);
          setTrackedOrder(null);
        }}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        onCancelOrder={handleCancelOrder}
        onOpenCustomerCare={(order) => {
          setIsOrderTrackOpen(false);
          handleOpenCustomerCareForOrder(order);
        }}
        onUpdateOrderNotes={handleUpdateOrderNotes}
      />

      {/* Dropshipping Bank Settlement Hub */}
      <BazaarDropshipBankSettlementModal
        isOpen={isBankSettlementOpen}
        onClose={() => setIsBankSettlementOpen(false)}
      />

      {/* SMS Gateway Status Modal */}
      <BazaarFast2SmsStatusModal
        isOpen={isFast2SmsModalOpen}
        onClose={() => setIsFast2SmsModalOpen(false)}
      />

      {/* CJ Dropshipping Sync Modal */}
      <BazaarCJDropshipModal
        isOpen={isCJDropshipModalOpen}
        onClose={() => setIsCJDropshipModalOpen(false)}
        selectedCurrency={selectedCurrency}
        cjProduct={bazaarProducts.find((p) => p.sku === 'CJMJ247124206FU') || CJ_MEN_LEATHER_JACKET}
        allCjProducts={bazaarProducts.filter((p) => p.sku?.startsWith('CJ') || p.cjSku)}
        onViewProduct={(p) => handleOpenProductDetail(p)}
        onProductSynced={(newProd) => {
          setBazaarProducts((prev) => {
            const existingIdx = prev.findIndex((p) => p.sku === newProd.sku || p.id === newProd.id);
            if (existingIdx >= 0) {
              const next = [...prev];
              next[existingIdx] = { ...next[existingIdx], ...newProd };
              return next;
            }
            return [newProd, ...prev];
          });
        }}
      />
    </div>
  );
}
