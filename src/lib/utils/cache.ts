/**
 * Simple in-memory cache implementation
 */
export class Cache<T> {
  private cache: Map<string, { value: T; expiry: number }> = new Map();
  
  /**
   * Get a value from the cache
   * 
   * @param key - Cache key
   * @returns Cached value or undefined if not found or expired
   */
  get(key: string): T | undefined {
    const item = this.cache.get(key);
    
    // Return undefined if item doesn't exist or has expired
    if (!item || (item.expiry !== 0 && Date.now() > item.expiry)) {
      if (item) {
        this.cache.delete(key); // Clean up expired item
      }
      return undefined;
    }
    
    return item.value;
  }
  
  /**
   * Set a value in the cache
   * 
   * @param key - Cache key
   * @param value - Value to cache
   * @param ttlMs - Time to live in milliseconds (0 for no expiry)
   */
  set(key: string, value: T, ttlMs: number = 0): void {
    const expiry = ttlMs === 0 ? 0 : Date.now() + ttlMs;
    this.cache.set(key, { value, expiry });
  }
  
  /**
   * Check if a key exists in the cache and is not expired
   * 
   * @param key - Cache key
   * @returns Whether the key exists and is not expired
   */
  has(key: string): boolean {
    const item = this.cache.get(key);
    
    if (!item) {
      return false;
    }
    
    // Check if item has expired
    if (item.expiry !== 0 && Date.now() > item.expiry) {
      this.cache.delete(key); // Clean up expired item
      return false;
    }
    
    return true;
  }
  
  /**
   * Delete a value from the cache
   * 
   * @param key - Cache key
   * @returns Whether the key was deleted
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }
  
  /**
   * Clear all values from the cache
   */
  clear(): void {
    this.cache.clear();
  }
  
  /**
   * Get the number of items in the cache
   */
  get size(): number {
    return this.cache.size;
  }
  
  /**
   * Get all keys in the cache
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }
  
  /**
   * Clean up expired items
   * 
   * @returns Number of items removed
   */
  cleanup(): number {
    const now = Date.now();
    let count = 0;
    
    for (const [key, item] of this.cache.entries()) {
      if (item.expiry !== 0 && now > item.expiry) {
        this.cache.delete(key);
        count++;
      }
    }
    
    return count;
  }
}

// Create singleton cache instances for different purposes
export const apiCache = new Cache<any>();
export const uiCache = new Cache<any>();

// Set up periodic cleanup
const CLEANUP_INTERVAL_MS = 60 * 1000; // 1 minute
setInterval(() => {
  apiCache.cleanup();
  uiCache.cleanup();
}, CLEANUP_INTERVAL_MS);

/**
 * Cache decorator for class methods
 * 
 * @param ttlMs - Time to live in milliseconds
 * @param keyPrefix - Prefix for cache keys
 * @returns Method decorator
 */
export function cacheable(ttlMs: number = 5 * 60 * 1000, keyPrefix: string = '') {
  return function(
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    
    descriptor.value = function(...args: any[]) {
      const key = `${keyPrefix}:${propertyKey}:${JSON.stringify(args)}`;
      
      // Check cache first
      const cachedResult = apiCache.get(key);
      if (cachedResult !== undefined) {
        return cachedResult;
      }
      
      // Call original method
      const result = originalMethod.apply(this, args);
      
      // Cache the result
      if (result instanceof Promise) {
        // For async methods
        return result.then((resolvedResult: any) => {
          apiCache.set(key, resolvedResult, ttlMs);
          return resolvedResult;
        });
      } else {
        // For sync methods
        apiCache.set(key, result, ttlMs);
        return result;
      }
    };
    
    return descriptor;
  };
}

export default cacheable