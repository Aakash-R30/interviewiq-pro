import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Mail, Shield, Sparkles, UserCheck } from 'lucide-react';
import { apiClient, extractApiError } from '../config/api.js';
import { isFirebaseConfigured } from '../config/env.js';
import { signInWithFirebaseGoogle } from '../config/firebase.js';
import { setUser, type AuthUser } from '../store/authSlice.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

export function AuthPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { demoLoginEnabled } = useAppSelector((s) => s.auth);
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  function finishAuth(user: AuthUser) {
    dispatch(setUser(user));
    dispatch(
      addToast({
        title: `Welcome, ${user.name}!`,
        description: `Signed in with ${user.credits} credits available.`,
        variant: 'success',
      }),
    );
    navigate(from, { replace: true });
  }

  async function handleGoogleSignIn() {
    setBusy(true);
    setErrorMsg('');
    try {
      if (isFirebaseConfigured()) {
        const fbData = await signInWithFirebaseGoogle();
        const res = await apiClient.post<{ user: AuthUser }>('/api/auth/google', fbData);
        finishAuth(res.data.user);
      } else if (demoLoginEnabled) {
        const res = await apiClient.post<{ user: AuthUser }>('/api/auth/google', {
          idToken: 'mock:google.demo@interviewiq.local:Google Demo User',
        });
        finishAuth(res.data.user);
      } else {
        throw new Error('Firebase Google Auth is not configured.');
      }
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Google sign-in failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const endpoint = tab === 'register' ? '/api/v1/auth/register' : '/api/v1/auth/login';
      const payload =
        tab === 'register'
          ? { name, email, password, ...(referralCode ? { referralCode } : {}) }
          : { email, password };
      const res = await apiClient.post<{ user: AuthUser }>(endpoint, payload);
      finishAuth(res.data.user);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Authentication failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin(role: 'user' | 'admin') {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await apiClient.post<{ user: AuthUser }>('/api/v1/auth/demo', { role });
      finishAuth(res.data.user);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Demo login unavailable'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-xl">
        <div className="text-center mb-6">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white mb-3">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to InterviewIQ Pro
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            New accounts start with <strong>100 free credits</strong>.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs text-rose-700 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
        >
          <span className="h-4 w-4 rounded-full bg-gradient-to-tr from-blue-500 via-red-500 to-yellow-400 inline-block" />
          Continue with Google
        </button>

        {demoLoginEnabled && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              data-testid="demo-user-btn"
              onClick={() => handleDemoLogin('user')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <UserCheck className="h-3.5 w-3.5" /> Demo Candidate
            </button>
            <button
              type="button"
              disabled={busy}
              data-testid="demo-admin-btn"
              onClick={() => handleDemoLogin('admin')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
            >
              <Shield className="h-3.5 w-3.5" /> Demo Admin
            </button>
          </div>
        )}

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 mb-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`py-1.5 rounded-lg transition-colors ${
              tab === 'login'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`py-1.5 rounded-lg transition-colors ${
              tab === 'register'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Patel"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Password
            </label>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Referral Code (Optional, +50 bonus credits)
              </label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="e.g. AARAV50"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {busy ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
