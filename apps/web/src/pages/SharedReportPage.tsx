import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiClient, extractApiError } from '../config/api.js';
import type { InterviewReportData } from '../utils/pdfReport.js';

export function SharedReportPage() {
  const { token } = useParams<{ token: string }>();
  const [report, setReport] = useState<InterviewReportData | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    apiClient
      .get<{ interview: InterviewReportData; advisoryNotice: string }>(
        `/api/v1/public/report/${token}`,
      )
      .then((res) => {
        setReport(res.data.interview);
        setNotice(res.data.advisoryNotice);
      })
      .catch((err) => setError(extractApiError(err, 'Shared report unavailable')));
  }, [token]);

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Link Unavailable</h1>
        <p className="text-sm text-slate-500 mt-2">{error}</p>
        <Link to="/" className="mt-4 inline-block text-indigo-600 font-semibold text-sm">
          Go to InterviewIQ Pro
        </Link>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        Loading shared scorecard...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase text-indigo-600">Shared Scorecard</span>
          <h1 className="text-2xl font-bold mt-0.5">{report.role}</h1>
          <p className="text-xs text-slate-500 mt-1">
            {report.mode.toUpperCase()} • {report.readinessBand}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">{notice}</p>
        </div>
        <div className="text-3xl font-extrabold font-mono text-indigo-600">
          {report.finalScore.toFixed(1)}/10
        </div>
      </div>

      <div className="space-y-3">
        {report.questions.map((q, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div className="flex justify-between font-semibold text-sm mb-2">
              <span>
                Q{i + 1}: {q.question}
              </span>
              <span className="font-mono text-indigo-600">{q.score}/10</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{q.feedback}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
