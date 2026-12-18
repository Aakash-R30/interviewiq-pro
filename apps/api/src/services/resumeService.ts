import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mammoth from 'mammoth';
import {
  atsScoreSchema,
  jdMatchSchema,
  resumeProfileSchema,
  type AtsScoreReport,
  type JdMatchReport,
  type ResumeProfile,
} from '@interviewiq/shared';
import { Errors } from '../utils/errors.js';
import { llmService } from '../ai/llmProvider.js';
import {
  buildAtsScorePrompt,
  buildJdMatchPrompt,
  buildResumeParsePrompt,
} from '../ai/prompts/v1.js';
import { buildMockAtsScore, buildMockJdMatch, buildMockResumeProfile } from '../ai/mockEngine.js';
import { logger } from '../config/logger.js';

export const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'interviewiq-uploads');

export type SupportedFileKind = 'pdf' | 'docx';

export function detectFileKindByMagicBytes(buffer: Buffer): SupportedFileKind | null {
  if (buffer.length < 4) return null;
  // PDF starts with "%PDF"
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'pdf';
  }
  // DOCX is a ZIP archive starting with "PK\x03\x04"
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return 'docx';
  }
  return null;
}

export function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  // Dynamic import avoids load-time worker glitches across Node environments
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
  });

  const doc = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => ('str' in item ? item.str : '')).filter(Boolean);
    pageTexts.push(strings.join(' '));
  }

  await doc.destroy();
  return normalizeWhitespace(pageTexts.join('\n'));
}

/**
 * Extracts embedded JPEG image streams from scanned PDFs and runs Tesseract.js OCR.
 */
async function extractTextViaOcrFallback(buffer: Buffer): Promise<string> {
  const images: Buffer[] = [];
  let searchPos = 0;

  // Scan up to 3 embedded JPEG streams (SOI 0xFF 0xD8 ... EOI 0xFF 0xD9)
  while (images.length < 3 && searchPos < buffer.length) {
    const start = buffer.indexOf(Buffer.from([0xff, 0xd8, 0xff]), searchPos);
    if (start === -1) break;
    const end = buffer.indexOf(Buffer.from([0xff, 0xd9]), start + 3);
    if (end === -1) break;
    const slice = buffer.subarray(start, end + 2);
    if (slice.length > 512) {
      images.push(slice);
    }
    searchPos = end + 2;
  }

  if (images.length === 0) {
    return '';
  }

  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    const texts: string[] = [];
    try {
      for (const img of images) {
        const result = await worker.recognize(img);
        if (result.data.text) {
          texts.push(result.data.text);
        }
      }
    } finally {
      await worker.terminate();
    }
    return normalizeWhitespace(texts.join('\n'));
  } catch (err) {
    logger.warn({ err }, 'OCR fallback failed gracefully');
    return '';
  }
}

export async function processUploadedResumeFile(params: {
  filePath: string;
  originalName: string;
  enableOcrFallback: boolean;
  userId?: string;
}): Promise<{
  resumeText: string;
  extractionMethod: 'pdf_text' | 'pdf_ocr' | 'docx';
  profile: ResumeProfile;
  ats: AtsScoreReport;
}> {
  try {
    const buffer = await fs.readFile(params.filePath);
    const kind = detectFileKindByMagicBytes(buffer);
    if (!kind) {
      throw Errors.badRequest(
        'Unsupported or corrupted file. Please upload a valid PDF or DOCX resume (max 5 MB).',
      );
    }

    let extracted = '';
    let extractionMethod: 'pdf_text' | 'pdf_ocr' | 'docx' = 'pdf_text';

    if (kind === 'docx') {
      const result = await mammoth.extractRawText({ buffer });
      extracted = normalizeWhitespace(result.value ?? '');
      extractionMethod = 'docx';
    } else {
      extracted = await extractTextFromPdfBuffer(buffer);
      if (extracted.length < 40 && params.enableOcrFallback) {
        const ocrText = await extractTextViaOcrFallback(buffer);
        if (ocrText.length > extracted.length) {
          extracted = ocrText;
          extractionMethod = 'pdf_ocr';
        }
      }
    }

    if (extracted.length < 20) {
      throw Errors.badRequest(
        'Could not extract selectable or OCR text from this file. Please upload a text-selectable PDF or DOCX.',
      );
    }

    const cappedText = extracted.slice(0, 30000);
    const parsePrompt = buildResumeParsePrompt(cappedText);
    const profile = await llmService.generateJson({
      task: 'resume_parse',
      systemPrompt: parsePrompt.systemPrompt,
      userPrompt: parsePrompt.userPrompt,
      schema: resumeProfileSchema,
      userId: params.userId,
      mockPayload: () => buildMockResumeProfile(cappedText),
    });

    const atsPrompt = buildAtsScorePrompt(cappedText, profile.role);
    const ats = await llmService.generateJson({
      task: 'ats_score',
      systemPrompt: atsPrompt.systemPrompt,
      userPrompt: atsPrompt.userPrompt,
      schema: atsScoreSchema,
      userId: params.userId,
      mockPayload: () => buildMockAtsScore(cappedText, profile.role),
    });

    return {
      resumeText: cappedText,
      extractionMethod,
      profile,
      ats,
    };
  } finally {
    // Baseline requirement: temp file deleted immediately on both success and failure
    await fs.unlink(params.filePath).catch(() => {});
  }
}

export async function scoreResumeAts(
  resumeText: string,
  targetRole?: string,
  userId?: string,
): Promise<AtsScoreReport> {
  const prompt = buildAtsScorePrompt(resumeText, targetRole);
  return llmService.generateJson({
    task: 'ats_score',
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    schema: atsScoreSchema,
    userId,
    mockPayload: () => buildMockAtsScore(resumeText, targetRole),
  });
}

export async function matchResumeToJd(
  resumeText: string,
  jobDescription: string,
  userId?: string,
): Promise<JdMatchReport> {
  const prompt = buildJdMatchPrompt(resumeText, jobDescription);
  return llmService.generateJson({
    task: 'jd_match',
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    schema: jdMatchSchema,
    userId,
    mockPayload: () => buildMockJdMatch(resumeText, jobDescription),
  });
}

export async function ensureUploadDir(): Promise<string> {
  await fs.mkdir(TEMP_UPLOAD_DIR, { recursive: true });
  return TEMP_UPLOAD_DIR;
}

export function generateTempFilename(originalName: string): string {
  const ext =
    path
      .extname(originalName)
      .toLowerCase()
      .replace(/[^a-z0-9.]/g, '') || '.bin';
  return `${crypto.randomUUID()}${ext}`;
}
