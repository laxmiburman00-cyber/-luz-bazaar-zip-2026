import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Loader2, 
  CheckCircle2, 
  ShoppingBag, 
  ArrowRight,
  Smartphone,
  Mail,
  Phone,
  KeyRound,
  User,
  Send,
  RotateCcw,
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  Check
} from 'lucide-react';
import { UserProfile } from '../../types';
import { SupportedCurrency } from '../../utils/currency';
import {
  PHONE_COUNTRIES,
  PhoneCountryOption,
  getDefaultCountryForCurrency,
  sanitizePhoneDigits,
  isValidInternationalDigits,
  formatPhoneWithDial,
  buildE164Phone
} from '../../utils/phoneCountries';
import {
  loginWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  loginWithPhone,
  persistCustomerSessionToken,
  sanitizeUserEmail,
  checkAccountExistsInDatabase,
  registerAccountInDatabase,
  AlreadyRegisteredError
} from '../../firebase';
import { saveUserProfileToFirestore } from '../../utils/firestoreShopping';
import { BazaarFast2SmsStatusModal } from './BazaarFast2SmsStatusModal';
import { TermsConditionsModal } from './TermsConditionsModal';

interface BazaarMarketingAuthProps {
  onClose: () => void;
  onLoginSuccess: (updatedUser: Partial<UserProfile>) => void;
  initialMode?: 'login' | 'signup';
  isEntranceGateway?: boolean;
  embedded?: boolean;
  redirectNotice?: string | null;
  selectedCurrency?: SupportedCurrency | string;
}

export const BazaarMarketingAuth: React.FC<BazaarMarketingAuthProps> = ({
  onClose,
  onLoginSuccess,
  initialMode = 'login',
  isEntranceGateway = false,
  embedded = false,
  redirectNotice = null,
  selectedCurrency
}) => {
  const resolvedCurrency: SupportedCurrency | string = (() => {
    if (selectedCurrency) return selectedCurrency;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('luz_selected_currency') || 'INR';
    }
    return 'INR';
  })();

  const [formType, setFormType] = useState<'login' | 'signup'>(initialMode);
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('phone');
  const [selectedCountry, setSelectedCountry] = useState<PhoneCountryOption>(() =>
    getDefaultCountryForCurrency(resolvedCurrency)
  );
  const [isCountryMenuOpen, setIsCountryMenuOpen] = useState(false);
  const countryDropdownRef = useRef<HTMLDivElement>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [resendCountdown, setResendCountdown] = useState<number>(0);
  const [fast2smsNotice, setFast2smsNotice] = useState<string | null>(null);
  const [showFast2SmsModal, setShowFast2SmsModal] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [termsAgreed, setTermsAgreed] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isRedirectingGoogle, setIsRedirectingGoogle] = useState(false);
  const [popupBlockedNotice, setPopupBlockedNotice] = useState<string | null>(null);
  const [isIframeBlocked, setIsIframeBlocked] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showTermsModal, setShowTermsModal] = useState(false);

  useEffect(() => {
    setSelectedCountry(getDefaultCountryForCurrency(resolvedCurrency));
    setIsCountryMenuOpen(false);
    setIsOtpSent(false);
    setOtpToken('');
    setOtp('');
  }, [resolvedCurrency]);

  useEffect(() => {
    if (!isCountryMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target as Node)) {
        setIsCountryMenuOpen(false);
      }
    };
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCountryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscapeKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [isCountryMenuOpen]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendCountdown > 0) {
      timer = setInterval(() => {
        setResendCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const switchToLoginWithNotice = (message: string) => {
    setFormType('login');
    setIsOtpSent(false);
    setOtpToken('');
    setOtp('');
    setPassword('');
    setSuccessMessage(null);
    setErrorMessage(message);
  };

  // Real Fast2SMS Phone OTP Dispatch
  const handleSendPhoneOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!termsAgreed) {
      setErrorMessage('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }
    if (formType === 'signup' && !fullName.trim()) {
      setErrorMessage('Please enter your full name to create an account.');
      return;
    }
    const cleanDigits = sanitizePhoneDigits(phoneNumber);
    if (!isValidInternationalDigits(cleanDigits)) {
      setErrorMessage('Please enter a valid mobile number (7 to 15 digits).');
      return;
    }
    const e164Phone = buildE164Phone(selectedCountry.dial, cleanDigits);
    const formattedPhone = formatPhoneWithDial(selectedCountry.dial, cleanDigits);
    const registryPhone =
      selectedCountry.dial === '+91' && cleanDigits.length === 10 ? cleanDigits : e164Phone;

    setErrorMessage(null);
    setSuccessMessage(null);
    setFast2smsNotice(null);
    setIsSendingOtp(true);

    try {
      if (formType === 'signup') {
        const dupCheck = await checkAccountExistsInDatabase({ phone: registryPhone });
        if (dupCheck.phoneExists) {
          switchToLoginWithNotice('Account already exists. Please login instead.');
          return;
        }
      }

      let data: any = null;
      let resStatus = 0;
      let isSuccess = false;
      let gatewayError: string | null = null;
      let shouldTrySecondary = false;

      // Primary attempt: /api/send-otp
      try {
        const res = await fetch('/api/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            numbers: registryPhone,
            phone: e164Phone,
            dialCode: selectedCountry.dial,
            countryCode: selectedCountry.code,
            mode: formType,
            reason: formType === 'signup' ? 'Luz Bazaar Sign Up' : 'Luz Bazaar Login'
          })
        });
        resStatus = res.status;
        try {
          data = await res.json();
        } catch {
          data = null;
        }
        if (res.ok && data && data.success && data.otpToken) {
          isSuccess = true;
        } else if (res.status === 404 || res.status === 405) {
          shouldTrySecondary = true;
        } else {
          gatewayError = data?.error || data?.fast2smsNotice || 'Failed to dispatch SMS OTP.';
        }
      } catch {
        shouldTrySecondary = true;
      }

      // Secondary route alias ONLY if primary endpoint route was unreachable (404/405/network)
      if (!isSuccess && shouldTrySecondary) {
        try {
          const res2 = await fetch('/api/sms/send-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              numbers: registryPhone,
              phone: e164Phone,
              dialCode: selectedCountry.dial,
              countryCode: selectedCountry.code,
              mode: formType,
              reason: formType === 'signup' ? 'Luz Bazaar Sign Up' : 'Luz Bazaar Login'
            })
          });
          resStatus = res2.status;
          try {
            data = await res2.json();
          } catch {
            data = null;
          }
          if (res2.ok && data && data.success && data.otpToken) {
            isSuccess = true;
          } else {
            gatewayError = data?.error || data?.fast2smsNotice || gatewayError || 'Failed to dispatch SMS OTP.';
          }
        } catch {
          gatewayError = gatewayError || 'Unable to reach SMS OTP server. Please check your connection.';
        }
      }

      if (resStatus === 409 || data?.code === 'ACCOUNT_ALREADY_EXISTS') {
        switchToLoginWithNotice('Account already exists. Please login instead.');
        return;
      }

      if (!isSuccess || !data?.otpToken) {
        setIsOtpSent(false);
        setOtpToken('');
        const rawErr =
          gatewayError ||
          data?.error ||
          data?.fast2smsNotice ||
          'SMS OTP could not be sent. Please try again.';
        const cleanErr = String(rawErr).replace(/fast\s*2?\s*sms/gi, 'SMS');
        if (data?.fast2smsNotice) {
          setFast2smsNotice(String(data.fast2smsNotice).replace(/fast\s*2?\s*sms/gi, 'SMS'));
        }
        setErrorMessage(cleanErr);
        return;
      }

      setOtpToken(String(data.otpToken));
      setIsOtpSent(true);
      setResendCountdown(30);
      setOtp('');
      setSuccessMessage(`✓ Real SMS OTP dispatched to ${formattedPhone}. Please enter the exact 6-digit code sent to your phone.`);

      if (data.fast2smsNotice) {
        setFast2smsNotice(data.fast2smsNotice);
      }
    } catch (err: any) {
      setIsOtpSent(false);
      setOtpToken('');
      setErrorMessage('SMS Gateway error: ' + (err.message || 'Failed to reach server'));
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Real Fast2SMS OTP Verification (Strict server match only)
  const handleVerifyPhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!termsAgreed) {
      setErrorMessage('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }
    const cleanDigits = sanitizePhoneDigits(phoneNumber);
    if (!isValidInternationalDigits(cleanDigits)) {
      setErrorMessage('Please enter a valid mobile number (7 to 15 digits).');
      return;
    }
    const e164Phone = buildE164Phone(selectedCountry.dial, cleanDigits);
    const formattedPhone = formatPhoneWithDial(selectedCountry.dial, cleanDigits);
    const registryPhone =
      selectedCountry.dial === '+91' && cleanDigits.length === 10 ? cleanDigits : e164Phone;

    if (!isOtpSent || !otpToken) {
      setErrorMessage('Please click "Get SMS OTP" first to receive a real OTP on your mobile.');
      return;
    }
    const enteredOtp = otp.trim();
    if (!/^\d{6}$/.test(enteredOtp)) {
      setErrorMessage('Please enter the exact 6-digit OTP code received via SMS.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      if (formType === 'signup') {
        const dupCheck = await checkAccountExistsInDatabase({ phone: registryPhone });
        if (dupCheck.phoneExists) {
          switchToLoginWithNotice('Account already exists. Please login instead.');
          setIsLoading(false);
          return;
        }
      }

      let isVerified = false;
      let serverSessionToken = '';
      let verifyErrorMsg = '';
      let verifyStatus = 0;
      let verifyCode = '';
      let shouldTrySecondary = false;
      const requestedDisplayName = fullName.trim() || undefined;

      // 1. Primary verification attempt: /api/verify-otp
      try {
        const verifyRes = await fetch('/api/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            numbers: registryPhone,
            phone: e164Phone,
            dialCode: selectedCountry.dial,
            countryCode: selectedCountry.code,
            otp: enteredOtp,
            otpToken,
            mode: formType,
            displayName: requestedDisplayName
          })
        });
        verifyStatus = verifyRes.status;
        let verifyData: any = null;
        try {
          verifyData = await verifyRes.json();
        } catch {
          verifyData = null;
        }
        verifyCode = verifyData?.code || '';
        if (verifyRes.ok && verifyData && verifyData.verified === true && verifyData.sessionToken) {
          isVerified = true;
          serverSessionToken = verifyData.sessionToken;
        } else if (verifyRes.status === 404 || verifyRes.status === 405) {
          shouldTrySecondary = true;
        } else {
          verifyErrorMsg = verifyData?.error || 'Incorrect OTP code. Please enter the exact 6-digit code sent to your phone.';
        }
      } catch {
        shouldTrySecondary = true;
      }

      // 2. Secondary verification attempt ONLY if primary endpoint route was missing (404/405/network)
      if (!isVerified && shouldTrySecondary) {
        try {
          const verifyRes2 = await fetch('/api/sms/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              numbers: registryPhone,
              phone: e164Phone,
              dialCode: selectedCountry.dial,
              countryCode: selectedCountry.code,
              otp: enteredOtp,
              otpToken,
              mode: formType,
              displayName: requestedDisplayName
            })
          });
          verifyStatus = verifyRes2.status;
          let verifyData2: any = null;
          try {
            verifyData2 = await verifyRes2.json();
          } catch {
            verifyData2 = null;
          }
          verifyCode = verifyData2?.code || verifyCode;
          if (verifyRes2.ok && verifyData2 && verifyData2.verified === true && verifyData2.sessionToken) {
            isVerified = true;
            serverSessionToken = verifyData2.sessionToken;
          } else {
            verifyErrorMsg = verifyData2?.error || verifyErrorMsg || 'Incorrect OTP code. Please enter the exact 6-digit code sent to your phone.';
          }
        } catch {
          verifyErrorMsg = verifyErrorMsg || 'Unable to verify OTP with server. Please try again.';
        }
      }

      if (verifyStatus === 409 || verifyCode === 'ACCOUNT_ALREADY_EXISTS') {
        switchToLoginWithNotice('Account already exists. Please login instead.');
        setIsLoading(false);
        return;
      }

      if (!isVerified || !serverSessionToken) {
        if (verifyStatus === 401 || verifyStatus === 404 || verifyStatus === 410 || verifyStatus === 429) {
          setIsOtpSent(false);
          setOtpToken('');
        }
        setErrorMessage(verifyErrorMsg || 'Incorrect or expired OTP code. Please enter the exact code sent to your phone.');
        setIsLoading(false);
        return;
      }

      // 3. Verified by server - clear OTP challenge and issue session
      setOtpToken('');
      setIsOtpSent(false);
      const displayName = fullName.trim() || `Customer ${cleanDigits.slice(-4)}`;
      
      const fbUser = await loginWithPhone(formattedPhone, displayName);
      const userId = fbUser?.uid || `CUST-${registryPhone.replace(/^\+/, '')}`;
      const userEmail = sanitizeUserEmail(fbUser?.email);

      persistCustomerSessionToken({
        uid: userId,
        email: userEmail,
        displayName,
        phone: formattedPhone,
        provider: 'phone_otp',
        sessionToken: serverSessionToken
      });

      await registerAccountInDatabase({
        uid: userId,
        email: userEmail,
        phone: registryPhone,
        displayName,
        provider: 'phone_otp',
        sessionToken: serverSessionToken
      });

      const updatedData: Partial<UserProfile> = {
        id: userId,
        name: displayName,
        phone: formattedPhone,
        email: userEmail,
        isVerified: true,
      };

      // Persist to local delivery address so checkout immediately has customer phone & name
      try {
        const savedAddr = localStorage.getItem('luz_delivery_address');
        const baseAddr = savedAddr ? JSON.parse(savedAddr) : {};
        localStorage.setItem('luz_delivery_address', JSON.stringify({
          ...baseAddr,
          name: displayName,
          phone: formattedPhone,
          country: baseAddr.country || selectedCountry.name,
          addressLine: baseAddr.addressLine || '',
          city: baseAddr.city || '',
          state: baseAddr.state || '',
          pincode: baseAddr.pincode || ''
        }));
      } catch (e) {}

      if (fbUser) {
        await saveUserProfileToFirestore(fbUser.uid, {
          name: displayName,
          email: userEmail,
          phone: formattedPhone,
          rewardPoints: 200,
        });
      }

      onLoginSuccess(updatedData);
      setSuccessMessage(
        formType === 'signup' 
          ? `✓ Account created with number ${formattedPhone}!`
          : `✓ Phone ${formattedPhone} verified! Logged in as ${displayName}`
      );
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      console.error('Phone login error:', err);
      setErrorMessage(err.message || 'Phone verification failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!termsAgreed) {
      setErrorMessage('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Please enter email and password.');
      return;
    }

    if (formType === 'signup' && !fullName.trim()) {
      setErrorMessage('Please enter your full name to create an account.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      let fbUser;
      if (formType === 'signup') {
        const dupCheck = await checkAccountExistsInDatabase({ email: cleanEmail });
        if (dupCheck.emailExists) {
          switchToLoginWithNotice('Account already exists. Please login instead.');
          return;
        }
        fbUser = await signUpWithEmail(cleanEmail, password, fullName.trim() || cleanEmail.split('@')[0]);
      } else {
        fbUser = await loginWithEmail(cleanEmail, password);
      }

      if (fbUser) {
        const displayName = fbUser.displayName || fullName.trim() || cleanEmail.split('@')[0];
        const resolvedEmail = sanitizeUserEmail(fbUser.email || cleanEmail) || cleanEmail;
        const updatedData: Partial<UserProfile> = {
          id: fbUser.uid,
          name: displayName,
          email: resolvedEmail,
          isVerified: true,
        };

        await saveUserProfileToFirestore(fbUser.uid, {
          name: displayName,
          email: resolvedEmail,
          rewardPoints: 200,
        });

        onLoginSuccess(updatedData);
        setSuccessMessage(formType === 'signup' ? 'Account created successfully! Welcome to Luz Bazaar.' : 'Logged in successfully! Welcome back.');
        setTimeout(() => {
          onClose();
        }, 700);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      const rawMsg = err?.message || '';
      const isDuplicateAccount =
        err instanceof AlreadyRegisteredError ||
        err?.alreadyRegistered === true ||
        err?.code === 'auth/email-already-in-use' ||
        /already registered|already exists|email-already-in-use/i.test(rawMsg);

      if (isDuplicateAccount) {
        const noticeMsg = 'Account already exists. Please login instead.';
        if (formType === 'signup') {
          switchToLoginWithNotice(noticeMsg);
        } else {
          setErrorMessage(noticeMsg);
        }
        return;
      }

      let msg = rawMsg || 'Authentication failed.';
      if (err?.code === 'auth/invalid-credential' || err?.code === 'auth/wrong-password') {
        msg = 'Invalid email or password.';
      }
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setIsRedirectingGoogle(false);
    setPopupBlockedNotice(null);
    setIsIframeBlocked(false);
    setErrorMessage(null);

    let redirectingStarted = false;
    try {
      const fbUser = await signInWithGoogle({
        onPopupBlocked: (notice) => {
          redirectingStarted = true;
          const embeddedFrame = typeof window !== 'undefined' && window.self !== window.top;
          setIsIframeBlocked(embeddedFrame);
          setIsRedirectingGoogle(!embeddedFrame);
          setPopupBlockedNotice(notice);
        }
      });
      if (fbUser) {
        const updatedData: Partial<UserProfile> = {
          id: fbUser.uid,
          name: fbUser.displayName || 'Shopper',
          email: fbUser.email || '',
          isVerified: true
        };
        await saveUserProfileToFirestore(fbUser.uid, {
          name: updatedData.name || 'Shopper',
          email: updatedData.email || '',
          rewardPoints: 200
        });
        onLoginSuccess(updatedData);
        setSuccessMessage('Connected with Google! Welcome.');
        setTimeout(() => {
          onClose();
        }, 700);
      }
    } catch (err: any) {
      setIsRedirectingGoogle(false);
      if (err?.code === 'auth/popup-blocked' || err?.isIframeBlocked) {
        setIsIframeBlocked(Boolean(err?.isIframeBlocked || (typeof window !== 'undefined' && window.self !== window.top)));
        setPopupBlockedNotice(
          err?.message ||
            'Google sign-in popup was blocked by your browser. Please allow popups for this site in your browser settings and try again.'
        );
      } else {
        setErrorMessage(err?.message || 'Google sign-in failed.');
      }
    } finally {
      if (!redirectingStarted || (typeof window !== 'undefined' && window.self !== window.top)) {
        setIsLoading(false);
      }
    }
  };

  return (
    <div
      className={
        embedded
          ? 'w-full'
          : 'fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#062442]/75 backdrop-blur-md animate-fadeIn overflow-hidden'
      }
    >
      {/* Main Container Split Layout — Luminous Light Blue & Sunlit Yellow Glossy Theme */}
      <div
        className={`${
          embedded
            ? 'w-full'
            : 'w-full max-w-[420px] md:w-[780px] lg:w-[820px] md:max-w-[840px] max-h-[92dvh]'
        } flex flex-col md:flex-row rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-12px_rgba(14,116,184,0.55),0_0_24px_-4px_rgba(255,230,77,0.35)] border border-[#7DD3FC]/80 overflow-hidden relative`}
        style={{
          background: 'linear-gradient(135deg, #0D5694 0%, #2491D8 48%, #62BBF4 100%)'
        }}
      >
        {/* Top Luminous Gold & Sky Specular Accent Line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] z-30 bg-gradient-to-r from-[#38BDF8] via-[#FFE64D] to-[#38BDF8] pointer-events-none"
        />

        {/* Desktop Floating Close Button (Top Right >= 768px) */}
        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            className="hidden md:flex absolute top-3 right-3 z-30 w-8 h-8 rounded-full bg-[#083D6B]/85 hover:bg-[#083D6B] active:scale-95 text-[#FFE64D] hover:text-white items-center justify-center cursor-pointer transition-all border border-[#FFE64D]/60 shadow-md group"
            title="Skip / Close"
            aria-label="Close Sign In Modal"
          >
            <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
          </button>
        )}

        {/* Left Side: Welcome & Glossy Sky-Gold Brand Panel (Desktop >= 768px) */}
        <div
          className="hidden md:flex md:w-[44%] shrink-0 p-5 lg:p-6 flex-col justify-between text-white space-y-4 relative overflow-y-auto"
          style={{
            background: 'linear-gradient(150deg, #0B4678 0%, #1B82C9 52%, #56BDF8 100%)'
          }}
        >
          {/* Ambient Sunlit Glow + Specular Glossy Sweep */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 18% 12%, rgba(255, 255, 255, 0.28) 0%, transparent 50%), radial-gradient(circle at 82% 88%, rgba(255, 230, 77, 0.26) 0%, transparent 52%)'
            }}
          />
          <div
            aria-hidden="true"
            className="luz-gloss-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent"
          />

          <div className="relative z-10 space-y-2.5 pt-1">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FFF59D] via-[#FFE64D] to-[#F59E0B] border border-white/80 flex items-center justify-center text-[#083D6B] shadow-[0_4px_14px_rgba(250,204,21,0.45)] shrink-0">
                <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
              </span>
              <span className="text-[11px] uppercase tracking-wider font-extrabold text-[#FFE64D] drop-shadow-xs">
                Official Marketplace
              </span>
            </div>

            <h1 className="text-xl lg:text-2xl font-black tracking-tight leading-tight text-white drop-shadow-sm text-balance">
              Welcome to World Marketplace
            </h1>
            
            <h2 className="text-base lg:text-lg font-black tracking-normal drop-shadow-sm">
              <span className="text-white">Luz Bazaar </span>
              <span className="text-[#FFE64D]">Marketing</span>
            </h2>
            
            <p className="text-xs text-[#E0F4FF] leading-relaxed font-normal">
              Discover endless choices, unbeatable deals, and premium products tailored just for you.
            </p>

            {/* Quick Skip to Marketplace */}
            <div className="pt-1.5">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-[#FFE64D] text-white hover:text-[#083358] text-xs font-bold border border-[#FFE64D]/55 transition-all cursor-pointer shadow-xs group backdrop-blur-xs"
              >
                <span>{redirectNotice ? 'Back to Storefront' : 'Continue Browsing'}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* Terms & Conditions Box */}
          <div className="relative z-10 pt-3 border-t border-white/25 text-[11px] text-[#E0F4FF]">
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input 
                type="checkbox" 
                id="terms-check"
                checked={termsAgreed}
                onChange={(e) => setTermsAgreed(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 rounded accent-[#FFE64D] cursor-pointer shrink-0" 
              />
              <span className="leading-snug">
                I agree to the <button type="button" onClick={() => setShowTermsModal(true)} className="text-[#FFE64D] font-semibold hover:underline cursor-pointer">Terms &amp; Conditions</button> and <button type="button" onClick={() => setShowTermsModal(true)} className="text-[#FFE64D] font-semibold hover:underline cursor-pointer">Privacy Policy</button> of Luz Bazaar.
              </span>
            </label>
          </div>
        </div>

        {/* Right Side: Pinned Mobile Header + Scrollable Form Surface */}
        <div
          className="flex-1 min-h-0 flex flex-col relative overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, #FFFFFF 0%, #F4FAFF 58%, #EBF7FF 100%)'
          }}
        >
          {/* Mobile Glossy Light-Blue & Gold Header Banner — Pinned at top so it never clips or overlaps */}
          <div
            className="md:hidden shrink-0 relative overflow-hidden px-4 py-3 border-b border-[#BAE6FD] flex items-center justify-between gap-2.5"
            style={{
              background: 'linear-gradient(118deg, #32A2EC 0%, #5EC3FA 55%, #8CD8FE 100%)'
            }}
          >
            {/* Specular Glass Highlight & Animated Shine */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 18% 0%, rgba(255, 255, 255, 0.36) 0%, transparent 58%), radial-gradient(ellipse at 85% 100%, rgba(255, 230, 77, 0.25) 0%, transparent 52%)'
              }}
            />
            <div
              aria-hidden="true"
              className="luz-gloss-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />

            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
              {/* Gleaming Golden-Yellow & Sky-Framed Icon Badge */}
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-[#FFF59D] via-[#FFE64D] to-[#F59E0B] text-[#083D6B] flex items-center justify-center shrink-0 border border-white/90 shadow-[0_4px_14px_rgba(250,204,21,0.5),inset_0_1px_1px_rgba(255,255,255,0.85)]">
                <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-sm block leading-tight tracking-tight drop-shadow-xs truncate">
                  <span className="text-white">Luz Bazaar </span>
                  <span className="text-[#FFE64D]">Marketing</span>
                </span>
                <span className="text-[10px] text-[#083D6B] font-bold tracking-wide block mt-0.5 truncate">
                  Official Marketplace
                </span>
              </div>
            </div>

            {!embedded && (
              <button
                type="button"
                onClick={onClose}
                className="relative z-10 w-8 h-8 rounded-full bg-[#083D6B]/85 hover:bg-[#083D6B] active:scale-95 text-[#FFE64D] hover:text-white flex items-center justify-center cursor-pointer transition-all border border-[#FFE64D]/60 shadow-md shrink-0 group"
                title="Skip / Close"
                aria-label="Close Sign In Modal"
              >
                <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col">
            <div className={`w-full my-auto p-4 sm:p-5 md:p-6 ${!embedded ? 'md:pt-11' : ''}`}>
            {redirectNotice && (
              <div className="mb-3 p-2.5 rounded-xl bg-[#FEFCE8] border border-[#FDE047] text-[#083D6B] text-xs font-bold flex items-center gap-2 shadow-2xs">
                <KeyRound className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span className="leading-snug">{redirectNotice}</span>
              </div>
            )}
            
            {/* Form Toggle Buttons */}
            <div className="grid grid-cols-2 gap-2 mb-3.5 border-b border-[#BAE6FD]/80 pb-2">
              <button
                type="button"
                onClick={() => {
                  setFormType('login');
                  setErrorMessage(null);
                }}
                className={`py-1 text-sm sm:text-base font-bold transition-all cursor-pointer relative flex items-center justify-center ${
                  formType === 'login' 
                    ? 'text-[#0369A1]' 
                    : 'text-slate-500 hover:text-[#083D6B]'
                }`}
              >
                Login
                {formType === 'login' && (
                  <span className="absolute -bottom-[9px] left-0 w-full h-[3px] bg-gradient-to-r from-[#38BDF8] via-[#FFE64D] to-[#0284C7] rounded-full shadow-[0_1px_6px_rgba(56,189,248,0.45)]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormType('signup');
                  setErrorMessage(null);
                }}
                className={`py-1 text-sm sm:text-base font-bold transition-all cursor-pointer relative flex items-center justify-center ${
                  formType === 'signup' 
                    ? 'text-[#0369A1]' 
                    : 'text-slate-500 hover:text-[#083D6B]'
                }`}
              >
                Sign Up
                {formType === 'signup' && (
                  <span className="absolute -bottom-[9px] left-0 w-full h-[3px] bg-gradient-to-r from-[#38BDF8] via-[#FFE64D] to-[#0284C7] rounded-full shadow-[0_1px_6px_rgba(56,189,248,0.45)]" />
                )}
              </button>
            </div>

            {/* Feedback Alerts */}
            {popupBlockedNotice && (
              <div
                role="alert"
                className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold space-y-2 shadow-2xs"
              >
                <div className="flex items-start gap-2">
                  {isRedirectingGoogle ? (
                    <Loader2 className="w-4 h-4 text-amber-700 animate-spin shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="font-bold text-amber-950">Browser Popup Blocked — Please Allow Popups</p>
                    <p className="text-[11px] leading-relaxed text-amber-900">{popupBlockedNotice}</p>
                  </div>
                </div>
                {isIframeBlocked && typeof window !== 'undefined' && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[11px] font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in Full Browser Tab</span>
                  </a>
                )}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold flex items-start gap-2 shadow-2xs"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-3 p-2 rounded-xl bg-[#ECFDF5] border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Auth Method Selector (Phone vs Email) */}
            <div className="grid grid-cols-2 gap-1.5 mb-3 p-1 bg-[#E6F4FE] rounded-xl border border-[#BAE6FD]">
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('phone');
                  setErrorMessage(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  authMethod === 'phone'
                    ? 'bg-gradient-to-r from-white via-[#F7FCFF] to-[#FEFCE8] text-[#0369A1] shadow-[0_2px_8px_rgba(14,165,233,0.16)] border border-[#FACC15]/90'
                    : 'text-slate-600 hover:text-[#083D6B]'
                }`}
              >
                <Smartphone className={`w-3.5 h-3.5 shrink-0 ${authMethod === 'phone' ? 'text-[#0284C7]' : ''}`} />
                <span>Phone OTP</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMethod('email');
                  setErrorMessage(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  authMethod === 'email'
                    ? 'bg-gradient-to-r from-white via-[#F7FCFF] to-[#FEFCE8] text-[#0369A1] shadow-[0_2px_8px_rgba(14,165,233,0.16)] border border-[#FACC15]/90'
                    : 'text-slate-600 hover:text-[#083D6B]'
                }`}
              >
                <Mail className={`w-3.5 h-3.5 shrink-0 ${authMethod === 'email' ? 'text-[#0284C7]' : ''}`} />
                <span>Email Login</span>
              </button>
            </div>

            {/* Forms: Phone OTP or Email & Password */}
            {authMethod === 'phone' ? (
              <form onSubmit={isOtpSent ? handleVerifyPhone : handleSendPhoneOtp} className="flex flex-col space-y-2.5">
                {formType === 'signup' && (
                  <div className="space-y-1">
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        placeholder="Full Name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="w-full pl-9 pr-3 py-2 border border-[#BAE6FD] rounded-xl outline-none text-xs sm:text-sm font-medium transition-all focus:border-[#0284C7] focus:ring-2 focus:ring-[#FFE64D]/50 bg-white text-slate-900"
                      />
                      <User className="w-3.5 h-3.5 text-[#0284C7] absolute left-3 pointer-events-none" />
                    </div>
                  </div>
                )}

                {/* Mobile Number Input with Auto-Synced Clickable Country Code Selector */}
                <div className="space-y-1 relative" ref={countryDropdownRef}>
                  <label className="text-[11px] font-semibold text-[#083D6B] block">Mobile Phone Number</label>
                  <div className="flex items-center border border-[#BAE6FD] rounded-xl bg-white overflow-hidden focus-within:border-[#0284C7] focus-within:ring-2 focus-within:ring-[#FFE64D]/50 transition-all shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setIsCountryMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={isCountryMenuOpen}
                      aria-label="Select country dial code"
                      className="flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-[#083D6B] border-r border-[#BAE6FD] bg-gradient-to-b from-[#EFF8FF] to-[#FEFCE8] hover:from-[#E0F2FE] hover:to-[#FEF08A] transition-colors cursor-pointer select-none shrink-0"
                    >
                      <span className="leading-none">{selectedCountry.flag}</span>
                      <span>{selectedCountry.dial}</span>
                      <ChevronDown
                        className={`w-3 h-3 text-[#0284C7] transition-transform duration-150 ${
                          isCountryMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      placeholder="Enter mobile number"
                      value={phoneNumber}
                      onChange={(e) => {
                        setPhoneNumber(sanitizePhoneDigits(e.target.value));
                        if (errorMessage) setErrorMessage(null);
                        if (isOtpSent || otpToken) {
                          setIsOtpSent(false);
                          setOtpToken('');
                          setOtp('');
                        }
                      }}
                      required
                      className="w-full min-w-0 px-2.5 py-2 outline-none text-xs sm:text-sm font-semibold tracking-wide text-slate-900 placeholder:text-slate-400 bg-transparent"
                    />
                    <div className="pr-2.5 flex items-center pointer-events-none text-[#0284C7]/70 shrink-0">
                      <Smartphone className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {isCountryMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Country dial codes"
                      className="absolute left-0 top-full mt-1.5 z-50 w-full max-h-52 overflow-y-auto bg-white border border-[#BAE6FD] rounded-xl shadow-[0_12px_28px_-6px_rgba(3,105,161,0.22)] py-1"
                    >
                      {PHONE_COUNTRIES.map((country) => {
                        const isSelected = country.code === selectedCountry.code;
                        return (
                          <button
                            key={country.code}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setSelectedCountry(country);
                              setIsCountryMenuOpen(false);
                              if (errorMessage) setErrorMessage(null);
                              if (isOtpSent || otpToken) {
                                setIsOtpSent(false);
                                setOtpToken('');
                                setOtp('');
                              }
                            }}
                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EFF8FF] text-[#0369A1] font-bold'
                                : 'text-slate-700 hover:bg-slate-50 font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="text-sm leading-none shrink-0">{country.flag}</span>
                              <span className="truncate">{country.name}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0 font-bold text-[#083D6B]">
                              <span>{country.dial}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#0284C7]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Clean OTP Verification Input Box */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-[#083D6B] block">
                      One-Time Password (OTP)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleSendPhoneOtp()}
                      disabled={isSendingOtp || (isOtpSent && resendCountdown > 0)}
                      className="text-[11px] font-bold text-[#0284C7] hover:text-[#0369A1] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      {isSendingOtp ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : isOtpSent && resendCountdown > 0 ? (
                        <span className="text-slate-400 font-medium">Resend in {resendCountdown}s</span>
                      ) : (
                        <>
                          <RotateCcw className="w-3 h-3" />
                          <span>{isOtpSent ? 'Resend SMS OTP' : 'Get SMS OTP'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="relative flex items-center group">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP"
                      value={otp}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setOtp(val);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className="w-full pl-9 pr-3 py-2 border border-[#BAE6FD] rounded-xl outline-none text-xs sm:text-sm font-semibold tracking-widest text-slate-900 placeholder:text-slate-400 placeholder:tracking-normal transition-all focus:border-[#0284C7] focus:ring-2 focus:ring-[#FFE64D]/50 bg-white shadow-2xs"
                    />
                    <div className="absolute left-3 flex items-center pointer-events-none text-[#0284C7]/70 group-focus-within:text-[#0284C7] transition-colors">
                      <KeyRound className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>

                {/* Primary Glossy Sky-Blue & Gold CTA Button */}
                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => (isOtpSent && otpToken ? handleVerifyPhone() : handleSendPhoneOtp())}
                    disabled={isLoading || isSendingOtp}
                    className="relative overflow-hidden w-full py-2.5 px-4 text-white font-bold text-sm rounded-xl transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 border border-[#FFE64D]/85 shadow-[0_8px_20px_-4px_rgba(14,165,233,0.5),inset_0_1px_1px_rgba(255,255,255,0.45)] hover:brightness-105"
                    style={{
                      background: 'linear-gradient(110deg, #0369A1 0%, #0EA5E9 52%, #38BDF8 100%)'
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="luz-gloss-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    />
                    {isLoading && <Loader2 className="w-4 h-4 animate-spin text-[#FFE64D] relative z-10" />}
                    {isSendingOtp && <Loader2 className="w-4 h-4 animate-spin text-[#FFE64D] relative z-10" />}
                    <span className="relative z-10 drop-shadow-2xs">
                      {isOtpSent && otpToken
                        ? (formType === 'signup' ? 'Verify OTP & Create Account' : 'Verify OTP & Sign In')
                        : 'Get SMS OTP'}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              /* Email Form */
              <form onSubmit={handleSubmit} className="flex flex-col space-y-2.5">
                {formType === 'signup' && (
                  <div className="space-y-1">
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        placeholder="Full Name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="w-full pl-9 pr-3 py-2 border border-[#BAE6FD] rounded-xl outline-none text-xs sm:text-sm font-medium transition-all focus:border-[#0284C7] focus:ring-2 focus:ring-[#FFE64D]/50 bg-white text-slate-900"
                      />
                      <User className="w-3.5 h-3.5 text-[#0284C7] absolute left-3 pointer-events-none" />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="relative flex items-center">
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      required
                      className="w-full pl-9 pr-3 py-2 border border-[#BAE6FD] rounded-xl outline-none text-xs sm:text-sm font-medium transition-all focus:border-[#0284C7] focus:ring-2 focus:ring-[#FFE64D]/50 bg-white text-slate-900"
                    />
                    <Mail className="w-3.5 h-3.5 text-[#0284C7] absolute left-3 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="relative flex items-center">
                    <input
                      type="password"
                      placeholder={formType === 'signup' ? 'Create Password' : 'Password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full pl-9 pr-3 py-2 border border-[#BAE6FD] rounded-xl outline-none text-xs sm:text-sm font-medium transition-all focus:border-[#0284C7] focus:ring-2 focus:ring-[#FFE64D]/50 bg-white text-slate-900"
                    />
                    <KeyRound className="w-3.5 h-3.5 text-[#0284C7] absolute left-3 pointer-events-none" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="relative overflow-hidden w-full mt-1 py-2.5 px-4 text-white font-bold text-sm rounded-xl transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 border border-[#FFE64D]/85 shadow-[0_8px_20px_-4px_rgba(14,165,233,0.5),inset_0_1px_1px_rgba(255,255,255,0.45)] hover:brightness-105"
                  style={{
                    background: 'linear-gradient(110deg, #0369A1 0%, #0EA5E9 52%, #38BDF8 100%)'
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="luz-gloss-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  />
                  {isLoading && <Loader2 className="w-4 h-4 animate-spin text-[#FFE64D] relative z-10" />}
                  <span className="relative z-10 drop-shadow-2xs">
                    {formType === 'signup' ? 'Create Account with Email' : 'Sign In with Email'}
                  </span>
                </button>
              </form>
            )}

            {/* Google One-Click Login */}
            <div className="mt-3 pt-2.5 border-t border-[#BAE6FD]/80">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading || isRedirectingGoogle}
                className="w-full py-2 px-3 bg-white hover:bg-gradient-to-r hover:from-[#F0F9FF] hover:to-[#FEFCE8] border border-[#BAE6FD] hover:border-[#FACC15] rounded-xl text-xs font-semibold text-[#083D6B] flex items-center justify-center gap-2 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {isRedirectingGoogle ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#0284C7] shrink-0" />
                    <span>Redirecting to Google Sign-In...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>
            </div>

            {/* Mobile Terms & Conditions Agreement (Shown below 768px since left banner is hidden) */}
            <div className="md:hidden mt-2.5 pt-2 border-t border-[#BAE6FD]/80 text-[11px] text-slate-600">
              <label className="flex items-start gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={termsAgreed}
                  onChange={(e) => setTermsAgreed(e.target.checked)}
                  className="mt-0.5 w-3.5 h-3.5 rounded accent-[#0284C7] cursor-pointer shrink-0"
                />
                <span className="leading-snug">
                  I agree to the{' '}
                  <button type="button" onClick={() => setShowTermsModal(true)} className="text-[#0369A1] font-semibold hover:underline cursor-pointer">
                    Terms &amp; Conditions
                  </button>{' '}
                  and{' '}
                  <button type="button" onClick={() => setShowTermsModal(true)} className="text-[#0369A1] font-semibold hover:underline cursor-pointer">
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>
            </div>
            </div>
          </div>

        </div>
      </div>

      {/* Real Fast2SMS Gateway Status Modal */}
      <BazaarFast2SmsStatusModal 
        isOpen={showFast2SmsModal} 
        onClose={() => setShowFast2SmsModal(false)} 
      />

      {/* Official Luz Bazaar Terms & Conditions Modal */}
      <TermsConditionsModal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />
    </div>
  );
};
