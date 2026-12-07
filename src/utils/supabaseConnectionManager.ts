import { supabase } from './supabase';
import { createLogger } from '../lib/utils/logger';

const logger = createLogger('SupabaseConnectionManager');

/**
 * Connection status type
 */
export type ConnectionStatus = 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'RECONNECTING';

/**
 * Connection details
 */
export interface ConnectionDetails {
  status: ConnectionStatus;
  latency?: number;
  lastChecked: Date;
  error?: string;
  retryCount: number;
  maxRetries: number;
}

/**
 * Supabase Connection Manager
 * 
 * Handles connection monitoring, automatic reconnection,
 * and provides detailed diagnostics for Supabase database connections.
 */
class SupabaseConnectionManager {
  private status: ConnectionStatus = 'DISCONNECTED';
  private connectionDetails: ConnectionDetails = {
    status: 'DISCONNECTED',
    lastChecked: new Date(),
    retryCount: 0,
    maxRetries: 5
  };
  private checkInterval: number = 30000; // 30 seconds
  private intervalId?: number;
  private listeners: ((status: ConnectionDetails) => void)[] = [];
  private isInitialized: boolean = false;

  /**
   * Initialize the connection manager
   */
  public initialize(checkIntervalMs: number = 30000): void {
    if (this.isInitialized) {
      logger.warn('Connection manager already initialized');
      return;
    }

    this.checkInterval = checkIntervalMs;
    this.checkConnection();
    
    // Set up periodic connection checks
    this.intervalId = window.setInterval(() => {
      this.checkConnection();
    }, this.checkInterval);
    
    this.isInitialized = true;
    logger.info('Connection manager initialized');
  }

  /**
   * Clean up the connection manager
   */
  public dispose(): void {
    if (this.intervalId) {
      window.clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    
    this.listeners = [];
    this.isInitialized = false;
    logger.info('Connection manager disposed');
  }

  /**
   * Check the Supabase connection
   */
  public async checkConnection(): Promise<ConnectionDetails> {
    try {
      logger.debug('Checking Supabase connection...');
      
      // If we're already reconnecting, don't start another check
      if (this.status === 'RECONNECTING') {
        return this.connectionDetails;
      }
      
      const startTime = performance.now();
      
      // Perform a lightweight query to check connection
      const { data, error } = await supabase.from('suppliers').select('count').limit(1);
      
      const endTime = performance.now();
      const latency = endTime - startTime;
      
      if (error) {
        // Check if it's a connection error
        if (error.message.includes('Failed to fetch') || 
            error.message.includes('NetworkError') ||
            error.message.includes('network') ||
            error.message.includes('connection')) {
          
          this.setStatus('DISCONNECTED', {
            error: error.message,
            latency
          });
          
          // Start reconnection process
          this.attemptReconnection();
        } else {
          // Other types of errors (permissions, etc.)
          this.setStatus('ERROR', {
            error: error.message,
            latency
          });
        }
      } else {
        // Connection successful
        this.setStatus('CONNECTED', { latency });
      }
      
      return this.connectionDetails;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Error checking connection:', error as Error);
      
      this.setStatus('ERROR', { error: errorMessage });
      
      // Start reconnection process
      this.attemptReconnection();
      
      return this.connectionDetails;
    }
  }

  /**
   * Attempt to reconnect to Supabase
   */
  private async attemptReconnection(): Promise<void> {
    if (this.connectionDetails.retryCount >= this.connectionDetails.maxRetries) {
      logger.error('Maximum reconnection attempts reached');
      this.setStatus('ERROR', {
        error: 'Maximum reconnection attempts reached'
      });
      return;
    }
    
    this.setStatus('RECONNECTING');
    
    // Exponential backoff for retries
    const delay = Math.min(1000 * Math.pow(2, this.connectionDetails.retryCount), 30000);
    
    logger.info(`Attempting reconnection in ${delay}ms (attempt ${this.connectionDetails.retryCount + 1}/${this.connectionDetails.maxRetries})`);
    
    // Wait for the backoff period
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Increment retry count
    this.connectionDetails.retryCount++;
    
    // Check connection again
    await this.checkConnection();
  }

  /**
   * Set the connection status and notify listeners
   */
  private setStatus(status: ConnectionStatus, details: Partial<ConnectionDetails> = {}): void {
    this.status = status;
    
    this.connectionDetails = {
      ...this.connectionDetails,
      status,
      lastChecked: new Date(),
      ...details
    };
    
    // Reset retry count if connected
    if (status === 'CONNECTED') {
      this.connectionDetails.retryCount = 0;
    }
    
    // Notify listeners
    this.notifyListeners();
    
    logger.info(`Connection status changed to ${status}`, this.connectionDetails);
  }

  /**
   * Notify all listeners of the current connection status
   */
  private notifyListeners(): void {
    this.listeners.forEach(listener => {
      try {
        listener(this.connectionDetails);
      } catch (error) {
        logger.error('Error in connection status listener:', error as Error);
      }
    });
  }

  /**
   * Add a listener for connection status changes
   */
  public addListener(listener: (status: ConnectionDetails) => void): () => void {
    this.listeners.push(listener);
    
    // Immediately notify the new listener of the current status
    listener(this.connectionDetails);
    
    // Return a function to remove the listener
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Get the current connection status
   */
  public getStatus(): ConnectionDetails {
    return { ...this.connectionDetails };
  }

  /**
   * Force a reconnection attempt
   */
  public async forceReconnect(): Promise<ConnectionDetails> {
    logger.info('Forcing reconnection...');
    
    // Reset retry count
    this.connectionDetails.retryCount = 0;
    
    // Start reconnection process
    await this.attemptReconnection();
    
    return this.connectionDetails;
  }

  /**
   * Run comprehensive diagnostics
   */
  public async runDiagnostics(): Promise<{
    connection: ConnectionDetails;
    endpoints: Record<string, boolean>;
    latencies: Record<string, number>;
  }> {
    logger.info('Running comprehensive diagnostics...');
    
    // Check basic connection
    await this.checkConnection();
    
    // Test specific endpoints
    const endpoints = {
      suppliers: false,
      inventory_items: false,
      orders: false,
      conversations: false,
      storage_areas: false
    };
    
    const latencies: Record<string, number> = {};
    
    // Test each endpoint
    for (const endpoint of Object.keys(endpoints)) {
      try {
        const startTime = performance.now();
        const { error } = await supabase.from(endpoint).select('count').limit(1);
        const endTime = performance.now();
        
        endpoints[endpoint] = !error;
        latencies[endpoint] = endTime - startTime;
      } catch {
        endpoints[endpoint] = false;
        latencies[endpoint] = -1;
      }
    }
    
    return {
      connection: this.connectionDetails,
      endpoints,
      latencies
    };
  }
}

// Create singleton instance
export const connectionManager = new SupabaseConnectionManager();

export default connectionManager;