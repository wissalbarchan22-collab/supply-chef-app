/**
 * Helper functions for common tasks
 */

/**
 * Generate a random string
 * 
 * @param length - Length of the string
 * @param chars - Characters to use
 * @returns Random string
 */
export function randomString(
  length: number = 8,
  chars: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
): string {
  let result = '';
  const charsLength = chars.length;
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * charsLength));
  }
  
  return result;
}

/**
 * Deep clone an object
 * 
 * @param obj - Object to clone
 * @returns Cloned object
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (obj instanceof Date) {
    return new Date(obj.getTime()) as any;
  }
  
  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as any;
  }
  
  if (obj instanceof Object) {
    const copy: Record<string, any> = {};
    
    Object.keys(obj).forEach(key => {
      copy[key] = deepClone((obj as Record<string, any>)[key]);
    });
    
    return copy as T;
  }
  
  throw new Error(`Unable to copy object: ${obj}`);
}

/**
 * Deep merge objects
 * 
 * @param target - Target object
 * @param sources - Source objects
 * @returns Merged object
 */
export function deepMerge<T>(target: T, ...sources: Partial<T>[]): T {
  if (!sources.length) return target;
  
  const source = sources.shift();
  
  if (source === undefined) return target;
  
  if (isMergeableObject(target) && isMergeableObject(source)) {
    Object.keys(source).forEach(key => {
      if (isMergeableObject(source[key as keyof typeof source])) {
        if (!target[key as keyof typeof target]) {
          (target as any)[key] = {};
        }
        
        deepMerge(
          target[key as keyof typeof target],
          source[key as keyof typeof source]
        );
      } else {
        (target as any)[key] = source[key as keyof typeof source];
      }
    });
  }
  
  return deepMerge(target, ...sources);
}

/**
 * Check if an object is mergeable
 * 
 * @param item - Item to check
 * @returns Whether the item is mergeable
 */
function isMergeableObject(item: any): boolean {
  return isObject(item) && !Array.isArray(item);
}

/**
 * Check if a value is an object
 * 
 * @param item - Item to check
 * @returns Whether the item is an object
 */
function isObject(item: any): boolean {
  return item !== null && typeof item === 'object';
}

/**
 * Group an array by a key
 * 
 * @param array - Array to group
 * @param key - Key to group by
 * @returns Grouped object
 */
export function groupBy<T>(array: T[], key: keyof T): Record<string, T[]> {
  return array.reduce((result, item) => {
    const groupKey = String(item[key]);
    
    if (!result[groupKey]) {
      result[groupKey] = [];
    }
    
    result[groupKey].push(item);
    
    return result;
  }, {} as Record<string, T[]>);
}

/**
 * Sort an array by a key
 * 
 * @param array - Array to sort
 * @param key - Key to sort by
 * @param direction - Sort direction
 * @returns Sorted array
 */
export function sortBy<T>(
  array: T[],
  key: keyof T,
  direction: 'asc' | 'desc' = 'asc'
): T[] {
  return [...array].sort((a, b) => {
    const valueA = a[key];
    const valueB = b[key];
    
    if (valueA === valueB) return 0;
    
    const comparison = valueA < valueB ? -1 : 1;
    
    return direction === 'asc' ? comparison : -comparison;
  });
}

/**
 * Filter an array by a search term
 * 
 * @param array - Array to filter
 * @param searchTerm - Search term
 * @param keys - Keys to search in
 * @returns Filtered array
 */
export function filterBySearchTerm<T>(
  array: T[],
  searchTerm: string,
  keys: (keyof T)[]
): T[] {
  if (!searchTerm) return array;
  
  const term = searchTerm.toLowerCase();
  
  return array.filter(item => {
    return keys.some(key => {
      const value = item[key];
      
      if (value === null || value === undefined) return false;
      
      return String(value).toLowerCase().includes(term);
    });
  });
}

/**
 * Chunk an array into smaller arrays
 * 
 * @param array - Array to chunk
 * @param size - Chunk size
 * @returns Array of chunks
 */
export function chunk<T>(array: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(array.length / size) }, (_, index) => {
    return array.slice(index * size, index * size + size);
  });
}

/**
 * Get a nested property from an object
 * 
 * @param obj - Object to get property from
 * @param path - Property path (e.g. 'user.address.city')
 * @param defaultValue - Default value if property doesn't exist
 * @returns Property value or default value
 */
export function getNestedProperty<T>(
  obj: Record<string, any>,
  path: string,
  defaultValue?: T
): T | undefined {
  const keys = path.split('.');
  let result = obj;
  
  for (const key of keys) {
    if (result === undefined || result === null) {
      return defaultValue;
    }
    
    result = result[key];
  }
  
  return result === undefined ? defaultValue : result;
}

/**
 * Set a nested property in an object
 * 
 * @param obj - Object to set property in
 * @param path - Property path (e.g. 'user.address.city')
 * @param value - Value to set
 * @returns Updated object
 */
export function setNestedProperty<T>(
  obj: Record<string, any>,
  path: string,
  value: T
): Record<string, any> {
  const keys = path.split('.');
  const lastKey = keys.pop();
  
  if (!lastKey) {
    return obj;
  }
  
  let current = obj;
  
  for (const key of keys) {
    if (current[key] === undefined || current[key] === null) {
      current[key] = {};
    }
    
    current = current[key];
  }
  
  current[lastKey] = value;
  
  return obj;
}

/**
 * Convert a string to kebab-case
 * @param str - String to convert
 * @returns Kebab-cased string
 */
export function kebabCase(str: string): string {
  return str
    .replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2')
    .toLowerCase();
}

/**
 * Check if a string is a valid UUID
 * @param str - String to check
 * @returns Whether the string is a valid UUID
 */
export function isValidUuid(str: string): boolean {
  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  return uuidRegex.test(str);
}

export default {
  randomString,
  deepClone,
  deepMerge,
  groupBy,
  sortBy,
  filterBySearchTerm,
  chunk,
  getNestedProperty,
  setNestedProperty,
  kebabCase,
  isValidUuid
};
