import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, XCircle } from 'lucide-react';
import { apiClient } from '../config/api.js';

interface HealthResp {
  status: string;
  uptimeSec: number;
  timestamp: string;
  mockModes: { ai: boolean; payments: boolean; codeRunner: boolean; auth: boolean };
}

export function StatusPage() {
  const [health, setHealth] = useState<HealthResp | null>(null);
  const [dbReady, setDbReady] = useState<boolean | null>(null);

  useEffect(() => {
    apiClient
      .get<HealthResp>('/health')
      .then((res) => setHealth(res.data))
      .catch(() => setHealth(null));
    apiClient
      .get<{ status: string; database: string }>('/ready')
      .then((res) => setDbReady(res.data.database === 'connected'))
      .catch(() => setDbReady(false));
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <div className="flex items-center gap-2.5">
        <Activity className="h-6 w-6 text-indigo-500" />
        <h1 className="text-2xl font-bold">System Status & Service Health</h1>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-semibold">API Server (/health)</span>
          {health ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> Operational (uptime {health.uptimeSec}s)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600">
              <XCircle className="h-4 w-4" /> Unreachable
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="font-semibold">MongoDB Database (/ready)</span>
          {dbReady ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600">
              <XCircle className="h-4 w-4" /> Checking / Unavailable
            </span>
          )}
        </div>

        {health?.mockModes && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h2 className="text-xs font-bold uppercase text-slate-500 mb-2">Provider Modes</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {Object.entries(health.mockModes).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5 text-center">
                  <div className="uppercase font-semibold">{k}</div>
                  <div className={v ? 'text-amber-600 font-bold' : 'text-emerald-600 font-bold'}>
                    {v ? 'Demo / Mock' : 'Live'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
