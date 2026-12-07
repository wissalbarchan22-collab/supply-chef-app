import { useState, useEffect, useCallback } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { createLogger } from '../lib/utils/logger';

const logger = createLogger('useSupabaseRealtime');

type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface UseSupabaseRealtimeOptions {
  event?: RealtimeEvent;
  schema?: string;
  filter?: string;
  enabled?: boolean;
}

/**
 * Custom hook for Supabase real-time subscriptions
 */
export function useSupabaseRealtime(
  tableName: string,
  callback: (payload: any) => void,
  options: UseSupabaseRealtimeOptions = {}
) {
  const {
    event = '*',
    schema = 'public',
    filter,
    enabled = true
  } = options;

  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  const [status, setStatus] = useState<string>('CLOSED');
  const [error, setError] = useState<Error | null>(null);

  const subscribe = useCallback(() => {
    try {
      // Create a unique channel name
      const channelName = `${tableName}-${Math.random().toString(36).substring(2, 9)}`;
      
      // Create channel
      const newChannel = supabase.channel(channelName);
      
      // Add subscription for each event
      newChannel.on(
        'postgres_changes' as any,
        {
          event: event,
          schema,
          table: tableName,
          filter
        },
        (payload) => {
          logger.debug(`Received ${event} event for ${tableName}:`, payload);
          callback(payload);
        }
      );
      
      // Subscribe to channel
      newChannel.subscribe((status) => {
        setStatus(status);
        
        if (status === 'SUBSCRIBED') {
          logger.info(`Subscribed to ${tableName}`);
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          logger.warn(`Subscription to ${tableName} ${status}`);
          setError(new Error(`Subscription status: ${status}`));
        }
      });
      
      setChannel(newChannel);
      
      // Return cleanup function
      return () => {
        supabase.removeChannel(newChannel);
        setChannel(null);
        setStatus('CLOSED');
      };
    } catch (err) {
      logger.error(`Error subscribing to ${tableName}:`, err as Error);
      setError(err instanceof Error ? err : new Error('Unknown error'));
      return () => {};
    }
  }, [tableName, event, schema, filter, callback]);

  // Set up subscription when enabled changes
  useEffect(() => {
    if (!enabled) {
      if (channel) {
        supabase.removeChannel(channel);
        setChannel(null);
        setStatus('CLOSED');
      }
      return;
    }
    
    const cleanup = subscribe();
    return cleanup;
  }, [enabled, subscribe, channel]);

  const unsubscribe = useCallback(() => {
    if (channel) {
      supabase.removeChannel(channel);
      setChannel(null);
      setStatus('CLOSED');
    }
  }, [channel]);

  return {
    status,
    error,
    isSubscribed: status === 'SUBSCRIBED',
    unsubscribe,
    resubscribe: subscribe
  };
}

export default useSupabaseRealtime;