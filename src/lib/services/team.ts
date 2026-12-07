import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';
import { Database } from '../../types/supabase';

const logger = createLogger('TeamService');

export type TeamMember = Database['public']['Tables']['team_members']['Row'];
export type NewTeamMember = Database['public']['Tables']['team_members']['Insert'];

export class TeamService {
  /**
   * Get all team members for a business
   */
  static async getTeamMembers(businessId: string): Promise<TeamMember[]> {
    if (!businessId) {
      throw new Error('Business ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .eq('business_id', businessId);

      if (error) {
        logger.error('Error fetching team members:', error);
        throw error;
      }
      
      return data || [];
    } catch (error) {
      logger.error('Unexpected error in getTeamMembers:', error as Error);
      throw error;
    }
  }

  /**
   * Add a new team member
   */
  static async addTeamMember(memberData: NewTeamMember): Promise<TeamMember> {
    if (!memberData.business_id) {
      throw new Error('Business ID is required');
    }

    try {
      const { data, error } = await supabase
        .from('team_members')
        .insert(memberData)
        .select()
        .single();

      if (error) {
        logger.error('Error adding team member:', error);
        throw error;
      }
      if (!data) throw new Error('Team member not created');
      return data;
    } catch (error) {
      logger.error('Unexpected error in addTeamMember:', error as Error);
      throw error;
    }
  }

  /**
   * Update a team member's role or status
   */
  static async updateTeamMember(memberId: string, updates: Partial<TeamMember>): Promise<TeamMember> {
    try {
      const { data, error } = await supabase
        .from('team_members')
        .update(updates)
        .eq('id', memberId)
        .select()
        .single();

      if (error) {
        logger.error('Error updating team member:', error);
        throw error;
      }
      if (!data) throw new Error('Team member not updated');
      
      await supabase.auth.refreshSession();
      
      return data;
    } catch (error) {
      logger.error('Unexpected error in updateTeamMember:', error as Error);
      throw error;
    }
  }

  /**
   * Delete a team member
   */
  static async deleteTeamMember(memberId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('id', memberId);

      if (error) {
        logger.error('Error deleting team member:', error);
        throw error;
      }
    } catch (error) {
      logger.error('Unexpected error in deleteTeamMember:', error as Error);
      throw error;
    }
  }
}
