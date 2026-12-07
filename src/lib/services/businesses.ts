import { supabase } from '../supabase/client';
import { Database } from '../../types/supabase';
import { createLogger } from '../utils/logger';
import { SupplierService } from './suppliers';

type Business = Database['public']['Tables']['businesses']['Row'];

const logger = createLogger('BusinessService');

// 1. Get all businesses for the current user where they are an accepted team member.
export const getBusinesses = async (userId: string): Promise<Business[]> => {
  try {
    // First, find all business_ids where the user is an accepted team member
    const { data: teamMembers, error: teamMembersError } = await supabase
      .from('team_members')
      .select('business_id')
      .eq('user_id', userId)
      .eq('status', 'accepted');

    if (teamMembersError) {
      logger.error('Error fetching team members for user:', teamMembersError);
      throw teamMembersError;
    }

    const businessIds = teamMembers?.map(tm => tm.business_id) || [];

    if (businessIds.length === 0) {
      return []; // No businesses found for this user
    }

    // Then, fetch the businesses using the collected business_ids
    const { data: businesses, error: businessesError } = await supabase
      .from('businesses')
      .select('*')
      .in('id', businessIds);

    if (businessesError) {
      logger.error('Error fetching businesses by IDs:', businessesError);
      throw businessesError;
    }

    return businesses || [];
  } catch (error) {
    logger.error('Unexpected error in getBusinesses:', error as Error);
    throw error;
  }
};

// 2. Get a single business by its ID
export const getBusinessById = async (businessId: string): Promise<Business | null> => {
  try {
    const { data, error } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', businessId)
      .single();

    if (error) {
      logger.error('Error fetching business by id:', error);
      throw error;
    }
    return data;
  } catch (error) {
    logger.error('Unexpected error in getBusinessById:', error as Error);
    throw error;
  }
};


// 3. Add a new business
export const addBusiness = async (businessData: Omit<Business, 'id' | 'created_at' | 'user_id'>, userId: string): Promise<Business> => {
  try {
    const { data, error } = await supabase
      .from('businesses')
      .insert([{ ...businessData, user_id: userId }])
      .select()
      .single();

    if (error) {
      logger.error('Error adding business:', error);
      throw error;
    }
    if (!data) {
      throw new Error("Business creation did not return data.");
    }

    // If the new business is a supplier, create an internal supplier record
    if (data.type === 'supplier') {
      await SupplierService.addInternalSupplier({
        name: data.name,
        logo:null,
        description:null,
        city: data.address,
        cutoff_time:null,
        category: 'default',
        business_id: data.id,
        is_internal: true,
        contact_phone: null,
        preferred_contact:'In app',
        status: 'active',
      });
    }

    return data;
  } catch (error) {
    logger.error('Unexpected error in addBusiness:', error as Error);
    throw error;
  }
};

// 4. Update an existing business
export const updateBusiness = async (businessId: string, updates: Partial<Business>): Promise<Business> => {
  try {
    const { data, error } = await supabase
      .from('businesses')
      .update(updates)
      .eq('id', businessId)
      .select()
      .single();

    if (error) {
      logger.error('Error updating business:', error);
      throw error;
    }
    if (!data) {
      throw new Error("Business update did not return data.");
    }
    return data;
  } catch (error) {
    logger.error('Unexpected error in updateBusiness:', error as Error);
    throw error;
  }
};

// 5. Delete a business
export const deleteBusiness = async (businessId: string) => {
  try {
    const { error } = await supabase
      .from('businesses')
      .delete()
      .eq('id', businessId);

    if (error) {
      logger.error('Error deleting business:', error);
      throw error;
    }
    return true;
  } catch (error) {
    logger.error('Unexpected error in deleteBusiness:', error as Error);
    throw error;
  }
};