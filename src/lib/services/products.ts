import { supabase } from '../../lib/supabase';
import { InventoryService } from './inventory';
import { createLogger } from '../utils/logger';
import { normalizeCategoryString } from './categories';

const logger = createLogger('ProductService');

// Defines the shape of a product object, used throughout the application.
export interface Product {
  id: string; // Unique identifier for the product.
  name: string; // Name of the product.
  supplier: any; // The ID of the supplier, not the supplier object itself.
  price: number; // Price of the product.
  tva?: number; // Taxe sur la Valeur Ajoutée (Value Added Tax).
  unit: string; // Unit of measurement (e.g., kg, piece).
  quantity: number; // Current quantity, typically for cart or inventory.
  category?: string; // Product category.
  image_url?: string; // URL for the product's image.
  product_id?: string; // Alternative product identifier.
  par_level?: number; // Minimum desired quantity in stock.
  brand?: string; // Brand of the product.
  status?: string; // Current status (e.g., in stock, out of stock).
  minimum_order?: string; // Minimum order quantity.
  is_favorite?: boolean; // Whether the product is marked as a favorite.
  supplier_id?: string; // Explicit supplier ID.
  description?: string; // Product description.
  barcode?: string; // Barcode for scanning.
  source?: 'inventory' | 'catalog'; // Where the product data comes from.
  default_quantity?: number; // Default quantity for ordering.
  is_external?: boolean | null; // Whether the product is from an external supplier.
  sub_unit?: string; // Smaller unit of measurement (e.g., gram).
  pieces_per_packet?: number; // Number of pieces in a packet.
  image?: string; // Added image to interface
}

export class ProductService {

  static async addProduct(
    businessId: string,
    product: Omit<Product, 'id' | 'supplier' | 'quantity' | 'product_id' | 'is_favorite' | 'supplier_id' | 'source' | 'default_quantity'>
  ): Promise<any> {
    if (!businessId) {
      throw new Error('Business ID is required');
    }

    try {
      const inventoryItem = await InventoryService.findOrCreateInventoryItem(
        businessId,
        {
          name: product.name,
          unit: product.unit,
          value: product.price,
          category: normalizeCategoryString(product.category || ''),
          brand: product.brand,
          image_url: product.image_url,
          minimum_order: product.minimum_order,
          par_level: product.par_level,
          barcode: product.barcode,
          sub_unit: product.sub_unit,
          pieces_per_packet: product.pieces_per_packet
        }
      );

      return inventoryItem;
    } catch (error) {
      logger.error('Error adding product:', error as Error);
      throw error;
    }
  }


  static async addRestaurantProduct(
    restaurantId: string,
    supplierId: string,
    product: Omit<Product, 'id' | 'supplier_id' | 'quantity' | 'is_favorite' | 'supplier' | 'source' | 'default_quantity'>
  ): Promise<Product> {
    if (!restaurantId) throw new Error('Restaurant ID is required');
    if (!supplierId) throw new Error('Supplier ID is required');
    if (!product.name || !product.unit || product.price === undefined) {
      throw new Error('Name, unit, and price are required');
    }

    try {
      const { data: restaurant, error: restaurantError } = await supabase
        .from('businesses')
        .select('id')
        .eq('id', restaurantId)
        .eq('type', 'restaurant')
        .single();

      if (restaurantError || !restaurant) {
        logger.error('Invalid restaurant ID:', { restaurantId, restaurantError });
        throw new Error('Invalid restaurant ID: The provided ID is either incorrect or does not belong to a restaurant.');
      }

      const { data: supplierData, error: supplierError } = await supabase
        .from('suppliers')
        .select('id')
        .eq('id', supplierId)
        .eq('is_internal', false)
        .eq('business_id', restaurantId)
        .single();

      if (supplierError || !supplierData) {
        logger.error('Invalid supplier for restaurant:', { supplierId, restaurantId, supplierError });
        throw new Error('This supplier is not a valid external supplier for this restaurant.');
      }

      const normalizedCategory = normalizeCategoryString(product.category || '');

      const { data: externalProduct, error } = await supabase.rpc(
        'create_product',
        {
          p_supplier_id: supplierId,
          p_restaurant_id: restaurantId,
          p_name: product.name,
          p_description: product.description || null,
          p_unit: product.unit,
          p_price: parseFloat(product.price.toString()),
          p_tva: product.tva || null,
          p_category: normalizedCategory || 'Uncategorized',
          p_image: product.image_url || null,
          p_brand: product.brand || null,
          p_minimum_order: product.minimum_order || null,
          p_is_external: true,
          p_sub_unit: product.sub_unit || null,
          p_pieces_per_packet: product.pieces_per_packet || null
        }
      )

      if (error) {
        logger.error('Error adding external (restaurant) product to items table:', error);
        throw error;
      }

      return {
        ...externalProduct,
        supplier: externalProduct.supplier_id,
        quantity: 0,
        source: 'catalog',
      };
    } catch (error) {
      logger.error('Error in addRestaurantProduct:', error as Error);
      throw error;
    }
  }


  static async addSupplierProduct(
    supplierId: string,
    product: Omit<Product, 'id' | 'supplier_id' | 'quantity' | 'is_favorite' | 'supplier' | 'source' | 'default_quantity'>
  ): Promise<Product> {
    if (!supplierId) throw new Error('Supplier ID is required');
    if (!product.name || !product.unit || product.price === undefined) {
      throw new Error('Name, unit, and price are required');
    }

    try {
      const { data: supplierData, error: supplierError } = await supabase
        .from('suppliers')
        .select('id')
        .eq('id', supplierId)
        .eq('is_internal', true)
        .single();

      if (supplierError || !supplierData) {
        logger.error('Invalid internal supplier ID:', { supplierId, supplierError });
        throw new Error('This ID does not correspond to a valid internal supplier.');
      }

      const normalizedCategory = normalizeCategoryString(product.category || '');

      const { data: internalProduct, error } = await supabase.rpc(
        'create_product',
        {
          p_supplier_id: supplierId,
          p_restaurant_id: null,
          p_name: product.name,
          p_description: product.description || null,
          p_unit: product.unit,
          p_price: parseFloat(product.price.toString()),
          p_tva: product.tva || null,
          p_category: normalizedCategory || 'Uncategorized',
          p_image: product.image_url || null,
          p_brand: product.brand || null,
          p_minimum_order: product.minimum_order || null,
          p_is_external: false,
          p_sub_unit: product.sub_unit || null,
          p_pieces_per_packet: product.pieces_per_packet || null
        }
      )

      if (error) {
        logger.error('Error adding internal (supplier) product to items table:', error);
        throw error;
      }

      return {
        ...internalProduct,
        supplier: internalProduct.supplier_id,
        quantity: 0,
        source: 'catalog',
      };
    } catch (error) {
      logger.error('Error in addSupplierProduct:', error as Error);
      throw error;
    }
  }

  static async getProductsForSupplier(supplierId: string): Promise<Product[]> {
    if (!supplierId) {
        throw new Error('Supplier ID is required');
    }

    try {
        const { data, error } = await supabase
            .from('items')
            .select('*')
            .eq('supplier_id', supplierId)
            .eq('status', 'available')
            .eq('is_external', false);

        if (error) {
            logger.error('Error fetching products for supplier:', error);
            throw error;
        }

        return (data as any[] || []).map(item => ({
            ...item,
            supplier: item.supplier_id,
            quantity: 0,
            source: 'catalog',
        }));
    } catch (error) {
        logger.error('Error in getProductsForSupplier:', error as Error);
        throw error;
    }
  }


  static async getProductsByCategory(businessId: string, category: string): Promise<Product[]> {
    if (!businessId) {
      throw new Error('Business ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('restaurant_id', businessId)
        .eq('category', category)
        .eq('status', 'available');

      if (error) throw error;
      return data.map(item => ({
        ...item,
        supplier: item.supplier_id,
        quantity: 0,
        source: 'catalog',
      })) as Product[] || [];
    } catch (error) {
      logger.error('Error fetching products by category:', error as Error);
      throw error;
    }
  }


  static async getProductsBySupplier(supplierId: string, businessId: string): Promise<Product[]> {
    if (!supplierId || !businessId) {
      throw new Error('Supplier ID and Business ID are required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('supplier_id', supplierId)
        .eq('status', 'available')
        .or(`is_external.eq.false,and(is_external.eq.true,restaurant_id.eq.${businessId})`);

      if (error) throw error;
      return (data as any[] || []).map(item => ({
        ...item,
        supplier: item.supplier_id,
        quantity: 0,
        source: 'catalog',
      }));
    } catch (error) {
      logger.error('Error fetching products by supplier:', error as Error);
      throw error;
    }
  }


  static async searchInventoryItems(businessId: string, query: string): Promise<Product[]> {
    if (!businessId) {
      throw new Error('Business ID is required for inventory search');
    }
    if (!query) {
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('business_id', businessId)
        .or(`name.ilike.%${query}%,barcode.ilike.%${query}%`);

      if (error) throw error;

      return data.map((item): Product => ({
        id: item.id,
        name: item.name,
        supplier: '',
        price: item.value,
        unit: item.unit,
        quantity: item.quantity,
        category: item.category,
        image_url: item.image_url,
        product_id: item.item_id,
        par_level: item.par_level,
        brand: item.brand,
        status: item.status,
        minimum_order: item.minimum_order,
        is_favorite: item.is_favorite,
        supplier_id: null,
        description: '',
        barcode: item.barcode,
        source: 'inventory',
        default_quantity: 0,
        sub_unit: item.sub_unit,
        pieces_per_packet: item.pieces_per_packet,
        image: item.image_url,
      }));
    } catch (error) {
      logger.error('Error searching inventory items:', error as Error);
      throw error;
    }
  }


  // ─── FIXED: searches catalog items across 3 sources ───────────────────────
  // 1. External items added by this restaurant (restaurant_id = businessId)
  // 2. Internal supplier items owned directly by this business
  //    (suppliers.business_id = businessId, suppliers.is_internal = true)
  // 3. Internal supplier items from connected supplier businesses via
  //    supplier_customer_relationships (supplier_business_id → suppliers.business_id,
  //    customer_business_id = businessId)
  static async searchCatalogItems(businessId: string, query: string): Promise<Product[]> {
    if (!businessId) {
      throw new Error('Business ID is required for catalog search');
    }
    if (!query) {
      return [];
    }

    try {
      const searchFilter = `name.ilike.%${query}%,barcode.ilike.%${query}%`;

      // 1. External items added by this restaurant
      const { data: externalItems, error: externalError } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('restaurant_id', businessId)
        .or(searchFilter);

      if (externalError) throw externalError;

      // 2. Resolve all internal supplier IDs accessible to this business:
      //    a) Suppliers owned directly by this business
      //    b) Suppliers owned by connected supplier businesses via supplier_customer_relationships
      const { data: directSuppliers, error: directError } = await supabase
        .from('suppliers')
        .select('id')
        .eq('business_id', businessId)
        .eq('is_internal', true);

      if (directError) throw directError;

      // Get supplier businesses connected to this restaurant
      const { data: relationships, error: relError } = await supabase
        .from('supplier_customer_relationships')
        .select('supplier_business_id')
        .eq('customer_business_id', businessId);

      if (relError) throw relError;

      let connectedSupplierIds: string[] = [];
      if (relationships && relationships.length > 0) {
        const connectedBusinessIds = relationships.map(
          (r: { supplier_business_id: string }) => r.supplier_business_id
        );

        // Get internal suppliers belonging to those connected supplier businesses
        const { data: connectedSuppliers, error: connectedError } = await supabase
          .from('suppliers')
          .select('id')
          .in('business_id', connectedBusinessIds)
          .eq('is_internal', true);

        if (connectedError) throw connectedError;
        connectedSupplierIds = (connectedSuppliers || []).map(
          (s: { id: string }) => s.id
        );
      }

      const allInternalSupplierIds = [
        ...(directSuppliers || []).map((s: { id: string }) => s.id),
        ...connectedSupplierIds,
      ];

      // 3. Fetch internal items for all resolved supplier IDs
      let internalItems: any[] = [];
      if (allInternalSupplierIds.length > 0) {
        const { data: internalData, error: internalError } = await supabase
          .from('items')
          .select('*, suppliers(name), sub_unit, pieces_per_packet')
          .in('supplier_id', allInternalSupplierIds)
          .eq('is_external', false)
          .or(searchFilter);

        if (internalError) throw internalError;
        internalItems = internalData || [];
      }

      return [...(externalItems || []), ...internalItems].map(item => ({
        ...item,
        image_url: item.image || null,
        supplier: item.supplier_id,
        quantity: 0,
        source: 'catalog' as const,
      }));
    } catch (error) {
      logger.error('Error searching catalog items:', error as Error);
      throw error;
    }
  }


  static async searchInventoryAndCatalogItems(businessId: string, query: string): Promise<Product[]> {
    if (!businessId) {
      throw new Error('Business ID is required for search');
    }

    if (!query) {
      return [];
    }

    try {
      const inventoryResults = await ProductService.searchInventoryItems(businessId, query);
      const catalogResults = await ProductService.searchCatalogItems(businessId, query);

      return [
        ...inventoryResults,
        ...catalogResults,
      ];
    } catch (error) {
      logger.error('Error searching inventory and catalog items:', error as Error);
      throw error;
    }
  }


  static async getProductByBarcode(businessId: string, barcode: string): Promise<Product | null> {
    if (!businessId || !barcode) {
      throw new Error('Business ID and barcode are required');
    }

    try {
      const { data: item, error } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('barcode', barcode)
        .or(`is_external.eq.false,and(is_external.eq.true,restaurant_id.eq.${businessId})`)
        .maybeSingle();

      if (error) {
        logger.error('Error getting product by barcode:', error);
        throw error;
      }

      if (item) {
        return {
          ...item,
          image_url: item.image || null,
          supplier: item.supplier_id,
          quantity: 0,
          source: 'catalog',
        };
      }
      return null;
    } catch (error) {
      logger.error('Error getting product by barcode:', error as Error);
      throw error;
    }
  }

  static async getFavoriteProducts(businessId: string): Promise<Product[]> {
    if (!businessId) {
      throw new Error('Business ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('restaurant_id', businessId)
        .eq('is_favorite', true);

      if (error) throw error;

      return (data as any[] || []).map(item => ({
        ...item,
        image_url: item.image || null,
        supplier: item.supplier_id,
        quantity: 0,
        source: 'catalog',
      }));
    } catch (error) {
      logger.error('Error fetching favorite products:', error as Error);
      throw error;
    }
  }

  static async setProductFavorite(businessId: string, productId: string, isFavorite: boolean): Promise<void> {
    if (!businessId || !productId) {
      throw new Error('Business ID and Product ID are required');
    }

    try {
      const { error } = await supabase.rpc('set_item_favorite_status', {
        p_item_id: productId,
        p_business_id: businessId,
        p_is_favorite: isFavorite,
      });

      if (error) {
        logger.error('Error calling set_item_favorite_status RPC:', error);
        throw error;
      }
    } catch (error) {
      logger.error('Error in setProductFavorite service:', error as Error);
      throw error;
    }
  }


  static subscribeToProductChanges(
    businessId: string,
    onUpdate: (payload: any) => void
  ) {
    const subscription = supabase
      .channel('product_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_items',
          filter: `business_id=eq.${businessId}`
        },
        onUpdate
      )
      .subscribe();

    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  }

  static async getSupplierProductsByCategory(supplierId: string, categoryId: string): Promise<Product[]> {
    if (!supplierId || !categoryId) {
      throw new Error('Supplier ID and Category ID are required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('supplier_id', supplierId)
        .eq('category', categoryId);

      if (error) {
        logger.error('Error fetching supplier products by category:', error);
        throw error;
      }

      return (data as any[] || []).map(item => ({
        ...item,
        supplier: item.supplier_id,
        quantity: 0,
        source: 'catalog',
      }));
    } catch (error) {
      logger.error('Error in getSupplierProductsByCategory:', error as Error);
      throw error;
    }
  }

  static async updateProductStatus(productId: string, status: 'available' | 'unavailable'): Promise<Product> {
    if (!productId) {
      throw new Error('Product ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .update({ status: status, updated_at: new Date().toISOString() })
        .eq('id', productId)
        .select()
        .single();

      if (error) {
        logger.error('Error updating product status:', error);
        throw new Error('Failed to update product status.');
      }

      return {
        ...data,
        image_url: data.image || null,
        supplier: data.supplier_id,
        quantity: 0,
        source: 'catalog',
      } as Product;

    } catch (error) {
      logger.error('Error in updateProductStatus:', error as Error);
      throw error;
    }
  }

  static async getRecommendedProducts(businessId: string): Promise<Product[]> {
    if (!businessId) {
      throw new Error('Business ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('items')
        .select('*, suppliers(name), sub_unit, pieces_per_packet')
        .eq('status', 'available')
        .limit(10);

      if (error) {
        logger.error('Error fetching recommended products:', error);
        throw error;
      }

      return (data as any[] || []).map(item => ({
        ...item,
        image_url: item.image || null,
        supplier: item.supplier_id,
        quantity: 0,
        source: 'catalog',
      }));
    } catch (error) {
      logger.error('Error in getRecommendedProducts:', error as Error);
      throw error;
    }
  }

  static async getTopCategories(): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .limit(8);

      if (error) {
        logger.error('Error fetching top categories:', error);
        throw error;
      }
      return data || [];
    } catch (error) {
      logger.error('Error fetching top categories:', error as Error);
      throw error;
    }
  }
}