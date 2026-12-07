import { createLogger } from './logger';

const logger = createLogger('performance');

/**
 * Measure the execution time of a function
 * 
 * @param fn - Function to measure
 * @param name - Name of the function for logging
 * @returns Function result
 */
export async function measureExecutionTime<T>(fn: () => Promise<T>, name: string): Promise<T> {
  const start = performance.now();
  try {
    return await fn();
  } finally {
    const end = performance.now();
    const duration = end - start;
    logger.debug(`${name} execution time: ${duration.toFixed(2)}ms`);
    
    // Report to monitoring service if duration exceeds threshold
    if (duration > 1000) {
      logger.warn(`Slow operation detected: ${name} took ${duration.toFixed(2)}ms`);
      // This would be replaced with actual monitoring service
      // Example: reportPerformanceMetric(name, duration);
    }
  }
}

/**
 * Debounce a function
 * 
 * @param fn - Function to debounce
 * @param delay - Delay in milliseconds
 * @returns Debounced function
 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: number | undefined;
  
  return function(this: any, ...args: Parameters<T>): void {
    clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Throttle a function
 * 
 * @param fn - Function to throttle
 * @param limit - Limit in milliseconds
 * @returns Throttled function
 */
export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  let timeoutId: number | undefined;
  
  return function(this: any, ...args: Parameters<T>): void {
    const now = Date.now();
    
    if (now - lastCall < limit) {
      clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        lastCall = now;
        fn.apply(this, args);
      }, limit - (now - lastCall));
      return;
    }
    
    lastCall = now;
    fn.apply(this, args);
  };
}

/**
 * Memoize a function
 * 
 * @param fn - Function to memoize
 * @param keyFn - Function to generate cache key
 * @returns Memoized function
 */
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  keyFn: (...args: Parameters<T>) => string = (...args) => JSON.stringify(args)
): (...args: Parameters<T>) => ReturnType<T> {
  const cache = new Map<string, ReturnType<T>>();
  
  return function(this: any, ...args: Parameters<T>): ReturnType<T> {
    const key = keyFn.apply(this, args);
    
    if (cache.has(key)) {
      return cache.get(key)!;
    }
    
    const result = fn.apply(this, args);
    cache.set(key, result);
    return result;
  };
}

/**
 * Create a lazy-loaded value
 * 
 * @param factory - Factory function to create the value
 * @returns Function that returns the lazy-loaded value
 */
export function lazy<T>(factory: () => T): () => T {
  let value: T | undefined;
  let initialized = false;
  
  return function(): T {
    if (!initialized) {
      value = factory();
      initialized = true;
    }
    
    return value!;
  };
}

export default lazy