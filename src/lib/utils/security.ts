import { v4 as uuidv4 } from 'uuid';
import { createLogger } from './logger';

const logger = createLogger('security');

/**
 * Generate a secure random token
 * 
 * @param length - Length of the token
 * @returns Secure random token
 */
export function generateSecureToken(length: number = 32): string {
  // Generate multiple UUIDs and combine them
  const uuids = [];
  while (uuids.join('').length < length) {
    uuids.push(uuidv4().replace(/-/g, ''));
  }
  
  // Trim to exact length
  return uuids.join('').substring(0, length);
}

/**
 * Sanitize user input to prevent XSS attacks
 * 
 * @param input - User input to sanitize
 * @returns Sanitized input
 */
export function sanitizeInput(input: string): string {
  if (!input) return '';
  
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Validate and sanitize URL to prevent open redirect vulnerabilities
 * 
 * @param url - URL to validate
 * @param allowedDomains - List of allowed domains
 * @returns Sanitized URL or null if invalid
 */
export function validateAndSanitizeUrl(url: string, allowedDomains: string[] = []): string | null {
  try {
    // Check if URL is relative
    if (url.startsWith('/')) {
      return url;
    }
    
    // Parse URL
    const parsedUrl = new URL(url);
    
    // Check if domain is allowed
    if (allowedDomains.length > 0) {
      const isAllowed = allowedDomains.some(domain => 
        parsedUrl.hostname === domain || parsedUrl.hostname.endsWith(`.${domain}`)
      );
      
      if (!isAllowed) {
        logger.warn(`Blocked redirect to non-allowed domain: ${parsedUrl.hostname}`);
        return null;
      }
    }
    
    return url;
  } catch (error) {
    logger.warn(`Invalid URL: ${url}`, error);
    return null;
  }
}

/**
 * Mask sensitive data for logging
 * 
 * @param data - Data to mask
 * @param fieldsToMask - Fields to mask
 * @returns Masked data
 */
export function maskSensitiveData<T extends Record<string, any>>(
  data: T,
  fieldsToMask: string[] = ['password', 'token', 'secret', 'key', 'credit_card']
): T {
  const maskedData = { ...data };
  
  for (const key of Object.keys(maskedData)) {
    // Check if field should be masked
    const shouldMask = fieldsToMask.some(field => 
      key.toLowerCase().includes(field.toLowerCase())
    );
    
    if (shouldMask && typeof maskedData[key] === 'string') {
      // Mask the value
      const value = maskedData[key] as string;
      if (value.length <= 4) {
        maskedData[key] = '****' as any;
      } else {
        maskedData[key] = `${value.substring(0, 2)}${'*'.repeat(value.length - 4)}${value.substring(value.length - 2)}` as any;
      }
    } else if (typeof maskedData[key] === 'object' && maskedData[key] !== null) {
      // Recursively mask nested objects
      maskedData[key] = maskSensitiveData(maskedData[key], fieldsToMask);
    }
  }
  
  return maskedData;
}

/**
 * Rate limiter for client-side functions
 */
class RateLimiter {
  private limits: Map<string, { count: number; resetTime: number }> = new Map();
  
  /**
   * Check if a function call is allowed
   * 
   * @param key - Unique key for the function
   * @param maxCalls - Maximum number of calls allowed
   * @param timeWindowMs - Time window in milliseconds
   * @returns Whether the call is allowed
   */
  isAllowed(key: string, maxCalls: number, timeWindowMs: number): boolean {
    const now = Date.now();
    const limit = this.limits.get(key);
    
    // If no limit exists or it has expired, create a new one
    if (!limit || now > limit.resetTime) {
      this.limits.set(key, {
        count: 1,
        resetTime: now + timeWindowMs
      });
      return true;
    }
    
    // Check if limit is reached
    if (limit.count >= maxCalls) {
      return false;
    }
    
    // Increment count
    limit.count++;
    return true;
  }
  
  /**
   * Reset rate limit for a key
   * 
   * @param key - Key to reset
   */
  reset(key: string): void {
    this.limits.delete(key);
  }
}

export const rateLimiter = new RateLimiter();

export default maskSensitiveData