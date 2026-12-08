import React, { useState, useEffect } from 'react';
import { X, MapPin, Check, Globe, ShieldCheck, Navigation, Loader2 } from 'lucide-react';
import { auth, isRealAuthenticatedFirebaseUser } from '../../firebase';
import { saveUserAddressToFirestore } from '../../utils/firestoreShopping';
import { getExactLiveGpsLocation, lookupIndiaPostPincode } from '../../utils/locationService';

export interface WorldwideAddress {
  id?: string;
  name: string;
  phone: string;
  country: string;
  houseFlatBuilding?: string;
  areaStreet?: string;
  landmark?: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
}

interface BazaarAddressModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAddress: WorldwideAddress;
  onSaveAddress: (address: WorldwideAddress) => void;
  userId?: string;
}

const GLOBAL_COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳', dial: '+91', zipLabel: 'PIN Code (6 digits)' },
  { code: 'US', name: 'United States', flag: '🇺🇸', dial: '+1', zipLabel: 'ZIP / Postal Code' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', dial: '+44', zipLabel: 'Postcode' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', dial: '+971', zipLabel: 'Makani / Postal Code' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', dial: '+1', zipLabel: 'Postal Code' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', dial: '+61', zipLabel: 'Postcode' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', dial: '+49', zipLabel: 'Postleitzahl (PLZ)' },
  { code: 'FR', name: 'France', flag: '🇫🇷', dial: '+33', zipLabel: 'Code Postal' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', dial: '+65', zipLabel: 'Postal Code' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', dial: '+81', zipLabel: 'Postal Code' },
];

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir',
  'Chandigarh', 'Ladakh'
];

export const BazaarAddressModal: React.FC<BazaarAddressModalProps> = ({
  isOpen,
  onClose,
  currentAddress,
  onSaveAddress,
  userId
}) => {
  const [name, setName] = useState(currentAddress.name && currentAddress.name !== 'User' && currentAddress.name !== 'Customer' ? currentAddress.name : '');
  const [phone, setPhone] = useState(currentAddress.phone && currentAddress.phone !== '9876543210' ? currentAddress.phone : '');
  const [country, setCountry] = useState(currentAddress.country || 'India');
  const [houseFlatBuilding, setHouseFlatBuilding] = useState(currentAddress.houseFlatBuilding || '');
  const [areaStreet, setAreaStreet] = useState(currentAddress.areaStreet || '');
  const [landmark, setLandmark] = useState(currentAddress.landmark || '');
  const [addressLine, setAddressLine] = useState(currentAddress.addressLine && !currentAddress.addressLine.includes('Main Bazar Road') ? currentAddress.addressLine : '');
  const [city, setCity] = useState(currentAddress.city && currentAddress.city !== 'Patna' ? currentAddress.city : '');
  const [state, setState] = useState(currentAddress.state && currentAddress.state !== 'Bihar' ? currentAddress.state : '');
  const [pincode, setPincode] = useState(currentAddress.pincode && currentAddress.pincode !== '832108' ? currentAddress.pincode : '');
  
  const [isLocating, setIsLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(currentAddress.name && currentAddress.name !== 'User' && currentAddress.name !== 'Customer' ? currentAddress.name : '');
      setPhone(currentAddress.phone && currentAddress.phone !== '9876543210' ? currentAddress.phone : '');
      setCountry(currentAddress.country || 'India');
      setHouseFlatBuilding(currentAddress.houseFlatBuilding || '');
      setAreaStreet(currentAddress.areaStreet || '');
      setLandmark(currentAddress.landmark || '');
      setAddressLine(currentAddress.addressLine && !currentAddress.addressLine.includes('Main Bazar Road') ? currentAddress.addressLine : '');
      setCity(currentAddress.city && currentAddress.city !== 'Patna' ? currentAddress.city : '');
      setState(currentAddress.state && currentAddress.state !== 'Bihar' ? currentAddress.state : '');
      setPincode(currentAddress.pincode && currentAddress.pincode !== '832108' ? currentAddress.pincode : '');
      setValidationError(null);
      setLocationStatus(null);
    }
  }, [currentAddress, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentCountryObj = GLOBAL_COUNTRIES.find(c => c.name.toLowerCase() === country.toLowerCase()) || GLOBAL_COUNTRIES[0];

  // Auto-detect location & Near Me option
  const handleDetectLocation = async () => {
    setIsLocating(true);
    setLocationStatus('📡 Connecting to mobile GPS satellites...');

    try {
      const result = await getExactLiveGpsLocation({ timeoutMs: 15000 });
      if (result) {
        if (result.city) setCity(result.city);
        if (result.state) setState(result.state);
        if (result.pincode) setPincode(result.pincode);
        if (result.area && !areaStreet) setAreaStreet(result.area);
        if (result.landmark && !landmark) setLandmark(result.landmark);
        if (result.houseFlatBuilding && !houseFlatBuilding) setHouseFlatBuilding(result.houseFlatBuilding);

        setLocationStatus(`🎯 Live GPS Connected: ${[result.area, result.city, result.state].filter(Boolean).join(', ')} (${result.pincode || 'PIN'})`);
      } else {
        setLocationStatus('Location detected. Please review your address details.');
      }
    } catch (err: any) {
      if (err?.code === 1 || err?.message?.includes('denied')) {
        setLocationStatus('📍 Mobile Location OFF hai. Phone ka GPS ON karein aur Chrome me Location Allow karein.');
      } else {
        setLocationStatus('📍 GPS signal search ho raha hai. Phone ka GPS ON rakhein.');
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!pincode.trim()) {
      setValidationError('Please enter a valid postal/PIN code.');
      return;
    }
    if (!city.trim()) {
      setValidationError('Please enter city / town.');
      return;
    }
    if (!state.trim()) {
      setValidationError('Please select or enter state.');
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const formattedPhone = cleanPhone ? (cleanPhone.length === 10 ? `+91 ${cleanPhone}` : `+${cleanPhone}`) : phone.trim();

    // Compose cohesive full addressLine
    const fullStreetLine = [
      houseFlatBuilding.trim(),
      areaStreet.trim(),
      landmark.trim() ? `Near: ${landmark.trim()}` : ''
    ].filter(Boolean).join(', ') || addressLine.trim() || 'Residential Address';

    const savedAddr: WorldwideAddress = {
      id: currentAddress.id || `addr_${Date.now()}`,
      name: name.trim() || 'Customer',
      phone: formattedPhone,
      country,
      houseFlatBuilding: houseFlatBuilding.trim(),
      areaStreet: areaStreet.trim(),
      landmark: landmark.trim(),
      addressLine: fullStreetLine,
      city: city.trim(),
      state: state.trim() || 'State',
      pincode: pincode.trim()
    };

    setIsSaving(true);

    // Save to local storage
    localStorage.setItem('luz_delivery_address', JSON.stringify(savedAddr));
    localStorage.setItem('luz_user_custom_address', 'true');

    // Only enrich an already-authenticated user profile; never fabricate a phantom guest account
    try {
      const savedUserStr = localStorage.getItem('luz_marketing_user');
      if (savedUserStr) {
        const baseUser = JSON.parse(savedUserStr);
        const hasRealStoredUser = Boolean(
          baseUser?.id &&
          baseUser.id !== 'CUST-NEW' &&
          baseUser.id !== 'CUST-GUEST' &&
          baseUser.id !== 'CUST-SHOPPER' &&
          !String(baseUser.id).startsWith('usr_luz_pro') &&
          Boolean(baseUser.isVerified)
        );
        if (hasRealStoredUser) {
          localStorage.setItem(
            'luz_marketing_user',
            JSON.stringify({
              ...baseUser,
              name: name.trim() || baseUser.name || 'Customer',
              phone: formattedPhone || baseUser.phone,
              houseFlatBuilding: houseFlatBuilding.trim(),
              areaStreet: areaStreet.trim(),
              landmark: landmark.trim(),
              addressLine: fullStreetLine,
              city: city.trim(),
              state: state.trim(),
              pincode: pincode.trim(),
              country,
            })
          );
        }
      }
    } catch (e) {
      console.warn('Local storage user update error:', e);
    }

    const firebaseUid = isRealAuthenticatedFirebaseUser(auth.currentUser) ? auth.currentUser!.uid : '';
    const targetUid = firebaseUid || (userId && userId !== 'CUST-SHOPPER' && userId !== 'CUST-GUEST' && userId !== 'CUST-NEW' ? userId : '');
    if (firebaseUid && targetUid === firebaseUid) {
      try {
        await saveUserAddressToFirestore(firebaseUid, {
          id: savedAddr.id || `addr_${Date.now()}`,
          fullName: savedAddr.name,
          phone: formattedPhone || 'N/A',
          country,
          addressLine1: fullStreetLine,
          city: city.trim(),
          state: state.trim() || 'State',
          postalCode: pincode.trim(),
          isDefault: true,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('Firestore address save note:', err);
      }
    }
    setIsSaving(false);

    onSaveAddress(savedAddr);
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] sm:max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 animate-scaleUp">
        
        {/* Pinned Header with Always-Visible Cross (X) Button */}
        <div className="shrink-0 p-3.5 sm:p-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-gradient-to-r from-sky-50 via-white to-sky-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-100 flex items-center justify-center text-sky-700 shadow-xs shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-slate-900 truncate">Full Customer Delivery Address</h3>
              <p className="text-[11px] text-slate-500 font-medium truncate">House, Flat, Street, City, State, PIN &amp; Near Me</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close address modal"
            title="Close"
            className="w-10 h-10 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 hover:text-slate-900 flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-2xs"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {/* Near Me Quick Detect Bar */}
          <div className="px-4 sm:px-5 pt-3.5">
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={isLocating}
              className="w-full py-2.5 px-3 bg-pink-50 hover:bg-pink-100/80 text-pink-800 border border-pink-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-2xs"
            >
              {isLocating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-pink-700" />
                  <span>Locating with GPS (Near Me)...</span>
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4 text-pink-700" />
                  <span>📍 Auto-fill Near Me (Use Current GPS Location)</span>
                </>
              )}
            </button>
            {locationStatus && (
              <p className="text-[11px] text-pink-700 font-medium mt-1.5 px-1 flex items-center gap-1">
                <span>ℹ️</span> {locationStatus}
              </p>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3">
          {validationError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-xl">
              {validationError}
            </div>
          )}

          {/* Country Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-pink-700" />
              <span>Country / Territory</span>
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 bg-white font-semibold cursor-pointer shadow-2xs"
            >
              {GLOBAL_COUNTRIES.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.flag} {c.name} ({c.dial})
                </option>
              ))}
            </select>
          </div>

          {/* Customer Full Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Customer Full Name <span className="text-pink-600">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahul Sharma / Sarah Jenkins"
              required
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-semibold shadow-2xs"
            />
          </div>

          {/* Phone & PIN Code */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contact Phone <span className="text-pink-600">*</span>
              </label>
              <div className="flex rounded-xl border border-slate-300 overflow-hidden focus-within:border-pink-600 shadow-2xs">
                <span className="bg-slate-100 px-2 py-2 text-xs font-bold text-slate-600 border-r border-slate-200 flex items-center shrink-0">
                  {currentCountryObj.dial}
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d\s-]/g, ''))}
                  required
                  placeholder="10-digit number"
                  className="w-full px-2.5 py-2 text-xs focus:outline-none font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {currentCountryObj.zipLabel} <span className="text-pink-600">*</span>
              </label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.toUpperCase())}
                placeholder="e.g. 110001 / 832108"
                required
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-mono font-bold shadow-2xs"
              />
            </div>
          </div>

          {/* House / Flat / Building No. */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              House / Flat / Building / Floor No. <span className="text-pink-600">*</span>
            </label>
            <input
              type="text"
              value={houseFlatBuilding}
              onChange={(e) => setHouseFlatBuilding(e.target.value)}
              placeholder="e.g. Flat 402, Shivam Enclave, Tower B"
              required
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-medium shadow-2xs"
            />
          </div>

          {/* Road / Street / Area / Colony */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Road / Street / Area / Colony <span className="text-pink-600">*</span>
            </label>
            <input
              type="text"
              value={areaStreet}
              onChange={(e) => setAreaStreet(e.target.value)}
              placeholder="e.g. MG Road, Near Market Square"
              required
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-medium shadow-2xs"
            />
          </div>

          {/* Near Me / Landmark (Option) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
              <span>Near Me / Landmark (Option)</span>
              <span className="text-[10px] text-pink-600 font-bold uppercase">Helpful for delivery</span>
            </label>
            <input
              type="text"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="e.g. Near City Hospital / Opp. Petrol Pump / Metro Gate 3"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-medium shadow-2xs"
            />
          </div>

          {/* City and State completely separated */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                City / Town <span className="text-pink-600">*</span>
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Patna / Mumbai"
                required
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-bold shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                State / Province <span className="text-pink-600">*</span>
              </label>
              {country.toLowerCase() === 'india' ? (
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-bold bg-white cursor-pointer shadow-2xs"
                >
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="State / Region"
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-pink-600 font-bold shadow-2xs"
                />
              )}
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
            <span className="flex items-center gap-1.5 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Full details saved to your profile for 100% accurate parcel delivery</span>
            </span>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full mt-2 py-3 bg-pink-700 hover:bg-pink-800 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'Saving Address...' : 'Save & Confirm Full Address'}</span>
          </button>
          </form>
        </div>

      </div>
    </div>
  );
};
