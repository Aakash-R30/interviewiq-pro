import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  INTERVIEWER_PERSONAS,
  VOICE_LANGUAGES,
  type InterviewerPersona,
  type VoiceLanguage,
} from '@interviewiq/shared';
import { Download, LogOut, Save, ShieldAlert, Trash2, Users } from 'lucide-react';
import { apiClient, extractApiError } from '../config/api.js';
import { logoutUser, setUser, updateCredits, type AuthUser } from '../store/authSlice.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

export function SettingsPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);

  const [name, setName] = useState(user?.name ?? '');
  const [preferredPersona, setPreferredPersona] = useState<InterviewerPersona>(
    user?.preferredPersona ?? 'female',
  );
  const [preferredVoice, setPreferredVoice] = useState<VoiceLanguage>(
    user?.preferredVoice ?? 'en-US',
  );
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(user?.leaderboardOptIn ?? false);
  const [displayAlias, setDisplayAlias] = useState(user?.displayAlias ?? '');
  const [saving, setSaving] = useState(false);

  const [refInput, setRefInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiClient.patch<{ user: AuthUser }>('/api/v1/user/profile', {
        name,
        preferredPersona,
        preferredVoice,
        leaderboardOptIn,
        ...(displayAlias.trim() ? { displayAlias: displayAlias.trim() } : {}),
      });
      dispatch(setUser(res.data.user));
      dispatch(addToast({ title: 'Settings saved', variant: 'success' }));
    } catch (err) {
      dispatch(
        addToast({ title: 'Save failed', description: extractApiError(err), variant: 'error' }),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleApplyReferral(e: React.FormEvent) {
    e.preventDefault();
    if (!refInput.trim()) return;
    try {
      const res = await apiClient.post<{ bonusCredits: number; balanceAfter: number }>(
        '/api/v1/user/referral/apply',
        { code: refInput.trim().toUpperCase() },
      );
      dispatch(updateCredits(res.data.balanceAfter));
      dispatch(
        addToast({
          title: 'Referral Applied!',
          description: `Added +${res.data.bonusCredits} bonus credits.`,
          variant: 'success',
        }),
      );
      setRefInput('');
    } catch (err) {
      dispatch(
        addToast({ title: 'Referral error', description: extractApiError(err), variant: 'error' }),
      );
    }
  }

  async function handleExportData() {
    try {
      const res = await apiClient.get<Blob>('/api/v1/user/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'interviewiq-data-export.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(
        addToast({ title: 'Export failed', description: extractApiError(err), variant: 'error' }),
      );
    }
  }

  async function handleLogoutAll() {
    await apiClient.post('/api/v1/auth/logout-all');
    await dispatch(logoutUser());
    navigate('/auth');
  }

  async function handleDeleteAccount() {
    await apiClient.delete('/api/v1/user/account');
    dispatch(setUser(null));
    dispatch(addToast({ title: 'Account deleted', variant: 'info' }));
    navigate('/');
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
        Account Settings & Privacy
      </h1>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Leaderboard Alias (Anonymized)
            </label>
            <input
              type="text"
              value={displayAlias}
              onChange={(e) => setDisplayAlias(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Default Interviewer Persona
            </label>
            <select
              value={preferredPersona}
              onChange={(e) => setPreferredPersona(e.target.value as InterviewerPersona)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {INTERVIEWER_PERSONAS.map((p) => (
                <option key={p} value={p}>
                  {p.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Default Voice Language
            </label>
            <select
              value={preferredVoice}
              onChange={(e) => setPreferredVoice(e.target.value as VoiceLanguage)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {VOICE_LANGUAGES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={leaderboardOptIn}
            onChange={(e) => setLeaderboardOptIn(e.target.checked)}
            className="rounded accent-indigo-600"
          />
          Appear on the public opt-in leaderboard using my anonymized alias
        </label>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Referral Box */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
          <Users className="h-4 w-4 text-emerald-500" /> Referral Program (+50 Bonus Credits Each)
        </div>
        <p className="text-xs text-slate-500">
          Your referral code:{' '}
          <strong className="font-mono text-indigo-600 dark:text-indigo-400">
            {user?.referralCode ?? 'N/A'}
          </strong>
        </p>
        <form onSubmit={handleApplyReferral} className="flex gap-2">
          <input
            type="text"
            value={refInput}
            onChange={(e) => setRefInput(e.target.value.toUpperCase())}
            placeholder="Have a friend's referral code?"
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Claim Bonus
          </button>
        </form>
      </div>

      {/* Security & GDPR */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-500" /> Session Security & GDPR Data Controls
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExportData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" /> Export My Data (JSON)
          </button>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout All Devices
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/10 text-rose-600 border border-rose-500/30 px-4 py-2 text-xs font-semibold"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Account
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 text-white px-4 py-2 text-xs font-semibold"
            >
              Confirm Permanent Deletion
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
