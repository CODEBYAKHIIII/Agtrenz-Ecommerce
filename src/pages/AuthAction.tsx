import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { completeEmailVerification } from '../contexts/AuthContext';
import { AuthBrandMark } from '../components/auth/AuthBrandMark';
import { isSellerPortalHost } from '../utils/sellerAppUrl';

const AuthAction: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { verifyPasswordResetCode } = useAuth();
  const [error, setError] = useState('');
  const mode = searchParams.get('mode');
  const code = searchParams.get('oobCode');
  const continueUrl = searchParams.get('continueUrl');
  let resetLink = isSellerPortalHost() ? '/login' : '/forgot-password';
  if (mode === 'resetPassword' && continueUrl) {
    try {
      const target = new URL(continueUrl, window.location.origin);
      if (target.origin === window.location.origin && target.pathname === '/seller/new-password') {
        resetLink = '/seller/forgot-password';
      }
    } catch {
      resetLink = '/forgot-password';
    }
  }

  useEffect(() => {
    let active = true;

    const handleAction = async () => {
      if (!code) {
        setError('This authentication link is incomplete. Request a new link and try again.');
        return;
      }

      try {
        if (mode === 'verifyEmail') {
          await completeEmailVerification(code);
          if (active) {
            navigate('/login', {
              replace: true,
              state: { message: 'Your email has been verified. You can now sign in.' },
            });
          }
          return;
        }

        if (mode === 'resetPassword') {
          if (isSellerPortalHost()) {
            setError('Seller and administrator password changes must be completed through the authorized backend process.');
            return;
          }
          const result = await verifyPasswordResetCode(code);
          if (!active) return;
          if (!result.success) {
            setError(result.error?.message || 'This password reset link is invalid or expired.');
            return;
          }

          let resetPath = '/new-password';
          if (continueUrl) {
            try {
              const target = new URL(continueUrl, window.location.origin);
              if (
                target.origin === window.location.origin &&
                (target.pathname === '/new-password' || target.pathname === '/seller/new-password')
              ) {
                resetPath = target.pathname;
              }
            } catch {
              // Keep the safe buyer reset path when the continuation URL is malformed.
            }
          }

          navigate(`${resetPath}?oobCode=${encodeURIComponent(code)}`, { replace: true });
          return;
        }

        setError('This authentication link is not supported or has expired.');
      } catch {
        if (active) {
          setError('This authentication link is invalid or expired. Request a new one and try again.');
        }
      }
    };

    void handleAction();
    return () => {
      active = false;
    };
  }, [code, continueUrl, mode, navigate, verifyPasswordResetCode]);

  return (
    <div className="auth-page-shell">
      <div className="auth-card text-center">
        <AuthBrandMark />
        {error ? (
          <>
            <h1 className="mb-2 text-xl font-semibold">Link could not be completed</h1>
            <p className="mb-6 text-sm text-gray-600" role="alert">{error}</p>
            <Link to={mode === 'resetPassword' ? resetLink : '/login'} className="auth-submit-btn-primary">
              {mode === 'resetPassword' ? 'Request a new reset link' : 'Back to sign in'}
            </Link>
          </>
        ) : (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-gray-600" role="status">
            <Loader2 className="h-5 w-5 animate-spin" />
            Completing your secure authentication link...
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthAction;
