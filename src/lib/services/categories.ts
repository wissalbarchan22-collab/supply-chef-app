import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';
import { PRODUCT_CATEGORIES_T } from '../utils/constants';
import { isValidUuid } from '../utils/helpers';

const logger = createLogger('CategoryService');

export interface Category {
  id: string;
  name: string;
  productCount: number;
  nameKey: string;
}

// Helper function to normalize category strings to match PRODUCT_CATEGORIES_T IDs
export const normalizeCategoryString = (category: string): string => {
  if (!category) return '';
  return category
    .toLowerCase()
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_match, chr) => chr ? chr.toUpperCase() : '')
    .replace(/^./, (match) => match.toLowerCase());
};

export class CategoryService {
  /**
   * Get all product categories for a supplier with product counts
   */
  static async getProductCategoriesForSupplier(supplierId: string): Promise<Category[]> {
    if (!supplierId || !isValidUuid(supplierId)) {
      throw new Error('A valid Supplier ID is required');
    }

    try {
      const { data: products, error: productsError } = await supabase
        .from('items')
        .select('category')
        .eq('supplier_id', supplierId)
        .not('category', 'is', null);

      if (productsError) {
        logger.error('Error fetching products for categories:', productsError);
        throw productsError;
      }

      const categoryCounts: Record<string, number> = {};
      products.forEach(product => {
        const normalizedCategoryId = normalizeCategoryString(product.category || '');
        if (normalizedCategoryId) {
          categoryCounts[normalizedCategoryId] = (categoryCounts[normalizedCategoryId] || 0) + 1;
        }
      });

      const categories: Category[] = PRODUCT_CATEGORIES_T.map(pc => ({
        id: pc.id,
        name: pc.id, // The name will be the ID, and tKey will be used for display
        productCount: categoryCounts[pc.id] || 0,
        nameKey: pc.tKey,
      }));

      return categories;
    } catch (error) {
      logger.error('Unexpected error in getProductCategoriesForSupplier:', error);
      throw error;
    }
  }

  /**
   * Get products for a specific category and supplier
   */
  static async getProductsForCategory(supplierId: string, categoryId: string): Promise<any[]> {
    if (!supplierId || !isValidUuid(supplierId)) {
      throw new Error('A valid Supplier ID is required');
    }

    if (!categoryId) {
      throw new Error('Category ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .select('*')
        .eq('supplier_id', supplierId)
        .eq('category', categoryId);

      if (error) {
        logger.error('Error fetching products for category:', error);
        throw error;
      }
      return data || [];
    } catch (error) {
      logger.error('Unexpected error in getProductsForCategory:', error);
      throw error;
    }
  }
}