import { describe, expect, it } from 'vitest';
import {
  FALLBACK_PHONE_COUNTRIES,
  filterPhoneCountries,
  formatCountryShortLabel,
  getDisplayCountryShortCode,
} from '../components/auth/buyerPhoneAuthHelpers';

describe('buyerPhoneAuthHelpers country short code & keyword search', () => {
  it('formats two-letter short codes including GB as UK', () => {
    const india = FALLBACK_PHONE_COUNTRIES.find((c) => c.id === 'IN')!;
    const uk = FALLBACK_PHONE_COUNTRIES.find((c) => c.id === 'GB')!;
    const uae = FALLBACK_PHONE_COUNTRIES.find((c) => c.id === 'AE')!;

    expect(getDisplayCountryShortCode(india)).toBe('IN');
    expect(getDisplayCountryShortCode(uk)).toBe('UK');
    expect(formatCountryShortLabel(india)).toBe('IN +91');
    expect(formatCountryShortLabel(uk)).toBe('UK +44');
    expect(formatCountryShortLabel(uae)).toBe('AE +971');
  });

  it('ranks exact short codes and ISD dial codes first when searching', () => {
    const inResults = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'IN');
    expect(inResults[0]?.id).toBe('IN');

    const ukResults = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'uk');
    expect(ukResults[0]?.id).toBe('GB');

    const gbResults = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'GB');
    expect(gbResults[0]?.id).toBe('GB');

    const dial91Results = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, '91');
    expect(dial91Results[0]?.id).toBe('IN');

    const plus44Results = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, '+44');
    expect(plus44Results[0]?.id).toBe('GB');
  });

  it('matches country names, aliases, and multi-word keywords', () => {
    const uaeResults = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'uae');
    expect(uaeResults[0]?.id).toBe('AE');

    const emiratesResults = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'emirates');
    expect(emiratesResults.some((c) => c.id === 'AE')).toBe(true);

    const ukMultiWord = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'united king');
    expect(ukMultiWord[0]?.id).toBe('GB');

    const indiaCombo = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'in 91');
    expect(indiaCombo[0]?.id).toBe('IN');

    const canadaResults = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'canada');
    expect(canadaResults[0]?.id).toBe('CA');
  });

  it('preserves distinct countries sharing the +1 dial code and handles no matches', () => {
    const plusOne = filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, '+1');
    const ids = plusOne.map((c) => c.id);
    expect(ids).toContain('US');
    expect(ids).toContain('CA');

    expect(filterPhoneCountries(FALLBACK_PHONE_COUNTRIES, 'zzzzunknown')).toEqual([]);
  });
});
