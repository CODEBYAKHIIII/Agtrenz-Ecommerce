import { fetchSignupCountries, type SignupCountry } from '../../lib/signupDataService';
import { validatePhone } from '../../utils/validation';

export const BUYER_LOGIN_STORAGE_KEY = 'buyerPhoneLoginState';
export const BUYER_SIGNUP_STORAGE_KEY = 'buyerPhoneSignupState';

export interface BuyerPhoneLoginState {
  phone: string;
  displayPhone: string;
  previewMode?: boolean;
}

export interface BuyerPhoneSignupState {
  fullName: string;
  phone: string;
  displayPhone: string;
  countryId: string;
  previewMode?: boolean;
}

export const FALLBACK_PHONE_COUNTRIES: SignupCountry[] = [
  { id: 'GB', countryName: 'United Kingdom', countryCodeAlpha2: 'GB', currencyCode: 'GBP', currencySymbol: '£', phoneIsdCode: '+44' },
  { id: 'IN', countryName: 'India', countryCodeAlpha2: 'IN', currencyCode: 'INR', currencySymbol: '₹', phoneIsdCode: '+91' },
  { id: 'US', countryName: 'United States', countryCodeAlpha2: 'US', currencyCode: 'USD', currencySymbol: '$', phoneIsdCode: '+1' },
  { id: 'AE', countryName: 'United Arab Emirates', countryCodeAlpha2: 'AE', currencyCode: 'AED', currencySymbol: 'د.إ', phoneIsdCode: '+971' },
  { id: 'CA', countryName: 'Canada', countryCodeAlpha2: 'CA', currencyCode: 'CAD', currencySymbol: '$', phoneIsdCode: '+1' },
  { id: 'AU', countryName: 'Australia', countryCodeAlpha2: 'AU', currencyCode: 'AUD', currencySymbol: '$', phoneIsdCode: '+61' },
  { id: 'SG', countryName: 'Singapore', countryCodeAlpha2: 'SG', currencyCode: 'SGD', currencySymbol: '$', phoneIsdCode: '+65' },
  { id: 'DE', countryName: 'Germany', countryCodeAlpha2: 'DE', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+49' },
  { id: 'FR', countryName: 'France', countryCodeAlpha2: 'FR', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+33' },
  { id: 'SA', countryName: 'Saudi Arabia', countryCodeAlpha2: 'SA', currencyCode: 'SAR', currencySymbol: '﷼', phoneIsdCode: '+966' },
  { id: 'QA', countryName: 'Qatar', countryCodeAlpha2: 'QA', currencyCode: 'QAR', currencySymbol: '﷼', phoneIsdCode: '+974' },
  { id: 'KW', countryName: 'Kuwait', countryCodeAlpha2: 'KW', currencyCode: 'KWD', currencySymbol: 'د.ك', phoneIsdCode: '+965' },
  { id: 'OM', countryName: 'Oman', countryCodeAlpha2: 'OM', currencyCode: 'OMR', currencySymbol: '﷼', phoneIsdCode: '+968' },
  { id: 'BH', countryName: 'Bahrain', countryCodeAlpha2: 'BH', currencyCode: 'BHD', currencySymbol: '.د.ب', phoneIsdCode: '+973' },
  { id: 'MY', countryName: 'Malaysia', countryCodeAlpha2: 'MY', currencyCode: 'MYR', currencySymbol: 'RM', phoneIsdCode: '+60' },
  { id: 'ID', countryName: 'Indonesia', countryCodeAlpha2: 'ID', currencyCode: 'IDR', currencySymbol: 'Rp', phoneIsdCode: '+62' },
  { id: 'TH', countryName: 'Thailand', countryCodeAlpha2: 'TH', currencyCode: 'THB', currencySymbol: '฿', phoneIsdCode: '+66' },
  { id: 'PH', countryName: 'Philippines', countryCodeAlpha2: 'PH', currencyCode: 'PHP', currencySymbol: '₱', phoneIsdCode: '+63' },
  { id: 'VN', countryName: 'Vietnam', countryCodeAlpha2: 'VN', currencyCode: 'VND', currencySymbol: '₫', phoneIsdCode: '+84' },
  { id: 'JP', countryName: 'Japan', countryCodeAlpha2: 'JP', currencyCode: 'JPY', currencySymbol: '¥', phoneIsdCode: '+81' },
  { id: 'KR', countryName: 'South Korea', countryCodeAlpha2: 'KR', currencyCode: 'KRW', currencySymbol: '₩', phoneIsdCode: '+82' },
  { id: 'CN', countryName: 'China', countryCodeAlpha2: 'CN', currencyCode: 'CNY', currencySymbol: '¥', phoneIsdCode: '+86' },
  { id: 'HK', countryName: 'Hong Kong', countryCodeAlpha2: 'HK', currencyCode: 'HKD', currencySymbol: 'HK$', phoneIsdCode: '+852' },
  { id: 'BD', countryName: 'Bangladesh', countryCodeAlpha2: 'BD', currencyCode: 'BDT', currencySymbol: '৳', phoneIsdCode: '+880' },
  { id: 'PK', countryName: 'Pakistan', countryCodeAlpha2: 'PK', currencyCode: 'PKR', currencySymbol: '₨', phoneIsdCode: '+92' },
  { id: 'LK', countryName: 'Sri Lanka', countryCodeAlpha2: 'LK', currencyCode: 'LKR', currencySymbol: 'Rs', phoneIsdCode: '+94' },
  { id: 'NP', countryName: 'Nepal', countryCodeAlpha2: 'NP', currencyCode: 'NPR', currencySymbol: 'Rs', phoneIsdCode: '+977' },
  { id: 'KE', countryName: 'Kenya', countryCodeAlpha2: 'KE', currencyCode: 'KES', currencySymbol: 'KSh', phoneIsdCode: '+254' },
  { id: 'NG', countryName: 'Nigeria', countryCodeAlpha2: 'NG', currencyCode: 'NGN', currencySymbol: '₦', phoneIsdCode: '+234' },
  { id: 'ZA', countryName: 'South Africa', countryCodeAlpha2: 'ZA', currencyCode: 'ZAR', currencySymbol: 'R', phoneIsdCode: '+27' },
  { id: 'EG', countryName: 'Egypt', countryCodeAlpha2: 'EG', currencyCode: 'EGP', currencySymbol: '£', phoneIsdCode: '+20' },
  { id: 'NZ', countryName: 'New Zealand', countryCodeAlpha2: 'NZ', currencyCode: 'NZD', currencySymbol: '$', phoneIsdCode: '+64' },
  { id: 'IE', countryName: 'Ireland', countryCodeAlpha2: 'IE', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+353' },
  { id: 'NL', countryName: 'Netherlands', countryCodeAlpha2: 'NL', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+31' },
  { id: 'ES', countryName: 'Spain', countryCodeAlpha2: 'ES', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+34' },
  { id: 'IT', countryName: 'Italy', countryCodeAlpha2: 'IT', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+39' },
  { id: 'PT', countryName: 'Portugal', countryCodeAlpha2: 'PT', currencyCode: 'EUR', currencySymbol: '€', phoneIsdCode: '+351' },
  { id: 'CH', countryName: 'Switzerland', countryCodeAlpha2: 'CH', currencyCode: 'CHF', currencySymbol: 'CHF', phoneIsdCode: '+41' },
  { id: 'SE', countryName: 'Sweden', countryCodeAlpha2: 'SE', currencyCode: 'SEK', currencySymbol: 'kr', phoneIsdCode: '+46' },
  { id: 'NO', countryName: 'Norway', countryCodeAlpha2: 'NO', currencyCode: 'NOK', currencySymbol: 'kr', phoneIsdCode: '+47' },
  { id: 'DK', countryName: 'Denmark', countryCodeAlpha2: 'DK', currencyCode: 'DKK', currencySymbol: 'kr', phoneIsdCode: '+45' },
  { id: 'PL', countryName: 'Poland', countryCodeAlpha2: 'PL', currencyCode: 'PLN', currencySymbol: 'zł', phoneIsdCode: '+48' },
  { id: 'TR', countryName: 'Turkey', countryCodeAlpha2: 'TR', currencyCode: 'TRY', currencySymbol: '₺', phoneIsdCode: '+90' },
  { id: 'BR', countryName: 'Brazil', countryCodeAlpha2: 'BR', currencyCode: 'BRL', currencySymbol: 'R$', phoneIsdCode: '+55' },
  { id: 'MX', countryName: 'Mexico', countryCodeAlpha2: 'MX', currencyCode: 'MXN', currencySymbol: '$', phoneIsdCode: '+52' },
];

const COUNTRY_SEARCH_ALIASES: Record<string, string[]> = {
  GB: ['uk', 'united kingdom', 'britain', 'great britain', 'england', 'scotland', 'wales'],
  US: ['usa', 'america', 'united states of america'],
  AE: ['uae', 'dubai', 'abu dhabi', 'emirates'],
  KR: ['korea', 'south korea', 'republic of korea'],
  SA: ['ksa', 'saudi'],
  NZ: ['aotearoa'],
};

export function getDisplayCountryShortCode(
  country: Pick<SignupCountry, 'id' | 'countryCodeAlpha2'>,
): string {
  const raw = (country.countryCodeAlpha2 || country.id || '').trim().toUpperCase();
  if (raw === 'GB') return 'UK';
  return raw.slice(0, 2) || '--';
}

export function formatCountryShortLabel(
  country: Pick<SignupCountry, 'id' | 'countryCodeAlpha2' | 'phoneIsdCode'>,
): string {
  const shortCode = getDisplayCountryShortCode(country);
  const dialCode = country.phoneIsdCode.trim();
  return dialCode ? `${shortCode} ${dialCode}` : shortCode;
}

export function dedupePhoneCountries(countries: SignupCountry[]): SignupCountry[] {
  const seenKeys = new Set<string>();
  const result: SignupCountry[] = [];

  for (const country of countries) {
    const dial = country.phoneIsdCode.trim();
    const name = country.countryName.trim();
    if (!dial || !name) continue;
    const shortCode = getDisplayCountryShortCode(country);
    const dedupeKey = `${shortCode}:${dial}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    result.push({
      ...country,
      countryName: name,
      phoneIsdCode: dial.startsWith('+') ? dial : `+${dial}`,
    });
  }

  return result;
}

export function filterPhoneCountries(
  countries: SignupCountry[],
  rawQuery: string,
): SignupCountry[] {
  const list = dedupePhoneCountries(countries);
  const query = rawQuery.trim().toLowerCase();
  if (!query) return list;

  const queryNoPlus = query.replace(/^\+/, '');
  const tokens = query.split(/\s+/).filter(Boolean);

  const scored: Array<{ country: SignupCountry; score: number }> = [];

  for (const country of list) {
    const rawAlpha2 = (country.countryCodeAlpha2 || country.id || '').trim().toUpperCase();
    const shortCode = getDisplayCountryShortCode(country);
    const shortLower = shortCode.toLowerCase();
    const rawLower = rawAlpha2.toLowerCase();
    const nameLower = country.countryName.toLowerCase();
    const isdWithPlus = country.phoneIsdCode.trim().toLowerCase();
    const isdDigits = isdWithPlus.replace(/^\+/, '');
    const aliases = COUNTRY_SEARCH_ALIASES[rawAlpha2] || [];
    const searchable = [
      nameLower,
      shortLower,
      rawLower,
      isdWithPlus,
      isdDigits,
      `${shortLower} ${isdWithPlus}`,
      `${shortLower} ${isdDigits}`,
      ...aliases,
    ].join(' ');

    const allTokensMatch = tokens.every((token) => {
      const cleanToken = token.replace(/^\+/, '');
      return searchable.includes(token) || (cleanToken.length > 0 && searchable.includes(cleanToken));
    });

    if (!allTokensMatch) continue;

    let score = 4;
    if (
      shortLower === query ||
      rawLower === query ||
      isdWithPlus === query ||
      (queryNoPlus.length > 0 && isdDigits === queryNoPlus) ||
      aliases.includes(query)
    ) {
      score = 0;
    } else if (nameLower === query) {
      score = 1;
    } else if (
      shortLower.startsWith(query) ||
      rawLower.startsWith(query) ||
      isdWithPlus.startsWith(query) ||
      (queryNoPlus.length > 0 && isdDigits.startsWith(queryNoPlus)) ||
      nameLower.startsWith(query)
    ) {
      score = 2;
    } else if (
      nameLower.split(/[\s-]+/).some((word) => word.startsWith(query)) ||
      aliases.some((alias) => alias.startsWith(query))
    ) {
      score = 3;
    }

    scored.push({ country, score });
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.country.countryName.localeCompare(b.country.countryName);
  });

  return scored.map((entry) => entry.country);
}

export async function loadPhoneCountries(): Promise<SignupCountry[]> {
  try {
    const data = await fetchSignupCountries();
    const valid = dedupePhoneCountries(data);
    if (valid.length > 0) return valid;
  } catch {
    // Fall back gracefully when country directory service is unavailable
  }
  return FALLBACK_PHONE_COUNTRIES;
}

export function normalizeMobileDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 15);
}

export function validateBuyerMobile(dialCode: string, mobile: string): string | null {
  if (!dialCode || !/^\+[1-9]\d{0,3}$/.test(dialCode.trim())) {
    return 'Please select a valid country code.';
  }
  const digits = normalizeMobileDigits(mobile);
  if (!digits) {
    return 'Please enter your mobile number.';
  }
  const baseError = validatePhone(digits);
  if (baseError) {
    if (baseError.toLowerCase().includes('short')) {
      return 'Please enter a valid mobile number (at least 6 digits).';
    }
    if (baseError.toLowerCase().includes('long')) {
      return 'Mobile number cannot exceed 15 digits.';
    }
    return 'Please enter a valid mobile number.';
  }
  const fullDigits = `${dialCode.trim()}${digits}`.replace(/\D/g, '');
  if (fullDigits.length < 7) {
    return 'Please enter a valid mobile number.';
  }
  if (fullDigits.length > 15) {
    return 'The full mobile number with country code cannot exceed 15 digits.';
  }
  return null;
}

export function formatPhoneForDisplay(dialCode: string, mobile: string): string {
  const digits = normalizeMobileDigits(mobile);
  return `${dialCode.trim()} ${digits}`.trim();
}

export function toE164Phone(dialCode: string, mobile: string): string {
  const digits = normalizeMobileDigits(mobile);
  return `${dialCode.trim()}${digits}`;
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function toUserFriendlyAuthError(rawMessage?: string, fallback?: string): string {
  const msg = (rawMessage || '').trim();
  const lowered = msg.toLowerCase();

  if (!msg) {
    return fallback || 'Something went wrong. Please try again.';
  }
  if (lowered.includes('invalid-verification-code') || lowered.includes('code is invalid')) {
    return 'The 6-digit OTP you entered is incorrect. Please check and try again.';
  }
  if (lowered.includes('code-expired') || lowered.includes('expired')) {
    return 'This OTP has expired. Please request a new code.';
  }
  if (lowered.includes('too-many-requests') || lowered.includes('too many')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lowered.includes('invalid-phone-number') || lowered.includes('missing-phone-number')) {
    return 'Please enter a valid mobile number including the country code.';
  }
  if (lowered.includes('captcha') || lowered.includes('recaptcha')) {
    return 'Verification could not be completed right now. Please try again.';
  }
  if (lowered.includes('network') || lowered.includes('failed to fetch') || lowered.includes('timed out')) {
    return 'Connection issue detected. Please check your internet and try again.';
  }
  if (lowered.includes('no account exists')) {
    return 'No buyer account was found for this mobile number. Please sign up first.';
  }
  if (lowered.includes('unauthorized domain') || lowered.includes('authorized domains') || lowered.includes('unauthorized-domain')) {
    return 'This app domain is not yet authorized in Firebase Authentication settings. Please add it to Authorized domains in the Firebase Console.';
  }
  if (lowered.includes('billing') || lowered.includes('quota')) {
    return msg;
  }
  if (lowered.includes('operation-not-allowed') || lowered.includes('not enabled for the firebase project')) {
    return 'Phone sign-in is not enabled yet in Firebase Authentication. Enable the Phone provider in your Firebase Console.';
  }
  if (lowered.includes('not configured') || lowered.includes('firebase')) {
    return 'Verification service is temporarily unavailable. Please try again shortly.';
  }

  return msg;
}
