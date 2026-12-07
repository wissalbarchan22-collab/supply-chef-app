import { supabase } from '../supabase';
import { UserCredentials } from '../../types';

export const signUpUser = async (credentials: UserCredentials) => {
  const { email, password, fullName, phone } = credentials;
  
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone: phone,
      },
    },
  });

  if (error) {
    throw new Error(error.message);
  }
  
  return data;
};

export const signInUser = async (credentials: Pick<UserCredentials, 'email' | 'password'>) => {
    const { email, password } = credentials;
    
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        throw new Error(error.message);
    }
    
    return data;
};

export const updateUserMetadata = async (metadata: { [key: string]: any }) => {
  const { data, error } = await supabase.auth.updateUser({
    data: metadata
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
};
