import logger from './logger';

/**
 * Error types for consistent error handling
 */
export enum ErrorType {
  VALIDATION = 'VALIDATION_ERROR',
  AUTHENTICATION = 'AUTHENTICATION_ERROR',
  AUTHORIZATION = 'AUTHORIZATION_ERROR',
  NOT_FOUND = 'NOT_FOUND_ERROR',
  NETWORK = 'NETWORK_ERROR',
  SERVER = 'SERVER_ERROR',
  DATABASE = 'DATABASE_ERROR',
  UNKNOWN = 'UNKNOWN_ERROR'
}

/**
 * Custom error class with additional properties
 */
export class AppError extends Error {
  type: ErrorType;
  statusCode?: number;
  details?: any;
  originalError?: Error;

  constructor(
    message: string,
    type: ErrorType = ErrorType.UNKNOWN,
    statusCode?: number,
    details?: any,
    originalError?: Error
  ) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.statusCode = statusCode;
    this.details = details;
    this.originalError = originalError;

    // Capture stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }

    // Add original error stack if available
    if (originalError && originalError.stack) {
      this.stack = `${this.stack}\nCaused by: ${originalError.stack}`;
    }
  }
}

/**
 * Create a validation error
 */
export const createValidationError = (message: string, details?: any): AppError => {
  return new AppError(message, ErrorType.VALIDATION, 400, details);
};

/**
 * Create an authentication error
 */
export const createAuthenticationError = (message: string): AppError => {
  return new AppError(message, ErrorType.AUTHENTICATION, 401);
};

/**
 * Create an authorization error
 */
export const createAuthorizationError = (message: string): AppError => {
  return new AppError(message, ErrorType.AUTHORIZATION, 403);
};

/**
 * Create a not found error
 */
export const createNotFoundError = (message: string): AppError => {
  return new AppError(message, ErrorType.NOT_FOUND, 404);
};

/**
 * Create a network error
 */
export const createNetworkError = (message: string, originalError?: Error): AppError => {
  return new AppError(message, ErrorType.NETWORK, 0, undefined, originalError);
};

/**
 * Create a server error
 */
export const createServerError = (message: string, statusCode?: number, originalError?: Error): AppError => {
  return new AppError(message, ErrorType.SERVER, statusCode, undefined, originalError);
};

/**
 * Create a database error
 */
export const createDatabaseError = (message: string, originalError?: Error): AppError => {
  return new AppError(message, ErrorType.DATABASE, 500, undefined, originalError);
};

/**
 * Handle errors consistently across the application
 */
export const handleError = (error: any, context: string = 'app'): AppError => {
  // Already an AppError, just log it
  if (error instanceof AppError) {
    logger.error(`${context}: ${error.message}`, error);
    return error;
  }

  // Handle Supabase errors
  if (error?.code && typeof error.message === 'string') {
    // Authentication errors
    if (error.code === 'auth/invalid-email' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
      const authError = createAuthenticationError('Invalid email or password');
      logger.error(`${context}: ${authError.message}`, error);
      return authError;
    }

    // Database errors
    if (error.code.startsWith('PGRST')) {
      const dbError = createDatabaseError(error.message, error);
      logger.error(`${context}: ${dbError.message}`, error);
      return dbError;
    }
  }

  // Network errors
  if (error?.message === 'Failed to fetch' || error?.message?.includes('Network Error')) {
    const networkError = createNetworkError('Network connection error. Please check your internet connection and try again.', error);
    logger.error(`${context}: ${networkError.message}`, error);
    return networkError;
  }

  // Default to unknown error
  const unknownError = new AppError(
    error?.message || 'An unexpected error occurred',
    ErrorType.UNKNOWN,
    500,
    undefined,
    error instanceof Error ? error : undefined
  );
  
  logger.error(`${context}: ${unknownError.message}`, error);
  return unknownError;
};

/**
 * Get user-friendly error message
 */
export const getUserFriendlyErrorMessage = (error: any): string => {
  if (error instanceof AppError) {
    switch (error.type) {
      case ErrorType.VALIDATION:
        return error.message;
      case ErrorType.AUTHENTICATION:
        return 'Authentication failed. Please check your credentials and try again.';
      case ErrorType.AUTHORIZATION:
        return 'You do not have permission to perform this action.';
      case ErrorType.NOT_FOUND:
        return 'The requested resource was not found.';
      case ErrorType.NETWORK:
        return 'Network connection error. Please check your internet connection and try again.';
      case ErrorType.SERVER:
      case ErrorType.DATABASE:
        return 'Server error. Please try again later.';
      default:
        return 'An unexpected error occurred. Please try again.';
    }
  }

  // Default message for non-AppError errors
  return 'An unexpected error occurred. Please try again.';
};

export default getUserFriendlyErrorMessage