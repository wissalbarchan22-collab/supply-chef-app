import { createLogger } from '../lib/utils/logger';
import { supabase as primarySupabase } from '../lib/supabase/client';

const logger = createLogger('SupabaseClient');

export const supabase = primarySupabase;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  logger.error('Missing Supabase environment variables. Please check your .env file.');
}

if (import.meta.env.DEV) {
  console.log('Supabase URL (from utils):', supabaseUrl);
  console.log('Supabase Anon Key (from utils):', supabaseAnonKey?.substring(0, 10) + '...');
}

export const checkSupabaseConnection = async (): Promise<boolean> => {
  try {
    const { error } = await supabase.from('suppliers').select('count').limit(1);
    if (error) {
      logger.error('Supabase connection error:', error);
      return false;
    }
    logger.info('Supabase connection successful');
    return true;
  } catch (error) {
    logger.error('Supabase connection error:', error as Error);
    return false;
  }
};

export const isValidUuid = (id: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
};

export type ConnectionStatusType = 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

export const getConnectionStatus = async (): Promise<ConnectionStatus> => {
  try {
    const startTime = performance.now();
    const { error } = await supabase.from('suppliers').select('count').limit(1);
    const endTime = performance.now();
    const latency = Math.round(endTime - startTime);
    if (error) {
      return { connected: false, latency: null, error: error.message, timestamp: new Date().toISOString() };
    }
    return { connected: true, latency, error: null, timestamp: new Date().toISOString() };
  } catch (error: any) {
    logger.error('Supabase connection error:', error as Error);
    return { connected: false, latency: null, error: error.message || 'Unknown error', timestamp: new Date().toISOString() };
  }
};

export const initializeSupabase = async (): Promise<void> => {
  try {
    logger.info('Initializing Supabase connection...');
    const isConnected = await checkSupabaseConnection();
    if (!isConnected) {
      logger.warn('Supabase connection failed during initialization');
    } else {
      logger.info('Supabase connection initialized successfully');
    }
    supabase.auth.onAuthStateChange((event) => {
      logger.info(`Auth state changed: ${event}`);
    });
  } catch (error) {
    logger.error('Error initializing Supabase:', error as Error);
    throw error;
  }
};

export interface ConnectionStatus {
  connected: boolean;
  latency: number | null;
  error: string | null;
  timestamp: string;
}
