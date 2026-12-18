import { useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { dismissTour } from '../store/uiSlice.js';

const STEPS = [
  {
    title: '1. Upload & Score Your Resume',
    body: 'Visit Resume & JD Studio to parse PDF/DOCX resumes (including scanned OCR), check your 0–100 ATS score, and match against any Job Description.',
  },
  {
    title: '2. Configure Your Mock Interview',
    body: 'Pick Technical, HR, Behavioral (STAR), System Design, Coding, or Mixed full-loop. Preview credit cost and test your mic/speakers in pre-flight.',
  },
  {
    title: '3. Answer with Live Voice & Speech Metrics',
    body: 'Dictate via speech-to-text or type directly while tracking WPM and filler words. Coding rounds run real tests inside Monaco + sandbox.',
  },
  {
    title: '4. Review Scorecards, PDF & AI Coach',
    body: 'Inspect RAG-grounded feedback, download polished PDF reports, chat with the streaming AI Coach, and share public read-only scorecards.',
  },
];

export function OnboardingTour() {
  const dispatch = useAppDispatch();
  const tourDismissed = useAppSelector((s) => s.ui.tourDismissed);
  const [step, setStep] = useState(0);

  if (tourDismissed) return null;

  const current = STEPS[step]!;

  return (
    <div
      role="dialog"
      aria-label="Welcome onboarding tour"
      className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-gradient-to-r from-indigo-50 via-white to-cyan-50 dark:from-indigo-950/60 dark:via-slate-900 dark:to-cyan-950/40 p-5 shadow-sm mb-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Quick Tour ({step + 1} / {STEPS.length})
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {current.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              {current.body}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dispatch(dismissTour())}
          aria-label="Skip tour"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-1.5">
          {STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Go to tour step ${idx + 1}`}
              className={`h-2 rounded-full transition-all ${
                idx === step ? 'w-6 bg-indigo-600' : 'w-2 bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch(dismissTour())}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1"
          >
            Dismiss
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Next <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => dispatch(dismissTour())}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Got it <CheckCircle2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
