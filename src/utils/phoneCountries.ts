import { SupportedCurrency } from './currency';

export interface PhoneCountryOption {
  code: string;
  name: string;
  flag: string;
  dial: string;
}

export const PHONE_COUNTRIES: PhoneCountryOption[] = [
  { code: 'IN', name: 'India', flag: '🇮🇳', dial: '+91' },
  { code: 'US', name: 'United States', flag: '🇺🇸', dial: '+1' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', dial: '+44' },
  { code: 'EU', name: 'Europe (Germany)', flag: '🇪🇺', dial: '+49' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', dial: '+971' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', dial: '+1' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', dial: '+61' },
  { code: 'FR', name: 'France', flag: '🇫🇷', dial: '+33' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', dial: '+49' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸', dial: '+34' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹', dial: '+39' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱', dial: '+31' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭', dial: '+41' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', dial: '+65' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾', dial: '+60' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', dial: '+966' },
  { code: 'QA', name: 'Qatar', flag: '🇶🇦', dial: '+974' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', dial: '+81' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷', dial: '+82' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿', dial: '+64' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦', dial: '+27' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷', dial: '+55' },
];

const CURRENCY_TO_COUNTRY_CODE: Record<SupportedCurrency, string> = {
  INR: 'IN',
  USD: 'US',
  GBP: 'GB',
  EUR: 'EU',
  AED: 'AE',
  CAD: 'CA',
  AUD: 'AU',
};

export function getDefaultCountryForCurrency(currency?: SupportedCurrency | string): PhoneCountryOption {
  const normalized = String(currency || 'INR').toUpperCase() as SupportedCurrency;
  const targetCode = CURRENCY_TO_COUNTRY_CODE[normalized] || 'IN';
  return PHONE_COUNTRIES.find((c) => c.code === targetCode) || PHONE_COUNTRIES[0];
}

export function sanitizePhoneDigits(raw: string): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 15);
}

export function isValidInternationalDigits(digits: string): boolean {
  const clean = sanitizePhoneDigits(digits);
  return clean.length >= 7 && clean.length <= 15 && !/^0+$/.test(clean);
}

export function formatPhoneWithDial(dial: string, nationalDigits: string): string {
  const cleanDial = dial.startsWith('+') ? dial : `+${dial.replace(/\D/g, '')}`;
  const cleanDigits = sanitizePhoneDigits(nationalDigits);
  return cleanDigits ? `${cleanDial} ${cleanDigits}` : cleanDial;
}

export function buildE164Phone(dial: string, nationalDigits: string): string {
  const cleanDial = dial.startsWith('+') ? dial : `+${dial.replace(/\D/g, '')}`;
  const cleanDigits = sanitizePhoneDigits(nationalDigits);
  return `${cleanDial}${cleanDigits}`;
}
