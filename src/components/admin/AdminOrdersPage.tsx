import React, { useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, Search, Truck, X } from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';
import {
  fetchAdminOrdersFromSupabase,
  isSupabaseActive,
  updateAdminOrderInSupabase
} from '../../utils/supabaseClient';
import { adminFetch } from '../../utils/adminAuthFetch';

interface AdminOrdersPageProps {
  orders: OrderItem[];
  onOrdersChange: React.Dispatch<React.SetStateAction<OrderItem[]>>;
  onShowToast?: (message: string) => void;
}

interface UnifiedAdminOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  cityState: string;
  productSummary: string;
  totalAmount: number;
  paymentMethod: string;
  status: string;
  trackingId: string;
  courierPartner: string;
  cjOrderId: string;
  createdAt: string;
  source: 'server' | 'supabase' | 'local';
}

const ORDER_STATUS_OPTIONS = [
  'Confirmed',
  'Paid',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled'
] as const;

export const AdminOrdersPage: React.FC<AdminOrdersPageProps> = ({
  orders,
  onOrdersChange,
  onShowToast
}) => {
  const [serverOrders, setServerOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [syncingCjId, setSyncingCjId] = useState<string | null>(null);

  // Per-row inline edits (status, trackingId, courierPartner)
  const [drafts, setDrafts] = useState<
    Record<string, { status: string; trackingId: string; courierPartner: string }>
  >({});

  const loadOrders = async () => {
    setIsLoading(true);
    try {
      const [apiRes, sbRes] = await Promise.all([
        adminFetch('/api/admin/orders').then((r) => r.json()).catch(() => null),
        isSupabaseActive()
          ? fetchAdminOrdersFromSupabase().catch(() => ({ connected: false, orders: [] }))
          : Promise.resolve({ connected: false, orders: [] })
      ]);

      const merged: any[] = [];
      if (apiRes?.success && Array.isArray(apiRes.orders)) {
        apiRes.orders.forEach((o: any) => merged.push({ ...o, _src: 'server' }));
      }
      if (Array.isArray(sbRes?.orders)) {
        sbRes.orders.forEach((o: any) => merged.push({ ...o, _src: 'supabase' }));
      }
      setServerOrders(merged);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const unifiedOrders = useMemo<UnifiedAdminOrder[]>(() => {
    const byKey = new Map<string, UnifiedAdminOrder>();

    const upsertItem = (raw: any, source: 'server' | 'supabase' | 'local') => {
      const orderNum = String(raw.orderNumber || raw.orderId || raw.id || '').trim();
      if (!orderNum) return;

      const itemsList = Array.isArray(raw.cartItems) ? raw.cartItems : [];
      const productTitle =
        raw.product?.title ||
        (itemsList.length > 0
          ? itemsList.map((it: any) => `${it.title || it.name || 'Item'} ×${it.quantity || 1}`).join(', ')
          : 'Storefront Order');

      const custName =
        raw.customerDetails?.name || raw.shippingAddress?.name || raw.customer_name || 'Customer';
      const custPhone =
        raw.customerDetails?.phone || raw.shippingAddress?.phone || raw.customer_phone || '';
      const city = raw.customerDetails?.city || raw.shippingAddress?.city || '';
      const state = raw.customerDetails?.state || raw.shippingAddress?.state || '';

      const mapped: UnifiedAdminOrder = {
        id: String(raw.id || raw.orderId || orderNum),
        orderNumber: orderNum,
        customerName: custName,
        customerPhone: custPhone,
        cityState: [city, state].filter(Boolean).join(', ') || 'India',
        productSummary: productTitle,
        totalAmount: Number(raw.totalAmount ?? raw.totalPrice ?? 0),
        paymentMethod: raw.paymentMethod || 'Razorpay',
        status: raw.status || raw.order_status || 'Confirmed',
        trackingId: raw.trackingId || '',
        courierPartner: raw.courierPartner || '',
        cjOrderId: raw.cjOrderId || '',
        createdAt: raw.createdAt || raw.isoDate || raw.date || new Date().toISOString(),
        source
      };

      const existing = byKey.get(orderNum);
      if (!existing) {
        byKey.set(orderNum, mapped);
      } else {
        byKey.set(orderNum, {
          ...existing,
          ...mapped,
          trackingId: mapped.trackingId || existing.trackingId,
          courierPartner: mapped.courierPartner || existing.courierPartner,
          cjOrderId: mapped.cjOrderId || existing.cjOrderId,
          customerName: mapped.customerName !== 'Customer' ? mapped.customerName : existing.customerName,
          customerPhone: mapped.customerPhone || existing.customerPhone,
          productSummary:
            mapped.productSummary !== 'Storefront Order'
              ? mapped.productSummary
              : existing.productSummary
        });
      }
    };

    orders.forEach((o) => upsertItem(o, 'local'));
    serverOrders.forEach((o) => upsertItem(o, o._src || 'server'));

    return Array.from(byKey.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [orders, serverOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedOrders.filter((ord) => {
      if (statusFilter !== 'all' && ord.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        ord.orderNumber,
        ord.customerName,
        ord.customerPhone,
        ord.trackingId,
        ord.cjOrderId,
        ord.productSummary
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [unifiedOrders, searchQuery, statusFilter]);

  const getDraft = (ord: UnifiedAdminOrder) =>
    drafts[ord.orderNumber] || {
      status: ord.status,
      trackingId: ord.trackingId,
      courierPartner: ord.courierPartner || 'CJ Global Express'
    };

  const updateDraft = (
    orderNumber: string,
    patch: Partial<{ status: string; trackingId: string; courierPartner: string }>,
    fallback: UnifiedAdminOrder
  ) => {
    setDrafts((prev) => {
      const current = prev[orderNumber] || {
        status: fallback.status,
        trackingId: fallback.trackingId,
        courierPartner: fallback.courierPartner || 'CJ Global Express'
      };
      return {
        ...prev,
        [orderNumber]: { ...current, ...patch }
      };
    });
  };

  const handleSaveOrder = async (ord: UnifiedAdminOrder) => {
    const draft = getDraft(ord);
    setSavingId(ord.orderNumber);
    try {
      const apiRes = await adminFetch(`/api/admin/orders/${encodeURIComponent(ord.orderNumber)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: draft.status,
          trackingId: draft.trackingId.trim(),
          courierPartner: draft.courierPartner.trim()
        })
      })
        .then((r) => r.json())
        .catch(() => null);

      if (isSupabaseActive()) {
        await updateAdminOrderInSupabase(ord.orderNumber, {
          status: draft.status,
          trackingId: draft.trackingId.trim(),
          courierPartner: draft.courierPartner.trim()
        });
      }

      // Sync local storefront orders state
      onOrdersChange((prev) =>
        prev.map((item) =>
          item.orderNumber === ord.orderNumber || item.id === ord.id
            ? {
                ...item,
                status: draft.status as OrderItem['status'],
                order_status: draft.status,
                trackingId: draft.trackingId.trim() || item.trackingId,
                courierPartner: draft.courierPartner.trim() || item.courierPartner
              }
            : item
        )
      );

      // Update local serverOrders view
      setServerOrders((prev) => {
        const idx = prev.findIndex(
          (p) => (p.orderNumber || p.id) === ord.orderNumber
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            status: draft.status,
            order_status: draft.status,
            trackingId: draft.trackingId.trim(),
            courierPartner: draft.courierPartner.trim()
          };
          return next;
        }
        return [
          {
            id: ord.id,
            orderNumber: ord.orderNumber,
            status: draft.status,
            trackingId: draft.trackingId.trim(),
            courierPartner: draft.courierPartner.trim(),
            totalAmount: ord.totalAmount,
            customerDetails: { name: ord.customerName, phone: ord.customerPhone },
            createdAt: ord.createdAt
          },
          ...prev
        ];
      });

      setDrafts((prev) => {
        const next = { ...prev };
        delete next[ord.orderNumber];
        return next;
      });

      onShowToast?.(
        apiRes?.fast2smsShipped?.success
          ? `Order ${ord.orderNumber} updated & Fast2SMS shipping alert sent.`
          : `Order ${ord.orderNumber} saved (${draft.status}).`
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleSyncCjTracking = async (ord: UnifiedAdminOrder) => {
    setSyncingCjId(ord.orderNumber);
    try {
      const res = await adminFetch('/api/cj/orders/sync-tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cjOrderId: ord.cjOrderId,
          orderNumber: ord.orderNumber
        })
      }).then((r) => r.json());

      if (res?.trackingNumber) {
        onShowToast?.(`Synced tracking ${res.trackingNumber} from CJ Dropshipping.`);
        await loadOrders();
      } else {
        onShowToast?.(res?.message || 'Checked CJ API: tracking not generated yet.');
      }
    } catch {
      onShowToast?.('Could not reach CJ tracking sync endpoint.');
    } finally {
      setSyncingCjId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Orders & Fulfillment
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Update order statuses, assign tracking numbers, and sync with CJ Dropshipping & Fast2SMS
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync Orders</span>
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Search & Status Filter Toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, customer, phone, tracking, CJ ID..."
              className="w-full pl-9 pr-8 py-2 border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:border-slate-900 focus:outline-none text-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200/70 overflow-x-auto">
            {['all', 'Confirmed', 'Paid', 'Shipped', 'Delivered', 'Cancelled'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter.toLowerCase() === tab.toLowerCase()
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? `All (${unifiedOrders.length})` : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Orders Table */}
        {isLoading && unifiedOrders.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-md animate-pulse" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">No matching orders</p>
            <p className="text-xs text-slate-500">
              Try clearing your search or status filter.
            </p>
            {(searchQuery || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                className="mt-2 px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Order</th>
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Tracking Number & Courier</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrders.map((ord, idx) => {
                  const draft = getDraft(ord);
                  const isDirty = Boolean(drafts[ord.orderNumber]);
                  const isSaving = savingId === ord.orderNumber;
                  const canSyncCj = Boolean(ord.cjOrderId && !ord.cjOrderId.startsWith('CJ_PENDING_'));

                  return (
                    <tr
                      key={`${ord.orderNumber}-${idx}`}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {ord.orderNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[200px]">
                          {ord.productSummary}
                        </div>
                        {ord.cjOrderId && (
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex items-center gap-1.5">
                            <span>CJ: {ord.cjOrderId}</span>
                            {canSyncCj && (
                              <button
                                type="button"
                                onClick={() => handleSyncCjTracking(ord)}
                                disabled={syncingCjId === ord.orderNumber}
                                className="text-slate-700 hover:text-slate-900 underline cursor-pointer disabled:opacity-50"
                                title="Pull latest tracking from CJ API"
                              >
                                {syncingCjId === ord.orderNumber ? 'Syncing...' : 'Pull CJ'}
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-medium text-slate-900">{ord.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {ord.customerPhone || '—'} · {ord.cityState}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {ord.paymentMethod}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        ₹{Math.round(ord.totalAmount).toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            updateDraft(ord.orderNumber, { status: e.target.value }, ord)
                          }
                          className="border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-900 focus:border-slate-900 focus:outline-none"
                        >
                          {ORDER_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-4 align-top min-w-[260px]">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Truck className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={draft.trackingId}
                              onChange={(e) =>
                                updateDraft(ord.orderNumber, { trackingId: e.target.value }, ord)
                              }
                              placeholder="Enter AWB / Tracking #"
                              className="w-full pl-8 pr-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                          <input
                            type="text"
                            value={draft.courierPartner}
                            onChange={(e) =>
                              updateDraft(ord.orderNumber, { courierPartner: e.target.value }, ord)
                            }
                            placeholder="Courier"
                            className="w-full sm:w-36 px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-700 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSaving || !isDirty}
                          onClick={() => handleSaveOrder(ord)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            isDirty
                              ? 'bg-slate-900 hover:bg-slate-800 text-white'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isSaving ? 'Saving...' : 'Save'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
