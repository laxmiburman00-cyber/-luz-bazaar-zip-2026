import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import axios from 'axios';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SYNCED_CJ_DROPSHIP_OUTFITS } from '../data/syncedCjOutfits.ts';
import { getEffectiveIntegrationKeys } from './adminSettingsService.ts';
import { isLikelySizeToken, normalizeProductColorVariants } from '../utils/productColors.ts';

export interface AdminProductRecord {
  id: string;
  sku: string;
  supplierSku?: string;
  cjSku?: string;
  cjPid?: string | null;
  title: string;
  product_name: string;
  brand?: string;
  category: string;
  subcategory: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  retailPriceUSD: number;
  rating: number;
  reviewsCount: number;
  image: string;
  images: string[];
  images_urls: string[];
  colorImages?: Record<string, string>;
  sizes: string[];
  colors: string[];
  variants: Array<{
    sku: string;
    size: string;
    color: string;
    stock: number;
    priceUSD: number;
  }>;
  description: string;
  fabric?: string;
  sellerName?: string;
  stock_quantity: number;
  stockCount: number;
  inStock: boolean;
  status: 'active' | 'disabled';
  stockStatus: 'In Stock' | 'Out of Stock' | 'Low Stock';
  supplierStock?: number;
  supplierFeedSource?: string;
  createdAt?: string;
  updatedAt?: string;
}

const CJ_BASE_URL = 'https://developers.cjdropshipping.com/api2.0/v1';

let cjTokenCache: { token: string; expiresAt: number } | null = null;

export function getServerSupabaseClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || !key || !url.startsWith('https://')) {
    return null;
  }

  try {
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  } catch (err) {
    console.warn('Server Supabase client init notice:', err);
    return null;
  }
}

export function getAdminIntegrationStatus() {
  const effective = getEffectiveIntegrationKeys();
  const hasCjKey = Boolean(effective.cjAccessToken || effective.cjApiKey);
  const hasSupabase = Boolean(
    (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim() &&
    (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      ''
    ).trim()
  );
  return {
    cjApiConfigured: hasCjKey,
    supabaseConfigured: hasSupabase
  };
}

function getStoragePaths(): { primary: string; tmp: string } {
  return {
    primary: path.join(process.cwd(), 'data', 'custom_products_db.json'),
    tmp: path.join('/tmp', 'luz_custom_products_db.json')
  };
}

const CJ_TOKEN_CACHE_PATH = path.join('/tmp', 'luz_cj_access_token_cache.json');

export function readStoredCustomProducts(): AdminProductRecord[] {
  const { primary, tmp } = getStoragePaths();
  const candidates = [tmp, primary];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Strip out broken fallback drafts that used placeholder images instead of real CJ products
          return parsed.filter(
            (item: any) =>
              item &&
              item.supplierFeedSource !== 'CJ_CATALOG_FALLBACK' &&
              !(
                typeof item.title === 'string' &&
                item.title.startsWith('CJ Imported Item (') &&
                item.image === '/assets/cj/CJDS215057105EV.jpg'
              )
          );
        }
      }
    } catch {
      // Ignore corrupt/unreadable file and try next candidate
    }
  }
  return [];
}

export function writeStoredCustomProducts(products: AdminProductRecord[]): void {
  const { primary, tmp } = getStoragePaths();
  try {
    const dir = path.dirname(primary);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(primary, JSON.stringify(products, null, 2), 'utf-8');
  } catch {
    // Primary workspace dir may be read-only in Vercel serverless
  }
  try {
    fs.writeFileSync(tmp, JSON.stringify(products, null, 2), 'utf-8');
  } catch {
    // Ignore /tmp failure
  }
}

function stripHtmlTags(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCjSellPriceUSD(rawPrice: unknown): number {
  if (typeof rawPrice === 'number' && !Number.isNaN(rawPrice)) return rawPrice;
  const str = String(rawPrice || '').trim();
  if (!str) return 24.99;
  const matches = str.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return 24.99;
  const first = parseFloat(matches[0]);
  return Number.isFinite(first) && first > 0 ? first : 24.99;
}

function mapCjCategory(categoryName?: string, sku?: string, title?: string): { category: string; subcategory: string } {
  const titleText = String(title || '').toLowerCase();
  const text = `${titleText} ${categoryName || ''} ${sku || ''}`.toLowerCase();
  const isWomen = /\b(women|woman|women's|female|lady|ladies)\b/i.test(titleText) ||
    (!/\b(men|man|men's|male|boys|boy's|kid|kids|children)\b/i.test(titleText) && /\b(women|woman|women's|female|lady|ladies)\b/i.test(text));
  const isKids = /\b(boy|boys|boys'|girl|girls|girls'|kid|kids|children|children's|toddler)\b/i.test(titleText) && !/\b(women|women's|men|men's)\b/i.test(titleText);
  if (/\b(jean|jeans|denim|trouser|trousers|pants|pant|cargo)\b/i.test(text)) {
    return {
      category: isKids ? 'kids' : isWomen ? 'women_western' : 'men',
      subcategory: 'Jeans & Trousers'
    };
  }
  if (/\b(shoe|shoes|sneaker|sneakers|footwear|boot|boots|sandal|sandals|slipper|slippers|loafer|loafers)\b/i.test(text)) {
    return {
      category: isWomen ? 'women_western' : 'men',
      subcategory: 'Shoes & Sneakers'
    };
  }
  if (text.includes('men') && !text.includes('women')) {
    return { category: 'men', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Casual Wear' };
  }
  if (text.includes('ethnic') || text.includes('saree') || text.includes('kurta')) {
    return { category: 'women_ethnic', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Ethnic Wear' };
  }
  if (text.includes('electron') || text.includes('watch') || text.includes('audio') || text.includes('gadget')) {
    return { category: 'electronics', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Electronics' };
  }
  if (text.includes('jewel') || text.includes('ring') || text.includes('necklace')) {
    return { category: 'jewellery', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Jewellery' };
  }
  if (text.includes('bag')) {
    return { category: 'bags_footwear', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Bags & Accessories' };
  }
  if (text.includes('home') || text.includes('kitchen')) {
    return { category: 'home_kitchen', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Home & Kitchen' };
  }
  return { category: 'women_western', subcategory: categoryName && !/cj/i.test(categoryName) ? categoryName : 'Western Wear' };
}

let lastCjApiCallAt = 0;
async function waitForCjQps(minGapMs = 1180): Promise<void> {
  const now = Date.now();
  const waitMs = lastCjApiCallAt + minGapMs - now;
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastCjApiCallAt = Date.now();
}

async function cjGetWithRateLimit(url: string, config: { params?: Record<string, any>; headers: Record<string, string>; timeout?: number }) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await waitForCjQps(attempt === 0 ? 1250 : 1800 * (attempt + 1));
    try {
      const res = await axios.get(url, { timeout: 12000, ...config });
      const msg = String(res.data?.message || '');
      if ((res.status === 429 || /too many requests|qps limit/i.test(msg)) && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 1800 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = String(err?.response?.data?.message || err?.message || '');
      if ((status === 429 || /too many requests|qps limit/i.test(msg)) && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 1800 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  await waitForCjQps(2500);
  return axios.get(url, { timeout: 12000, ...config });
}

function getKeyFingerprint(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex').slice(0, 16);
}

function readDiskTokenCache(fingerprint: string): string | null {
  try {
    if (fs.existsSync(CJ_TOKEN_CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CJ_TOKEN_CACHE_PATH, 'utf-8'));
      if (
        parsed &&
        parsed.fingerprint === fingerprint &&
        typeof parsed.token === 'string' &&
        parsed.token.length > 10 &&
        Number(parsed.expiresAt) > Date.now() + 60_000
      ) {
        return parsed.token;
      }
    }
  } catch {
    // Ignore disk cache read errors
  }
  return null;
}

function writeDiskTokenCache(fingerprint: string, token: string, expiresAt: number): void {
  try {
    fs.writeFileSync(
      CJ_TOKEN_CACHE_PATH,
      JSON.stringify({ fingerprint, token, expiresAt }, null, 2),
      'utf-8'
    );
  } catch {
    // Ignore /tmp write errors
  }
}

async function resolveCjAccessTokenWithDetails(): Promise<{ token: string | null; error?: string }> {
  const effective = getEffectiveIntegrationKeys();
  const directToken = effective.cjAccessToken;
  if (directToken) return { token: directToken };

  const apiKey = effective.cjApiKey;
  if (!apiKey) {
    return {
      token: null,
      error: 'CJ API Key not configured. Go to Admin Panel → Settings and save your CJ Dropshipping API Key.'
    };
  }

  const fingerprint = getKeyFingerprint(apiKey);

  if (cjTokenCache && Date.now() < cjTokenCache.expiresAt) {
    return { token: cjTokenCache.token };
  }

  const diskToken = readDiskTokenCache(fingerprint);
  if (diskToken) {
    cjTokenCache = { token: diskToken, expiresAt: Date.now() + 6 * 60 * 60 * 1000 };
    return { token: diskToken };
  }

  // If user pasted a raw CJ JWT / long bearer token directly
  if (apiKey.split('.').length === 3 && apiKey.length > 60) {
    const exp = Date.now() + 10 * 60 * 60 * 1000;
    cjTokenCache = { token: apiKey, expiresAt: exp };
    writeDiskTokenCache(fingerprint, apiKey, exp);
    return { token: apiKey };
  }

  try {
    const authPayload: Record<string, string> = { apiKey };
    if (process.env.CJ_EMAIL && process.env.CJ_PASSWORD) {
      authPayload.email = process.env.CJ_EMAIL.trim();
      authPayload.password = process.env.CJ_PASSWORD.trim();
    }

    await waitForCjQps(1250);
    const tokenRes = await axios.post(`${CJ_BASE_URL}/authentication/getAccessToken`, authPayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 12000
    });
    lastCjApiCallAt = Date.now();

    const tokenData = tokenRes.data?.data;
    const accessToken = tokenData?.accessToken;
    if (tokenRes.data?.result && accessToken) {
      const exp = Date.now() + 6 * 60 * 60 * 1000;
      cjTokenCache = { token: accessToken, expiresAt: exp };
      writeDiskTokenCache(fingerprint, accessToken, exp);
      return { token: accessToken };
    }

    const cjErrMsg = tokenRes.data?.message || 'CJ rejected the API key during token authentication.';
    console.warn('CJ getAccessToken failed:', cjErrMsg);
    return { token: null, error: `CJ Auth Error: ${cjErrMsg}` };
  } catch (err: any) {
    const errMsg = err?.response?.data?.message || err?.message || 'Unable to authenticate with CJ Dropshipping API';
    console.warn('CJ getAccessToken exception:', errMsg);
    return { token: null, error: `CJ Auth Error: ${errMsg}` };
  }
}

export async function resolveCjAccessToken(): Promise<string | null> {
  const res = await resolveCjAccessTokenWithDetails();
  return res.token;
}

function extractCjIdentifier(rawInput: string): { cleanSku: string; pidCandidate: string | null } {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return { cleanSku: '', pidCandidate: null };

  // Support pasting a full cjdropshipping.com product URL like .../product/xxx-p-123456.html
  if (/^https?:\/\//i.test(trimmed)) {
    const pMatch = trimmed.match(/-p-([A-Za-z0-9-]+)(?:\.html)?/i);
    if (pMatch?.[1]) {
      return { cleanSku: pMatch[1].toUpperCase(), pidCandidate: pMatch[1] };
    }
    try {
      const urlObj = new URL(trimmed);
      const qSku = urlObj.searchParams.get('sku') || urlObj.searchParams.get('productSku') || urlObj.searchParams.get('id');
      if (qSku) {
        return { cleanSku: qSku.trim().toUpperCase(), pidCandidate: qSku.trim() };
      }
    } catch {
      // Fall through
    }
  }

  const isPidLike = /^[0-9]{15,}$/.test(trimmed) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
  return {
    cleanSku: trimmed.toUpperCase(),
    pidCandidate: isPidLike ? trimmed : null
  };
}

function parseUrlCollection(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.flatMap((entry) => {
      if (typeof entry === 'string') return parseUrlCollection(entry);
      if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        return parseUrlCollection(obj.url || obj.image || obj.src || obj.imgUrl);
      }
      return [];
    });
  }
  if (typeof val === 'string') {
    const str = val.trim();
    if (!str) return [];
    if (str.startsWith('[') && str.endsWith(']')) {
      try {
        const parsed = JSON.parse(str);
        return parseUrlCollection(parsed);
      } catch {
        // Fallback to regex extraction below
      }
    }
    // Split comma/whitespace-separated URLs or extract embedded https URLs cleanly
    const matches = str.match(/https?:\/\/[^\s"'<>]+/g);
    return matches ? matches.map((u) => u.replace(/[,;]+$/, '')) : [];
  }
  return [];
}

function findVerifiedCatalogProduct(
  cleanSku: string,
  markupMultiplier: number,
  customPriceInr?: number
): AdminProductRecord | null {
  const upper = cleanSku.toUpperCase();
  const catalogMatch = (SYNCED_CJ_DROPSHIP_OUTFITS as any[]).find((p) => {
    if (String(p.sku || '').toUpperCase() === upper) return true;
    if (String(p.cjSku || '').toUpperCase() === upper) return true;
    if (Array.isArray(p.variants)) {
      return p.variants.some((v: any) => String(v?.sku || '').toUpperCase() === upper);
    }
    return false;
  });

  if (!catalogMatch) return null;

  const basePrice = Number(catalogMatch.price) || 1499;
  const adjustedPrice =
    customPriceInr && customPriceInr > 0
      ? Math.round(customPriceInr)
      : Math.max(199, Math.round(basePrice * markupMultiplier));
  const images =
    Array.isArray(catalogMatch.images) && catalogMatch.images.length > 0
      ? catalogMatch.images
      : catalogMatch.image
        ? [catalogMatch.image]
        : [];

  return normalizeProductColorVariants({
    ...catalogMatch,
    id: catalogMatch.id || `prod-cj-${upper.toLowerCase()}`,
    sku: catalogMatch.sku || upper,
    cjSku: catalogMatch.cjSku || upper,
    supplierSku: catalogMatch.sku || upper,
    title: catalogMatch.title,
    product_name: catalogMatch.title,
    price: adjustedPrice,
    originalPrice: Math.round(adjustedPrice * 1.45),
    images,
    images_urls: images,
    sizes: catalogMatch.sizes || ['S', 'M', 'L', 'XL'],
    colors: catalogMatch.colors || ['Standard'],
    variants: catalogMatch.variants || [],
    stock_quantity: catalogMatch.stockCount || 100,
    stockCount: catalogMatch.stockCount || 100,
    inStock: true,
    status: 'active',
    stockStatus: 'In Stock',
    updatedAt: new Date().toISOString()
  });
}

async function queryCjProductByExactIdentifier(
  cleanSku: string,
  pidCandidate: string | null,
  accessToken: string
): Promise<{ data: any | null; variants: any[]; matchedVariant: any | null; lastMessage?: string }> {
  const headers = { 'CJ-Access-Token': accessToken };
  let lastMessage = '';

  const tryProductQuery = async (params: Record<string, string>) => {
    const res = await cjGetWithRateLimit(`${CJ_BASE_URL}/product/query`, {
      params,
      headers,
      timeout: 12000
    });
    if (res.data?.message) lastMessage = String(res.data.message);
    if (res.data?.result && res.data?.data) {
      const d = Array.isArray(res.data.data) ? res.data.data[0] : res.data.data;
      if (d && (d.pid || d.productSku || d.productNameEn || d.productName)) {
        return d;
      }
    }
    return null;
  };

  const fetchVariantsByPid = async (pid: string): Promise<any[]> => {
    try {
      const varRes = await cjGetWithRateLimit(`${CJ_BASE_URL}/product/variant/query`, {
        params: { pid },
        headers,
        timeout: 10000
      });
      return Array.isArray(varRes.data?.data) ? varRes.data.data : [];
    } catch {
      return [];
    }
  };

  // Strategy 1: Direct productSku lookup
  let productData = await tryProductQuery({ productSku: cleanSku });

  // Strategy 2: Direct variantSku lookup (users very often copy variant SKU from CJ product page)
  if (!productData) {
    productData = await tryProductQuery({ variantSku: cleanSku });
  }

  // Strategy 3: Direct PID lookup (if user pasted PID or CJ URL)
  if (!productData && pidCandidate) {
    productData = await tryProductQuery({ pid: pidCandidate });
  }

  // Strategy 4: /product/list exact SPU/SKU match
  if (!productData) {
    try {
      const listRes = await cjGetWithRateLimit(`${CJ_BASE_URL}/product/list`, {
        params: { productSku: cleanSku, pageNum: 1, pageSize: 10 },
        headers,
        timeout: 12000
      });
      if (listRes.data?.message) lastMessage = String(listRes.data.message);
      const listItems: any[] = Array.isArray(listRes.data?.data?.list) ? listRes.data.data.list : [];
      const exactListMatch = listItems.find(
        (it) => String(it?.productSku || '').trim().toUpperCase() === cleanSku
      );
      if (exactListMatch?.pid) {
        productData = (await tryProductQuery({ pid: String(exactListMatch.pid) })) || exactListMatch;
      }
    } catch {
      // Continue to variant prefix verification
    }
  }

  // Strategy 5: If user pasted a variant SKU formatted like CJXX235415701AZ (SPU + 01AZ) or SPU-Black-M,
  // search candidate parent SPU ONLY if we verify exact variantSku match inside its variants!
  if (!productData) {
    const candidateSpus = new Set<string>();
    if (cleanSku.includes('-')) {
      candidateSpus.add(cleanSku.split('-')[0]);
    }
    if (/^CJ[A-Z0-9]{9,}[0-9]{2}[A-Z0-9]{2}$/.test(cleanSku) && cleanSku.length >= 13) {
      candidateSpus.add(cleanSku.slice(0, -4));
      candidateSpus.add(cleanSku.slice(0, -2));
    }

    for (const candidateSpu of candidateSpus) {
      if (!candidateSpu || candidateSpu.length < 6) continue;
      try {
        const listRes = await cjGetWithRateLimit(`${CJ_BASE_URL}/product/list`, {
          params: { productSku: candidateSpu, pageNum: 1, pageSize: 10 },
          headers,
          timeout: 12000
        });
        const listItems: any[] = Array.isArray(listRes.data?.data?.list) ? listRes.data.data.list : [];
        for (const item of listItems) {
          if (!item?.pid) continue;
          const variants = await fetchVariantsByPid(String(item.pid));
          const hasExactVariant = variants.some(
            (v: any) => String(v?.variantSku || '').trim().toUpperCase() === cleanSku
          );
          if (hasExactVariant || String(item?.productSku || '').trim().toUpperCase() === cleanSku) {
            const fullDetail = (await tryProductQuery({ pid: String(item.pid) })) || item;
            const fullVariants = Array.isArray(fullDetail.variants) && fullDetail.variants.length > 0
              ? fullDetail.variants
              : variants;
            const matchedVar =
              fullVariants.find((v: any) => String(v?.variantSku || '').trim().toUpperCase() === cleanSku) || null;
            return { data: fullDetail, variants: fullVariants, matchedVariant: matchedVar, lastMessage };
          }
        }
      } catch {
        // Continue
      }
    }
  }

  if (!productData) {
    return { data: null, variants: [], matchedVariant: null, lastMessage };
  }

  const pid = productData.pid ? String(productData.pid) : '';
  let variants: any[] = Array.isArray(productData.variants) ? productData.variants : [];
  if (variants.length === 0 && pid) {
    variants = await fetchVariantsByPid(pid);
  }

  const matchedVariant =
    variants.find((v: any) => String(v?.variantSku || '').trim().toUpperCase() === cleanSku) || null;

  return { data: productData, variants, matchedVariant, lastMessage };
}

export async function fetchSingleSkuFromCjDropshipping(
  rawSku: string,
  options?: { markupMultiplier?: number; usdToInr?: number; customPriceInr?: number; customPriceUSD?: number }
): Promise<{
  sku: string;
  success: boolean;
  source: 'cj_live_api' | 'catalog_sync' | 'cj_error';
  product?: AdminProductRecord;
  notice?: string;
}> {
  const { cleanSku, pidCandidate } = extractCjIdentifier(rawSku);
  const markupMultiplier = Math.max(0.5, Number(options?.markupMultiplier) || 1);
  const usdToInr = Math.max(50, Number(options?.usdToInr) || 87);
  const customPriceUSD = Number(options?.customPriceUSD) > 0 ? Number(Number(options?.customPriceUSD).toFixed(2)) : undefined;
  const customPriceInr = Number(options?.customPriceInr) > 0
    ? Math.round(Number(options?.customPriceInr))
    : customPriceUSD
      ? Math.round(customPriceUSD * usdToInr)
      : undefined;

  if (!cleanSku) {
    return { sku: cleanSku, success: false, source: 'cj_error', notice: 'Empty SKU' };
  }

  const tokenResult = await resolveCjAccessTokenWithDetails();

  if (tokenResult.token) {
    try {
      const lookup = await queryCjProductByExactIdentifier(cleanSku, pidCandidate, tokenResult.token);

      if (lookup.data) {
        const d = lookup.data;
        const pid = d.pid ? String(d.pid) : pidCandidate;
        const title = String(d.productNameEn || d.productName || `Fashion Item`).trim();
        const baseUSD = parseCjSellPriceUSD(
          lookup.matchedVariant?.variantSellPrice ?? d.sellPrice
        );
        const retailUSD = customPriceUSD ?? Number((baseUSD * markupMultiplier).toFixed(2));
        const priceINR = customPriceInr ?? Math.max(99, Math.round(retailUSD * usdToInr));
        const origINR = Math.round(priceINR * 1.45);

        const rawImages: string[] = [];
        const addImage = (url: string) => {
          if (url && /^https?:\/\//i.test(url) && !rawImages.includes(url)) {
            rawImages.push(url);
          }
        };

        // If user pasted a specific variant SKU, prioritize that exact variant's image first
        if (lookup.matchedVariant?.variantImage) {
          parseUrlCollection(lookup.matchedVariant.variantImage).forEach(addImage);
        }
        parseUrlCollection(d.productImage).forEach(addImage);
        parseUrlCollection(d.productImageSet).forEach(addImage);
        parseUrlCollection(d.bigImage).forEach(addImage);
        parseUrlCollection(d.productImg).forEach(addImage);

        const rawVariants = lookup.variants;
        const sizeSet = new Set<string>();
        const canonicalSku = String(d.productSku || cleanSku).trim().toUpperCase();
        const { category, subcategory } = mapCjCategory(d.categoryName, cleanSku, title);

        const parseRawVariant = (v: any) => {
          const variantKey = String(v.variantKey || v.variantNameEn || 'Standard').trim();
          const parts = variantKey.split(/[-/|,]+/).map((s: string) => s.trim()).filter(Boolean);
          let rawColor = parts[0] || 'Standard';
          let size = parts[1] || 'Free Size';

          if (parts.length >= 2 && isLikelySizeToken(parts[0]) && !isLikelySizeToken(parts[1])) {
            size = parts[0];
            rawColor = parts.slice(1).join(' ');
          } else if (parts.length === 1 && isLikelySizeToken(parts[0])) {
            size = parts[0];
            rawColor = String(v.variantColor || v.color || 'Standard').trim() || 'Standard';
          } else if (parts.length > 2 && isLikelySizeToken(parts[parts.length - 1])) {
            size = parts[parts.length - 1];
            rawColor = parts.slice(0, -1).join(' ');
          }
          size = size.replace(/^size\s*/i, '').trim() || 'Free Size';
          const varImgs = parseUrlCollection(v.variantImage || v.image);
          return { v, rawColor, size, varImgs };
        };

        const parsedRawVariants = rawVariants.map(parseRawVariant);

        // Detect bundled multi-style CJ SKUs (e.g. HDCS05 vs HDCS13, C18 vs C19, QC K 1..8)
        const stylePrefixCounts = new Map<string, number>();
        for (const item of parsedRawVariants) {
          const m = item.rawColor.match(/^([A-Z]{1,5}\d{1,4})\s+(.+)$/i);
          if (m) {
            const prefix = m[1].toUpperCase();
            stylePrefixCounts.set(prefix, (stylePrefixCounts.get(prefix) || 0) + 1);
          }
        }
        const coverImgUrl = rawImages[0] || '';
        const coverStylePrefix = (() => {
          if (stylePrefixCounts.size <= 1) return null;
          const coverMatch = parsedRawVariants.find((item) => coverImgUrl && item.varImgs.includes(coverImgUrl));
          const m = coverMatch?.rawColor.match(/^([A-Z]{1,5}\d{1,4})\s+/i);
          if (m) return m[1].toUpperCase();
          return Array.from(stylePrefixCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
        })();

        const filteredParsed = parsedRawVariants.filter((item) => {
          if (coverStylePrefix) {
            const m = item.rawColor.match(/^([A-Z]{1,5}\d{1,4})\s+/i);
            if (!m || m[1].toUpperCase() !== coverStylePrefix) return false;
          }
          const lower = item.rawColor.toLowerCase();
          if (/^(picture\s*color|as\s*shown|[a-z]\d{2,}[a-z0-9]*|qc\s*k\s*\d+|style\s*[a-z0-9]+)$/i.test(lower)) {
            return false;
          }
          return true;
        });
        const workingParsed = filteredParsed.length > 0 ? filteredParsed : parsedRawVariants;

        // Detect split-set variants (e.g. "Suit", "Top", "Pants" or "White set1")
        const nonSetColors = workingParsed.filter(
          (i) => !/\b(set|suit|top|tops|pants|shirt|skirt)\d*$/i.test(i.rawColor.trim())
        );
        const onlySuitParts = workingParsed.every((i) =>
          /^(suit|top|tops|pants|shirt|suspender\s*skirt|skirt|coat)$/i.test(i.rawColor.trim())
        );

        const colorSet = new Set<string>();
        const colorCanonicalMap = new Map<string, string>();
        const colorImagesMap: Record<string, string> = {};
        const normalizeImportedColor = (raw: string): string => {
          let c = String(raw || '').trim();
          c = c
            .replace(/^(?:[A-Z]{1,5}\s*-?\d{1,6}\s+\d*\s*|\d{3,5}\s+)/i, '')
            .replace(/\s+\d{3,5}(?:\s+[A-Za-z]+)*$/i, '')
            .trim();
          c = c
            .replace(/\b(?:as\s+main\s+image|as\s+the\s+picture|as\s+picture|as\s+shown)\b/gi, ' ')
            .replace(/\b(regular|extended|extension|lengthening|lengthened|elongated|thin|thick|thickness|velvet|trousers|pants|top)\b/gi, ' ')
            .replace(/\s+[12A]\s*$/i, '')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/\s+/g, ' ')
            .trim();
          if (/^black\s*tea$/i.test(c)) c = 'Black';
          if (/^picture\s*color$/i.test(c)) c = 'Standard';
          if (/^original\s+cow\s+blue$/i.test(c)) c = 'Indigo Blue';
          if (/^original\s+cow\s+black$/i.test(c)) c = 'Jet Black';
          if (/^retro\s+color$/i.test(c)) c = 'Retro Blue';
          if (/^breen$/i.test(c)) c = 'Olive Green';
          if (!c) return 'Standard';
          const titleCased = c.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
          const lower = titleCased.toLowerCase();
          if (colorCanonicalMap.has(lower)) return colorCanonicalMap.get(lower)!;
          colorCanonicalMap.set(lower, titleCased);
          return titleCased;
        };

        let normalizedVariants = workingParsed
          .filter((item) => {
            if (onlySuitParts) return /suit/i.test(item.rawColor);
            if (nonSetColors.length >= 2 && /\bset\d*$/i.test(item.rawColor.trim())) return false;
            return true;
          })
          .map((item) => {
            const color = onlySuitParts ? 'Standard' : normalizeImportedColor(item.rawColor);
            colorSet.add(color);
            sizeSet.add(item.size);
            item.varImgs.forEach(addImage);
            if (item.varImgs[0] && !colorImagesMap[color]) {
              colorImagesMap[color] = item.varImgs[0];
            }
            return {
              sku: String(item.v.variantSku || `${cleanSku}-${item.size}`),
              size: item.size,
              color,
              ...(item.varImgs[0] ? { image: item.varImgs[0] } : {}),
              stock: Number(item.v.variantVolume ?? item.v.stock ?? 50) || 50,
              priceUSD: Number((parseCjSellPriceUSD(item.v.variantSellPrice ?? baseUSD) * markupMultiplier).toFixed(2))
            };
          });

        // Remove redundant 'Standard' if other real colors are present
        const nonStdColors = Array.from(colorSet).filter((c) => c !== 'Standard');
        let resolvedColors = nonStdColors.length > 0 ? nonStdColors : (colorSet.size > 0 ? Array.from(colorSet) : ['Standard']);
        if (nonStdColors.length > 0 && colorImagesMap['Standard']) {
          delete colorImagesMap['Standard'];
          normalizedVariants = normalizedVariants.map((v) =>
            v.color === 'Standard' ? { ...v, color: nonStdColors[0] } : v
          );
        }
        const primaryCover = rawImages[0] || Object.values(colorImagesMap)[0] || '';
        if (primaryCover && resolvedColors.length === 1 && !colorImagesMap[resolvedColors[0]]) {
          colorImagesMap[resolvedColors[0]] = primaryCover;
        }

        const isShoeProduct = /\b(shoe|shoes|sneaker|sneakers|footwear|boot|boots|sandal|sandals|slipper|slippers|loafer|loafers|trainer|trainers)\b/i.test(
          `${title} ${category} ${subcategory}`
        );
        const resolvedSizes = (() => {
          const rawArr = Array.from(sizeSet);
          if (isShoeProduct) {
            const validIndian = rawArr
              .map((s) => s.replace(/^(size|uk|ind|india)\s*/i, '').trim())
              .filter((s) => /^(?:[5-9]|1[0-2])$/.test(s));
            return validIndian.length >= 3 ? Array.from(new Set(validIndian)) : ['6', '7', '8', '9', '10', '11'];
          }
          return rawArr.length > 0 ? rawArr : ['S', 'M', 'L', 'XL'];
        })();
        const cleanDesc =
          String(d.description || '').trim() ||
          `${title} — Crafted with premium export-grade material and precision tailoring.`;
        const totalStock = normalizedVariants.reduce((sum, v) => sum + (v.stock || 0), 0) || 100;

        const product: AdminProductRecord = normalizeProductColorVariants({
          id: `prod-cj-${cleanSku.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          sku: cleanSku,
          supplierSku: canonicalSku,
          cjSku: cleanSku,
          cjPid: pid,
          title,
          product_name: title,
          brand: 'Luz Direct Fashion',
          category,
          subcategory,
          price: priceINR,
          originalPrice: origINR,
          discountPercent: 31,
          retailPriceUSD: retailUSD,
          ...(customPriceUSD ? { sourcingCostUSD: baseUSD, exchangeRate: usdToInr } : {}),
          rating: 4.8,
          reviewsCount: 42,
          image: primaryCover,
          images: rawImages,
          images_urls: rawImages,
          sizes: resolvedSizes,
          colors: resolvedColors,
          ...(Object.keys(colorImagesMap).length > 0 ? { colorImages: colorImagesMap } : {}),
          variants: normalizedVariants,
          description: cleanDesc,
          fabric: String(d.materialNameEn || 'Export Grade'),
          sellerName: 'Luz Global Direct',
          stock_quantity: totalStock,
          stockCount: totalStock,
          inStock: true,
          status: 'active',
          stockStatus: 'In Stock',
          supplierStock: totalStock,
          supplierFeedSource: 'CJ_OPEN_API_V2',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        return {
          sku: cleanSku,
          success: true,
          source: 'cj_live_api',
          product,
          notice: customPriceInr
            ? `Synced from CJ Live API ($${baseUSD.toFixed(2)}) · Custom price ₹${priceINR.toLocaleString('en-IN')}`
            : `Synced from CJ Live API ($${baseUSD.toFixed(2)} USD)`
        };
      }

      // Live API responded cleanly without finding SKU -> check verified catalog exact match ONLY
      const verifiedCatalog = findVerifiedCatalogProduct(cleanSku, markupMultiplier, customPriceInr);
      if (verifiedCatalog) {
        return {
          sku: cleanSku,
          success: true,
          source: 'catalog_sync',
          product: verifiedCatalog,
          notice: 'Matched exact SKU in synced CJ catalog'
        };
      }

      return {
        sku: cleanSku,
        success: false,
        source: 'cj_error',
        notice: `SKU ${cleanSku} not found on CJ Dropshipping${lookup.lastMessage ? ` (${lookup.lastMessage})` : ''}. Check if this SKU is listed in CJ Dropshipping My Products / Sourcing.`
      };
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.message || 'CJ API request failed';
      const verifiedCatalog = findVerifiedCatalogProduct(cleanSku, markupMultiplier, customPriceInr);
      if (verifiedCatalog) {
        return {
          sku: cleanSku,
          success: true,
          source: 'catalog_sync',
          product: verifiedCatalog,
          notice: `Matched in synced CJ catalog (CJ API notice: ${errMsg})`
        };
      }
      return {
        sku: cleanSku,
        success: false,
        source: 'cj_error',
        notice: `CJ API Error: ${errMsg}`
      };
    }
  }

  // No CJ API key / authentication failed: only match verified local/synced catalog items, NEVER fabricate a wrong-image outfit
  const existingStored = readStoredCustomProducts().find(
    (p) =>
      p.sku?.toUpperCase() === cleanSku ||
      p.cjSku?.toUpperCase() === cleanSku ||
      (Array.isArray(p.variants) && p.variants.some((v) => v.sku?.toUpperCase() === cleanSku))
  );
  if (existingStored) {
    const updatedPrice = customPriceInr ?? existingStored.price;
    return {
      sku: cleanSku,
      success: true,
      source: 'catalog_sync',
      product: {
        ...existingStored,
        price: updatedPrice,
        originalPrice: customPriceInr ? Math.round(customPriceInr * 1.45) : existingStored.originalPrice,
        status: existingStored.status || 'active',
        updatedAt: new Date().toISOString()
      }
    };
  }

  const verifiedCatalog = findVerifiedCatalogProduct(cleanSku, markupMultiplier, customPriceInr);
  if (verifiedCatalog) {
    return {
      sku: cleanSku,
      success: true,
      source: 'catalog_sync',
      product: verifiedCatalog,
      notice: 'Synced from verified CJ catalog'
    };
  }

  return {
    sku: cleanSku,
    success: false,
    source: 'cj_error',
    notice:
      tokenResult.error ||
      'CJ API Key not configured. Add your CJ API Key in Admin → Settings to import the exact outfit for this SKU.'
  };
}

export async function upsertAdminProductsToServerSupabase(
  products: AdminProductRecord[]
): Promise<{ synced: boolean; error?: string }> {
  const sb = getServerSupabaseClient();
  if (!sb || products.length === 0) {
    return { synced: false };
  }

  const now = new Date().toISOString();
  const fullRows = products.map((rawProd) => {
    const p = normalizeProductColorVariants(rawProd);
    const enrichedVariants = (p.variants || []).map((v: any) => ({
      ...v,
      image: v.image || (p.colorImages && v.color ? p.colorImages[v.color] : undefined) || p.image || ''
    }));
    return {
      id: p.id,
      sku: p.sku || null,
      product_name: p.title || p.product_name,
      price: p.price,
      original_price: p.originalPrice || Math.round(p.price * 1.4),
      images_urls: p.images_urls || p.images || [],
      sizes: p.sizes || ['S', 'M', 'L', 'XL'],
      colors: p.colors || [],
      variants: enrichedVariants,
      stock_quantity: p.stock_quantity ?? p.stockCount ?? 100,
      in_stock: p.status !== 'disabled',
      status: p.status || 'active',
      category: p.category || 'women_western',
      subcategory: p.subcategory || 'CJ Dropshipping',
      fabric: p.fabric || 'Export Grade',
      description: p.description || '',
      rating: p.rating || 4.7,
      reviews_count: p.reviewsCount || 1,
      cj_pid: p.cjPid ? String(p.cjPid) : null,
      retail_price_usd: p.retailPriceUSD || null,
      updated_at: now
    };
  });

  try {
    const { error } = await sb.from('products').upsert(fullRows, { onConflict: 'id' });
    if (!error) return { synced: true };

    const coreRows = products.map((p) => ({
      id: p.id,
      product_name: p.title || p.product_name,
      price: p.price,
      images_urls: p.images_urls || p.images || [],
      sizes: p.sizes || ['S', 'M', 'L', 'XL'],
      stock_quantity: p.stock_quantity ?? p.stockCount ?? 100,
      in_stock: p.status !== 'disabled',
      category: p.category || 'women_western',
      fabric: p.fabric || 'Export Grade',
      description: p.description || '',
      rating: p.rating || 4.7,
      reviews_count: p.reviewsCount || 1
    }));
    const { error: coreErr } = await sb.from('products').upsert(coreRows, { onConflict: 'id' });
    if (!coreErr) return { synced: true };
    return { synced: false, error: coreErr.message };
  } catch (err: any) {
    return { synced: false, error: err?.message || 'Supabase upsert error' };
  }
}

export async function fetchAllAdminProductsMerged(): Promise<{
  products: AdminProductRecord[];
  supabaseConfigured: boolean;
  cjApiConfigured: boolean;
}> {
  const status = getAdminIntegrationStatus();
  const productMap = new Map<string, AdminProductRecord>();

  // 1. Seed with static synced CJ outfits
  for (const item of SYNCED_CJ_DROPSHIP_OUTFITS as any[]) {
    const id = String(item.id);
    productMap.set(id, {
      ...item,
      id,
      sku: item.sku || item.cjSku || id,
      product_name: item.product_name || item.title,
      images_urls: item.images_urls || item.images || (item.image ? [item.image] : []),
      sizes: item.sizes || ['S', 'M', 'L', 'XL'],
      colors: item.colors || [],
      variants: item.variants || [],
      stock_quantity: item.stock_quantity ?? item.stockCount ?? 100,
      stockCount: item.stockCount ?? item.stock_quantity ?? 100,
      status: item.status === 'disabled' ? 'disabled' : 'active',
      inStock: item.status !== 'disabled' && item.inStock !== false,
      stockStatus: item.status === 'disabled' ? 'Out of Stock' : (item.stockStatus || 'In Stock')
    });
  }

  // 2. Overlay local custom DB updates (including edits & toggles)
  for (const item of readStoredCustomProducts()) {
    const id = String(item.id);
    const existing = productMap.get(id);
    productMap.set(id, {
      ...(existing || {}),
      ...item,
      id,
      title: item.title || item.product_name || existing?.title || 'Untitled',
      product_name: item.product_name || item.title || existing?.product_name || 'Untitled',
      status: item.status === 'disabled' ? 'disabled' : 'active',
      inStock: item.status !== 'disabled'
    } as AdminProductRecord);
  }

  // 3. Overlay Supabase products if configured server-side
  const sb = getServerSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const id = String(row.id);
          const existing = productMap.get(id);
          const images = Array.isArray(row.images_urls) && row.images_urls.length > 0
            ? row.images_urls
            : (existing?.images || []);
          const rowStatus: 'active' | 'disabled' =
            row.status === 'disabled' || row.in_stock === false ? 'disabled' : 'active';
          productMap.set(id, {
            ...(existing || {}),
            id,
            sku: row.sku || existing?.sku || id,
            title: row.product_name || existing?.title || 'Untitled',
            product_name: row.product_name || existing?.product_name || 'Untitled',
            brand: existing?.brand || 'CJ Direct Fashion',
            category: row.category || existing?.category || 'women_western',
            subcategory: row.subcategory || existing?.subcategory || 'CJ Dropshipping',
            price: Number(row.price) || existing?.price || 0,
            originalPrice: Number(row.original_price) || existing?.originalPrice || Math.round((Number(row.price) || 0) * 1.4),
            discountPercent: existing?.discountPercent || 30,
            retailPriceUSD: row.retail_price_usd ? Number(row.retail_price_usd) : (existing?.retailPriceUSD || Number(((Number(row.price) || 0) * 0.0115).toFixed(2))),
            rating: Number(row.rating) || existing?.rating || 4.7,
            reviewsCount: Number(row.reviews_count) || existing?.reviewsCount || 12,
            image: images[0] || existing?.image || '',
            images,
            images_urls: images,
            ...(row.color_images && typeof row.color_images === 'object'
              ? { colorImages: row.color_images }
              : existing?.colorImages
                ? { colorImages: existing.colorImages }
                : {}),
            sizes: Array.isArray(row.sizes) ? row.sizes : (existing?.sizes || ['S', 'M', 'L', 'XL']),
            colors: Array.isArray(row.colors) && row.colors.length > 0 ? row.colors : (existing?.colors || []),
            variants: Array.isArray(row.variants) && row.variants.length > 0 ? row.variants : (existing?.variants || []),
            description: row.description || existing?.description || '',
            fabric: row.fabric || existing?.fabric || 'Export Grade',
            stock_quantity: Number(row.stock_quantity ?? existing?.stock_quantity ?? 100),
            stockCount: Number(row.stock_quantity ?? existing?.stockCount ?? 100),
            status: rowStatus,
            inStock: rowStatus === 'active',
            stockStatus: rowStatus === 'active' ? 'In Stock' : 'Out of Stock',
            createdAt: row.created_at || existing?.createdAt,
            updatedAt: row.updated_at || existing?.updatedAt
          });
        }
      }
    } catch (err) {
      console.warn('Server Supabase admin products read notice:', err);
    }
  }

  return {
    products: Array.from(productMap.values()).map((prod) => normalizeProductColorVariants(prod)),
    ...status
  };
}
