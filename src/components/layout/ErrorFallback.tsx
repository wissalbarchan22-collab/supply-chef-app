import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from '../ui/Button';

interface ErrorFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({
  error,
  resetErrorBoundary
}) => {
  return (
    <div className="min-h-screen bg-white p-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8 text-red-600" />
        </div>
        <h2 className="text-xl font-semibold text-red-700 mb-4">Something went wrong</h2>
        <p className="text-red-600 mb-4">
          We're sorry, but an error occurred while rendering this page.
        </p>
        <details className="text-left mb-4">
          <summary className="cursor-pointer text-red-700 font-medium">Error details</summary>
          <p className="mt-2 text-sm text-red-600 whitespace-pre-wrap">
            {error.message}
          </p>
          {error.stack && (
            <pre className="mt-2 text-xs text-red-600 overflow-auto p-2 bg-red-100 rounded">
              {error.stack}
            </pre>
          )}
        </details>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button onClick={resetErrorBoundary}>Try again</Button>
          <Button
            variant="outline"
            onClick={() => window.location.href = '/'}
          >
            Go to Home
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ErrorFallback;