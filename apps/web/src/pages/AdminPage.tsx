import { useCallback, useEffect, useState } from 'react';
import { KNOWLEDGE_TOPICS, type FeatureFlags, type KnowledgeTopic } from '@interviewiq/shared';
import {
  Activity,
  BookOpen,
  Coins,
  Cpu,
  Plus,
  RefreshCw,
  Shield,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { apiClient, extractApiError } from '../config/api.js';
import { useAppDispatch } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

interface AdminOverview {
  totalUsers: number;
  dau24h: number;
  totalInterviews: number;
  completedInterviews: number;
  totalRevenueInr: number;
  paidOrdersCount: number;
  llmUsage: {
    totalCalls: number;
    totalTokens: number;
    totalCostUsd: number;
    avgCostPerSessionUsd: number;
    errorRatePct: number;
  };
}

interface AdminUserRow {
  _id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  credits: number;
}

interface AdminChunkRow {
  _id: string;
  title: string;
  topic: KnowledgeTopic;
  content: string;
  keyPoints: string[];
}

export function AdminPage() {
  const dispatch = useAppDispatch();
  const [tab, setTab] = useState<'overview' | 'users' | 'knowledge' | 'flags' | 'promos' | 'audit'>(
    'overview',
  );
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [chunks, setChunks] = useState<AdminChunkRow[]>([]);
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [promos, setPromos] = useState<
    Array<{
      _id: string;
      code: string;
      type: string;
      value: number;
      usedCount: number;
      maxUses: number;
    }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ _id: string; action: string; targetType: string; targetId: string; createdAt: string }>
  >([]);

  // Knowledge add form
  const [kbTitle, setKbTitle] = useState('');
  const [kbTopic, setKbTopic] = useState<KnowledgeTopic>('system_design');
  const [kbContent, setKbContent] = useState('');
  const [kbPoints, setKbPoints] = useState('');

  // Promo form
  const [promoCode, setPromoCode] = useState('');
  const [promoValue, setPromoValue] = useState(50);

  const loadAll = useCallback(async () => {
    const [ov, us, kb, st, pr, au] = await Promise.all([
      apiClient.get<AdminOverview>('/api/v1/admin/overview'),
      apiClient.get<{ users: AdminUserRow[] }>('/api/v1/admin/users'),
      apiClient.get<{ chunks: AdminChunkRow[] }>('/api/v1/admin/knowledge'),
      apiClient.get<{ featureFlags: FeatureFlags }>('/api/v1/admin/settings'),
      apiClient.get<{ promos: typeof promos }>('/api/v1/admin/promos'),
      apiClient.get<{ logs: typeof auditLogs }>('/api/v1/admin/audit-logs'),
    ]);
    setOverview(ov.data);
    setUsers(us.data.users);
    setChunks(kb.data.chunks);
    setFlags(st.data.featureFlags);
    setPromos(pr.data.promos);
    setAuditLogs(au.data.logs);
  }, []);

  useEffect(() => {
    loadAll().catch((err) =>
      dispatch(
        addToast({
          title: 'Admin load failed',
          description: extractApiError(err),
          variant: 'error',
        }),
      ),
    );
  }, [dispatch, loadAll]);

  async function handleAdjustCredits(userId: string, delta: number) {
    try {
      await apiClient.patch(`/api/v1/admin/users/${userId}/credits`, {
        delta,
        reason: 'Admin console credit adjustment',
      });
      dispatch(addToast({ title: `Adjusted credits by ${delta}`, variant: 'success' }));
      await loadAll();
    } catch (err) {
      dispatch(
        addToast({
          title: 'Adjustment failed',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    }
  }

  async function handleToggleFlag(key: keyof FeatureFlags) {
    if (!flags) return;
    const updated = { ...flags, [key]: !flags[key] };
    await apiClient.put('/api/v1/admin/settings', { featureFlags: updated });
    setFlags(updated);
    dispatch(addToast({ title: `Toggled ${key}`, variant: 'success' }));
  }

  async function handleAddKnowledge(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiClient.post('/api/v1/admin/knowledge', {
        title: kbTitle,
        topic: kbTopic,
        tags: [kbTopic],
        content: kbContent,
        keyPoints: kbPoints
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setKbTitle('');
      setKbContent('');
      setKbPoints('');
      dispatch(addToast({ title: 'Knowledge chunk added & embedded', variant: 'success' }));
      await loadAll();
    } catch (err) {
      dispatch(
        addToast({
          title: 'Failed to add chunk',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    }
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiClient.post('/api/v1/admin/promos', {
        code: promoCode,
        type: 'bonus_credits',
        value: promoValue,
        maxUses: 200,
      });
      setPromoCode('');
      dispatch(addToast({ title: 'Promo code created', variant: 'success' }));
      await loadAll();
    } catch (err) {
      dispatch(
        addToast({ title: 'Promo error', description: extractApiError(err), variant: 'error' }),
      );
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <Shield className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Admin Console</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', label: 'Analytics & LLM' },
              { id: 'users', label: 'Users & Credits' },
              { id: 'knowledge', label: 'RAG Knowledge' },
              { id: 'flags', label: 'Feature Flags' },
              { id: 'promos', label: 'Promos' },
              { id: 'audit', label: 'Audit Logs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                tab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && overview && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Users / 24h DAU</span>
              <Users className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="text-2xl font-extrabold mt-2">
              {overview.totalUsers}{' '}
              <span className="text-sm text-emerald-500">({overview.dau24h} active)</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Sessions (Completed)</span>
              <Activity className="h-4 w-4 text-cyan-500" />
            </div>
            <div className="text-2xl font-extrabold mt-2">
              {overview.totalInterviews}{' '}
              <span className="text-sm text-slate-400">({overview.completedInterviews})</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Revenue (INR)</span>
              <Coins className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-extrabold mt-2">
              ₹{overview.totalRevenueInr}{' '}
              <span className="text-sm text-slate-400">({overview.paidOrdersCount} orders)</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>LLM Cost (30d)</span>
              <Cpu className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-extrabold mt-2">
              ${overview.llmUsage.totalCostUsd.toFixed(4)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {overview.llmUsage.totalCalls} calls • {overview.llmUsage.errorRatePct}% error rate
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Credits</th>
                <th className="py-2">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="py-3 pr-4 font-semibold">{u.name}</td>
                  <td className="py-3 pr-4 font-mono">{u.email}</td>
                  <td className="py-3 pr-4 uppercase">{u.role}</td>
                  <td className="py-3 pr-4 font-mono font-bold">{u.credits}</td>
                  <td className="py-3 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleAdjustCredits(u._id, 50)}
                      className="rounded bg-emerald-600 text-white px-2 py-1 font-semibold"
                    >
                      +50
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdjustCredits(u._id, -50)}
                      className="rounded bg-rose-600 text-white px-2 py-1 font-semibold"
                    >
                      -50
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'knowledge' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddKnowledge}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-indigo-500" /> Add RAG Knowledge Chunk
            </h2>
            <input
              type="text"
              required
              value={kbTitle}
              onChange={(e) => setKbTitle(e.target.value)}
              placeholder="Title (e.g. CAP Theorem & Consensus)"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <select
              value={kbTopic}
              onChange={(e) => setKbTopic(e.target.value as KnowledgeTopic)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            >
              {KNOWLEDGE_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t.toUpperCase()}
                </option>
              ))}
            </select>
            <textarea
              rows={4}
              required
              value={kbContent}
              onChange={(e) => setKbContent(e.target.value)}
              placeholder="Reference content (min 20 characters)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              required
              value={kbPoints}
              onChange={(e) => setKbPoints(e.target.value)}
              placeholder="Key evaluation points (one per line)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white"
            >
              Save & Embed Chunk
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-indigo-500" /> Indexed Corpus ({chunks.length})
              </h2>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.post('/api/v1/admin/knowledge/reembed');
                  dispatch(addToast({ title: 'Re-embedded corpus', variant: 'success' }));
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Re-embed All
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {chunks.map((c) => (
                <div
                  key={c._id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-bold">{c.title}</span>
                    <span className="ml-2 uppercase text-[10px] text-indigo-500 font-semibold">
                      {c.topic}
                    </span>
                    <p className="text-slate-500 mt-1 line-clamp-2">{c.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(`/api/v1/admin/knowledge/${c._id}`);
                      await loadAll();
                    }}
                    className="text-rose-500 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'flags' && flags && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid sm:grid-cols-2 gap-4">
          {(Object.keys(flags) as Array<keyof FeatureFlags>).map((key) => (
            <label
              key={key}
              className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-sm font-semibold"
            >
              <span>{key}</span>
              <input
                type="checkbox"
                checked={flags[key]}
                onChange={() => void handleToggleFlag(key)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
          ))}
        </div>
      )}

      {tab === 'promos' && (
        <div className="grid md:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreatePromo}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <Tag className="h-4 w-4 text-emerald-500" /> Create Bonus Credit Promo
            </h2>
            <input
              type="text"
              required
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="PROMO2026"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
            />
            <input
              type="number"
              min={5}
              max={1000}
              value={promoValue}
              onChange={(e) => setPromoValue(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white"
            >
              Create Promo Code
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-xs">
            <h2 className="font-bold text-sm mb-2">Active Promo Codes</h2>
            {promos.map((p) => (
              <div
                key={p._id}
                className="flex justify-between rounded-lg bg-slate-50 dark:bg-slate-950 p-2.5"
              >
                <span className="font-mono font-bold">{p.code}</span>
                <span>
                  {p.type} (+{p.value}) • {p.usedCount}/{p.maxUses} used
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2 text-xs">
          {auditLogs.map((l) => (
            <div
              key={l._id}
              className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-2"
            >
              <span className="font-mono font-bold">{l.action}</span>
              <span className="text-slate-500">
                {l.targetType}:{l.targetId}
              </span>
              <span className="text-slate-400">{new Date(l.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
