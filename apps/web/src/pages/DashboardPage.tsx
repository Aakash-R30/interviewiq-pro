import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, Coins, Flame, Play, Sparkles, Target, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient, extractApiError } from '../config/api.js';
import { OnboardingTour } from '../components/OnboardingTour.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

interface DashboardData {
  credits: number;
  streakCount: number;
  totalSessions: number;
  completedSessions: number;
  averageScore: number;
  scoreTrend: Array<{ id: string; date: string; role: string; mode: string; score: number }>;
  topicBreakdown: Array<{ topic: string; avgScore: number; questionsAnswered: number }>;
  recommendedTopics: string[];
  badges: Array<{ slug: string; name: string; description: string; earned: boolean }>;
  recentSessions: Array<{
    id: string;
    role: string;
    mode: string;
    finalScore: number;
    readinessBand: string;
    createdAt: string;
  }>;
}

interface StudyPlan {
  summary: string;
  days: Array<{ day: number; focusTopic: string; tasks: string[]; practicePrompt: string }>;
}

export function DashboardPage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(false);
  const [studyPlan, setStudyPlan] = useState<StudyPlan | null>(null);

  useEffect(() => {
    apiClient
      .get<DashboardData>('/api/v1/user/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => {
        dispatch(
          addToast({
            title: 'Failed to load dashboard',
            description: extractApiError(err),
            variant: 'error',
          }),
        );
      })
      .finally(() => setLoading(false));
  }, [dispatch]);

  async function handleGenerateStudyPlan() {
    if (!data) return;
    setPlanLoading(true);
    try {
      const res = await apiClient.post<{ plan: StudyPlan }>('/api/v1/study-plan', {
        targetRole: data.recentSessions[0]?.role || 'Full-Stack Software Engineer',
        weakTopics: data.recommendedTopics,
      });
      setStudyPlan(res.data.plan);
      dispatch(
        addToast({
          title: '7-Day Study Plan Ready',
          description: 'Generated from your weak topic performance.',
          variant: 'success',
        }),
      );
    } catch (err) {
      dispatch(
        addToast({
          title: 'Study plan generation failed',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    } finally {
      setPlanLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <OnboardingTour />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track your readiness momentum, weak spots, and upcoming study sprints.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/resume-studio"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Resume & JD Studio
          </Link>
          <Link
            to="/interview"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            <Play className="h-4 w-4" /> Start Interview
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Credits Available</span>
            <Coins className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {data?.credits ?? user?.credits ?? 0}
          </div>
          <Link
            to="/pricing"
            className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-1 inline-block"
          >
            Top up credits →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Daily Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {data?.streakCount ?? 0}{' '}
            <span className="text-base font-medium text-slate-400">days</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Practice daily to unlock 7-Day Momentum</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Completed Interviews</span>
            <Target className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {data?.completedSessions ?? 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {data?.totalSessions ?? 0} total sessions started
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Average Score</span>
            <TrendingUp className="h-4 w-4 text-cyan-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {(data?.averageScore ?? 0).toFixed(1)}
            <span className="text-base font-medium text-slate-400"> / 10</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Advisory readiness benchmark</p>
        </div>
      </div>

      {/* Charts + Recommendations */}
      <div className="grid lg:grid-cols-12 gap-6 mb-8">
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Score Progression Across Sessions
          </h2>
          {data && data.scoreTrend.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.scoreTrend.map((item, idx) => ({
                    label: `#${idx + 1} ${item.mode}`,
                    score: item.score,
                  }))}
                >
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#6366F1"
                    strokeWidth={2.5}
                    fill="url(#scoreGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <p className="text-sm text-slate-500">
                Complete your first mock interview to chart your score progress.
              </p>
              <Link
                to="/interview"
                className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Start First Session
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recommended Practice Focus
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Prioritized from your weakest topic averages:
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(data?.recommendedTopics ?? []).map((topic) => (
                <span
                  key={topic}
                  className="rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 uppercase"
                >
                  {topic.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleGenerateStudyPlan}
              disabled={planLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <Calendar className="h-4 w-4" />
              {planLoading ? 'Generating 7-Day Plan...' : 'Generate 7-Day Study Plan'}
            </button>
          </div>
        </div>
      </div>

      {studyPlan && (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 p-6 mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-5 w-5 text-indigo-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Your Personalized 7-Day Practice Plan
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">{studyPlan.summary}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {studyPlan.days.map((d) => (
              <div
                key={d.day}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4"
              >
                <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  DAY {d.day}
                </span>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white mt-1">
                  {d.focusTopic}
                </h3>
                <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {d.tasks.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Badges & Recent Sessions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Award className="h-5 w-5 text-indigo-500" /> Achievements & Badges
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {(data?.badges ?? []).map((b) => (
              <div
                key={b.slug}
                className={`rounded-xl border p-3.5 ${
                  b.earned
                    ? 'border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {b.name}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      b.earned
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {b.earned ? 'Earned' : 'Locked'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{b.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Interviews
            </h2>
            <Link
              to="/history"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
            >
              View all →
            </Link>
          </div>
          {data && data.recentSessions.length > 0 ? (
            <div className="space-y-3">
              {data.recentSessions.map((s) => (
                <Link
                  key={s.id}
                  to={`/report/${s.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-indigo-400 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      {s.role}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {s.mode.toUpperCase()} • {new Date(s.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                      {s.finalScore.toFixed(1)}/10
                    </div>
                    <div className="text-[11px] text-slate-500">{s.readinessBand}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-8 text-center">No completed sessions yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
