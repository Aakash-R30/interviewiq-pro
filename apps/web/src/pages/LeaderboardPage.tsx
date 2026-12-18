import { useEffect, useState } from 'react';
import { Award, Flame, Trophy } from 'lucide-react';
import { apiClient } from '../config/api.js';

interface LeaderboardEntry {
  alias: string;
  streakCount: number;
  sessionsCount: number;
  avgScore: number;
}

export function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ entries: LeaderboardEntry[] }>('/api/v1/leaderboard')
      .then((res) => setEntries(res.data.entries))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-center gap-3 mb-2">
        <Trophy className="h-7 w-7 text-amber-500" />
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Community Practice Leaderboard
        </h1>
      </div>
      <p className="text-sm text-slate-500 mb-6">
        Opt-in anonymized aliases ranked by average completed interview score. Enable participation
        in Settings.
      </p>

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          No opted-in participants with completed sessions yet. Opt in via Settings!
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Rank</th>
                <th className="px-5 py-3">Alias</th>
                <th className="px-5 py-3">Sessions</th>
                <th className="px-5 py-3">Streak</th>
                <th className="px-5 py-3 text-right">Avg Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {entries.map((entry, idx) => (
                <tr key={idx}>
                  <td className="px-5 py-3.5 font-mono font-bold">
                    {idx === 0 ? (
                      <Award className="h-4 w-4 text-amber-500 inline" />
                    ) : (
                      `#${idx + 1}`
                    )}
                  </td>
                  <td className="px-5 py-3.5 font-semibold">{entry.alias}</td>
                  <td className="px-5 py-3.5">{entry.sessionsCount}</td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Flame className="h-3.5 w-3.5" /> {entry.streakCount}d
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {entry.avgScore.toFixed(1)}/10
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
