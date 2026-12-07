/**
 * Logger utility for consistent logging across the application
 */

// Log levels
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error'
}

// Current environment
const isProduction = import.meta.env.PROD;
const isTest = import.meta.env.MODE === 'test';

// Default log level based on environment
const DEFAULT_LOG_LEVEL = isProduction ? LogLevel.WARN : LogLevel.DEBUG;

// Get log level from environment or use default
const LOG_LEVEL = (import.meta.env.VITE_LOG_LEVEL as LogLevel) || DEFAULT_LOG_LEVEL;

// Log level priority
const LOG_LEVEL_PRIORITY = {
  [LogLevel.DEBUG]: 0,
  [LogLevel.INFO]: 1,
  [LogLevel.WARN]: 2,
  [LogLevel.ERROR]: 3
};

// Check if a log level should be displayed
const shouldLog = (level: LogLevel): boolean => {
  if (isTest) return false; // Don't log in test environment
  return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[LOG_LEVEL];
};

// Format log message with timestamp and module
const formatMessage = (module: string, message: string): string => {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${module}] ${message}`;
};

// Create error object with stack trace
const createError = (message: string, originalError?: Error): Error => {
  const error = new Error(message);
  if (originalError) {
    error.stack = `${error.stack}\nCaused by: ${originalError.stack}`;
  }
  return error;
};

// Main logger class
export class Logger {
  private module: string;

  constructor(module: string) {
    this.module = module;
  }

  debug(message: string, ...args: any[]): void {
    if (shouldLog(LogLevel.DEBUG)) {
      console.debug(formatMessage(this.module, message), ...args);
    }
  }

  info(message: string, ...args: any[]): void {
    if (shouldLog(LogLevel.INFO)) {
      console.info(formatMessage(this.module, message), ...args);
    }
  }

  warn(message: string, ...args: any[]): void {
    if (shouldLog(LogLevel.WARN)) {
      console.warn(formatMessage(this.module, message), ...args);
    }
  }

  error(message: string, error?: Error, ...args: any[]): void {
    if (shouldLog(LogLevel.ERROR)) {
      if (error) {
        console.error(formatMessage(this.module, message), error, ...args);
      } else {
        console.error(formatMessage(this.module, message), ...args);
      }
    }

    // In production, send errors to monitoring service
    if (isProduction) {
      this.reportError(message, error);
    }
  }

  // Report error to monitoring service
  private reportError(message: string, error?: Error): void {
    // This would be replaced with actual error reporting service
    // For example: Sentry, LogRocket, etc.
    const errorToReport = error || createError(message);
    
    // Example implementation:
    // Sentry.captureException(errorToReport, {
    //   extra: {
    //     module: this.module,
    //     message
    //   }
    // });
  }
}

// Create logger factory
export const createLogger = (module: string): Logger => {
  return new Logger(module);
};

// Default logger
export default createLogger('app');