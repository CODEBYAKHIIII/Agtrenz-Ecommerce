import type { User as FirebaseUser } from 'firebase/auth';
import { publicSupabaseHeaders, supabaseUrl } from './supabasePublic';

export interface SignupProfile {
  fullName: string;
  countryId: string;
  phone?: string;
  businessTypeId?: string;
}

export type DatabaseUserRole = 'buyer' | 'seller' | 'admin';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const invokeUserProfile = async (
  firebaseUser: FirebaseUser,
  method: 'GET' | 'POST',
  profile?: SignupProfile,
): Promise<unknown> => {
  const idToken = await firebaseUser.getIdToken(true);
  const response = await fetch(`${supabaseUrl}/functions/v1/user-profile`, {
    method,
    headers: {
      ...publicSupabaseHeaders,
      authorization: `Bearer ${idToken}`,
      ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
    },
    ...(profile ? {
      body: JSON.stringify({
        fullName: profile.fullName,
        countryId: profile.countryId,
        phone: profile.phone,
        businessTypeId: profile.businessTypeId,
      }),
    } : {}),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`User profile service returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    const message = isRecord(payload) && typeof payload.error === 'string'
      ? payload.error
      : `User profile service failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return payload;
};

export const fetchDatabaseUserRole = async (
  firebaseUser: FirebaseUser,
): Promise<DatabaseUserRole | null> => {
  const payload = await invokeUserProfile(firebaseUser, 'GET');
  if (!isRecord(payload) || !('role' in payload)) {
    throw new Error('User profile service returned an invalid role response.');
  }

  const role = payload.role;
  if (role === null) return null;
  if (role === 'buyer' || role === 'seller' || role === 'admin') return role;
  throw new Error('User profile service returned an unsupported role.');
};

export const saveDatabaseUserProfile = async (
  firebaseUser: FirebaseUser,
  profile: SignupProfile,
): Promise<DatabaseUserRole> => {
  const payload = await invokeUserProfile(firebaseUser, 'POST', profile);
  if (!isRecord(payload) || (payload.role !== 'buyer' && payload.role !== 'seller')) {
    throw new Error('User profile service did not confirm profile creation.');
  }
  return payload.role;
};
