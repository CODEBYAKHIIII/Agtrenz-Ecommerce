import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset as firebaseConfirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  getAdditionalUserInfo,
  getIdTokenResult,
  onIdTokenChanged,
  RecaptchaVerifier,
  sendEmailVerification,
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
import { firebaseAuth } from '../lib/firebase';
import { buildAppRedirect } from '../utils/authEnv';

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
  resetPassword: (email: string, redirectPath?: string) => Promise<AuthResult>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<AuthResult>;
  verifyPasswordResetCode: (code: string) => Promise<{ success: boolean; email?: string; error?: { message: string; code?: string } }>;
  confirmSignUp: (email: string, code: string) => Promise<AuthResult>;
  sendPhoneCode: (phoneNumber: string) => Promise<AuthResult>;
  verifyPhoneCode: (code: string, options?: { fullName?: string; allowCreate?: boolean }) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
let phoneConfirmation: ConfirmationResult | null = null;
let phoneVerifier: RecaptchaVerifier | null = null;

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
  };

  return {
    code: code || undefined,
    message: messages[code] || firebaseError.message || 'Authentication failed. Please try again.',
  };
};

const getUserRole = async (firebaseUser: FirebaseUser): Promise<UserRole> => {
  const token = await getIdTokenResult(firebaseUser);
  const role = token.claims.role;
  return role === 'seller' || role === 'admin' ? role : 'user';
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
      if (firebaseAuth.currentUser?.uid !== firebaseUser.uid) return;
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

  useEffect(() => onIdTokenChanged(firebaseAuth, (firebaseUser) => {
    void publishUser(firebaseUser);
  }), [publishUser]);

  const signUp: AuthContextType['signUp'] = async (
    email, password, role, fullName
  ) => {
    if (role === 'seller') {
      return {
        success: false,
        error: { message: 'Seller accounts require trusted server-side provisioning. Contact support to apply.' },
      };
    }

    try {
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
      await updateProfile(credential.user, { displayName: fullName });
      await sendEmailVerification(credential.user, {
        url: buildAppRedirect('/login'),
        handleCodeInApp: true,
      });
      await firebaseSignOut(firebaseAuth);
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const signIn: AuthContextType['signIn'] = async (email, password) => {
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      if (!credential.user.emailVerified) {
        await sendEmailVerification(credential.user, {
          url: buildAppRedirect('/login'),
          handleCodeInApp: true,
        });
        await firebaseSignOut(firebaseAuth);
        return {
          success: false,
          error: { message: 'Verify your email using the link we just sent before signing in.' },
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
    await firebaseSignOut(firebaseAuth);
    return previousRole;
  };

  const resetPassword: AuthContextType['resetPassword'] = async (email, redirectPath = '/new-password') => {
    try {
      await sendPasswordResetEmail(firebaseAuth, email, {
        url: buildAppRedirect(redirectPath),
        handleCodeInApp: true,
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const confirmPasswordReset: AuthContextType['confirmPasswordReset'] = async (_email, code, newPassword) => {
    try {
      await firebaseConfirmPasswordReset(firebaseAuth, code, newPassword);
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  };

  const checkPasswordResetCode = useCallback<AuthContextType['verifyPasswordResetCode']>(async (code) => {
    try {
      const email = await verifyPasswordResetCode(firebaseAuth, code);
      return { success: true, email };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  }, []);

  const confirmSignUp: AuthContextType['confirmSignUp'] = async () => ({
    success: false,
    error: { message: 'Email verification uses the secure link sent to your inbox, not a numeric code.' },
  });

  const sendPhoneCode: AuthContextType['sendPhoneCode'] = async (phoneNumber) => {
    try {
      phoneConfirmation = null;
      phoneVerifier?.clear();
      phoneVerifier = new RecaptchaVerifier(firebaseAuth, 'firebase-phone-recaptcha', { size: 'invisible' });
      phoneConfirmation = await signInWithPhoneNumber(firebaseAuth, phoneNumber, phoneVerifier);
      return { success: true };
    } catch (error) {
      phoneVerifier?.clear();
      phoneVerifier = null;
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
      phoneVerifier?.clear();
      phoneVerifier = null;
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
    resetPassword,
    confirmPasswordReset,
    verifyPasswordResetCode: checkPasswordResetCode,
    confirmSignUp,
    sendPhoneCode,
    verifyPhoneCode,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const completeEmailVerification = (code: string) => applyActionCode(firebaseAuth, code);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
