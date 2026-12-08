import React, { createContext, useContext } from 'react';
import type { User } from '../types';

const BACKEND_UNAVAILABLE =
  'Authentication is unavailable because this UI-only build has no backend.';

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

interface AuthContextType {
  user: User | null;
  currentAuthUser: AuthUser | null;
  authRole: User['role'] | null;
  loading: boolean;
  signUp: (email: string, password: string, role: 'user' | 'seller', fullName: string, currency?: string, phoneNumber?: string, countryId?: string, businessTypeId?: string) => Promise<any>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; isSignedIn?: boolean; role?: User['role'] | null; error?: any }>;
  signOut: () => Promise<'user' | 'seller' | 'admin' | null>;
  resetPassword: (email: string, redirectPath?: string) => Promise<any>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<any>;
  confirmSignUp: (email: string, code: string) => Promise<any>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const unavailable = () => ({ success: false, error: { message: BACKEND_UNAVAILABLE } });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AuthContext.Provider
    value={{
      user: null,
      currentAuthUser: null,
      authRole: null,
      loading: false,
      signUp: async () => unavailable(),
      signIn: async () => unavailable(),
      signOut: async () => null,
      resetPassword: async () => unavailable(),
      confirmPasswordReset: async () => unavailable(),
      confirmSignUp: async () => unavailable(),
    }}
  >
    {children}
  </AuthContext.Provider>
);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
