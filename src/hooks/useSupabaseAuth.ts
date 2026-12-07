import { createClient, Session, User } from '@supabase/supabase-js';
import { useEffect, useState, useCallback } from 'react';
import { Database } from '../types/supabase';
import logger from '../lib/utils/logger';

// Replace with your Supabase URL and public key
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase URL and Key must be provided.");
}

const supabase = createClient<Database>(supabaseUrl, supabaseKey);

export const useSupabaseAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          (_event, newSession) => {
            setSession(newSession);
            setUser(newSession?.user ?? null);
          }
        );

        return () => subscription.unsubscribe();
      } catch (err) {
        logger.error('Error initializing auth:', error as Error);
        setError(err instanceof Error ? err : new Error('Unknown error'));
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);
  
  const insertTeamMemberViaEdgeFunction = useCallback(async (formData: { business_id: string }) => {
    const { business_id } = formData;
    
    // We get the session directly here to ensure it's the most recent one available to the client.
    const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !currentSession) {
        const err = new Error("Not authenticated or session expired.");
        setError(err);
        return { success: false, error: err };
    }

    try {
      setLoading(true);
      setError(null);
      
      const edgeFunctionUrl = `${supabaseUrl}/functions/v1/create-owner-team-member`;

      const edgeFunctionResponse = await fetch(edgeFunctionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentSession.access_token}`,
        },
        // The body now only contains the business_id. The function will get user details from the token.
        body: JSON.stringify({ business_id }),
      });

      const edgeFunctionData = await edgeFunctionResponse.json();

      if (!edgeFunctionResponse.ok) {
        const functionError = new Error(`Failed to create team member: ${edgeFunctionData.error || 'Unknown error'}`);
        setError(functionError);
        return { success: false, error: functionError };
      }

      return { success: true, data: edgeFunctionData.data };

    } catch (err) {
      const unexpectedError = err instanceof Error ? err : new Error('An unexpected error occurred.');
      setError(unexpectedError);
      return { success: false, error: unexpectedError };
    } finally {
      setLoading(false);
    }
  }, [supabaseUrl]); // Dependency on supabaseUrl only.

  // All other functions (signIn, signUp, etc.) remain unchanged.
  const signIn = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    } catch (err) {
      setError(err instanceof Error ? err : new Error('An unexpected error occurred during sign in.'));
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, metadata?: object) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: metadata }
      });
      if (error) throw error;
      if (data.user) setUser(data.user);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err : new Error('An unexpected error occurred during sign out.'));
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) throw error;
      return data;
    } catch (err) {
      setError(err instanceof Error ? err : new Error('An unexpected error occurred during password reset.'));
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateUser = useCallback(async (attributes: any) => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user: updatedUser }, error } = await supabase.auth.updateUser(attributes);
      if (error) throw error;
      return updatedUser;
    } catch (err) {
      setError(err instanceof Error ? err : new Error('An unexpected error occurred during user update.'));
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { user, session, loading, error, signIn, signUp, signOut, resetPassword, updateUser, insertTeamMemberViaEdgeFunction };
};
