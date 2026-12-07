/**
 * Parameter validation utilities for API requests
 */

/**
 * Validate a required parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @throws Error if the parameter is missing
 */
export function validateRequired(param: any, name: string): void {
  if (param === undefined || param === null || param === '') {
    throw new Error(`${name} is required`);
  }
}

/**
 * Validate a UUID parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @throws Error if the parameter is not a valid UUID
 */
export function validateUuid(param: string, name: string): void {
  validateRequired(param, name);
  
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(param)) {
    throw new Error(`${name} must be a valid UUID`);
  }
}

/**
 * Validate a numeric parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @param options - Validation options
 * @throws Error if the parameter is not a valid number
 */
export function validateNumber(
  param: any, 
  name: string, 
  options: { min?: number; max?: number; integer?: boolean } = {}
): void {
  validateRequired(param, name);
  
  const num = Number(param);
  if (isNaN(num)) {
    throw new Error(`${name} must be a number`);
  }
  
  if (options.min !== undefined && num < options.min) {
    throw new Error(`${name} must be at least ${options.min}`);
  }
  
  if (options.max !== undefined && num > options.max) {
    throw new Error(`${name} must be at most ${options.max}`);
  }
  
  if (options.integer && !Number.isInteger(num)) {
    throw new Error(`${name} must be an integer`);
  }
}

/**
 * Validate a date parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @throws Error if the parameter is not a valid date
 */
export function validateDate(param: string, name: string): void {
  validateRequired(param, name);
  
  const date = new Date(param);
  if (isNaN(date.getTime())) {
    throw new Error(`${name} must be a valid date`);
  }
}

/**
 * Validate a string parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @param options - Validation options
 * @throws Error if the parameter is not a valid string
 */
export function validateString(
  param: string, 
  name: string, 
  options: { minLength?: number; maxLength?: number; pattern?: RegExp } = {}
): void {
  validateRequired(param, name);
  
  if (typeof param !== 'string') {
    throw new Error(`${name} must be a string`);
  }
  
  if (options.minLength !== undefined && param.length < options.minLength) {
    throw new Error(`${name} must be at least ${options.minLength} characters`);
  }
  
  if (options.maxLength !== undefined && param.length > options.maxLength) {
    throw new Error(`${name} must be at most ${options.maxLength} characters`);
  }
  
  if (options.pattern !== undefined && !options.pattern.test(param)) {
    throw new Error(`${name} has an invalid format`);
  }
}

/**
 * Validate an enum parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @param allowedValues - The allowed values
 * @throws Error if the parameter is not one of the allowed values
 */
export function validateEnum(param: string, name: string, allowedValues: string[]): void {
  validateRequired(param, name);
  
  if (!allowedValues.includes(param)) {
    throw new Error(`${name} must be one of: ${allowedValues.join(', ')}`);
  }
}

/**
 * Validate pagination parameters
 * 
 * @param page - The page number
 * @param limit - The number of items per page
 * @throws Error if the parameters are invalid
 */
export function validatePagination(page?: number, limit?: number): void {
  if (page !== undefined) {
    validateNumber(page, 'page', { min: 1, integer: true });
  }
  
  if (limit !== undefined) {
    validateNumber(limit, 'limit', { min: 1, max: 100, integer: true });
  }
}

/**
 * Validate sort parameters
 * 
 * @param sortBy - The field to sort by
 * @param sortDir - The sort direction
 * @param allowedFields - The allowed fields to sort by
 * @throws Error if the parameters are invalid
 */
export function validateSort(sortBy?: string, sortDir?: string, allowedFields?: string[]): void {
  if (sortBy !== undefined) {
    validateString(sortBy, 'sortBy');
    
    if (allowedFields && !allowedFields.includes(sortBy)) {
      throw new Error(`sortBy must be one of: ${allowedFields.join(', ')}`);
    }
  }
  
  if (sortDir !== undefined) {
    validateEnum(sortDir, 'sortDir', ['asc', 'desc']);
  }
}

/**
 * Validate a route parameter
 * 
 * @param param - The parameter to validate
 * @param name - The name of the parameter
 * @param type - The type of validation to perform
 * @throws Error if the parameter is invalid
 */
export function validateRouteParam(
  param: string, 
  name: string, 
  type: 'uuid' | 'number' | 'string' = 'string'
): void {
  validateRequired(param, name);
  
  switch (type) {
    case 'uuid':
      validateUuid(param, name);
      break;
    case 'number':
      validateNumber(param, name);
      break;
    case 'string':
      validateString(param, name);
      break;
  }
}