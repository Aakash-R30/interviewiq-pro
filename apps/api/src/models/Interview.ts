import mongoose, { Schema, type Document } from 'mongoose';
import {
  CODING_LANGUAGES,
  COMPANY_STYLES,
  DIFFICULTIES,
  INTERVIEWER_PERSONAS,
  INTERVIEW_MODES,
  PROMPT_VERSION,
  QUESTION_DIFFICULTIES,
  VOICE_LANGUAGES,
  type CodingLanguage,
  type CompanyStyle,
  type DifficultyLevel,
  type InterviewMode,
  type InterviewerPersona,
  type QuestionDifficulty,
  type ReadinessBand,
  type ResumeProfile,
  type SpeechMetrics,
  type VoiceLanguage,
} from '@interviewiq/shared';

export interface IQuestionItem {
  index: number;
  question: string;
  questionHash: string;
  difficulty: QuestionDifficulty;
  timeLimit: number;
  topic?: string;
  isFollowUp: boolean;
  parentQuestionIndex?: number;
  starterCode?: Partial<Record<CodingLanguage, string>>;
  testCases?: Array<{ input: string; expectedOutput: string; isHidden: boolean }>;
  servedAt?: Date;
  submittedAt?: Date;
  timeTaken: number;
  answer: string;
  codeSubmission?: {
    language: CodingLanguage;
    code: string;
    passedCount?: number;
    totalCount?: number;
    executionTimeMs?: number;
  };
  speechMetrics?: SpeechMetrics;
  score: number;
  weightedScore: number;
  confidence: number;
  communication: number;
  correctness: number;
  relevance: number;
  structure: number;
  depth: number;
  conciseness: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  idealAnswerOutline: string;
  missedPoints: string[];
  nextStepTip: string;
  ragReferences: Array<{ chunkId: string; title: string; topic: string }>;
}

export interface IInterview extends Document {
  userId: mongoose.Types.ObjectId;
  role: string;
  experience: string;
  mode: InterviewMode;
  companyStyle: CompanyStyle;
  difficulty: DifficultyLevel;
  questionCount: number;
  persona: InterviewerPersona;
  voiceLang: VoiceLanguage;
  speakingRate: number;
  resumeText?: string;
  resumeProfile?: ResumeProfile;
  jobDescription?: string;
  promptVersion: string;
  status: 'in_progress' | 'paused' | 'completed' | 'abandoned';
  currentQuestionIndex: number;
  enableFollowUps: boolean;
  followUpsAsked: number;
  questions: IQuestionItem[];
  finalScore: number;
  weightedFinalScore: number;
  readinessBand: ReadinessBand;
  creditCost: number;
  coachMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    questionIndex?: number;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestionItem>(
  {
    index: { type: Number, required: true },
    question: { type: String, required: true },
    questionHash: { type: String, required: true },
    difficulty: { type: String, enum: QUESTION_DIFFICULTIES, required: true },
    timeLimit: { type: Number, required: true, min: 15, max: 900 },
    topic: { type: String, default: 'general' },
    isFollowUp: { type: Boolean, default: false },
    parentQuestionIndex: { type: Number },
    starterCode: { type: Schema.Types.Mixed },
    testCases: [
      {
        input: { type: String, required: true },
        expectedOutput: { type: String, required: true },
        isHidden: { type: Boolean, default: false },
      },
    ],
    servedAt: { type: Date },
    submittedAt: { type: Date },
    timeTaken: { type: Number, default: 0 },
    answer: { type: String, default: '' },
    codeSubmission: {
      language: { type: String, enum: CODING_LANGUAGES },
      code: { type: String },
      passedCount: { type: Number },
      totalCount: { type: Number },
      executionTimeMs: { type: Number },
    },
    speechMetrics: {
      wordCount: { type: Number, default: 0 },
      wpm: { type: Number, default: 0 },
      fillerCount: { type: Number, default: 0 },
      fillerWords: { type: [String], default: [] },
      pauseCount: { type: Number, default: 0 },
      durationSec: { type: Number, default: 0 },
    },
    score: { type: Number, default: 0 },
    weightedScore: { type: Number, default: 0 },
    confidence: { type: Number, default: 0 },
    communication: { type: Number, default: 0 },
    correctness: { type: Number, default: 0 },
    relevance: { type: Number, default: 0 },
    structure: { type: Number, default: 0 },
    depth: { type: Number, default: 0 },
    conciseness: { type: Number, default: 0 },
    feedback: { type: String, default: '' },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    idealAnswerOutline: { type: String, default: '' },
    missedPoints: { type: [String], default: [] },
    nextStepTip: { type: String, default: '' },
    ragReferences: [
      {
        chunkId: { type: String },
        title: { type: String },
        topic: { type: String },
      },
    ],
  },
  { _id: false },
);

const interviewSchema = new Schema<IInterview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, required: true, trim: true },
    experience: { type: String, required: true, trim: true },
    mode: { type: String, enum: INTERVIEW_MODES, default: 'technical' },
    companyStyle: { type: String, enum: COMPANY_STYLES, default: 'general' },
    difficulty: { type: String, enum: DIFFICULTIES, default: 'progressive' },
    questionCount: { type: Number, default: 5 },
    persona: { type: String, enum: INTERVIEWER_PERSONAS, default: 'female' },
    voiceLang: { type: String, enum: VOICE_LANGUAGES, default: 'en-US' },
    speakingRate: { type: Number, default: 1.0 },
    resumeText: { type: String },
    resumeProfile: { type: Schema.Types.Mixed },
    jobDescription: { type: String },
    promptVersion: { type: String, default: PROMPT_VERSION },
    status: {
      type: String,
      enum: ['in_progress', 'paused', 'completed', 'abandoned'],
      default: 'in_progress',
      index: true,
    },
    currentQuestionIndex: { type: Number, default: 0 },
    enableFollowUps: { type: Boolean, default: true },
    followUpsAsked: { type: Number, default: 0 },
    questions: { type: [questionSchema], default: [] },
    finalScore: { type: Number, default: 0 },
    weightedFinalScore: { type: Number, default: 0 },
    readinessBand: {
      type: String,
      enum: ['Ready', 'Needs Minor Improvement', 'Significant Improvement Required'],
      default: 'Significant Improvement Required',
    },
    creditCost: { type: Number, required: true, default: 50 },
    coachMessages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        questionIndex: { type: Number },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

interviewSchema.index({ userId: 1, createdAt: -1 });
interviewSchema.index({ userId: 1, 'questions.questionHash': 1 });

export const Interview = mongoose.model<IInterview>('Interview', interviewSchema);
