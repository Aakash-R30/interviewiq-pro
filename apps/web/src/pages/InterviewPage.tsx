import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  analyzeSpeechText,
  CODING_LANGUAGES,
  COMPANY_STYLES,
  DEFAULT_CREDIT_COSTS,
  DIFFICULTIES,
  INTERVIEWER_PERSONAS,
  INTERVIEW_MODES,
  VOICE_LANGUAGES,
  type CodingLanguage,
  type CompanyStyle,
  type DifficultyLevel,
  type InterviewMode,
  type InterviewerPersona,
  type ResumeProfile,
  type VoiceLanguage,
} from '@interviewiq/shared';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Code2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiClient, extractApiError } from '../config/api.js';
import { CircularTimer } from '../components/CircularTimer.js';
import { InterviewerAvatar } from '../components/InterviewerAvatar.js';
import { updateCredits } from '../store/authSlice.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

const MonacoEditor = lazy(() => import('../components/CodeEditor.js'));

interface RoomQuestion {
  index: number;
  question: string;
  difficulty: string;
  timeLimit: number;
  topic?: string;
  isFollowUp?: boolean;
  starterCode?: Partial<Record<CodingLanguage, string>>;
  testCases?: Array<{ input: string; expectedOutput: string; isHidden: boolean }>;
}

interface ActiveInterview {
  _id: string;
  role: string;
  experience: string;
  mode: InterviewMode;
  persona: InterviewerPersona;
  voiceLang: VoiceLanguage;
  speakingRate: number;
  currentQuestionIndex: number;
  questions: RoomQuestion[];
}

interface CodeResult {
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  complexityHint: string;
  results: Array<{
    index: number;
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
    isHidden: boolean;
    stderr?: string;
  }>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function InterviewPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const user = useAppSelector((s) => s.auth.user);

  const prefill =
    (location.state as {
      resumeText?: string;
      resumeProfile?: ResumeProfile;
      jobDescription?: string;
      role?: string;
      experience?: string;
    } | null) ?? {};

  // Step 1 config state
  const [step, setStep] = useState<'setup' | 'room'>('setup');
  const [mode, setMode] = useState<InterviewMode>('technical');
  const [role, setRole] = useState(prefill.role || 'Full-Stack Software Engineer');
  const [experience, setExperience] = useState(prefill.experience || '2 years');
  const [companyStyle, setCompanyStyle] = useState<CompanyStyle>('product');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('progressive');
  const [questionCount, setQuestionCount] = useState(5);
  const [persona, setPersona] = useState<InterviewerPersona>(user?.preferredPersona ?? 'female');
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>(user?.preferredVoice ?? 'en-US');
  const [speakingRate, setSpeakingRate] = useState(1.0);
  const [enableFollowUps, setEnableFollowUps] = useState(true);
  const [resumeText, setResumeText] = useState(prefill.resumeText ?? '');
  const [resumeProfile, setResumeProfile] = useState<ResumeProfile | undefined>(
    prefill.resumeProfile,
  );
  const [jobDescription, setJobDescription] = useState(prefill.jobDescription ?? '');
  const [creditCosts, setCreditCosts] =
    useState<Record<InterviewMode, number>>(DEFAULT_CREDIT_COSTS);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [starting, setStarting] = useState(false);

  // Pre-flight device check
  const [micCheck, setMicCheck] = useState<'idle' | 'ok' | 'blocked'>('idle');
  const [ttsCheck, setTtsCheck] = useState(false);

  // Step 2 active room state
  const [interview, setInterview] = useState<ActiveInterview | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pauseCount, setPauseCount] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsMuted, setTtsMuted] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // Coding state
  const [codeLang, setCodeLang] = useState<CodingLanguage>('javascript');
  const [codeValue, setCodeValue] = useState('');
  const [runningCode, setRunningCode] = useState(false);
  const [codeResult, setCodeResult] = useState<CodeResult | null>(null);

  // Local privacy-safe camera preview
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const lastTranscriptTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    apiClient
      .get<{ creditCosts: Record<InterviewMode, number> }>('/api/v1/plans')
      .then((res) => setCreditCosts(res.data.creditCosts))
      .catch(() => {});
  }, []);

  // Resume active/paused interview from query param or sessionStorage
  useEffect(() => {
    const resumeId =
      searchParams.get('resumeId') || window.sessionStorage.getItem('iq_active_interview');
    if (!resumeId) return;

    apiClient
      .get<{ interview: ActiveInterview & { status: string } }>(`/api/v1/interview/${resumeId}`)
      .then(async (res) => {
        if (res.data.interview.status === 'completed') {
          window.sessionStorage.removeItem('iq_active_interview');
          return;
        }
        if (res.data.interview.status === 'paused') {
          await apiClient.post(`/api/v1/interview/${resumeId}/resume`);
        }
        const iv = res.data.interview;
        setInterview(iv);
        setQIdx(Math.min(iv.currentQuestionIndex, iv.questions.length - 1));
        setStep('room');
      })
      .catch(() => {
        window.sessionStorage.removeItem('iq_active_interview');
      });
  }, [searchParams]);

  const currentQuestion = interview?.questions[qIdx];

  // Initialize starter code when entering a coding question
  useEffect(() => {
    if (interview?.mode === 'coding' && currentQuestion?.starterCode) {
      setCodeValue(currentQuestion.starterCode[codeLang] || '');
      setCodeResult(null);
    }
  }, [interview?.mode, qIdx, codeLang, currentQuestion]);

  // TTS narration per question (pauses mic while speaking!)
  useEffect(() => {
    if (
      step !== 'room' ||
      !currentQuestion ||
      ttsMuted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentQuestion.question);
    utterance.lang = interview?.voiceLang ?? voiceLang;
    utterance.rate = interview?.speakingRate ?? speakingRate;

    utterance.onstart = () => {
      setIsSpeaking(true);
      if (recognitionRef.current && micActive) {
        recognitionRef.current.stop();
        setMicActive(false);
      }
    };
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
    return () => {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, qIdx, currentQuestion?.question, ttsMuted]);

  // Clean up camera and mic on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  async function toggleCamera() {
    if (cameraOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      dispatch(
        addToast({
          title: 'Camera unavailable',
          description: 'Grant camera permission in your browser to use the local posture preview.',
          variant: 'warning',
        }),
      );
    }
  }

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOn]);

  function toggleMicrophone() {
    if (isSpeaking) return;
    if (micActive) {
      recognitionRef.current?.stop();
      setMicActive(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      dispatch(
        addToast({
          title: 'Browser dictation unavailable',
          description:
            'Your browser does not support Web Speech STT; please type your answer directly.',
          variant: 'info',
        }),
      );
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = interview?.voiceLang ?? voiceLang;

    rec.onresult = (event) => {
      const now = Date.now();
      if (now - lastTranscriptTimeRef.current > 3500) {
        setPauseCount((p) => p + 1);
      }
      lastTranscriptTimeRef.current = now;

      const latest = event.results[event.results.length - 1]?.[0]?.transcript ?? '';
      if (latest.trim()) {
        setAnswer((prev) => (prev ? `${prev.trim()} ${latest.trim()}` : latest.trim()));
      }
    };
    rec.onerror = () => setMicActive(false);
    rec.onend = () => setMicActive(false);

    recognitionRef.current = rec;
    rec.start();
    setMicActive(true);
  }

  async function handleQuickResumeUpload(file: File) {
    setUploadingResume(true);
    try {
      const form = new FormData();
      form.append('resume', file);
      const res = await apiClient.post<{
        resumeText: string;
        profile: ResumeProfile;
      }>('/api/interview/resume', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResumeText(res.data.resumeText);
      setResumeProfile(res.data.profile);
      if (res.data.profile.role) setRole(res.data.profile.role);
      if (res.data.profile.experience) setExperience(res.data.profile.experience);
      dispatch(addToast({ title: 'Resume attached', variant: 'success' }));
    } catch (err) {
      dispatch(
        addToast({ title: 'Upload failed', description: extractApiError(err), variant: 'error' }),
      );
    } finally {
      setUploadingResume(false);
    }
  }

  async function runPreflightChecks() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicCheck('ok');
    } catch {
      setMicCheck('blocked');
    }
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('Audio check complete.');
      u.rate = speakingRate;
      window.speechSynthesis.speak(u);
      setTtsCheck(true);
    }
  }

  async function handleStartInterview(e: React.FormEvent) {
    e.preventDefault();
    setStarting(true);
    try {
      const res = await apiClient.post<{
        interviewId: string;
        interview: ActiveInterview;
        creditsRemaining: number;
      }>('/api/interview/generate-questions', {
        role,
        experience,
        mode,
        companyStyle,
        difficulty,
        questionCount,
        persona,
        voiceLang,
        speakingRate,
        enableFollowUps,
        ...(resumeText ? { resumeText } : {}),
        ...(resumeProfile ? { resumeProfile } : {}),
        ...(jobDescription ? { jobDescription } : {}),
      });

      dispatch(updateCredits(res.data.creditsRemaining));
      window.sessionStorage.setItem('iq_active_interview', res.data.interviewId);
      setInterview(res.data.interview);
      setQIdx(0);
      setAnswer('');
      setElapsedSec(0);
      setPauseCount(0);
      setStep('room');
    } catch (err) {
      dispatch(
        addToast({
          title: 'Could not start interview',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    } finally {
      setStarting(false);
    }
  }

  const handleSubmitCurrentAnswer = useCallback(
    async (timedOut = false) => {
      if (!interview || !currentQuestion || submitting) return;
      setSubmitting(true);
      recognitionRef.current?.stop();
      setMicActive(false);

      const finalTime = timedOut ? currentQuestion.timeLimit + 1 : elapsedSec;
      const speechStats = analyzeSpeechText(answer, finalTime, pauseCount);

      try {
        const res = await apiClient.post<{
          followUpAdded: boolean;
          nextQuestionIndex: number | null;
          nextQuestion: RoomQuestion | null;
          isFinished: boolean;
          totalQuestions: number;
        }>('/api/interview/submit-answer', {
          interviewId: interview._id,
          questionIndex: qIdx,
          answer,
          timeTaken: finalTime,
          speechMetrics: speechStats,
          ...(interview.mode === 'coding'
            ? { codeSubmission: { language: codeLang, code: codeValue } }
            : {}),
        });

        if (res.data.followUpAdded && res.data.nextQuestion) {
          dispatch(
            addToast({
              title: 'Adaptive Follow-Up Added',
              description: 'The interviewer wants to probe deeper (free bonus question).',
              variant: 'info',
            }),
          );
          const refreshed = await apiClient.get<{ interview: ActiveInterview }>(
            `/api/v1/interview/${interview._id}`,
          );
          setInterview(refreshed.data.interview);
        }

        if (res.data.isFinished || res.data.nextQuestionIndex === null) {
          await apiClient.post('/api/interview/finish', { interviewId: interview._id });
          window.sessionStorage.removeItem('iq_active_interview');
          navigate(`/report/${interview._id}`);
          return;
        }

        setQIdx(res.data.nextQuestionIndex);
        setAnswer('');
        setElapsedSec(0);
        setPauseCount(0);
      } catch (err) {
        dispatch(
          addToast({
            title: 'Submission failed',
            description: extractApiError(err),
            variant: 'error',
          }),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      interview,
      currentQuestion,
      submitting,
      elapsedSec,
      answer,
      pauseCount,
      qIdx,
      codeLang,
      codeValue,
      dispatch,
      navigate,
    ],
  );

  // Keyboard shortcut Ctrl+Enter to submit answer
  useEffect(() => {
    if (step !== 'room') return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSubmitCurrentAnswer(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, handleSubmitCurrentAnswer]);

  async function handleRunCode(submitAll: boolean) {
    if (!interview || !currentQuestion) return;
    setRunningCode(true);
    try {
      const endpoint = submitAll ? '/api/v1/code/submit' : '/api/v1/code/run';
      const res = await apiClient.post<CodeResult>(endpoint, {
        interviewId: interview._id,
        questionIndex: qIdx,
        language: codeLang,
        code: codeValue,
      });
      setCodeResult(res.data);
    } catch (err) {
      dispatch(
        addToast({
          title: 'Code runner failed',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    } finally {
      setRunningCode(false);
    }
  }

  async function handlePauseAndExit() {
    if (!interview) return;
    await apiClient.post(`/api/v1/interview/${interview._id}/pause`).catch(() => {});
    window.sessionStorage.removeItem('iq_active_interview');
    navigate('/history');
  }

  const liveSpeech = analyzeSpeechText(answer, Math.max(1, elapsedSec), pauseCount);
  const selectedCost = creditCosts[mode] ?? 50;

  if (step === 'setup') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Configure Mock Interview (Step 1)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Personalize your loop, inspect credit cost, and run a quick pre-flight audio check.
          </p>
        </div>

        <form onSubmit={handleStartInterview} className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Interview Mode
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {INTERVIEW_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid={`mode-${m}`}
                    onClick={() => setMode(m)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      mode === m
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold uppercase">{m.replace(/_/g, ' ')}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {creditCosts[m] ?? 50} credits
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Target Role
                </label>
                <input
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Experience Level
                </label>
                <input
                  type="text"
                  required
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Company Style
                </label>
                <select
                  value={companyStyle}
                  onChange={(e) => setCompanyStyle(e.target.value as CompanyStyle)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {COMPANY_STYLES.map((c) => (
                    <option key={c} value={c}>
                      {c.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Difficulty Curve
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Questions ({questionCount})
                </label>
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full mt-2 accent-indigo-600"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Interviewer Persona
                </label>
                <select
                  value={persona}
                  onChange={(e) => setPersona(e.target.value as InterviewerPersona)}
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
                  Voice Accent
                </label>
                <select
                  value={voiceLang}
                  onChange={(e) => setVoiceLang(e.target.value as VoiceLanguage)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {VOICE_LANGUAGES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Speech Speed ({speakingRate.toFixed(2)}x)
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={1.25}
                  step={0.05}
                  value={speakingRate}
                  onChange={(e) => setSpeakingRate(Number(e.target.value))}
                  className="w-full mt-2 accent-indigo-600"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Upload className="h-4 w-4 text-indigo-500" />
                  Optional Resume Personalization{' '}
                  {resumeProfile ? `(${resumeProfile.skills.length} skills loaded)` : ''}
                </span>
                <label className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline">
                  {uploadingResume ? 'Parsing...' : 'Upload PDF/DOCX'}
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleQuickResumeUpload(f);
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={2}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Optional: Paste target Job Description snippet..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={enableFollowUps}
                  onChange={(e) => setEnableFollowUps(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                Enable adaptive follow-up questions (free bonus probes)
              </label>
            </div>
          </div>

          {/* Right Summary & Pre-Flight */}
          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pre-Flight Check
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Verify microphone & speaker output before the timer starts.
              </p>
              <button
                type="button"
                onClick={runPreflightChecks}
                className="mt-4 w-full rounded-xl border border-slate-300 dark:border-slate-700 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Test Mic & Speaker
              </button>
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Microphone</span>
                  <span className="font-semibold">
                    {micCheck === 'ok'
                      ? 'Ready'
                      : micCheck === 'blocked'
                        ? 'Blocked (Typing OK)'
                        : 'Not tested'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Speaker TTS</span>
                  <span className="font-semibold">{ttsCheck ? 'Played' : 'Ready'}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-6">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-slate-600 dark:text-slate-300">Session Cost</span>
                <strong className="text-indigo-700 dark:text-indigo-300">
                  {selectedCost} credits
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mb-5">
                <span>Your Balance</span>
                <span>{user?.credits ?? 0} credits</span>
              </div>
              <button
                type="submit"
                disabled={starting}
                data-testid="start-interview-btn"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-md hover:bg-indigo-500 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {starting ? 'Generating Questions...' : 'Launch Interview Room'}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // STEP 2: INTERVIEW ROOM
  if (!interview || !currentQuestion) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-indigo-600 text-white text-xs font-bold px-3 py-1">
              Question {qIdx + 1} of {interview.questions.length}
            </span>
            <span className="rounded-full border border-slate-300 dark:border-slate-700 px-2.5 py-0.5 text-xs font-semibold uppercase">
              {currentQuestion.difficulty}
            </span>
            {currentQuestion.isFollowUp && (
              <span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 text-xs font-semibold">
                Adaptive Follow-Up
              </span>
            )}
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
            {interview.role} • {interview.mode.replace(/_/g, ' ').toUpperCase()}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <CircularTimer
            totalSeconds={currentQuestion.timeLimit}
            isPaused={isPaused || submitting}
            resetKey={`${interview._id}-${qIdx}`}
            onTick={setElapsedSec}
            onTimeout={() => {
              void handleSubmitCurrentAnswer(true);
            }}
          />
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume timer' : 'Pause timer'}
            className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1"
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {isPaused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={handlePauseAndExit}
            className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Save & Exit
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Avatar + Camera + Live Speech Analytics */}
        <div className="lg:col-span-4 space-y-4">
          <InterviewerAvatar
            persona={interview.persona}
            isSpeaking={isSpeaking}
            subtitle={currentQuestion.question}
          />

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Speech Telemetry
              </span>
              <button
                type="button"
                onClick={() => setTtsMuted((m) => !m)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400"
              >
                {ttsMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                {ttsMuted ? 'Unmute Voice' : 'Mute Voice'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5">
                <div className="font-mono text-lg font-bold">{liveSpeech.wpm}</div>
                <div className="text-[10px] text-slate-500 uppercase">WPM</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5">
                <div className="font-mono text-lg font-bold">{liveSpeech.fillerCount}</div>
                <div className="text-[10px] text-slate-500 uppercase">Fillers</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5">
                <div className="font-mono text-lg font-bold">{liveSpeech.wordCount}</div>
                <div className="text-[10px] text-slate-500 uppercase">Words</div>
              </div>
            </div>
          </div>

          {/* Optional Local Camera Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Private Camera Check
              </span>
              <button
                type="button"
                onClick={toggleCamera}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold"
              >
                {cameraOn ? (
                  <CameraOff className="h-3.5 w-3.5" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                {cameraOn ? 'Turn Off' : 'Enable'}
              </button>
            </div>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mb-2">
              Strictly client-side — video never leaves your browser.
            </p>
            {cameraOn && (
              <div className="space-y-2">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full rounded-xl bg-black aspect-video object-cover"
                />
                <ul className="text-[11px] text-slate-500 space-y-0.5">
                  <li className="flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Eye-level camera & clear
                    lighting
                  </li>
                  <li className="flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Upright posture, minimal
                    background clutter
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Right: Question, Coding Sandbox (if coding), and Answer Composer */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2
              data-testid="current-question-text"
              className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug"
            >
              {currentQuestion.question}
            </h2>

            {interview.mode === 'coding' && (
              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-indigo-500" />
                    <select
                      value={codeLang}
                      onChange={(e) => setCodeLang(e.target.value as CodingLanguage)}
                      aria-label="Programming language"
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-semibold"
                    >
                      {CODING_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={runningCode}
                      data-testid="run-code-btn"
                      onClick={() => handleRunCode(false)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {runningCode ? 'Running...' : 'Run Samples'}
                    </button>
                    <button
                      type="button"
                      disabled={runningCode}
                      onClick={() => handleRunCode(true)}
                      className="rounded-lg bg-slate-900 dark:bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Run All Tests
                    </button>
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 h-72">
                  <Suspense
                    fallback={
                      <textarea
                        value={codeValue}
                        onChange={(e) => setCodeValue(e.target.value)}
                        className="w-full h-full p-3 font-mono text-xs bg-slate-950 text-white"
                      />
                    }
                  >
                    <MonacoEditor
                      language={codeLang === 'cpp' ? 'cpp' : codeLang}
                      value={codeValue}
                      onChange={setCodeValue}
                    />
                  </Suspense>
                </div>

                {codeResult && (
                  <div
                    data-testid="code-results"
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        Passed {codeResult.passedCount} / {codeResult.totalCount} test cases
                      </span>
                      <span className="text-indigo-500">{codeResult.complexityHint}</span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {codeResult.results.map((r) => (
                        <div
                          key={r.index}
                          className={`rounded-lg p-2 border ${
                            r.passed
                              ? 'border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/30'
                              : 'border-rose-500/40 bg-rose-50/50 dark:bg-rose-950/30'
                          }`}
                        >
                          <div className="font-semibold">
                            Case #{r.index + 1}: {r.passed ? 'PASS' : 'FAIL'}
                          </div>
                          {!r.isHidden && (
                            <div className="font-mono text-[11px] mt-1 opacity-80">
                              Expected: {r.expectedOutput} | Got:{' '}
                              {r.actualOutput || r.stderr || '(empty)'}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {interview.mode === 'coding'
                    ? 'Explain Your Approach & Time/Space Complexity'
                    : 'Your Answer (Dictate via Mic or Edit Directly)'}
                </label>
                <button
                  type="button"
                  disabled={isSpeaking}
                  onClick={toggleMicrophone}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    micActive
                      ? 'bg-rose-600 text-white'
                      : 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                  } disabled:opacity-50`}
                >
                  {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {isSpeaking ? 'Paused (AI Speaking)' : micActive ? 'Stop Mic' : 'Start Dictation'}
                </button>
              </div>

              <textarea
                rows={7}
                data-testid="answer-textarea"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Structure your answer clearly: core concept, concrete example, and measurable trade-offs..."
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  Tip: Press Ctrl + Enter to submit quickly
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  data-testid="submit-answer-btn"
                  onClick={() => void handleSubmitCurrentAnswer(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting
                    ? 'Evaluating...'
                    : qIdx + 1 >= interview.questions.length
                      ? 'Submit & Finish Interview'
                      : 'Submit & Next Question'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
