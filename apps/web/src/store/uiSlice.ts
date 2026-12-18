import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info' | 'warning';
}

interface UiState {
  theme: 'light' | 'dark';
  toasts: ToastItem[];
  serverWaking: boolean;
  tourDismissed: boolean;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem('iq_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const initialState: UiState = {
  theme: getInitialTheme(),
  toasts: [],
  serverWaking: false,
  tourDismissed:
    typeof window !== 'undefined' && window.localStorage.getItem('iq_tour_done') === '1',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('iq_theme', state.theme);
      }
    },
    setTheme(state, action: PayloadAction<'light' | 'dark'>) {
      state.theme = action.payload;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('iq_theme', state.theme);
      }
    },
    addToast(state, action: PayloadAction<Omit<ToastItem, 'id'>>) {
      state.toasts.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ...action.payload,
      });
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    setServerWaking(state, action: PayloadAction<boolean>) {
      state.serverWaking = action.payload;
    },
    dismissTour(state) {
      state.tourDismissed = true;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('iq_tour_done', '1');
      }
    },
  },
});

export const { toggleTheme, setTheme, addToast, dismissToast, setServerWaking, dismissTour } =
  uiSlice.actions;
export default uiSlice.reducer;
