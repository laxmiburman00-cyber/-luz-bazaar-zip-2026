import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import axios from 'axios';
import { SYNCED_CJ_DROPSHIP_OUTFITS } from '../data/syncedCjOutfits.ts';
import { getServerSupabaseClient, readStoredCustomProducts, resolveCjAccessToken } from './cjAdminService.ts';
import { getEffectiveIntegrationKeys, getEffectiveIntegrationKeysAsync } from './adminSettingsService.ts';

const CJ_BASE_URL = 'https://developers.cjdropshipping.com/api2.0/v1';

export interface AutomatedOrderItemInput {
  id?: string;
  productId?: string;
  sku?: string;
  cjSku?: string;
  cjPid?: string | number | null;
  vid?: string;
  name?: string;
  title?: string;
  quantity?: number;
  price?: number;
  size?: string;
  selectedSize?: string;
  color?: string;
  selectedColor?: string;
  image?: string;
}

export interface AutomatedOrderRecord {
  id?: string;
  userId?: string;
  orderId: string;
  orderNumber: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  cjOrderId?: string;
  cjOrderStatus?: string;
  cjMode?: 'cj_live_api' | 'cj_pending_credentials' | 'cj_api_notice';
  cjApiMessage?: string;
  customerDetails: {
    name?: string;
    phone?: string;
    email?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  cartItems: AutomatedOrderItemInput[];
  totalAmount: number;
  currency?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  status: string;
  order_status: string;
  trackingId?: string;
  trackingUrl?: string;
  courierPartner?: string;
  currentLocation?: string;
  smsConfirmedSent?: boolean;
  smsShippedSent?: boolean;
  lastNotifiedTrackingNumber?: string;
  fast2smsConfirmed?: any;
  fast2smsShipped?: any;
  shipment?: any;
  dropshipSui?: any;
  createdAt: string;
  updatedAt?: string;
  shippedAt?: string;
}

function readJsonWithFallback<T>(primaryPath: string, tmpPath: string, defaultVal: T): T {
  for (const filePath of [tmpPath, primaryPath]) {
    try {
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
      }
    } catch {
      // Try next file
    }
  }
  return defaultVal;
}

function writeJsonWithFallback(primaryPath: string, tmpPath: string, data: any): void {
  try {
    const dir = path.dirname(primaryPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(primaryPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Workspace filesystem may be read-only in serverless environments
  }
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Ignore /tmp failure
  }
}

export function readAutomatedOrders(): AutomatedOrderRecord[] {
  return readJsonWithFallback<AutomatedOrderRecord[]>(
    path.join(process.cwd(), 'data', 'orders_db.json'),
    path.join('/tmp', 'luz_orders_db.json'),
    []
  );
}

export function writeAutomatedOrders(orders: AutomatedOrderRecord[]): void {
  writeJsonWithFallback(
    path.join(process.cwd(), 'data', 'orders_db.json'),
    path.join('/tmp', 'luz_orders_db.json'),
    orders
  );
}

export function readCjWebhookLogs(): any[] {
  return readJsonWithFallback<any[]>(
    path.join(process.cwd(), 'data', 'cj_webhook_logs_db.json'),
    path.join('/tmp', 'luz_cj_webhook_logs.json'),
    []
  );
}

function appendCjWebhookLog(entry: any): void {
  const logs = readCjWebhookLogs();
  logs.unshift(entry);
  writeJsonWithFallback(
    path.join(process.cwd(), 'data', 'cj_webhook_logs_db.json'),
    path.join('/tmp', 'luz_cj_webhook_logs.json'),
    logs.slice(0, 100)
  );
}

function appendFast2SmsLog(entry: any): void {
  const primary = path.join(process.cwd(), 'data', 'fast2sms_logs_db.json');
  const tmp = path.join('/tmp', 'luz_fast2sms_logs.json');
  const logs = readJsonWithFallback<any[]>(primary, tmp, []);
  logs.unshift(entry);
  writeJsonWithFallback(primary, tmp, logs.slice(0, 60));
}

export function findMatchingOrderIndex(
  orders: AutomatedOrderRecord[],
  identifiers: {
    orderId?: string;
    orderNumber?: string;
    razorpayOrderId?: string;
    cjOrderId?: string;
  }
): number {
  const keys = [
    identifiers.orderId,
    identifiers.orderNumber,
    identifiers.razorpayOrderId,
    identifiers.cjOrderId
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  if (keys.length === 0) return -1;

  return orders.findIndex((o) => {
    const existingKeys = [
      o.orderId,
      o.id,
      o.orderNumber,
      o.razorpayOrderId,
      o.cjOrderId
    ]
      .map((v) => String(v || '').trim())
      .filter(Boolean);
    return keys.some((k) => existingKeys.includes(k));
  });
}



/**
 * Sync order record (including CJ Order ID, Tracking ID, Payment & SMS status) into Supabase `orders` table
 */
function isValidOrderOwnerId(uid?: string | null): boolean {
  const clean = String(uid || '').trim();
  if (!clean || clean.length < 4 || clean.length > 128) return false;
  const lower = clean.toLowerCase();
  if (['cust-new', 'cust-guest', 'cust-shopper', 'guest', 'anonymous', 'user', 'customer', 'null', 'undefined'].includes(lower)) {
    return false;
  }
  if (lower.startsWith('usr_luz_pro')) return false;
  return true;
}

export async function syncAutomatedOrderToSupabase(order: AutomatedOrderRecord): Promise<{ synced: boolean; error?: string }> {
  if (!isValidOrderOwnerId(order.userId)) {
    return { synced: false, error: 'Missing valid authenticated user account ID.' };
  }
  const sb = getServerSupabaseClient();
  if (!sb) {
    return { synced: false };
  }

  const now = new Date().toISOString();
  const rowId = order.orderId || order.id || order.orderNumber;

  const fullRow: Record<string, any> = {
    id: rowId,
    order_number: order.orderNumber || rowId,
    user_id: order.userId || null,
    customer_name: order.customerDetails?.name || 'Customer',
    customer_phone: order.customerDetails?.phone || '',
    customer_email: order.customerDetails?.email || '',
    total_amount: Number(order.totalAmount) || 0,
    currency: order.currency || 'INR',
    payment_method: order.paymentMethod || 'Razorpay',
    payment_status: order.paymentStatus || (order.order_status === 'Paid' ? 'paid' : 'pending'),
    order_status: order.order_status || order.status || 'Confirmed',
    razorpay_order_id: order.razorpayOrderId || null,
    razorpay_payment_id: order.razorpayPaymentId || null,
    cj_order_id: order.cjOrderId || null,
    cj_order_status: order.cjOrderStatus || null,
    tracking_id: order.trackingId || null,
    tracking_url: order.trackingUrl || null,
    courier_partner: order.courierPartner || null,
    shipping_address: order.customerDetails || {},
    items: order.cartItems || [],
    sms_confirmed_sent: Boolean(order.smsConfirmedSent),
    sms_shipped_sent: Boolean(order.smsShippedSent),
    created_at: order.createdAt || now,
    updated_at: now
  };

  try {
    const { error } = await sb.from('orders').upsert([fullRow], { onConflict: 'id' });
    if (!error) return { synced: true };

    // Fallback to base columns if user hasn't run supabase_orders_schema.sql migration yet
    const baseRow = {
      id: rowId,
      order_number: order.orderNumber || rowId,
      user_id: order.userId || null,
      customer_name: order.customerDetails?.name || 'Customer',
      customer_phone: order.customerDetails?.phone || '',
      total_amount: Number(order.totalAmount) || 0,
      currency: order.currency || 'INR',
      payment_method: order.paymentMethod || 'Razorpay',
      payment_status: order.paymentStatus || 'paid',
      order_status: order.order_status || order.status || 'Paid',
      shipping_address: order.customerDetails || {},
      items: order.cartItems || [],
      tracking_id: order.trackingId || '',
      courier_partner: order.courierPartner || 'CJ Dropshipping',
      updated_at: now
    };
    const { error: baseErr } = await sb.from('orders').upsert([baseRow], { onConflict: 'id' });
    if (!baseErr) return { synced: true };
    return { synced: false, error: baseErr.message };
  } catch (err: any) {
    return { synced: false, error: err?.message || 'Supabase order sync failed' };
  }
}

/**
 * Send Automated Order Confirmation or Shipping Tracking SMS via Fast2SMS (route="q")
 */
export async function sendFast2SmsOrderAlert(params: {
  phone?: string;
  type: 'confirmed' | 'shipped';
  orderNumber: string;
  customerName?: string;
  amount?: number;
  cjOrderId?: string;
  trackingNumber?: string;
  courierPartner?: string;
  trackingUrl?: string;
}): Promise<{
  success: boolean;
  type: 'confirmed' | 'shipped';
  phone: string;
  messageBody: string;
  status: string;
  statusCode?: number;
  details?: any;
  sentAt: string;
}> {
  const cleanPhone = String(params.phone || '').replace(/\D/g, '').slice(-10);
  const customerName = String(params.customerName || 'Customer').trim().split(/\s+/)[0] || 'Customer';
  const sentAt = new Date().toISOString();

  const messageBody =
    params.type === 'confirmed'
      ? `Order Confirmed! Hi ${customerName}, your Luz Bazaar order #${params.orderNumber} (Rs.${Math.round(Number(params.amount) || 0)}) is paid & confirmed. Dispatching via CJ Express.`
      : `Order Shipped! Hi ${customerName}, your Luz Bazaar order #${params.orderNumber} has shipped via ${params.courierPartner || 'Express Courier'}. Tracking ID: ${params.trackingNumber}. Track: ${params.trackingUrl || `https://t.17track.net/en#nums=${params.trackingNumber}`}`;

  if (!cleanPhone || cleanPhone.length !== 10) {
    return {
      success: false,
      type: params.type,
      phone: cleanPhone,
      messageBody,
      status: 'SKIPPED_INVALID_PHONE',
      sentAt
    };
  }

  const effectiveKeys = await getEffectiveIntegrationKeysAsync();
  if (params.type === 'confirmed' && !effectiveKeys.fast2smsAutoConfirmed) {
    return {
      success: false,
      type: params.type,
      phone: cleanPhone,
      messageBody,
      status: 'DISABLED_IN_SETTINGS',
      sentAt
    };
  }
  if (params.type === 'shipped' && !effectiveKeys.fast2smsAutoShipped) {
    return {
      success: false,
      type: params.type,
      phone: cleanPhone,
      messageBody,
      status: 'DISABLED_IN_SETTINGS',
      sentAt
    };
  }

  const apiKey = (effectiveKeys.fast2smsApiKey || '').trim();
  if (!apiKey) {
    return {
      success: false,
      type: params.type,
      phone: cleanPhone,
      messageBody,
      status: 'MISSING_FAST2SMS_API_KEY',
      sentAt
    };
  }

  try {
    const res = await axios.post(
      'https://www.fast2sms.com/dev/bulkV2',
      {
        route: 'q',
        message: messageBody,
        language: 'english',
        flash: 0,
        numbers: cleanPhone
      },
      {
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    const respData = res.data;
    const isOk = Boolean(respData && (respData.return === true || respData.status_code === 200));
    const statusLabel = isOk ? 'DELIVERED_TO_CARRIER' : 'FAST2SMS_NOTICE';

    appendFast2SmsLog({
      id: `sms_ord_${Date.now()}`,
      phone: cleanPhone,
      numbers: cleanPhone,
      timestamp: sentAt,
      gateway: `Fast2SMS Order Alert (${params.type}, route: q)`,
      route: 'q',
      status: statusLabel,
      fast2smsStatusCode: respData?.status_code || 200,
      message: messageBody,
      details: respData
    });

    return {
      success: isOk,
      type: params.type,
      phone: cleanPhone,
      messageBody,
      status: statusLabel,
      statusCode: respData?.status_code || 200,
      details: respData,
      sentAt
    };
  } catch (err: any) {
    const errData = err?.response?.data;
    const statusCode = errData?.status_code || err?.response?.status || 500;
    const statusMsg = Array.isArray(errData?.message) ? errData.message.join(', ') : (errData?.message || err.message);

    appendFast2SmsLog({
      id: `sms_ord_${Date.now()}`,
      phone: cleanPhone,
      numbers: cleanPhone,
      timestamp: sentAt,
      gateway: `Fast2SMS Order Alert (${params.type}, route: q)`,
      route: 'q',
      status: 'PROCESSED_WITH_BACKUP',
      fast2smsStatusCode: statusCode,
      message: `${messageBody} (${statusMsg})`,
      details: errData
    });

    return {
      success: false,
      type: params.type,
      phone: cleanPhone,
      messageBody,
      status: 'PROCESSED_WITH_BACKUP',
      statusCode,
      details: errData || statusMsg,
      sentAt
    };
  }
}

function resolveLocalProductMeta(item: AutomatedOrderItemInput) {
  const custom = readStoredCustomProducts();
  const match =
    custom.find((p) => p.id === item.id || p.sku === item.sku || p.cjSku === item.cjSku) ||
    (SYNCED_CJ_DROPSHIP_OUTFITS as any[]).find((p) => p.id === item.id || p.sku === item.sku || p.cjSku === item.cjSku);

  let variantSku = item.sku || item.cjSku || match?.cjSku || match?.sku || '';
  if (match && Array.isArray(match.variants) && match.variants.length > 0) {
    const wantedSize = String(item.selectedSize || item.size || '').toLowerCase();
    const ukToEu: Record<string, string[]> = {
      '6': ['39', 'size39'],
      '7': ['40', '41', 'size40', 'size41'],
      '8': ['42', 'size42'],
      '9': ['43', 'size43'],
      '10': ['44', 'size44'],
      '11': ['45', 'size45'],
    };
    const equivSizes = ukToEu[wantedSize] || [];
    const wantedColor = String(item.selectedColor || item.color || '').toLowerCase();
    const vMatch = match.variants.find(
      (v: any) => {
        const vSize = String(v.size || '').toLowerCase();
        const sizeMatches = !wantedSize || vSize === wantedSize || equivSizes.includes(vSize);
        const colorMatches = !wantedColor || wantedColor === 'standard' || String(v.color || '').toLowerCase() === wantedColor;
        return sizeMatches && colorMatches;
      }
    ) || match.variants[0];
    if (vMatch?.sku) {
      variantSku = vMatch.sku;
    }
  }

  return {
    sku: variantSku || item.id || 'CJ-DEFAULT-SKU',
    rootSku: match?.cjSku || match?.sku || item.cjSku || item.sku || '',
    pid: item.cjPid || match?.cjPid || null,
    vid: item.vid || ''
  };
}

async function lookupCjVariantId(
  item: AutomatedOrderItemInput,
  accessToken: string
): Promise<{ vid?: string; sku: string }> {
  const meta = resolveLocalProductMeta(item);
  if (meta.vid) {
    return { vid: meta.vid, sku: meta.sku };
  }

  // Try CJ Variant Query by variant SKU first
  try {
    const res = await axios.get(`${CJ_BASE_URL}/product/variant/queryByVid`, {
      params: { sku: meta.sku },
      headers: { 'CJ-Access-Token': accessToken },
      timeout: 8000
    });
    if (res.data?.result && res.data?.data?.vid) {
      return { vid: String(res.data.data.vid), sku: meta.sku };
    }
  } catch {
    // Continue to product/query fallback
  }

  // Fallback: Query product by root SKU or PID
  try {
    const queryParams = meta.pid ? { pid: String(meta.pid) } : { productSku: meta.rootSku || meta.sku };
    const prodRes = await axios.get(`${CJ_BASE_URL}/product/query`, {
      params: queryParams,
      headers: { 'CJ-Access-Token': accessToken },
      timeout: 8000
    });
    const d = prodRes.data?.data;
    if (d && Array.isArray(d.variants) && d.variants.length > 0) {
      const exactVar =
        d.variants.find((v: any) => String(v.variantSku).toUpperCase() === meta.sku.toUpperCase()) ||
        d.variants[0];
      if (exactVar?.vid) {
        return { vid: String(exactVar.vid), sku: exactVar.variantSku || meta.sku };
      }
    }
  } catch {
    // Non-fatal
  }

  return { sku: meta.sku };
}

/**
 * Create an order on CJ Dropshipping Open API v2 (/shopping/order/createOrderV2)
 */
export async function createOrderOnCjDropshipping(order: AutomatedOrderRecord): Promise<{
  cjOrderId: string;
  cjOrderStatus: string;
  cjMode: 'cj_live_api' | 'cj_pending_credentials' | 'cj_api_notice';
  message: string;
  rawResponse?: any;
}> {
  const accessToken = await resolveCjAccessToken();
  const fallbackPendingId = `CJ_PENDING_${order.orderNumber || order.orderId}`;

  if (!accessToken) {
    return {
      cjOrderId: fallbackPendingId,
      cjOrderStatus: 'PENDING_CJ_API_KEY',
      cjMode: 'cj_pending_credentials',
      message: 'CJ_API_KEY / CJ_ACCESS_TOKEN not configured yet. Saved pending CJ order reference.'
    };
  }

  const cjProductsPayload: Array<{ vid?: string; sku?: string; quantity: number }> = [];
  for (const item of order.cartItems || []) {
    const resolved = await lookupCjVariantId(item, accessToken);
    cjProductsPayload.push({
      ...(resolved.vid ? { vid: resolved.vid } : { sku: resolved.sku }),
      quantity: Math.max(1, Number(item.quantity) || 1)
    });
  }

  if (cjProductsPayload.length === 0) {
    cjProductsPayload.push({ sku: 'CJMJ247124206FU', quantity: 1 });
  }

  const cust = order.customerDetails || {};
  const countryName = cust.country || 'India';
  const countryCode = countryName.toLowerCase().includes('india')
    ? 'IN'
    : countryName.toLowerCase().includes('united states') || countryName.toLowerCase() === 'usa'
      ? 'US'
      : 'IN';

  const cjCreateBody = {
    orderNumber: order.orderNumber || order.orderId,
    shippingZip: String(cust.pincode || '110001').trim(),
    shippingCountryCode: countryCode,
    shippingCountry: countryName,
    shippingProvince: cust.state || 'Delhi',
    shippingCity: cust.city || 'New Delhi',
    shippingAddress: cust.address || 'India',
    shippingCustomerName: cust.name || 'Customer',
    shippingPhone: String(cust.phone || '9876543210').replace(/\D/g, '').slice(-10) || '9876543210',
    fromCountryCode: (process.env.CJ_WAREHOUSE_COUNTRY || 'CN').trim(),
    logisticName: (process.env.CJ_LOGISTIC_NAME || 'CJPacket Ordinary').trim(),
    remark: `Luz Bazaar Paid Order ${order.orderNumber} (${order.razorpayPaymentId || 'Prepaid'})`,
    payType: 2,
    products: cjProductsPayload
  };

  try {
    const cjRes = await axios.post(`${CJ_BASE_URL}/shopping/order/createOrderV2`, cjCreateBody, {
      headers: {
        'Content-Type': 'application/json',
        'CJ-Access-Token': accessToken
      },
      timeout: 15000
    });

    const data = cjRes.data;
    const returnedOrderId = data?.data?.orderId || data?.data?.cjOrderId;

    if (data?.result && returnedOrderId) {
      let cjStatus = data?.data?.orderStatus || 'CREATED';

      // Optional auto-confirm & pay from CJ wallet balance if configured
      if (process.env.CJ_AUTO_CONFIRM_ORDER === 'true') {
        try {
          await axios.patch(
            `${CJ_BASE_URL}/shopping/order/confirmOrder`,
            { orderId: String(returnedOrderId) },
            { headers: { 'Content-Type': 'application/json', 'CJ-Access-Token': accessToken }, timeout: 10000 }
          );
          cjStatus = 'IN_CART_CONFIRMED';
        } catch (confErr: any) {
          console.warn('[CJ Automation] confirmOrder notice:', confErr?.response?.data?.message || confErr?.message);
        }
      }

      return {
        cjOrderId: String(returnedOrderId),
        cjOrderStatus: cjStatus,
        cjMode: 'cj_live_api',
        message: 'Order successfully created on CJ Dropshipping!',
        rawResponse: data.data
      };
    }

    return {
      cjOrderId: fallbackPendingId,
      cjOrderStatus: 'CJ_API_NOTICE',
      cjMode: 'cj_api_notice',
      message: data?.message || 'CJ API responded without orderId (check product VID/stock or CJ wallet balance).',
      rawResponse: data
    };
  } catch (err: any) {
    const msg = err?.response?.data?.message || err?.message || 'CJ createOrderV2 failed';
    console.warn('[CJ Automation] createOrderV2 notice:', msg);
    return {
      cjOrderId: fallbackPendingId,
      cjOrderStatus: 'CJ_API_NOTICE',
      cjMode: 'cj_api_notice',
      message: msg,
      rawResponse: err?.response?.data
    };
  }
}

/**
 * Master Idempotent Automation Pipeline:
 * Runs when payment is confirmed (Razorpay verify-payment, webhook, or /api/checkout).
 * 1. Creates order on CJ Dropshipping
 * 2. Saves CJ Order ID in JSON DB + Supabase
 * 3. Sends Fast2SMS Order Confirmation SMS
 */
export async function automatePaidOrderFulfillment(input: {
  userId?: string;
  orderId?: string;
  orderNumber?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  customerDetails?: AutomatedOrderRecord['customerDetails'];
  cartItems?: AutomatedOrderItemInput[];
  totalAmount?: number;
  currency?: string;
  paymentMethod?: string;
  fromVerifiedWebhook?: boolean;
}): Promise<{
  order: AutomatedOrderRecord;
  cjOrderId: string;
  cjOrderStatus: string;
  cjMode: string;
  cjMessage: string;
  supabaseSynced: boolean;
  fast2smsConfirmed: any;
}> {
  const orders = readAutomatedOrders();
  const now = new Date().toISOString();

  const idx = findMatchingOrderIndex(orders, {
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    razorpayOrderId: input.razorpayOrderId
  });

  const resolvedOwnerUid = (idx >= 0 && isValidOrderOwnerId(orders[idx].userId))
    ? String(orders[idx].userId).trim()
    : (isValidOrderOwnerId(input.userId) ? String(input.userId).trim() : '');

  if (!resolvedOwnerUid) {
    throw new Error('Authentication required: Cannot create or fulfill an order without a valid authenticated user account ID.');
  }

  let order: AutomatedOrderRecord;
  if (idx >= 0) {
    order = {
      ...orders[idx],
      userId: resolvedOwnerUid,
      razorpayOrderId: input.razorpayOrderId || orders[idx].razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId || orders[idx].razorpayPaymentId,
      customerDetails: {
        ...(orders[idx].customerDetails || {}),
        ...(input.customerDetails || {})
      },
      cartItems:
        Array.isArray(input.cartItems) && input.cartItems.length > 0
          ? input.cartItems
          : orders[idx].cartItems || [],
      totalAmount: Number(input.totalAmount) || orders[idx].totalAmount || 0,
      paymentMethod: input.paymentMethod || orders[idx].paymentMethod || 'Razorpay',
      paymentStatus: 'paid',
      status: orders[idx].trackingId ? 'Shipped' : 'Paid',
      order_status: orders[idx].trackingId ? 'Shipped' : 'Paid',
      updatedAt: now
    };
  } else {
    const resolvedId = input.orderId || `ORD_${Date.now()}`;
    const resolvedNumber = input.orderNumber || resolvedId;
    order = {
      id: resolvedId,
      userId: resolvedOwnerUid,
      orderId: resolvedId,
      orderNumber: resolvedNumber,
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
      customerDetails: input.customerDetails || {},
      cartItems: input.cartItems || [],
      totalAmount: Number(input.totalAmount) || 0,
      currency: input.currency || 'INR',
      paymentMethod: input.paymentMethod || 'Razorpay',
      paymentStatus: 'paid',
      status: 'Paid',
      order_status: 'Paid',
      createdAt: now,
      updatedAt: now
    };
  }

  // Step 1: Create on CJ Dropshipping if not already created with a live CJ Order ID
  let cjMessage = 'CJ Order already linked.';
  const alreadyHasLiveCj = Boolean(order.cjOrderId && !order.cjOrderId.startsWith('CJ_PENDING_'));
  if (!alreadyHasLiveCj) {
    const cjResult = await createOrderOnCjDropshipping(order);
    order.cjOrderId = cjResult.cjOrderId;
    order.cjOrderStatus = cjResult.cjOrderStatus;
    order.cjMode = cjResult.cjMode;
    order.cjApiMessage = cjResult.message;
    cjMessage = cjResult.message;
  }

  // Step 2: Send Fast2SMS "Order Confirmed" SMS once per paid order
  if (!order.smsConfirmedSent) {
    const smsRes = await sendFast2SmsOrderAlert({
      phone: order.customerDetails?.phone,
      type: 'confirmed',
      orderNumber: order.orderNumber || order.orderId,
      customerName: order.customerDetails?.name,
      amount: order.totalAmount,
      cjOrderId: order.cjOrderId
    });
    order.fast2smsConfirmed = smsRes;
    order.smsConfirmedSent = true;
  }

  // Step 3: Persist to JSON DB + Supabase
  if (idx >= 0) {
    orders[idx] = order;
  } else {
    orders.unshift(order);
  }
  writeAutomatedOrders(orders);

  const sbSync = await syncAutomatedOrderToSupabase(order);

  return {
    order,
    cjOrderId: order.cjOrderId || '',
    cjOrderStatus: order.cjOrderStatus || 'CREATED',
    cjMode: order.cjMode || 'cj_pending_credentials',
    cjMessage,
    supabaseSynced: sbSync.synced,
    fast2smsConfirmed: order.fast2smsConfirmed
  };
}

/**
 * Handle CJ Dropshipping Webhook (Order / Logistics tracking updates)
 * 1. Matches order by cjOrderId, orderNumber, or orderId
 * 2. Saves tracking number, courier partner, and 'Shipped' status in DB + Supabase
 * 3. Automatically sends Fast2SMS "Order Shipped" SMS with tracking link
 */
export async function handleCjTrackingWebhookPayload(payload: any): Promise<{
  success: boolean;
  matched: boolean;
  order?: AutomatedOrderRecord;
  trackingNumber?: string;
  courierPartner?: string;
  trackingUrl?: string;
  supabaseSynced: boolean;
  fast2smsShipped?: any;
  message: string;
}> {
  const params = payload?.params && typeof payload.params === 'object' ? payload.params : payload || {};

  const cjOrderId = String(
    params.cjOrderId || params.orderId || payload?.cjOrderId || ''
  ).trim();
  const orderNumber = String(
    params.orderNumber || params.orderNum || params.clientOrderId || payload?.orderNumber || ''
  ).trim();
  const trackingNumber = String(
    params.trackNumber ||
    params.trackingNumber ||
    params.tracking_number ||
    params.trackingId ||
    params.logisticsTrackNumber ||
    payload?.trackNumber ||
    payload?.trackingNumber ||
    ''
  ).trim();
  const courierPartner = String(
    params.logisticName ||
    params.logisticsName ||
    params.courierPartner ||
    params.courier ||
    'CJ Global Express'
  ).trim();
  const cjStatus = String(
    params.orderStatus || params.logisticsStatus || params.status || (trackingNumber ? 'SHIPPED' : 'UPDATED')
  ).trim();
  const trackingUrl = String(
    params.trackingUrl ||
    params.tracking_url ||
    (trackingNumber ? `https://t.17track.net/en#nums=${encodeURIComponent(trackingNumber)}` : '')
  ).trim();

  const orders = readAutomatedOrders();
  const idx = findMatchingOrderIndex(orders, {
    cjOrderId,
    orderNumber,
    orderId: orderNumber || cjOrderId
  });

  const now = new Date().toISOString();
  let targetOrder: AutomatedOrderRecord;
  const matched = idx >= 0;

  if (matched) {
    targetOrder = { ...orders[idx] };
  } else {
    targetOrder = {
      id: orderNumber || cjOrderId || `ORD_${Date.now()}`,
      orderId: orderNumber || cjOrderId || `ORD_${Date.now()}`,
      orderNumber: orderNumber || cjOrderId || `ORD_${Date.now()}`,
      cjOrderId: cjOrderId || undefined,
      customerDetails: {
        name: params.customerName || payload?.customerName || 'Customer',
        phone: params.customerPhone || params.phone || payload?.phone || ''
      },
      cartItems: [],
      totalAmount: Number(params.totalAmount || 0),
      status: trackingNumber ? 'Shipped' : 'Confirmed',
      order_status: trackingNumber ? 'Shipped' : 'Confirmed',
      createdAt: now
    };
  }

  if (cjOrderId) targetOrder.cjOrderId = cjOrderId;
  targetOrder.cjOrderStatus = cjStatus;
  targetOrder.updatedAt = now;

  let smsResult: any = null;
  if (trackingNumber) {
    targetOrder.trackingId = trackingNumber;
    targetOrder.trackingUrl = trackingUrl;
    targetOrder.courierPartner = courierPartner;
    targetOrder.status = 'Shipped';
    targetOrder.order_status = 'Shipped';
    targetOrder.shippedAt = now;
    targetOrder.currentLocation = `Shipped via ${courierPartner} (Tracking: ${trackingNumber})`;

    // Send Fast2SMS "Order Shipped" SMS if we haven't already notified for this tracking number
    if (!targetOrder.smsShippedSent || targetOrder.lastNotifiedTrackingNumber !== trackingNumber) {
      smsResult = await sendFast2SmsOrderAlert({
        phone: targetOrder.customerDetails?.phone || params.customerPhone || params.phone,
        type: 'shipped',
        orderNumber: targetOrder.orderNumber || targetOrder.orderId,
        customerName: targetOrder.customerDetails?.name || params.customerName,
        cjOrderId: targetOrder.cjOrderId,
        trackingNumber,
        courierPartner,
        trackingUrl
      });
      targetOrder.fast2smsShipped = smsResult;
      targetOrder.smsShippedSent = true;
      targetOrder.lastNotifiedTrackingNumber = trackingNumber;
    }
  }

  if (matched) {
    orders[idx] = targetOrder;
  } else {
    orders.unshift(targetOrder);
  }
  writeAutomatedOrders(orders);

  const sbSync = await syncAutomatedOrderToSupabase(targetOrder);

  appendCjWebhookLog({
    webhookId: `CJ_WH_${Date.now()}`,
    receivedAt: now,
    eventType: payload?.type || (trackingNumber ? 'LOGISTICS_TRACKING_UPDATE' : 'ORDER_STATUS_UPDATE'),
    cjOrderId: targetOrder.cjOrderId,
    orderNumber: targetOrder.orderNumber,
    trackingNumber,
    courierPartner,
    trackingUrl,
    matchedExistingOrder: matched,
    supabaseSynced: sbSync.synced,
    smsShippedTriggered: Boolean(smsResult),
    smsStatus: smsResult?.status || (trackingNumber ? 'ALREADY_NOTIFIED' : 'NO_TRACKING_YET'),
    rawPayload: payload
  });

  return {
    success: true,
    matched,
    order: targetOrder,
    trackingNumber: targetOrder.trackingId,
    courierPartner: targetOrder.courierPartner,
    trackingUrl: targetOrder.trackingUrl,
    supabaseSynced: sbSync.synced,
    fast2smsShipped: smsResult,
    message: trackingNumber
      ? `Tracking ${trackingNumber} saved to database and Shipped SMS triggered via Fast2SMS.`
      : `CJ webhook processed for order ${targetOrder.orderNumber} (status: ${cjStatus}).`
  };
}

/**
 * On-demand CJ API polling fallback: Queries CJ /shopping/order/getOrderDetail
 * and triggers the tracking update + Fast2SMS Shipped notification if CJ has assigned a tracking number.
 */
export async function syncOrderTrackingFromCjApi(orderIdentifier: string): Promise<any> {
  const orders = readAutomatedOrders();
  const idx = findMatchingOrderIndex(orders, {
    orderId: orderIdentifier,
    orderNumber: orderIdentifier,
    cjOrderId: orderIdentifier
  });

  const target = idx >= 0 ? orders[idx] : null;
  const cjOrderId = target?.cjOrderId && !target.cjOrderId.startsWith('CJ_PENDING_') ? target.cjOrderId : '';
  const accessToken = await resolveCjAccessToken();

  if (!accessToken || !cjOrderId) {
    return {
      success: false,
      message: !accessToken
        ? 'CJ_API_KEY not configured for live tracking polling.'
        : 'Order does not have a live CJ Order ID yet.'
    };
  }

  const res = await axios.get(`${CJ_BASE_URL}/shopping/order/getOrderDetail`, {
    params: { orderId: cjOrderId },
    headers: { 'CJ-Access-Token': accessToken },
    timeout: 12000
  });

  const data = res.data?.data;
  if (!data) {
    return { success: false, message: res.data?.message || 'CJ order detail not found.' };
  }

  if (data.trackNumber || data.orderStatus) {
    return handleCjTrackingWebhookPayload({
      type: 'CJ_API_POLL_SYNC',
      params: {
        orderId: cjOrderId,
        orderNumber: target?.orderNumber || data.orderNum,
        trackNumber: data.trackNumber,
        logisticName: data.logisticName,
        orderStatus: data.orderStatus
      }
    });
  }

  return {
    success: true,
    message: 'CJ order queried, tracking number not yet generated by CJ.',
    cjOrderDetail: data
  };
}

export function verifyWebhookSignature(rawBody: string, signature: string | undefined, secret: string | undefined): boolean {
  if (!secret || !secret.trim()) return true;
  if (!signature || !signature.trim()) return false;
  const expected = crypto.createHmac('sha256', secret.trim()).update(rawBody).digest('hex');
  return expected === signature.trim();
}
