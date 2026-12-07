import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createLogger } from './utils/logger';

const logger = createLogger('Supabase');

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Please check your .env file.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});

/**
 * Check if Supabase is properly configured
 * @returns Promise<boolean> - True if connection is successful, false otherwise
 */
export const checkSupabaseConnection = async (): Promise<boolean> => {
  try {
    const { error } = await supabase.from('suppliers').select('count').limit(1);
    if (error) throw error;
    return true;
  } catch (error) {
    logger.error('Supabase connection error:', error as Error);
    return false;
  }
};

/**
 * Utility function to validate UUID format
 * @param id - String to validate as UUID
 * @returns boolean - True if valid UUID, false otherwise
 */
export const isValidUuid = (id: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
};

/**
 * Connection status type
 */
export type ConnectionStatusType = 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

/**
 * Check the connection status of a Supabase client instance
 * 
 * This function performs a lightweight query to verify if the Supabase
 * client can successfully connect to the database and execute queries.
 * 
 * @param client - Supabase client instance to check
 * @returns Promise resolving to a ConnectionStatusType
 * 
 * @example
 * ```typescript
 * import { supabase, getConnectionStatus } from './lib/supabase';
 * 
 * async function checkConnection() {
 *   const status = await getConnectionStatus(supabase);
 *   
 *   if (status === 'CONNECTED') {
 *     console.log('Successfully connected to Supabase');
 *   } else if (status === 'DISCONNECTED') {
 *     console.log('Failed to connect to Supabase');
 *   } else {
 *     console.log('Error checking Supabase connection');
 *   }
 * }
 * ```
 */
export const getConnectionStatus = async (client: SupabaseClient): Promise<ConnectionStatusType> => {
  try {
    // Perform a lightweight query to check connection
    const { error } = await client.from('suppliers').select('count').limit(1);
    
    if (error) {
      // Check if the error is related to network connectivity
      if (error.message.includes('Failed to fetch') || 
          error.message.includes('Network Error') ||
          error.message.includes('connection')) {
        logger.warn('Supabase connection failed:', error);
        return 'DISCONNECTED';
      }
      
      // Other types of errors (permissions, etc.)
      logger.error('Supabase query error:', error);
      return 'ERROR';
    }
    
    // If we got here, the connection is working
    return 'CONNECTED';
  } catch (error) {
    // Unexpected errors
    logger.error('Unexpected error checking Supabase connection:', error as Error);
    return 'ERROR';
  }
};