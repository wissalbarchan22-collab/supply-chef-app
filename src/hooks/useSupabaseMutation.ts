import { useState, useCallback } from 'react';
import { PostgrestError } from '@supabase/supabase-js';
import { createLogger } from '../lib/utils/logger';

const logger = createLogger('useSupabaseMutation');

interface MutationOptions<TData, TVariables> {
  onSuccess?: (data: TData, variables: TVariables) => void;
  onError?: (error: PostgrestError, variables: TVariables) => void;
  onSettled?: (data: TData | null, error: PostgrestError | null, variables: TVariables) => void;
}

/**
 * Custom hook for Supabase mutations (insert, update, delete)
 */
export function useSupabaseMutation<TData = any, TVariables = any>(
  mutationFn: (variables: TVariables) => Promise<{ data: TData | null; error: PostgrestError | null }>,
  options: MutationOptions<TData, TVariables> = {}
) {
  const { onSuccess, onError, onSettled } = options;
  
  const [data, setData] = useState<TData | null>(null);
  const [error, setError] = useState<PostgrestError | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [isError, setIsError] = useState<boolean>(false);

  const mutate = useCallback(
    async (variables: TVariables) => {
      setIsLoading(true);
      setIsSuccess(false);
      setIsError(false);
      setError(null);

      try {
        const { data: responseData, error: responseError } = await mutationFn(variables);

        if (responseError) {
          setError(responseError);
          setIsError(true);
          onError?.(responseError, variables);
          logger.error('Mutation error:', responseError);
        } else {
          setData(responseData);
          setIsSuccess(true);
          onSuccess?.(responseData as TData, variables);
        }

        onSettled?.(responseData, responseError, variables);
        return { data: responseData, error: responseError };
      } catch (err) {
        logger.error('Unexpected mutation error:', error as Error);
        
        // Handle unexpected errors
        const unexpectedError = {
          message: err instanceof Error ? err.message : 'An unexpected error occurred',
          details: '',
          hint: '',
          code: 'UNEXPECTED_ERROR'
        } as PostgrestError;
        
        setError(unexpectedError);
        setIsError(true);
        onError?.(unexpectedError, variables);
        onSettled?.(null, unexpectedError, variables);
        
        return { data: null, error: unexpectedError };
      } finally {
        setIsLoading(false);
      }
    },
    [mutationFn, onSuccess, onError, onSettled]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setIsSuccess(false);
    setIsError(false);
  }, []);

  return {
    mutate,
    data,
    error,
    isLoading,
    isSuccess,
    isError,
    reset
  };
}

export default useSupabaseMutation;