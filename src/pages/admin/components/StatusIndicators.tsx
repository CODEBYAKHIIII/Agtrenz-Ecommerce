import React from 'react';
import { FullScreenSkeletonOverlay } from '../../../components/common/Skeleton';

interface LoadingProps {
  message?: string;
}

export const Loading: React.FC<LoadingProps> = ({ message = 'Loading...' }) => {
  return <FullScreenSkeletonOverlay variant="table" label={message} />;
};

export const ErrorMessage: React.FC<{ message: string }> = ({ message }) => {
  return (
    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
      {message}
    </div>
  );
};

export const SuccessMessage: React.FC<{ message: string }> = ({ message }) => {
  return (
    <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
      {message}
    </div>
  );
};

export default { Loading, ErrorMessage, SuccessMessage };
