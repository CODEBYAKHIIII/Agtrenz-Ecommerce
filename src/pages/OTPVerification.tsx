import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

const OTPVerification: React.FC = () => {
  const location = useLocation();
  const isSeller = location.pathname.includes('/seller');

  return (
    <Navigate
      to={isSeller ? '/seller/login' : '/login'}
      replace
      state={{
        message: 'This old numeric verification flow is no longer available. Use a current email verification or password reset link.',
      }}
    />
  );
};

export default OTPVerification;
