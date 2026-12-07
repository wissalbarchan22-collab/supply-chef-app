import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { getBusinesses, addBusiness as addBusinessService, updateBusiness as updateBusinessService, deleteBusiness as deleteBusinessService } from '../services/businesses';
import { useAuth } from './AuthContext';
import { Database } from '../../types/supabase';
import { supabase } from '../supabase';
import i18n from 'i18next';

type Business = Database['public']['Tables']['businesses']['Row'];

interface BusinessContextType {
  businesses: Business[];
  activeBusiness: Business | null;
  businessId: string | null;
  setActiveBusiness: (business: Business | null) => Promise<void>;
  addBusiness: (businessData: Omit<Business, 'id' | 'created_at' | 'user_id'>) => Promise<Business | undefined>;
  updateBusiness: (businessId: string, updates: Partial<Business>) => Promise<void>;
  deleteBusiness: (businessId: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

const BusinessContext = createContext<BusinessContextType | undefined>(undefined);

export const BusinessProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeBusiness, setActiveBusinessState] = useState<Business | null>(null);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBusinessId(activeBusiness?.id ?? null);
  }, [activeBusiness]);

  const fetchBusinesses = useCallback(async (userId: string) => {
    try {
      setLoading(true);
      const userBusinesses = await getBusinesses(userId);
      setBusinesses(userBusinesses);

      const { data: teamMembers, error: teamMembersError } = await supabase
        .from('team_members')
        .select('business_id')
        .eq('user_id', userId);

      if (teamMembersError) {
        console.error("Error fetching team members:", teamMembersError);
      }

      let defaultBusiness: Business | null = null;
      if (teamMembers && teamMembers.length > 0) {
        const firstBusinessId = teamMembers[0].business_id;
        defaultBusiness = userBusinesses.find(b => b.id === firstBusinessId) || null;
      }

      if (defaultBusiness) {
        setActiveBusinessState(defaultBusiness);
      } else if (userBusinesses.length > 0) {
        setActiveBusinessState(userBusinesses[0]);
      } else {
        setActiveBusinessState(null);
      }
      setError(null);
    } catch (err) {
      setError(i18n.t('businessContext.failedToFetch'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.id) {
      fetchBusinesses(user.id);
    } else {
      setBusinesses([]);
      setActiveBusinessState(null);
      setLoading(false);
    }
  }, [user, fetchBusinesses]);

  const addBusiness = useCallback(async (businessData: Omit<Business, 'id' | 'created_at' | 'user_id'>) => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();

      if (!currentUser) {
        throw new Error(i18n.t('businessContext.userMustBeLoggedIn'));
      }

      const newBusiness = await addBusinessService(businessData, currentUser.id);

      setBusinesses(prev => [...prev, newBusiness]);
      setActiveBusinessState(newBusiness);

      return newBusiness;
    } catch (err) {
      setError(i18n.t('businessContext.failedToAdd'));
      console.error(err);
      throw err;
    }
  }, []);

  const updateBusiness = useCallback(async (businessId: string, updates: Partial<Business>) => {
    try {
      await updateBusinessService(businessId, updates);
      setBusinesses(prev => prev.map(b => b.id === businessId ? { ...b, ...updates } : b));
      if (activeBusiness?.id === businessId) {
        setActiveBusinessState(prev => prev ? { ...prev, ...updates } : null);
      }
    } catch (err) {
      setError(i18n.t('businessContext.failedToUpdate'));
      console.error(err);
    }
  }, [activeBusiness]);

  const deleteBusiness = useCallback(async (businessId: string) => {
    try {
      await deleteBusinessService(businessId);
      const updatedBusinesses = businesses.filter(b => b.id !== businessId);
      setBusinesses(updatedBusinesses);
      if (activeBusiness?.id === businessId) {
        setActiveBusinessState(updatedBusinesses.length > 0 ? updatedBusinesses[0] : null);
      }
    } catch (err) {
      setError(i18n.t('businessContext.failedToDelete'));
      console.error(err);
    }
  }, [businesses, activeBusiness]);

  const setActiveBusiness = useCallback(async (business: Business | null) => {
    setActiveBusinessState(business);
  }, []);

  return (
    <BusinessContext.Provider value={{
      businesses,
      activeBusiness,
      businessId,
      setActiveBusiness,
      addBusiness,
      updateBusiness,
      deleteBusiness,
      loading,
      error,
    }}>
      {children}
    </BusinessContext.Provider>
  );
};

export const useBusiness = (): BusinessContextType => {
  const context = useContext(BusinessContext);
  if (context === undefined) {
    throw new Error('useBusiness must be used within a BusinessProvider');
  }
  return context;
};