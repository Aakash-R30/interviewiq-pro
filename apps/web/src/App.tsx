import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar.js';
import { Footer } from './components/Footer.js';
import { ToastContainer } from './components/ToastContainer.js';
import { ProtectedRoute } from './components/ProtectedRoute.js';
import { onServerWakeChange } from './config/api.js';
import { bootstrapAuth } from './store/authSlice.js';
import { useAppDispatch, useAppSelector } from './store/store.js';
import { setServerWaking } from './store/uiSlice.js';
import { HomePage } from './pages/HomePage.js';

const AuthPage = lazy(() => import('./pages/AuthPage.js').then((m) => ({ default: m.AuthPage })));
const PricingPage = lazy(() =>
  import('./pages/PricingPage.js').then((m) => ({ default: m.PricingPage })),
);
const StatusPage = lazy(() =>
  import('./pages/StatusPage.js').then((m) => ({ default: m.StatusPage })),
);
const LeaderboardPage = lazy(() =>
  import('./pages/LeaderboardPage.js').then((m) => ({ default: m.LeaderboardPage })),
);
const PrivacyPage = lazy(() =>
  import('./pages/LegalPages.js').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('./pages/LegalPages.js').then((m) => ({ default: m.TermsPage })),
);
const ContactPage = lazy(() =>
  import('./pages/LegalPages.js').then((m) => ({ default: m.ContactPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/LegalPages.js').then((m) => ({ default: m.NotFoundPage })),
);

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage.js').then((m) => ({ default: m.DashboardPage })),
);
const ResumeStudioPage = lazy(() =>
  import('./pages/ResumeStudioPage.js').then((m) => ({ default: m.ResumeStudioPage })),
);
const InterviewPage = lazy(() =>
  import('./pages/InterviewPage.js').then((m) => ({ default: m.InterviewPage })),
);
const ReportPage = lazy(() =>
  import('./pages/ReportPage.js').then((m) => ({ default: m.ReportPage })),
);
const SharedReportPage = lazy(() =>
  import('./pages/SharedReportPage.js').then((m) => ({ default: m.SharedReportPage })),
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage.js').then((m) => ({ default: m.HistoryPage })),
);
const BillingPage = lazy(() =>
  import('./pages/BillingPage.js').then((m) => ({ default: m.BillingPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage.js').then((m) => ({ default: m.SettingsPage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage.js').then((m) => ({ default: m.AdminPage })),
);

function RouteFallback() {
  return (
    <div className="min-h-[55vh] flex items-center justify-center">
      <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
    </div>
  );
}

export function App() {
  const dispatch = useAppDispatch();
  const theme = useAppSelector((s) => s.ui.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    void dispatch(bootstrapAuth());
    return onServerWakeChange((waking) => {
      dispatch(setServerWaking(waking));
    });
  }, [dispatch]);

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <Navbar />
        <main className="flex-1">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/status" element={<StatusPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/share/:token" element={<SharedReportPage />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/resume-studio"
                element={
                  <ProtectedRoute>
                    <ResumeStudioPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interview"
                element={
                  <ProtectedRoute>
                    <InterviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/report/:id"
                element={
                  <ProtectedRoute>
                    <ReportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <HistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/billing"
                element={
                  <ProtectedRoute>
                    <BillingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <ToastContainer />
      </div>
    </BrowserRouter>
  );
}

export default App;
