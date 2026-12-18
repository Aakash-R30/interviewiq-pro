import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';

interface CircularTimerProps {
  totalSeconds: number;
  isPaused?: boolean;
  resetKey: string | number;
  onTick?: (elapsedSeconds: number) => void;
  onTimeout: () => void;
}

export function CircularTimer({
  totalSeconds,
  isPaused = false,
  resetKey,
  onTick,
  onTimeout,
}: CircularTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const timedOutRef = useRef(false);
  const onTimeoutRef = useRef(onTimeout);
  const onTickRef = useRef(onTick);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    setSecondsLeft(totalSeconds);
    timedOutRef.current = false;
  }, [totalSeconds, resetKey]);

  useEffect(() => {
    if (isPaused || timedOutRef.current) return;

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (!timedOutRef.current) {
            timedOutRef.current = true;
            onTickRef.current?.(totalSeconds);
            onTimeoutRef.current();
          }
          return 0;
        }
        const next = prev - 1;
        onTickRef.current?.(totalSeconds - next);
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isPaused, totalSeconds, resetKey]);

  const pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100)) : 0;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);
  const isDanger = secondsLeft <= 15;
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="inline-flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 shadow-sm"
      aria-label={`Time remaining ${mins} minutes ${secs} seconds`}
    >
      <div className="relative h-20 w-20 flex items-center justify-center">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={`transition-all duration-500 ${
              isDanger ? 'text-rose-500' : 'text-indigo-600 dark:text-indigo-400'
            }`}
          />
        </svg>
        <span
          data-testid="timer-display"
          className={`absolute font-mono text-sm font-bold ${
            isDanger
              ? 'text-rose-600 dark:text-rose-400 animate-pulse'
              : 'text-slate-900 dark:text-white'
          }`}
        >
          {mins}:{secs}
        </span>
      </div>
      <div className="text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
          <Clock className="h-3.5 w-3.5" />
          <span>{isPaused ? 'Paused' : isDanger ? 'Wrap up!' : 'Time Left'}</span>
        </div>
        <p className="mt-0.5">Auto-submits at 0:00</p>
      </div>
    </div>
  );
}
