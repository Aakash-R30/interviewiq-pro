import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ReportQuestion {
  index: number;
  question: string;
  difficulty: string;
  timeLimit: number;
  timeTaken: number;
  isFollowUp?: boolean;
  answer: string;
  score: number;
  weightedScore?: number;
  confidence: number;
  communication: number;
  correctness: number;
  relevance?: number;
  structure?: number;
  depth?: number;
  conciseness?: number;
  feedback: string;
  strengths?: string[];
  improvements?: string[];
  idealAnswerOutline?: string;
  missedPoints?: string[];
  nextStepTip?: string;
  speechMetrics?: {
    wordCount: number;
    wpm: number;
    fillerCount: number;
    pauseCount: number;
  };
}

export interface InterviewReportData {
  _id: string;
  role: string;
  experience: string;
  mode: string;
  companyStyle?: string;
  finalScore: number;
  weightedFinalScore?: number;
  readinessBand: string;
  createdAt: string;
  questions: ReportQuestion[];
}

export function generateInterviewPdfReport(
  interview: InterviewReportData,
  chartImageDataUrl?: string,
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  // Cover Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 110, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text('InterviewIQ Pro — Performance Scorecard', 40, 48);
  doc.setFontSize(11);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Role: ${interview.role} (${interview.experience})  |  Mode: ${interview.mode.toUpperCase()}  |  Date: ${new Date(interview.createdAt).toLocaleDateString()}`,
    40,
    74,
  );
  doc.text('Advisory AI Assessment Report', 40, 92);

  // Summary Block
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.text('Executive Summary', 40, 142);

  doc.setFontSize(11);
  doc.text(`Overall Score: ${interview.finalScore.toFixed(1)} / 10`, 40, 166);
  doc.text(`Readiness Band: ${interview.readinessBand}`, 220, 166);
  doc.text(`Questions Evaluated: ${interview.questions.length}`, 40, 186);
  if (interview.weightedFinalScore !== undefined) {
    doc.text(`Mode-Weighted Score: ${interview.weightedFinalScore.toFixed(1)} / 10`, 220, 186);
  }

  let cursorY = 210;

  if (chartImageDataUrl) {
    try {
      doc.addImage(chartImageDataUrl, 'PNG', 40, cursorY, 515, 150);
      cursorY += 168;
    } catch {
      // Skip image if canvas serialization unsupported
    }
  }

  const rows = interview.questions.map((q, idx) => [
    `Q${idx + 1}${q.isFollowUp ? ' (Follow-up)' : ''}`,
    q.difficulty.toUpperCase(),
    `${q.timeTaken}s / ${q.timeLimit}s`,
    `${q.confidence}/${q.communication}/${q.correctness}`,
    `${q.score}/10`,
    q.feedback.slice(0, 160),
  ]);

  autoTable(doc, {
    startY: cursorY,
    head: [['#', 'Diff', 'Time', 'C/C/C', 'Score', 'Key Feedback']],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 52 },
      1: { cellWidth: 46 },
      2: { cellWidth: 56 },
      3: { cellWidth: 54 },
      4: { cellWidth: 42 },
      5: { cellWidth: 265 },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 620;
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Note: InterviewIQ Pro scores are advisory benchmarks generated for practice and self-improvement.',
    40,
    Math.min(790, finalY + 26),
  );

  doc.save(`interviewiq-report-${interview._id.slice(-6)}.pdf`);
}
