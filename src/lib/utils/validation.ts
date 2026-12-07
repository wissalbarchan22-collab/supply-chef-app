import { z } from 'zod';
import { createValidationError } from './errorHandler';

/**
 * Validate data against a Zod schema
 * 
 * @param schema - Zod schema to validate against
 * @param data - Data to validate
 * @returns Validated data
 * @throws ValidationError if validation fails
 */
export function validateWithZod<T>(schema: z.ZodType<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const formattedErrors = error.errors.map(err => ({
        path: err.path.join('.'),
        message: err.message
      }));
      
      throw createValidationError(
        'Validation failed',
        formattedErrors
      );
    }
    
    throw error;
  }
}

/**
 * Common validation schemas
 */

// UUID validation
export const uuidSchema = z.string().uuid('Invalid UUID format');

// Email validation
export const emailSchema = z.string().email('Invalid email address');

// Password validation (at least 8 characters, 1 uppercase, 1 lowercase, 1 number)
export const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// Phone number validation (basic format)
export const phoneSchema = z.string()
  .regex(/^\+?[0-9]{10,15}$/, 'Invalid phone number format');

// Business name validation
export const businessNameSchema = z.string()
  .min(2, 'Business name must be at least 2 characters')
  .max(100, 'Business name must be at most 100 characters');

// Product schema
export const productSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  unit: z.string().min(1, 'Unit is required'),
  price: z.number().positive('Price must be positive'),
  category: z.string().optional(),
  description: z.string().optional(),
  image: z.string().url('Invalid image URL').optional().nullable(),
  brand: z.string().optional().nullable(),
  minimum_order: z.string().optional().nullable()
});

// Supplier schema
export const supplierSchema = z.object({
  name: z.string().min(1, 'Supplier name is required'),
  category: z.string().min(1, 'Category is required'),
  logo: z.string().url('Invalid logo URL').optional().nullable(),
  description: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  cutoff_time: z.string().optional().nullable(),
  contact_email: z.string().email('Invalid email').optional().nullable(),
  contact_phone: z.string().optional().nullable(),
  preferred_contact: z.enum(['email', 'phone', 'sms', 'whatsapp']).optional()
});

// Order schema
export const orderSchema = z.object({
  supplier_id: uuidSchema,
  delivery_date: z.string().min(1, 'Delivery date is required'),
  delivery_time: z.string().min(1, 'Delivery time is required'),
  items: z.array(
    z.object({
      product_id: uuidSchema,
      quantity: z.number().positive('Quantity must be positive'),
      unit_price: z.number().nonnegative('Unit price must be non-negative')
    })
  ).min(1, 'At least one item is required'),
  note: z.string().optional().nullable()
});

// Storage area schema
export const storageAreaSchema = z.object({
  name: z.string().min(1, 'Storage area name is required'),
  description: z.string().optional().nullable()
});

export default validateWithZod