import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldCheck, Tag, X } from 'lucide-react';
import {
  computeCostPerCredit,
  computeCostPerSession,
  DEFAULT_PRICING_PLANS,
  type PricingPlanConfig,
} from '@interviewiq/shared';
import { apiClient, extractApiError } from '../config/api.js';
import { updateCredits } from '../store/authSlice.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

interface OrderResponse {
  mockMode: boolean;
  keyId: string;
  orderId: string;
  amount: number;
  amountInr: number;
  currency: string;
  credits: number;
  planName: string;
  receiptNumber: string;
  mockPaymentId?: string;
  mockSignature?: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PricingPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [plans, setPlans] = useState<PricingPlanConfig[]>(DEFAULT_PRICING_PLANS);
  const [promoCode, setPromoCode] = useState('');
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [mockOrder, setMockOrder] = useState<OrderResponse | null>(null);
  const [failedMsg, setFailedMsg] = useState('');

  useEffect(() => {
    apiClient
      .get<{ plans: PricingPlanConfig[] }>('/api/v1/plans')
      .then((res) => setPlans(res.data.plans))
      .catch(() => {});
  }, []);

  async function verifyPaymentPayload(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) {
    const verifyRes = await apiClient.post<{ creditsBalance: number }>(
      '/api/payment/verify',
      payload,
    );
    dispatch(updateCredits(verifyRes.data.creditsBalance));
    dispatch(
      addToast({
        title: 'Credits Added Successfully!',
        description: `New balance: ${verifyRes.data.creditsBalance} credits.`,
        variant: 'success',
      }),
    );
    setMockOrder(null);
    navigate('/billing');
  }

  async function handleBuyPlan(planId: string) {
    if (!user) {
      navigate('/auth', { state: { from: '/pricing' } });
      return;
    }
    setBusyPlan(planId);
    setFailedMsg('');

    try {
      const res = await apiClient.post<OrderResponse>('/api/payment/order', {
        planId,
        ...(promoCode.trim() ? { promoCode: promoCode.trim() } : {}),
      });
      const order = res.data;

      if (order.mockMode) {
        setMockOrder(order);
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout SDK.');
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'InterviewIQ Pro',
        description: `${order.planName} (${order.credits} Credits)`,
        order_id: order.orderId,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await verifyPaymentPayload(response);
          } catch (err) {
            setFailedMsg(extractApiError(err, 'Payment signature verification failed'));
          }
        },
        prefill: { name: user.name, email: user.email },
        theme: { color: '#4F46E5' },
      });
      rzp.open();
    } catch (err) {
      const msg = extractApiError(err, 'Could not initialize payment order');
      setFailedMsg(msg);
      dispatch(addToast({ title: 'Payment error', description: msg, variant: 'error' }));
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
          Credit Packs & Transparent Pricing
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
          Larger bundles deliver strictly lower cost per credit and cost per session. Credits never
          expire.
        </p>

        <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
          <Tag className="h-4 w-4 text-indigo-500" />
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="Promo code (optional, e.g. LAUNCH50)"
            className="bg-transparent text-xs font-mono focus:outline-none w-56"
          />
        </div>
      </div>

      {failedMsg && (
        <div
          role="alert"
          className="max-w-2xl mx-auto mb-6 rounded-xl border border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-200"
        >
          {failedMsg}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => {
          const perCredit = computeCostPerCredit(plan.amountInr, plan.credits);
          const perSession = computeCostPerSession(plan.amountInr, plan.credits, 50);

          return (
            <div
              key={plan.id}
              data-testid={`plan-card-${plan.id}`}
              className={`rounded-2xl border p-6 flex flex-col ${
                plan.popular
                  ? 'border-indigo-500 bg-white dark:bg-slate-900 ring-2 ring-indigo-500/20 shadow-lg'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-slate-900 dark:text-white">{plan.name}</h2>
                {plan.popular && (
                  <span className="rounded-full bg-indigo-600 text-white text-[10px] font-bold px-2.5 py-0.5">
                    BEST VALUE
                  </span>
                )}
              </div>

              <div className="mt-4">
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  ₹{plan.amountInr}
                </span>
                <span className="text-sm text-slate-500 ml-1">/ {plan.credits} credits</span>
              </div>

              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                {plan.amountInr === 0
                  ? 'Included free on signup'
                  : `₹${perSession.toFixed(2)} per session • ₹${perCredit.toFixed(3)}/cr`}
              </p>

              <p className="text-xs text-slate-500 mt-2">{plan.description}</p>

              <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {plan.amountInr === 0 ? (
                <Link
                  to={user ? '/interview' : '/auth'}
                  className="mt-6 block text-center rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {user ? 'Start Practicing' : 'Sign Up Free'}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={busyPlan === plan.id}
                  data-testid={`buy-plan-${plan.id}`}
                  onClick={() => handleBuyPlan(plan.id)}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {busyPlan === plan.id ? 'Creating Order...' : `Buy ${plan.name}`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Mock Razorpay Checkout Modal (Demo Mode) */}
      {mockOrder && (
        <div
          role="dialog"
          aria-label="Mock Payment Checkout"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Razorpay Test / Demo Checkout
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMockOrder(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4 text-sm space-y-1.5 mb-5">
              <div className="flex justify-between">
                <span className="text-slate-500">Plan</span>
                <strong>{mockOrder.planName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Credits</span>
                <strong>+{mockOrder.credits} cr</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <strong>₹{mockOrder.amountInr}</strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Order ID</span>
                <span className="font-mono">{mockOrder.orderId}</span>
              </div>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFailedMsg('Simulated payment cancellation by user.');
                  setMockOrder(null);
                }}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold"
              >
                Simulate Failure
              </button>
              <button
                type="button"
                data-testid="confirm-mock-payment"
                onClick={() => {
                  if (mockOrder.mockPaymentId && mockOrder.mockSignature) {
                    void verifyPaymentPayload({
                      razorpay_order_id: mockOrder.orderId,
                      razorpay_payment_id: mockOrder.mockPaymentId,
                      razorpay_signature: mockOrder.mockSignature,
                    });
                  }
                }}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Complete & Verify Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
