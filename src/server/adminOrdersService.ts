import { fetchAllAdminProductsMerged, getServerSupabaseClient } from './cjAdminService.ts';
import {
  type AutomatedOrderRecord,
  findMatchingOrderIndex,
  readAutomatedOrders,
  sendFast2SmsOrderAlert,
  syncAutomatedOrderToSupabase,
  writeAutomatedOrders
} from './cjOrderAutomation.ts';

function mapSupabaseOrderRow(row: any): AutomatedOrderRecord {
  const shipping = row.shipping_address && typeof row.shipping_address === 'object' ? row.shipping_address : {};
  const items = Array.isArray(row.items) ? row.items : [];
  return {
    id: String(row.id || row.order_number),
    userId: row.user_id ? String(row.user_id) : undefined,
    orderId: String(row.id || row.order_number),
    orderNumber: String(row.order_number || row.id),
    razorpayOrderId: row.razorpay_order_id || undefined,
    razorpayPaymentId: row.razorpay_payment_id || undefined,
    cjOrderId: row.cj_order_id || undefined,
    cjOrderStatus: row.cj_order_status || undefined,
    customerDetails: {
      name: row.customer_name || shipping.name || 'Customer',
      phone: row.customer_phone || shipping.phone || '',
      email: row.customer_email || shipping.email || '',
      address: shipping.address || shipping.addressLine || '',
      city: shipping.city || '',
      state: shipping.state || '',
      pincode: shipping.pincode || '',
      country: shipping.country || 'India'
    },
    cartItems: items,
    totalAmount: Number(row.total_amount) || 0,
    currency: row.currency || 'INR',
    paymentMethod: row.payment_method || 'Razorpay',
    paymentStatus: row.payment_status || 'pending',
    status: row.order_status || 'Confirmed',
    order_status: row.order_status || 'Confirmed',
    trackingId: row.tracking_id || '',
    trackingUrl: row.tracking_url || '',
    courierPartner: row.courier_partner || '',
    smsConfirmedSent: Boolean(row.sms_confirmed_sent),
    smsShippedSent: Boolean(row.sms_shipped_sent),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString()
  };
}

export async function fetchMergedAdminOrders(): Promise<{
  orders: AutomatedOrderRecord[];
  supabaseConnected: boolean;
}> {
  const localOrders = readAutomatedOrders();
  const sb = getServerSupabaseClient();
  let supabaseOrders: AutomatedOrderRecord[] = [];
  let supabaseConnected = Boolean(sb);

  if (sb) {
    try {
      const { data, error } = await sb
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(250);
      if (!error && Array.isArray(data)) {
        supabaseOrders = data.map(mapSupabaseOrderRow);
      }
    } catch {
      // Keep local orders if Supabase orders query fails
    }
  }

  const byKey = new Map<string, AutomatedOrderRecord>();

  // Start with Supabase rows
  for (const ord of supabaseOrders) {
    const key = ord.orderNumber || ord.orderId;
    byKey.set(key, ord);
  }

  // Merge/overlay with local server records (preferring more complete/recent fields)
  for (const ord of localOrders) {
    const key = ord.orderNumber || ord.orderId;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, ord);
    } else {
      const existingUpdated = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      const localUpdated = new Date(ord.updatedAt || ord.createdAt || 0).getTime();
      byKey.set(
        key,
        localUpdated >= existingUpdated
          ? { ...existing, ...ord }
          : { ...ord, ...existing }
      );
    }
  }

  const merged = Array.from(byKey.values()).sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  return { orders: merged, supabaseConnected };
}

export async function fetchOrdersForUser(userId: string): Promise<AutomatedOrderRecord[]> {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) return [];

  const localOrders = readAutomatedOrders().filter(
    (o) => String(o.userId || '').trim() === cleanUserId
  );

  const sb = getServerSupabaseClient();
  let supabaseOrders: AutomatedOrderRecord[] = [];
  if (sb) {
    try {
      const { data, error } = await sb
        .from('orders')
        .select('*')
        .eq('user_id', cleanUserId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (!error && Array.isArray(data)) {
        supabaseOrders = data.map(mapSupabaseOrderRow);
      }
    } catch {
      // Fallback to localOrders
    }
  }

  const byKey = new Map<string, AutomatedOrderRecord>();
  for (const ord of supabaseOrders) {
    byKey.set(ord.orderNumber || ord.orderId, ord);
  }
  for (const ord of localOrders) {
    const key = ord.orderNumber || ord.orderId;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, ord);
    } else {
      const existingUpdated = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      const localUpdated = new Date(ord.updatedAt || ord.createdAt || 0).getTime();
      byKey.set(
        key,
        localUpdated >= existingUpdated ? { ...existing, ...ord } : { ...ord, ...existing }
      );
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export async function updateAdminOrder(
  identifier: string,
  updates: {
    status?: string;
    trackingId?: string;
    trackingUrl?: string;
    courierPartner?: string;
    cjOrderId?: string;
    sendShippedSms?: boolean;
  }
): Promise<{
  success: boolean;
  order?: AutomatedOrderRecord;
  supabaseSynced: boolean;
  fast2smsShipped?: any;
  message: string;
}> {
  const now = new Date().toISOString();
  const orders = readAutomatedOrders();
  let idx = findMatchingOrderIndex(orders, {
    orderId: identifier,
    orderNumber: identifier,
    cjOrderId: identifier
  });

  let targetOrder: AutomatedOrderRecord | undefined = idx >= 0 ? orders[idx] : undefined;

  // Check Supabase if order exists there but not in local JSON DB
  if (!targetOrder) {
    const merged = await fetchMergedAdminOrders();
    const found = merged.orders.find(
      (o) =>
        o.id === identifier ||
        o.orderId === identifier ||
        o.orderNumber === identifier
    );
    if (found) {
      targetOrder = found;
    }
  }

  if (!targetOrder) {
    return {
      success: false,
      supabaseSynced: false,
      message: `Order "${identifier}" not found.`
    };
  }

  const cleanTracking =
    updates.trackingId !== undefined ? String(updates.trackingId).trim() : targetOrder.trackingId;
  const nextStatus =
    updates.status !== undefined && String(updates.status).trim() !== ''
      ? String(updates.status).trim()
      : cleanTracking && (targetOrder.status === 'Confirmed' || targetOrder.status === 'Paid')
      ? 'Shipped'
      : targetOrder.status;

  const nextCourier =
    updates.courierPartner !== undefined && String(updates.courierPartner).trim() !== ''
      ? String(updates.courierPartner).trim()
      : targetOrder.courierPartner || (cleanTracking ? 'CJ Global Express' : '');

  const nextTrackingUrl =
    updates.trackingUrl !== undefined && String(updates.trackingUrl).trim() !== ''
      ? String(updates.trackingUrl).trim()
      : cleanTracking
      ? targetOrder.trackingUrl || `https://t.17track.net/en#nums=${encodeURIComponent(cleanTracking)}`
      : targetOrder.trackingUrl;

  const updated: AutomatedOrderRecord = {
    ...targetOrder,
    status: nextStatus,
    order_status: nextStatus,
    trackingId: cleanTracking,
    trackingUrl: nextTrackingUrl,
    courierPartner: nextCourier,
    cjOrderId:
      updates.cjOrderId !== undefined && String(updates.cjOrderId).trim() !== ''
        ? String(updates.cjOrderId).trim()
        : targetOrder.cjOrderId,
    updatedAt: now
  };

  if (nextStatus === 'Shipped' && !updated.shippedAt) {
    updated.shippedAt = now;
  }

  let fast2smsShipped: any = null;
  const shouldTriggerSms =
    updates.sendShippedSms !== false &&
    nextStatus === 'Shipped' &&
    Boolean(cleanTracking) &&
    updated.lastNotifiedTrackingNumber !== cleanTracking;

  if (shouldTriggerSms && cleanTracking) {
    fast2smsShipped = await sendFast2SmsOrderAlert({
      phone: updated.customerDetails?.phone,
      type: 'shipped',
      orderNumber: updated.orderNumber || updated.orderId,
      customerName: updated.customerDetails?.name,
      trackingNumber: cleanTracking,
      courierPartner: nextCourier || 'Express Courier',
      trackingUrl: nextTrackingUrl
    });
    updated.fast2smsShipped = fast2smsShipped;
    updated.smsShippedSent = true;
    updated.lastNotifiedTrackingNumber = cleanTracking;
  }

  if (idx >= 0) {
    orders[idx] = updated;
  } else {
    orders.unshift(updated);
  }
  writeAutomatedOrders(orders);

  const sbSync = await syncAutomatedOrderToSupabase(updated);

  return {
    success: true,
    order: updated,
    supabaseSynced: sbSync.synced,
    fast2smsShipped,
    message: `Order ${updated.orderNumber} updated to ${updated.status}${cleanTracking ? ` (Tracking: ${cleanTracking})` : ''}.`
  };
}

export async function getAdminDashboardMetrics() {
  const [{ orders, supabaseConnected }, { products }] = await Promise.all([
    fetchMergedAdminOrders(),
    fetchAllAdminProductsMerged()
  ]);

  let totalRevenue = 0;
  let pendingOrders = 0;
  let shippedOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;

  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();

  for (const o of orders) {
    const st = String(o.status || o.order_status || 'Confirmed').toLowerCase();
    const amt = Number(o.totalAmount) || 0;

    if (st === 'cancelled') {
      cancelledOrders++;
      continue;
    }

    totalRevenue += amt;
    if (st === 'delivered') {
      deliveredOrders++;
    } else if (st === 'shipped' || st === 'out for delivery') {
      shippedOrders++;
    } else {
      pendingOrders++;
    }

    const d = new Date(o.createdAt || Date.now());
    if (!isNaN(d.getTime())) {
      const key = d.toISOString().slice(0, 10);
      const curr = dailyMap.get(key) || { date: key, revenue: 0, orders: 0 };
      curr.revenue += amt;
      curr.orders += 1;
      dailyMap.set(key, curr);
    }
  }

  const revenueSeries = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  const activeProducts = products.filter((p) => p.status !== 'disabled').length;

  return {
    totalOrders: orders.length,
    totalRevenue,
    pendingOrders,
    shippedOrders,
    deliveredOrders,
    cancelledOrders,
    totalProducts: products.length,
    activeProducts,
    supabaseConnected,
    revenueSeries,
    recentOrders: orders.slice(0, 8)
  };
}
