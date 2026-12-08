import React, { useState, useEffect } from 'react';
import { 
  X, 
  Phone, 
  Smartphone, 
  CheckCircle2, 
  Loader2, 
  Clock, 
  Ban
} from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { getFirebaseAuthHeaders } from '../../firebase';

interface BazaarCancelOrderModalProps {
  isOpen: boolean;
  order: OrderItem | null;
  userPhone?: string;
  selectedCurrency?: SupportedCurrency;
  onClose: () => void;
  onConfirmCancel: (orderId: string, reason: string) => void;
}

const CANCELLATION_REASONS = [
  { id: 'mistake', label: 'Ordered by mistake / Duplicate order', desc: 'Accidental purchase or duplicated checkout' },
  { id: 'delay', label: 'Expected delivery is taking too long', desc: 'Delivery timeframe is slower than anticipated' },
  { id: 'price', label: 'Found a lower price or better alternative', desc: 'Found a better deal or alternative product' },
  { id: 'address', label: 'Need to change shipping address or mobile number', desc: 'Need to update delivery address or contact number' },
  { id: 'mind', label: 'Changed my mind / No longer needed', desc: 'Item is no longer required' },
  { id: 'payment', label: 'Payment / Financial issue', desc: 'Payment method or budgetary consideration' },
  { id: 'other', label: 'Other problem (Please specify)', desc: 'Other specific reason (please describe below)' }
];

const extractValid10DigitPhone = (raw?: string): string => {
  const digits = String(raw || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10 || /^0{10}$/.test(digits)) return '';
  return digits;
};

async function postJsonWithRouteFallback(
  endpoints: string[],
  payload: Record<string, any>,
  extraHeaders: Record<string, string> = {}
): Promise<{ res: Response; data: any }> {
  let lastError: any = null;
  for (let i = 0; i < endpoints.length; i++) {
    const endpoint = endpoints[i];
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          ...extraHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if ((res.status === 404 || res.status === 405) && i < endpoints.length - 1) {
        continue;
      }
      const data = await res.json().catch(() => ({}));
      return { res, data };
    } catch (err) {
      lastError = err;
      if (i === endpoints.length - 1) {
        throw err;
      }
    }
  }
  throw lastError || new Error('Unable to reach SMS OTP server endpoint.');
}

export const BazaarCancelOrderModal: React.FC<BazaarCancelOrderModalProps> = ({
  isOpen,
  order,
  userPhone,
  selectedCurrency = 'INR',
  onClose,
  onConfirmCancel
}) => {
  // Step 1: 'reason' -> Step 2: 'otp' -> Step 3: 'success'
  const [step, setStep] = useState<'reason' | 'otp' | 'success'>('reason');
  const [selectedReasonId, setSelectedReasonId] = useState<string>('mistake');
  const [customReasonNote, setCustomReasonNote] = useState<string>('');

  const initialPhone =
    extractValid10DigitPhone(order?.customerPhone) || extractValid10DigitPhone(userPhone);
  const [phoneNumber, setPhoneNumber] = useState<string>(initialPhone);
  const [isEditingPhone, setIsEditingPhone] = useState<boolean>(!initialPhone);

  // Strict SMS OTP session state
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);
  const [otpToken, setOtpToken] = useState<string>('');
  const [otpGateway, setOtpGateway] = useState<string>('SMS');
  const [smsConfirmationSent, setSmsConfirmationSent] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('reason');
      setSelectedReasonId('mistake');
      setCustomReasonNote('');
      setOtpCode(['', '', '', '', '', '']);
      setOtpToken('');
      setOtpGateway('SMS');
      setSmsConfirmationSent(false);
      setErrorMsg(null);
      setIsLoading(false);
      setResendTimer(0);
      const ph =
        extractValid10DigitPhone(order?.customerPhone) || extractValid10DigitPhone(userPhone);
      setPhoneNumber(ph);
      setIsEditingPhone(!ph);
    }
  }, [isOpen, order, userPhone]);

  // Resend OTP countdown
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (step === 'otp' && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer(prev => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [step, resendTimer]);

  if (!isOpen || !order) return null;

  const getFullReason = () => {
    const found = CANCELLATION_REASONS.find(r => r.id === selectedReasonId);
    let title = found ? found.label : 'Customer cancellation request';
    if (selectedReasonId === 'other' && customReasonNote.trim()) {
      title += ` (${customReasonNote.trim()})`;
    }
    return title;
  };

  const dispatchCancelOtp = async (activePhone: string, reasonLabel: string): Promise<boolean> => {
    try {
      const { res, data } = await postJsonWithRouteFallback(
        ['/api/fast2sms/send-otp', '/api/send-otp', '/api/sms/send-otp'],
        {
          numbers: activePhone,
          phone: activePhone,
          mode: 'cancel',
          requireFast2Sms: true,
          orderId: order.id,
          orderNumber: order.orderNumber,
          reason: reasonLabel
        }
      );

      const isValidDispatch =
        res.ok &&
        data?.success === true &&
        data?.isLiveSms === true &&
        typeof data?.otpToken === 'string' &&
        data.otpToken.length > 10;

      if (!isValidDispatch) {
        setOtpToken('');
        const rawErr = String(
          data?.error ||
            data?.fast2smsNotice ||
            `Unable to send SMS OTP right now (HTTP ${res.status}). Please try again.`
        );
        setErrorMsg(rawErr.replace(/fast\s*2?\s*sms/gi, 'SMS'));
        return false;
      }

      setOtpToken(data.otpToken);
      setOtpGateway('SMS');
      setOtpCode(['', '', '', '', '', '']);
      setResendTimer(30);
      setErrorMsg(null);
      return true;
    } catch (err: any) {
      setOtpToken('');
      const rawErr = String(
        err?.message ||
          'Unable to connect to SMS OTP service. Please check your connection and try again.'
      );
      setErrorMsg(rawErr.replace(/fast\s*2?\s*sms/gi, 'SMS'));
      return false;
    }
  };

  const handleProceedToOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReasonId) {
      setErrorMsg('Please select a cancellation reason.');
      return;
    }
    if (selectedReasonId === 'other' && !customReasonNote.trim()) {
      setErrorMsg('Please provide details for the specified reason.');
      return;
    }

    const activePhone = extractValid10DigitPhone(phoneNumber);
    if (!activePhone) {
      setIsEditingPhone(true);
      setErrorMsg('Please enter a valid 10-digit mobile number to receive your cancellation OTP.');
      return;
    }

    setPhoneNumber(activePhone);
    setErrorMsg(null);
    setIsLoading(true);

    const dispatched = await dispatchCancelOtp(
      activePhone,
      `Cancel Order #${order.orderNumber || order.id}`
    );

    setIsLoading(false);
    if (dispatched) {
      setIsEditingPhone(false);
      setStep('otp');
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    const digits = val.replace(/\D/g, '');
    if (digits.length > 1) {
      const sliced = digits.slice(0, 6).split('');
      const filled = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) {
        filled[i] = sliced[i] || '';
      }
      setOtpCode(filled);
      const nextIdx = Math.min(sliced.length - 1, 5);
      document.getElementById(`cancel-otp-${nextIdx}`)?.focus();
      return;
    }

    const digit = digits.slice(-1);
    const newCode = [...otpCode];
    newCode[index] = digit;
    setOtpCode(newCode);

    if (digit && index < 5) {
      document.getElementById(`cancel-otp-${index + 1}`)?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpCode(next);
    const focusIdx = Math.min(pasted.length - 1, 5);
    document.getElementById(`cancel-otp-${focusIdx}`)?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpCode[index] && index > 0) {
      document.getElementById(`cancel-otp-${index - 1}`)?.focus();
    }
  };

  const handleVerifyOtpAndCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpCode.join('');
    if (!/^\d{6}$/.test(entered)) {
      setErrorMsg('Please enter the complete 6-digit OTP received via SMS.');
      return;
    }

    const activePhone = extractValid10DigitPhone(phoneNumber);
    if (!activePhone) {
      setErrorMsg('Invalid mobile number. Go back and confirm your 10-digit number.');
      return;
    }

    if (!otpToken) {
      setErrorMsg('OTP session expired or missing. Please click Resend OTP to receive a fresh verification code.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const { res: verifyRes, data: verifyData } = await postJsonWithRouteFallback(
        ['/api/fast2sms/verify-otp', '/api/verify-otp', '/api/sms/verify-otp'],
        {
          numbers: activePhone,
          phone: activePhone,
          otp: entered,
          otpToken,
          mode: 'cancel',
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      );

      const isVerified =
        verifyRes.ok &&
        verifyData?.verified === true &&
        verifyData?.success === true &&
        typeof verifyData?.cancelVerificationToken === 'string' &&
        verifyData.cancelVerificationToken.length > 10;

      if (!isVerified) {
        setIsLoading(false);
        setOtpCode(['', '', '', '', '', '']);
        if ([401, 404, 410, 429].includes(verifyRes.status)) {
          setOtpToken('');
          setErrorMsg(
            String(
              verifyData?.error ||
                'OTP expired or too many failed attempts. Please click Resend OTP to request a new verification code.'
            ).replace(/fast\s*2?\s*sms/gi, 'SMS')
          );
        } else {
          setErrorMsg(
            String(
              verifyData?.error ||
                'Incorrect OTP code. Please enter the exact 6-digit OTP sent to your mobile number.'
            ).replace(/fast\s*2?\s*sms/gi, 'SMS')
          );
          setTimeout(() => document.getElementById('cancel-otp-0')?.focus(), 50);
        }
        return;
      }

      const finalReason = getFullReason();
      const authHeaders = await getFirebaseAuthHeaders();
      const cancelRes = await fetch('/api/orders/cancel', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          orderId: order.id,
          orderNumber: order.orderNumber,
          reason: finalReason,
          phone: activePhone,
          cancelVerificationToken: verifyData.cancelVerificationToken,
          totalAmount: order.totalPrice,
          paymentMethod: order.paymentMethod,
          customerName: order.customerName
        })
      });
      const cancelData = await cancelRes.json().catch(() => ({}));

      setIsLoading(false);
      if (!cancelRes.ok || cancelData?.success !== true) {
        if (cancelRes.status === 401) {
          setOtpToken('');
          setOtpCode(['', '', '', '', '', '']);
        }
        setErrorMsg(
          String(
            cancelData?.error ||
              'Could not verify parcel cancellation with the server. Please request a fresh OTP.'
          ).replace(/fast\s*2?\s*sms/gi, 'SMS')
        );
        return;
      }

      setSmsConfirmationSent(Boolean(cancelData?.smsConfirmed));
      onConfirmCancel(order.id, finalReason);
      setStep('success');
    } catch (err: any) {
      setIsLoading(false);
      setErrorMsg(
        String(
          err?.message ||
            'Network error while verifying OTP. Your parcel has NOT been cancelled.'
        ).replace(/fast\s*2?\s*sms/gi, 'SMS')
      );
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0 || isLoading) return;
    const activePhone = extractValid10DigitPhone(phoneNumber);
    if (!activePhone) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    await dispatchCancelOtp(
      activePhone,
      `Resend Cancel Order #${order.orderNumber || order.id}`
    );
    setIsLoading(false);
  };

  const isPrepaid = order.paymentMethod !== 'COD';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      {/* Backdrop */}
      <div 
        onClick={() => {
          if (step !== 'otp' || !isLoading) onClose();
        }}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh] my-auto animate-zoomIn">
        
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-rose-700 via-rose-600 to-pink-700 text-white flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0">
              <Ban className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <span>Cancel Delivery & Order</span>
              </h3>
              <p className="text-[11px] text-rose-100 font-mono">
                Order: <strong className="text-white">{order.orderNumber}</strong> • {order.trackingId}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          
          {/* Order Mini Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center gap-3">
            <img 
              src={order.product.image} 
              alt="" 
              className="w-14 h-16 object-cover rounded-xl border border-slate-200 shrink-0 bg-white"
            />
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                {order.product.title}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Size: <strong className="text-slate-700">{order.selectedSize}</strong> • Qty: {order.quantity} • {formatWorldwidePrice(order.totalPrice, selectedCurrency)}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] bg-rose-50 text-rose-700 font-bold px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Status: {order.status}</span>
                </span>
                <span className="text-[10px] bg-slate-100 text-slate-600 font-semibold px-2 py-0.5 rounded">
                  {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Prepaid Online'}
                </span>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold flex items-center justify-between gap-2 animate-fadeIn">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-500 hover:text-rose-700 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STEP 1: SELECT REASON / PROBLEM */}
          {step === 'reason' && (
            <form onSubmit={handleProceedToOtp} className="space-y-4 animate-fadeIn">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Why are you cancelling this parcel? *
                </label>
                <p className="text-[11px] text-slate-500 mb-3">
                  Please select the reason so we can process your cancellation and cancel courier dispatch.
                </p>

                <div className="space-y-2">
                  {CANCELLATION_REASONS.map((reason) => {
                    const isSelected = selectedReasonId === reason.id;
                    return (
                      <label 
                        key={reason.id}
                        className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                          isSelected 
                            ? 'bg-rose-50/80 border-rose-500 ring-1 ring-rose-500/30' 
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input 
                          type="radio" 
                          name="cancellationReason"
                          checked={isSelected}
                          onChange={() => {
                            setSelectedReasonId(reason.id);
                            setErrorMsg(null);
                          }}
                          className="mt-1 w-4 h-4 accent-rose-600 cursor-pointer shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <span className={`text-xs font-bold block ${isSelected ? 'text-rose-900' : 'text-slate-800'}`}>
                            {reason.label}
                          </span>
                          <span className="text-[11px] text-slate-500 block mt-0.5">
                            {reason.desc}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Optional Textarea if 'other' is selected */}
              {selectedReasonId === 'other' && (
                <div className="space-y-1 animate-fadeIn">
                  <label className="block text-xs font-bold text-slate-800">
                    Specify Reason *
                  </label>
                  <textarea 
                    rows={2}
                    value={customReasonNote}
                    onChange={(e) => setCustomReasonNote(e.target.value)}
                    placeholder="Enter details of your problem with this delivery..."
                    className="w-full p-2.5 text-xs text-slate-900 bg-slate-50 rounded-xl border border-slate-300 focus:bg-white focus:border-rose-500 outline-none"
                    required
                  />
                </div>
              )}

              {/* Registered Phone Confirmation Banner */}
              <div className="bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200/80 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-900 block">
                        Mobile Number for Cancellation OTP
                      </span>
                      {!isEditingPhone && phoneNumber ? (
                        <span className="text-[11px] text-rose-700 font-mono font-bold">
                          +91 {phoneNumber}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500 block">
                          Enter 10-digit Indian mobile number
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingPhone(prev => !prev);
                      setErrorMsg(null);
                    }}
                    className="text-[10px] bg-white text-rose-700 hover:bg-rose-50 font-bold px-2.5 py-1 rounded-md border border-rose-200 shadow-2xs shrink-0 cursor-pointer"
                  >
                    {isEditingPhone ? 'Done' : 'Change'}
                  </button>
                </div>

                {isEditingPhone && (
                  <div className="flex items-center gap-2 bg-white border border-rose-200 rounded-xl px-3 py-2 focus-within:border-rose-500">
                    <span className="text-xs font-mono font-bold text-slate-600 select-none">+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phoneNumber}
                      onChange={(e) => {
                        setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setErrorMsg(null);
                      }}
                      placeholder="10-digit mobile number"
                      className="flex-1 text-xs font-mono font-bold text-slate-900 bg-transparent outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                  <span>{isLoading ? 'Sending OTP...' : 'Cancel Order'}</span>
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: ENTER OTP SENT VIA SMS */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtpAndCancel} className="space-y-4 animate-fadeIn">
              
              <div className="text-center py-2">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-2 shadow-xs">
                  <Smartphone className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  Enter 6-Digit Cancellation OTP
                </h4>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                  A verification code has been sent via <strong>{otpGateway}</strong> to:
                </p>
                <div className="inline-flex items-center gap-1.5 mt-1.5 px-3 py-1 bg-rose-50 border border-rose-200 rounded-full font-mono font-bold text-xs text-rose-800">
                  <Phone className="w-3.5 h-3.5 text-rose-600" />
                  <span>+91 {phoneNumber}</span>
                </div>
              </div>

              {/* 6-Digit OTP Inputs */}
              <div>
                <div className="flex justify-center items-center gap-2 sm:gap-3 my-2">
                  {otpCode.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`cancel-otp-${idx}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onPaste={handleOtpPaste}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      autoFocus={idx === 0}
                      className="w-10 h-12 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black border-2 border-slate-300 rounded-xl focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 bg-slate-50 focus:bg-white transition-all outline-none"
                    />
                  ))}
                </div>

                {/* SMS status notice */}
                <div className="flex items-center justify-center gap-2 pt-2">
                  <span className="text-xs text-slate-500 font-medium">
                    Enter the exact 6-digit OTP received via SMS
                  </span>
                </div>
              </div>

              {/* Resend & Timer */}
              <div className="flex items-center justify-between text-xs text-slate-500 px-2 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setStep('reason');
                    setErrorMsg(null);
                  }}
                  className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  ← Change Reason
                </button>

                {resendTimer > 0 ? (
                  <span>Resend code in <strong>{resendTimer}s</strong></span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isLoading}
                    className="text-rose-700 font-bold hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel Action
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                  <span>Verify OTP & Cancel Parcel</span>
                </button>
              </div>

            </form>
          )}

          {/* STEP 3: SUCCESS CONFIRMATION */}
          {step === 'success' && (
            <div className="space-y-4 py-3 text-center animate-fadeIn">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h4 className="text-base font-black text-slate-900">
                  Parcel Cancelled Successfully!
                </h4>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                  Your parcel and order have been successfully cancelled. Courier dispatch has been stopped.
                </p>
              </div>

              {/* Details card */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-left text-xs space-y-2">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Order Number:</span>
                  <span className="font-mono font-bold text-slate-900">{order.orderNumber}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Cancellation Reason:</span>
                  <span className="font-bold text-rose-700 text-right truncate max-w-[200px]" title={getFullReason()}>
                    {getFullReason()}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Verified Number:</span>
                  <span className="font-mono text-slate-800 font-semibold">+91 {phoneNumber}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-slate-900">Refund Status:</span>
                  <span className="font-extrabold text-emerald-700">
                    {isPrepaid 
                      ? `${formatWorldwidePrice(order.totalPrice, selectedCurrency)} Refund Initiated (2-4 Days)` 
                      : 'COD Cancelled (No Charges)'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] font-medium text-left">
                {smsConfirmationSent
                  ? <>✓ An SMS confirmation with cancellation ref <strong>#CAN-{order.orderNumber.slice(-4)}</strong> has been sent to +91 {phoneNumber}.</>
                  : <>✓ Cancellation recorded under ref <strong>#CAN-{order.orderNumber.slice(-4)}</strong> for verified number +91 {phoneNumber}.</>}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-pink-700 hover:bg-pink-800 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer"
              >
                Close & Return to Orders
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};

