
import {
  uuidSchema,
  emailSchema,
  passwordSchema,
  phoneSchema,
  businessNameSchema,
  productSchema,
  supplierSchema,
  orderSchema,
  storageAreaSchema,
  validateWithZod
} from './validation';
import { z } from 'zod';

describe('Validation Schemas', () => {
  describe('uuidSchema', () => {
    it('should validate a correct UUID', () => {
      expect(() => uuidSchema.parse('a1b2c3d4-e5f6-7890-1234-567890abcdef')).not.toThrow();
    });

    it('should throw an error for an invalid UUID', () => {
      expect(() => uuidSchema.parse('not-a-uuid')).toThrow();
    });
  });

  describe('emailSchema', () => {
    it('should validate a correct email', () => {
      expect(() => emailSchema.parse('test@example.com')).not.toThrow();
    });

    it('should throw an error for an invalid email', () => {
      expect(() => emailSchema.parse('not-an-email')).toThrow();
    });
  });

  describe('passwordSchema', () => {
    it('should validate a correct password', () => {
      expect(() => passwordSchema.parse('Password123')).not.toThrow();
    });

    it('should throw an error for a password that is too short', () => {
      expect(() => passwordSchema.parse('Pass1')).toThrow();
    });

    it('should throw an error for a password without an uppercase letter', () => {
      expect(() => passwordSchema.parse('password123')).toThrow();
    });

    it('should throw an error for a password without a lowercase letter', () => {
      expect(() => passwordSchema.parse('PASSWORD123')).toThrow();
    });

    it('should throw an error for a password without a number', () => {
      expect(() => passwordSchema.parse('Password')).toThrow();
    });
  });

  describe('phoneSchema', () => {
    it('should validate a correct phone number', () => {
      expect(() => phoneSchema.parse('+12345678901')).not.toThrow();
    });

    it('should throw an error for an invalid phone number', () => {
      expect(() => phoneSchema.parse('not-a-phone-number')).toThrow();
    });
  });

  describe('businessNameSchema', () => {
    it('should validate a correct business name', () => {
      expect(() => businessNameSchema.parse('My Business')).not.toThrow();
    });

    it('should throw an error for a business name that is too short', () => {
      expect(() => businessNameSchema.parse('A')).toThrow();
    });
  });

  describe('productSchema', () => {
    it('should validate a correct product', () => {
      const product = {
        name: 'My Product',
        unit: 'kg',
        price: 10.99
      };
      expect(() => productSchema.parse(product)).not.toThrow();
    });

    it('should throw an error for a product with a missing name', () => {
      const product = {
        unit: 'kg',
        price: 10.99
      };
      expect(() => productSchema.parse(product)).toThrow();
    });
  });

  describe('supplierSchema', () => {
    it('should validate a correct supplier', () => {
      const supplier = {
        name: 'My Supplier',
        category: 'Groceries'
      };
      expect(() => supplierSchema.parse(supplier)).not.toThrow();
    });

    it('should throw an error for a supplier with a missing name', () => {
      const supplier = {
        category: 'Groceries'
      };
      expect(() => supplierSchema.parse(supplier)).toThrow();
    });
  });

  describe('orderSchema', () => {
    it('should validate a correct order', () => {
      const order = {
        supplier_id: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        delivery_date: '2024-12-31',
        delivery_time: '10:00',
        items: [
          {
            product_id: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
            quantity: 1,
            unit_price: 10.99
          }
        ]
      };
      expect(() => orderSchema.parse(order)).not.toThrow();
    });

    it('should throw an error for an order with no items', () => {
      const order = {
        supplier_id: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        delivery_date: '2024-12-31',
        delivery_time: '10:00',
        items: []
      };
      expect(() => orderSchema.parse(order)).toThrow();
    });
  });

  describe('storageAreaSchema', () => {
    it('should validate a correct storage area', () => {
      const storageArea = {
        name: 'My Storage Area'
      };
      expect(() => storageAreaSchema.parse(storageArea)).not.toThrow();
    });

    it('should throw an error for a storage area with a missing name', () => {
      const storageArea = {};
      expect(() => storageAreaSchema.parse(storageArea)).toThrow();
    });
  });

  describe('validateWithZod', () => {
    it('should return the data if it is valid', () => {
      const schema = z.object({
        name: z.string()
      });
      const data = {
        name: 'Test'
      };
      expect(validateWithZod(schema, data)).toEqual(data);
    });

    it('should throw a custom validation error if the data is invalid', () => {
      const schema = z.object({
        name: z.string()
      });
      const data = {
        name: 123
      };
      expect(() => validateWithZod(schema, data)).toThrow();
    });
  });
});
