import { useState, useEffect, useCallback } from 'react';
import { PostgrestError } from '@supabase/supabase-js';
import { supabase } from '../utils/supabase';
import { createLogger } from '../lib/utils/logger';

const logger = createLogger('useSupabaseQuery');

interface UseSupabaseQueryOptions<T> {
  initialData?: T;
  enabled?: boolean;
  onSuccess?: (data: T) => void;
  onError?: (error: PostgrestError) => void;
  realtimeEnabled?: boolean;
  realtimeFilter?: string;
}

/**
 * Custom hook for Supabase queries with real-time updates
 */
export function useSupabaseQuery<T = any>(
  queryFn: () => Promise<{ data: T | null; error: PostgrestError | null }>,
  options: UseSupabaseQueryOptions<T> = {}
) {
  const {
    initialData,
    enabled = true,
    onSuccess,
    onError,
    realtimeEnabled = false,
    realtimeFilter
  } = options;

  const [data, setData] = useState<T | null>(initialData || null);
  const [error, setError] = useState<PostgrestError | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefetching, setIsRefetching] = useState<boolean>(false);
  const [channelId, setChannelId] = useState<string | null>(null);

  // Extract table name from query function for real-time updates
  const getTableName = useCallback(() => {
    const fnString = queryFn.toString();
    const match = fnString.match(/from\(['"]([^'"]+)['"]\)/);
    return match ? match[1] : null;
  }, [queryFn]);

  const fetchData = useCallback(async (isInitial = false) => {
    if (!enabled) return;

    try {
      if (isInitial) {
        setIsLoading(true);
      } else {
        setIsRefetching(true);
      }

      const { data: responseData, error: responseError } = await queryFn();

      if (responseError) {
        setError(responseError);
        onError?.(responseError);
        logger.error('Query error:', responseError);
      } else {
        setData(responseData);
        setError(null);
        onSuccess?.(responseData as T);
      }
    } catch (err) {
      logger.error('Unexpected query error:', error as Error);
      // Handle unexpected errors
      const unexpectedError = {
        message: err instanceof Error ? err.message : 'An unexpected error occurred',
        details: '',
        hint: '',
        code: 'UNEXPECTED_ERROR'
      } as PostgrestError;
      
      setError(unexpectedError);
      onError?.(unexpectedError);
    } finally {
      setIsLoading(false);
      setIsRefetching(false);
    }
  }, [queryFn, enabled, onSuccess, onError]);

  // Initial fetch
  useEffect(() => {
    if (enabled) {
      fetchData(true);
    }
  }, [enabled, fetchData]);

  // Set up real-time subscription
  useEffect(() => {
    if (!realtimeEnabled || !enabled) return;

    const tableName = getTableName();
    if (!tableName) {
      logger.warn('Could not determine table name for real-time updates');
      return;
    }

    const channel = supabase
      .channel(`table-${tableName}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: tableName,
          filter: realtimeFilter
        },
        () => {
          // Refetch data when changes occur
          fetchData(false);
        }
      )
      .subscribe();

    setChannelId(`table-${tableName}`);

    return () => {
      supabase.removeChannel(channel);
    };
  }, [realtimeEnabled, enabled, getTableName, realtimeFilter, fetchData]);

  const refetch = useCallback(() => {
    return fetchData(false);
  }, [fetchData]);

  return {
    data,
    error,
    isLoading,
    isRefetching,
    refetch,
    channelId
  };
}

export default useSupabaseQuery;