import { Link } from 'react-router-dom';

export function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-600 dark:text-slate-300">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
      <p>
        InterviewIQ Pro processes only the minimum data needed to run personalized mock interviews
        and provide coaching analytics.
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Zero Video Retention:</strong> Optional posture/lighting camera previews run
          strictly locally inside your browser and are never recorded or uploaded.
        </li>
        <li>
          <strong>Temporary Resume Files:</strong> Uploaded PDF/DOCX binaries are extracted into
          text and unlinked immediately after processing.
        </li>
        <li>
          <strong>GDPR Controls:</strong> You can export a full JSON archive or permanently delete
          your account and interview records anytime from Account Settings.
        </li>
      </ul>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-600 dark:text-slate-300">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Terms of Service</h1>
      <p>
        AI-generated interview evaluations, scores, and study plans provided by InterviewIQ Pro are
        advisory educational tools and do not guarantee employment outcomes.
      </p>
      <p>
        Credits purchased via Razorpay do not expire. Automated refunds are issued when AI question
        generation fails due to system errors.
      </p>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-600 dark:text-slate-300">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Contact & Support</h1>
      <p>
        For technical support, security disclosures, or account assistance, open an issue on our
        GitHub repository or email{' '}
        <span className="font-mono text-indigo-600 dark:text-indigo-400">
          support@interviewiq-pro.example
        </span>
        .
      </p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <div className="text-5xl font-extrabold text-indigo-600">404</div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
      <p className="text-sm text-slate-500">The page you requested does not exist or has moved.</p>
      <Link
        to="/"
        className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
      >
        Return Home
      </Link>
    </div>
  );
}
