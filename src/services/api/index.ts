import { supabase } from '../../lib/supabase';

export const api = {
  // Add your Supabase API methods here
  // Example:
  async getInventoryItems(businessId: string) {
    const { data, error } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('business_id', businessId);
    
    if (error) throw error;
    return data;
  }
};

export default api;