import { createLogger } from './logger';

const logger = createLogger('monitoring');

/**
 * Performance metrics
 */
interface PerformanceMetrics {
  // Navigation timing
  navigationStart?: number;
  loadEventEnd?: number;
  domContentLoaded?: number;
  firstPaint?: number;
  firstContentfulPaint?: number;
  
  // Resource timing
  resources?: {
    name: string;
    duration: number;
    size?: number;
    type?: string;
  }[];
  
  // Custom metrics
  customMetrics?: Record<string, number>;
}

/**
 * Monitoring service for tracking performance and errors
 */
class MonitoringService {
  private isInitialized = false;
  
  /**
   * Initialize monitoring service
   */
  initialize(): void {
    this.isInitialized = true;
    
    // Set up error listeners
    window.addEventListener('error', this.handleError);
    window.addEventListener('unhandledrejection', this.handlePromiseRejection);
    
    // This would be replaced with actual monitoring initialization
    // Example: Sentry.init({ dsn: import.meta.env.VITE_SENTRY_DSN });
    
    logger.info('Monitoring initialized');
  }
  
  /**
   * Clean up monitoring service
   */
  cleanup(): void {
    window.removeEventListener('error', this.handleError);
    window.removeEventListener('unhandledrejection', this.handlePromiseRejection);
    
    this.isInitialized = false;
    
    logger.info('Monitoring cleaned up');
  }
  
  /**
   * Handle JavaScript errors
   */
  private handleError = (event: ErrorEvent): void => {
    logger.error('Uncaught error:', event.error);
    
    // This would be replaced with actual error reporting
    // Example: Sentry.captureException(event.error);
  };
  
  /**
   * Handle unhandled promise rejections
   */
  private handlePromiseRejection = (event: PromiseRejectionEvent): void => {
    logger.error('Unhandled promise rejection:', event.reason);
    
    // This would be replaced with actual error reporting
    // Example: Sentry.captureException(event.reason);
  };
  
  /**
   * Capture performance metrics
   */
  capturePerformanceMetrics(): PerformanceMetrics {
    if (!this.isInitialized) {
      logger.warn('Monitoring not initialized');
      return {};
    }
    
    if (!window.performance) {
      logger.warn('Performance API not supported');
      return {};
    }
    
    // Navigation timing
    const timing = window.performance.timing;
    const navigationStart = timing.navigationStart;
    
    // Resource timing
    const resources = Array.from(window.performance.getEntriesByType('resource'))
      .map(entry => {
        const resource = entry as PerformanceResourceTiming;
        return {
          name: resource.name,
          duration: resource.duration,
          size: resource.transferSize,
          type: resource.initiatorType
        };
      });
    
    // First paint and first contentful paint
    let firstPaint = 0;
    let firstContentfulPaint = 0;
    
    const paintEntries = window.performance.getEntriesByType('paint');
    for (const entry of paintEntries) {
      if (entry.name === 'first-paint') {
        firstPaint = entry.startTime;
      } else if (entry.name === 'first-contentful-paint') {
        firstContentfulPaint = entry.startTime;
      }
    }
    
    const metrics: PerformanceMetrics = {
      navigationStart,
      loadEventEnd: timing.loadEventEnd - navigationStart,
      domContentLoaded: timing.domContentLoadedEventEnd - navigationStart,
      firstPaint,
      firstContentfulPaint,
      resources
    };
    
    // This would be replaced with actual monitoring implementation
    // Example: Sentry.captureMessage('Performance metrics', { extra: metrics });
    
    logger.debug('Performance metrics captured', metrics);
    
    return metrics;
  }
  
  /**
   * Track a custom metric
   * 
   * @param name - Metric name
   * @param value - Metric value
   */
  trackCustomMetric(name: string, value: number): void {
    if (!this.isInitialized) {
      logger.warn('Monitoring not initialized');
      return;
    }
    
    // This would be replaced with actual monitoring implementation
    // Example: Sentry.captureMessage('Custom metric', { extra: { name, value } });
    
    logger.debug('Custom metric tracked', { name, value });
  }
  
  /**
   * Report an error
   * 
   * @param error - Error to report
   * @param context - Error context
   */
  reportError(error: Error, context?: string): void {
    if (!this.isInitialized) {
      logger.warn('Monitoring not initialized');
      return;
    }
    
    logger.error(`Error in ${context || 'unknown context'}:`, error);
    
    // This would be replaced with actual error reporting
    // Example: Sentry.captureException(error, { extra: { context } });
  }
}

// Create singleton instance
export const monitoring = new MonitoringService();

export default monitoring;