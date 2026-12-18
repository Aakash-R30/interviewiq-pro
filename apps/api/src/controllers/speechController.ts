import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { Errors } from '../utils/errors.js';

/**
 * Whisper-compatible speech transcription proxy for browsers lacking Web Speech API (Firefox/Safari).
 */
export async function transcribeAudioController(req: Request, res: Response): Promise<void> {
  if (!req.authUser) throw Errors.unauthorized();
  if (!req.file) {
    throw Errors.badRequest('Audio clip file is required under field "audio"');
  }

  if (!env.STT_API_URL || !env.STT_API_KEY) {
    res.status(501).json({
      available: false,
      error: {
        code: 'STT_UNCONFIGURED',
        message:
          'Server Whisper transcription endpoint is not configured; continue using browser speech dictation or typed input.',
      },
    });
    return;
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(req.file.buffer)], {
    type: req.file.mimetype || 'audio/webm',
  });
  form.append('file', blob, req.file.originalname || 'speech.webm');
  form.append('model', env.STT_MODEL);

  const response = await fetch(env.STT_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.STT_API_KEY}`,
    },
    body: form,
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw Errors.badRequest(`Speech transcription service returned ${response.status}`);
  }

  const data = (await response.json()) as { text?: string };
  res.status(200).json({
    available: true,
    transcript: data.text ?? '',
  });
}
