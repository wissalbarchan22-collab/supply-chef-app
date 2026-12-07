import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { supabase } from '../../utils/supabase';
import { createLogger } from '../../lib/utils/logger';

const logger = createLogger('AuthSlice');

interface AppUser {
  id: string;
  email: string | undefined;
  user_metadata: {
    business_id?: string;
    currency?: string;
    [key: string]: any;
  };
  created_at: string;
  last_sign_in_at: string | null;
  role: string | null;
  updated_at: string;
}

interface AuthState {
  user: AppUser | null;
  session: any | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  selectedCurrency: string;
}

const initialState: AuthState = {
  user: null,
  session: null,
  status: 'idle',
  error: null,
  selectedCurrency: 'mad',
};

export const signIn = createAsyncThunk<any, { email: string; password: string }>(
  'auth/signIn',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        logger.error('Sign in error:', error);
        return rejectWithValue(error.message || 'Sign in failed.');
      }
      logger.info('signIn Thunk successful, received data:', data);
      return data;
    } catch (error: any) {
      logger.error('signIn Thunk error:', error);
      return rejectWithValue(error.message || 'An unexpected error occurred during sign in.');
    }
  }
);

export const signUp = createAsyncThunk<any, {
  email: string;
  password: string;
  userData: Record<string, any>;
}>(
  'auth/signUp',
  async ({ email, password, userData }, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { data: userData },
      });
      if (error) {
        logger.error('signUp Thunk error:', error);
        return rejectWithValue(error.message || 'Sign up failed.');
      }
      logger.info('signUp Thunk successful, received data:', data);
      return data;
    } catch (error: any) {
      logger.error('signUp Thunk error:', error);
      return rejectWithValue(error.message || 'An unexpected error occurred during sign up.');
    }
  }
);

export const signOut = createAsyncThunk<any, void, { state: { auth: AuthState } }>(
  'auth/signOut',
  async (_, { rejectWithValue }) => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        logger.error('signOut Thunk error:', error);
        return rejectWithValue(error.message || 'Sign out failed.');
      }
      logger.info('signOut Thunk successful.');
      return true;
    } catch (error: any) {
      logger.error('signOut Thunk error:', error);
      return rejectWithValue(error.message || 'An unexpected error occurred during sign out.');
    }
  }
);

export const getSession = createAsyncThunk<any, void, { state: { auth: AuthState } }>(
  'auth/getSession',
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        logger.error('getSession Thunk error:', error);
        return rejectWithValue(error.message || 'Failed to get session.');
      }
      logger.info('getSession Thunk successful, received data:', data);
      return data;
    } catch (error: any) {
      logger.error('getSession Thunk error:', error);
      return rejectWithValue(error.message || 'An unexpected error occurred while getting session.');
    }
  }
);

export const refreshSession = createAsyncThunk<any, void, { state: { auth: AuthState } }>(
  'auth/refreshSession',
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) {
        logger.error('refreshSession Thunk error:', error);
        return rejectWithValue(error.message || 'Failed to refresh session.');
      }
      logger.info('refreshSession Thunk successful, received data:', data);
      return data;
    } catch (error: any) {
      logger.error('refreshSession Thunk error:', error);
      return rejectWithValue(error.message || 'An unexpected error occurred while refreshing session.');
    }
  }
);

export const getUpdatedUser = createAsyncThunk<any, void, { state: { auth: AuthState } }>(
  'auth/getUpdatedUser',
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) {
        logger.error('getUpdatedUser Thunk error:', error);
        return rejectWithValue(error.message || 'Failed to get updated user.');
      }
      logger.info('getUpdatedUser Thunk successful, received data:', data);
      return data;
    } catch (error: any) {
      logger.error('getUpdatedUser Thunk error:', error);
      return rejectWithValue(error.message || 'An unexpected error occurred while getting updated user.');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<AppUser | null>) => {
      state.user = action.payload;
      logger.info('setUser Reducer, user:', state.user);
      state.selectedCurrency = action.payload?.user_metadata?.currency || 'mad';
    },
    setSession: (state, action: PayloadAction<any | null>) => {
      state.session = action.payload;
      logger.info('setSession Reducer, session:', state.session);
    },
    clearAuth: (state) => {
      state.user = null;
      state.session = null;
      state.status = 'idle';
      state.error = null;
      state.selectedCurrency = 'mad';
      logger.info('clearAuth Reducer');
    },
    setSelectedCurrency: (state, action: PayloadAction<string>) => {
      state.selectedCurrency = action.payload;
      logger.info('setSelectedCurrency Reducer, currency:', state.selectedCurrency);
    },
  },
  extraReducers: (builder) => {
    builder
      // ── signIn ──────────────────────────────────────────────
      .addCase(signIn.pending, (state) => {
        state.status = 'loading';
        state.error = null;
        logger.info('signIn pending');
      })
      .addCase(signIn.fulfilled, (state, action: PayloadAction<{ user: AppUser | null; session: any | null }>) => {
        state.status = 'succeeded';
        state.user = action.payload.user;
        state.session = action.payload.session;
        state.selectedCurrency = action.payload.user?.user_metadata?.currency || 'mad';
        logger.info('signIn fulfilled, user:', state.user);
      })
      .addCase(signIn.rejected, (state, action) => {
        state.status = 'failed';
        state.user = null;
        state.session = null;
        state.error = (action.payload as string) || action.error?.message || 'Failed to sign in';
        state.selectedCurrency = 'mad';
        logger.error('signIn rejected:', new Error(state.error ?? 'sign in error'));
      })

      // ── signUp ──────────────────────────────────────────────
      .addCase(signUp.pending, (state) => {
        state.status = 'loading';
        state.error = null;
        logger.info('signUp pending');
      })
      .addCase(signUp.fulfilled, (state, action: PayloadAction<{ user: AppUser | null; session: any | null }>) => {
        state.status = 'succeeded';
        state.user = action.payload.user;
        state.session = action.payload.session;
        state.selectedCurrency = action.payload.user?.user_metadata?.currency || 'mad';
        logger.info('signUp fulfilled, user:', state.user);
      })
      .addCase(signUp.rejected, (state, action) => {
        state.status = 'failed';
        state.user = null;
        state.session = null;
        state.error = (action.payload as string) || action.error?.message || 'Failed to sign up';
        state.selectedCurrency = 'mad';
        logger.error('signUp rejected:', new Error(state.error ?? 'sign up error'));
      })

      // ── signOut ─────────────────────────────────────────────
      .addCase(signOut.pending, (state) => {
        state.status = 'loading';
        logger.info('signOut pending');
      })
      .addCase(signOut.fulfilled, (state) => {
        state.status = 'idle';
        state.user = null;
        state.session = null;
        state.selectedCurrency = 'mad';
        logger.info('signOut fulfilled.');
      })
      .addCase(signOut.rejected, (state, action) => {
        state.status = 'failed';
        state.error = (action.payload as string) || action.error?.message || 'Failed to sign out';
        logger.error('signOut rejected:', new Error(state.error ?? 'sign out error'));
      })

      // ── getSession ──────────────────────────────────────────
      .addCase(getSession.pending, (state) => {
        state.status = 'loading';
        state.error = null;
        logger.info('getSession pending');
      })
      .addCase(getSession.fulfilled, (state, action: PayloadAction<{ session: any | null; user: AppUser | null }>) => {
        state.session = action.payload.session;
        state.user = action.payload.user || null;
        state.status = 'succeeded';
        state.selectedCurrency = action.payload.user?.user_metadata?.currency || 'mad';
        logger.info('getSession fulfilled, user:', state.user);
      })
      .addCase(getSession.rejected, (state, action) => {
        state.status = 'failed';
        state.user = null;
        state.session = null;
        state.error = (action.payload as string) || action.error?.message || 'Failed to get session.';
        state.selectedCurrency = 'mad';
        logger.error('getSession rejected:', new Error(state.error ?? 'get session error'));
      })

      // ── refreshSession ──────────────────────────────────────
      .addCase(refreshSession.pending, (state) => {
        state.status = 'loading';
        state.error = null;
        logger.info('refreshSession pending');
      })
      .addCase(refreshSession.fulfilled, (state, action: PayloadAction<{ session: any | null; user: AppUser | null }>) => {
        state.session = action.payload.session;
        state.user = action.payload.user;
        state.status = 'succeeded';
        state.selectedCurrency = action.payload.user?.user_metadata?.currency || 'mad';
        logger.info('refreshSession fulfilled, user:', state.user);
      })
      .addCase(refreshSession.rejected, (state, action) => {
        state.status = 'failed';
        state.error = (action.payload as string) || action.error?.message || 'Failed to refresh session.';
        logger.error('refreshSession rejected:', new Error(state.error ?? 'refresh session error'));
      })

      // ── getUpdatedUser ──────────────────────────────────────
      .addCase(getUpdatedUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
        logger.info('getUpdatedUser pending');
      })
      .addCase(getUpdatedUser.fulfilled, (state, action: PayloadAction<{ user: AppUser | null }>) => {
        state.user = action.payload.user;
        state.status = 'succeeded';
        state.selectedCurrency = action.payload.user?.user_metadata?.currency || 'mad';
        logger.info('getUpdatedUser fulfilled, user:', state.user);
      })
      .addCase(getUpdatedUser.rejected, (state, action) => {
        state.status = 'failed';
        state.error = (action.payload as string) || action.error?.message || 'Failed to get updated user.';
        logger.error('getUpdatedUser rejected:', new Error(state.error ?? 'get updated user error'));
      });
  },
});

export const { setUser, setSession, clearAuth, setSelectedCurrency } = authSlice.actions;
export default authSlice.reducer;
