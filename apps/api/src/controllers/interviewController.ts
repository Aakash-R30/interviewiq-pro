import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  analyzeSpeechText,
  atsRequestSchema,
  coachChatRequestSchema,
  computeBaselineQuestionScore,
  computeFinalScore,
  computeWeightedQuestionScore,
  DEFAULT_QUESTION_DIFFICULTIES,
  DEFAULT_QUESTION_TIMINGS_SEC,
  finishInterviewRequestSchema,
  followUpLlmOutputSchema,
  generatedQuestionsLlmOutputSchema,
  generateQuestionsRequestSchema,
  getReadinessBand,
  isAnswerTimedOut,
  jdMatchRequestSchema,
  KNOWLEDGE_TOPICS,
  llmEvaluationOutputSchema,
  MAX_FOLLOW_UPS_PER_SESSION,
  PROMPT_VERSION,
  rewriteAnswerRequestSchema,
  studyPlanRequestSchema,
  submitAnswerRequestSchema,
  type KnowledgeTopic,
  type QuestionDifficulty,
} from '@interviewiq/shared';
import { z } from 'zod';
import { Interview, type IQuestionItem } from '../models/Interview.js';
import { ShareLink } from '../models/ShareLink.js';
import { User } from '../models/User.js';
import { Errors } from '../utils/errors.js';
import { getPlatformSettings } from '../services/settingsService.js';
import { creditAccountIdempotent, deductCreditsAtomic } from '../services/creditService.js';
import {
  matchResumeToJd,
  processUploadedResumeFile,
  scoreResumeAts,
} from '../services/resumeService.js';
import { llmService } from '../ai/llmProvider.js';
import {
  buildCoachChatPrompt,
  buildEvaluateAnswerPrompt,
  buildFollowUpPrompt,
  buildGenerateQuestionsPrompt,
  buildRewriteAnswerPrompt,
  buildStudyPlanPrompt,
} from '../ai/prompts/v1.js';
import {
  buildMockCoachReply,
  buildMockEvaluation,
  buildMockFollowUp,
  buildMockQuestions,
  buildMockRewrite,
  buildMockStudyPlan,
} from '../ai/mockEngine.js';
import { retrieveRelevantChunks } from '../ai/ragService.js';
import { executeCode } from '../services/codeRunnerService.js';
import { updateStreakAndAwardBadges } from '../services/gamificationService.js';

function hashQuestionText(q: string): string {
  return crypto.createHash('sha256').update(q.trim().toLowerCase()).digest('hex').slice(0, 16);
}

function buildSchedule(
  count: number,
  difficulty: 'easy' | 'medium' | 'hard' | 'progressive',
  mode: string,
): { timings: number[]; difficulties: QuestionDifficulty[] } {
  const timings: number[] = [];
  const difficulties: QuestionDifficulty[] = [];

  for (let i = 0; i < count; i += 1) {
    if (mode === 'coding') {
      timings.push(i < 2 ? 180 : 240);
    } else if (i < DEFAULT_QUESTION_TIMINGS_SEC.length) {
      timings.push(DEFAULT_QUESTION_TIMINGS_SEC[i]!);
    } else {
      timings.push(i % 2 === 0 ? 90 : 120);
    }

    if (difficulty === 'progressive') {
      if (i < DEFAULT_QUESTION_DIFFICULTIES.length) {
        difficulties.push(DEFAULT_QUESTION_DIFFICULTIES[i]!);
      } else {
        difficulties.push(i >= count - 2 ? 'hard' : 'medium');
      }
    } else {
      difficulties.push(difficulty);
    }
  }
  return { timings, difficulties };
}

export async function uploadResumeController(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw Errors.badRequest('Please attach a PDF or DOCX resume file under field "resume"');
  }

  const settings = await getPlatformSettings();
  const result = await processUploadedResumeFile({
    filePath: req.file.path,
    originalName: req.file.originalname,
    enableOcrFallback: settings.featureFlags.enableOcrFallback,
    userId: req.authUser?.userId,
  });

  res.status(200).json({
    ...result.profile,
    resumeText: result.resumeText,
    extractionMethod: result.extractionMethod,
    profile: result.profile,
    ats: result.ats,
  });
}

export async function atsScoreController(req: Request, res: Response): Promise<void> {
  const input = atsRequestSchema.parse(req.body);
  const ats = await scoreResumeAts(input.resumeText, input.targetRole, req.authUser?.userId);
  res.status(200).json({ ats });
}

export async function jdMatchController(req: Request, res: Response): Promise<void> {
  const input = jdMatchRequestSchema.parse(req.body);
  const match = await matchResumeToJd(input.resumeText, input.jobDescription, req.authUser?.userId);
  res.status(200).json({ match });
}

export async function generateQuestionsController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = generateQuestionsRequestSchema.parse(req.body);
  const settings = await getPlatformSettings();

  if (input.mode === 'coding' && !settings.featureFlags.enableCodingRound) {
    throw Errors.forbidden('Coding round is currently disabled by administrator');
  }

  const creditCost = settings.creditCosts[input.mode] ?? 50;
  const interviewObjectId = new mongoose.Types.ObjectId();
  const interviewIdStr = String(interviewObjectId);

  // Atomic deduction BEFORE LLM generation
  const { balanceAfter } = await deductCreditsAtomic({
    userId: req.authUser.userId,
    amount: creditCost,
    reason: 'interview_start',
    refId: interviewIdStr,
    note: `Started ${input.mode} interview for ${input.role}`,
  });

  try {
    const recentInterviews = await Interview.find({ userId: req.authUser.userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('questions.question')
      .lean();
    const avoidQuestions = recentInterviews
      .flatMap((iv) => iv.questions.map((q) => q.question))
      .slice(0, 20);

    const { timings, difficulties } = buildSchedule(
      input.questionCount,
      input.difficulty,
      input.mode,
    );

    const resumeSummary = input.resumeProfile
      ? `Role: ${input.resumeProfile.role}, Experience: ${input.resumeProfile.experience}, Skills: ${input.resumeProfile.skills.join(', ')}`
      : input.resumeText?.slice(0, 2000);

    const prompt = buildGenerateQuestionsPrompt({
      role: input.role,
      experience: input.experience,
      mode: input.mode,
      companyStyle: input.companyStyle,
      difficulty: input.difficulty,
      questionCount: input.questionCount,
      timings,
      difficulties,
      resumeSummary,
      jobDescription: input.jobDescription,
      avoidQuestions,
    });

    const generated = await llmService.generateJson({
      task: 'generate_questions',
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      schema: generatedQuestionsLlmOutputSchema,
      userId: req.authUser.userId,
      interviewId: interviewIdStr,
      mockPayload: () =>
        buildMockQuestions({
          role: input.role,
          experience: input.experience,
          mode: input.mode,
          companyStyle: input.companyStyle,
          difficulty: input.difficulty,
          questionCount: input.questionCount,
          timings,
          difficulties,
          skills: input.resumeProfile?.skills,
          avoidQuestions,
        }),
    });

    const now = new Date();
    const questions: IQuestionItem[] = generated.questions
      .slice(0, input.questionCount)
      .map((q, idx) => ({
        index: idx,
        question: q.question,
        questionHash: hashQuestionText(q.question),
        difficulty: difficulties[idx] ?? q.difficulty,
        timeLimit: timings[idx] ?? q.timeLimit,
        topic: q.topic ?? input.mode,
        isFollowUp: false,
        starterCode: q.starterCode,
        testCases: q.testCases?.map((tc) => ({ ...tc, isHidden: Boolean(tc.isHidden) })),
        servedAt: idx === 0 ? now : undefined,
        timeTaken: 0,
        answer: '',
        score: 0,
        weightedScore: 0,
        confidence: 0,
        communication: 0,
        correctness: 0,
        relevance: 0,
        structure: 0,
        depth: 0,
        conciseness: 0,
        feedback: '',
        strengths: [],
        improvements: [],
        idealAnswerOutline: '',
        missedPoints: [],
        nextStepTip: '',
        ragReferences: [],
      }));

    const interview = await Interview.create({
      _id: interviewObjectId,
      userId: req.authUser.userId,
      role: input.role,
      experience: input.experience,
      mode: input.mode,
      companyStyle: input.companyStyle,
      difficulty: input.difficulty,
      questionCount: questions.length,
      persona: input.persona,
      voiceLang: input.voiceLang,
      speakingRate: input.speakingRate,
      resumeText: input.resumeText,
      resumeProfile: input.resumeProfile,
      jobDescription: input.jobDescription,
      promptVersion: PROMPT_VERSION,
      status: 'in_progress',
      currentQuestionIndex: 0,
      enableFollowUps: input.enableFollowUps && settings.featureFlags.enableFollowUps,
      followUpsAsked: 0,
      questions,
      creditCost,
    });

    res.status(201).json({
      interviewId: String(interview._id),
      interview,
      questions: interview.questions,
      creditCost,
      creditsRemaining: balanceAfter,
    });
  } catch (err) {
    // Auto-refund credits atomically if question generation fails
    await creditAccountIdempotent({
      userId: req.authUser.userId,
      amount: creditCost,
      reason: 'interview_refund',
      refId: interviewIdStr,
      note: 'Automatic refund due to question generation failure',
    }).catch(() => {});
    throw err;
  }
}

export async function submitAnswerController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = submitAnswerRequestSchema.parse(req.body);

  const interview = await Interview.findOne({
    _id: input.interviewId,
    userId: req.authUser.userId,
  });
  if (!interview) {
    throw Errors.notFound('Interview session not found');
  }
  if (interview.status === 'completed') {
    throw Errors.conflict('Interview has already been completed');
  }

  const question = interview.questions[input.questionIndex];
  if (!question) {
    throw Errors.badRequest(`Question index ${input.questionIndex} does not exist`);
  }
  if (question.submittedAt) {
    throw Errors.conflict('Answer for this question was already submitted');
  }

  const now = new Date();
  const serverElapsed = question.servedAt
    ? Math.max(0, Math.round((now.getTime() - question.servedAt.getTime()) / 1000))
    : (input.timeTaken ?? 0);

  const clientElapsed = input.timeTaken ?? serverElapsed;
  const effectiveTimeTaken = Math.max(clientElapsed, serverElapsed);

  // Server-authoritative timeout check (3s network grace on server wall clock, strict on explicit client time)
  const clientTimedOut =
    input.timeTaken !== undefined && isAnswerTimedOut(input.timeTaken, question.timeLimit, 0);
  const serverTimedOut =
    question.servedAt !== undefined && isAnswerTimedOut(serverElapsed, question.timeLimit, 3);
  const timedOut = clientTimedOut || serverTimedOut;

  const trimmedAnswer = input.answer.trim();
  const hasCode = Boolean(input.codeSubmission?.code.trim());
  const isEmpty = trimmedAnswer.length === 0 && !hasCode;

  question.submittedAt = now;
  question.timeTaken = effectiveTimeTaken;
  question.answer = trimmedAnswer;

  const computedSpeech = analyzeSpeechText(
    trimmedAnswer,
    effectiveTimeTaken,
    input.speechMetrics?.pauseCount ?? 0,
  );
  question.speechMetrics = {
    ...computedSpeech,
    ...(input.speechMetrics?.wordCount ? input.speechMetrics : {}),
  };

  if (timedOut || isEmpty) {
    // Baseline guardrail: zero score, no LLM call
    question.score = 0;
    question.weightedScore = 0;
    question.confidence = 0;
    question.communication = 0;
    question.correctness = 0;
    question.relevance = 0;
    question.structure = 0;
    question.depth = 0;
    question.conciseness = 0;
    question.feedback = timedOut
      ? `Time limit (${question.timeLimit}s) exceeded (elapsed: ${effectiveTimeTaken}s). Scored 0 per strict timing policy.`
      : 'No answer was provided before submission. Scored 0.';
    question.strengths = [];
    question.improvements = [
      timedOut
        ? 'Pace your opening summary within the first 15 seconds so you finish before timeout.'
        : 'Provide at least a structured outline even if unsure of every detail.',
    ];
    question.idealAnswerOutline =
      'Review the core concept and practice a concise 45-second summary.';
    question.missedPoints = ['Complete answer not submitted within limit'];
    question.nextStepTip = 'Use the timer warning at 15 seconds to wrap up your conclusion.';
  } else {
    let codePassedCount: number | undefined;
    let codeTotalCount: number | undefined;
    let codeSummary: string | undefined;

    if (input.codeSubmission && question.testCases && question.testCases.length > 0) {
      const codeRes = await executeCode({
        language: input.codeSubmission.language,
        code: input.codeSubmission.code,
        testCases: question.testCases,
      });
      codePassedCount = codeRes.passedCount;
      codeTotalCount = codeRes.totalCount;
      question.codeSubmission = {
        language: input.codeSubmission.language,
        code: input.codeSubmission.code,
        passedCount: codeRes.passedCount,
        totalCount: codeRes.totalCount,
        executionTimeMs: codeRes.results.reduce((a, r) => a + r.timeMs, 0),
      };
      codeSummary = `Passed ${codeRes.passedCount}/${codeRes.totalCount} automated test cases (${codeRes.complexityHint})`;
    }

    const topicHint: KnowledgeTopic[] = KNOWLEDGE_TOPICS.includes(question.topic as KnowledgeTopic)
      ? [question.topic as KnowledgeTopic]
      : undefined!;

    const ragChunks = await retrieveRelevantChunks(
      `${question.question} ${trimmedAnswer}`,
      topicHint,
      3,
    );

    const priorSummary = interview.questions
      .slice(0, input.questionIndex)
      .filter((pq) => pq.submittedAt)
      .map((pq) => `Q${pq.index + 1} (${pq.score}/10): ${pq.question.slice(0, 80)}`)
      .join(' | ');

    const evalPrompt = buildEvaluateAnswerPrompt({
      role: interview.role,
      experience: interview.experience,
      mode: interview.mode,
      question: question.question,
      difficulty: question.difficulty,
      answer: `${trimmedAnswer}${codeSummary ? `\n\n[Code]: ${input.codeSubmission?.code.slice(0, 2000)}\n${codeSummary}` : ''}`,
      priorSummary,
      ragReferences: ragChunks,
      codeInfo: codeSummary,
    });

    const evalOut = await llmService.generateJson({
      task: 'evaluate',
      systemPrompt: evalPrompt.systemPrompt,
      userPrompt: evalPrompt.userPrompt,
      schema: llmEvaluationOutputSchema,
      userId: req.authUser.userId,
      interviewId: String(interview._id),
      temperature: 0.2,
      mockPayload: () =>
        buildMockEvaluation({
          question: question.question,
          answer: trimmedAnswer,
          mode: interview.mode,
          ragReferences: ragChunks,
          codePassedCount,
          codeTotalCount,
        }),
    });

    question.confidence = evalOut.confidence;
    question.communication = evalOut.communication;
    question.correctness = evalOut.correctness;
    question.relevance = evalOut.relevance;
    question.structure = evalOut.structure;
    question.depth = evalOut.depth;
    question.conciseness = evalOut.conciseness;
    question.score = computeBaselineQuestionScore(
      evalOut.confidence,
      evalOut.communication,
      evalOut.correctness,
    );
    question.weightedScore = computeWeightedQuestionScore(interview.mode, evalOut);
    question.feedback = evalOut.feedback;
    question.strengths = evalOut.strengths;
    question.improvements = evalOut.improvements;
    question.idealAnswerOutline = evalOut.idealAnswerOutline;
    question.missedPoints = evalOut.missedPoints;
    question.nextStepTip = evalOut.nextStepTip;
    question.ragReferences = ragChunks.map((r) => ({
      chunkId: r.chunkId,
      title: r.title,
      topic: r.topic,
    }));
  }

  let followUpAdded = false;
  if (
    interview.enableFollowUps &&
    !question.isFollowUp &&
    interview.followUpsAsked < MAX_FOLLOW_UPS_PER_SESSION &&
    !timedOut &&
    !isEmpty &&
    interview.mode !== 'coding' &&
    (input.requestFollowUp || input.questionIndex === 0)
  ) {
    const fuPrompt = buildFollowUpPrompt({
      question: question.question,
      answer: trimmedAnswer,
      mode: interview.mode,
      role: interview.role,
      score: question.score,
    });
    const fuOut = await llmService.generateJson({
      task: 'follow_up',
      systemPrompt: fuPrompt.systemPrompt,
      userPrompt: fuPrompt.userPrompt,
      schema: followUpLlmOutputSchema,
      userId: req.authUser.userId,
      interviewId: String(interview._id),
      mockPayload: () =>
        buildMockFollowUp({
          question: question.question,
          answer: trimmedAnswer,
          score: question.score,
        }),
    });

    if (fuOut.shouldAskFollowUp && fuOut.followUpQuestion.trim().length > 8) {
      const followUpItem: IQuestionItem = {
        index: input.questionIndex + 1,
        question: fuOut.followUpQuestion.trim(),
        questionHash: hashQuestionText(fuOut.followUpQuestion),
        difficulty: question.difficulty,
        timeLimit: 60,
        topic: question.topic,
        isFollowUp: true,
        parentQuestionIndex: input.questionIndex,
        timeTaken: 0,
        answer: '',
        score: 0,
        weightedScore: 0,
        confidence: 0,
        communication: 0,
        correctness: 0,
        relevance: 0,
        structure: 0,
        depth: 0,
        conciseness: 0,
        feedback: '',
        strengths: [],
        improvements: [],
        idealAnswerOutline: '',
        missedPoints: [],
        nextStepTip: '',
        ragReferences: [],
      };
      interview.questions.splice(input.questionIndex + 1, 0, followUpItem);
      interview.questions.forEach((item, idx) => {
        item.index = idx;
      });
      interview.followUpsAsked += 1;
      interview.questionCount = interview.questions.length;
      followUpAdded = true;
    }
  }

  const nextIdx = input.questionIndex + 1;
  interview.currentQuestionIndex = nextIdx;
  const nextQuestion = interview.questions[nextIdx];
  if (nextQuestion && !nextQuestion.servedAt) {
    nextQuestion.servedAt = new Date();
  }

  await interview.save();

  res.status(200).json({
    questionResult: interview.questions[input.questionIndex],
    followUpAdded,
    nextQuestionIndex: nextIdx < interview.questions.length ? nextIdx : null,
    nextQuestion: nextQuestion ?? null,
    totalQuestions: interview.questions.length,
    isFinished: nextIdx >= interview.questions.length,
  });
}

export async function finishInterviewController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = finishInterviewRequestSchema.parse(req.body);

  const interview = await Interview.findOne({
    _id: input.interviewId,
    userId: req.authUser.userId,
  });
  if (!interview) {
    throw Errors.notFound('Interview session not found');
  }

  const scores = interview.questions.map((q) => q.score ?? 0);
  const weightedScores = interview.questions.map((q) => q.weightedScore || q.score || 0);
  const finalScore = computeFinalScore(scores);
  const weightedFinalScore = computeFinalScore(weightedScores);
  const readinessBand = getReadinessBand(finalScore);

  interview.finalScore = finalScore;
  interview.weightedFinalScore = weightedFinalScore;
  interview.readinessBand = readinessBand;
  interview.status = 'completed';
  await interview.save();

  const gamification = await updateStreakAndAwardBadges({
    userId: req.authUser.userId,
    finalScore,
    mode: interview.mode,
  });

  await User.updateOne(
    { _id: req.authUser.userId },
    {
      $push: {
        notifications: {
          $each: [
            {
              title: 'Interview Report Ready',
              message: `Your ${interview.mode} report for ${interview.role} scored ${finalScore}/10 (${readinessBand}).`,
              type: 'info',
              read: false,
              createdAt: new Date(),
            },
          ],
          $slice: -20,
        },
      },
    },
  );

  res.status(200).json({
    interview,
    finalScore,
    weightedFinalScore,
    readinessBand,
    advisoryNotice:
      'AI-generated scores and feedback are advisory benchmarks to support practice, not formal hiring decisions.',
    ...gamification,
  });
}

export async function getInterviewsController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const mode = typeof req.query.mode === 'string' ? req.query.mode : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;

  const filter: Record<string, unknown> = { userId: req.authUser.userId };
  if (mode && mode !== 'all') filter.mode = mode;
  if (status && status !== 'all') filter.status = status;

  const interviews = await Interview.find(filter)
    .select('-resumeText -coachMessages')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({ interviews });
}

export async function getInterviewReportController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const interview = await Interview.findById(req.params.id).lean();
  if (!interview) {
    throw Errors.notFound('Interview report not found');
  }
  if (String(interview.userId) !== req.authUser.userId && req.authUser.role !== 'admin') {
    throw Errors.forbidden('You do not have access to this interview report');
  }

  const previousCompleted = await Interview.find({
    userId: interview.userId,
    status: 'completed',
    _id: { $ne: interview._id },
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .select('finalScore role mode createdAt')
    .lean();

  const previousAverage =
    previousCompleted.length > 0
      ? Math.round(
          (previousCompleted.reduce((acc, s) => acc + s.finalScore, 0) / previousCompleted.length) *
            10,
        ) / 10
      : null;

  res.status(200).json({
    interview,
    previousAverage,
    advisoryNotice:
      'AI-generated scores and feedback are advisory benchmarks to guide your preparation.',
  });
}

export async function getActiveInterviewController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const interview = await Interview.findOne({
    _id: req.params.id,
    userId: req.authUser.userId,
  });
  if (!interview) throw Errors.notFound('Interview session not found');

  const currentQ = interview.questions[interview.currentQuestionIndex];
  if (currentQ && !currentQ.servedAt && interview.status === 'in_progress') {
    currentQ.servedAt = new Date();
    await interview.save();
  }

  res.status(200).json({ interview });
}

export async function pauseInterviewController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const interview = await Interview.findOne({
    _id: req.params.id,
    userId: req.authUser.userId,
  });
  if (!interview) throw Errors.notFound('Interview session not found');
  if (interview.status === 'completed') {
    throw Errors.badRequest('Cannot pause a completed interview');
  }
  interview.status = 'paused';
  await interview.save();
  res.status(200).json({ interview });
}

export async function resumeInterviewController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const interview = await Interview.findOne({
    _id: req.params.id,
    userId: req.authUser.userId,
  });
  if (!interview) throw Errors.notFound('Interview session not found');
  if (interview.status === 'completed') {
    throw Errors.badRequest('Interview is already completed');
  }
  interview.status = 'in_progress';
  const curQ = interview.questions[interview.currentQuestionIndex];
  if (curQ && !curQ.submittedAt) {
    // Reset question timer clock fairly upon explicit resume
    curQ.servedAt = new Date();
  }
  await interview.save();
  res.status(200).json({ interview });
}

export async function coachChatSseController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const settings = await getPlatformSettings();
  if (!settings.featureFlags.enableCoachChat) {
    throw Errors.forbidden('AI Coach chat is disabled');
  }

  const input = coachChatRequestSchema.parse(req.body);
  const interview = await Interview.findOne({
    _id: req.params.id,
    userId: req.authUser.userId,
  });
  if (!interview) throw Errors.notFound('Interview session not found');

  const q =
    input.questionIndex !== undefined
      ? interview.questions[input.questionIndex]
      : interview.questions[0];

  const questionContext = q
    ? `Question ${q.index + 1}: "${q.question}" | Candidate Answer: "${q.answer}" | Scores: Conf ${q.confidence}, Comm ${q.communication}, Corr ${q.correctness} | Feedback: ${q.feedback}`
    : `Overall Score: ${interview.finalScore}/10`;

  const prompt = buildCoachChatPrompt({
    role: interview.role,
    mode: interview.mode,
    questionContext,
    userMessage: input.message,
    history: interview.coachMessages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const reply = await llmService.streamText({
      task: 'coach_chat',
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      userId: req.authUser.userId,
      interviewId: String(interview._id),
      onToken: (token) => {
        res.write(`data: ${JSON.stringify({ token })}\n\n`);
      },
      mockReply: () =>
        buildMockCoachReply({
          questionContext,
          userMessage: input.message,
        }),
    });

    interview.coachMessages.push(
      {
        role: 'user',
        content: input.message,
        questionIndex: input.questionIndex,
        createdAt: new Date(),
      },
      {
        role: 'assistant',
        content: reply,
        questionIndex: input.questionIndex,
        createdAt: new Date(),
      },
    );
    await interview.save();

    res.write(`data: ${JSON.stringify({ done: true, fullReply: reply })}\n\n`);
    res.end();
  } catch (err) {
    res.write(
      `data: ${JSON.stringify({ error: err instanceof Error ? err.message : 'Stream failed' })}\n\n`,
    );
    res.end();
  }
}

const rewriteOutputSchema = z.object({
  rewrittenAnswer: z.string().min(10).max(3000),
  keyChanges: z.array(z.string()).default([]),
});

export async function rewriteAnswerController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = rewriteAnswerRequestSchema.parse(req.body);

  const interview = await Interview.findOne({
    _id: req.params.id,
    userId: req.authUser.userId,
  }).lean();
  if (!interview) throw Errors.notFound('Interview not found');

  const q = interview.questions[input.questionIndex];
  if (!q) throw Errors.badRequest('Question not found');

  const prompt = buildRewriteAnswerPrompt({
    question: q.question,
    originalAnswer: q.answer || 'No answer submitted.',
    tone: input.tone,
    idealOutline: q.idealAnswerOutline,
  });

  const rewritten = await llmService.generateJson({
    task: 'rewrite',
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    schema: rewriteOutputSchema,
    userId: req.authUser.userId,
    interviewId: String(interview._id),
    mockPayload: () =>
      buildMockRewrite({
        originalAnswer: q.answer,
        tone: input.tone,
        idealOutline: q.idealAnswerOutline,
      }),
  });

  res.status(200).json(rewritten);
}

export async function createShareLinkController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const interview = await Interview.findOne({
    _id: req.params.id,
    userId: req.authUser.userId,
  }).lean();
  if (!interview) throw Errors.notFound('Interview not found');

  const existing = await ShareLink.findOne({
    interviewId: interview._id,
    userId: req.authUser.userId,
    isRevoked: false,
  });

  if (existing) {
    res.status(200).json({ shareLink: existing });
    return;
  }

  const shareLink = await ShareLink.create({
    interviewId: interview._id,
    userId: req.authUser.userId,
    token: crypto.randomBytes(18).toString('base64url'),
    includeSpeechAnalytics: req.body?.includeSpeechAnalytics !== false,
  });

  res.status(201).json({ shareLink });
}

export async function revokeShareLinkController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const result = await ShareLink.findOneAndUpdate(
    {
      interviewId: req.params.id,
      userId: req.authUser.userId,
      token: req.params.token,
    },
    { $set: { isRevoked: true } },
    { returnDocument: 'after' },
  );
  if (!result) throw Errors.notFound('Share link not found');
  res.status(200).json({ message: 'Share link revoked' });
}

export async function getPublicSharedReportController(req: Request, res: Response): Promise<void> {
  const link = await ShareLink.findOne({ token: req.params.token, isRevoked: false });
  if (!link) throw Errors.notFound('Shared report link is invalid or revoked');

  // Privacy: omit resumeText, jobDescription, and coachMessages from public shared reports
  const interview = await Interview.findById(link.interviewId)
    .select('-resumeText -resumeProfile -jobDescription -coachMessages')
    .lean();
  if (!interview) throw Errors.notFound('Report not found');

  link.viewCount += 1;
  await link.save();

  const sanitizedQuestions = link.includeSpeechAnalytics
    ? interview.questions
    : interview.questions.map(({ speechMetrics: _sm, ...rest }) => rest);

  res.status(200).json({
    interview: {
      ...interview,
      questions: sanitizedQuestions,
    },
    sharedAt: link.createdAt,
    advisoryNotice:
      'Public read-only InterviewIQ Pro scorecard (resume data omitted for privacy). Scores are advisory.',
  });
}

const studyPlanOutputSchema = z.object({
  summary: z.string(),
  days: z.array(
    z.object({
      day: z.number(),
      focusTopic: z.string(),
      tasks: z.array(z.string()),
      practicePrompt: z.string(),
    }),
  ),
});

export async function studyPlanController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const input = studyPlanRequestSchema.parse(req.body);
  const prompt = buildStudyPlanPrompt(input.targetRole, input.weakTopics);

  const plan = await llmService.generateJson({
    task: 'study_plan',
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    schema: studyPlanOutputSchema,
    userId: req.authUser.userId,
    mockPayload: () => buildMockStudyPlan(input.targetRole, input.weakTopics),
  });

  res.status(200).json({ plan });
}
