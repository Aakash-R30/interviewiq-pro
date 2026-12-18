import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { apiClient, setCsrfToken } from '../config/api.js';

export interface UserNotification {
  _id?: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success';
  read: boolean;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  authProvider: 'google' | 'email' | 'demo';
  role: 'user' | 'admin';
  credits: number;
  streakCount: number;
  leaderboardOptIn: boolean;
  displayAlias?: string;
  preferredPersona: 'male' | 'female' | 'neutral';
  preferredVoice: 'en-US' | 'en-IN' | 'en-GB';
  referralCode?: string;
  notifications: UserNotification[];
}

export interface MockModeFlags {
  ai: boolean;
  payments: boolean;
  codeRunner: boolean;
  auth: boolean;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
  demoLoginEnabled: boolean;
  mockModes: MockModeFlags;
}

const initialState: AuthState = {
  user: null,
  loading: true,
  initialized: false,
  demoLoginEnabled: false,
  mockModes: { ai: true, payments: true, codeRunner: true, auth: true },
};

export const bootstrapAuth = createAsyncThunk('auth/bootstrap', async () => {
  const csrfRes = await apiClient.get<{
    csrfToken: string;
    hasSession?: boolean;
    demoLoginEnabled: boolean;
    mockModes: MockModeFlags;
  }>('/api/v1/auth/csrf');
  setCsrfToken(csrfRes.data.csrfToken);

  if (!csrfRes.data.hasSession) {
    return {
      user: null,
      demoLoginEnabled: csrfRes.data.demoLoginEnabled,
      mockModes: csrfRes.data.mockModes,
    };
  }

  try {
    const meRes = await apiClient.get<{ user: AuthUser }>('/api/user/current-user');
    return {
      user: meRes.data.user,
      demoLoginEnabled: csrfRes.data.demoLoginEnabled,
      mockModes: csrfRes.data.mockModes,
    };
  } catch {
    return {
      user: null,
      demoLoginEnabled: csrfRes.data.demoLoginEnabled,
      mockModes: csrfRes.data.mockModes,
    };
  }
});

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  await apiClient.get('/api/auth/logout');
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<AuthUser | null>) {
      state.user = action.payload;
      state.initialized = true;
      state.loading = false;
    },
    updateCredits(state, action: PayloadAction<number>) {
      if (state.user) {
        state.user.credits = action.payload;
      }
    },
    markNotificationsReadLocal(state) {
      if (state.user) {
        state.user.notifications = state.user.notifications.map((n) => ({ ...n, read: true }));
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuth.pending, (state) => {
        state.loading = true;
      })
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.demoLoginEnabled = action.payload.demoLoginEnabled;
        state.mockModes = action.payload.mockModes;
        state.loading = false;
        state.initialized = true;
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.user = null;
        state.loading = false;
        state.initialized = true;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
      });
  },
});

export const { setUser, updateCredits, markNotificationsReadLocal } = authSlice.actions;
export default authSlice.reducer;
