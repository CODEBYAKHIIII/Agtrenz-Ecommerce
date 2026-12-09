import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset as firebaseConfirmPasswordReset,
  deleteUser,
  getAdditionalUserInfo,
  getIdTokenResult,
  onIdTokenChanged,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut as firebaseSignOut,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import type {
  ConfirmationResult,
  User as FirebaseUser,
} from 'firebase/auth';
import type { User } from '../types';
import { firebaseApp, firebaseAuth } from '../lib/firebase';
import {
  fetchDatabaseUserRole,
  saveDatabaseUserProfile,
  type SignupProfile,
} from '../lib/userProfileService';
import { buildAppRedirect } from '../utils/authEnv';
import { getFunctions, httpsCallable } from 'firebase/functions';

export interface AuthUser {
  username: string;
  userId: string;
  email?: string;
  attributes?: Record<string, any>;
  signInDetails?: {
    loginId?: string;
    authFlowType?: string;
  };
}

type UserRole = User['role'];
type AuthResult = { success: boolean; role?: UserRole; error?: { message: string; code?: string } };

interface AuthContextType {
  user: User | null;
  currentAuthUser: AuthUser | null;
  authRole: UserRole | null;
  loading: boolean;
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
let phoneConfirmation: ConfirmationResult | null = null;
let phoneVerifier: RecaptchaVerifier | null = null;
const authFunctions = firebaseApp ? getFunctions(firebaseApp, 'us-central1') : null;
const requestEmailOtpCallable = authFunctions
  ? httpsCallable<{ email: string; role: 'buyer' | 'seller' }, { success: boolean }>(
      authFunctions,
      'requestEmailOtp',
    )
  : null;
const verifyEmailOtpCallable = authFunctions
  ? httpsCallable<
      { email: string; code: string; password: string; fullName: string; role: 'buyer' | 'seller' },
      { success: boolean }
    >(authFunctions, 'verifyEmailOtpAndCreateAccount')
  : null;

const getErrorMessage = (error: unknown): { message: string; code?: string } => {
  const firebaseError = error as { code?: string; message?: string };
  const code = firebaseError.code || '';
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'An account already exists with this email address.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/user-not-found': 'No account was found with this email address.',
    'auth/wrong-password': 'Incorrect email or password.',
    'auth/weak-password': 'Choose a stronger password.',
    'auth/too-many-requests': 'Too many attempts. Please wait and try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled for the Firebase project.',
    'auth/user-disabled': 'This account has been disabled. Contact support.',
    'auth/invalid-verification-code': 'That verification code is invalid. Check it and try again.',
    'auth/code-expired': 'That verification code has expired. Request a new code.',
    'auth/captcha-check-failed': 'Phone verification could not be completed. Please try again.',
    'auth/invalid-phone-number': 'Enter a valid phone number, including its country code.',
    'auth/missing-phone-number': 'Enter a phone number to continue.',
    'auth/expired-action-code': 'This link has expired. Request a new one and try again.',
    'auth/invalid-action-code': 'This link is invalid or has already been used.',
    'auth/unauthorized-continue-uri': 'This app domain is not authorized in Firebase Authentication settings.',
    'auth/unauthorized-domain': 'This app domain is not authorized in Firebase Authentication settings. Add this domain under Authentication > Settings > Authorized domains.',
    'auth/invalid-app-credential': 'Phone verification could not authorize this domain. Check Firebase Authorized domains and try again.',
    'auth/app-not-authorized': 'This app is not authorized to use Firebase Authentication.',
    'auth/billing-not-enabled': 'SMS verification requires billing to be enabled on the Firebase project.',
    'auth/quota-exceeded': 'SMS verification quota exceeded. Please try again later.',
  };

  return {
    code: code || undefined,
    message: messages[code] || firebaseError.message || 'Authentication failed. Please try again.',
  };
};

const getUserRole = async (firebaseUser: FirebaseUser): Promise<UserRole> => {
  const token = await getIdTokenResult(firebaseUser);
  const profileRole = await fetchDatabaseUserRole(firebaseUser);
  if (profileRole === 'buyer') return 'user';
  if (profileRole === 'seller' || profileRole === 'admin') return profileRole;

  const claimRole = token.claims.role;
  return claimRole === 'seller' || claimRole === 'admin' ? claimRole : 'user';
};

const toAppUser = async (firebaseUser: FirebaseUser): Promise<User> => {
  const role = await getUserRole(firebaseUser);
  return {
    id: firebaseUser.uid,
    userId: firebaseUser.uid,
    email: firebaseUser.email || '',
    role,
    full_name: firebaseUser.displayName || undefined,
    phone: firebaseUser.phoneNumber || undefined,
    created_at: firebaseUser.metadata.creationTime || new Date().toISOString(),
    is_verified: firebaseUser.emailVerified || Boolean(firebaseUser.phoneNumber),
  };
};

const toAuthUser = (firebaseUser: FirebaseUser): AuthUser => ({
  username: firebaseUser.displayName || firebaseUser.email || firebaseUser.phoneNumber || firebaseUser.uid,
  userId: firebaseUser.uid,
  email: firebaseUser.email || undefined,
  attributes: {
    email: firebaseUser.email || undefined,
    name: firebaseUser.displayName || undefined,
    phone_number: firebaseUser.phoneNumber || undefined,
    email_verified: firebaseUser.emailVerified,
  },
  signInDetails: {
    loginId: firebaseUser.email || firebaseUser.phoneNumber || undefined,
    authFlowType: firebaseUser.phoneNumber ? 'PHONE_OTP' : 'PASSWORD',
  },
});

const isVerifiedIdentity = (firebaseUser: FirebaseUser) =>
  !firebaseUser.email || firebaseUser.emailVerified || Boolean(firebaseUser.phoneNumber);

const buildAuthRedirect = (path: string) => {
  if (typeof window === 'undefined' || !window.location.origin) {
    return buildAppRedirect(path);
  }
  const safePath = path.startsWith('/') ? path : `/${path}`;
  return `${window.location.origin}${safePath}`;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [currentAuthUser, setCurrentAuthUser] = useState<AuthUser | null>(null);
  const [authRole, setAuthRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  const publishUser = useCallback(async (firebaseUser: FirebaseUser | null) => {
    if (!firebaseUser || !isVerifiedIdentity(firebaseUser)) {
      setUser(null);
      setCurrentAuthUser(null);
      setAuthRole(null);
      setLoading(false);
      return;
    }

    try {
      const appUser = await toAppUser(firebaseUser);
      if (firebaseAuth?.currentUser?.uid !== firebaseUser.uid) return;
      setUser(appUser);
      setCurrentAuthUser(toAuthUser(firebaseUser));
      setAuthRole(appUser.role);
    } catch (error) {
      console.error('Failed to load Firebase authentication claims:', error);
      setUser(null);
      setCurrentAuthUser(null);
      setAuthRole(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!firebaseAuth) {
      setLoading(false);
      return;
    }
    return onIdTokenChanged(firebaseAuth, (firebaseUser) => {
      void publishUser(firebaseUser);
    });
  }, [publishUser]);

  const signUp: AuthContextType['signUp'] = async (
    email, _password, role
  ) => {
    if (!requestEmailOtpCallable) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      await requestEmailOtpCallable({
        email: email.trim().toLowerCase(),
        role: role === 'seller' ? 'seller' : 'buyer',
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const signIn: AuthContextType['signIn'] = async (email, password) => {
    if (!firebaseAuth) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      if (!credential.user.emailVerified) {
        await firebaseSignOut(firebaseAuth);
        return {
          success: false,
          error: { message: 'This email is not verified. Go to signup to request a 6-digit email code.' },
        };
      }

      const role = await getUserRole(credential.user);
      return { success: true, role };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const signOut = async () => {
    const previousRole = authRole;
    if (firebaseAuth) {
      await firebaseSignOut(firebaseAuth);
    }
    return previousRole;
  };

  const saveSignupProfile: AuthContextType['saveSignupProfile'] = async (profile) => {
    const firebaseUser = firebaseAuth?.currentUser;
    if (!firebaseUser) {
      return { success: false, error: { message: 'Sign in again to finish creating your profile.' } };
    }

    try {
      const profileRole = await saveDatabaseUserProfile(firebaseUser, profile);
      await publishUser(firebaseUser);
      return { success: true, role: profileRole === 'buyer' ? 'user' : profileRole };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const resetPassword: AuthContextType['resetPassword'] = async (email, redirectPath = '/new-password') => {
    if (!firebaseAuth) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      await sendPasswordResetEmail(firebaseAuth, email, {
        url: buildAuthRedirect(redirectPath),
        handleCodeInApp: true,
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const confirmPasswordReset: AuthContextType['confirmPasswordReset'] = async (_email, code, newPassword) => {
    if (!firebaseAuth) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      await firebaseConfirmPasswordReset(firebaseAuth, code, newPassword);
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const checkPasswordResetCode = useCallback<AuthContextType['verifyPasswordResetCode']>(async (code) => {
    if (!firebaseAuth) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      const email = await verifyPasswordResetCode(firebaseAuth, code);
      return { success: true, email };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  }, []);

  const confirmSignUp: AuthContextType['confirmSignUp'] = async (email, code, password, fullName, role) => {
    if (!firebaseAuth || !verifyEmailOtpCallable) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      await verifyEmailOtpCallable({
        email: email.trim().toLowerCase(),
        code,
        password,
        fullName,
        role: role === 'seller' ? 'seller' : 'buyer',
      });
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      await credential.user.getIdToken(true);
      const resolvedRole = await getUserRole(credential.user);
      await publishUser(credential.user);
      return { success: true, role: resolvedRole };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const clearPhoneVerifier = () => {
    try {
      phoneVerifier?.clear();
    } catch {
      // Ignore stale DOM cleanup errors when route transitioned
    }
    phoneVerifier = null;
    if (typeof document !== 'undefined') {
      const container = document.getElementById('firebase-phone-recaptcha');
      if (container) container.innerHTML = '';
    }
  };

  const sendPhoneCode: AuthContextType['sendPhoneCode'] = async (phoneNumber) => {
    if (!firebaseAuth) {
      return { success: false, error: { message: 'Authentication is not configured in this environment.' } };
    }
    try {
      phoneConfirmation = null;
      clearPhoneVerifier();
      phoneVerifier = new RecaptchaVerifier(firebaseAuth, 'firebase-phone-recaptcha', { size: 'invisible' });
      phoneConfirmation = await signInWithPhoneNumber(firebaseAuth, phoneNumber, phoneVerifier);
      return { success: true };
    } catch (error) {
      clearPhoneVerifier();
      phoneConfirmation = null;
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const verifyPhoneCode: AuthContextType['verifyPhoneCode'] = async (code, options) => {
    if (!phoneConfirmation) {
      return { success: false, error: { message: 'Your verification session expired. Request a new code.' } };
    }

    try {
      const credential = await phoneConfirmation.confirm(code);
      phoneConfirmation = null;
      clearPhoneVerifier();
      if (!options?.allowCreate && getAdditionalUserInfo(credential)?.isNewUser) {
        await deleteUser(credential.user);
        return {
          success: false,
          error: { message: 'No account exists for this phone number. Sign up first.' },
        };
      }
      if (options?.fullName?.trim()) {
        await updateProfile(credential.user, { displayName: options.fullName.trim() });
      }
      const role = await getUserRole(credential.user);
      await publishUser(credential.user);
      return { success: true, role };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const value: AuthContextType = {
    user,
    currentAuthUser,
    authRole,
    loading,
    signUp,
    signIn,
    signOut,
    saveSignupProfile,
    resetPassword,
    confirmPasswordReset,
    verifyPasswordResetCode: checkPasswordResetCode,
    confirmSignUp,
    sendPhoneCode,
    verifyPhoneCode,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const completeEmailVerification = (code: string) => {
  if (!firebaseAuth) {
    return Promise.reject(new Error('Authentication is not configured in this environment.'));
  }
  return applyActionCode(firebaseAuth, code);
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
