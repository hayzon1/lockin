// Glowing rope lights draped in the corners of the screen, with hanging baubles up top.

const ROPE = 'M200 7 C150 9 118 24 80 22 C46 20 26 10 8 8 C9 30 20 58 17 96 C14 134 9 164 7 200';

function Rope({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`ny-rope-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
      </defs>
      <path d={ROPE} fill="none" stroke={`url(#ny-rope-${id})`} strokeWidth="3.5" strokeLinecap="round" className="ny-rope-glow" />
      <path d={ROPE} fill="none" stroke="#fffbeb" strokeWidth="2" strokeLinecap="round" strokeDasharray="1.5 9" className="ny-rope-chase" />
    </>
  );
}

// Kept tight to the corner so they never cover the logo or page buttons.
const BAUBLES = [
  { x: 16, len: 20, r: 6, color: '#ef4444', delay: '0s' },
  { x: 30, len: 6, r: 4.5, color: '#fbbf24', delay: '0.9s' },
];

function Baubles() {
  return (
    <g className="hidden md:inline">
      {BAUBLES.map((b, i) => {
        const top = 9;
        return (
          <g key={i} className="ny-swing" style={{ transformOrigin: `${b.x}px ${top}px`, animationDelay: b.delay }}>
            <line x1={b.x} y1={top} x2={b.x} y2={top + b.len} stroke="#a1a1aa" strokeWidth="0.8" />
            <rect x={b.x - 2.5} y={top + b.len - 1} width="5" height="3.5" rx="1" fill="#d4d4d8" />
            <circle cx={b.x} cy={top + b.len + b.r + 2} r={b.r} fill={b.color} />
            <circle cx={b.x - b.r * 0.35} cy={top + b.len + b.r * 0.6 + 2} r={b.r * 0.3} fill="#ffffff" opacity="0.7" />
          </g>
        );
      })}
    </g>
  );
}

export default function RopeCorners() {
  const corner = 'pointer-events-none fixed z-50 w-28 h-28 md:w-56 md:h-56';
  return (
    <div aria-hidden="true">
      <svg viewBox="0 0 200 200" className={`${corner} left-0 top-[env(safe-area-inset-top)]`} overflow="visible">
        <Rope id="tl" />
        <Baubles />
      </svg>
      <svg viewBox="0 0 200 200" className={`${corner} right-0 top-[env(safe-area-inset-top)] -scale-x-100`} overflow="visible">
        <Rope id="tr" />
        <Baubles />
      </svg>
      <svg viewBox="0 0 200 200" className={`${corner} hidden md:block right-0 bottom-0 -scale-x-100 -scale-y-100`}>
        <Rope id="br" />
      </svg>
    </div>
  );
}
