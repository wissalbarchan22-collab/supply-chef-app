import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useSupabaseAuth } from './useSupabaseAuth';

export const useGetUser = () => {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const { user } = useSupabaseAuth();

  const fetchUserData = useCallback(async () => {
    if (!user || !user.id) {
      setLoading(false);
      setUserData(null);
      return;
    }

    try {
      setLoading(true);
      let { data, error } = await supabase
        .from('team_members')
        .select('*, businesses(name)')
        .eq('user_id', user.id)
        .eq('role', 'owner')
        .single();

      if (error && error.code === 'PGRST116') {
        const { data: anyMemberData, error: anyMemberError } = await supabase
          .from('team_members')
          .select('*, businesses(name)')
          .eq('user_id', user.id)
          .limit(1)
          .single();
        
        if (anyMemberError) {
          throw anyMemberError;
        }
        data = anyMemberData;
      } else if (error) {
        throw error;
      }

      if (data) {
        setUserData({
          id: data.user_id,
          name: data.name,
          email: data.email,
          phone: data.phone_number,
          avatar_url: data.avatar_url,
          business_name: data.businesses ? data.businesses.name : null,
          role: data.role
        });
      } else {
        setUserData(null);
      }

    } catch (error) {
      console.error("Error fetching user data from team_members:", error);
      setError(error);
      setUserData(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  return { userData, loading, error, refetch: fetchUserData };
};
