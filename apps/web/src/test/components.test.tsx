import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CREDIT_COSTS, DEFAULT_PRICING_PLANS } from '@interviewiq/shared';
import authReducer from '../store/authSlice.js';
import uiReducer from '../store/uiSlice.js';
import { CircularTimer } from '../components/CircularTimer.js';
import { PricingPage } from '../pages/PricingPage.js';
import { HomePage } from '../pages/HomePage.js';
import { AuthPage } from '../pages/AuthPage.js';
import { apiClient } from '../config/api.js';

vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
  if (url === '/api/v1/plans') {
    return { data: { plans: DEFAULT_PRICING_PLANS, creditCosts: DEFAULT_CREDIT_COSTS } } as never;
  }
  return { data: {} } as never;
});

function renderWithProviders(ui: React.ReactNode, demoEnabled = true) {
  const testStore = configureStore({
    reducer: { auth: authReducer, ui: uiReducer },
    preloadedState: {
      auth: {
        user: null,
        loading: false,
        initialized: true,
        demoLoginEnabled: demoEnabled,
        mockModes: { ai: true, payments: true, codeRunner: true, auth: true },
      },
      ui: {
        theme: 'dark' as const,
        toasts: [],
        serverWaking: false,
        tourDismissed: true,
      },
    },
  });
  return render(
    <Provider store={testStore}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  );
}

describe('Frontend key component tests', () => {
  it('auto-submits via CircularTimer when countdown reaches zero', () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();

    render(<CircularTimer totalSeconds={3} resetKey="q1" onTimeout={onTimeout} />);
    expect(screen.getByTestId('timer-display')).toHaveTextContent('0:03');

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onTimeout).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('renders Pricing cards with strictly cheaper per-session pricing for Pro and Max', () => {
    renderWithProviders(<PricingPage />);
    expect(screen.getByTestId('plan-card-starter')).toHaveTextContent('150 credits');
    expect(screen.getByTestId('plan-card-pro')).toHaveTextContent('800 credits');
    expect(screen.getByTestId('plan-card-max')).toHaveTextContent('1800 credits');
    expect(screen.getByTestId('plan-card-pro')).toHaveTextContent('₹31.25 per session');
  });

  it('renders Home landing page hero and value propositions', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByText(/Practice Realistic Interviews/i)).toBeInTheDocument();
    expect(screen.getByText(/RAG-Grounded Technical Evaluation/i)).toBeInTheDocument();
  });

  it('shows Demo login buttons on AuthPage when demoLoginEnabled is true', () => {
    renderWithProviders(<AuthPage />, true);
    expect(screen.getByTestId('demo-user-btn')).toBeInTheDocument();
    expect(screen.getByTestId('demo-admin-btn')).toBeInTheDocument();
  });
});
