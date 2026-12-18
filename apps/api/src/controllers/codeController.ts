import type { Request, Response } from 'express';
import { codeExecuteRequestSchema } from '@interviewiq/shared';
import { Interview } from '../models/Interview.js';
import { executeCode } from '../services/codeRunnerService.js';
import { getPlatformSettings } from '../services/settingsService.js';
import { Errors } from '../utils/errors.js';

export async function runCodeController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  const settings = await getPlatformSettings();
  if (!settings.featureFlags.enableCodingRound) {
    throw Errors.forbidden('Coding round is currently disabled');
  }

  const input = codeExecuteRequestSchema.parse(req.body);
  let testCases = input.testCases;

  if (input.interviewId && input.questionIndex !== undefined) {
    const interview = await Interview.findOne({
      _id: input.interviewId,
      userId: req.authUser.userId,
    }).lean();
    if (!interview) throw Errors.notFound('Interview not found');
    const q = interview.questions[input.questionIndex];
    if (q?.testCases && q.testCases.length > 0) {
      // /run only executes visible sample cases unless caller is submitting
      const isSubmit = req.path.endsWith('/submit');
      testCases = isSubmit ? q.testCases : q.testCases.filter((tc) => !tc.isHidden);
    }
  }

  const result = await executeCode({
    language: input.language,
    code: input.code,
    stdin: input.stdin,
    testCases,
  });

  res.status(200).json(result);
}
