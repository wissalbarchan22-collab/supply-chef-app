import { useState, useCallback, useEffect } from 'react';
import { createLogger } from '../utils/logger';
import { handleError } from '../utils/errorHandler';

const logger = createLogger('useAsync');

/**
 * Custom hook for handling async operations
 * 
 * @param asyncFunction - Async function to execute
 * @param immediate - Whether to execute the function immediately
 * @returns Object with state and control functions
 */
export function useAsync<T, P extends any[]>(
  asyncFunction: (...args: P) => Promise<T>,
  immediate: boolean = false
) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // The execute function wraps asyncFunction and
  // handles setting state for pending, value, and error.
  // useCallback ensures the function is not recreated on each render
  const execute = useCallback(
    async (...args: P) => {
      setStatus('pending');
      setValue(null);
      setError(null);

      try {
        logger.debug('Executing async function');
        const response = await asyncFunction(...args);
        setValue(response);
        setStatus('success');
        return response;
      } catch (error) {
        logger.error('Async function error:', error as Error);
        const handledError = handleError(error as Error, 'useAsync');
        setError(handledError);
        setStatus('error');
        throw handledError;
      }
    },
    [asyncFunction]
  );

  // Call execute if immediate is true
  useEffect(() => {
    if (immediate) {
      execute(...[] as unknown as P);
    }
  }, [execute, immediate]);

  return {
    execute,
    status,
    value,
    error,
    isIdle: status === 'idle',
    isPending: status === 'pending',
    isSuccess: status === 'success',
    isError: status === 'error',
    reset: useCallback(() => {
      setStatus('idle');
      setValue(null);
      setError(null);
    }, [])
  };
}

export default useAsync;