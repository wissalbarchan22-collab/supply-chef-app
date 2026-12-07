import { supabase } from '../../lib/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('CartService');

export interface CartItem {
  id: string;
  business_id: string;
  supplier_id: string;
  product_id: string;
  quantity: number;
  price: number;
  product?: {
    name: string;
    image?: string;
    unit: string;
  };
  supplier?: {
    id: string;
    name: string;
    logo?: string;
  };
}

export interface CartSupplierGroup {
  supplier_id: string;
  supplier_name: string;
  supplier_logo?: string;
  items: CartItem[];
  total: number;
}

export class CartService {
  static async getCart(businessId: string): Promise<CartSupplierGroup[]> {
    try {
      const { data, error } = await supabase
        .from('items')
        .select(`
          *,
          products (*),
          suppliers (*)
        `)
        .eq('business_id', businessId);

      if (error) throw error;
      if (!data) return [];

      const cartItems = data as unknown as CartItem[];

      const groupedBySupplier = cartItems.reduce((acc, item) => {
        const supplierId = item.supplier?.id;
        if (!supplierId) return acc;

        if (!acc[supplierId]) {
          acc[supplierId] = {
            supplier_id: supplierId,
            supplier_name: item.supplier?.name || 'Unknown Supplier',
            supplier_logo: item.supplier?.logo,
            items: [],
            total: 0,
          };
        }
        acc[supplierId].items.push(item);
        acc[supplierId].total += (item.price || 0) * (item.quantity || 0);
        return acc;
      }, {} as Record<string, CartSupplierGroup>);

      return Object.values(groupedBySupplier);
    } catch (error) {
      logger.error('Error fetching cart:', error);
      throw error;
    }
  }

  static async addToCart(item: Omit<CartItem, 'id'>) {
    try {
      const { data, error } = await supabase
        .from('items')
        .insert(item)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error adding to cart:', error);
      throw error;
    }
  }

  static async updateCartItem(itemId: string, updates: Partial<CartItem>) {
    try {
      const { data, error } = await supabase
        .from('items')
        .update(updates)
        .eq('id', itemId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error updating cart item:', error);
      throw error;
    }
  }

  static async removeCartItem(itemId: string) {
    try {
      const { error } = await supabase
        .from('items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;
      return true;
    } catch (error) {
      logger.error('Error removing cart item:', error);
      throw error;
    }
  }

  static async clearCart(businessId: string) {
    try {
      const { error } = await supabase
        .from('items')
        .delete()
        .eq('business_id', businessId);

      if (error) throw error;
      return true;
    } catch (error) {
      logger.error('Error clearing cart:', error);
      throw error;
    }
  }
}
