import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

function buildSampleResumePdf(text: string): Buffer {
  const safe = text.replace(/[()\\]/g, ' ');
  const stream = `BT /F1 12 Tf 72 720 Td (${safe}) Tj ET`;
  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];
  let body = '%PDF-1.4\n';
  const offs: number[] = [];
  for (const o of objs) {
    offs.push(Buffer.byteLength(body));
    body += o;
  }
  const xref = Buffer.byteLength(body);
  let x = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offs) x += `${String(off).padStart(10, '0')} 00000 n \n`;
  return Buffer.from(
    `${body}${x}trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`,
  );
}

test.describe('InterviewIQ Pro Full E2E Flow', () => {
  test('landing -> demo auth -> PDF resume + ATS + JD match -> interview -> report + PDF + coach -> billing -> coding -> admin', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const capture = process.env.CAPTURE_SCREENSHOTS === '1';
    const shotDir = path.resolve(process.cwd(), '../../docs/screenshots');
    if (capture) {
      fs.mkdirSync(shotDir, { recursive: true });
    }
    const snap = async (name: string) => {
      if (capture) {
        await page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: false });
      }
    };

    // 1. Landing Page
    await page.goto('/');
    await expect(page.getByText('Practice Realistic Interviews')).toBeVisible();
    await snap('01-landing');

    // 2. Demo Candidate Auth -> Dashboard
    await page.goto('/auth');
    await page.getByTestId('demo-user-btn').click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByText(/Welcome back/i)).toBeVisible();
    await snap('02-dashboard');

    // 3. Resume & JD Studio (real PDF upload -> ATS score -> JD match)
    const pdfPath = testInfo.outputPath('sample-resume.pdf');
    fs.writeFileSync(
      pdfPath,
      buildSampleResumePdf(
        'Aarav Patel Full Stack Software Engineer 3 years experience React TypeScript Node.js Express MongoDB Redis Docker AWS. Built scalable microservices reducing p95 latency by 42 percent across 15000 users. Experience Skills Projects Education.',
      ),
    );
    await page.goto('/resume-studio');
    await page.locator('input[type="file"]').setInputFiles(pdfPath);
    await page.getByRole('button', { name: /Parse & Compute ATS Score/i }).click();
    await expect(page.getByText('ATS Compatibility Score')).toBeVisible();

    await page
      .getByPlaceholder('Paste full Job Description requirements here...')
      .fill(
        'Hiring Full-Stack Software Engineer skilled in React, TypeScript, Node.js, Redis, Docker, and System Design.',
      );
    await page.getByRole('button', { name: 'Analyze JD Skill Match' }).click();
    await expect(page.getByText('Match Percentage')).toBeVisible();
    await snap('03-resume-studio');

    // 4. Configure and Run Full Technical Interview (5 questions + follow-up)
    await page.goto('/interview');
    await page.getByTestId('mode-technical').click();
    await page.getByTestId('start-interview-btn').click();

    await expect(page.getByTestId('current-question-text')).toBeVisible();
    await snap('04-interview-room');

    for (let step = 0; step < 8; step += 1) {
      if (page.url().includes('/report/')) break;
      const box = page.getByTestId('answer-textarea');
      await box.fill(
        'First, I validate inputs using Zod schemas, design indexes with B+ trees and cache-aside Redis TTLs, and monitor latency metrics in production.',
      );
      await page.getByTestId('submit-answer-btn').click();
      await page.waitForTimeout(450);
    }

    await page.waitForURL('**/report/**');
    await expect(page.getByText(/Detailed Question Feedback/i)).toBeVisible();
    await snap('05-report');

    // Verify one-click PDF download event
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download-pdf-btn').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^interviewiq-report-.*\.pdf$/);

    // 5. AI Coach Drawer (streaming reply)
    await page.getByTestId('open-coach-btn').click();
    await expect(page.getByRole('dialog', { name: 'Dialogic AI Coach' })).toBeVisible();
    await page.getByPlaceholder('Ask your AI coach...').fill('How can I make my answer stronger?');
    await page.getByLabel('Send message to AI Coach').click();
    await expect(page.getByText(/1\. Open with a 1-sentence thesis/i)).toBeVisible();
    await page.getByLabel('Close coach drawer').click();

    // 6. History page displays completed report
    await page.goto('/history');
    await expect(page.getByText('Full-Stack Software Engineer').first()).toBeVisible();

    // 7. Buy Credits via Mock Razorpay Checkout & verify Ledger update
    await page.goto('/pricing');
    await page.getByTestId('buy-plan-pro').click();
    await page.getByTestId('confirm-mock-payment').click();
    await page.waitForURL('**/billing');
    await expect(page.getByText('Atomic Credit Ledger')).toBeVisible();
    await snap('06-billing-ledger');

    // 8. Coding Round test execution
    await page.goto('/interview');
    await page.getByTestId('mode-coding').click();
    await page.getByTestId('start-interview-btn').click();
    await expect(page.getByTestId('run-code-btn')).toBeVisible();
    await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 15000 });
    await page.getByTestId('run-code-btn').click();
    await expect(page.getByTestId('code-results')).toContainText('Passed 2 / 2 test cases');
    await snap('07-coding-round');

    // 9. Admin Console Flow
    await page.goto('/auth');
    await page.getByTestId('demo-admin-btn').click();
    await page.waitForURL('**/dashboard');
    await page.goto('/admin');
    await expect(page.getByText('Admin Console')).toBeVisible();
    await snap('08-admin-console');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
