import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import type { User } from '../types';
import { supabase } from '../lib/supabaseClient';
import { fetchDatabaseUserRole, saveDatabaseUserProfile, type SignupProfile } from '../lib/userProfileService';

export interface AuthUser {
  username: string;
  userId: string;
  email?: string;
  attributes?: Record<string, unknown>;
  signInDetails?: { loginId?: string; authFlowType?: string };
}
type UserRole = User['role'];
type AuthResult = { success: boolean; role?: UserRole; error?: { message: string; code?: string } };
interface AuthContextType {
  user: User | null; currentAuthUser: AuthUser | null; authRole: UserRole | null; loading: boolean;
  signUp: (email: string, password: string, role: 'user' | 'seller', fullName: string, currency?: string, phoneNumber?: string, countryId?: string, businessTypeId?: string) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<UserRole | null>;
  saveSignupProfile: (profile: SignupProfile) => Promise<AuthResult>;
  resetPassword: (email: string, redirectPath?: string) => Promise<AuthResult>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<AuthResult>;
  verifyPasswordResetCode: (code: string) => Promise<{ success: boolean; email?: string; error?: { message: string; code?: string } }>;
  confirmSignUp: (email: string, code: string, password: string, fullName: string, role: 'user' | 'seller') => Promise<AuthResult>;
  sendPhoneCode: (phoneNumber: string) => Promise<AuthResult>;
  verifyPhoneCode: (code: string, options?: { fullName?: string; allowCreate?: boolean }) => Promise<AuthResult>;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);
const authError = (error: unknown) => {
  const e = error as { message?: string; code?: string };
  return { message: e?.message || 'Authentication failed. Please try again.', code: e?.code };
};
const toAuthUser = (u: SupabaseAuthUser): AuthUser => ({
  username: String(u.user_metadata?.full_name || u.email || u.id),
  userId: u.id, email: u.email || undefined,
  attributes: { email: u.email, email_verified: Boolean(u.email_confirmed_at), name: u.user_metadata?.full_name },
  signInDetails: { loginId: u.email || undefined, authFlowType: 'PASSWORD' },
});
const toAppUser = async (u: SupabaseAuthUser): Promise<User> => {
  const role = await fetchDatabaseUserRole(u.id);
  return {
    id: u.id, userId: u.id, email: u.email || '', role: role === 'buyer' ? 'user' : role || 'user',
    full_name: typeof u.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : undefined,
    created_at: u.created_at, is_verified: Boolean(u.email_confirmed_at),
  };
};
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [currentAuthUser, setCurrentAuthUser] = useState<AuthUser | null>(null);
  const [authRole, setAuthRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const publishUser = useCallback(async (authUser: SupabaseAuthUser | null) => {
    if (!authUser || !authUser.email_confirmed_at) {
      setUser(null); setCurrentAuthUser(null); setAuthRole(null); setLoading(false); return;
    }
    try {
      const appUser = await toAppUser(authUser);
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id !== authUser.id) return;
      setUser(appUser); setCurrentAuthUser(toAuthUser(authUser)); setAuthRole(appUser.role);
    } catch (error) {
      console.error('Unable to load account profile:', error);
      setUser(null); setCurrentAuthUser(null); setAuthRole(null);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => publishUser(data.session?.user || null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => { void publishUser(session?.user || null); }, 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [publishUser]);
  const signUp: AuthContextType['signUp'] = async (email, password, role, fullName) => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.signUp({
        email: normalizedEmail, password,
        options: { data: { full_name: fullName.trim() } },
      });
      if (error) throw error;
      // Role is deliberately not written to user_metadata; the verified profile RPC assigns it.
      sessionStorage.setItem('agtrenz_pending_signup', JSON.stringify({ email: normalizedEmail, fullName: fullName.trim(), role }));
      return { success: true };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const signIn: AuthContextType['signIn'] = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) throw error;
      if (!data.user.email_confirmed_at) {
        await supabase.auth.signOut();
        throw new Error('Verify your email address before signing in.');
      }
      const role = await fetchDatabaseUserRole(data.user.id);
      await publishUser(data.user);
      return { success: true, role: role === 'buyer' ? 'user' : role || 'user' };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const signOut = async () => {
    const previousRole = authRole;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return previousRole;
  };
  const saveSignupProfile: AuthContextType['saveSignupProfile'] = async (profile) => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser?.email_confirmed_at) return { success: false, error: { message: 'Verify your email before completing signup.' } };
    try {
      const role = await saveDatabaseUserProfile(authUser.id, profile);
      await publishUser(authUser);
      return { success: true, role: role === 'buyer' ? 'user' : role };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const resetPassword: AuthContextType['resetPassword'] = async (email, redirectPath = '/new-password') => {
    try {
      const redirectTo = typeof window !== 'undefined' ? new URL(redirectPath, window.location.origin).toString() : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
      if (error) throw error;
      return { success: true };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const confirmPasswordReset: AuthContextType['confirmPasswordReset'] = async (_email, code, newPassword) => {
    try {
      const { error } = await supabase.auth.verifyOtp({ email: _email.trim().toLowerCase(), token: code, type: 'recovery' });
      if (error) throw error;
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      return { success: true };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const verifyPasswordResetCode: AuthContextType['verifyPasswordResetCode'] = async (code) => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user?.email ? { success: true, email: data.user.email } : { success: false, error: { message: 'Enter the email address used for password recovery.' } };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const confirmSignUp: AuthContextType['confirmSignUp'] = async (email, code, password, fullName, role) => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: code, type: 'signup' });
      if (error) throw error;
      let authUser = data.user;
      if (!authUser) {
        const { data: sessionData } = await supabase.auth.getUser();
        authUser = sessionData.user;
      }
      if (!authUser) throw new Error('Email verification succeeded but the account session was not created. Please sign in.');
      const pendingRaw = sessionStorage.getItem('agtrenz_pending_signup');
      const pending = pendingRaw ? JSON.parse(pendingRaw) as { role?: string } : {};
      const profileRole = pending.role === 'seller' ? 'seller' : role === 'seller' ? 'seller' : 'user';
      const { error: profileError } = await supabase.rpc('save_my_signup_profile', {
        p_role: profileRole === 'seller' ? 'seller' : 'buyer',
        p_full_name: fullName.trim(), p_country_id: null, p_business_type_id: null, p_phone: null,
      });
      // Profile details can be completed by the buyer/seller onboarding form after verification.
      if (profileError && !String(profileError.message).includes('country')) throw profileError;
      sessionStorage.removeItem('agtrenz_pending_signup');
      const appRole = await fetchDatabaseUserRole(authUser.id);
      await publishUser(authUser);
      return { success: true, role: appRole === 'buyer' ? 'user' : appRole || 'user' };
    } catch (error) { return { success: false, error: authError(error) }; }
  };
  const sendPhoneCode: AuthContextType['sendPhoneCode'] = async () => ({ success: false, error: { message: 'Phone OTP authentication has been removed. Use email verification.' } });
  const verifyPhoneCode: AuthContextType['verifyPhoneCode'] = async () => ({ success: false, error: { message: 'Phone OTP authentication has been removed. Use email verification.' } });
  const value: AuthContextType = { user, currentAuthUser, authRole, loading, signUp, signIn, signOut, saveSignupProfile, resetPassword, confirmPasswordReset, verifyPasswordResetCode, confirmSignUp, sendPhoneCode, verifyPhoneCode };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
export const completeEmailVerification = async (code: string) => {
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: code, type: 'email' });
  if (error) throw error;
  return data;
};
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
