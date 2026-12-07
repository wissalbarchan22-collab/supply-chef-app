
import { useSupabaseAuth } from './useSupabaseAuth';

export const useUser = () => {
  const { user } = useSupabaseAuth();
  // Assuming 'role' is stored in user_metadata, which is a common pattern
  const role = user?.user_metadata?.role;

  return { user, role };
};
