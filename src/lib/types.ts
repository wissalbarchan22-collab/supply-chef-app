

export interface Product {
  id: string;
  name: string;
  category?: string;
  price: number;
  unit?: string;
  image_url?: string | null;
}

export interface CustomerRelationship {
  id: string;
  name: string;
  logo_url?: string | null;
  type?: string;
  relationship_status?: 'Transactional' | 'Invited';
}

// other type definitions...

export interface Campaign {
  id: string;
  business_id: string;
  title: string;
  message: string;
  image_url: string;
  discount_type: 'percentage' | 'saving';
  discount_value: number;
  status: 'draft' | 'active' | 'inactive' | 'archived' | 'scheduled';
  start_date: string;
  end_date: string;
  created_at?: string;
  updated_at?: string;

  // Properties from joins
  promotedProducts?: number;
  recipients?: number;
  viewed?: number;
  viewedPercentage?: number;
  clicked?: number;
  clickedPercentage?: number;
  placedOrder?: number;
  placedOrderPercentage?: number;
  revenue?: number;
}

// other type definitions...
