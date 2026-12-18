import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Code2,
  FileSearch,
  Mic,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  computeCostPerCredit,
  computeCostPerSession,
  DEFAULT_PRICING_PLANS,
} from '@interviewiq/shared';
import { useAppSelector } from '../store/store.js';

export function HomePage() {
  const user = useAppSelector((s) => s.auth.user);

  const features = [
    {
      icon: BrainCircuit,
      title: 'RAG-Grounded Technical Evaluation',
      desc: 'Answers are evaluated against a curated DSA, DBMS, OS, System Design & Behavioral corpus — citing missed key points and ideal outlines.',
    },
    {
      icon: Mic,
      title: 'Voice Narration + Live Speech Analytics',
      desc: 'Synchronized AI interviewer with Web Speech dictation, Whisper fallback, real-time WPM pacing, filler-word tracking, and optional private camera check.',
    },
    {
      icon: Code2,
      title: 'Interactive Monaco Coding Round',
      desc: 'Solve DSA challenges in JavaScript, Python, Java, or C++ with sample and hidden test execution and complexity coaching.',
    },
    {
      icon: FileSearch,
      title: 'Resume ATS Score & JD Matcher',
      desc: 'Extract text from PDFs (with OCR fallback) and DOCX, score ATS readiness 0–100, and map skill gaps directly to any Job Description.',
    },
    {
      icon: TrendingUp,
      title: 'Adaptive Follow-Ups & Dialogic Coach',
      desc: 'Dynamic follow-up probes during sessions plus an SSE-streaming AI career coach and one-click STAR answer rewrites on your report.',
    },
    {
      icon: ShieldCheck,
      title: 'Privacy-First & Bias-Guarded',
      desc: 'Camera previews stay strictly local, prompt-injection attacks are neutralized, and AI scores carry explicit advisory transparency.',
    },
  ];

  const faqs = [
    {
      q: 'How do credits work?',
      a: 'Every new account receives 100 free credits (enough for 2 full Technical or HR interviews at 50 credits each). Follow-up probes inside a session are free, and failed generations auto-refund.',
    },
    {
      q: 'Is my camera video uploaded or stored?',
      a: 'No. The optional posture/lighting camera preview runs strictly inside your browser via WebRTC getUserMedia and never leaves your device.',
    },
    {
      q: 'Can I use non-Chromium browsers?',
      a: 'Yes! Speech dictation works natively in Chromium browsers and gracefully falls back to server Whisper transcription or the editable answer pad in Firefox/Safari.',
    },
  ];

  return (
    <div className="bg-slate-50 dark:bg-slate-950">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(79,70,229,0.14),_transparent_50%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI Interview Training & Career Acceleration
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]">
              Practice Realistic Interviews.{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-cyan-500 bg-clip-text text-transparent">
                Get Grounded Feedback.
              </span>
            </h1>
            <p className="mt-5 text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Upload your resume, match any job description, run timed voice or coding interviews
              with adaptive follow-ups, and export recruiter-grade PDF scorecards.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={user ? '/interview' : '/auth'}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-500 transition-colors"
              >
                {user ? 'Start Mock Interview' : 'Start Free with 100 Credits'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/resume-studio"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Check ATS Resume Score
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> 100 free signup credits
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> 6 interview modes + Coding
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Instant PDF scorecard
              </span>
            </div>
          </div>

          {/* Interactive Scorecard Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-indigo-400 font-semibold">
                    Sample Session Scorecard
                  </span>
                  <h2 className="font-bold text-lg mt-0.5">Full-Stack Engineer • Technical</h2>
                </div>
                <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-1.5 text-center">
                  <div className="text-xl font-extrabold text-emerald-400">8.4</div>
                  <div className="text-[10px] text-emerald-300 uppercase">Ready</div>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  { label: 'Technical Correctness (RAG Grounded)', val: 88 },
                  { label: 'Communication & Clarity', val: 84 },
                  { label: 'Confidence & Delivery (132 WPM)', val: 82 },
                  { label: 'Structure & Trade-Off Depth', val: 80 },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">{bar.label}</span>
                      <span className="font-mono text-indigo-300">
                        {(bar.val / 10).toFixed(1)}/10
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${bar.val}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 rounded-xl bg-slate-800/70 p-3.5 text-xs text-slate-300">
                <strong className="text-white block mb-1">Coach Action Tip:</strong>
                Strong MVCC explanation — tighten your opening sentence and mention phantom-read
                mitigation under Serializable isolation.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
            How InterviewIQ Pro Works
          </h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Three structured steps from resume diagnostics to measurable interview readiness.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Configure & Analyze Resume',
              text: 'Upload your PDF/DOCX resume for ATS scoring and optional Job Description matching, then pick your target role, mode, and interviewer persona.',
            },
            {
              step: '02',
              title: 'Simulate Real Timed Pressure',
              text: 'Answer progressive questions via voice dictation, live speech telemetry, or Monaco code execution with adaptive follow-up probes.',
            },
            {
              step: '03',
              title: 'Coach, Rewrite & Track Progress',
              text: 'Inspect RAG-cited ideal answers, rewrite weak responses in STAR format, download PDF scorecards, and generate a 7-day study plan.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm"
            >
              <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                STEP {item.step}
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-2">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white text-center mb-12">
          Built Beyond Standard Mock Interviews
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 hover:border-indigo-400/60 transition-colors"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-4">
                  {f.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Transparent Pricing Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
            Fair, Volume-Discounted Credit Packs
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-2">
            Start with 100 free credits. Upgrade only when you want more practice — larger packs
            always cost less per credit.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {DEFAULT_PRICING_PLANS.map((plan) => {
            const perCredit = computeCostPerCredit(plan.amountInr, plan.credits);
            const perSession = computeCostPerSession(plan.amountInr, plan.credits, 50);
            return (
              <div
                key={plan.id}
                className={`rounded-2xl border p-6 flex flex-col ${
                  plan.popular
                    ? 'border-indigo-500 bg-white dark:bg-slate-900 ring-2 ring-indigo-500/20 shadow-lg'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                  {plan.popular && (
                    <span className="rounded-full bg-indigo-600 text-white text-[10px] font-bold px-2.5 py-0.5">
                      POPULAR
                    </span>
                  )}
                </div>
                <div className="mt-4">
                  <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                    ₹{plan.amountInr}
                  </span>
                  <span className="text-sm text-slate-500 ml-1">/ {plan.credits} credits</span>
                </div>
                <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-1">
                  {plan.amountInr === 0
                    ? 'Free on sign-up'
                    : `₹${perSession.toFixed(2)} per session • ₹${perCredit.toFixed(3)}/cr`}
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to={plan.amountInr === 0 ? '/auth' : '/pricing'}
                  className="mt-5 block text-center rounded-xl bg-slate-900 dark:bg-indigo-600 text-white py-2.5 text-xs font-semibold hover:opacity-90"
                >
                  {plan.amountInr === 0 ? 'Claim Free Credits' : 'Select Plan'}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-4">
          {faqs.map((faq) => (
            <div
              key={faq.q}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <h3 className="font-semibold text-slate-900 dark:text-white">{faq.q}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
