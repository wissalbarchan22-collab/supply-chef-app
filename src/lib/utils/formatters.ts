/**
 * Format a number as currency
 * 
 * @param value - Value to format
 * @param currency - Currency code
 * @param locale - Locale
 * @returns Formatted currency string
 */
export function formatCurrency(
  value: number,
  currency: string = 'USD',
  locale: string = 'en-US'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  } catch (error) {
    console.error('Error formatting currency:', error);
    return `${currency} ${value.toFixed(2)}`;
  }
}

/**
 * Format a number with commas
 * 
 * @param value - Value to format
 * @param decimalPlaces - Number of decimal places
 * @param locale - Locale
 * @returns Formatted number string
 */
export function formatNumber(
  value: number,
  decimalPlaces: number = 0,
  locale: string = 'en-US'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces
    }).format(value);
  } catch (error) {
    console.error('Error formatting number:', error);
    return value.toFixed(decimalPlaces);
  }
}

/**
 * Format a percentage
 * 
 * @param value - Value to format (0-1)
 * @param decimalPlaces - Number of decimal places
 * @param locale - Locale
 * @returns Formatted percentage string
 */
export function formatPercent(
  value: number,
  decimalPlaces: number = 0,
  locale: string = 'en-US'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces
    }).format(value);
  } catch (error) {
    console.error('Error formatting percentage:', error);
    return `${(value * 100).toFixed(decimalPlaces)}%`;
  }
}

/**
 * Format a phone number
 * 
 * @param phoneNumber - Phone number to format
 * @param countryCode - Country code
 * @returns Formatted phone number
 */
export function formatPhoneNumber(
  phoneNumber: string,
  countryCode: string = 'US'
): string {
  try {
    // Remove non-numeric characters
    const cleaned = phoneNumber.replace(/\D/g, '');
    
    // Format based on country code
    switch (countryCode) {
      case 'US':
        // Format as (XXX) XXX-XXXX
        if (cleaned.length === 10) {
          return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
        }
        break;
      case 'UK':
        // Format as XXXX XXX XXXX
        if (cleaned.length === 11) {
          return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
        }
        break;
    }
    
    // Default: return as is with country code
    return `+${countryCode} ${cleaned}`;
  } catch (error) {
    console.error('Error formatting phone number:', error);
    return phoneNumber;
  }
}

/**
 * Format a file size
 * 
 * @param bytes - File size in bytes
 * @param decimalPlaces - Number of decimal places
 * @returns Formatted file size string
 */
export function formatFileSize(bytes: number, decimalPlaces: number = 2): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimalPlaces))} ${sizes[i]}`;
}

/**
 * Truncate a string
 * 
 * @param str - String to truncate
 * @param maxLength - Maximum length
 * @param suffix - Suffix to add when truncated
 * @returns Truncated string
 */
export function truncate(str: string, maxLength: number, suffix: string = '...'): string {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength - suffix.length) + suffix;
}

/**
 * Capitalize a string
 * 
 * @param str - String to capitalize
 * @returns Capitalized string
 */
export function capitalize(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

/**
 * Title case a string
 * 
 * @param str - String to title case
 * @returns Title cased string
 */
export function titleCase(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export default {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatPhoneNumber,
  formatFileSize,
  truncate,
  capitalize,
  titleCase
};