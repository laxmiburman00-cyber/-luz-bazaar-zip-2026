export type SupportedCurrency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'CAD' | 'AUD';

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  rateAgainstINR: number; // 1 INR in this currency
  flag: string;
  name: string;
}

export const CURRENCY_CONFIGS: Record<SupportedCurrency, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', rateAgainstINR: 1, flag: '🇮🇳', name: 'Indian Rupee' },
  USD: { code: 'USD', symbol: '$', rateAgainstINR: 0.0115, flag: '🇺🇸', name: 'US Dollar' },
  EUR: { code: 'EUR', symbol: '€', rateAgainstINR: 0.0108, flag: '🇪🇺', name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', rateAgainstINR: 0.0092, flag: '🇬🇧', name: 'British Pound' },
  AED: { code: 'AED', symbol: 'د.إ', rateAgainstINR: 0.042, flag: '🇦🇪', name: 'UAE Dirham' },
  CAD: { code: 'CAD', symbol: 'CA$', rateAgainstINR: 0.016, flag: '🇨🇦', name: 'Canadian Dollar' },
  AUD: { code: 'AUD', symbol: 'AU$', rateAgainstINR: 0.018, flag: '🇦🇺', name: 'Australian Dollar' },
};

/**
 * Converts a base price stored in INR into the user's selected currency.
 */
export function convertPrice(
  priceInBaseCurrency: number,
  selectedCurrency: SupportedCurrency | string = 'INR'
): number {
  const safeAmount = Number.isFinite(Number(priceInBaseCurrency)) ? Number(priceInBaseCurrency) : 0;
  const normalizedCode = (String(selectedCurrency || 'INR').toUpperCase()) as SupportedCurrency;
  const config = CURRENCY_CONFIGS[normalizedCode] || CURRENCY_CONFIGS.INR;
  const converted = safeAmount * config.rateAgainstINR;
  if (config.code === 'INR') return Math.round(converted);
  return Number(converted.toFixed(2));
}

export const convertFromINR = convertPrice;

/**
 * Centralized currency formatting helper.
 * Converts a base INR price into the target currency and returns a formatted symbol + amount string.
 */
export function formatPrice(
  priceInBaseCurrency: number,
  selectedCurrency: SupportedCurrency | string = 'INR'
): string {
  const normalizedCode = (String(selectedCurrency || 'INR').toUpperCase()) as SupportedCurrency;
  const config = CURRENCY_CONFIGS[normalizedCode] || CURRENCY_CONFIGS.INR;
  const val = convertPrice(priceInBaseCurrency, config.code);
  if (config.code === 'INR') {
    return `${config.symbol}${val.toLocaleString('en-IN')}`;
  }
  return `${config.symbol}${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const formatWorldwidePrice = formatPrice;
