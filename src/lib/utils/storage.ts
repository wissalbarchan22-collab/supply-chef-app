import { createLogger } from './logger';

const logger = createLogger('storage');

/**
 * Storage utility for consistent localStorage and sessionStorage access
 */
export class Storage {
  private prefix: string;
  private storage: globalThis.Storage;
  
  /**
   * Create a new Storage instance
   * 
   * @param type - Storage type ('local' or 'session')
   * @param prefix - Key prefix
   */
  constructor(type: 'local' | 'session' = 'local', prefix: string = 'supplychef:') {
    this.prefix = prefix;
    this.storage = type === 'local' ? window.localStorage : window.sessionStorage;
  }
  
  /**
   * Get a value from storage
   * 
   * @param key - Storage key
   * @param defaultValue - Default value if key doesn't exist
   * @returns Stored value or default value
   */
  get<T>(key: string, defaultValue?: T): T | undefined {
    try {
      const item = this.storage.getItem(this.prefix + key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
      logger.error(`Error getting item "${key}" from storage:`, error as Error);
      return defaultValue;
    }
  }
  
  /**
   * Set a value in storage
   * 
   * @param key - Storage key
   * @param value - Value to store
   */
  set<T>(key: string, value: T): void {
    try {
      this.storage.setItem(this.prefix + key, JSON.stringify(value));
    } catch (error) {
      logger.error(`Error setting item "${key}" in storage:`, error as Error);
    }
  }
  
  /**
   * Remove a value from storage
   * 
   * @param key - Storage key
   */
  remove(key: string): void {
    try {
      this.storage.removeItem(this.prefix + key);
    } catch (error) {
      logger.error(`Error removing item "${key}" from storage:`, error as Error);
    }
  }
  
  /**
   * Check if a key exists in storage
   * 
   * @param key - Storage key
   * @returns Whether the key exists
   */
  has(key: string): boolean {
    return this.storage.getItem(this.prefix + key) !== null;
  }
  
  /**
   * Clear all values with the current prefix
   */
  clear(): void {
    try {
      // Only clear items with the current prefix
      const keysToRemove = [];
      
      for (let i = 0; i < this.storage.length; i++) {
        const key = this.storage.key(i);
        if (key && key.startsWith(this.prefix)) {
          keysToRemove.push(key);
        }
      }
      
      keysToRemove.forEach(key => {
        this.storage.removeItem(key);
      });
    } catch (error) {
      logger.error('Error clearing storage:', error as Error);
    }
  }
  
  /**
   * Get all keys with the current prefix
   * 
   * @returns Array of keys
   */
  keys(): string[] {
    const keys = [];
    
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (key && key.startsWith(this.prefix)) {
        keys.push(key.substring(this.prefix.length));
      }
    }
    
    return keys;
  }
  
  /**
   * Get all values with the current prefix
   * 
   * @returns Record of key-value pairs
   */
  getAll(): Record<string, any> {
    const result: Record<string, any> = {};
    
    this.keys().forEach(key => {
      result[key] = this.get(key);
    });
    
    return result;
  }
}

// Create singleton instances
export const localStorage = new Storage('local');
export const sessionStorage = new Storage('session');

export default {
  local: localStorage,
  session: sessionStorage
};