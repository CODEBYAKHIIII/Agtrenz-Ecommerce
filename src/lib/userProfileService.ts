import { supabase } from './supabaseClient';
export interface SignupProfile { fullName: string; countryId: string; phone?: string; businessTypeId?: string; businessName?: string; businessEmail?: string; role?: 'buyer' | 'seller'; }
export type DatabaseUserRole = 'buyer' | 'seller' | 'admin';
export const fetchDatabaseUserRole = async (_authUserId: string): Promise<DatabaseUserRole | null> => {
 const { data, error } = await supabase.rpc('get_my_app_role'); if (error) throw error;
 if (data === null) return null; if (data === 'buyer' || data === 'seller' || data === 'admin') return data;
 throw new Error('The account has an unsupported role.');
};
export const saveDatabaseUserProfile = async (_authUserId: string, profile: SignupProfile): Promise<DatabaseUserRole> => {
 const { data, error } = await supabase.rpc('save_my_signup_profile', { p_role: profile.role || 'buyer', p_full_name: profile.fullName, p_country_id: profile.countryId || null, p_business_type_id: profile.businessTypeId || null, p_phone: profile.phone || null, p_business_name: profile.businessName || null, p_business_email: profile.businessEmail || null });
 if (error) throw error; if (data !== 'buyer' && data !== 'seller') throw new Error('Profile creation was not confirmed.'); return data;
};
