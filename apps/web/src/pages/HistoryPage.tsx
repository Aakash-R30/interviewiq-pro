import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { INTERVIEW_MODES } from '@interviewiq/shared';
import { ArrowRight, Clock, PlayCircle } from 'lucide-react';
import { apiClient, extractApiError } from '../config/api.js';
import { useAppDispatch } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

interface HistoryItem {
  _id: string;
  role: string;
  experience: string;
  mode: string;
  status: string;
  finalScore: number;
  readinessBand: string;
  questionCount: number;
  createdAt: string;
}

export function HistoryPage() {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [modeFilter, setModeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<{ interviews: HistoryItem[] }>('/api/interview/get-interview', {
        params: { mode: modeFilter },
      })
      .then((res) => setItems(res.data.interviews))
      .catch((err) => {
        dispatch(
          addToast({
            title: 'Failed to load history',
            description: extractApiError(err),
            variant: 'error',
          }),
        );
      })
      .finally(() => setLoading(false));
  }, [modeFilter, dispatch]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Interview History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review past scorecards, download PDFs, or resume paused sessions.
          </p>
        </div>

        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          aria-label="Filter interviews by mode"
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
        >
          <option value="all">All Modes</option>
          {INTERVIEW_MODES.map((m) => (
            <option key={m} value={m}>
              {m.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <p className="text-slate-500">No interview sessions match this filter yet.</p>
          <Link
            to="/interview"
            className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Start Your First Interview
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-bold text-slate-900 dark:text-white">{item.role}</h2>
                  <span className="rounded-full bg-indigo-50 dark:bg-indigo-950/70 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 uppercase">
                    {item.mode.replace(/_/g, ' ')}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      item.status === 'completed'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {item.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5" />
                  {new Date(item.createdAt).toLocaleString()} • {item.questionCount} questions •{' '}
                  {item.experience}
                </p>
              </div>

              <div className="flex items-center gap-4">
                {item.status === 'completed' && (
                  <div className="text-right">
                    <div className="font-mono text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                      {item.finalScore.toFixed(1)}/10
                    </div>
                    <div className="text-[11px] text-slate-500">{item.readinessBand}</div>
                  </div>
                )}

                {item.status === 'completed' ? (
                  <Link
                    to={`/report/${item._id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Open Report <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Link
                    to={`/interview?resumeId=${item._id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    <PlayCircle className="h-3.5 w-3.5" /> Resume Session
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
