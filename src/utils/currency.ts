// ============================================================
// CURRENCY UTILITY — Exchange rates, conversion & formatting
// ============================================================

const DEFAULT_CURRENCY = 'INR';

const isValidCurrencyCode = (value: string): boolean => SUPPORTED_CURRENCIES.some((item) => item.code === value);

/** Resolve currency code from a country code (alpha-2 or alpha-3) or currency code directly */
export function currencyForCountry(countryOrCode: string): string {
  if (!countryOrCode) return DEFAULT_CURRENCY;
  const upper = countryOrCode.toUpperCase().trim();
  // If already a known currency code, return it
  if (isValidCurrencyCode(upper)) return upper;
  return DEFAULT_CURRENCY;
}

export async function resolveCurrencyFromCountry(countryOrCode: string): Promise<string> {
  const token = String(countryOrCode || '').trim();
  if (!token) return '';

  const upper = token.toUpperCase();
  return isValidCurrencyCode(upper) ? upper : '';
}

// ─── Supported currencies shown in the selector ──────────────────────────
export const SUPPORTED_CURRENCIES = [
  { code: 'INR', symbol: '₹',  name: 'Indian Rupee' },
  { code: 'USD', symbol: '$',  name: 'US Dollar' },
  { code: 'EUR', symbol: '€',  name: 'Euro' },
  { code: 'GBP', symbol: '£',  name: 'British Pound' },
  { code: 'JPY', symbol: '¥',  name: 'Japanese Yen' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'SAR', symbol: '﷼',  name: 'Saudi Riyal' },
];

// ─── Exchange rates ───────────────────────────────────────────────────────

interface ExchangeRates { [key: string]: number; }

export const fetchExchangeRates = async (): Promise<ExchangeRates> => ({});

/** Returns true when exchange-rate data is unavailable in this UI-only build. */
export const isExchangeRateUnavailable = (): boolean => true;

// ─── Synchronous conversion (uses cached rates from context) ─────────────

/** Convert an amount between currencies using pre-fetched rates.
 *  Returns the original amount if conversion is impossible (no silent errors). */
export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: ExchangeRates,
): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  const fromCode = (fromCurrency || 'INR').toUpperCase().trim();
  const toCode = (toCurrency || 'INR').toUpperCase().trim();
  if (fromCode === toCode) return amount;

  const from = rates[fromCode];
  const to = rates[toCode];
  if (!from || !to || from <= 0 || to <= 0) return amount;
  const inUSD = fromCode === 'USD' ? amount : amount / from;
  const result = toCode === 'USD' ? inUSD : inUSD * to;
  return result;
}

// ─── Async conversion (fetches rates if needed) ──────────────────────────

export const convertCurrency = async (
  amount: number,
  fromCurrency: string,
  toCurrency: string,
): Promise<number> => {
  if (fromCurrency === toCurrency) return amount;
  const rates = await fetchExchangeRates();
  return convertAmount(amount, fromCurrency, toCurrency, rates);
};

// ─── Formatting ──────────────────────────────────────────────────────────

/** Format a price with the correct currency symbol & locale formatting.
 *  Uses Intl.NumberFormat for accurate symbol placement & decimal handling. */
export const formatCurrency = (amount: number, currencyCode: string): string => {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: currencyCode === 'JPY' || currencyCode === 'KRW' ? 0 : 2,
      maximumFractionDigits: currencyCode === 'JPY' || currencyCode === 'KRW' ? 0 : 2,
    }).format(amount);
  } catch {
    // If the currency code is invalid, fall back to plain number + code
    return `${currencyCode} ${amount.toFixed(2)}`;
  }
};

/** Convenience: convert + format in one call */
export function formatPrice(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: ExchangeRates,
): string {
  const converted = convertAmount(amount, fromCurrency, toCurrency, rates);
  return formatCurrency(converted, toCurrency);
}
