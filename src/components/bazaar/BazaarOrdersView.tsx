import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Package, 
  CheckCircle2, 
  Truck, 
  Clock, 
  Download, 
  RotateCcw, 
  HelpCircle, 
  ChevronRight, 
  MapPin, 
  FileText, 
  AlertCircle,
  CreditCard,
  Banknote,
  Building2,
  Smartphone,
  Ban,
  Sparkles,
  ArrowRight,
  Search,
  X,
  Calendar,
  ChevronDown,
  ChevronUp,
  ArrowLeftRight,
  RefreshCw,
  Filter,
  Check,
  TrendingUp,
  ExternalLink
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip 
} from 'recharts';
import { OrderItem } from '../../data/bazaarProducts';
import { SupportedCurrency, CURRENCY_CONFIGS, convertFromINR, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { handleImageFallback } from '../../utils/imageFallback';
import { BazaarCancelOrderModal } from './BazaarCancelOrderModal';
import { normalizeProductSizes, getProductDisplayLabels } from '../../utils/productCategory';
import { getOutfitImageForColor } from '../../utils/productColors';
import { BazaarDeliveryNotesCard } from './BazaarDeliveryNotesCard';
import { BazaarInvoiceModal } from './BazaarInvoiceModal';
import { BazaarOrderDeliveryDetails, resolveOrderDeliveryDetails } from './BazaarOrderDeliveryDetails';

interface BazaarOrdersViewProps {
  orders: OrderItem[];
  isAuthenticated?: boolean;
  isLoading?: boolean;
  userPhone?: string;
  selectedCurrency?: SupportedCurrency;
  onOpenCustomerCareForOrder: (order: OrderItem) => void;
  onExploreProducts: () => void;
  onOpenLogin?: () => void;
  onRequestReturn: (order: OrderItem) => void;
  onUpdateOrderStatus?: (orderId: string, newStatus: OrderItem['status'], extraDetails?: Partial<OrderItem>) => void;
  onCancelOrder?: (orderId: string, reason: string) => void;
  onOpenBankSettlement?: () => void;
  onOpenTrackOrderModal?: (order: OrderItem) => void;
  onUpdateOrderNotes?: (orderId: string, notes: string) => void;
}

export type GranularOrderStatusFilter = 
  | 'all' 
  | 'pending' 
  | 'shipped' 
  | 'out_for_delivery' 
  | 'delivered' 
  | 'return_requested' 
  | 'exchange_in_progress' 
  | 'cancelled';

export const BazaarOrdersView: React.FC<BazaarOrdersViewProps> = ({
  orders: rawOrders,
  isAuthenticated = false,
  isLoading = false,
  userPhone,
  selectedCurrency = 'INR',
  onOpenCustomerCareForOrder,
  onExploreProducts,
  onOpenLogin,
  onRequestReturn,
  onUpdateOrderStatus,
  onCancelOrder,
  onOpenBankSettlement,
  onOpenTrackOrderModal,
  onUpdateOrderNotes
}) => {
  const orders = useMemo(() => (isAuthenticated ? rawOrders : []), [isAuthenticated, rawOrders]);
  const [activeFilter, setActiveFilter] = useState<GranularOrderStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderTracking, setSelectedOrderTracking] = useState<OrderItem | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<OrderItem | null>(null);

  // Date Range Filtering States
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [datePreset, setDatePreset] = useState<string>('all');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const datePickerRef = useRef<HTMLDivElement>(null);

  // Return & Exchange Modal State
  const [orderForReturnExchange, setOrderForReturnExchange] = useState<{
    order: OrderItem;
    type: 'return' | 'exchange';
  } | null>(null);
  const [returnExchangeReason, setReturnExchangeReason] = useState<string>('Size does not fit properly');
  const [exchangeDesiredSize, setExchangeDesiredSize] = useState<string>('L');
  const [isSpendingGraphExpanded, setIsSpendingGraphExpanded] = useState<boolean>(true);

  // Animated White & Yellow Tax Invoice Modal State
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<OrderItem | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  // Track recently updated orders to trigger smooth layout transitions and pulse animations
  const [recentlyChanged, setRecentlyChanged] = useState<Record<string, { status: OrderItem['status']; timestamp: number }>>({});
  const prevStatusesRef = useRef<Record<string, OrderItem['status']>>({});
  const isInitialMount = useRef(true);

  // Close Date Picker when clicked outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setIsDatePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      orders.forEach(order => {
        prevStatusesRef.current[order.id] = order.status;
      });
      isInitialMount.current = false;
      return;
    }

    const newChanges: Record<string, { status: OrderItem['status']; timestamp: number }> = {};
    orders.forEach(order => {
      const prev = prevStatusesRef.current[order.id];
      if (prev && prev !== order.status) {
        if (
          order.status === 'Delivered' || 
          order.status === 'Shipped' ||
          order.status === 'Return Requested' ||
          order.status === 'Exchange in Progress'
        ) {
          newChanges[order.id] = { status: order.status, timestamp: Date.now() };
        }
      }
      prevStatusesRef.current[order.id] = order.status;
    });

    if (Object.keys(newChanges).length > 0) {
      setRecentlyChanged(curr => ({ ...curr, ...newChanges }));

      const timer = setTimeout(() => {
        setRecentlyChanged(curr => {
          const next = { ...curr };
          Object.keys(newChanges).forEach(id => {
            delete next[id];
          });
          return next;
        });
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [orders]);

  const handleDirectStatusUpdate = (
    orderId: string,
    nextStatus: OrderItem['status'],
    extraDetails?: Partial<OrderItem>
  ) => {
    setRecentlyChanged(curr => ({
      ...curr,
      [orderId]: { status: nextStatus, timestamp: Date.now() }
    }));
    if (onUpdateOrderStatus) {
      onUpdateOrderStatus(orderId, nextStatus, extraDetails);
    }
    if (selectedOrderTracking?.id === orderId) {
      setSelectedOrderTracking(prev => prev ? { ...prev, ...(extraDetails || {}), status: nextStatus } : null);
    }
  };

  const handleSaveOrderNotes = (orderId: string, notes: string) => {
    if (selectedOrderTracking?.id === orderId) {
      setSelectedOrderTracking(prev => prev ? { ...prev, deliveryNotes: notes } : null);
    }
    if (onUpdateOrderNotes) {
      onUpdateOrderNotes(orderId, notes);
    }
  };

  // Helper to parse order date into standard Date object
  const parseOrderDate = (order: OrderItem): Date | null => {
    if (order.isoDate) {
      const d = new Date(order.isoDate);
      if (!isNaN(d.getTime())) return d;
    }
    if (!order.date) return null;
    const direct = new Date(order.date);
    if (!isNaN(direct.getTime())) return direct;

    const parts = order.date.trim().split(/[\s,]+/);
    if (parts.length >= 3) {
      const months: Record<string, number> = {
        jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
        jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
      };
      let day = parseInt(parts[0], 10);
      let monthStr = parts[1].toLowerCase().slice(0, 3);
      let year = parseInt(parts[2], 10);

      if (isNaN(day) && months[parts[0].toLowerCase().slice(0, 3)] !== undefined) {
        monthStr = parts[0].toLowerCase().slice(0, 3);
        day = parseInt(parts[1], 10);
        year = parseInt(parts[2], 10);
      }

      if (!isNaN(day) && months[monthStr] !== undefined && !isNaN(year)) {
        return new Date(year, months[monthStr], day);
      }
    }
    return null;
  };

  // Helper to handle Date Presets (All Time, Today, Last 7 Days, Last 30 Days, This Month, Last 3 Months)
  const handleSelectPreset = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const str = toISO(now);
      setStartDate(str);
      setEndDate(str);
    } else if (preset === 'last_7_days') {
      const past = new Date(now.getTime() - 7 * 86400000);
      setStartDate(toISO(past));
      setEndDate(toISO(now));
    } else if (preset === 'last_30_days') {
      const past = new Date(now.getTime() - 30 * 86400000);
      setStartDate(toISO(past));
      setEndDate(toISO(now));
    } else if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toISO(firstDay));
      setEndDate(toISO(now));
    } else if (preset === 'last_3_months') {
      const past = new Date(now.getTime() - 90 * 86400000);
      setStartDate(toISO(past));
      setEndDate(toISO(now));
    }
  };

  const handleClearDateFilter = () => {
    setStartDate('');
    setEndDate('');
    setDatePreset('all');
  };

  const handleClearAllFilters = () => {
    setActiveFilter('all');
    setSearchQuery('');
    handleClearDateFilter();
  };

  // Filtered orders using granular status matching, date range, and search
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      // 1. Granular Status filter matching
      let matchesFilter = true;
      if (activeFilter === 'pending') {
        matchesFilter = o.status === 'Confirmed' || (o.status as string) === 'Pending';
      } else if (activeFilter === 'shipped') {
        matchesFilter = o.status === 'Shipped';
      } else if (activeFilter === 'out_for_delivery') {
        matchesFilter = o.status === 'Out for Delivery';
      } else if (activeFilter === 'delivered') {
        matchesFilter = o.status === 'Delivered';
      } else if (activeFilter === 'return_requested') {
        matchesFilter = o.status === 'Return Requested';
      } else if (activeFilter === 'exchange_in_progress') {
        matchesFilter = o.status === 'Exchange in Progress';
      } else if (activeFilter === 'cancelled') {
        matchesFilter = o.status === 'Cancelled';
      }

      if (!matchesFilter) return false;

      // 2. Date Range Matching
      if (startDate || endDate) {
        const orderDateObj = parseOrderDate(o);
        if (orderDateObj) {
          if (startDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            if (orderDateObj < start) return false;
          }
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            if (orderDateObj > end) return false;
          }
        }
      }

      // 3. Search query matching
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const titleMatch = o.product?.title?.toLowerCase().includes(q);
      const orderNumMatch = o.orderNumber?.toLowerCase().includes(q);
      const trackingMatch = o.trackingId?.toLowerCase().includes(q);
      const sellerMatch = o.product?.sellerName?.toLowerCase().includes(q);
      const statusMatch = o.status?.toLowerCase().includes(q);
      const paymentMatch = o.paymentMethod?.toLowerCase().includes(q);
      const dateMatch = o.date?.toLowerCase().includes(q);
      const returnReasonMatch = o.returnReason?.toLowerCase().includes(q);
      const exchangeReasonMatch = o.exchangeReason?.toLowerCase().includes(q);
      const deliveryNotesMatch = o.deliveryNotes?.toLowerCase().includes(q);

      return Boolean(
        titleMatch ||
        orderNumMatch ||
        trackingMatch ||
        sellerMatch ||
        statusMatch ||
        paymentMatch ||
        dateMatch ||
        returnReasonMatch ||
        exchangeReasonMatch ||
        deliveryNotesMatch
      );
    });
  }, [orders, activeFilter, startDate, endDate, searchQuery]);

  // Granular badge counts
  const countAll = orders.length;
  const countPending = orders.filter(o => o.status === 'Confirmed' || (o.status as string) === 'Pending').length;
  const countShipped = orders.filter(o => o.status === 'Shipped').length;
  const countOutForDelivery = orders.filter(o => o.status === 'Out for Delivery').length;
  const countDelivered = orders.filter(o => o.status === 'Delivered').length;
  const countReturnRequested = orders.filter(o => o.status === 'Return Requested').length;
  const countExchangeInProgress = orders.filter(o => o.status === 'Exchange in Progress').length;
  const countCancelled = orders.filter(o => o.status === 'Cancelled').length;

  // 6-Month Spending Trends Calculation for Recharts Line Graph
  const monthlySpendingData = useMemo(() => {
    const list: { key: string; month: string; fullMonth: string; spend: number; ordersCount: number }[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const monthIdx = d.getMonth();
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthShort = monthNames[monthIdx];
      const yearShort = String(year).slice(-2);
      const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      list.push({
        key,
        month: `${monthShort} '${yearShort}`,
        fullMonth: `${monthShort} ${year}`,
        spend: 0,
        ordersCount: 0
      });
    }

    orders.forEach(order => {
      if (order.status === 'Cancelled') return;
      const orderDate = parseOrderDate(order);
      if (!orderDate) return;

      const orderYear = orderDate.getFullYear();
      const orderMonth = orderDate.getMonth();
      const key = `${orderYear}-${String(orderMonth + 1).padStart(2, '0')}`;

      const item = list.find(m => m.key === key);
      if (item) {
        item.spend += Number(order.totalPrice) || 0;
        item.ordersCount += 1;
      }
    });

    return list;
  }, [orders]);

  const total6MonthSpend = useMemo(() => {
    return monthlySpendingData.reduce((acc, curr) => acc + curr.spend, 0);
  }, [monthlySpendingData]);

  const total6MonthOrders = useMemo(() => {
    return monthlySpendingData.reduce((acc, curr) => acc + curr.ordersCount, 0);
  }, [monthlySpendingData]);

  const handleOpenReturnExchange = (order: OrderItem, type: 'return' | 'exchange') => {
    const sizes = normalizeProductSizes(order.product);
    const currentSz = order.selectedSize || sizes[0] || 'M';
    const curIdx = sizes.indexOf(currentSz);
    const nextSz =
      curIdx !== -1 && curIdx < sizes.length - 1
        ? sizes[curIdx + 1]
        : curIdx > 0
          ? sizes[curIdx - 1]
          : sizes[Math.min(1, sizes.length - 1)] || currentSz;
    setExchangeDesiredSize(nextSz);
    setReturnExchangeReason(type === 'return' ? 'Size does not fit properly' : 'Need larger size (tighter fit)');
    setOrderForReturnExchange({ order, type });
  };

  const handleOpenInvoice = (order: OrderItem) => {
    setSelectedInvoiceOrder(order);
    setIsInvoiceOpen(true);
  };

  const handleConfirmReturnExchange = () => {
    if (!orderForReturnExchange) return;
    const { order, type } = orderForReturnExchange;
    const newStatus = type === 'return' ? 'Return Requested' : 'Exchange in Progress';
    const requestedDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const extraDetails: Partial<OrderItem> =
      type === 'return'
        ? {
            returnReason: returnExchangeReason,
            returnRequestedDate: requestedDate,
          }
        : {
            exchangeReason: returnExchangeReason,
            exchangeDesiredSize: exchangeDesiredSize,
            exchangeRequestedDate: requestedDate,
          };

    handleDirectStatusUpdate(order.id, newStatus, extraDetails);
    setOrderForReturnExchange(null);
  };

  const hasActiveDateFilter = Boolean(startDate || endDate || datePreset !== 'all');
  const hasAnyFilterActive = activeFilter !== 'all' || hasActiveDateFilter || Boolean(searchQuery.trim());

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Keyframe animations for status updates */}
      <style>{`
        @keyframes statusSlideDown {
          from {
            opacity: 0;
            transform: translateY(-8px);
            max-height: 0px;
          }
          to {
            opacity: 1;
            transform: translateY(0);
            max-height: 120px;
          }
        }
        @keyframes deliveredGlow {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4);
            border-color: rgba(16, 185, 129, 0.8);
          }
          50% {
            box-shadow: 0 0 25px 4px rgba(16, 185, 129, 0.28);
            border-color: rgba(5, 150, 105, 1);
          }
        }
        @keyframes shippedGlow {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.4);
            border-color: rgba(99, 102, 241, 0.8);
          }
          50% {
            box-shadow: 0 0 25px 4px rgba(99, 102, 241, 0.28);
            border-color: rgba(79, 70, 229, 1);
          }
        }
        @keyframes returnGlow {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(168, 85, 247, 0.4);
            border-color: rgba(168, 85, 247, 0.8);
          }
          50% {
            box-shadow: 0 0 25px 4px rgba(168, 85, 247, 0.28);
            border-color: rgba(147, 51, 234, 1);
          }
        }
        @keyframes exchangeGlow {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(20, 184, 166, 0.4);
            border-color: rgba(20, 184, 166, 0.8);
          }
          50% {
            box-shadow: 0 0 25px 4px rgba(20, 184, 166, 0.28);
            border-color: rgba(13, 148, 136, 1);
          }
        }
        .animate-status-slide-down {
          animation: statusSlideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-delivered-glow {
          animation: deliveredGlow 2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .animate-shipped-glow {
          animation: shippedGlow 2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .animate-return-glow {
          animation: returnGlow 2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .animate-exchange-glow {
          animation: exchangeGlow 2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
      `}</style>
      
      {/* Search Bar & Filter Chips Header Card - Medium Size */}
      <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
        {/* Top Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Package className="w-4 h-4 sm:w-5 sm:h-5 text-pink-700" />
              <span>My Orders ({orders.length})</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Track deliveries, download invoices, request returns, exchanges, and customer support
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {orders.length > 0 && (
              <div className="text-[11px] text-slate-500 font-medium">
                Showing <span className="font-bold text-slate-900">{filteredOrders.length}</span> of {orders.length} orders
              </div>
            )}
          </div>
        </div>

        {/* Search Bar & Date Range Picker Trigger Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Search Bar */}
          <div className="relative flex-1 flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product, order #, AWB, seller, return/exchange..."
              className="w-full pl-8.5 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-pink-600 focus:ring-1 focus:ring-pink-500/20 transition-all shadow-inner"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Date Range Picker Trigger Button */}
          <div className="relative shrink-0" ref={datePickerRef}>
            <button
              type="button"
              onClick={() => setIsDatePickerOpen(!isDatePickerOpen)}
              className={`w-full sm:w-auto px-3 py-2 rounded-lg text-xs font-bold border flex items-center justify-between sm:justify-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                hasActiveDateFilter
                  ? 'bg-pink-50 border-pink-300 text-pink-700 ring-1 ring-pink-500/20'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="Filter order history by date range"
            >
              <div className="flex items-center gap-1.5">
                <Calendar className={`w-3.5 h-3.5 ${hasActiveDateFilter ? 'text-pink-600' : 'text-slate-500'}`} />
                <span>
                  {datePreset === 'today'
                    ? 'Date: Today'
                    : datePreset === 'last_7_days'
                      ? 'Date: Last 7 Days'
                      : datePreset === 'last_30_days'
                        ? 'Date: Last 30 Days'
                        : datePreset === 'this_month'
                          ? 'Date: This Month'
                          : datePreset === 'last_3_months'
                            ? 'Date: Last 3 Months'
                            : startDate || endDate
                              ? `${startDate ? startDate.slice(5) : 'Start'} → ${endDate ? endDate.slice(5) : 'End'}`
                              : 'Filter by Date'}
                </span>
              </div>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isDatePickerOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Date Range Picker Popover Dropdown */}
            {isDatePickerOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-full sm:w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                    <Calendar className="w-3.5 h-3.5 text-pink-600" />
                    <span>Filter Orders by Time</span>
                  </div>
                  {hasActiveDateFilter && (
                    <button
                      type="button"
                      onClick={handleClearDateFilter}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Preset Chips */}
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 block mb-1.5">
                    Quick Presets
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'all', label: 'All Time' },
                      { id: 'today', label: 'Today' },
                      { id: 'last_7_days', label: 'Last 7 Days' },
                      { id: 'last_30_days', label: 'Last 30 Days' },
                      { id: 'this_month', label: 'This Month' },
                      { id: 'last_3_months', label: 'Last 3 Mos' }
                    ].map(preset => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`py-1 px-2 rounded-lg text-[11px] font-bold transition-all text-center cursor-pointer border ${
                          datePreset === preset.id
                            ? 'bg-pink-600 text-white border-pink-600 shadow-2xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Date Range Inputs */}
                <div className="border-t border-slate-100 pt-2.5 space-y-2">
                  <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 block">
                    Custom Date Range
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Start Date</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setDatePreset('custom');
                        }}
                        className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-pink-600 focus:ring-1 focus:ring-pink-500/20"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">End Date</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => {
                          setEndDate(e.target.value);
                          setDatePreset('custom');
                        }}
                        className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-pink-600 focus:ring-1 focus:ring-pink-500/20"
                      />
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 font-medium">
                    {filteredOrders.length} orders match
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsDatePickerOpen(false)}
                    className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Granular Status Filter Chips Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar pt-1">
          {/* Chip: All */}
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'all'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <span>All Orders</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {countAll}
            </span>
          </button>

          {/* Chip: Confirmed / Pending */}
          <button
            type="button"
            onClick={() => setActiveFilter('pending')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'pending'
                ? 'bg-amber-600 text-white shadow-2xs ring-1 ring-amber-500/20'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/60'
            }`}
          >
            <span>Confirmed</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-200/80 text-amber-900'
            }`}>
              {countPending}
            </span>
          </button>

          {/* Chip: Shipped */}
          <button
            type="button"
            onClick={() => setActiveFilter('shipped')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'shipped'
                ? 'bg-indigo-600 text-white shadow-2xs ring-1 ring-indigo-500/20'
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60'
            }`}
          >
            <Truck className="w-3 h-3" />
            <span>Shipped</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'shipped' ? 'bg-white/20 text-white' : 'bg-indigo-200/80 text-indigo-900'
            }`}>
              {countShipped}
            </span>
          </button>

          {/* Chip: Out for Delivery */}
          <button
            type="button"
            onClick={() => setActiveFilter('out_for_delivery')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'out_for_delivery'
                ? 'bg-sky-600 text-white shadow-2xs ring-1 ring-sky-500/20'
                : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200/60'
            }`}
          >
            <MapPin className="w-3 h-3" />
            <span>Out for Delivery</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'out_for_delivery' ? 'bg-white/20 text-white' : 'bg-sky-200/80 text-sky-900'
            }`}>
              {countOutForDelivery}
            </span>
          </button>

          {/* Chip: Delivered */}
          <button
            type="button"
            onClick={() => setActiveFilter('delivered')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'delivered'
                ? 'bg-emerald-600 text-white shadow-2xs ring-1 ring-emerald-500/20'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/60'
            }`}
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>Delivered</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'delivered' ? 'bg-white/20 text-white' : 'bg-emerald-200/80 text-emerald-900'
            }`}>
              {countDelivered}
            </span>
          </button>

          {/* Chip: Return Requested (Granular) */}
          <button
            type="button"
            onClick={() => setActiveFilter('return_requested')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'return_requested'
                ? 'bg-purple-600 text-white shadow-2xs ring-1 ring-purple-500/20'
                : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200/60'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Return Requested</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'return_requested' ? 'bg-white/20 text-white' : 'bg-purple-200/80 text-purple-900'
            }`}>
              {countReturnRequested}
            </span>
          </button>

          {/* Chip: Exchange in Progress (Granular) */}
          <button
            type="button"
            onClick={() => setActiveFilter('exchange_in_progress')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'exchange_in_progress'
                ? 'bg-teal-600 text-white shadow-2xs ring-1 ring-teal-500/20'
                : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/60'
            }`}
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>Exchange in Progress</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'exchange_in_progress' ? 'bg-white/20 text-white' : 'bg-teal-200/80 text-teal-900'
            }`}>
              {countExchangeInProgress}
            </span>
          </button>

          {/* Chip: Cancelled */}
          <button
            type="button"
            onClick={() => setActiveFilter('cancelled')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeFilter === 'cancelled'
                ? 'bg-rose-600 text-white shadow-2xs ring-1 ring-rose-500/20'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200/60'
            }`}
          >
            <Ban className="w-3 h-3" />
            <span>Cancelled</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeFilter === 'cancelled' ? 'bg-white/20 text-white' : 'bg-rose-200/80 text-rose-900'
            }`}>
              {countCancelled}
            </span>
          </button>
        </div>

        {/* Active Filters Summary Strip (visible if any filter is active) */}
        {hasAnyFilterActive && (
          <div className="flex items-center gap-2 pt-1.5 border-t border-slate-100 text-xs flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
              <Filter className="w-3 h-3 text-pink-600" />
              <span>Active filters:</span>
            </span>

            {activeFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-pink-50 text-pink-700 border border-pink-200">
                <span>
                  Status: {
                    activeFilter === 'pending' ? 'Confirmed' :
                    activeFilter === 'shipped' ? 'Shipped' :
                    activeFilter === 'out_for_delivery' ? 'Out for Delivery' :
                    activeFilter === 'delivered' ? 'Delivered' :
                    activeFilter === 'return_requested' ? 'Return Requested' :
                    activeFilter === 'exchange_in_progress' ? 'Exchange in Progress' :
                    'Cancelled'
                  }
                </span>
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="hover:text-pink-900 cursor-pointer"
                  title="Remove status filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {hasActiveDateFilter && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                <Calendar className="w-3 h-3 text-purple-600" />
                <span>
                  Time: {
                    datePreset === 'today' ? 'Today' :
                    datePreset === 'last_7_days' ? 'Last 7 Days' :
                    datePreset === 'last_30_days' ? 'Last 30 Days' :
                    datePreset === 'this_month' ? 'This Month' :
                    datePreset === 'last_3_months' ? 'Last 3 Months' :
                    `${startDate || 'Start'} → ${endDate || 'End'}`
                  }
                </span>
                <button
                  type="button"
                  onClick={handleClearDateFilter}
                  className="hover:text-purple-900 cursor-pointer"
                  title="Remove date filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {searchQuery.trim() && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                <span>Query: "{searchQuery}"</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="hover:text-slate-900 cursor-pointer"
                  title="Clear search query"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={handleClearAllFilters}
              className="text-[11px] font-bold text-rose-600 hover:text-rose-800 hover:underline ml-auto cursor-pointer"
            >
              Reset All
            </button>
          </div>
        )}
      </div>

      {/* 6-Month Spending Trends Visualization (Recharts Line Graph) */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        {/* Graph Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-pink-50 border border-pink-200 flex items-center justify-center text-pink-700 shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 tracking-tight">
                  6-Month Spending Overview
                </h3>
              </div>
              <p className="text-[11px] text-slate-500">
                Visual monthly purchase analysis across your order history
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 justify-between sm:justify-end">
            <div className="text-right">
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">
                6-Month Spend
              </span>
              <span className="text-xs sm:text-sm font-black text-pink-700 font-mono">
                {formatWorldwidePrice(total6MonthSpend, selectedCurrency)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsSpendingGraphExpanded(!isSpendingGraphExpanded)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer text-xs flex items-center gap-1 font-bold"
              title={isSpendingGraphExpanded ? 'Collapse Graph' : 'Expand Graph'}
            >
              <span className="text-[11px] hidden sm:inline">{isSpendingGraphExpanded ? 'Hide Chart' : 'Show Chart'}</span>
              {isSpendingGraphExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Chart Body */}
        {isSpendingGraphExpanded && (
          <div className="pt-1 space-y-3 animate-fadeIn">
            <div className="w-full h-44 sm:h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlySpendingData} margin={{ top: 8, right: 15, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis 
                    dataKey="month" 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={{ stroke: '#e2e8f0' }} 
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(val) => {
                      const sym = CURRENCY_CONFIGS[selectedCurrency]?.symbol || '₹';
                      const converted = convertFromINR(Number(val) || 0, selectedCurrency);
                      return `${sym}${converted}`;
                    }}
                  />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900 text-white p-2.5 rounded-xl shadow-xl text-xs space-y-0.5 border border-slate-700">
                            <span className="font-extrabold text-[11px] text-pink-300 block">
                              {data.fullMonth}
                            </span>
                            <div className="font-black text-sm text-white">
                              {formatWorldwidePrice(data.spend, selectedCurrency)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {data.ordersCount} {data.ordersCount === 1 ? 'order placed' : 'orders placed'}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="spend"
                    stroke="#ec4899"
                    strokeWidth={2.5}
                    dot={{ fill: '#ec4899', r: 4, strokeWidth: 2, stroke: '#ffffff' }}
                    activeDot={{ r: 6, fill: '#be185d', stroke: '#fbcfe8', strokeWidth: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 text-[11px]">
              <div className="bg-slate-50 p-2 rounded-lg text-center">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Spent</span>
                <span className="font-extrabold text-slate-900 mt-0.5 block truncate">
                  {formatWorldwidePrice(total6MonthSpend, selectedCurrency)}
                </span>
              </div>
              <div className="bg-slate-50 p-2 rounded-lg text-center">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Completed Orders</span>
                <span className="font-extrabold text-slate-900 mt-0.5 block">
                  {total6MonthOrders} Parcels
                </span>
              </div>
              <div className="bg-slate-50 p-2 rounded-lg text-center">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Monthly Average</span>
                <span className="font-extrabold text-pink-700 mt-0.5 block truncate">
                  {formatWorldwidePrice(Math.round(total6MonthSpend / 6), selectedCurrency)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center mx-auto text-sky-600">
            <Package className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              Sign in to view your personal orders
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Order history is private to your account. Sign in with your email, Google account, or phone number to track only your own orders.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            {onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer"
              >
                Login / Sign Up
              </button>
            )}
            <button
              type="button"
              onClick={onExploreProducts}
              className="px-5 py-2.5 bg-pink-700 hover:bg-pink-800 text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer"
            >
              Explore Products
            </button>
          </div>
        </div>
      ) : isLoading && orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-pink-50 border border-pink-200 flex items-center justify-center mx-auto text-pink-600">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              Loading your order history...
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Securely fetching only orders linked to your authenticated account.
            </p>
          </div>
          <div className="max-w-md mx-auto space-y-2.5 pt-2">
            {[1, 2].map((skeletonIdx) => (
              <div key={skeletonIdx} className="h-20 rounded-xl bg-slate-100 animate-pulse border border-slate-200/70" />
            ))}
          </div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            {searchQuery ? <Search className="w-8 h-8" /> : <Package className="w-8 h-8" />}
          </div>
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              {searchQuery
                ? `No orders matching "${searchQuery}"`
                : activeFilter !== 'all'
                  ? `No ${activeFilter} orders found`
                  : 'No orders found'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? 'Try searching with a different product title, tracking ID, or clear the search query.'
                : 'Explore the Luz Bazaar catalog for trending ethnic wear, cosmetics, and accessories with free delivery!'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Clear Search Query
              </button>
            )}
            {activeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Show All Orders
              </button>
            )}
            {!searchQuery && activeFilter === 'all' && (
              <button
                type="button"
                onClick={onExploreProducts}
                className="px-5 py-2.5 bg-pink-700 hover:bg-pink-800 text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer"
              >
                Start Shopping Now
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order, idx) => {
            const isDelivered = order.status === 'Delivered';
            const isShipped = order.status === 'Shipped';
            const isCancelled = order.status === 'Cancelled';
            const isReturnRequested = order.status === 'Return Requested';
            const isExchangeInProgress = order.status === 'Exchange in Progress';
            const canCancel = !isDelivered && !isCancelled && !isReturnRequested && !isExchangeInProgress;
            const recentChange = recentlyChanged[order.id];
            const isRecentDelivered = recentChange?.status === 'Delivered';
            const isRecentShipped = recentChange?.status === 'Shipped';
            const isRecentReturn = recentChange?.status === 'Return Requested';
            const isRecentExchange = recentChange?.status === 'Exchange in Progress';

            return (
              <div 
                key={`${order.id}-${idx}`} 
                className={`rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all duration-500 ease-out ${
                  isRecentDelivered
                    ? 'bg-gradient-to-b from-emerald-50/70 via-white to-white ring-2 ring-emerald-500/80 shadow-md shadow-emerald-500/15 border-emerald-400 animate-delivered-glow'
                    : isRecentShipped
                      ? 'bg-gradient-to-b from-indigo-50/70 via-white to-white ring-2 ring-indigo-500/80 shadow-md shadow-indigo-500/15 border-indigo-400 animate-shipped-glow'
                      : isRecentReturn
                        ? 'bg-gradient-to-b from-purple-50/70 via-white to-white ring-2 ring-purple-500/80 shadow-md shadow-purple-500/15 border-purple-400 animate-return-glow'
                        : isRecentExchange
                          ? 'bg-gradient-to-b from-teal-50/70 via-white to-white ring-2 ring-teal-500/80 shadow-md shadow-teal-500/15 border-teal-400 animate-exchange-glow'
                          : isDelivered
                            ? 'bg-white border-emerald-200/90 shadow-2xs'
                            : isShipped
                              ? 'bg-white border-indigo-200/90 shadow-2xs'
                              : isReturnRequested
                                ? 'bg-white border-purple-200/90 shadow-2xs ring-1 ring-purple-500/20'
                                : isExchangeInProgress
                                  ? 'bg-white border-teal-200/90 shadow-2xs ring-1 ring-teal-500/20'
                                  : 'bg-white border-slate-200/90 shadow-2xs'
                }`}
              >
                {/* Smooth Slide-Down Status Update Banner */}
                {isRecentDelivered && (
                  <div className="bg-emerald-700 text-white px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold animate-status-slide-down border-b border-emerald-600/40">
                    <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                    <div>
                      <span className="block font-bold text-xs sm:text-sm">Status Updated to Delivered</span>
                      <span className="text-[11px] text-emerald-100">Package delivered to the recipient shipping address.</span>
                    </div>
                  </div>
                )}

                {isRecentShipped && (
                  <div className="bg-indigo-700 text-white px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold animate-status-slide-down border-b border-indigo-600/40">
                    <Truck className="w-4 h-4 text-white shrink-0" />
                    <div>
                      <span className="block font-bold text-xs sm:text-sm">Status Updated to Shipped</span>
                      <span className="text-[11px] text-indigo-100">Dispatched via {order.courierPartner || 'Express Courier'}.</span>
                    </div>
                  </div>
                )}

                {isRecentReturn && (
                  <div className="bg-purple-700 text-white px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold animate-status-slide-down border-b border-purple-600/40">
                    <RotateCcw className="w-4 h-4 text-white shrink-0" />
                    <div>
                      <span className="block font-bold text-xs sm:text-sm">Return Request Initiated</span>
                      <span className="text-[11px] text-purple-100">Pickup scheduled within 24-48 hours.</span>
                    </div>
                  </div>
                )}

                {isRecentExchange && (
                  <div className="bg-teal-700 text-white px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold animate-status-slide-down border-b border-teal-600/40">
                    <ArrowLeftRight className="w-4 h-4 text-white shrink-0" />
                    <div>
                      <span className="block font-bold text-xs sm:text-sm">Exchange in Progress</span>
                      <span className="text-[11px] text-teal-100">Replacement order is being processed for dispatch.</span>
                    </div>
                  </div>
                )}

                {/* Order Top Bar with prominent Cancel button and smooth Stage Actions */}
                <div className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs transition-colors duration-500 ${
                  isRecentDelivered 
                    ? 'bg-emerald-50/70 border-emerald-200/80' 
                    : isRecentShipped 
                      ? 'bg-indigo-50/70 border-indigo-200/80' 
                      : isRecentReturn
                        ? 'bg-purple-50/70 border-purple-200/80'
                        : isRecentExchange
                          ? 'bg-teal-50/70 border-teal-200/80'
                          : 'bg-slate-50 border-slate-200/80'
                }`}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-800">{order.orderNumber}</span>
                    <span>•</span>
                    <span>Placed on {order.date}</span>
                  </div>
                  
                  {/* Top Actions: Stage progression controls, Cancel, and Status Badge */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Quick Stage Progression Controls */}
                    {order.status === 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleDirectStatusUpdate(order.id, 'Shipped')}
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all shadow-2xs"
                        title="Advance status to Shipped"
                      >
                        <Truck className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Mark Shipped →</span>
                      </button>
                    )}

                    {order.status === 'Shipped' && (
                      <button
                        type="button"
                        onClick={() => handleDirectStatusUpdate(order.id, 'Delivered')}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all shadow-2xs"
                        title="Mark status as Delivered"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Mark Delivered ✓</span>
                      </button>
                    )}

                    {order.status === 'Out for Delivery' && (
                      <button
                        type="button"
                        onClick={() => handleDirectStatusUpdate(order.id, 'Delivered')}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all shadow-2xs"
                        title="Mark status as Delivered"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Delivered Done ✓</span>
                      </button>
                    )}

                    {/* Status progression or Cancel Parcel */}

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setOrderToCancel(order)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        title="Cancel Parcel"
                      >
                        <Ban className="w-3.5 h-3.5 text-rose-600" />
                        <span>Cancel Parcel</span>
                      </button>
                    )}

                    {/* Clean single Status Label */}
                    {isCancelled ? (
                      <span className="text-xs font-semibold text-red-700 flex items-center gap-1">
                        <Ban className="w-3.5 h-3.5 text-red-600" />
                        <span>Cancelled</span>
                      </span>
                    ) : isReturnRequested ? (
                      <span className="text-xs font-semibold text-purple-800 flex items-center gap-1.5">
                        <RotateCcw className="w-3.5 h-3.5 text-purple-700" />
                        <span>Return Requested</span>
                      </span>
                    ) : isExchangeInProgress ? (
                      <span className="text-xs font-semibold text-teal-800 flex items-center gap-1.5">
                        <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700" />
                        <span>Exchange in Progress</span>
                      </span>
                    ) : isDelivered ? (
                      <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Delivered</span>
                      </span>
                    ) : isShipped ? (
                      <span className="text-xs font-semibold text-indigo-800 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Shipped (In Transit)</span>
                      </span>
                    ) : order.status === 'Out for Delivery' ? (
                      <span className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-700" />
                        <span>Out for Delivery</span>
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-slate-600" />
                        <span>Order Confirmed</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Order Body */}
                <div className="p-4 flex flex-col sm:flex-row gap-4">
                  {/* Thumbnail */}
                  <img 
                    src={getOutfitImageForColor(order.product, order.selectedColor)} 
                    alt={order.product.title} 
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImageFallback(e, order.product.category, order.product.title, order.product.subcategory)}
                    className="w-20 h-24 object-cover rounded-xl border border-slate-200 shrink-0"
                  />

                  {/* Details */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2">
                      {order.product.title}
                    </h4>
                    
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-500 pt-0.5">
                      <span>Size: <strong className="text-slate-800">{order.selectedSize}</strong></span>
                      {order.selectedColor && (
                        <>
                          <span>•</span>
                          <span>Color: <strong className="text-pink-700">{order.selectedColor}</strong></span>
                        </>
                      )}
                      <span>•</span>
                      <span>Qty: <strong className="text-slate-800">{order.quantity}</strong></span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[11px] border bg-slate-50 border-slate-200 text-slate-700">
                        {order.paymentMethod === 'COD' && <Banknote className="w-3 h-3 text-emerald-600" />}
                        {order.paymentMethod === 'Debit Card' && <CreditCard className="w-3 h-3 text-indigo-600" />}
                        {order.paymentMethod === 'Credit Card' && <CreditCard className="w-3 h-3 text-purple-600" />}
                        {order.paymentMethod === 'Net Banking' && <Building2 className="w-3 h-3 text-blue-600" />}
                        {order.paymentMethod === 'UPI' && <Smartphone className="w-3 h-3 text-amber-600" />}
                        <span>{order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod}</span>
                      </span>
                    </div>

                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1 flex items-center gap-2 flex-wrap">
                      <span>Total: {formatWorldwidePrice(order.totalPrice, selectedCurrency)}</span>
                    </div>

                    <div className="pt-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                        <span className="text-slate-800 font-semibold">
                          AWB Tracking ID: <strong className="font-mono tabular-nums text-slate-900">{order.trackingId}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.courierPartner || 'Delhivery Express'}</span>
                      </div>

                      {(() => {
                        const dest = resolveOrderDeliveryDetails(order, userPhone);
                        return (
                          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-2 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-800">
                              <span className="font-semibold">{dest.customerName}</span>
                              <span aria-hidden="true" className="text-slate-400">·</span>
                              <span className="font-mono tabular-nums text-slate-700">{dest.phoneNumber}</span>
                              {dest.pincode && (
                                <>
                                  <span aria-hidden="true" className="text-slate-400">·</span>
                                  <span className="font-mono tabular-nums text-slate-700">
                                    PIN: {dest.pincode}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-slate-600 leading-snug break-words">
                              {dest.fullAddress}
                            </p>
                          </div>
                        );
                      })()}
                    </div>

                    <p className={`text-xs font-semibold flex items-center gap-1 pt-0.5 ${
                      isCancelled ? 'text-rose-700' : 'text-emerald-700'
                    }`}>
                      {isCancelled ? <Ban className="w-3.5 h-3.5 text-rose-600" /> : <Clock className="w-3.5 h-3.5" />}
                      <span>{isCancelled ? 'Order Cancelled' : order.deliveryDate}</span>
                    </p>

                    {/* Cancelled Banner if cancelled */}
                    {isCancelled && (
                      <div className="mt-2 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-0.5 animate-fadeIn">
                        <div className="flex items-center gap-1.5 text-rose-800 font-bold">
                          <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span>Delivery Cancelled</span>
                        </div>
                        {order.cancellationReason && (
                          <p className="text-[11px] text-rose-700 pl-5">
                            Reason: <span className="font-medium">{order.cancellationReason}</span>
                          </p>
                        )}
                        <p className="text-[10px] text-slate-500 pl-5 font-mono">
                          {order.paymentMethod === 'COD' 
                            ? 'COD Order cancelled. No payment charged.' 
                            : 'Refund credited back to original payment mode (5-7 business days).'}
                        </p>
                      </div>
                    )}

                    {/* Return Requested Banner */}
                    {isReturnRequested && (
                      <div className="mt-2 p-2.5 bg-purple-50 border border-purple-200 rounded-xl text-xs space-y-1 animate-fadeIn">
                        <div className="flex items-center gap-1.5 text-purple-900 font-bold">
                          <RotateCcw className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                          <span>Return Requested • Doorstep Pickup Scheduled</span>
                        </div>
                        {order.returnReason && (
                          <p className="text-[11px] text-purple-800 pl-5">
                            Reason: <span className="font-semibold">{order.returnReason}</span>
                          </p>
                        )}
                        <p className="text-[10px] text-slate-500 pl-5">
                          Requested on {order.returnRequestedDate || order.date}. Pickup agent will verify original tags. Full refund will be disbursed instantly upon pickup.
                        </p>
                      </div>
                    )}

                    {/* Exchange in Progress Banner */}
                    {isExchangeInProgress && (
                      <div className="mt-2 p-2.5 bg-teal-50 border border-teal-200 rounded-xl text-xs space-y-1 animate-fadeIn">
                        <div className="flex items-center gap-1.5 text-teal-900 font-bold">
                          <ArrowLeftRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span>Exchange in Progress • Replacement Processing</span>
                        </div>
                        {order.exchangeReason && (
                          <p className="text-[11px] text-teal-800 pl-5 flex items-center gap-2 flex-wrap">
                            <span>Reason: <strong className="font-semibold">{order.exchangeReason}</strong></span>
                            {order.exchangeDesiredSize && (
                              <span className="font-bold bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded border border-teal-200 text-[10px]">
                                Desired Size: {order.exchangeDesiredSize}
                              </span>
                            )}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-500 pl-5">
                          Requested on {order.exchangeRequestedDate || order.date}. Replacement package dispatched via express transit. Hand over original piece upon arrival.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons - Fully responsive: grid on mobile, neat column on desktop, NO text clipping */}
                  <div className="flex flex-wrap sm:flex-col gap-2 w-full sm:w-52 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrderTracking(order);
                        if (onOpenTrackOrderModal) {
                          onOpenTrackOrderModal(order);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap"
                    >
                      <Truck className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      <span>Track Order</span>
                    </button>

                    {/* Return & Exchange action buttons for Delivered orders - robust 2-col on mobile, full width on desktop */}
                    {isDelivered && (
                      <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 w-full">
                        <button
                          type="button"
                          onClick={() => handleOpenReturnExchange(order, 'return')}
                          className="w-full px-2.5 py-2 rounded-xl border border-purple-300 bg-purple-50 text-xs font-bold text-purple-900 hover:bg-purple-100 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap"
                          title="Request 7-day doorstep return"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                          <span className="shrink-0">Return Item</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenReturnExchange(order, 'exchange')}
                          className="w-full px-2.5 py-2 rounded-xl border border-teal-300 bg-teal-50 text-xs font-bold text-teal-900 hover:bg-teal-100 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap"
                          title="Exchange size (instant free replacement)"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                          <span className="shrink-0">Exchange</span>
                        </button>
                      </div>
                    )}

                    {/* Cancel Delivery Button */}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setOrderToCancel(order)}
                        className="flex-1 min-w-[115px] sm:w-full px-3 py-2 rounded-xl border border-rose-300 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap"
                        title="Cancel Delivery & Parcel"
                      >
                        <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Cancel Parcel</span>
                      </button>
                    )}

                    {isCancelled && (
                      <div className="flex-1 min-w-[115px] sm:w-full px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-extrabold text-red-700 text-center flex items-center justify-center gap-1.5 whitespace-nowrap">
                        <Ban className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        <span>Cancelled</span>
                      </div>
                    )}

                    {isReturnRequested && (
                      <div className="flex-1 min-w-[115px] sm:w-full px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-xs font-extrabold text-purple-800 text-center flex items-center justify-center gap-1.5 whitespace-nowrap">
                        <RotateCcw className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>Return Active</span>
                      </div>
                    )}

                    {isExchangeInProgress && (
                      <div className="flex-1 min-w-[115px] sm:w-full px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-xs font-extrabold text-teal-800 text-center flex items-center justify-center gap-1.5 whitespace-nowrap">
                        <ArrowLeftRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span>Exchange Active</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenInvoice(order)}
                      className="flex-1 min-w-[115px] sm:w-full px-3 py-2 rounded-xl border-2 border-yellow-400 bg-yellow-50 hover:bg-yellow-100 text-xs font-extrabold text-yellow-950 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap"
                      title="View & Download Official GST Tax Invoice"
                    >
                      <FileText className="w-3.5 h-3.5 text-yellow-700 shrink-0" />
                      <span>Tax Invoice</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenCustomerCareForOrder(order)}
                      className="flex-1 min-w-[115px] sm:w-full px-3 py-2 rounded-xl bg-pink-50 border border-pink-200 text-xs font-bold text-pink-700 hover:bg-pink-100 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs whitespace-nowrap"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                      <span>Help & Care</span>
                    </button>
                  </div>
                </div>

                {/* Tracking Drawer / Expandable Status if selected */}
                {selectedOrderTracking?.id === order.id && (
                  <div className="bg-slate-50 p-4 border-t border-slate-200 space-y-3.5 animate-fadeIn">
                    {/* AWB Header & Delivery Details */}
                    <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                            AWB Tracking ID
                          </span>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                              {order.trackingId || 'Pending Assignment'}
                            </span>
                            <span className="text-xs text-slate-500">
                              · {order.courierPartner || 'Delhivery Express'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {order.trackingId && (
                            <a
                              href={order.trackingUrl || `https://shiprocket.co/tracking/${order.trackingId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Courier Site</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrderTracking(null)}
                            className="text-xs text-slate-500 hover:text-slate-900 font-medium cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                          >
                            Close
                          </button>
                        </div>
                      </div>

                      <BazaarOrderDeliveryDetails order={order} userPhone={userPhone} compact />
                    </div>

                    {/* Date, Time, Location Metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl border bg-white border-slate-200">
                        <span className="text-[11px] font-semibold text-slate-500 block">
                          Estimated Delivery
                        </span>
                        <span className="font-bold text-slate-900 text-xs block mt-0.5 tabular-nums">
                          {isCancelled ? 'Cancelled' : isDelivered ? 'Delivered' : order.deliveryDate.replace('Expected Delivery: ', '')}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl border bg-white border-slate-200">
                        <span className="text-[11px] font-semibold text-slate-500 block">
                          Delivery Window
                        </span>
                        <span className="font-bold text-slate-900 text-xs block mt-0.5 tabular-nums">
                          {isCancelled ? 'Cancelled' : order.deliveryTimeSlot || '9:00 AM - 7:00 PM'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl border bg-white border-slate-200">
                        <span className="text-[11px] font-semibold text-slate-500 block">
                          Current Location
                        </span>
                        <span className="font-bold text-slate-900 text-xs block mt-0.5 truncate" title={order.currentLocation || 'Fulfillment Center'}>
                          {isCancelled ? 'Transit Halted' : isDelivered ? 'Delivered' : order.currentLocation || 'Fulfillment Center'}
                        </span>
                      </div>
                    </div>

                    {/* Delivery Instructions */}
                    <BazaarDeliveryNotesCard
                      orderId={order.id}
                      initialNotes={order.deliveryNotes || ''}
                      isDelivered={isDelivered}
                      isCancelled={isCancelled}
                      courierPartner={order.courierPartner || 'Delhivery Express'}
                      onSaveNotes={handleSaveOrderNotes}
                      compact
                    />

                    {/* Status Controls / Summary */}
                    {!isDelivered && !isCancelled ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-[11px] text-slate-600 font-medium">
                          Manage shipment stage or cancel order
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {order.status === 'Confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleDirectStatusUpdate(order.id, 'Shipped')}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>Mark Shipped</span>
                            </button>
                          )}

                          {order.status === 'Shipped' && (
                            <button
                              type="button"
                              onClick={() => handleDirectStatusUpdate(order.id, 'Out for Delivery')}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-lg cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>Out for Delivery</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDirectStatusUpdate(order.id, 'Delivered')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Delivered</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setOrderToCancel(order)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-lg cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Cancel Order</span>
                          </button>
                        </div>
                      </div>
                    ) : isCancelled ? (
                      <div className="bg-red-50 border border-red-200 text-red-900 rounded-xl p-3 flex items-start gap-2.5">
                        <Ban className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <span className="text-xs font-bold block">Order Delivery Cancelled</span>
                          <p className="text-[11px] text-red-700 mt-0.5">
                            Shipment transit has been halted and will not be delivered.
                          </p>
                          {order.cancellationReason && (
                            <p className="text-[11px] font-medium text-red-900 mt-1">
                              Reason: {order.cancellationReason}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-3 flex items-center gap-2 text-xs font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Delivered Successfully to the shipping address.</span>
                      </div>
                    )}

                    {/* Timeline Tracker */}
                    <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                      <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                        Shipment Progress
                      </h5>
                      <div className={`relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 ${
                        isCancelled ? 'before:bg-red-300' : 'before:bg-emerald-500'
                      }`}>
                        {isCancelled ? (
                          <>
                            <div className="relative">
                              <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[9px] font-bold">
                                ✓
                              </div>
                              <div className="text-xs font-semibold text-slate-500 line-through">Order Confirmed</div>
                              <div className="text-[11px] text-slate-400">Placed on {order.date}</div>
                            </div>

                            <div className="relative">
                              <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center text-[9px] font-bold">
                                ✕
                              </div>
                              <div className="text-xs font-bold text-red-800">Dispatch Halted</div>
                              <div className="text-[11px] text-red-600">Shipment recalled prior to delivery.</div>
                            </div>

                            <div className="relative">
                              <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[9px] font-bold">
                                ✕
                              </div>
                              <div className="text-xs font-bold text-red-700">Order Cancelled</div>
                              <div className="text-[11px] text-slate-600">
                                {order.cancellationReason ? `Reason: ${order.cancellationReason}` : 'Cancelled upon customer request.'}
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="relative">
                              <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[9px] font-bold">
                                ✓
                              </div>
                              <div className="text-xs font-bold text-slate-900">Order Confirmed</div>
                              <div className="text-[11px] text-slate-500">Order verified and prepared for dispatch · {order.date}</div>
                            </div>

                            <div className="relative">
                              <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                                isShipped || order.status === 'Out for Delivery' || isDelivered
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-500'
                              }`}>
                                {isShipped || order.status === 'Out for Delivery' || isDelivered ? '✓' : '2'}
                              </div>
                              <div className="text-xs font-bold text-slate-900">Shipped & In Transit</div>
                              <div className="text-[11px] text-slate-500">Dispatched via {order.courierPartner || 'Delhivery Express'}</div>
                            </div>

                            <div className="relative">
                              <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                                order.status === 'Out for Delivery' || isDelivered
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-500'
                              }`}>
                                {order.status === 'Out for Delivery' || isDelivered ? '✓' : '3'}
                              </div>
                              <div className="text-xs font-bold text-slate-900">Out for Delivery</div>
                              <div className="text-[11px] text-slate-500">
                                {order.status === 'Out for Delivery' || isDelivered
                                  ? 'Your package is out for delivery in your local area.'
                                  : 'Will move to local delivery once it reaches your destination hub.'}
                              </div>
                            </div>

                            <div className="relative">
                              <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                                isDelivered
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-500'
                              }`}>
                                {isDelivered ? '✓' : '4'}
                              </div>
                              <div className={`text-xs font-bold ${isDelivered ? 'text-emerald-700' : 'text-slate-900'}`}>
                                Delivered
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {isDelivered
                                  ? 'Package delivered to the shipping address.'
                                  : 'Pending final doorstep delivery.'}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Order / Delivery Modal with OTP Verification */}
      <BazaarCancelOrderModal
        isOpen={!!orderToCancel}
        order={orderToCancel}
        userPhone={userPhone}
        selectedCurrency={selectedCurrency}
        onClose={() => setOrderToCancel(null)}
        onConfirmCancel={(orderId, reason) => {
          if (onCancelOrder) {
            onCancelOrder(orderId, reason);
          } else if (onUpdateOrderStatus) {
            onUpdateOrderStatus(orderId, 'Cancelled');
          }
          if (selectedOrderTracking?.id === orderId) {
            setSelectedOrderTracking(prev => prev ? { ...prev, status: 'Cancelled', cancellationReason: reason } : null);
          }
        }}
      />

      {/* Ultra-Compact Exchange & Return Mini Dialogs (No long/tall interface) */}
      {orderForReturnExchange && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 animate-fadeIn">
          {/* Backdrop click to dismiss */}
          <div 
            onClick={() => setOrderForReturnExchange(null)} 
            className="fixed inset-0 cursor-pointer" 
            aria-hidden="true" 
          />

          {orderForReturnExchange.type === 'exchange' ? (
            /* Compact Exchange Dialog - Ultra Sleek & Fast */
            <div className="relative bg-white rounded-2xl max-w-xs sm:max-w-sm w-full shadow-2xl border-2 border-teal-500 overflow-hidden z-10 animate-zoomIn">
              {/* Header */}
              <div className="bg-gradient-to-r from-teal-600 to-emerald-600 px-3.5 py-2.5 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-white shrink-0" />
                  <div>
                    <h3 className="font-extrabold text-xs sm:text-sm">
                      {getProductDisplayLabels(orderForReturnExchange.order.product).kind === 'shoes'
                        ? 'Exchange Shoe Size'
                        : 'Exchange Size'}
                    </h3>
                    <p className="text-[10px] text-teal-100">Free doorstep replacement • {formatWorldwidePrice(0, selectedCurrency)} charge</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOrderForReturnExchange(null)}
                  className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="p-3 space-y-2.5 text-xs">
                {/* 1-line item row */}
                <div className="flex items-center gap-2 p-1.5 bg-slate-50 rounded-xl border border-slate-200">
                  <img
                    src={orderForReturnExchange.order.product.image}
                    alt=""
                    onError={(e) => handleImageFallback(e, orderForReturnExchange.order.product.category, orderForReturnExchange.order.product.title)}
                    className="w-8 h-10 object-cover rounded-md border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-slate-900 truncate text-[11px]">
                      {orderForReturnExchange.order.product.title}
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Current {getProductDisplayLabels(orderForReturnExchange.order.product).kind === 'shoes' ? 'Shoe Size' : 'Size'}:{' '}
                      <strong className="text-slate-800">{orderForReturnExchange.order.selectedSize}</strong>
                    </p>
                  </div>
                </div>

                {/* Size Pills */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-black text-slate-800 text-[11px]">
                      Select Replacement {getProductDisplayLabels(orderForReturnExchange.order.product).kind === 'shoes' ? 'Shoe Size' : 'Size'}:
                    </span>
                    <span className="text-[10px] text-teal-700 font-bold">Zero extra charge</span>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {normalizeProductSizes(orderForReturnExchange.order.product).map((sz) => {
                      const isSelected = exchangeDesiredSize === sz;
                      const isCurrent = sz === orderForReturnExchange.order.selectedSize;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setExchangeDesiredSize(sz)}
                          className={`py-1.5 rounded-lg font-black text-xs transition-all cursor-pointer border text-center ${
                            isSelected
                              ? 'bg-teal-600 text-white border-teal-600 shadow-xs ring-2 ring-teal-400/30'
                              : isCurrent
                                ? 'bg-slate-100 text-slate-400 border-slate-200'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-teal-500'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick reason pills */}
                <div>
                  <span className="font-bold text-slate-700 text-[10px] block mb-1">Reason:</span>
                  <div className="flex flex-wrap gap-1">
                    {['Need larger size', 'Need smaller size', 'Fit issue', 'Defective piece'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReturnExchangeReason(r)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                          returnExchangeReason === r
                            ? 'bg-teal-50 text-teal-900 border-teal-400'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action button */}
                <button
                  type="button"
                  onClick={handleConfirmReturnExchange}
                  className="w-full py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Confirm Exchange ({exchangeDesiredSize}) ✓</span>
                </button>
              </div>
            </div>
          ) : (
            /* Compact Return Dialog - Ultra Sleek & Fast */
            <div className="relative bg-white rounded-2xl max-w-xs sm:max-w-sm w-full shadow-2xl border-2 border-purple-500 overflow-hidden z-10 animate-zoomIn">
              {/* Header */}
              <div className="bg-gradient-to-r from-purple-700 to-fuchsia-700 px-3.5 py-2.5 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-white shrink-0" />
                  <div>
                    <h3 className="font-extrabold text-xs sm:text-sm">7-Day Return & Refund</h3>
                    <p className="text-[10px] text-purple-100">Free doorstep pickup • Instant refund</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOrderForReturnExchange(null)}
                  className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="p-3 space-y-2.5 text-xs">
                {/* 1-line item row */}
                <div className="flex items-center gap-2 p-1.5 bg-slate-50 rounded-xl border border-slate-200">
                  <img
                    src={orderForReturnExchange.order.product.image}
                    alt=""
                    onError={(e) => handleImageFallback(e, orderForReturnExchange.order.product.category, orderForReturnExchange.order.product.title)}
                    className="w-8 h-10 object-cover rounded-md border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-slate-900 truncate text-[11px]">
                      {orderForReturnExchange.order.product.title}
                    </h4>
                    <p className="text-[10px] text-purple-800 font-extrabold">
                      Refund Amount: {formatWorldwidePrice(orderForReturnExchange.order.totalPrice, selectedCurrency)}
                    </p>
                  </div>
                </div>

                {/* Quick reason pills */}
                <div>
                  <span className="font-bold text-slate-700 text-[10px] block mb-1">Reason for Return:</span>
                  <div className="flex flex-wrap gap-1">
                    {['Size issue', 'Fabric / Quality mismatch', 'Defective piece', 'Changed mind'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReturnExchangeReason(r)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                          returnExchangeReason === r
                            ? 'bg-purple-50 text-purple-900 border-purple-400'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pickup details */}
                <div className="p-2 bg-purple-50/60 rounded-lg border border-purple-200 text-[10px] text-purple-900 flex items-center justify-between">
                  <span>Pickup: {orderForReturnExchange.order.deliveryAddress ? orderForReturnExchange.order.deliveryAddress.slice(0, 30) + '...' : 'Registered Address'}</span>
                  <span className="font-bold text-emerald-700 shrink-0 ml-1">Free 24h</span>
                </div>

                {/* Action button */}
                <button
                  type="button"
                  onClick={handleConfirmReturnExchange}
                  className="w-full py-2 bg-gradient-to-r from-purple-700 to-fuchsia-700 hover:from-purple-800 hover:to-fuchsia-800 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Submit Return & Refund ✓</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Animated White & Yellow Tax Invoice Modal */}
      <BazaarInvoiceModal
        isOpen={isInvoiceOpen}
        order={selectedInvoiceOrder}
        selectedCurrency={selectedCurrency}
        onClose={() => {
          setIsInvoiceOpen(false);
          setSelectedInvoiceOrder(null);
        }}
      />

    </div>
  );
};
