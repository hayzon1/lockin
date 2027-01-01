// A string of twinkling lights hanging along the top edge of the screen.
const COLORS = ['#fbbf24', '#10b981', '#f43f5e', '#60a5fa', '#fde68a'];
const BULBS = 24;

export default function FestiveLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 right-0 z-50 h-4 top-[env(safe-area-inset-top)]"
    >
      <svg className="absolute inset-x-0 top-0 w-full h-3" preserveAspectRatio="none" viewBox="0 0 100 6">
        <path
          d={Array.from({ length: BULBS }, (_, i) => {
            const x0 = (i / BULBS) * 100;
            const x1 = ((i + 1) / BULBS) * 100;
            return `${i === 0 ? 'M' : ''}${x0},0 Q${(x0 + x1) / 2},5 ${x1},0`;
          }).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.35"
          vectorEffect="non-scaling-stroke"
          className="text-zinc-400/60 dark:text-zinc-600/70"
        />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-around">
        {Array.from({ length: BULBS }, (_, i) => {
          const color = COLORS[i % COLORS.length];
          return (
            <span
              key={i}
              className={`ny-bulb w-1.5 h-2.5 rounded-b-full mt-[7px] ${i % 2 ? 'hidden sm:block' : 'block'}`}
              style={{
                backgroundColor: color,
                boxShadow: `0 0 6px 1px ${color}`,
                animationDelay: `${(i * 0.37) % 1.8}s`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
