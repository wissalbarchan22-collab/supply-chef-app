import { supabase } from '../supabase/client';
import { Tables } from '../../types/supabase';

type TvaCategory = Tables<'tva_categories'>;

export const tvaCategoriesService = {
  async createTvaCategory(tvaCategory: Omit<TvaCategory, 'id'>): Promise<TvaCategory | null> {
    const { data, error } = await supabase
      .from('tva_categories')
      .insert(tvaCategory)
      .select()
      .single();
    if (error) {
      console.error('Error creating TVA category:', error);
      return null;
    }
    return data;
  },

  async getTvaCategories(businessId: string): Promise<TvaCategory[] | null> {
    const { data, error } = await supabase
      .from('tva_categories')
      .select('*')
      .eq('business_id', businessId); // Filter by business_id
    if (error) {
      console.error('Error fetching TVA categories:', error);
      return null;
    }
    return data;
  },

  async updateTvaCategory(id: string, updates: Partial<TvaCategory>): Promise<TvaCategory | null> {
    const { data, error } = await supabase
      .from('tva_categories')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) {
      console.error('Error updating TVA category:', error);
      return null;
    }
    return data;
  },

  async deleteTvaCategory(id: string): Promise<boolean> {
    const { error } = await supabase
      .from('tva_categories')
      .delete()
      .eq('id', id);
    if (error) {
      console.error('Error deleting TVA category:', error);
      return false;
    }
    return true;
  },
};
