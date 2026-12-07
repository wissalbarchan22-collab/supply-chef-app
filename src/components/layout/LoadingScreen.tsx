import React from 'react';
import Spinner from '../ui/Spinner';

interface LoadingScreenProps {
  message?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Loading...'
}) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white">
      <Spinner size="lg" />
      <p className="mt-4 text-lg text-gray-600">{message}</p>
    </div>
  );
};

export default LoadingScreen;