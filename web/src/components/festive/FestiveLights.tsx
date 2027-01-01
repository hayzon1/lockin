// Christmas tree lights strung along the top edge of the screen.
const COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#facc15', '#fb923c', '#ec4899'];
const BULBS = 24;

// `inHeader` draws them inside the phone header, so the header's frosted blur
// can never sit on top of them (iOS Safari does that to fixed elements).
export default function FestiveLights({ inHeader = false, className = '' }: { inHeader?: boolean; className?: string }) {
  const place = inHeader
    ? 'absolute left-0 right-0 z-10 h-6 top-[env(safe-area-inset-top)]'
    : 'fixed left-0 right-0 z-[60] h-6 top-[env(safe-area-inset-top)] [transform:translateZ(0)]';
  return (
    <div aria-hidden="true" className={`pointer-events-none ${place} ${className}`}>
      <svg className="absolute inset-x-0 top-0 w-full h-3" preserveAspectRatio="none" viewBox="0 0 100 6">
        <path
          d={Array.from({ length: BULBS }, (_, i) => {
            const x0 = (i / BULBS) * 100;
            const x1 = ((i + 1) / BULBS) * 100;
            // Each dip starts where the last one ended, so only the first needs a move-to.
            return `${i === 0 ? `M${x0},0 ` : ''}Q${(x0 + x1) / 2},5 ${x1},0`;
          }).join(' ')}
          fill="none"
          stroke="#14532d"
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-around">
        {Array.from({ length: BULBS }, (_, i) => {
          const color = COLORS[i % COLORS.length];
          return (
            <span key={i} className={`mt-[6px] flex-col items-center ${i % 2 ? 'hidden sm:flex' : 'flex'}`}>
              <span className="block w-1.5 h-1.5 rounded-[1px] bg-green-900" />
              <span
                className="ny-bulb block w-2 h-3 rounded-b-full rounded-t-[40%]"
                style={{
                  backgroundColor: color,
                  boxShadow: `0 0 3px ${color}, 0 2px 6px -1px ${color}`,
                  animationDelay: `${(i % 3) * 0.6}s`,
                }}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}
