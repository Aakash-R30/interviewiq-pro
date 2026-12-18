import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Sparkles,
  Target,
  Upload,
  XCircle,
} from 'lucide-react';
import type { AtsScoreReport, JdMatchReport, ResumeProfile } from '@interviewiq/shared';
import { apiClient, extractApiError } from '../config/api.js';
import { useAppDispatch } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

export function ResumeStudioPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [extractionMethod, setExtractionMethod] = useState<string>('');
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const [ats, setAts] = useState<AtsScoreReport | null>(null);

  const [jobDescription, setJobDescription] = useState('');
  const [matching, setMatching] = useState(false);
  const [jdMatch, setJdMatch] = useState<JdMatchReport | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('resume', file);
      const res = await apiClient.post<{
        resumeText: string;
        extractionMethod: string;
        profile: ResumeProfile;
        ats: AtsScoreReport;
      }>('/api/interview/resume', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResumeText(res.data.resumeText);
      setExtractionMethod(res.data.extractionMethod);
      setProfile(res.data.profile);
      setAts(res.data.ats);
      dispatch(
        addToast({
          title: 'Resume Parsed & ATS Scored',
          description: `Extracted via ${res.data.extractionMethod} • ATS ${res.data.ats.overallScore}/100`,
          variant: 'success',
        }),
      );
    } catch (err) {
      dispatch(
        addToast({
          title: 'Resume upload failed',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleJdMatch() {
    if (resumeText.trim().length < 20 || jobDescription.trim().length < 20) {
      dispatch(
        addToast({
          title: 'Input required',
          description: 'Provide both resume text and a job description (at least 20 characters).',
          variant: 'warning',
        }),
      );
      return;
    }
    setMatching(true);
    try {
      const res = await apiClient.post<{ match: JdMatchReport }>('/api/v1/resume/jd-match', {
        resumeText,
        jobDescription,
      });
      setJdMatch(res.data.match);
    } catch (err) {
      dispatch(
        addToast({
          title: 'JD Match failed',
          description: extractApiError(err),
          variant: 'error',
        }),
      );
    } finally {
      setMatching(false);
    }
  }

  function launchTailoredInterview() {
    navigate('/interview', {
      state: {
        resumeText,
        resumeProfile: profile,
        jobDescription,
        role: profile?.role,
        experience: profile?.experience,
      },
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Resume Intelligence & JD Studio
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Upload PDF (including scanned PDFs via OCR) or DOCX up to 5 MB. Raw files are deleted
            immediately after extraction.
          </p>
        </div>
        {resumeText && (
          <button
            type="button"
            onClick={launchTailoredInterview}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            Practice With This Resume <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Upload & ATS */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleUpload}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Upload className="h-4 w-4 text-indigo-500" /> Upload Resume (PDF / DOCX)
            </h2>
            <div className="mt-4">
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-950 dark:file:text-indigo-300"
              />
            </div>
            <button
              type="submit"
              disabled={!file || uploading}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {uploading ? 'Extracting & Scoring...' : 'Parse & Compute ATS Score'}
            </button>

            <div className="mt-5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Or Paste / Edit Extracted Resume Text {extractionMethod && `(${extractionMethod})`}
              </label>
              <textarea
                rows={6}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Extracted resume content appears here..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </form>

          {ats && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    ATS Compatibility Score
                  </h2>
                  <p className="text-xs text-slate-500">5-pillar structural & keyword audit</p>
                </div>
                <div className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {ats.overallScore}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {Object.entries(ats.breakdown).map(([key, val]) => (
                  <div key={key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="capitalize text-slate-600 dark:text-slate-300">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </span>
                      <span className="font-mono font-semibold">{val}/100</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${val}%` }}
                        className="h-full rounded-full bg-indigo-600"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Actionable Improvements
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {ats.suggestions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Parsed Profile & JD Match */}
        <div className="lg:col-span-6 space-y-6">
          {profile && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                <FileText className="h-4 w-4 text-emerald-500" /> Structured Profile
              </h2>
              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                  <span className="text-xs text-slate-500 block">Inferred Role</span>
                  <strong className="text-slate-900 dark:text-white">{profile.role}</strong>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                  <span className="text-xs text-slate-500 block">Experience</span>
                  <strong className="text-slate-900 dark:text-white">{profile.experience}</strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="h-4 w-4 text-cyan-500" /> Job Description Match & Gap Analysis
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Paste a target Job Description to detect missing skills and tailor your interview
              questions.
            </p>
            <textarea
              rows={6}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste full Job Description requirements here..."
              className="mt-3 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleJdMatch}
              disabled={matching}
              className="mt-3 rounded-xl bg-slate-900 dark:bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {matching ? 'Comparing...' : 'Analyze JD Skill Match'}
            </button>

            {jdMatch && (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Match Percentage</span>
                  <span className="text-2xl font-extrabold text-cyan-600 dark:text-cyan-400">
                    {jdMatch.matchPercentage}%
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/30 p-3">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 mb-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Matched Skills
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {jdMatch.matchedSkills.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-500/30 p-3">
                    <div className="font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1 mb-1.5">
                      <XCircle className="h-3.5 w-3.5" /> Missing / To Review
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {jdMatch.missingSkills.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
