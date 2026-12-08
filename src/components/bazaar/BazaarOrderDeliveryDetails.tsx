import React from 'react';
import { User, MapPin, Phone } from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';

interface BazaarOrderDeliveryDetailsProps {
  order: OrderItem;
  userPhone?: string;
  compact?: boolean;
}

const PLACEHOLDER_PHONES = new Set(['9876543210', '+919876543210', '0000000000']);

export function resolveOrderDeliveryDetails(order: OrderItem, fallbackPhone?: string) {
  const rawName = (order.customerName || '').trim();
  const customerName = rawName && rawName.toLowerCase() !== 'user' ? rawName : rawName || 'Not provided';

  const sanitizePhone = (val?: string): string => {
    if (!val) return '';
    const trimmed = val.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 8) return '';
    if (PLACEHOLDER_PHONES.has(digits) || PLACEHOLDER_PHONES.has(digits.slice(-10))) return '';
    if (trimmed.startsWith('+')) return trimmed;
    if (digits.length === 10) return `+91 ${digits}`;
    return `+${digits}`;
  };

  const phoneNumber =
    sanitizePhone(order.customerPhone) ||
    sanitizePhone(fallbackPhone) ||
    'Not provided';

  const rawAddress = (order.deliveryAddress || '').trim();
  const explicitPincode = (order.pincode || '').trim();
  const extractedPinMatch =
    rawAddress.match(/(?:pin(?:code)?[:\s-]*|-\s*|,\s*|\s)(\d{5,6})(?:\s*\([^)]*\))?$/i) ||
    rawAddress.match(/\b(\d{6})\b/);
  const pincode = explicitPincode || (extractedPinMatch ? extractedPinMatch[1] : '');

  let fullAddress = rawAddress;
  if (fullAddress && pincode && !fullAddress.includes(pincode)) {
    fullAddress = `${fullAddress}, ${pincode}`;
  } else if (!fullAddress && pincode) {
    fullAddress = `Pincode ${pincode}`;
  }

  return {
    customerName,
    fullAddress: fullAddress || 'Not provided',
    pincode,
    phoneNumber,
  };
}

export const BazaarOrderDeliveryDetails: React.FC<BazaarOrderDeliveryDetailsProps> = ({
  order,
  userPhone,
  compact = false,
}) => {
  const { customerName, fullAddress, pincode, phoneNumber } = resolveOrderDeliveryDetails(
    order,
    userPhone
  );

  return (
    <div className={compact ? 'pt-3 border-t border-slate-200' : 'pt-3.5 border-t border-slate-200'}>
      <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
        Delivery Details
      </h5>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
        <div className="flex items-start gap-2 min-w-0">
          <User className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Customer Name</span>
            <span className="font-semibold text-slate-900 break-words">{customerName}</span>
          </div>
        </div>

        <div className="flex items-start gap-2 min-w-0">
          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Phone Number</span>
            <span className="font-semibold text-slate-900 font-mono tabular-nums break-all">
              {phoneNumber}
            </span>
          </div>
        </div>

        <div className="sm:col-span-2 flex items-start gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] text-slate-500">Full Delivery Address</span>
              {pincode && (
                <span className="text-[11px] text-slate-600 font-medium tabular-nums">
                  Pincode: <strong className="font-mono text-slate-900">{pincode}</strong>
                </span>
              )}
            </div>
            <p className="font-medium text-slate-900 leading-relaxed break-words mt-0.5">
              {fullAddress}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
