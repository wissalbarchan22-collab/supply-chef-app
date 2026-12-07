// Type definitions for the Marketing Module

// ENUM Types mirroring the database
export type CampaignDiscountType = 'percentage' | 'saving';
export type CampaignStatusType = 'draft' | 'scheduled' | 'active' | 'completed' | 'cancelled';
export type SupplierCustomerRelation = 'transactional' | 'invited';

/**
 * Represents a record in the `businesses` table, used for customer data.
 */
export interface Business {
  id: string;
  name: string;
  address: string;
  // Add other relevant business fields
}

/**
 * Represents a record in the `campaigns` table.
 */
export interface Campaign {
  id: string;
  business_id: string;
  title: string;
  message?: string | null;
  image_url?: string | null;
  discount_type: CampaignDiscountType;
  discount_value: number;
  status: CampaignStatusType;
  start_date: string; // ISO 8601 date string
  end_date: string;   // ISO 8601 date string
  created_at: string; // ISO 8601 date string
  updated_at: string; // ISO 8601 date string
}

/**
 * Represents a record in the `campaign_products` junction table.
 */
export interface CampaignProduct {
  campaign_id: string;
  product_id: string;
  created_at: string;
}

/**
 * Represents a record in the `supplier_customer_relationships` table.
 */
export interface SupplierCustomerRelationship {
  supplier_business_id: string;
  customer_business_id: string;
  relationship: SupplierCustomerRelation;
  created_at: string;
  // This allows us to include the full customer details when fetching
  customer?: Business;
}

/**
 * Represents a record in the `campaign_targets` table.
 */
export interface CampaignTarget {
  campaign_id: string;
  customer_business_id: string;
  created_at: string;
}
