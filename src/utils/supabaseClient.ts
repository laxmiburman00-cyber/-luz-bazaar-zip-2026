import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { normalizeProductColorVariants } from './productColors';

// Default Supabase Credentials provided by user
const DEFAULT_SUPABASE_KEY = 'sb_publishable_DVMaOX3-1bxr6X8KEbyeWQ_WW2f6E3G';

export interface SupabaseReview {
  id?: string | number;
  product_id: string;
  user_name: string;
  user_id?: string;
  rating: number;
  review_text: string;
  images_urls?: string[];
  helpful_count?: number;
  verified_buyer?: boolean;
  created_at?: string;
}

export interface SupabaseOrder {
  id: string;
  order_number: string;
  user_id?: string;
  customer_name?: string;
  customer_phone?: string;
  total_amount: number;
  currency?: string;
  payment_method?: string;
  payment_status?: string;
  order_status?: string;
  cj_order_id?: string;
  cj_order_status?: string;
  tracking_url?: string;
  shipping_address?: any;
  items?: any;
  tracking_id?: string;
  courier_partner?: string;
  created_at?: string;
}

export interface SupabaseProduct {
  id: string;
  product_name: string;
  price: number;
  images_urls: string[];
  sizes: string[];
  stock_quantity: number;
  in_stock?: boolean;
  category?: string;
  fabric?: string;
  description?: string;
  rating?: number;
  reviews_count?: number;
}

// Get saved Supabase URL from localStorage or environment
export function getStoredSupabaseUrl(): string {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem('luz_supabase_url');
    if (local && local.trim()) return local.trim();
  }
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  if (envUrl && envUrl.trim()) return envUrl.trim();
  return '';
}

// Get saved Supabase Key from localStorage or environment
export function getStoredSupabaseKey(): string {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem('luz_supabase_key');
    if (local && local.trim()) return local.trim();
  }
  const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';
  if (envKey && envKey.trim()) return envKey.trim();
  return DEFAULT_SUPABASE_KEY;
}

// Save Supabase Configuration in browser
export function saveSupabaseConfig(url: string, key: string): void {
  if (typeof window !== 'undefined') {
    if (url) localStorage.setItem('luz_supabase_url', url.trim());
    if (key) localStorage.setItem('luz_supabase_key', key.trim());
    _cachedClient = null; // Invalidate cache so client re-inits
  }
}

let _cachedClient: SupabaseClient | null = null;

// Initialize Supabase Client dynamically
export function getSupabaseClient(): SupabaseClient | null {
  const url = getStoredSupabaseUrl();
  const key = getStoredSupabaseKey();

  if (!url || !url.startsWith('https://') || url === 'https://supabase.co') {
    return null;
  }

  if (!_cachedClient) {
    try {
      _cachedClient = createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        }
      });
    } catch (err) {
      console.warn('Failed to initialize Supabase client:', err);
      return null;
    }
  }

  return _cachedClient;
}

// Check if Supabase has a valid project URL configured
export function isSupabaseActive(): boolean {
  const url = getStoredSupabaseUrl();
  return !!(url && url.startsWith('https://') && url.includes('.supabase.co'));
}

// ============================================================================
// 1. REVIEWS & RATINGS SERVICE (SUPABASE + LOCAL RESILIENT SYNC)
// ============================================================================

const LOCAL_REVIEWS_STORAGE_KEY = 'luz_local_reviews_cache';

function getLocalReviewsCache(): Record<string, SupabaseReview[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_REVIEWS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveLocalReviewsCache(cache: Record<string, SupabaseReview[]>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_REVIEWS_STORAGE_KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn('LocalStorage quota note on saving reviews cache');
  }
}

/**
 * Fetch real customer reviews for a specific product
 * 1. Fetches from backend /api/reviews and optional Supabase client
 * 2. Merges with local cache so newly submitted reviews always appear instantly
 */
export async function fetchProductReviewsFromSupabase(productId: string): Promise<SupabaseReview[]> {
  const localCache = getLocalReviewsCache();
  const localProductReviews = localCache[productId] || [];
  let serverReviews: SupabaseReview[] = [];

  try {
    const resp = await fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`);
    if (resp.ok) {
      const payload = await resp.json();
      if (payload?.success && Array.isArray(payload.reviews)) {
        serverReviews = payload.reviews;
      }
    }
  } catch {
    // Non-fatal; continue with Supabase/local cache
  }

  const mergeReviews = (primary: SupabaseReview[], secondary: SupabaseReview[]): SupabaseReview[] => {
    const seenIds = new Set<string>();
    const merged: SupabaseReview[] = [];
    for (const r of [...primary, ...secondary]) {
      const key = String(r?.id || `${r?.user_name}_${r?.review_text}_${r?.created_at}`);
      if (!seenIds.has(key)) {
        seenIds.add(key);
        merged.push(r);
      }
    }
    return merged;
  };

  const client = getSupabaseClient();
  if (!client) {
    return mergeReviews(serverReviews, localProductReviews);
  }

  try {
    const { data, error } = await client
      .from('reviews')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch reviews warning:', error.message);
      return mergeReviews(serverReviews, localProductReviews);
    }

    if (data && Array.isArray(data)) {
      return mergeReviews(data as SupabaseReview[], mergeReviews(serverReviews, localProductReviews));
    }

    return mergeReviews(serverReviews, localProductReviews);
  } catch (err) {
    console.warn('Error fetching reviews from Supabase:', err);
    return mergeReviews(serverReviews, localProductReviews);
  }
}

/**
 * Submit a new real review for a product
 * Saves to backend server (/api/reviews), optional Supabase, and local cache
 */
export async function submitReviewToSupabase(review: {
  product_id: string;
  user_name: string;
  user_id?: string;
  rating: number;
  review_text: string;
  images_urls?: string[];
}): Promise<{ success: boolean; review: SupabaseReview; source: 'supabase' | 'local' }> {
  const newReviewRecord: SupabaseReview = {
    id: `rev_${Date.now()}`,
    product_id: review.product_id,
    user_name: review.user_name.trim() || 'Verified Shopper',
    user_id: review.user_id || 'anonymous',
    rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
    review_text: review.review_text.trim(),
    images_urls: review.images_urls || [],
    helpful_count: 1,
    verified_buyer: true,
    created_at: new Date().toISOString()
  };

  // 1. Always persist in local cache first for instant feedback
  const localCache = getLocalReviewsCache();
  const currentReviews = localCache[review.product_id] || [];
  localCache[review.product_id] = [newReviewRecord, ...currentReviews];
  saveLocalReviewsCache(localCache);

  // 2. Persist to backend server database (/api/reviews)
  let savedReview = newReviewRecord;
  try {
    const apiResp = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: newReviewRecord.product_id,
        user_name: newReviewRecord.user_name,
        user_id: newReviewRecord.user_id,
        rating: newReviewRecord.rating,
        review_text: newReviewRecord.review_text,
        images_urls: newReviewRecord.images_urls
      })
    });
    if (apiResp.ok) {
      const apiData = await apiResp.json();
      if (apiData?.success && apiData.review) {
        savedReview = apiData.review;
      }
    }
  } catch {
    // Non-fatal; local cache remains
  }

  // 3. Persist to Supabase Cloud PostgreSQL if configured
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('reviews')
        .insert([{
          product_id: newReviewRecord.product_id,
          user_name: newReviewRecord.user_name,
          user_id: newReviewRecord.user_id,
          rating: newReviewRecord.rating,
          review_text: newReviewRecord.review_text,
          images_urls: newReviewRecord.images_urls,
          helpful_count: 1,
          verified_buyer: true,
          created_at: newReviewRecord.created_at
        }])
        .select();

      if (!error && data && data.length > 0) {
        return { success: true, review: data[0], source: 'supabase' };
      }
      if (error) {
        console.warn('Supabase review insert notice (saved locally):', error.message);
      }
    } catch (sbErr) {
      console.warn('Supabase network insert error (saved locally):', sbErr);
    }
  }

  return { success: true, review: savedReview, source: 'local' };
}

// ============================================================================
// 2. ORDERS SYNC SERVICE (SUPABASE POSTGRESQL)
// ============================================================================

export async function syncOrderToSupabase(order: SupabaseOrder): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !order.user_id) return false;

  try {
    const { error } = await client
      .from('orders')
      .upsert([{
        id: order.id,
        order_number: order.order_number,
        user_id: order.user_id,
        customer_name: order.customer_name || 'Customer',
        customer_phone: order.customer_phone || '',
        total_amount: order.total_amount,
        currency: order.currency || 'INR',
        payment_method: order.payment_method || 'cod',
        payment_status: order.payment_status || 'Pending',
        order_status: order.order_status || 'placed',
        shipping_address: order.shipping_address || {},
        items: order.items || [],
        cj_order_id: order.cj_order_id || null,
        cj_order_status: order.cj_order_status || null,
        tracking_id: order.tracking_id || '',
        tracking_url: order.tracking_url || '',
        courier_partner: order.courier_partner || 'Delhivery',
        created_at: order.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }], { onConflict: 'id' });

    if (error) {
      console.warn('Supabase order sync note:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Failed to sync order to Supabase:', err);
    return false;
  }
}

export async function fetchUserOrdersFromSupabase(userId: string): Promise<SupabaseOrder[]> {
  const client = getSupabaseClient();
  if (!client || !userId) return [];

  try {
    const { data, error } = await client
      .from('orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data)) {
      return [];
    }
    return data as SupabaseOrder[];
  } catch {
    return [];
  }
}

export async function fetchAdminOrdersFromSupabase(): Promise<{
  connected: boolean;
  orders: any[];
  error?: string;
}> {
  // Admin order reads are strictly served through authenticated backend /api/admin/orders
  return { connected: isSupabaseActive(), orders: [] };
}

export async function updateAdminOrderInSupabase(
  _idOrOrderNumber: string,
  _updates: {
    status?: string;
    trackingId?: string;
    trackingUrl?: string;
    courierPartner?: string;
  }
): Promise<boolean> {
  // Admin order updates are strictly served through authenticated backend /api/admin/orders/*
  return false;
}

// ============================================================================
// 3. PRODUCTS & OUTFITS SYNC SERVICE (SUPABASE POSTGRESQL)
// ============================================================================

export interface SupabaseAdminProductPayload {
  id: string;
  sku?: string;
  product_name: string;
  price: number;
  original_price?: number;
  images_urls: string[];
  sizes: string[];
  colors?: string[];
  variants?: any[];
  stock_quantity: number;
  in_stock?: boolean;
  status?: 'active' | 'disabled';
  category?: string;
  subcategory?: string;
  fabric?: string;
  description?: string;
  rating?: number;
  reviews_count?: number;
  cj_pid?: string | null;
  retail_price_usd?: number;
}

function mapSupabaseRowToAdminProduct(row: any) {
  const images = Array.isArray(row.images_urls) ? row.images_urls : [];
  const price = Number(row.price) || 0;
  const origPrice = Number(row.original_price) || Math.round(price * 1.4);
  const statusVal: 'active' | 'disabled' =
    row.status === 'disabled' || row.in_stock === false ? 'disabled' : 'active';
  return normalizeProductColorVariants({
    id: String(row.id),
    sku: row.sku || undefined,
    supplierSku: row.sku || undefined,
    cjSku: row.sku || undefined,
    cjPid: row.cj_pid || undefined,
    title: row.product_name || row.title || 'Untitled Product',
    product_name: row.product_name || row.title || 'Untitled Product',
    brand: 'CJ Direct Fashion',
    category: row.category || 'women_western',
    subcategory: row.subcategory || 'CJ Dropshipping',
    price,
    originalPrice: origPrice,
    discountPercent: origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0,
    retailPriceUSD: row.retail_price_usd ? Number(row.retail_price_usd) : Number((price * 0.0115).toFixed(2)),
    rating: Number(row.rating) || 4.7,
    reviewsCount: Number(row.reviews_count) || 12,
    image: images[0] || '',
    images,
    images_urls: images,
    ...(row.color_images && typeof row.color_images === 'object' ? { colorImages: row.color_images } : {}),
    sizes: Array.isArray(row.sizes) ? row.sizes : ['S', 'M', 'L', 'XL'],
    colors: Array.isArray(row.colors) ? row.colors : [],
    variants: Array.isArray(row.variants) ? row.variants : [],
    stock_quantity: Number(row.stock_quantity ?? 100),
    stockCount: Number(row.stock_quantity ?? 100),
    inStock: statusVal === 'active' && Number(row.stock_quantity ?? 100) > 0,
    status: statusVal,
    stockStatus: statusVal === 'active' ? ('In Stock' as const) : ('Out of Stock' as const),
    description: row.description || '',
    fabric: row.fabric || 'Export Grade',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export async function syncProductToSupabase(product: SupabaseProduct): Promise<boolean> {
  return bulkUpsertProductsToSupabase([product]);
}

export async function fetchAdminProductsFromSupabase(): Promise<{
  connected: boolean;
  products: any[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { connected: false, products: [] };
  }

  try {
    const { data, error } = await client
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return { connected: true, products: [], error: error.message };
    }

    return {
      connected: true,
      products: (data || []).map(mapSupabaseRowToAdminProduct),
    };
  } catch (err: any) {
    return { connected: true, products: [], error: err?.message || 'Supabase fetch failed' };
  }
}

export async function bulkUpsertProductsToSupabase(
  products: SupabaseAdminProductPayload[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || products.length === 0) return false;

  const now = new Date().toISOString();
  const normalizedPayloads = products.map((product) => {
    const normalized = normalizeProductColorVariants({
      id: product.id,
      title: product.product_name,
      product_name: product.product_name,
      category: product.category || 'Women Outfits',
      subcategory: product.subcategory || 'CJ Dropshipping',
      image: product.images_urls?.[0] || '',
      images: product.images_urls || [],
      images_urls: product.images_urls || [],
      colors: product.colors || [],
      colorImages: {} as Record<string, string>,
      variants: product.variants || [],
      sizes: product.sizes || [],
    });

    const enrichedVariants = Array.isArray(normalized.variants) && normalized.variants.length > 0
      ? normalized.variants
      : (normalized.colors || []).map((c) => ({
          sku: `${product.sku || product.id}-${c.slice(0, 3).toUpperCase()}`,
          color: c,
          size: (normalized.sizes && normalized.sizes[0]) || 'Standard',
          stock: 40,
          image: normalized.colorImages?.[c] || normalized.image || '',
        }));

    return {
      raw: product,
      normalized,
      enrichedVariants,
    };
  });

  const fullRows = normalizedPayloads.map(({ raw: product, normalized, enrichedVariants }) => ({
    id: product.id,
    sku: product.sku || null,
    product_name: product.product_name,
    price: product.price,
    original_price: product.original_price || Math.round(product.price * 1.4),
    images_urls: normalized.images_urls || product.images_urls,
    sizes: product.sizes,
    colors: normalized.colors || product.colors || [],
    variants: enrichedVariants,
    stock_quantity: product.stock_quantity,
    in_stock: product.status ? product.status === 'active' : product.stock_quantity > 0,
    status: product.status || 'active',
    category: product.category || 'Women Outfits',
    subcategory: product.subcategory || 'CJ Dropshipping',
    fabric: product.fabric || 'Export Grade',
    description: product.description || '',
    rating: product.rating || 4.7,
    reviews_count: product.reviews_count || 1,
    cj_pid: product.cj_pid || null,
    retail_price_usd: product.retail_price_usd || null,
    updated_at: now,
  }));

  try {
    const { error } = await client.from('products').upsert(fullRows, { onConflict: 'id' });
    if (!error) return true;

    // Fallback to minimal core schema if optional columns (sku/status/variants) haven't been migrated yet
    console.warn('Supabase full product upsert note, trying core columns:', error.message);
    const coreRows = products.map((product) => ({
      id: product.id,
      product_name: product.product_name,
      price: product.price,
      images_urls: product.images_urls,
      sizes: product.sizes,
      stock_quantity: product.stock_quantity,
      in_stock: product.status ? product.status === 'active' : product.stock_quantity > 0,
      category: product.category || 'Women Outfits',
      fabric: product.fabric || 'Export Grade',
      description: product.description || '',
      rating: product.rating || 4.7,
      reviews_count: product.reviews_count || 1,
    }));
    const { error: coreErr } = await client.from('products').upsert(coreRows, { onConflict: 'id' });
    if (coreErr) {
      console.warn('Supabase core product upsert note:', coreErr.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Failed to upsert products to Supabase:', err);
    return false;
  }
}

export async function updateProductInSupabase(
  id: string,
  updates: {
    title?: string;
    price?: number;
    status?: 'active' | 'disabled';
    colors?: string[];
    colorImages?: Record<string, string>;
    images?: string[];
  }
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.title !== undefined) payload.product_name = updates.title;
  if (updates.price !== undefined) payload.price = updates.price;
  if (updates.status !== undefined) {
    payload.status = updates.status;
    payload.in_stock = updates.status === 'active';
  }
  if (updates.images !== undefined) payload.images_urls = updates.images;
  if (updates.colors !== undefined) payload.colors = updates.colors;
  if (updates.colors && updates.colorImages) {
    payload.variants = updates.colors.map((c) => ({
      sku: `${id}-${c.slice(0, 3).toUpperCase()}`,
      color: c,
      size: 'Standard',
      stock: 40,
      image: updates.colorImages?.[c] || updates.images?.[0] || '',
    }));
  }

  try {
    const { error } = await client.from('products').update(payload).eq('id', id);
    if (!error) return true;

    // Fallback without optional columns (`status`, `updated_at`, `variants`, `colors`)
    const corePayload: Record<string, any> = {};
    if (updates.title !== undefined) corePayload.product_name = updates.title;
    if (updates.price !== undefined) corePayload.price = updates.price;
    if (updates.status !== undefined) corePayload.in_stock = updates.status === 'active';
    if (updates.images !== undefined) corePayload.images_urls = updates.images;
    const { error: coreErr } = await client.from('products').update(corePayload).eq('id', id);
    return !coreErr;
  } catch (err) {
    console.warn('Supabase updateProduct failed:', err);
    return false;
  }
}

export async function bulkUpdateProductStatusInSupabase(
  ids: string[],
  status: 'active' | 'disabled'
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || ids.length === 0) return false;

  try {
    const { error } = await client
      .from('products')
      .update({
        status,
        in_stock: status === 'active',
        updated_at: new Date().toISOString(),
      })
      .in('id', ids);

    if (!error) return true;

    const { error: coreErr } = await client
      .from('products')
      .update({ in_stock: status === 'active' })
      .in('id', ids);
    return !coreErr;
  } catch (err) {
    console.warn('Supabase bulk status update failed:', err);
    return false;
  }
}
