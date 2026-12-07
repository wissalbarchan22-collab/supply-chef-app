import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('RealtimeService');

/**
 * Service for managing real-time subscriptions
 */
export class RealtimeService {
  private static activeChannels: Map<string, any> = new Map();

  /**
   * Subscribe to table changes
   */
  static subscribeToTable(
    tableName: string,
    filter: string,
    callback: (payload: any) => void,
    events: ('INSERT' | 'UPDATE' | 'DELETE')[] = ['INSERT', 'UPDATE', 'DELETE']
  ): string {
    try {
      // Generate a unique channel ID
      const channelId = `${tableName}-${Math.random().toString(36).substring(2, 9)}`;

      // Create channel
      const channel = supabase
        .channel(channelId)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: tableName,
            filter
          },
          callback
        )
        .subscribe((status) => {
          logger.info(`Subscription to ${tableName} ${status}`);
          
          if (status === 'SUBSCRIBED') {
            this.activeChannels.set(channelId, channel);
          }
        });

      return channelId;
    } catch (error) {
      logger.error(`Error subscribing to ${tableName}:`, error as Error);
      throw error;
    }
  }

  /**
   * Unsubscribe from a channel
   */
  static unsubscribe(channelId: string): boolean {
    try {
      const channel = this.activeChannels.get(channelId);
      
      if (channel) {
        supabase.removeChannel(channel);
        this.activeChannels.delete(channelId);
        return true;
      }
      
      return false;
    } catch (error) {
      logger.error(`Error unsubscribing from channel ${channelId}:`, error as Error);
      return false;
    }
  }

  /**
   * Unsubscribe from all channels
   */
  static unsubscribeAll(): void {
    try {
      this.activeChannels.forEach((channel) => {
        supabase.removeChannel(channel);
      });
      
      this.activeChannels.clear();
    } catch (error) {
      logger.error('Error unsubscribing from all channels:', error as Error);
    }
  }

  /**
   * Check if a channel is active
   */
  static isChannelActive(channelId: string): boolean {
    return this.activeChannels.has(channelId);
  }

  /**
   * Get count of active channels
   */
  static getActiveChannelCount(): number {
    return this.activeChannels.size;
  }

  /**
   * Check if real-time is working
   */
  static async checkRealtimeConnection(): Promise<boolean> {
    try {
      // Create a test channel
      const channel = supabase.channel('connection_test');
      
      // Wait for connection status
      const status = await new Promise<string>((resolve) => {
        const timeout = setTimeout(() => resolve('timeout'), 5000);
        
        channel.subscribe((status) => {
          clearTimeout(timeout);
          resolve(status);
        });
      });
      
      // Clean up
      supabase.removeChannel(channel);
      
      return status === 'SUBSCRIBED';
    } catch (error) {
      logger.error('Error checking real-time connection:', error as Error);
      return false;
    }
  }
}
