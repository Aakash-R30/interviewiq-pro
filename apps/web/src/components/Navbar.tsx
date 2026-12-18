import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Coins,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sparkles,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiClient } from '../config/api.js';
import { logoutUser, markNotificationsReadLocal } from '../store/authSlice.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { toggleTheme } from '../store/uiSlice.js';

export function Navbar() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, demoLoginEnabled } = useAppSelector((s) => s.auth);
  const { theme, serverWaking } = useAppSelector((s) => s.ui);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = user?.notifications.filter((n) => !n.read).length ?? 0;

  async function handleLogout() {
    await dispatch(logoutUser());
    navigate('/');
    setMobileOpen(false);
  }

  async function handleOpenNotifications() {
    setNotifOpen((prev) => !prev);
    if (unreadCount > 0) {
      dispatch(markNotificationsReadLocal());
      await apiClient.post('/api/v1/user/notifications/read').catch(() => {});
    }
  }

  const navItems = user
    ? [
        { to: '/dashboard', label: 'Dashboard' },
        { to: '/interview', label: 'Interview Room' },
        { to: '/resume-studio', label: 'Resume & JD' },
        { to: '/history', label: 'History' },
        { to: '/pricing', label: 'Pricing' },
        { to: '/leaderboard', label: 'Leaderboard' },
        ...(user.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
      ]
    : [
        { to: '/#features', label: 'Features' },
        { to: '/pricing', label: 'Pricing' },
        { to: '/leaderboard', label: 'Leaderboard' },
        { to: '/status', label: 'Status' },
      ];

  return (
    <>
      {serverWaking && (
        <div
          role="status"
          className="bg-amber-500/15 border-b border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-medium py-2 px-4 text-center"
        >
          Waking up the API server from cold start — your request will complete automatically in a
          few seconds...
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to={user ? '/dashboard' : '/'}
              className="flex items-center gap-2 font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <span>
                InterviewIQ <span className="text-indigo-600 dark:text-indigo-400">Pro</span>
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/70'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {demoLoginEnabled && (
              <span className="hidden xl:inline-flex items-center whitespace-nowrap rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Demo Mode
              </span>
            )}

            <button
              type="button"
              onClick={() => dispatch(toggleTheme())}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <>
                <Link
                  to="/billing"
                  title="View credits ledger & billing"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-800 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/80"
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>{user.credits} cr</span>
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    onClick={handleOpenNotifications}
                    aria-label="Notifications"
                    className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-rose-500" />
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Notifications
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-slate-400 hover:text-slate-600"
                        >
                          Close
                        </button>
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {user.notifications.length === 0 ? (
                          <p className="text-xs text-slate-500 py-3 text-center">
                            No notifications yet.
                          </p>
                        ) : (
                          user.notifications
                            .slice()
                            .reverse()
                            .slice(0, 6)
                            .map((n, i) => (
                              <div
                                key={n._id ?? i}
                                className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5 text-xs"
                              >
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {n.title}
                                </p>
                                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                                  {n.message}
                                </p>
                              </div>
                            ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  to="/settings"
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {user.role === 'admin' ? (
                    <Shield className="h-4 w-4 text-indigo-500" />
                  ) : (
                    <UserIcon className="h-4 w-4" />
                  )}
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Log out"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                Sign In
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              aria-label="Toggle mobile menu"
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            ))}
            {user && (
              <>
                <Link
                  to="/settings"
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Settings & Privacy
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600"
                >
                  Log out
                </button>
              </>
            )}
          </div>
        )}
      </header>
    </>
  );
}
