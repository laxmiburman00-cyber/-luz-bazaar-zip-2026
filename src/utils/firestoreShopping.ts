import { 
  doc, 
  setDoc, 
  getDoc, 
  getDocs,
  collection, 
  query, 
  where, 
  onSnapshot, 
  deleteDoc, 
  updateDoc 
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, isRealAuthenticatedFirebaseUser, sanitizeUserEmail, registerAccountInDatabase } from '../firebase';
import { OrderItem, BazaarProduct } from '../data/bazaarProducts';
import { CartItem as BazaarCartItem } from '../components/bazaar/BazaarCartDrawer';

export type SupportedCurrency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'CAD' | 'AUD';

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  rateAgainstINR: number; // 1 INR in this currency
  flag: string;
  name: string;
}

export const CURRENCY_CONFIGS: Record<SupportedCurrency, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', rateAgainstINR: 1, flag: '🇮🇳', name: 'Indian Rupee' },
  USD: { code: 'USD', symbol: '$', rateAgainstINR: 0.0115, flag: '🇺🇸', name: 'US Dollar' },
  EUR: { code: 'EUR', symbol: '€', rateAgainstINR: 0.0108, flag: '🇪🇺', name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', rateAgainstINR: 0.0092, flag: '🇬🇧', name: 'British Pound' },
  AED: { code: 'AED', symbol: 'د.إ', rateAgainstINR: 0.042, flag: '🇦🇪', name: 'UAE Dirham' },
  CAD: { code: 'CAD', symbol: 'CA$', rateAgainstINR: 0.016, flag: '🇨🇦', name: 'Canadian Dollar' },
  AUD: { code: 'AUD', symbol: 'AU$', rateAgainstINR: 0.018, flag: '🇦🇺', name: 'Australian Dollar' },
};

export function convertFromINR(amountINR: number, targetCurrency: SupportedCurrency | string = 'INR'): number {
  const config = CURRENCY_CONFIGS[targetCurrency as SupportedCurrency] || CURRENCY_CONFIGS.INR;
  const converted = amountINR * config.rateAgainstINR;
  if (targetCurrency === 'INR') return Math.round(converted);
  return Number(converted.toFixed(2));
}

export function formatWorldwidePrice(amountINR: number, targetCurrency: SupportedCurrency | string = 'INR'): string {
  const config = CURRENCY_CONFIGS[targetCurrency as SupportedCurrency] || CURRENCY_CONFIGS.INR;
  const val = convertFromINR(amountINR, targetCurrency);
  if (targetCurrency === 'INR') {
    return `${config.symbol}${val.toLocaleString('en-IN')}`;
  }
  return `${config.symbol}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export interface FirestoreAddress {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  country: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode: string;
  isDefault?: boolean;
  createdAt: string;
}

function sanitizeFirestoreId(rawId: string | undefined | null, fallbackPrefix: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function isTransientOfflineError(error: any): boolean {
  const code = error?.code || '';
  const errMsg = (error?.message || String(error || '')).toLowerCase();
  return code === 'unavailable' || errMsg.includes('offline') || errMsg.includes('unavailable');
}

async function ensureOwnerTokenReady(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    await auth.authStateReady();
  } catch {
    // Ignore
  }
  if (!isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== userId) {
    return false;
  }
  try {
    const token = await auth.currentUser!.getIdToken();
    return Boolean(token) && isRealAuthenticatedFirebaseUser(auth.currentUser) && auth.currentUser!.uid === userId;
  } catch {
    return false;
  }
}

function isSignedOutRaceError(error: any, userId: string): boolean {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || '').toLowerCase();
  const isPermDenied = code === 'permission-denied' || msg.includes('missing or insufficient permissions');
  if (!isPermDenied) return false;
  return !isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== userId;
}

// 1. User Profile Sync
export async function saveUserProfileToFirestore(userId: string, data: {
  name: string;
  email: string;
  phone?: string;
  country?: string;
  currency?: string;
  avatar?: string;
  role?: string;
  rewardPoints?: number;
  city?: string;
  state?: string;
  gender?: string;
  addressLine?: string;
  pincode?: string;
  isVerified?: boolean;
}) {
  const safeName = (data.name || '').trim().slice(0, 100) || 'Shopper';
  const safeEmail = sanitizeUserEmail(data.email || auth.currentUser?.email).slice(0, 150);
  const safePhone = (data.phone || '').trim().slice(0, 30);
  const safeCountry = (data.country || 'India').trim().slice(0, 60) || 'India';
  const safeCurrency = (data.currency || 'INR').trim().slice(0, 10) || 'INR';
  const safeAvatar = (data.avatar || '').trim().slice(0, 500);
  const safeCity = (data.city || '').trim().slice(0, 100);
  const safeState = (data.state || '').trim().slice(0, 100);
  const safeGender = (data.gender || '').trim().slice(0, 50);
  const safeAddressLine = (data.addressLine || '').trim().slice(0, 200);
  const safePincode = (data.pincode || '').trim().slice(0, 30);
  const safeRole = data.role && ['shopper', 'admin'].includes(data.role)
    ? data.role
    : 'shopper';

  // Save locally first to guarantee zero customer blocking across Vercel and offline
  try {
    const localProfile = {
      id: userId,
      name: safeName,
      email: safeEmail,
      phone: safePhone,
      country: safeCountry,
      currency: safeCurrency,
      avatar: safeAvatar,
      city: safeCity,
      state: safeState,
      gender: safeGender,
      addressLine: safeAddressLine,
      pincode: safePincode,
      role: safeRole,
      rewardPoints: data.rewardPoints ?? 100,
      isVerified: data.isVerified ?? true,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem('luz_user_profile', JSON.stringify(localProfile));
  } catch {
    // Ignore localStorage quota
  }

  const isGuestPlaceholder =
    !userId ||
    userId === 'CUST-NEW' ||
    userId === 'CUST-GUEST' ||
    userId === 'CUST-SHOPPER' ||
    userId.startsWith('usr_luz_pro');

  if (!(await ensureOwnerTokenReady(userId))) {
    if (!isGuestPlaceholder && (safeEmail || safePhone)) {
      void registerAccountInDatabase({
        uid: userId,
        email: safeEmail || undefined,
        phone: safePhone || undefined,
        displayName: safeName,
        provider: 'profile_sync',
      });
    }
    return;
  }

  try {
    const userRef = doc(db, 'users', userId);
    const snap = await getDoc(userRef);
    const now = new Date().toISOString();

    if (!snap.exists()) {
      await setDoc(userRef, {
        id: userId,
        name: safeName,
        email: safeEmail,
        phone: safePhone,
        country: safeCountry,
        currency: safeCurrency,
        avatar: safeAvatar,
        city: safeCity,
        state: safeState,
        gender: safeGender,
        addressLine: safeAddressLine,
        pincode: safePincode,
        role: 'shopper',
        rewardPoints: typeof data.rewardPoints === 'number' ? data.rewardPoints : 100,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      await updateDoc(userRef, {
        name: safeName,
        phone: safePhone,
        country: safeCountry,
        currency: safeCurrency,
        avatar: safeAvatar,
        city: safeCity,
        state: safeState,
        gender: safeGender,
        addressLine: safeAddressLine,
        pincode: safePincode,
        rewardPoints: typeof data.rewardPoints === 'number' ? data.rewardPoints : 100,
        updatedAt: now,
      });
    }

    if (!isGuestPlaceholder && (safeEmail || safePhone)) {
      void registerAccountInDatabase({
        uid: userId,
        email: safeEmail || undefined,
        phone: safePhone || undefined,
        displayName: safeName,
        provider: 'profile_sync',
      });
    }
  } catch (error) {
    console.warn('Firestore profile sync note (saved locally):', error);
  }
}

export async function fetchUserProfileFromFirestore(userId: string): Promise<Record<string, any> | null> {
  if (!(await ensureOwnerTokenReady(userId))) {
    return null;
  }
  const path = `users/${userId}`;
  try {
    const userRef = doc(db, 'users', userId);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ...data,
        email: sanitizeUserEmail(data?.email),
      };
    }
    return null;
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during user profile fetch:', error?.message || error);
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

// 2. Saved Global Addresses
export async function saveUserAddressToFirestore(userId: string, address: Omit<FirestoreAddress, 'userId'>) {
  if (!(await ensureOwnerTokenReady(userId))) {
    return;
  }
  const safeAddrId = sanitizeFirestoreId(address.id, 'addr');
  const path = `users/${userId}/addresses/${safeAddrId}`;
  try {
    const addrRef = doc(db, 'users', userId, 'addresses', safeAddrId);
    const snap = await getDoc(addrRef);
    const mutableFields = {
      fullName: (address.fullName || '').trim().slice(0, 100) || 'Customer',
      phone: (address.phone || '').trim().slice(0, 30) || 'N/A',
      country: (address.country || 'India').trim().slice(0, 60) || 'India',
      addressLine1: (address.addressLine1 || '').trim().slice(0, 200) || 'Delivery Address',
      ...(address.addressLine2 ? { addressLine2: address.addressLine2.trim().slice(0, 200) } : {}),
      city: (address.city || '').trim().slice(0, 100) || 'City',
      ...(address.state ? { state: address.state.trim().slice(0, 100) } : {}),
      postalCode: (address.postalCode || '').trim().slice(0, 20) || '000000',
      isDefault: Boolean(address.isDefault),
    };
    if (!snap.exists()) {
      await setDoc(addrRef, {
        id: safeAddrId,
        userId,
        ...mutableFields,
        createdAt: address.createdAt || new Date().toISOString(),
      });
    } else {
      await updateDoc(addrRef, mutableFields);
    }
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during address save:', error?.message || error);
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserAddressesFromFirestore(userId: string): Promise<FirestoreAddress[]> {
  if (!(await ensureOwnerTokenReady(userId))) {
    return [];
  }
  const path = `users/${userId}/addresses`;
  try {
    const snap = await getDocs(collection(db, 'users', userId, 'addresses'));
    return snap.docs.map((d) => d.data() as FirestoreAddress);
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during address fetch:', error?.message || error);
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function deleteUserAddressFromFirestore(userId: string, addressId: string) {
  if (!(await ensureOwnerTokenReady(userId))) {
    return;
  }
  const safeAddrId = sanitizeFirestoreId(addressId, 'addr');
  const path = `users/${userId}/addresses/${safeAddrId}`;
  try {
    const addrRef = doc(db, 'users', userId, 'addresses', safeAddrId);
    await deleteDoc(addrRef);
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during address delete:', error?.message || error);
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 3. User Active Cart Sync & User-Scoped Isolation
const LEGACY_SHARED_CART_KEY = 'luz_bazaar_cart';

export function getUserCartStorageKey(userId: string): string {
  return `luz_bazaar_cart_${userId}`;
}

export function clearLegacySharedCartCache(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_SHARED_CART_KEY);
  } catch {
    // Ignore
  }
}

export function loadUserCartFromCache(userId: string | null | undefined): BazaarCartItem[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = localStorage.getItem(getUserCartStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: BazaarCartItem) => item && item.product && item.product.id && typeof item.quantity === 'number' && item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function saveUserCartToCache(userId: string | null | undefined, cart: BazaarCartItem[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const sanitized = (cart || []).filter(
      (item) => item && item.product && item.product.id && typeof item.quantity === 'number' && item.quantity > 0
    );
    localStorage.setItem(getUserCartStorageKey(userId), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}

export async function syncCartToFirestore(userId: string, cart: BazaarCartItem[], currency: string = 'INR') {
  if (!(await ensureOwnerTokenReady(userId))) {
    return;
  }
  const path = `users/${userId}/cart/current`;
  try {
    const safeCart = Array.isArray(cart)
      ? cart.filter((item) => item && item.product && item.product.id && item.quantity > 0)
      : [];
    let serializedCart = JSON.stringify(safeCart);
    if (serializedCart.length > 45000) {
      const compactCart = safeCart.map((item) => ({
        ...item,
        product: {
          id: item.product.id,
          title: item.product.title,
          price: item.product.price,
          originalPrice: item.product.originalPrice,
          discountPercent: item.product.discountPercent,
          image: item.product.image,
          category: item.product.category,
          subcategory: item.product.subcategory,
          rating: item.product.rating,
          reviewsCount: item.product.reviewsCount,
          sku: item.product.sku,
          cjSku: item.product.cjSku,
          cjPid: item.product.cjPid,
        },
      }));
      serializedCart = JSON.stringify(compactCart).slice(0, 49500);
    }

    const cartRef = doc(db, 'users', userId, 'cart', 'current');
    await setDoc(cartRef, {
      userId,
      items: serializedCart,
      currency: String(currency || 'INR').slice(0, 10),
      updatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during cart sync:', error?.message || error);
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCartFromFirestore(userId: string): Promise<BazaarCartItem[] | null> {
  if (!(await ensureOwnerTokenReady(userId))) {
    return null;
  }
  const path = `users/${userId}/cart/current`;
  try {
    const cartRef = doc(db, 'users', userId, 'cart', 'current');
    const snap = await getDoc(cartRef);
    if (snap.exists() && snap.data().items) {
      const parsed = JSON.parse(snap.data().items);
      return Array.isArray(parsed) ? parsed : [];
    }
    return null;
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during cart fetch:', error?.message || error);
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToUserCart(
  userId: string,
  onUpdate: (items: BazaarCartItem[] | null) => void
) {
  if (!userId || !isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== userId) {
    return () => {};
  }
  const path = `users/${userId}/cart/current`;
  const cartRef = doc(db, 'users', userId, 'cart', 'current');

  return onSnapshot(
    cartRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      try {
        const rawItems = snap.data()?.items;
        const parsed = rawItems ? JSON.parse(rawItems) : [];
        onUpdate(Array.isArray(parsed) ? parsed : []);
      } catch {
        onUpdate([]);
      }
    },
    (error: any) => {
      if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
        console.warn('Firestore note during cart subscription:', error?.message || error);
        return;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// 4. Orders - User-Scoped Local Cache, Save, Fetch & Subscribe
const LEGACY_SHARED_ORDERS_KEY = 'luz_bazaar_orders';

export function getUserOrdersStorageKey(userId: string): string {
  return `luz_bazaar_orders_${userId}`;
}

export function clearLegacySharedOrdersCache(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_SHARED_ORDERS_KEY);
  } catch {
    // Ignore
  }
}

export function loadUserOrdersFromCache(userId: string | null | undefined): OrderItem[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = localStorage.getItem(getUserOrdersStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((o: OrderItem) => o && o.id && (!o.userId || o.userId === userId))
      .map((o: OrderItem) => ({ ...o, userId }));
  } catch {
    return [];
  }
}

export function saveUserOrdersToCache(userId: string | null | undefined, orders: OrderItem[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const scopedOrders = (orders || [])
      .filter((o) => o && o.id && (!o.userId || o.userId === userId))
      .map((o) => ({ ...o, userId }));
    localStorage.setItem(getUserOrdersStorageKey(userId), JSON.stringify(scopedOrders));
  } catch {
    // Ignore storage quota errors
  }
}

function mapFirestoreOrderDoc(data: Record<string, any>): OrderItem & { _createdAtMs?: number } {
  let parsedItems: any[] = [];
  let parsedAddress: any = {};
  try {
    if (data.items) parsedItems = typeof data.items === 'string' ? JSON.parse(data.items) : data.items;
  } catch {
    // Ignore parse error
  }
  try {
    if (data.shippingAddress) {
      parsedAddress = typeof data.shippingAddress === 'string' ? JSON.parse(data.shippingAddress) : data.shippingAddress;
    }
  } catch {
    // Ignore parse error
  }

  const firstItem = parsedItems[0] || {};
  const createdIso = data.createdAt || new Date().toISOString();
  return {
    id: data.id,
    userId: data.userId,
    orderNumber: data.orderNumber,
    date: createdIso ? new Date(createdIso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recently',
    isoDate: createdIso,
    status: data.orderStatus || 'Confirmed',
    order_status: data.orderStatus || 'Confirmed',
    product: {
      id: firstItem.productId || 'prod-custom',
      title: firstItem.title || 'Luz Global Order Item',
      category: firstItem.category || 'Shopping',
      subcategory: 'Global Essentials',
      price: firstItem.price || data.totalAmount,
      originalPrice: Math.round((firstItem.price || data.totalAmount) * 1.4),
      discountPercent: 30,
      rating: 4.8,
      reviewsCount: 140,
      image: firstItem.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
      description: 'Global Order through Luz Bazaar Worldwide Marketplace',
    },
    quantity: firstItem.quantity || 1,
    selectedSize: firstItem.selectedSize || 'Standard',
    selectedColor: firstItem.selectedColor || undefined,
    totalPrice: data.totalAmount,
    paymentMethod: (data.paymentMethod as any) || 'UPI',
    deliveryDate: data.estimatedDelivery || 'Standard Delivery: 5-14 Business Days',
    trackingId: data.trackingNumber || 'TRK-LUZ-GLOBAL',
    courierPartner: data.carrier || 'Global Express Logistics',
    customerName: parsedAddress.customerName || 'Shopper',
    customerPhone: parsedAddress.customerPhone || '',
    deliveryAddress: parsedAddress.deliveryAddress || '',
    pincode: parsedAddress.pincode || undefined,
    deliveryNotes: data.deliveryNotes || undefined,
    cancellationReason: data.cancellationReason || undefined,
    cancellationDate: data.cancellationDate || undefined,
    cjOrderId: data.cjOrderId || undefined,
    cjOrderStatus: data.cjOrderStatus || undefined,
    _createdAtMs: new Date(createdIso).getTime() || 0,
  };
}

export async function createOrderInFirestore(userId: string, order: OrderItem, currency: SupportedCurrency = 'INR') {
  if (!(await ensureOwnerTokenReady(userId))) {
    return false;
  }
  const safeOrderId = sanitizeFirestoreId(order.id, 'ord');
  const path = `orders/${safeOrderId}`;
  try {
    const orderRef = doc(db, 'orders', safeOrderId);
    const validOrderStatus = String(order.status || order.order_status || 'Confirmed').slice(0, 50);
    const totalAmountVal = Math.max(0, typeof order.totalPrice === 'number' ? order.totalPrice : (Number(order.totalPrice) || 0));
    const now = new Date().toISOString();

    const serializedItems = JSON.stringify([{
      productId: String(order.product?.id || 'prod-custom').slice(0, 128),
      title: String(order.product?.title || 'Luz Marketplace Product').slice(0, 200),
      category: String(order.product?.category || 'Shopping').slice(0, 80),
      price: Number(order.product?.price) || totalAmountVal,
      image: String(order.product?.image || '').slice(0, 600),
      selectedSize: String(order.selectedSize || 'Free Size').slice(0, 40),
      ...(order.selectedColor ? { selectedColor: String(order.selectedColor).slice(0, 40) } : {}),
      quantity: Math.max(1, Number(order.quantity) || 1),
    }]).slice(0, 30000);

    const serializedShippingAddress = JSON.stringify({
      customerName: String(order.customerName || 'Customer').slice(0, 120),
      customerPhone: String(order.customerPhone || '').slice(0, 40),
      deliveryAddress: String(order.deliveryAddress || '').slice(0, 1500),
      ...(order.pincode ? { pincode: String(order.pincode).slice(0, 20) } : {}),
    }).slice(0, 2000);

    const payload = {
      id: safeOrderId,
      userId: auth.currentUser!.uid,
      orderNumber: String(order.orderNumber || `OD${Date.now()}`).slice(0, 100),
      items: serializedItems,
      totalAmount: totalAmountVal,
      currency: String(currency || 'INR').slice(0, 10),
      paymentMethod: String(order.paymentMethod || 'Online Payment').slice(0, 60),
      paymentStatus: order.paymentMethod === 'COD' ? 'cash_on_delivery' : 'paid',
      orderStatus: validOrderStatus,
      shippingAddress: serializedShippingAddress,
      trackingNumber: String(order.trackingId || '').slice(0, 100),
      carrier: String(order.courierPartner || 'Delhivery Express Worldwide').slice(0, 80),
      estimatedDelivery: String(order.deliveryDate || 'Standard Delivery: 5-14 Business Days').slice(0, 100),
      ...(order.deliveryNotes ? { deliveryNotes: String(order.deliveryNotes).slice(0, 500) } : {}),
      cjOrderId: order.cjOrderId ? String(order.cjOrderId).slice(0, 128) : null,
      cjOrderStatus: order.cjOrderStatus ? String(order.cjOrderStatus).slice(0, 60) : null,
      createdAt: String(order.isoDate || now).slice(0, 50),
      updatedAt: now,
    };

    await setDoc(orderRef, payload);
    return true;
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during order create:', error?.message || error);
      return false;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
    return false;
  }
}

export async function fetchUserOrderHistory(userId: string): Promise<OrderItem[]> {
  if (!(await ensureOwnerTokenReady(userId))) {
    return [];
  }
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map((d) => mapFirestoreOrderDoc(d.data()));
    list.sort((a, b) => (b._createdAtMs || 0) - (a._createdAtMs || 0));
    return list.map(({ _createdAtMs, ...rest }) => rest);
  } catch (error: any) {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during order history fetch:', error?.message || error);
      return loadUserOrdersFromCache(userId);
    }
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeToUserOrders(userId: string, onUpdate: (orders: OrderItem[]) => void) {
  if (!userId || !isRealAuthenticatedFirebaseUser(auth.currentUser) || auth.currentUser!.uid !== userId) {
    onUpdate([]);
    return () => {};
  }
  const path = 'orders';
  const q = query(collection(db, 'orders'), where('userId', '==', userId));
  
  return onSnapshot(q, (snapshot) => {
    const mapped = snapshot.docs.map((d) => mapFirestoreOrderDoc(d.data()));
    mapped.sort((a, b) => (b._createdAtMs || 0) - (a._createdAtMs || 0));
    const list: OrderItem[] = mapped.map(({ _createdAtMs, ...rest }) => rest);
    onUpdate(list);
  }, (error: any) => {
    if (isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Firestore note during orders sync:', error?.message || error);
      return;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  });
}

// 5. Update Order Status & Cancellation
export async function updateOrderStatusInFirestore(
  userId: string,
  orderId: string,
  newStatus: string,
  cancellationReason?: string
) {
  if (!(await ensureOwnerTokenReady(userId))) {
    return false;
  }
  const safeOrderId = sanitizeFirestoreId(orderId, 'ord');
  const path = `orders/${safeOrderId}`;
  try {
    const orderRef = doc(db, 'orders', safeOrderId);
    await updateDoc(orderRef, {
      orderStatus: String(newStatus).slice(0, 50),
      cancellationReason: cancellationReason ? String(cancellationReason).slice(0, 500) : null,
      cancellationDate: cancellationReason ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
    return true;
  } catch (error: any) {
    if (error?.code === 'not-found' || isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Order status Firestore sync note:', error?.message || error);
      return false;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
    return false;
  }
}

// 6. Update Delivery Notes & Instructions for Courier Personnel
export async function updateOrderNotesInFirestore(
  userId: string,
  orderId: string,
  notes: string
) {
  if (!(await ensureOwnerTokenReady(userId))) {
    return false;
  }
  const safeOrderId = sanitizeFirestoreId(orderId, 'ord');
  const path = `orders/${safeOrderId}`;
  try {
    const orderRef = doc(db, 'orders', safeOrderId);
    await updateDoc(orderRef, {
      deliveryNotes: String(notes || '').slice(0, 500),
      updatedAt: new Date().toISOString(),
    });
    return true;
  } catch (error: any) {
    if (error?.code === 'not-found' || isTransientOfflineError(error) || isSignedOutRaceError(error, userId)) {
      console.warn('Order delivery notes Firestore sync note:', error?.message || error);
      return false;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
    return false;
  }
}

// 7. Insert New Outfit (Clothing Product) to Firestore Database
export interface OutfitProductInput {
  id?: string;
  product_name: string;
  price: number;
  images_urls: string[];
  sizes: ('S' | 'M' | 'L' | 'XL' | 'XXL' | string)[];
  stock_quantity: number;
  category?: string;
  description?: string;
  fabric?: string;
  colors?: string[];
  discountPercent?: number;
  originalPrice?: number;
}

export async function insertOutfitProductToFirestore(outfit: OutfitProductInput) {
  const productId = sanitizeFirestoreId(outfit.id, `outfit_${Math.random().toString(36).substring(2, 7)}`);
  const path = `products/${productId}`;
  
  const productDocData = {
    id: productId,
    product_name: outfit.product_name,
    title: outfit.product_name, // Compatible with BazaarProduct interface
    price: outfit.price,
    images_urls: outfit.images_urls,
    image: outfit.images_urls[0] || 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80',
    images: outfit.images_urls,
    sizes: outfit.sizes,
    stock_quantity: outfit.stock_quantity,
    stockCount: outfit.stock_quantity,
    inStock: outfit.stock_quantity > 0,
    stockStatus: outfit.stock_quantity > 0 ? (outfit.stock_quantity < 5 ? 'Low Stock' : 'In Stock') : 'Out of Stock',
    category: outfit.category || 'Women Fashion',
    subcategory: 'Ethnic & Modern Outfits',
    description: outfit.description || `${outfit.product_name} - Premium quality designer ethnic & modern wear crafted with fine fabric.`,
    fabric: outfit.fabric || 'Pure Silk / Cotton Blend',
    colors: outfit.colors || ['Maroon', 'Navy Blue', 'Mustard Gold'],
    discountPercent: outfit.discountPercent || 20,
    originalPrice: outfit.originalPrice || Math.round(outfit.price * 1.25),
    rating: 4.8,
    reviewsCount: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (!isRealAuthenticatedFirebaseUser(auth.currentUser)) {
    return { success: false, error: 'Admin sign-in required to write products directly.' };
  }

  try {
    const productRef = doc(db, 'products', productId);
    await setDoc(productRef, productDocData);
    return { success: true, productId, data: productDocData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return { success: false, error };
  }
}
