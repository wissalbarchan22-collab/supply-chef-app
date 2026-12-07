import { createLogger } from './logger';

const logger = createLogger('network');

/**
 * Check if the device is online
 * 
 * @returns Whether the device is online
 */
export function isOnline(): boolean {
  return navigator.onLine;
}

/**
 * Add online/offline event listeners
 * 
 * @param onOnline - Callback for online event
 * @param onOffline - Callback for offline event
 * @returns Function to remove event listeners
 */
export function addNetworkListeners(
  onOnline: () => void,
  onOffline: () => void
): () => void {
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  
  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}

/**
 * Get connection information
 * 
 * @returns Connection information
 */
export function getConnectionInfo(): {
  online: boolean;
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
} {
  const info: {
    online: boolean;
    type?: string;
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
  } = {
    online: isOnline()
  };
  
  // Get connection information if available
  if ('connection' in navigator) {
    const connection = (navigator as any).connection;
    
    if (connection) {
      info.type = connection.type;
      info.effectiveType = connection.effectiveType;
      info.downlink = connection.downlink;
      info.rtt = connection.rtt;
    }
  }
  
  return info;
}

/**
 * Check if the connection is slow
 * 
 * @returns Whether the connection is slow
 */
export function isSlowConnection(): boolean {
  const info = getConnectionInfo();
  
  // Check if we have connection information
  if (!info.effectiveType) {
    return false;
  }
  
  // 2G or slower is considered slow
  if (info.effectiveType === '2g' || info.effectiveType === 'slow-2g') {
    return true;
  }
  
  // Low downlink is considered slow
  if (info.downlink !== undefined && info.downlink < 0.5) {
    return true;
  }
  
  // High RTT is considered slow
  if (info.rtt !== undefined && info.rtt > 500) {
    return true;
  }
  
  return false;
}

/**
 * Ping a URL to check connectivity
 * 
 * @param url - URL to ping
 * @param timeout - Timeout in milliseconds
 * @returns Promise that resolves with ping time in milliseconds
 */
export async function ping(
  url: string = window.location.origin,
  timeout: number = 5000
): Promise<number> {
  try {
    const start = performance.now();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    const end = performance.now();
    return end - start;
  } catch (error) {
    logger.error(`Error pinging ${url}:`, error as Error);
    throw error;
  }
}

/**
 * Check if a URL is reachable
 * 
 * @param url - URL to check
 * @param timeout - Timeout in milliseconds
 * @returns Whether the URL is reachable
 */
export async function isReachable(
  url: string = window.location.origin,
  timeout: number = 5000
): Promise<boolean> {
  try {
    await ping(url, timeout);
    return true;
  } catch (error) {
    return false;
  }
}

export default {
  isOnline,
  addNetworkListeners,
  getConnectionInfo,
  isSlowConnection,
  ping,
  isReachable
};