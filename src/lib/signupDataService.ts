import { publicSupabaseHeaders, supabaseUrl } from './supabasePublic';

export interface SignupCountry {
  id: string;
  countryName: string;
  countryCodeAlpha2: string;
  currencyCode: string;
  currencySymbol: string;
  phoneIsdCode: string;
}

export interface SignupBusinessType {
  id: string;
  typeName: string;
  description?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fetchRows = async (path: string): Promise<unknown[]> => {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: publicSupabaseHeaders,
  });
  if (!response.ok) {
    throw new Error(`Signup data could not be loaded (HTTP ${response.status}).`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error('Signup data service returned an invalid response.');
  }
  return payload;
};

export const fetchSignupCountries = async (): Promise<SignupCountry[]> => {
  const rows = await fetchRows(
    'Country?select=id,country_name,country_code_alpha2,currency_code,currency_symbol,phone_isd_code&order=country_name.asc',
  );
  return rows.map((row) => {
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      typeof row.country_name !== 'string' ||
      typeof row.country_code_alpha2 !== 'string' ||
      typeof row.currency_code !== 'string' ||
      typeof row.currency_symbol !== 'string' ||
      typeof row.phone_isd_code !== 'string'
    ) {
      throw new Error('Country data service returned an invalid row.');
    }
    return {
      id: row.id,
      countryName: row.country_name,
      countryCodeAlpha2: row.country_code_alpha2,
      currencyCode: row.currency_code,
      currencySymbol: row.currency_symbol,
      phoneIsdCode: row.phone_isd_code,
    };
  });
};

export const fetchSignupBusinessTypes = async (countryId: string): Promise<SignupBusinessType[]> => {
  if (!countryId) return [];
  const rows = await fetchRows(
    `business_types?select=id,type_name,description&is_active=eq.true&country_id=eq.${encodeURIComponent(countryId)}&order=type_name.asc`,
  );
  return rows.map((row) => {
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      typeof row.type_name !== 'string' ||
      (row.description !== null && row.description !== undefined && typeof row.description !== 'string')
    ) {
      throw new Error('Business type data service returned an invalid row.');
    }
    return {
      id: row.id,
      typeName: row.type_name,
      ...(typeof row.description === 'string' ? { description: row.description } : {}),
    };
  });
};
