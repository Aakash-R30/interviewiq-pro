import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bot, CheckCircle2, Copy, Download, Share2, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient, extractApiError } from '../config/api.js';
import { CoachDrawer } from '../components/CoachDrawer.js';
import { type InterviewReportData } from '../utils/pdfReport.js';
import { useAppDispatch } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

interface ExtendedReport extends InterviewReportData {
  coachMessages?: Array<{ role: 'user' | 'assistant'; content: string }>;
  questions: Array<
    InterviewReportData['questions'][number] & {
      topic?: string;
      ragReferences?: Array<{ chunkId: string; title: string; topic: string }>;
      codeSubmission?: { language: string; passedCount?: number; totalCount?: number };
    }
  >;
}

export function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const [report, setReport] = useState<ExtendedReport | null>(null);
  const [previousAvg, setPreviousAvg] = useState<number | null>(null);
  const [advisoryNotice, setAdvisoryNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const [coachOpen, setCoachOpen] = useState(false);
  const [coachQIndex, setCoachQIndex] = useState(0);

  const [rewrites, setRewrites] = useState<
    Record<number, { rewrittenAnswer: string; keyChanges: string[] }>
  >({});
  const [rewritingIdx, setRewritingIdx] = useState<number | null>(null);

  const [shareToken, setShareToken] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<{
        interview: ExtendedReport;
        previousAverage: number | null;
        advisoryNotice: string;
      }>(`/api/interview/report/${id}`)
      .then((res) => {
        setReport(res.data.interview);
        setPreviousAvg(res.data.previousAverage);
        setAdvisoryNotice(res.data.advisoryNotice);
      })
      .catch((err) => {
        dispatch(
          addToast({
            title: 'Could not load report',
            description: extractApiError(err),
            variant: 'error',
          }),
        );
      })
      .finally(() => setLoading(false));
  }, [id, dispatch]);

  async function handleRewrite(questionIndex: number) {
    if (!report) return;
    setRewritingIdx(questionIndex);
    try {
      const res = await apiClient.post<{ rewrittenAnswer: string; keyChanges: string[] }>(
        `/api/v1/interview/${report._id}/rewrite`,
        { questionIndex, tone: 'star' },
      );
      setRewrites((prev) => ({ ...prev, [questionIndex]: res.data }));
    } catch (err) {
      dispatch(
        addToast({ title: 'Rewrite failed', description: extractApiError(err), variant: 'error' }),
      );
    } finally {
      setRewritingIdx(null);
    }
  }

  async function handleCreateShare() {
    if (!report) return;
    try {
      const res = await apiClient.post<{ shareLink: { token: string } }>(
        `/api/v1/interview/${report._id}/share`,
        { includeSpeechAnalytics: true },
      );
      setShareToken(res.data.shareLink.token);
      dispatch(addToast({ title: 'Public read-only link created', variant: 'success' }));
    } catch (err) {
      dispatch(
        addToast({ title: 'Share failed', description: extractApiError(err), variant: 'error' }),
      );
    }
  }

  async function handleRevokeShare() {
    if (!report || !shareToken) return;
    await apiClient.delete(`/api/v1/interview/${report._id}/share/${shareToken}`);
    setShareToken(null);
    dispatch(addToast({ title: 'Public link revoked', variant: 'info' }));
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="h-36 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-500">Report not found or access denied.</p>
        <Link to="/history" className="mt-4 inline-block text-indigo-600 font-semibold">
          Back to History
        </Link>
      </div>
    );
  }

  const qCount = Math.max(1, report.questions.length);
  const avg = (getter: (q: ExtendedReport['questions'][number]) => number) =>
    Math.round((report.questions.reduce((acc, q) => acc + getter(q), 0) / qCount) * 10) / 10;

  const avgConf = avg((q) => q.confidence);
  const avgComm = avg((q) => q.communication);
  const avgCorr = avg((q) => q.correctness);

  const radarData = [
    { metric: 'Confidence', score: avgConf },
    { metric: 'Communication', score: avgComm },
    { metric: 'Correctness', score: avgCorr },
    { metric: 'Relevance', score: avg((q) => q.relevance ?? q.correctness) },
    { metric: 'Structure', score: avg((q) => q.structure ?? q.communication) },
    { metric: 'Depth', score: avg((q) => q.depth ?? q.correctness) },
    { metric: 'Conciseness', score: avg((q) => q.conciseness ?? q.communication) },
  ];

  const areaData = report.questions.map((q, idx) => ({
    name: `Q${idx + 1}`,
    score: q.score,
  }));

  const speechQs = report.questions.filter((q) => q.speechMetrics && q.speechMetrics.wordCount > 0);
  const avgWpm =
    speechQs.length > 0
      ? Math.round(speechQs.reduce((a, q) => a + (q.speechMetrics?.wpm ?? 0), 0) / speechQs.length)
      : 0;
  const totalFillers = speechQs.reduce((a, q) => a + (q.speechMetrics?.fillerCount ?? 0), 0);

  const bandColor =
    report.readinessBand === 'Ready'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
      : report.readinessBand === 'Needs Minor Improvement'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';

  const shareUrl = shareToken ? `${window.location.origin}/share/${shareToken}` : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {report.role} Scorecard
            </h1>
            <span className={`rounded-full border px-3 py-0.5 text-xs font-bold ${bandColor}`}>
              {report.readinessBand}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {report.mode.replace(/_/g, ' ').toUpperCase()} • {report.experience} •{' '}
            {new Date(report.createdAt).toLocaleString()}
          </p>
          {advisoryNotice && (
            <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1">
              Advisory Notice: {advisoryNotice}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            data-testid="download-pdf-btn"
            onClick={async () => {
              const { generateInterviewPdfReport } = await import('../utils/pdfReport.js');
              generateInterviewPdfReport(report);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
          <button
            type="button"
            onClick={handleCreateShare}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-semibold"
          >
            <Share2 className="h-4 w-4" /> Share Public Link
          </button>
          <button
            type="button"
            data-testid="open-coach-btn"
            onClick={() => {
              setCoachQIndex(0);
              setCoachOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Bot className="h-4 w-4" /> Ask AI Coach
          </button>
        </div>
      </div>

      {shareToken && (
        <div className="rounded-2xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <strong className="block text-slate-900 dark:text-white">
              Public Read-Only Link (Resume text hidden for privacy)
            </strong>
            <span className="font-mono text-indigo-700 dark:text-indigo-300 break-all">
              {shareUrl}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(shareUrl);
                dispatch(addToast({ title: 'Link copied', variant: 'success' }));
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
            <button
              type="button"
              onClick={handleRevokeShare}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 text-white px-3 py-1.5 font-semibold"
            >
              <Trash2 className="h-3.5 w-3.5" /> Revoke
            </button>
          </div>
        </div>
      )}

      {/* Top Overview Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-center gap-6">
          <div className="h-28 w-28 shrink-0">
            <CircularProgressbar
              value={report.finalScore * 10}
              text={`${report.finalScore.toFixed(1)}`}
              styles={buildStyles({
                textSize: '24px',
                pathColor:
                  report.finalScore >= 8
                    ? '#10B981'
                    : report.finalScore >= 5
                      ? '#6366F1'
                      : '#EF4444',
                textColor: 'currentColor',
                trailColor: '#33415533',
              })}
            />
          </div>
          <div className="space-y-2 flex-1">
            <div className="text-xs font-semibold text-slate-500 uppercase">Overall Score / 10</div>
            {previousAvg !== null && (
              <div className="text-xs text-slate-600 dark:text-slate-300">
                vs. Prior Avg ({previousAvg.toFixed(1)}):{' '}
                <strong
                  className={
                    report.finalScore >= previousAvg ? 'text-emerald-500' : 'text-amber-500'
                  }
                >
                  {report.finalScore >= previousAvg ? '+' : ''}
                  {(report.finalScore - previousAvg).toFixed(1)}
                </strong>
              </div>
            )}
            <div className="space-y-1.5 pt-2">
              {[
                { label: 'Confidence', val: avgConf },
                { label: 'Communication', val: avgComm },
                { label: 'Correctness', val: avgCorr },
              ].map((b) => (
                <div key={b.label} className="text-xs">
                  <div className="flex justify-between">
                    <span>{b.label}</span>
                    <span className="font-mono font-bold">{b.val}/10</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-0.5">
                    <div
                      style={{ width: `${b.val * 10}%` }}
                      className="h-full rounded-full bg-indigo-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Radar Chart */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
            7-Dimension Rubric Profile
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#64748b44" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 10]} tick={false} />
                <Radar
                  dataKey="score"
                  stroke="#6366F1"
                  fill="#6366F1"
                  fillOpacity={0.35}
                  isAnimationActive={false}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Area Chart */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
            Question-by-Question Trajectory
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={areaData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748b22" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#06B6D4"
                  fill="#06B6D4"
                  fillOpacity={0.25}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Speech Analytics + Topic Heatmap */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">
            Speech Delivery Analytics
          </h2>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
              <div className="text-2xl font-extrabold font-mono">{avgWpm}</div>
              <div className="text-xs text-slate-500">Avg WPM</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
              <div className="text-2xl font-extrabold font-mono">{totalFillers}</div>
              <div className="text-xs text-slate-500">Filler Words</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
              <div className="text-2xl font-extrabold font-mono">
                {avgWpm >= 110 && avgWpm <= 160 ? 'Optimal' : avgWpm === 0 ? 'Typed' : 'Adjust'}
              </div>
              <div className="text-xs text-slate-500">Pacing</div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">
            Topic Heat Map
          </h2>
          <div className="flex flex-wrap gap-2">
            {report.questions.map((q, i) => (
              <div
                key={i}
                className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                  q.score >= 8
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : q.score >= 5
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                }`}
              >
                Q{i + 1} ({(q.topic || report.mode).toUpperCase()}): {q.score}/10
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Per-Question Breakdown Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Detailed Question Feedback
        </h2>
        {report.questions.map((q, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    Q{idx + 1}
                  </span>
                  <span className="uppercase font-semibold text-slate-500">{q.difficulty}</span>
                  <span className="text-slate-400">
                    • {q.timeTaken}s / {q.timeLimit}s
                  </span>
                  {q.isFollowUp && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300 font-semibold">
                      Follow-Up
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {q.question}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                  {q.score}/10
                </span>
                <button
                  type="button"
                  disabled={rewritingIdx === idx}
                  onClick={() => handleRewrite(idx)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Wand2 className="h-3.5 w-3.5 text-indigo-500" />
                  {rewritingIdx === idx ? 'Rewriting...' : 'Rewrite Answer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCoachQIndex(idx);
                    setCoachOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Bot className="h-3.5 w-3.5" /> Coach
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 text-xs">
              <span className="font-semibold text-slate-500 block mb-1">Your Answer:</span>
              <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {q.answer || '(No answer submitted)'}
              </p>
              {q.codeSubmission?.totalCount !== undefined && (
                <p className="mt-2 font-mono text-emerald-600 dark:text-emerald-400">
                  Code Tests ({q.codeSubmission.language}): {q.codeSubmission.passedCount}/
                  {q.codeSubmission.totalCount} passed
                </p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Evaluator Feedback
                </span>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{q.feedback}</p>
                {q.nextStepTip && (
                  <p className="mt-2 text-indigo-600 dark:text-indigo-400 font-medium">
                    Next step: {q.nextStepTip}
                  </p>
                )}
              </div>
              <div>
                <span className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Ideal Answer Outline & RAG Grounding
                </span>
                <p className="text-slate-600 dark:text-slate-300">{q.idealAnswerOutline}</p>
                {q.missedPoints && q.missedPoints.length > 0 && (
                  <p className="mt-1.5 text-rose-600 dark:text-rose-400">
                    Missed points: {q.missedPoints.join(' • ')}
                  </p>
                )}
                {q.ragReferences && q.ragReferences.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {q.ragReferences.map((ref) => (
                      <span
                        key={ref.chunkId}
                        className="rounded bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300"
                      >
                        Ref: {ref.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {rewrites[idx] && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 text-xs space-y-2">
                <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> AI-Upgraded STAR Answer
                </div>
                <p className="text-slate-800 dark:text-slate-100 leading-relaxed">
                  {rewrites[idx]!.rewrittenAnswer}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {rewrites[idx]!.keyChanges.map((kc, kIdx) => (
                    <span
                      key={kIdx}
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3 w-3" /> {kc}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <CoachDrawer
        interviewId={report._id}
        questionIndex={coachQIndex}
        questionLabel={`Q${coachQIndex + 1}: ${report.questions[coachQIndex]?.question ?? ''}`}
        initialMessages={report.coachMessages}
        open={coachOpen}
        onClose={() => setCoachOpen(false)}
      />
    </div>
  );
}
