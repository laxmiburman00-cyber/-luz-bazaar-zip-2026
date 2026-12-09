import React, { useState, useEffect } from 'react';
import {
  X,
  Truck,
  MapPin,
  Clock,
  Calendar,
  CheckCircle2,
  FileText,
  ExternalLink,
  Ban,
} from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';
import { handleImageFallback } from '../../utils/imageFallback';
import { BazaarCancelOrderModal } from './BazaarCancelOrderModal';
import { BazaarDeliveryNotesCard } from './BazaarDeliveryNotesCard';
import { BazaarInvoiceModal } from './BazaarInvoiceModal';
import { BazaarOrderDeliveryDetails } from './BazaarOrderDeliveryDetails';
import { SupportedCurrency, formatPrice } from '../../utils/currency';

interface BazaarOrderTrackModalProps {
  isOpen: boolean;
  order: OrderItem | null;
  userPhone?: string;
  selectedCurrency?: SupportedCurrency;
  onClose: () => void;
  onUpdateOrderStatus?: (orderId: string, newStatus: OrderItem['status']) => void;
  onCancelOrder?: (orderId: string, reason: string) => void;
  onOpenCustomerCare?: (order: OrderItem) => void;
  onUpdateOrderNotes?: (orderId: string, notes: string) => void;
}

export const BazaarOrderTrackModal: React.FC<BazaarOrderTrackModalProps> = ({
  isOpen,
  order,
  userPhone,
  selectedCurrency = 'INR',
  onClose,
  onUpdateOrderStatus,
  onCancelOrder,
  onOpenCustomerCare,
  onUpdateOrderNotes,
}) => {
  const [localStatus, setLocalStatus] = useState<OrderItem['status']>(order?.status || 'Confirmed');
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  useEffect(() => {
    if (order?.status) {
      setLocalStatus(order.status);
    }
  }, [order?.status, order?.id]);

  if (!isOpen || !order) return null;

  const currentStatus = localStatus || order.status;
  const isCancelled = currentStatus === 'Cancelled' || order.status === 'Cancelled';
  const isDelivered = currentStatus === 'Delivered';
  const canCancel = !isDelivered && !isCancelled;
  const isOutForDelivery = currentStatus === 'Out for Delivery' || isDelivered;
  const isShipped = currentStatus === 'Shipped' || isOutForDelivery;

  const statusLabel = isCancelled
    ? 'Cancelled'
    : isDelivered
      ? 'Delivered'
      : isOutForDelivery
        ? 'Out for Delivery'
        : isShipped
          ? 'In Transit'
          : 'Order Confirmed';

  const courierPartner = order.courierPartner || 'Delhivery Express';
  const externalTrackingUrl =
    order.trackingUrl || `https://shiprocket.co/tracking/${order.trackingId}`;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh] my-auto border border-slate-200 animate-zoomIn">
        {/* Header */}
        <div
          className={`px-4 py-3.5 text-white flex items-center justify-between gap-3 ${
            isCancelled ? 'bg-red-800' : 'bg-slate-900'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 ${
                isCancelled
                  ? 'bg-red-700'
                  : isDelivered
                    ? 'bg-emerald-600'
                    : 'bg-slate-800 border border-slate-700'
              }`}
            >
              {isCancelled ? (
                <Ban className="w-4 h-4 text-white" />
              ) : isDelivered ? (
                <CheckCircle2 className="w-4 h-4 text-white" />
              ) : (
                <Truck className="w-4 h-4 text-white" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-white truncate">
                {isCancelled ? 'Order Cancelled' : 'Order Tracking'}
              </h3>
              <p className="text-[11px] text-slate-300 font-mono tabular-nums truncate mt-0.5">
                Order #{order.orderNumber} · {statusLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close tracking"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/60">
          {/* Status Summary Banner */}
          {isCancelled ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <Ban className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-red-900">Order Delivery Cancelled</h4>
                <p className="text-[11px] text-red-700 mt-0.5 leading-relaxed">
                  Shipment dispatch has been halted and this parcel will not be delivered.
                </p>
                {order.cancellationReason && (
                  <p className="mt-1.5 text-[11px] text-red-900 font-medium">
                    Reason: {order.cancellationReason}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-red-700">
                  {order.paymentMethod === 'COD'
                    ? 'Cash on Delivery · No amount charged.'
                    : 'Prepaid Order · Refund initiated to original payment method.'}
                </p>
              </div>
            </div>
          ) : isDelivered ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-emerald-950">Delivered Successfully</h4>
                <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                  Your package has been delivered to the shipping address.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 block">
                    {isOutForDelivery
                      ? 'Out for Delivery'
                      : isShipped
                        ? 'Parcel In Transit'
                        : 'Order Confirmed'}
                  </span>
                  <span className="text-[11px] text-slate-600 block truncate">
                    {isOutForDelivery
                      ? 'Package is out for delivery in your local area.'
                      : isShipped
                        ? `Dispatched via ${courierPartner}`
                        : 'Order confirmed and queued for dispatch'}
                  </span>
                </div>
              </div>
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(true)}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel Order</span>
                </button>
              )}
            </div>
          )}

          {/* AWB Tracking ID + Customer Delivery Details Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                  AWB Tracking ID
                </span>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="font-mono tabular-nums text-sm font-bold text-slate-900 break-all">
                    {order.trackingId || 'Pending Assignment'}
                  </span>
                  <span className="text-xs text-slate-500">· {courierPartner}</span>
                </div>
              </div>

              {order.trackingId && (
                <a
                  href={externalTrackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Track on Courier</span>
                </a>
              )}
            </div>

            {/* Customer Delivery Details directly below AWB Tracking ID */}
            <BazaarOrderDeliveryDetails order={order} userPhone={userPhone} />
          </div>

          {/* Delivery Schedule & Location Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="bg-white rounded-xl p-3 border border-slate-200">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Estimated Delivery</span>
              </div>
              <div className="text-xs font-bold text-slate-900 mt-1 tabular-nums">
                {isCancelled
                  ? 'Cancelled'
                  : isDelivered
                    ? 'Delivered'
                    : order.deliveryDate.replace('Expected Delivery: ', '')}
              </div>
            </div>

            <div className="bg-white rounded-xl p-3 border border-slate-200">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Delivery Window</span>
              </div>
              <div className="text-xs font-bold text-slate-900 mt-1 tabular-nums">
                {isCancelled ? 'Cancelled' : order.deliveryTimeSlot || '9:00 AM - 7:00 PM'}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-white rounded-xl p-3 border border-slate-200">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Current Location</span>
              </div>
              <div
                className="text-xs font-bold text-slate-900 mt-1 truncate"
                title={order.currentLocation}
              >
                {isCancelled
                  ? 'Transit Halted'
                  : isDelivered
                    ? 'Delivered'
                    : order.currentLocation ||
                      (isOutForDelivery
                        ? 'Local Delivery Hub'
                        : isShipped
                          ? 'In Transit'
                          : 'Fulfillment Center')}
              </div>
            </div>
          </div>

          {/* Journey Milestones */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Shipment Progress
              </h4>
              <span className="text-[11px] font-medium text-slate-500">{order.date}</span>
            </div>

            <div
              className={`relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 ${
                isCancelled ? 'before:bg-red-300' : 'before:bg-emerald-500'
              }`}
            >
              {isCancelled ? (
                <>
                  <div className="relative">
                    <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[10px] font-bold">
                      ✓
                    </div>
                    <div className="text-xs font-semibold text-slate-500 line-through">
                      Order Placed & Confirmed
                    </div>
                    <div className="text-[11px] text-slate-400">Placed on {order.date}</div>
                  </div>

                  <div className="relative">
                    <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center text-[10px]">
                      <Ban className="w-3 h-3" />
                    </div>
                    <div className="text-xs font-bold text-red-800">Dispatch Halted</div>
                    <div className="text-[11px] text-red-600">
                      Shipment cancelled prior to delivery.
                    </div>
                  </div>

                  <div className="relative">
                    <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-bold">
                      ✕
                    </div>
                    <div className="text-xs font-bold text-red-700">Order Cancelled</div>
                    <div className="text-[11px] text-slate-600">
                      {order.cancellationReason
                        ? `Reason: ${order.cancellationReason}`
                        : 'Cancelled by customer request.'}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Step 1: Confirmed */}
                  <div className="relative">
                    <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">
                      ✓
                    </div>
                    <div className="text-xs font-bold text-slate-900">Order Placed & Confirmed</div>
                    <div className="text-[11px] text-slate-500">
                      Order verified and prepared for dispatch · {order.date}
                    </div>
                  </div>

                  {/* Step 2: Shipped */}
                  <div className="relative">
                    <div
                      className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        isShipped ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isShipped ? '✓' : '2'}
                    </div>
                    <div className="text-xs font-bold text-slate-900">Shipped & In Transit</div>
                    <div className="text-[11px] text-slate-500">
                      {isShipped
                        ? `Dispatched via ${courierPartner}.`
                        : `Scheduled for dispatch via ${courierPartner}.`}
                    </div>
                  </div>

                  {/* Step 3: Out for Delivery */}
                  <div className="relative">
                    <div
                      className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        isOutForDelivery
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isOutForDelivery ? '✓' : '3'}
                    </div>
                    <div className="text-xs font-bold text-slate-900">Out for Delivery</div>
                    <div className="text-[11px] text-slate-500">
                      {isOutForDelivery
                        ? 'Your package is out for delivery in your local area.'
                        : 'Will move to local delivery once it reaches your destination hub.'}
                    </div>
                  </div>

                  {/* Step 4: Delivered */}
                  <div className="relative">
                    <div
                      className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        isDelivered ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isDelivered ? '✓' : '4'}
                    </div>
                    <div
                      className={`text-xs font-bold ${
                        isDelivered ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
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

          {/* Delivery Instructions */}
          <BazaarDeliveryNotesCard
            orderId={order.id}
            initialNotes={order.deliveryNotes || ''}
            isDelivered={isDelivered}
            isCancelled={isCancelled}
            courierPartner={courierPartner}
            onSaveNotes={(orderId, notes) => {
              if (onUpdateOrderNotes) {
                onUpdateOrderNotes(orderId, notes);
              }
            }}
          />

          {/* Ordered Item Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 text-xs">
            <div className="flex items-center gap-3">
              <img
                src={order.product.image}
                alt={order.product.title}
                onError={(e) =>
                  handleImageFallback(
                    e,
                    order.product.category,
                    order.product.title,
                    order.product.subcategory
                  )
                }
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <h5 className="font-bold text-slate-900 truncate">{order.product.title}</h5>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  Size: <strong className="text-slate-800">{order.selectedSize}</strong> · Qty:{' '}
                  <strong className="text-slate-800">{order.quantity}</strong> · Total:{' '}
                  <strong className="text-slate-900">
                    {formatPrice(order.totalPrice, selectedCurrency)}
                  </strong>{' '}
                  ({order.paymentMethod})
                </p>
              </div>
            </div>
          </div>

          {/* Customer Care Link */}
          {onOpenCustomerCare && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  onOpenCustomerCare(order);
                  onClose();
                }}
                className="text-xs font-semibold text-slate-700 hover:text-slate-900 hover:underline cursor-pointer"
              >
                Need help with this shipment? Contact Customer Care
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsInvoiceOpen(true)}
              className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Official GST Tax Invoice"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              <span>Tax Invoice</span>
            </button>

            {canCancel && (
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(true)}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Cancel Order</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>

      {/* Tax Invoice Modal */}
      <BazaarInvoiceModal
        isOpen={isInvoiceOpen}
        order={order}
        selectedCurrency={selectedCurrency}
        onClose={() => setIsInvoiceOpen(false)}
      />

      {/* Cancel Order Modal with Phone OTP */}
      <BazaarCancelOrderModal
        isOpen={isCancelModalOpen}
        order={order}
        userPhone={userPhone}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirmCancel={(orderId, reason) => {
          setLocalStatus('Cancelled');
          if (onCancelOrder) {
            onCancelOrder(orderId, reason);
          } else if (onUpdateOrderStatus) {
            onUpdateOrderStatus(orderId, 'Cancelled');
          }
          setIsCancelModalOpen(false);
        }}
      />
    </div>
  );
};
