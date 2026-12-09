import React, { useState, useEffect } from 'react';
import { 
  X, 
  Phone, 
  Mail, 
  User, 
  CheckCircle2, 
  ShieldCheck, 
  Sparkles, 
  ArrowRight,
  LogOut,
  Globe,
  Loader2,
  Check,
  Building2,
  MapPin,
  ArrowLeft,
  Camera,
  Heart,
  Save,
  KeyRound
} from 'lucide-react';
import { UserProfile } from '../../types';
import { 
  signInWithGoogle, 
  signUpWithEmail, 
  loginWithEmail, 
  loginWithPhone,
  logOut,
  auth,
  isRealAuthenticatedFirebaseUser,
  persistCustomerSessionToken,
  sanitizeUserEmail,
  checkAccountExistsInDatabase,
  AlreadyRegisteredError
} from '../../firebase';
import { 
  SupportedCurrency, 
  CURRENCY_CONFIGS, 
  saveUserProfileToFirestore 
} from '../../utils/firestoreShopping';
import { WorldwideAddress } from './BazaarAddressModal';
import { BazaarMarketingAuth } from './BazaarMarketingAuth';

interface BazaarAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  isAuthenticated?: boolean;
  initialTab?: 'profile' | 'auth' | 'settings';
  redirectNotice?: string | null;
  onLoginSuccess: (updatedUser: Partial<UserProfile>) => void;
  onUpdateProfile?: (updatedUser: Partial<UserProfile>) => void;
  onLogout: () => void;
  onSwitchAccount?: () => void;
  selectedCurrency?: SupportedCurrency;
  onCurrencyChange?: (curr: SupportedCurrency) => void;
  deliveryAddress?: WorldwideAddress;
}

const WORLDWIDE_COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳', dial: '+91', defaultCurr: 'INR' as SupportedCurrency },
  { code: 'US', name: 'United States', flag: '🇺🇸', dial: '+1', defaultCurr: 'USD' as SupportedCurrency },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', dial: '+44', defaultCurr: 'GBP' as SupportedCurrency },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', dial: '+971', defaultCurr: 'AED' as SupportedCurrency },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', dial: '+1', defaultCurr: 'CAD' as SupportedCurrency },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', dial: '+61', defaultCurr: 'AUD' as SupportedCurrency },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', dial: '+49', defaultCurr: 'EUR' as SupportedCurrency },
  { code: 'FR', name: 'France', flag: '🇫🇷', dial: '+33', defaultCurr: 'EUR' as SupportedCurrency },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', dial: '+65', defaultCurr: 'USD' as SupportedCurrency },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', dial: '+81', defaultCurr: 'USD' as SupportedCurrency },
];

const POPULAR_STATES = [
  'Jharkhand',
  'Bihar',
  'Uttar Pradesh',
  'Maharashtra',
  'Delhi',
  'Delhi (NCT)',
  'West Bengal',
  'Karnataka',
  'Rajasthan',
  'Gujarat',
  'Madhya Pradesh',
  'Tamil Nadu',
  'Telangana',
  'Andhra Pradesh',
  'Punjab',
  'Haryana',
  'Kerala',
  'Odisha',
  'Assam',
  'Uttarakhand',
  'Chhattisgarh',
  'Himachal Pradesh',
  'Goa',
  'Jammu & Kashmir',
  'Other / Global'
];

export const BazaarAuthModal: React.FC<BazaarAuthModalProps> = ({
  isOpen,
  onClose,
  user,
  isAuthenticated,
  initialTab,
  redirectNotice = null,
  onLoginSuccess,
  onUpdateProfile,
  onLogout,
  onSwitchAccount,
  selectedCurrency = 'INR',
  onCurrencyChange,
  deliveryAddress
}) => {
  // Navigation Tabs: 'profile' | 'auth' | 'settings'
  const [activeTab, setActiveTab] = useState<'profile' | 'auth' | 'settings'>(
    initialTab || (isAuthenticated === false ? 'auth' : 'profile')
  );

  useEffect(() => {
    setSuccessMessage(null);
    setErrorMessage(null);
  }, [isOpen]);

  useEffect(() => {
    if (isAuthenticated) {
      setSuccessMessage(null);
    }
    if (isOpen) {
      if (initialTab) {
        setActiveTab(initialTab);
      } else if (isAuthenticated === false) {
        setActiveTab('auth');
      }
    }
  }, [isOpen, initialTab, isAuthenticated]);

  // Profile Form State (User requested: Name, Phone, Email, City, State, Gender)
  const sanitizeName = (n?: string) => {
    if (!n) return '';
    return n.trim();
  };
  const sanitizeEmail = (e?: string) => sanitizeUserEmail(e);

  const [name, setName] = useState(user.name ? sanitizeName(user.name) : (deliveryAddress?.name && deliveryAddress.name !== 'Customer' ? deliveryAddress.name : ''));
  const [phone, setPhone] = useState(() => {
    const p = user.phone || deliveryAddress?.phone || '';
    return p !== '9876543210' ? p : '';
  });
  const [email, setEmail] = useState(sanitizeEmail(user.email));
  const [city, setCity] = useState(() => {
    const c = user.city || deliveryAddress?.city || '';
    return c !== 'Jamshedpur' ? c : '';
  });
  const [state, setState] = useState(() => {
    const s = user.state || deliveryAddress?.state || '';
    return s !== 'Jharkhand' ? s : '';
  });
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | 'Prefer not to say'>(
    user.gender || 'Male'
  );
  const [addressLine, setAddressLine] = useState(() => {
    const a = user.addressLine || deliveryAddress?.addressLine || '';
    return !a.includes('Main Road, Sakchi') ? a : '';
  });
  const [pincode, setPincode] = useState(() => {
    const pin = user.pincode || deliveryAddress?.pincode || '';
    return pin !== '831001' ? pin : '';
  });
  const [selectedCountry, setSelectedCountry] = useState(
    WORLDWIDE_COUNTRIES.find(c => c.name.toLowerCase() === (user.country || deliveryAddress?.country || 'India').toLowerCase()) || WORLDWIDE_COUNTRIES[0]
  );

  // Auth Methods State
  const [authMethod, setAuthMethod] = useState<'google' | 'email' | 'phone'>('google');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Phone Form State
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpToken, setOtpToken] = useState('');
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);

  // Email Form State
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');

  // Sync state whenever user or deliveryAddress changes
  useEffect(() => {
    const cleanUserName = sanitizeName(user?.name);
    const isGuestPlaceholderName =
      !cleanUserName ||
      cleanUserName === 'Guest Customer' ||
      cleanUserName === 'Guest User' ||
      cleanUserName === 'Customer';

    if (user && !isGuestPlaceholderName && user.id && user.id !== 'CUST-GUEST' && user.id !== 'CUST-NEW') {
      setName(cleanUserName);
    } else if (!user?.id || user.id === 'CUST-GUEST' || user.id === 'CUST-NEW') {
      setName('');
    }
    setEmail(sanitizeUserEmail(user?.email));
    if (user?.phone && user.phone !== '9876543210') {
      setPhone(user.phone);
    } else if (!user?.id) {
      setPhone('');
    }
    if (user?.city && user.city !== 'Jamshedpur') setCity(user.city);
    else if (!user?.id) setCity('');
    if (user?.state && user.state !== 'Jharkhand') setState(user.state);
    if (user?.gender) setGender(user.gender);
    if (user?.addressLine && !user.addressLine.includes('Main Road, Sakchi')) setAddressLine(user.addressLine);
    else if (!user?.id) setAddressLine('');
    if (user?.pincode && user.pincode !== '831001') setPincode(user.pincode);
    else if (!user?.id) setPincode('');

    if (deliveryAddress && user?.id) {
      if (!city && deliveryAddress.city && deliveryAddress.city !== 'Jamshedpur') setCity(deliveryAddress.city);
      if (!state && deliveryAddress.state && deliveryAddress.state !== 'Jharkhand') setState(deliveryAddress.state);
      if (!addressLine && deliveryAddress.addressLine && !deliveryAddress.addressLine.includes('Main Road, Sakchi')) setAddressLine(deliveryAddress.addressLine);
      if (!pincode && deliveryAddress.pincode && deliveryAddress.pincode !== '831001') setPincode(deliveryAddress.pincode);
      if (!phone && deliveryAddress.phone && deliveryAddress.phone !== '9876543210') setPhone(deliveryAddress.phone);
    }
  }, [user, deliveryAddress, isOpen]);

  if (!isOpen) return null;

  // Authoritative login status check (prevents guest/empty placeholders from ever appearing as logged in)
  const hasAuthenticatedIdentity = Boolean(
    (user.id &&
      user.id !== 'CUST-NEW' &&
      user.id !== 'CUST-GUEST' &&
      user.id !== 'CUST-SHOPPER' &&
      !user.id.startsWith('usr_luz_pro')) ||
    isRealAuthenticatedFirebaseUser(auth.currentUser)
  );
  const isLoggedIn = isAuthenticated !== undefined
    ? Boolean(isAuthenticated && hasAuthenticatedIdentity)
    : Boolean(
        hasAuthenticatedIdentity &&
        (
          (user.phone && user.phone.replace(/\D/g, '').length >= 8 && user.phone !== '9876543210') ||
          Boolean(sanitizeUserEmail(user.email)) ||
          (user.name && user.name !== 'Customer' && user.name !== 'Guest Customer') ||
          user.isVerified
        )
      );

  // Never show the "User Profile & Account" / "Customer Profile" shell when logged out — show Luz Bazaar Marketing login directly
  if (!isLoggedIn) {
    return (
      <BazaarMarketingAuth
        isEntranceGateway={true}
        onClose={onClose}
        onLoginSuccess={onLoginSuccess}
        redirectNotice={redirectNotice}
        selectedCurrency={selectedCurrency}
      />
    );
  }

  // Handle Saving Profile (Name, Phone, Email, City, State, Gender, Address, Pincode)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    const cleanDigits = phone.replace(/\D/g, '');
    if (cleanDigits.length < 8) {
      setErrorMessage('Please enter a valid phone number (minimum 8-10 digits).');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const formattedPhone = phone.trim().startsWith('+') ? phone.trim() : (cleanDigits.length === 10 ? `+91 ${cleanDigits}` : `+${cleanDigits}`);
    const firebaseUid = auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : '';
    const customerId = firebaseUid || (
      user.id && user.id !== 'CUST-NEW' && user.id !== 'CUST-GUEST' && user.id !== 'CUST-SHOPPER' && !user.id.startsWith('usr_luz_pro')
        ? user.id
        : `CUST-${cleanDigits.slice(-10)}`
    );

    const updatedProfile: Partial<UserProfile> = {
      id: customerId,
      name: name.trim(),
      phone: formattedPhone,
      email: email.trim(),
      city: city.trim(),
      state: state.trim(),
      gender,
      addressLine: addressLine.trim(),
      pincode: pincode.trim(),
      country: selectedCountry.name,
      isVerified: true
    };

    // Save strictly to local storage
    const addressToPersist = {
      name: updatedProfile.name,
      phone: formattedPhone,
      country: selectedCountry.name,
      addressLine: addressLine.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim()
    };
    localStorage.setItem('luz_delivery_address', JSON.stringify(addressToPersist));
    localStorage.setItem('luz_user_custom_address', 'true');

    try {
      // 1. Update in local/parent state
      if (onUpdateProfile) {
        onUpdateProfile(updatedProfile);
      } else {
        onLoginSuccess(updatedProfile);
      }

      // 2. Persist to Firestore only if authenticated as a real Firebase user
      const currentUid = isRealAuthenticatedFirebaseUser(auth.currentUser) ? auth.currentUser!.uid : customerId;
      if (currentUid) {
        await saveUserProfileToFirestore(currentUid, {
          name: updatedProfile.name || 'Shopper',
          email: updatedProfile.email || '',
          phone: formattedPhone,
          country: updatedProfile.country || 'India',
          currency: selectedCurrency,
          city: updatedProfile.city,
          state: updatedProfile.state,
          gender: updatedProfile.gender,
          addressLine: updatedProfile.addressLine,
          pincode: updatedProfile.pincode,
          avatar: user.avatar,
          rewardPoints: 200
        });
      }

      setSuccessMessage(`✓ Profile saved! Customer ID: ${customerId} | Phone: ${formattedPhone}`);
      setTimeout(() => {
        setSuccessMessage(null);
      }, 3500);
    } catch (err: any) {
      console.warn('Profile save note:', err);
      setSuccessMessage(`✓ Profile details saved locally! ID: ${customerId}`);
      setTimeout(() => {
        setSuccessMessage(null);
      }, 3000);
    } finally {
      setIsLoading(false);
    }
  };

  // Real Google Sign In Flow
  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    let redirectingStarted = false;
    try {
      const fbUser = await signInWithGoogle({
        onPopupBlocked: (notice) => {
          redirectingStarted = true;
          setErrorMessage(notice);
        }
      });
      if (fbUser) {
        const updatedData: Partial<UserProfile> = {
          id: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || name || 'Shopper',
          email: fbUser.email || email,
          phone: fbUser.phoneNumber || phone,
          avatar: fbUser.photoURL || user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
          isVerified: true,
          city,
          state,
          gender
        };

        await saveUserProfileToFirestore(fbUser.uid, {
          name: updatedData.name || 'Shopper',
          email: updatedData.email || '',
          phone: updatedData.phone || '',
          country: selectedCountry.name,
          currency: selectedCurrency,
          city,
          state,
          gender,
          avatar: updatedData.avatar,
          rewardPoints: 250,
        });

        onLoginSuccess(updatedData);
        setSuccessMessage(`Signed in as ${fbUser.displayName || fbUser.email}! Synced to Firestore.`);
        setTimeout(() => {
          onClose();
        }, 1200);
      }
    } catch (error: any) {
      console.warn('Google Sign In Note:', error?.message || error);
      setErrorMessage(error.message || 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.');
    } finally {
      if (!redirectingStarted || (typeof window !== 'undefined' && window.self !== window.top)) {
        setIsLoading(false);
      }
    }
  };

  // Email / Password Auth Flow
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail || !password) {
      setErrorMessage('Please fill in both email and password.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      let fbUser;
      if (isSignUp) {
        const dupCheck = await checkAccountExistsInDatabase({ email: authEmail });
        if (dupCheck.emailExists) {
          setIsSignUp(false);
          setPassword('');
          setErrorMessage('Account already exists. Please login instead.');
          return;
        }
        fbUser = await signUpWithEmail(authEmail, password, authFullName || name || authEmail.split('@')[0]);
      } else {
        fbUser = await loginWithEmail(authEmail, password);
      }

      if (fbUser) {
        const cleanPhone = (phone || '').replace(/\D/g, '');
        const formattedPhone = cleanPhone ? (cleanPhone.length === 10 ? `+91 ${cleanPhone}` : `+${cleanPhone}`) : '';
        const customerId = fbUser.uid;
        const customerName = fbUser.displayName || authFullName || (name && name !== 'Customer' ? name : authEmail.split('@')[0]);

        const updatedData: Partial<UserProfile> = {
          id: customerId,
          name: customerName,
          email: fbUser.email || authEmail,
          phone: formattedPhone,
          city,
          state,
          gender,
          addressLine,
          pincode,
          isVerified: true,
        };

        // Persist to local storage immediately
        if (addressLine || city) {
          const addressToSave = {
            name: customerName,
            phone: formattedPhone,
            country: selectedCountry.name,
            addressLine: addressLine || '',
            city: city || '',
            state: state || '',
            pincode: pincode || ''
          };
          localStorage.setItem('luz_delivery_address', JSON.stringify(addressToSave));
          localStorage.setItem('luz_user_custom_address', 'true');
        }

        try {
          await saveUserProfileToFirestore(fbUser.uid, {
            name: customerName,
            email: updatedData.email || authEmail,
            phone: formattedPhone,
            country: selectedCountry.name,
            currency: selectedCurrency,
            city,
            state,
            gender,
            addressLine,
            pincode,
            rewardPoints: 200,
          });
        } catch (fsErr) {
          console.warn('Firestore user save note:', fsErr);
        }

        onLoginSuccess(updatedData);
        setSuccessMessage(isSignUp ? `✓ Account created! Customer ID: ${customerId}` : `✓ Welcome back ${customerName}! Logged in successfully.`);
        setTimeout(() => {
          onClose();
        }, 1000);
      }
    } catch (error: any) {
      console.error('Email Auth Error:', error);
      let msg = error.message || 'Authentication failed.';
      if (
        error instanceof AlreadyRegisteredError ||
        error?.alreadyRegistered ||
        error.code === 'auth/email-already-in-use' ||
        /already exists|already registered/i.test(msg)
      ) {
        msg = 'Account already exists. Please login instead.';
        if (isSignUp) {
          setIsSignUp(false);
          setPassword('');
        }
      } else if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        msg = 'Invalid email or password.';
      } else if (error.code === 'auth/unauthorized-domain' || msg.includes('Vercel Domain Notice')) {
        msg = 'Vercel Domain Notice: Please add your Vercel URL to Firebase Console > Authentication > Settings > Authorized Domains.';
      }
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Phone OTP Flow via Real Fast2SMS Gateway
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const targetPhone = phone || phoneNumber;
    const cleanDigits = targetPhone.replace(/\D/g, '').slice(-10);
    if (cleanDigits.length < 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      if (isSignUp) {
        const dupCheck = await checkAccountExistsInDatabase({ phone: cleanDigits });
        if (dupCheck.phoneExists) {
          setIsSignUp(false);
          setErrorMessage('Account already exists. Please login instead.');
          return;
        }
      }
      let data: any = null;
      let isSuccess = false;
      let gatewayError = '';
      let shouldTrySecondary = false;

      // Primary: /api/send-otp
      try {
        const res = await fetch('/api/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ numbers: cleanDigits, phone: cleanDigits, reason: 'Profile Phone Verification' })
        });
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
          gatewayError = data?.error || data?.fast2smsNotice || 'Unable to dispatch SMS OTP.';
        }
      } catch {
        shouldTrySecondary = true;
      }

      // Secondary route alias only when primary route is unavailable (404/405/network)
      if (!isSuccess && shouldTrySecondary) {
        try {
          const res2 = await fetch('/api/sms/send-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ numbers: cleanDigits, phone: cleanDigits, reason: 'Profile Phone Verification' })
          });
          try {
            data = await res2.json();
          } catch {
            data = null;
          }
          if (res2.ok && data && data.success && data.otpToken) {
            isSuccess = true;
          } else {
            gatewayError = data?.error || data?.fast2smsNotice || gatewayError || 'Unable to dispatch SMS OTP.';
          }
        } catch {
          gatewayError = gatewayError || 'Could not reach SMS OTP server.';
        }
      }

      if (!isSuccess || !data?.otpToken) {
        setOtpStep(false);
        setOtpToken('');
        const rawErr =
          gatewayError ||
          data?.error ||
          data?.fast2smsNotice ||
          'SMS OTP could not be sent. Please try again.';
        setErrorMessage(String(rawErr).replace(/fast\s*2?\s*sms/gi, 'SMS'));
        return;
      }

      setOtpToken(String(data.otpToken));
      setOtpStep(true);
      setOtpCode(['', '', '', '', '', '']);
      setSuccessMessage(`✓ Real SMS OTP dispatched to +91 ${cleanDigits}. Enter the exact 6-digit code below.`);
    } catch (e: any) {
      setOtpStep(false);
      setOtpToken('');
      setErrorMessage('Could not connect to SMS Gateway: ' + (e.message || 'Network error'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);

    const targetPhone = phone || phoneNumber;
    const cleanDigits = targetPhone.replace(/\D/g, '').slice(-10);
    const enteredOtp = otpCode.join('').trim();

    if (cleanDigits.length < 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!otpStep || !otpToken) {
      setErrorMessage('Please request an SMS OTP first.');
      return;
    }
    if (!/^\d{6}$/.test(enteredOtp)) {
      setErrorMessage('Please enter the exact 6-digit OTP code sent to your phone.');
      return;
    }

    setIsLoading(true);
    let serverSessionToken = '';
    try {
      let isVerified = false;
      let verifyErrorMsg = '';
      let verifyStatus = 0;
      let shouldTrySecondary = false;

      // 1. Primary check
      try {
        const verifyRes = await fetch('/api/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ numbers: cleanDigits, phone: cleanDigits, otp: enteredOtp, otpToken })
        });
        verifyStatus = verifyRes.status;
        let verifyData: any = null;
        try {
          verifyData = await verifyRes.json();
        } catch {
          verifyData = null;
        }
        if (verifyRes.ok && verifyData && verifyData.verified === true && verifyData.sessionToken) {
          isVerified = true;
          serverSessionToken = verifyData.sessionToken;
        } else if (verifyRes.status === 404 || verifyRes.status === 405) {
          shouldTrySecondary = true;
        } else {
          verifyErrorMsg = verifyData?.error || 'Incorrect OTP code. Please enter the exact code sent to your phone.';
        }
      } catch {
        shouldTrySecondary = true;
      }

      // 2. Secondary check ONLY when primary route is missing (404/405/network)
      if (!isVerified && shouldTrySecondary) {
        try {
          const verifyRes2 = await fetch('/api/sms/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ numbers: cleanDigits, phone: cleanDigits, otp: enteredOtp, otpToken })
          });
          verifyStatus = verifyRes2.status;
          let verifyData2: any = null;
          try {
            verifyData2 = await verifyRes2.json();
          } catch {
            verifyData2 = null;
          }
          if (verifyRes2.ok && verifyData2 && verifyData2.verified === true && verifyData2.sessionToken) {
            isVerified = true;
            serverSessionToken = verifyData2.sessionToken;
          } else {
            verifyErrorMsg = verifyData2?.error || verifyErrorMsg || 'Incorrect OTP code. Please enter the exact code sent to your phone.';
          }
        } catch {
          verifyErrorMsg = verifyErrorMsg || 'Unable to verify OTP with server.';
        }
      }

      if (!isVerified || !serverSessionToken) {
        if (verifyStatus === 401 || verifyStatus === 404 || verifyStatus === 410 || verifyStatus === 429) {
          setOtpStep(false);
          setOtpToken('');
        }
        setErrorMessage(verifyErrorMsg || 'Invalid or expired OTP code. Please enter the exact code sent to your phone.');
        setIsLoading(false);
        return;
      }
      setOtpToken('');
      setOtpStep(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'OTP verification failed. Please try again.');
      setIsLoading(false);
      return;
    }
    const formattedPhone = cleanDigits.length === 10 ? `+91 ${cleanDigits}` : `${selectedCountry.dial} ${cleanDigits}`;
    const customerId = `CUST-${cleanDigits.slice(-10)}`;
    const customerName = name && name !== 'Customer' ? name : (authFullName || `Customer ${cleanDigits.slice(-4)}`);

    const updatedData: Partial<UserProfile> = {
      id: customerId,
      name: customerName,
      phone: formattedPhone,
      email: sanitizeUserEmail(email),
      isVerified: true,
      city,
      state,
      gender,
      addressLine,
      pincode
    };

    // Save actual user address to local storage
    const addressToSave = {
      name: customerName,
      phone: formattedPhone,
      country: selectedCountry.name,
      addressLine: addressLine || '',
      city: city || '',
      state: state || '',
      pincode: pincode || ''
    };
    localStorage.setItem('luz_delivery_address', JSON.stringify(addressToSave));
    localStorage.setItem('luz_user_custom_address', 'true');

    try {
      let fbUser;
      try {
        fbUser = await loginWithPhone(cleanDigits, customerName);
      } catch (err) {
        console.warn('Firebase phone auth fallback:', err);
      }

      const uid = fbUser?.uid || customerId;
      if (serverSessionToken) {
        persistCustomerSessionToken({
          uid,
          email: fbUser?.email || updatedData.email || '',
          displayName: customerName,
          phone: formattedPhone,
          provider: 'phone_otp',
          sessionToken: serverSessionToken
        });
      }
      const syncedUserData: Partial<UserProfile> = {
        ...updatedData,
        id: uid,
        email: fbUser?.email || updatedData.email,
      };
      try {
        await saveUserProfileToFirestore(uid, {
          name: customerName,
          email: syncedUserData.email || updatedData.email || '',
          phone: formattedPhone,
          country: selectedCountry.name,
          currency: selectedCurrency,
          city,
          state,
          gender,
          addressLine,
          pincode,
          rewardPoints: 200
        });
      } catch (fsErr) {
        console.warn('Firestore profile save note:', fsErr);
      }

      onLoginSuccess(syncedUserData);
      setSuccessMessage(`✓ Phone verified! Logged in as ${customerName}`);
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error('Phone login error:', err);
      onLoginSuccess(updatedData);
      setSuccessMessage(`✓ Phone verified! Logged in as ${customerName}`);
      setTimeout(() => {
        onClose();
      }, 1000);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Logout — close modal immediately and clear auth/user state cleanly
  const handleLogoutClick = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    onClose();
    onLogout();
    try {
      await logOut();
    } catch {
      // Ignore signOut errors; local state is already cleared
    }
  };

  const hasCustomAvatar = Boolean(
    user.avatar && !user.avatar.includes('photo-1534528741775')
  );
  const avatarInitials = (name || user.name || 'Customer')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'U';

  return (
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center p-0 sm:p-4 bg-white sm:bg-slate-900/60 sm:backdrop-blur-xs overflow-hidden">
      <div
        className={`bg-white w-full h-[100dvh] sm:h-[92dvh] sm:max-h-[92dvh] overflow-hidden overscroll-contain ${
          !isLoggedIn && activeTab === 'auth'
            ? 'sm:max-w-4xl'
            : 'sm:max-w-4xl lg:max-w-5xl'
        } rounded-none sm:rounded-2xl sm:shadow-2xl border-0 sm:border sm:border-slate-200 flex flex-col`}
      >
        
        {/* Top Header - Full Width with Prominent Back & Close Controls */}
        <div
          className="px-4 py-3 text-white flex items-center justify-between gap-2 shrink-0 shadow-sm border-b border-sky-300/40"
          style={{
            background: 'linear-gradient(110deg, #083D6B 0%, #0369A1 52%, #0EA5E9 100%)'
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -ml-1 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
              title="Back"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 text-white" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white truncate">
                  {isLoggedIn ? 'User Profile & Account' : 'Sign In / Create Account'}
                </span>
                {isLoggedIn && (
                  <span className="bg-[#FFE64D] text-[#083D6B] text-[9px] font-black px-2 py-0.5 rounded-full uppercase shrink-0">
                    Verified
                  </span>
                )}
              </div>
              <p className="text-[11px] text-sky-100 truncate">
                {isLoggedIn ? `${name || user.name || 'Customer'} • ${city || 'India'}` : 'Sign in to place orders & track deliveries'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 text-white flex items-center justify-center cursor-pointer transition-all shadow-xs"
              title="Close Profile"
              aria-label="Close Profile"
            >
              <X className="w-4 h-4 stroke-[2.5] text-white" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Full-Width Proportional Bar — Zero Clipping or Ellipsis) */}
        <div className="px-2.5 sm:px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex items-stretch gap-1.5 sm:gap-2 shrink-0">
          {isLoggedIn && (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`flex-1 min-w-0 px-2 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
                activeTab === 'profile'
                  ? 'bg-gradient-to-r from-[#0369A1] to-[#0284C7] text-white shadow-xs font-extrabold border border-[#0284C7]'
                  : 'bg-white text-slate-800 border border-slate-200 hover:bg-sky-50'
              }`}
            >
              <User className={`w-3.5 h-3.5 shrink-0 stroke-[2.2] ${activeTab === 'profile' ? 'text-white' : 'text-[#0369A1]'}`} />
              <span>My Profile</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('auth')}
            className={`flex-[1.45] min-w-0 px-2 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
              activeTab === 'auth'
                ? 'bg-gradient-to-r from-[#0369A1] to-[#0284C7] text-white shadow-xs font-extrabold border border-[#0284C7]'
                : 'bg-white text-slate-800 border border-slate-200 hover:bg-sky-50'
            }`}
          >
            <ShieldCheck className={`w-4 h-4 shrink-0 stroke-[2.2] ${activeTab === 'auth' ? 'text-[#FFE64D]' : 'text-[#0369A1]'}`} />
            <span>Login / Security</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex-1 min-w-0 px-2 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
              activeTab === 'settings'
                ? 'bg-gradient-to-r from-[#0369A1] to-[#0284C7] text-white shadow-xs font-extrabold border border-[#0284C7]'
                : 'bg-white text-slate-800 border border-slate-200 hover:bg-sky-50'
            }`}
          >
            <Globe className={`w-3.5 h-3.5 shrink-0 stroke-[2.2] ${activeTab === 'settings' ? 'text-white' : 'text-[#0369A1]'}`} />
            <span>Currency</span>
          </button>
        </div>

        {/* Status Alerts */}
        {errorMessage && (
          <div className="mx-3.5 sm:mx-5 mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-2 shrink-0">
            <span>{errorMessage}</span>
            <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-500 hover:text-rose-700 shrink-0 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {successMessage && (
          <div className="mx-3.5 sm:mx-5 mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Full-Height Scrollable Content Area */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 bg-slate-50/40">
          
          {/* ================= TAB 1: MY PROFILE ================= */}
          {activeTab === 'profile' && isLoggedIn && (
            <form onSubmit={handleSaveProfile} className="space-y-4 animate-fadeIn max-w-3xl mx-auto">
              
              {/* Profile Card Header with Avatar */}
              <div className="bg-gradient-to-br from-sky-50 via-white to-amber-50/70 p-4 rounded-2xl border border-sky-200/80 flex items-start sm:items-center gap-3.5 shadow-2xs">
                <div className="relative shrink-0">
                  {hasCustomAvatar ? (
                    <img 
                      src={user.avatar} 
                      alt={name} 
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-sky-500 shadow-xs"
                    />
                  ) : (
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-lg border-2 border-[#FFE64D] shadow-xs text-white"
                      style={{ background: 'linear-gradient(135deg, #083D6B 0%, #0EA5E9 100%)' }}
                    >
                      {avatarInitials}
                    </div>
                  )}
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold border-2 border-white shadow-2xs">
                    ✓
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-base text-slate-900">
                      {name || 'Customer Profile'}
                    </h3>
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-700" />
                      {isLoggedIn ? 'Verified Customer' : 'Customer Account'}
                    </span>
                  </div>

                  {/* Phone */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {phone ? (
                      <span className="bg-sky-100/80 border border-sky-200 text-[#083D6B] px-2 py-0.5 rounded-md font-extrabold text-[10px] flex items-center gap-1">
                        <Phone className="w-2.5 h-2.5 text-[#0369A1]" />
                        <span>{phone.startsWith('+') ? phone : `+91 ${phone.replace(/\D/g, '').slice(-10)}`}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium">
                        Enter Phone Below
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-700 break-all">
                    {email && !/@luzbazaar\.com$/i.test(email) ? email : 'No email linked'}
                  </p>
                  <p className="text-[11px] text-slate-600 font-medium flex items-start gap-1 leading-snug">
                    <MapPin className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {addressLine ? `${addressLine}, ${city || ''} ${pincode ? '- ' + pincode : ''}` : (city ? `${city}, ${state}` : 'No address saved (Enter below)')}
                    </span>
                  </p>
                </div>
              </div>

              {/* Form Grid: User Name, Phone, Email, City, State, Gender */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#0369A1]" />
                    <span>Personal Profile Information</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">All items saved to your account</span>
                </div>

                {/* 1. User Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    User Full Name *
                  </label>
                  <div className="relative">
                    <input 
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter customer full name"
                      className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium"
                      required
                    />
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* 2. Phone Number & 3. Email Address */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Phone Number (Customer ID) *
                    </label>
                    <div className="relative">
                      <input 
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ''))}
                        placeholder="Enter 10-digit mobile number"
                        className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium"
                        required
                      />
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <input 
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email address"
                        className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium"
                      />
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>
                </div>

                {/* 4. Gender */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Gender:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { val: 'Male', label: '👨 Male' },
                      { val: 'Female', label: '👩 Female' },
                      { val: 'Other', label: '⚧️ Other' },
                      { val: 'Prefer not to say', label: '🔒 Private' }
                    ].map((g) => (
                      <button
                        key={g.val}
                        type="button"
                        onClick={() => setGender(g.val as any)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                          gender === g.val
                            ? 'bg-sky-50 border-[#0369A1] text-[#083D6B] shadow-2xs font-extrabold ring-1 ring-[#0284C7]'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. City & 6. State */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      City *
                    </label>
                    <div className="relative">
                      <input 
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Jamshedpur / Patna / Delhi"
                        className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium"
                        required
                      />
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      State *
                    </label>
                    <div className="relative">
                      <select
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium cursor-pointer"
                        required
                      >
                        <option value="">Select State</option>
                        {POPULAR_STATES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* 7. Address & 8. PIN Code */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Full Delivery Address
                    </label>
                    <div className="relative">
                      <input 
                        type="text"
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        placeholder="House / Flat No., Street, Landmark"
                        className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium"
                      />
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      PIN Code
                    </label>
                    <input 
                      type="text"
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                      placeholder="e.g. 831001"
                      className="w-full px-3 py-2.5 text-xs sm:text-sm text-slate-900 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0284C7] focus:bg-white transition-all font-medium text-center tracking-widest font-mono"
                    />
                  </div>
                </div>

              </div>

              {/* Action Buttons: Save & Back */}
              <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 bg-[#0369A1] hover:bg-[#0284C7] active:scale-98 text-white text-xs sm:text-sm font-extrabold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 border border-[#FFE64D]/50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save Profile Details</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 px-5 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer border border-slate-300 text-center"
                >
                  Continue Shopping
                </button>
              </div>

            </form>
          )}

          {/* ================= TAB 2: AUTHENTICATION / SIGN IN ================= */}
          {activeTab === 'auth' && (
            <div className="space-y-4 animate-fadeIn max-w-3xl mx-auto">
              {isLoggedIn ? (
                <div className="space-y-4">
                  <div className="relative overflow-hidden p-4 sm:p-5 bg-gradient-to-br from-[#EFF8FF] via-[#F8FCFF] to-[#FEFCE8] border border-[#BAE6FD] rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#38BDF8] via-[#FFE64D] to-[#0284C7]"
                    />
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E0F2FE] via-[#BAE6FD]/70 to-[#FEF08A]/90 border border-[#7DD3FC] flex items-center justify-center shrink-0 shadow-2xs">
                        <ShieldCheck className="w-5 h-5 text-[#0369A1] stroke-[2.2]" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <span className="font-extrabold text-[#083D6B] text-sm sm:text-base block truncate">
                          Logged In as {user.name}
                        </span>
                        <span className="text-[#0369A1] text-xs font-semibold break-all block">
                          {user.email || user.phone}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      disabled={isLoading}
                      className="self-start sm:self-center px-3.5 py-2 bg-white hover:bg-rose-50 text-rose-600 hover:text-rose-700 border border-[#BAE6FD] hover:border-rose-300 rounded-xl font-bold text-xs cursor-pointer shadow-2xs transition-all flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 bg-gradient-to-b from-white to-[#F7FBFF] border border-[#BAE6FD]/80 rounded-2xl text-center space-y-2.5 shadow-2xs">
                    <p className="text-xs text-slate-600 font-medium">Want to sign in with a different account or register a new one?</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (onSwitchAccount) {
                          onSwitchAccount();
                        } else {
                          void handleLogoutClick();
                        }
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-[#0369A1] to-[#0284C7] hover:brightness-105 text-white rounded-xl text-xs font-bold shadow-xs border border-[#FFE64D]/60 cursor-pointer transition-all"
                    >
                      Open Luz Bazaar Sign In / Sign Up
                    </button>
                  </div>
                </div>
              ) : (
                <BazaarMarketingAuth
                  embedded={true}
                  onClose={onClose}
                  redirectNotice={redirectNotice}
                  selectedCurrency={selectedCurrency}
                  onLoginSuccess={(updated) => {
                    setSuccessMessage(null);
                    setErrorMessage(null);
                    onLoginSuccess(updated);
                    setActiveTab('profile');
                  }}
                />
              )}
            </div>
          )}

          {/* ================= TAB 3: CURRENCY SETTINGS ================= */}
          {activeTab === 'settings' && (
            <div className="space-y-4 animate-fadeIn max-w-3xl mx-auto">
              {/* Currency Preference Selector */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3 shadow-2xs">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#0369A1]" />
                  <span>Preferred Global Shopping Currency:</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(Object.keys(CURRENCY_CONFIGS) as SupportedCurrency[]).map((c) => {
                    const cfg = CURRENCY_CONFIGS[c];
                    const active = selectedCurrency === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onCurrencyChange?.(c)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
                          active 
                            ? 'bg-[#0369A1] text-white border-[#0284C7] shadow-xs ring-2 ring-sky-500/20' 
                            : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        <span>{cfg.flag}</span>
                        <span>{cfg.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Logout Button */}
              {isLoggedIn && (
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                  <span>Log Out of this Device</span>
                </button>
              )}

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
