import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ArrowRight, CheckCircle2, Clock, Package, Truck, XCircle } from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';

export interface AdminDashboardMetrics {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalProducts: number;
  activeProducts: number;
  supabaseConnected: boolean;
  revenueSeries: Array<{ date: string; revenue: number; orders: number }>;
  recentOrders: any[];
}

interface AdminDashboardPageProps {
  metrics: AdminDashboardMetrics | null;
  orders: any[];
  productsCount: { total: number; active: number };
  isLoading: boolean;
  onNavigateTab: (tab: 'dashboard' | 'products' | 'orders' | 'settings') => void;
}

function StatusText({ status }: { status: string }) {
  const s = (status || 'Confirmed').toLowerCase();
  if (s === 'delivered') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Delivered</span>
      </span>
    );
  }
  if (s === 'shipped' || s === 'out for delivery') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900">
        <Truck className="w-3.5 h-3.5 shrink-0 text-slate-700" />
        <span>{status}</span>
      </span>
    );
  }
  if (s === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Cancelled</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{status || 'Confirmed'}</span>
    </span>
  );
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  metrics,
  orders,
  productsCount,
  isLoading,
  onNavigateTab
}) => {
  // Combine live backend metrics with client orders so counts never appear empty if orders exist locally
  const computed = React.useMemo(() => {
    const map = new Map<string, any>();
    (orders || []).forEach((o) => {
      const key = String(o.orderNumber || o.orderId || o.id || '').trim();
      if (key) map.set(key, o);
    });
    (metrics?.recentOrders || []).forEach((o: any) => {
      const key = String(o.orderNumber || o.orderId || o.id || '').trim();
      if (key && !map.has(key)) map.set(key, o);
    });

    const list = Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.createdAt || b.isoDate || 0).getTime() -
        new Date(a.createdAt || a.isoDate || 0).getTime()
    );

    let totalRevenue = 0;
    let pendingOrders = 0;
    let deliveredOrders = 0;
    const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();

    for (const o of list) {
      const st = String(o.status || o.order_status || 'Confirmed').toLowerCase();
      const amt = Number(o.totalAmount ?? o.totalPrice) || 0;
      if (st === 'cancelled') continue;
      totalRevenue += amt;
      if (st === 'delivered') {
        deliveredOrders++;
      } else if (st !== 'shipped' && st !== 'out for delivery') {
        pendingOrders++;
      }

      const rawDate = o.createdAt || o.isoDate;
      const d = rawDate ? new Date(rawDate) : new Date();
      if (!isNaN(d.getTime())) {
        const key = d.toISOString().slice(0, 10);
        const existing = dailyMap.get(key) || { date: key, revenue: 0, orders: 0 };
        existing.revenue += amt;
        existing.orders += 1;
        dailyMap.set(key, existing);
      }
    }

    const totalOrders = Math.max(metrics?.totalOrders || 0, list.length);
    const revenue = Math.max(metrics?.totalRevenue || 0, totalRevenue);
    const pending = metrics && metrics.totalOrders >= list.length ? metrics.pendingOrders : pendingOrders;
    const series =
      metrics?.revenueSeries && metrics.revenueSeries.length > 0 && metrics.totalOrders >= list.length
        ? metrics.revenueSeries
        : Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);

    return {
      totalOrders,
      revenue,
      pending,
      delivered: Math.max(metrics?.deliveredOrders || 0, deliveredOrders),
      series,
      recent: list.slice(0, 8)
    };
  }, [metrics, orders]);

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Store Overview
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time order volume, revenue, pending fulfillments, and catalog status
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Database: {metrics?.supabaseConnected ? 'Supabase + Local Sync' : 'Server Store'}
        </div>
      </div>

      {/* Primary KPI Strip */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <span className="text-xs font-medium text-slate-500 block">Total Orders</span>
          {isLoading && !metrics ? (
            <div className="h-8 w-20 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5 block">
              {computed.totalOrders}
            </span>
          )}
          <span className="text-xs text-slate-500 mt-1 block font-mono tabular-nums">
            {computed.delivered} delivered
          </span>
        </div>

        <div className="p-5">
          <span className="text-xs font-medium text-slate-500 block">Total Revenue</span>
          {isLoading && !metrics ? (
            <div className="h-8 w-28 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5 block">
              ₹{Math.round(computed.revenue).toLocaleString('en-IN')}
            </span>
          )}
          <span className="text-xs text-slate-500 mt-1 block">
            Gross non-cancelled value
          </span>
        </div>

        <div className="p-5">
          <span className="text-xs font-medium text-slate-500 block">Pending Orders</span>
          {isLoading && !metrics ? (
            <div className="h-8 w-16 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <span className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1.5 block">
              {computed.pending}
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline mt-1 cursor-pointer"
          >
            Review fulfillment queue
          </button>
        </div>

        <div className="p-5">
          <span className="text-xs font-medium text-slate-500 block">Catalog Products</span>
          <span className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1.5 block">
            {productsCount.active}
          </span>
          <span className="text-xs text-slate-500 mt-1 block font-mono tabular-nums">
            of {productsCount.total} total SKUs
          </span>
        </div>
      </section>

      {/* Revenue Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Revenue Trend</h3>
            <p className="text-xs text-slate-500 mt-0.5">Daily order value across recent store orders</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('products')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Import CJ Products</span>
          </button>
        </div>

        {computed.series.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No order revenue history yet. Placed orders will chart here automatically.
          </div>
        ) : (
          <div className="w-full h-56 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={computed.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f172a" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#0f172a" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickFormatter={(val: string) => val.slice(5)}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-slate-900 text-white px-3 py-2 rounded-lg text-xs shadow-lg">
                          <div className="font-mono text-slate-300">{d.date}</div>
                          <div className="font-mono font-semibold mt-0.5">
                            ₹{Number(d.revenue || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-slate-300 font-mono">{d.orders} order(s)</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0f172a"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#adminRevenueGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Recent Orders Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Orders</h3>
            <p className="text-xs text-slate-500 mt-0.5">Latest customer orders and tracking numbers</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>Manage All Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {computed.recent.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">No orders placed yet</p>
            <p className="text-xs text-slate-500">
              Customer orders placed in the storefront will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Order #</th>
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium">Payment</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Tracking ID</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {computed.recent.map((ord: any, idx: number) => {
                  const orderNum = String(
                    ord.orderNumber || ord.orderId || ord.id || `ORD-${idx + 1}`
                  ).trim();
                  const custName =
                    ord.customerDetails?.name ||
                    ord.customerName ||
                    ord.shippingAddress?.name ||
                    'Customer';
                  const custPhone =
                    ord.customerDetails?.phone || ord.shippingAddress?.phone || '';
                  const amt = Number(ord.totalAmount ?? ord.totalPrice) || 0;
                  return (
                    <tr
                      key={`${orderNum}-${idx}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {orderNum}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        <span className="font-medium text-slate-900">{custName}</span>
                        {custPhone ? (
                          <span className="text-slate-400 font-mono ml-2">{custPhone}</span>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                        {ord.paymentMethod || 'Razorpay'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <StatusText status={ord.status || ord.order_status} />
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {ord.trackingId || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        ₹{Math.round(amt).toLocaleString('en-IN')}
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
