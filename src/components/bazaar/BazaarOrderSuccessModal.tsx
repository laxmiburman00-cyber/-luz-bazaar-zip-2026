import React from 'react';
import { 
  CheckCircle2, 
  Truck, 
  MapPin, 
  Clock, 
  ArrowRight, 
  ShieldCheck, 
  CreditCard,
  Banknote,
  Building2,
  Smartphone
} from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';
import { SupportedCurrency, formatPrice } from '../../utils/currency';

interface BazaarOrderSuccessModalProps {
  isOpen: boolean;
  order: OrderItem | null;
  selectedCurrency?: SupportedCurrency;
  onClose: () => void;
  onTrackOrder: (order: OrderItem) => void;
  onContinueShopping: () => void;
}

export const BazaarOrderSuccessModal: React.FC<BazaarOrderSuccessModalProps> = ({
  isOpen,
  order,
  selectedCurrency = 'INR',
  onClose,
  onTrackOrder,
  onContinueShopping
}) => {
  if (!isOpen || !order) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4 animate-fadeIn">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Card Content */}
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden z-10 p-5 sm:p-6 text-center animate-zoomIn space-y-4">
        
        {/* Animated Celebration Icon */}
        <div className="relative inline-flex items-center justify-center my-2">
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center animate-pulse">
            <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>
          </div>
          <span className="absolute -top-1 -right-1 text-2xl animate-bounce">🎉</span>
          <span className="absolute -bottom-1 -left-1 text-2xl animate-bounce delay-100">✨</span>
        </div>

        {/* Title & Order ID */}
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Order Placed Successfully!
          </h2>
          <p className="text-xs text-emerald-700 font-bold mt-0.5">
            Your order has been placed and confirmed.
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-mono font-bold text-slate-800">
            <span>Order ID:</span>
            <strong className="text-pink-700">{order.orderNumber}</strong>
          </div>
        </div>

        {/* Order Details Card */}
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3.5 text-left space-y-3 text-xs">
          {/* Product Info */}
          <div className="flex items-center gap-3">
            <img 
              src={order.product.image} 
              alt={order.product.title} 
              className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-slate-900 line-clamp-1">
                {order.product.title}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Size: <strong className="text-slate-800">{order.selectedSize}</strong> • Qty: <strong className="text-slate-800">{order.quantity}</strong>
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="font-extrabold text-slate-900">
                  {formatPrice(order.totalPrice, selectedCurrency)}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded bg-white border border-slate-200 text-slate-700">
                  {order.paymentMethod === 'COD' && <Banknote className="w-3 h-3 text-emerald-600" />}
                  {order.paymentMethod === 'Debit Card' && <CreditCard className="w-3 h-3 text-indigo-600" />}
                  {order.paymentMethod === 'Credit Card' && <CreditCard className="w-3 h-3 text-purple-600" />}
                  {order.paymentMethod === 'Net Banking' && <Building2 className="w-3 h-3 text-blue-600" />}
                  {order.paymentMethod === 'UPI' && <Smartphone className="w-3 h-3 text-amber-600" />}
                  <span>{order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Delivery Date & Time Window */}
          <div className="border-t border-slate-200 pt-2.5 space-y-1">
            <div className="flex items-center gap-2 text-emerald-800 font-extrabold">
              <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{order.deliveryDate}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 text-[11px] pl-6">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Delivery Time: <strong>{order.deliveryTimeSlot || '2:00 PM - 5:00 PM'}</strong></span>
            </div>
          </div>

          {/* Customer Address Preview */}
          {order.deliveryAddress && (
            <div className="border-t border-slate-200 pt-2 flex items-start gap-2 text-[11px] text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-pink-600 shrink-0 mt-0.5" />
              <span className="line-clamp-2">
                <strong>{order.customerName || 'Customer'}:</strong> {order.deliveryAddress}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          {/* Track Order Button */}
          <button
            type="button"
            onClick={() => {
              onTrackOrder(order);
              onClose();
            }}
            className="w-full py-3 bg-pink-700 hover:bg-pink-800 active:scale-98 text-white font-extrabold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            <span>Track Order</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Continue Shopping Button */}
          <button
            type="button"
            onClick={() => {
              onContinueShopping();
              onClose();
            }}
            className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>7 Days Easy Return & 100% Buyer Protection</span>
        </div>

      </div>
    </div>
  );
};
