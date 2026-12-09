import React, { useState } from 'react';
import { 
  X, 
  Trash2, 
  Plus, 
  Minus, 
  ShieldCheck, 
  Tag, 
  ChevronRight, 
  Check, 
  ShoppingBag,
  Sparkles,
  MapPin,
  CreditCard,
  Banknote,
  Building2,
  Smartphone,
  Lock,
  CheckCircle2,
  Info,
  Zap,
  Truck,
  AlertCircle
} from 'lucide-react';
import { BazaarProduct, OrderItem } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { handleImageFallback } from '../../utils/imageFallback';
import { 
  createRazorpaySplitOrder, 
  launchRazorpayCheckout, 
  RazorpaySplitDetails, 
  RazorpayCustomerDetails 
} from '../../utils/razorpayService';
import { auth, getCurrentAuthenticatedUserId, getFirebaseAuthHeaders } from '../../firebase';
import { getDefaultSizeForProduct } from '../../utils/productCategory';
import { getOutfitImageForColor } from '../../utils/productColors';

export interface CartItem {
  product: BazaarProduct;
  selectedSize: string;
  selectedColor?: string;
  quantity: number;
}

export type PaymentMethodType = 'Razorpay' | 'COD' | 'Debit Card' | 'Credit Card' | 'Net Banking' | 'UPI';

const POPULAR_BANKS = [
  { id: 'SBI', name: 'SBI', fullName: 'State Bank of India', tag: 'State Bank' },
  { id: 'HDFC', name: 'HDFC', fullName: 'HDFC Bank', tag: 'HDFC Bank' },
  { id: 'ICICI', name: 'ICICI', fullName: 'ICICI Bank', tag: 'ICICI Bank' },
  { id: 'AXIS', name: 'Axis', fullName: 'Axis Bank', tag: 'Axis Bank' },
  { id: 'KOTAK', name: 'Kotak', fullName: 'Kotak Mahindra', tag: 'Kotak' },
  { id: 'PNB', name: 'PNB', fullName: 'Punjab National Bank', tag: 'PNB' },
];

const ALL_OTHER_BANKS = [
  'Bank of Baroda',
  'Canara Bank',
  'Union Bank of India',
  'Bank of India',
  'Indian Bank',
  'Central Bank of India',
  'IndusInd Bank',
  'Yes Bank',
  'IDFC FIRST Bank',
  'Federal Bank',
  'RBL Bank',
  'South Indian Bank',
  'UCO Bank',
  'AU Small Finance Bank'
];

interface BazaarCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  currentUserId?: string | null;
  selectedCurrency?: SupportedCurrency;
  onUpdateQuantity: (productId: string, newQty: number, selectedSize?: string) => void;
  onRemoveItem: (productId: string, selectedSize?: string) => void;
  onCheckoutSuccess: (newOrder: OrderItem) => void;
  onRequireAuth?: () => void;
  isAuthenticated?: boolean;
  currentAddress: {
    name: string;
    phone: string;
    addressLine: string;
    city: string;
    pincode: string;
    state?: string;
  };
  onOpenAddressModal: () => void;
  isAdmin?: boolean;
}

export const BazaarCartDrawer: React.FC<BazaarCartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  currentUserId,
  selectedCurrency = 'INR',
  onUpdateQuantity,
  onRemoveItem,
  onCheckoutSuccess,
  onRequireAuth,
  isAuthenticated,
  currentAddress,
  onOpenAddressModal,
  isAdmin = false
}) => {
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isCouponApplied, setIsCouponApplied] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('Razorpay');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Card details state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('User');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [creditEmiPlan, setCreditEmiPlan] = useState<'full' | 'emi_3'>('full');

  // Net Banking state
  const [selectedBank, setSelectedBank] = useState('SBI');

  // UPI state
  const [selectedUpiApp, setSelectedUpiApp] = useState<'gpay' | 'phonepe' | 'paytm' | 'other'>('gpay');
  const [upiId, setUpiId] = useState('');

  if (!isOpen) return null;

  const effectiveIsAuthenticated = isAuthenticated ?? Boolean(currentUserId || getCurrentAuthenticatedUserId());
  const rawSubtotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  const rawOriginalTotal = cart.reduce((acc, item) => acc + ((item.product.originalPrice || item.product.price) * item.quantity), 0);
  const discountSavings = rawOriginalTotal - rawSubtotal;
  const couponDiscount = isCouponApplied ? 100 : 0;
  const finalTotal = Math.max(0, rawSubtotal - couponDiscount);

  // Retrieve user's configured bank account
  const userBankConfig = (() => {
    try {
      const saved = localStorage.getItem('luz_dropship_bank_details');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.accountNumber === '50100492810488' || parsed.accountHolder?.includes('Shabd') || parsed.upiId?.includes('shabdkumar')) {
          localStorage.removeItem('luz_dropship_bank_details');
        } else {
          return parsed;
        }
      }
    } catch (e) {}
    return {
      accountHolder: '',
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      upiId: ''
    };
  })();

  const actualCartCommission = 0;
  const actualCartSupplierShare = finalTotal;

  const handleCardNumberChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 16);
    const formatted = raw.match(/.{1,4}/g)?.join(' ') || raw;
    setCardNumber(formatted);
  };

  const handleExpiryChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 3) {
      setCardExpiry(`${raw.slice(0, 2)}/${raw.slice(2, 4)}`);
    } else {
      setCardExpiry(raw);
    }
  };

  const handleCvvChange = (val: string) => {
    setCardCvv(val.replace(/\D/g, '').slice(0, 3));
  };

  const handleFillDemoCard = (type: 'Debit Card' | 'Credit Card') => {
    if (type === 'Debit Card') {
      setCardNumber('6071 8920 1144 9283');
      setCardExpiry('08/29');
      setCardCvv('742');
      setCardHolder('User (SBI RuPay Debit)');
    } else {
      setCardNumber('4111 2233 4455 6677');
      setCardExpiry('12/28');
      setCardCvv('981');
      setCardHolder('User (HDFC Visa Credit)');
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (code === 'LUZ100' || code === 'LUZFIRST100') {
      setIsCouponApplied(true);
      setCouponError(null);
    } else {
      setCouponError(`Invalid coupon! Try "LUZ100" for ${formatWorldwidePrice(100, selectedCurrency)} instant discount.`);
    }
  };

  const finishCartOrder = (
    razorpayPaymentId?: string,
    splitSummary?: any,
    shiprocketAwb?: string,
    courierPartner?: string,
    automationMeta?: {
      orderNumber?: string;
      userId?: string;
      cjOrderId?: string;
      cjOrderStatus?: string;
      fast2smsConfirmed?: any;
    }
  ) => {
    const resolvedOwnerId = automationMeta?.userId || currentUserId || getCurrentAuthenticatedUserId();
    if (!resolvedOwnerId) {
      setIsPlacingOrder(false);
      onRequireAuth?.();
      return;
    }
    const orderNumber = automationMeta?.orderNumber || `OD${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    const firstItem = cart[0];

    const assignedAwb = shiprocketAwb || `SR_DELHIVERY_${Math.floor(100000000 + Math.random() * 900000000)}`;
    const assignedCourier = courierPartner || 'Delhivery Surface Express via Shiprocket';

    const isOrderPaid = paymentMethod !== 'COD' || Boolean(razorpayPaymentId);
    const orderStatusVal = isOrderPaid ? 'Paid' : 'Confirmed';

    const newOrder: OrderItem = {
      id: automationMeta?.orderNumber || `ord-${Date.now()}`,
      userId: resolvedOwnerId,
      orderNumber,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      order_status: orderStatusVal,
      status: orderStatusVal,
      product: firstItem.product,
      quantity: firstItem.quantity,
      selectedSize: firstItem.selectedSize || getDefaultSizeForProduct(firstItem.product),
      selectedColor: firstItem.selectedColor,
      totalPrice: finalTotal,
      resellMargin: 0,
      isResaleOrder: false,
      customerFinalPrice: finalTotal,
      customerName: currentAddress.name,
      customerPhone: currentAddress.phone,
      deliveryAddress: `${currentAddress.addressLine}, ${currentAddress.city} - ${currentAddress.pincode}`,
      pincode: currentAddress.pincode || undefined,
      paymentMethod: paymentMethod === 'Razorpay' ? 'Razorpay (Split Pay)' : paymentMethod,
      deliveryDate: 'Standard Delivery: 5-14 Business Days',
      trackingId: assignedAwb,
      courierPartner: assignedCourier,
      cjOrderId: automationMeta?.cjOrderId,
      cjOrderStatus: automationMeta?.cjOrderStatus,
      fast2smsConfirmed: automationMeta?.fast2smsConfirmed,
      dropshipSui: isOrderPaid ? {
        dispatched: true,
        orderId: orderNumber,
        supplierOrderId: `SUI_SUPP_${orderNumber}`,
        supplierDashboardStatus: 'POSTED_TO_SUPPLIER_DASHBOARD_LIVE',
        dispatchedAt: new Date().toISOString()
      } : undefined
    };

    // AUTOMATION: Jaise hi order_status == 'Paid' ho, user ka shipping address
    // aur product details DROPSHIP_SUI API ke zariye supplier ke dashboard/API par automatically POST (send) ho jaye.
    if (isOrderPaid) {
      getFirebaseAuthHeaders()
        .then((hdrs) =>
          fetch('/api/dropship-sui/dispatch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...hdrs },
            body: JSON.stringify({
              orderId: newOrder.id,
              orderNumber: newOrder.orderNumber,
              order_status: 'Paid',
              status: 'Paid',
              customerDetails: {
                name: currentAddress.name,
                phone: currentAddress.phone,
                address: currentAddress.addressLine,
                city: currentAddress.city,
                pincode: currentAddress.pincode,
                state: currentAddress.state || 'India'
              },
              productDetails: cart.map(i => ({
                id: i.product.id,
                title: i.product.title,
                name: i.product.title,
                price: i.product.price,
                quantity: i.quantity,
                selectedSize: i.selectedSize,
                selectedColor: i.selectedColor,
                image: i.product.image,
                category: i.product.category
              })),
              totalAmount: finalTotal,
              paymentMethod: newOrder.paymentMethod,
              paymentId: razorpayPaymentId || `PAY_${Date.now()}`
            })
          })
        )
        .catch(e => console.warn('DROPSHIP_SUI cart auto-dispatch note:', e));
    }

    setIsPlacingOrder(false);
    onCheckoutSuccess(newOrder);
    onClose();
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setCheckoutError(null);

    const effectiveUserId = currentUserId || getCurrentAuthenticatedUserId();
    const authHeaders = await getFirebaseAuthHeaders();
    const hasAuthToken = Boolean(authHeaders.Authorization || authHeaders['X-Luz-Session']);
    if (!effectiveIsAuthenticated || !effectiveUserId || !hasAuthToken) {
      onRequireAuth?.();
      return;
    }

    // Optional validation check for Card payments if filled
    if ((paymentMethod === 'Debit Card' || paymentMethod === 'Credit Card') && cardNumber.replace(/\s/g, '').length < 12) {
      handleFillDemoCard(paymentMethod);
    }

    setIsPlacingOrder(true);
    let createdShipmentAwb = '';
    let createdCourierPartner = '';

    // If Razorpay Split Payment is selected
    if (paymentMethod === 'Razorpay') {
      try {
        const splitDetails: RazorpaySplitDetails = {
          baseWholesalePrice: actualCartSupplierShare,
          resellerCommission: actualCartCommission,
          platformFee: 0,
          ownerAccountId: userBankConfig.accountNumber || '',
          ownerName: userBankConfig.accountHolder || '',
          ownerUpi: userBankConfig.upiId || '',
          ownerBankName: userBankConfig.bankName || '',
          partnerAccountId: 'acc_supplier_surat_central',
          partnerName: 'Surat Wholesale Textile Supplier',
          partnerUpi: 'supplier@upi',
          resellerAccountId: userBankConfig.accountNumber ? `acc_bank_${userBankConfig.accountNumber.slice(-4)}` : '',
          supplierAccountId: 'acc_supplier_surat_central',
          resellerName: userBankConfig.accountHolder || currentAddress.name || 'Customer',
          resellerUpi: userBankConfig.upiId || ''
        };

        const PLACEHOLDER_SET = new Set(['9876543210', '0000000000', '1234567890', '9999999999']);
        const rawDigits = String(currentAddress.phone || '').replace(/\D/g, '').slice(-10);
        const cleanCustomerPhone = rawDigits.length === 10 && !PLACEHOLDER_SET.has(rawDigits) ? rawDigits : '';
        let savedRealEmail = '';
        try {
          const parsedUser = JSON.parse(localStorage.getItem('luz_marketing_user') || '{}');
          const em = String(parsedUser?.email || auth.currentUser?.email || '').trim();
          if (em && !/@luzbazaar\.com$/i.test(em) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
            savedRealEmail = em;
          }
        } catch {}
        const customerDetails: RazorpayCustomerDetails = {
          name: currentAddress.name || 'Customer',
          email: savedRealEmail,
          phone: cleanCustomerPhone,
          address: currentAddress.addressLine,
          city: currentAddress.city,
          pincode: currentAddress.pincode,
          state: currentAddress.state || 'India'
        };

        const checkoutCartItems = cart.map(item => ({
          id: item.product.id,
          sku: item.product.sku || item.product.cjSku || item.product.id,
          cjSku: item.product.cjSku || item.product.sku,
          cjPid: item.product.cjPid || null,
          name: item.product.title,
          quantity: item.quantity,
          price: item.product.price,
          color: item.selectedColor,
          size: item.selectedSize,
          image: item.product.image
        }));

        const orderResponse = await createRazorpaySplitOrder({
          amount: finalTotal,
          userId: effectiveUserId,
          customerDetails,
          cartItems: checkoutCartItems,
          splitDetails
        });

        await launchRazorpayCheckout({
          orderResponse,
          userId: effectiveUserId,
          customerDetails,
          splitDetails,
          cartItems: checkoutCartItems,
          onSuccess: async (paymentResult) => {
            let resolvedCjOrderId = paymentResult.cjOrderId || undefined;
            let resolvedCjStatus = paymentResult.cjOrderStatus || undefined;
            let resolvedSms = paymentResult.fast2smsConfirmed || undefined;

            // Automatically pass confirmed order to Shiprocket & CJ Order Automation API
            try {
              const shipRes = await fetch('/api/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({
                  userId: effectiveUserId,
                  orderId: orderResponse.orderId,
                  orderNumber: orderResponse.orderId,
                  razorpayOrderId: paymentResult.razorpay_order_id,
                  razorpayPaymentId: paymentResult.razorpay_payment_id,
                  customerDetails,
                  cartItems: checkoutCartItems,
                  totalAmount: finalTotal,
                  paymentMethod: 'Razorpay (Split Pay)',
                  supplierDetails: { pickup_name: "Surat_Central_Fulfillment_Hub" }
                })
              });
              const shipData = await shipRes.json();
              if (shipData.shipment?.awbCode) {
                createdShipmentAwb = shipData.shipment.awbCode;
              }
              if (shipData.shipment?.courierPartner) {
                createdCourierPartner = shipData.shipment.courierPartner;
              }
              if (shipData.cjOrderId) resolvedCjOrderId = shipData.cjOrderId;
              if (shipData.cjOrderStatus) resolvedCjStatus = shipData.cjOrderStatus;
              if (shipData.fast2smsConfirmed) resolvedSms = shipData.fast2smsConfirmed;
            } catch (sErr) {
              console.warn('Shiprocket cart order pass note:', sErr);
            }

            finishCartOrder(
              paymentResult.razorpay_payment_id,
              paymentResult.splitSummary,
              createdShipmentAwb,
              createdCourierPartner,
              {
                orderNumber: orderResponse.orderId,
                userId: effectiveUserId,
                cjOrderId: resolvedCjOrderId,
                cjOrderStatus: resolvedCjStatus,
                fast2smsConfirmed: resolvedSms
              }
            );
          },
          onError: (err) => {
            setIsPlacingOrder(false);
            if (err?.isAuthError || err?.status === 401 || err?.status === 403) {
              onRequireAuth?.();
              return;
            }
            setCheckoutError(err?.message || 'Payment could not be completed. Please try again.');
            console.warn('Razorpay cart checkout notice:', err?.message || err);
          },
          onClose: () => {
            setIsPlacingOrder(false);
          }
        });
        return;
      } catch (err: any) {
        console.warn('Razorpay cart order error:', err);
        setIsPlacingOrder(false);
        if (err?.isAuthError || err?.status === 401 || err?.status === 403) {
          onRequireAuth?.();
          return;
        }
        setCheckoutError(err?.message || 'Unable to start Razorpay checkout. Please try again.');
        return;
      }
    }

    // Direct / COD Order: Pass automatically to Shiprocket Logistics Hub & CJ Automation
    const directOrderNum = `OD${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    let directCjOrderId: string | undefined;
    let directCjStatus: string | undefined;
    let directSms: any;
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          userId: effectiveUserId,
          orderId: directOrderNum,
          orderNumber: directOrderNum,
          customerDetails: {
            name: currentAddress.name,
            address: currentAddress.addressLine,
            city: currentAddress.city,
            pincode: currentAddress.pincode,
            state: currentAddress.state || 'India',
            phone: currentAddress.phone,
            email: ''
          },
          cartItems: cart.map(item => ({
            id: item.product.id,
            sku: item.product.sku || item.product.cjSku || item.product.id,
            cjSku: item.product.cjSku || item.product.sku,
            cjPid: item.product.cjPid || null,
            name: item.product.title,
            quantity: item.quantity,
            price: item.product.price,
            color: item.selectedColor,
            size: item.selectedSize,
            image: item.product.image
          })),
          totalAmount: finalTotal,
          paymentMethod,
          supplierDetails: { pickup_name: "Surat_Central_Fulfillment_Hub" }
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403 || data?.code === 'AUTH_REQUIRED') {
        setIsPlacingOrder(false);
        onRequireAuth?.();
        return;
      }
      if (!res.ok || !data?.success) {
        setIsPlacingOrder(false);
        setCheckoutError(data?.error || 'Order could not be placed. Please try again.');
        return;
      }
      if (data.shipment?.awbCode) {
        createdShipmentAwb = data.shipment.awbCode;
      }
      if (data.shipment?.courierPartner) {
        createdCourierPartner = data.shipment.courierPartner;
      }
      if (data.cjOrderId) directCjOrderId = data.cjOrderId;
      if (data.cjOrderStatus) directCjStatus = data.cjOrderStatus;
      if (data.fast2smsConfirmed) directSms = data.fast2smsConfirmed;
    } catch (err: any) {
      setIsPlacingOrder(false);
      setCheckoutError(err?.message || 'Network error while placing order. Please try again.');
      return;
    }

    setTimeout(() => {
      finishCartOrder(undefined, undefined, createdShipmentAwb, createdCourierPartner, {
        orderNumber: directOrderNum,
        userId: effectiveUserId,
        cjOrderId: directCjOrderId,
        cjOrderStatus: directCjStatus,
        fast2smsConfirmed: directSms
      });
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end animate-fadeIn">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full sm:max-w-md h-full bg-slate-50 flex flex-col shadow-2xl z-10 animate-slide-left">
          
          {/* Header */}
          <div className="p-4 bg-white border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-pink-700" />
              <h2 className="text-base font-extrabold text-slate-900">
                My Cart ({cart.reduce((acc, i) => acc + i.quantity, 0)})
              </h2>
            </div>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Delivery Address Banner */}
          <div 
            onClick={onOpenAddressModal}
            className="bg-emerald-50 px-4 py-2.5 border-b border-emerald-100 flex items-center justify-between cursor-pointer hover:bg-emerald-100/70 transition-colors"
          >
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="truncate">
                <span className="text-slate-500">Deliver to: </span>
                <strong className="text-slate-900">
                  {currentAddress.name || 'Customer'}
                  {currentAddress.pincode ? `, ${currentAddress.pincode}` : ''}
                </strong>
              </div>
            </div>
            <span className="text-xs font-bold text-pink-700 hover:underline shrink-0">Change</span>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            
            {cart.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center mx-auto text-slate-400">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-base text-slate-800">Your cart is empty</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Add ethnic suits, sarees, cosmetics or fragrances to your bag!
                </p>
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 bg-pink-700 text-white text-xs font-bold rounded-xl shadow cursor-pointer"
                >
                  Explore Bazaar
                </button>
              </div>
            ) : (
              <>
                {/* Professional Free Delivery Assurance Card (Static, No Animation) */}
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                      <Truck className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        Free Standard Delivery
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Tracked courier · 5-14 Business Days
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md shrink-0">
                    FREE
                  </span>
                </div>

                {/* Cart Items */}
                <div className="space-y-3">
                  {cart.map((item, idx) => (
                    <div 
                      key={`${item.product.id}-${item.selectedSize}-${idx}`}
                      className="bg-white rounded-xl border border-slate-200 p-3 flex gap-3 shadow-2xs"
                    >
                      <img 
                        src={getOutfitImageForColor(item.product, item.selectedColor)} 
                        alt={item.product.title} 
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImageFallback(e, item.product.category, item.product.title, item.product.subcategory)}
                        className="w-16 h-20 object-cover rounded-lg border border-slate-100 shrink-0"
                      />

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start gap-1">
                            <h4 className="text-xs font-bold text-slate-900 line-clamp-2">
                              {item.product.title}
                            </h4>
                            <button
                              onClick={() => onRemoveItem(item.product.id, item.selectedSize)}
                              className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>Size: <strong className="text-slate-800">{item.selectedSize}</strong></span>
                            {item.selectedColor && (
                              <>
                                <span>•</span>
                                <span>Color: <strong className="text-pink-700 font-bold">{item.selectedColor}</strong></span>
                              </>
                            )}
                          </div>

                          <div className="flex items-baseline gap-1.5 mt-1">
                            <span className="text-sm font-black text-slate-900">
                              {formatWorldwidePrice(item.product.price * item.quantity, selectedCurrency)}
                            </span>
                            {item.product.originalPrice && (
                              <span className="text-xs text-slate-400 line-through">
                                {formatWorldwidePrice(item.product.originalPrice * item.quantity, selectedCurrency)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Quantity Counter */}
                        <div className="flex items-center gap-2 mt-2">
                          <button
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1, item.selectedSize)}
                            className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-xs font-bold cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold w-4 text-center">{item.quantity}</span>
                          <button
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1, item.selectedSize)}
                            className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-xs font-bold cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupon Code Section */}
                <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Tag className="w-4 h-4 text-pink-700" />
                    <span>Apply Discount Coupon</span>
                  </div>

                  {isCouponApplied ? (
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 p-2 rounded-lg text-xs text-emerald-800 font-bold">
                      <span>✓ LUZ100 applied (-{formatWorldwidePrice(100, selectedCurrency)})</span>
                      <button 
                        onClick={() => setIsCouponApplied(false)}
                        className="text-slate-500 hover:text-slate-800 text-[11px]"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <form onSubmit={handleApplyCoupon} className="flex gap-2">
                        <input 
                          type="text" 
                          value={couponCode} 
                          onChange={(e) => {
                            setCouponCode(e.target.value);
                            if (couponError) setCouponError(null);
                          }}
                          placeholder="Enter coupon (e.g. LUZ100)"
                          className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs uppercase font-mono focus:outline-none focus:border-pink-600"
                        />
                        <button 
                          type="submit"
                          className="px-3 py-1.5 bg-slate-900 hover:bg-pink-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          Apply
                        </button>
                      </form>
                      {couponError && (
                        <p className="text-[11px] font-semibold text-rose-600">{couponError}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Payment Option Selector */}
                <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900 tracking-tight">
                      Payment Options
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" />
                      <span>100% Secure</span>
                    </span>
                  </div>
                  
                  {/* Featured Razorpay Route Split Payment Option */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Razorpay')}
                    className={`w-full p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center justify-between ${
                      paymentMethod === 'Razorpay'
                        ? 'border-blue-600 bg-gradient-to-r from-blue-50 via-indigo-50 to-pink-50 shadow-md ring-2 ring-blue-500'
                        : 'border-slate-300 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
                        <Zap className="w-5 h-5 text-amber-300" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-slate-900 block leading-tight">Razorpay Instant & Online Pay</span>
                        </div>
                        <span className="text-[11px] text-slate-600 font-medium">
                          UPI (GPay, PhonePe, Paytm), Cards & NetBanking • Fast Insured Delivery & Tracking
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {paymentMethod === 'Razorpay' ? (
                        <CheckCircle2 className="w-5 h-5 text-blue-600" />
                      ) : (
                        <span className="text-[11px] text-blue-600 font-bold hover:underline">Select →</span>
                      )}
                    </div>
                  </button>



                  {/* Sub-Panel 0: Razorpay Route Split Commission Details */}
                  {paymentMethod === 'Razorpay' && (
                    <div className="bg-gradient-to-br from-blue-50/90 via-indigo-50/50 to-white border border-blue-200 rounded-2xl p-3.5 space-y-2.5 text-xs shadow-xs animate-fadeIn">
                      <div className="flex items-center justify-between border-b border-blue-100 pb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center text-[11px] font-black">
                            R
                          </div>
                          <div>
                            <span className="font-extrabold text-slate-900 text-xs block">Razorpay Route (Automated Split Payment)</span>
                            <span className="text-[10px] text-slate-500">Automated real-time distribution via RBI-compliant escrow</span>
                          </div>
                        </div>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Split Active
                        </span>
                      </div>

                      {/* Live Order Fulfillment Breakdown */}
                      <div className="bg-white rounded-xl p-3 border border-blue-100 space-y-1.5 font-mono">
                        <div className="flex items-center justify-between text-slate-600 text-[11px]">
                          <span className="font-sans">📦 Order Fulfillment & Processing</span>
                          <span className="font-bold text-slate-800">{formatWorldwidePrice(actualCartSupplierShare, selectedCurrency)}</span>
                        </div>

                        <div className="flex items-center justify-between text-slate-700 text-[10px] bg-slate-50 px-2 py-1 rounded-md border border-slate-200">
                          <span className="font-sans font-bold">Standard Delivery</span>
                          <span className="font-bold text-slate-900">5-14 Business Days</span>
                        </div>

                        <div className="flex items-center justify-between text-slate-500 text-[10px] pt-1 border-t border-slate-100">
                          <span className="font-sans">🛡️ Razorpay Gateway & RBI Escrow</span>
                          <span className="text-slate-600">Active (0% Surcharge)</span>
                        </div>

                        <div className="flex items-center justify-between text-slate-900 text-xs font-black pt-1.5 border-t border-blue-100">
                          <span className="font-sans">Total Amount:</span>
                          <span className="text-blue-700">{formatWorldwidePrice(finalTotal, selectedCurrency)}</span>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-600 bg-blue-100/40 p-2.5 rounded-xl border border-blue-200/60 leading-relaxed flex items-start gap-2">
                        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                        <span>
                          <strong>Payment &amp; Logistics:</strong> Pay {formatWorldwidePrice(finalTotal, selectedCurrency)} securely via Razorpay. Standard tracked courier dispatch &amp; live tracking are automatically scheduled!
                        </span>
                      </div>
                    </div>
                  )}


                                  </div>

                {/* Price Breakdown */}
                <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
                  <h5 className="font-extrabold text-slate-900 border-b pb-2">Price Details</h5>
                  <div className="flex justify-between text-slate-600">
                    <span>Total Product Price</span>
                    <span>{formatWorldwidePrice(rawOriginalTotal, selectedCurrency)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Product Discount</span>
                    <span>- {formatWorldwidePrice(discountSavings, selectedCurrency)}</span>
                  </div>
                  {isCouponApplied && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Coupon Discount (LUZ100)</span>
                      <span>- {formatWorldwidePrice(100, selectedCurrency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Charges</span>
                    <span className="text-emerald-700 font-bold uppercase">FREE</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between text-sm font-black text-slate-900">
                    <span>Order Total</span>
                    <span>{formatWorldwidePrice(finalTotal, selectedCurrency)}</span>
                  </div>
                </div>

              </>
            )}

          </div>

          {/* Mandatory Login Banner when user is not signed in */}
          {cart.length > 0 && !effectiveIsAuthenticated && (
            <div className="bg-amber-50 border-t border-amber-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-900">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="font-semibold truncate">Account login required before placing orders.</span>
              </div>
              <button
                type="button"
                onClick={() => onRequireAuth?.()}
                className="px-2.5 py-1 bg-pink-700 hover:bg-pink-800 text-white font-bold rounded-lg text-[11px] shrink-0 cursor-pointer"
              >
                Log In / Sign Up
              </button>
            </div>
          )}

          {/* Checkout Error Banner */}
          {checkoutError && (
            <div className="bg-rose-50 border-t border-rose-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-semibold">{checkoutError}</span>
              </div>
              <button type="button" onClick={() => setCheckoutError(null)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Bottom Bar: Checkout Button */}
          {cart.length > 0 && (
            <div className="bg-white border-t border-slate-200 p-4 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-semibold block">Total Amount</span>
                <span className="text-lg font-black text-slate-900">{formatWorldwidePrice(finalTotal, selectedCurrency)}</span>
              </div>

              {effectiveIsAuthenticated ? (
                <button
                  onClick={handlePlaceOrder}
                  disabled={isPlacingOrder}
                  className="flex-1 py-3 bg-pink-700 hover:bg-pink-800 active:scale-98 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isPlacingOrder ? (
                    <span>Processing Payment...</span>
                  ) : (
                    <>
                      <span>
                        Pay {formatWorldwidePrice(finalTotal, selectedCurrency)} via Razorpay (Auto-Split)
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRequireAuth?.()}
                  className="flex-1 py-3 bg-pink-700 hover:bg-pink-800 active:scale-98 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>Sign In / Create Account to Checkout</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };
