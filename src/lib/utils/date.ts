import { format, formatDistance, parseISO, isValid, addDays, addMonths, isAfter, isBefore, isEqual } from 'date-fns';

/**
 * Format a date string
 * 
 * @param date - Date to format
 * @param formatString - Format string
 * @returns Formatted date string
 */
export function formatDate(date: Date | string | number | null | undefined, formatString: string = 'yyyy-MM-dd'): string {
  if (date === null || date === undefined) {
    return '';
  }
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
    
    if (!isValid(dateObj)) {
      return ''; // Return empty string for invalid dates
    }
    
    return format(dateObj, formatString);
  } catch (error) {
    console.error('Error formatting date:', error);
    return ''; // Return empty string on error
  }
}

/**
 * Format a date relative to now
 * 
 * @param date - Date to format
 * @param baseDate - Base date (defaults to now)
 * @returns Relative date string
 */
export function formatRelative(date: Date | string | number, baseDate: Date = new Date()): string {
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
    
    if (!isValid(dateObj)) {
      throw new Error('Invalid date');
    }
    
    return formatDistance(dateObj, baseDate, { addSuffix: true });
  } catch (error) {
    console.error('Error formatting relative date:', error);
    return 'Invalid date';
  }
}

/**
 * Parse a date string
 * 
 * @param dateString - Date string to parse
 * @returns Parsed date
 */
export function parseDate(dateString: string): Date {
  const date = parseISO(dateString);
  
  if (!isValid(date)) {
    throw new Error('Invalid date string');
  }
  
  return date;
}

/**
 * Check if a date is in the future
 * 
 * @param date - Date to check
 * @param baseDate - Base date (defaults to now)
 * @returns Whether the date is in the future
 */
export function isFuture(date: Date | string | number, baseDate: Date = new Date()): boolean {
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
    
    if (!isValid(dateObj)) {
      throw new Error('Invalid date');
    }
    
    return isAfter(dateObj, baseDate);
  } catch (error) {
    console.error('Error checking if date is in future:', error);
    return false;
  }
}

/**
 * Check if a date is in the past
 * 
 * @param date - Date to check
 * @param baseDate - Base date (defaults to now)
 * @returns Whether the date is in the past
 */
export function isPast(date: Date | string | number, baseDate: Date = new Date()): boolean {
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
    
    if (!isValid(dateObj)) {
      throw new Error('Invalid date');
    }
    
    return isBefore(dateObj, baseDate);
  } catch (error) {
    console.error('Error checking if date is in past:', error);
    return false;
  }
}

/**
 * Check if a date is today
 * 
 * @param date - Date to check
 * @returns Whether the date is today
 */
export function isToday(date: Date | string | number): boolean {
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
    
    if (!isValid(dateObj)) {
      throw new Error('Invalid date');
    }
    
    const today = new Date();
    
    return (
      dateObj.getDate() === today.getDate() &&
      dateObj.getMonth() === today.getMonth() &&
      dateObj.getFullYear() === today.getFullYear()
    );
  } catch (error) {
    console.error('Error checking if date is today:', error);
    return false;
  }
}

/**
 * Get date range for a period
 * 
 * @param period - Period ('day', 'week', 'month', 'year')
 * @param baseDate - Base date (defaults to now)
 * @returns Date range [start, end]
 */
export function getDateRange(
  period: 'day' | 'week' | 'month' | 'year',
  baseDate: Date = new Date()
): [Date, Date] {
  const start = new Date(baseDate);
  const end = new Date(baseDate);
  
  // Reset time to start of day
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  
  switch (period) {
    case 'day':
      // Start and end are already set correctly
      break;
    case 'week':
      // Start of week (Sunday)
      start.setDate(start.getDate() - start.getDay());
      // End of week (Saturday)
      end.setDate(end.getDate() + (6 - end.getDay()));
      break;
    case 'month':
      // Start of month
      start.setDate(1);
      // End of month
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
      break;
    case 'year':
      // Start of year
      start.setMonth(0, 1);
      // End of year
      end.setMonth(11, 31);
      break;
  }
  
  return [start, end];
}

export default {
  formatDate,
  formatRelative,
  parseDate,
  isFuture,
  isPast,
  isToday,
  getDateRange
};