import { useState, useEffect, useCallback } from 'react';
import { getConnectionStatus, ConnectionStatusType } from '../lib/supabase';
import { supabase } from '../lib/supabase';
import { createLogger } from '../lib/utils/logger';

const logger = createLogger('useSupabaseConnection');

/**
 * Hook for monitoring Supabase connection status
 * @param checkInterval - Interval in milliseconds to check connection status
 * @returns Connection status and functions to check and reset connection
 */
export function useSupabaseConnection(checkInterval: number = 60000) {
  const [status, setStatus] = useState<ConnectionStatusType | null>(null);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<ConnectionStatusType[]>([]);

  const checkConnection = useCallback(async () => {
    setLoading(true);
    try {
      const connectionStatus = await getConnectionStatus(supabase);
      setStatus(connectionStatus);
      setHistory(prev => [...prev, connectionStatus].slice(-10)); // Keep last 10 status checks
      return connectionStatus;
    } catch (error) {
      logger.error('Error checking connection status:', error as Error);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const resetConnection = useCallback(async () => {
    // In a real implementation, this might involve more steps
    // For now, we'll just check the connection again
    return await checkConnection();
  }, [checkConnection]);

  useEffect(() => {
    // Initial check
    checkConnection();
    
    // Set up interval for periodic checks
    const interval = setInterval(checkConnection, checkInterval);
    
    return () => clearInterval(interval);
  }, [checkConnection, checkInterval]);

  return {
    status,
    loading,
    history,
    checkConnection,
    resetConnection,
    isConnected: status === 'CONNECTED'
  };
}

export default useSupabaseConnection;