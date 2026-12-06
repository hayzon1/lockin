/** Credit line for the brand behind LOCKIN. Text only, so it works in light and dark. */
export default function TooTuffBadge({ className = '' }: { className?: string }) {
  return (
    <p className={`font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400 ${className}`}>
      Created by <span className="font-bold text-zinc-800 dark:text-zinc-100">TOO TUFF</span>
      <span aria-hidden className="mx-2 text-emerald-600 dark:text-emerald-400">
        /
      </span>
      Bulletproof mindset
    </p>
  );
}
