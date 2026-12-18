import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              <span>InterviewIQ Pro</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md">
              AI-driven career development & personalized mock interview platform. AI scores and
              coaching feedback are advisory tools to support your preparation.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-sm text-slate-600 dark:text-slate-400">
            <Link to="/pricing" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Pricing
            </Link>
            <Link to="/status" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              System Status
            </Link>
            <Link to="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Contact
            </Link>
          </div>
        </div>
        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-900 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap justify-between gap-2">
          <span>MIT Licensed Open-Source SaaS Architecture</span>
          <span>Zero video uploads — camera preview stays strictly on your device</span>
        </div>
      </div>
    </footer>
  );
}
