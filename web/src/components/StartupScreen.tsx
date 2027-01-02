import { useEffect, useState } from 'react';
import { RefreshCw, Target } from 'lucide-react';

// What people see while LOCKIN checks who they are. The server can take up to a minute to
// wake after a quiet spell, so after a few seconds it says so instead of spinning silently.
export default function StartupScreen({ failed, onRetry }: { failed?: boolean; onRetry?: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (failed) return;
    setSeconds(0);
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [failed]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center px-6 text-center transition-colors">
      <div
        className={`p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-600 dark:text-emerald-400 mb-4 ${failed ? '' : 'animate-pulse'}`}
      >
        <Target className="w-8 h-8" />
      </div>
      {failed ? (
        <>
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">Couldn't reach LOCKIN</p>
          <p className="mt-1 max-w-xs text-xs text-zinc-500">Check your connection, then try again. Your data is safe.</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Try again
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-zinc-500 font-mono tracking-wider uppercase">
            {seconds < 4 ? 'Loading LOCKIN...' : 'Waking up LOCKIN...'}
          </p>
          {seconds >= 4 && (
            <p className="mt-2 max-w-xs text-xs text-zinc-500">
              After a quiet spell this can take up to a minute. Hang on, it's coming.
            </p>
          )}
          {seconds >= 4 && (
            <div className="mt-4 h-1 w-48 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-1000 ease-linear"
                style={{ width: `${Math.min(95, (seconds / 60) * 100)}%` }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
