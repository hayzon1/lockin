// Christmas tree lights draped in the corners: a pine garland wrapped with a
// green wire of coloured bulbs that twinkle in three alternating groups.
// Keep the top swag shallow so the bulbs stay clear of the logo.

type Pt = [number, number];

// Same swag shape in every corner: along the top edge, round the corner, down the side.
const SEGMENTS: [Pt, Pt, Pt, Pt][] = [
  [[200, 7], [150, 9], [118, 18], [80, 17]],
  [[80, 17], [46, 16], [26, 9], [8, 8]],
  [[8, 8], [11, 32], [22, 60], [19, 98]],
  [[19, 98], [16, 136], [11, 166], [9, 200]],
];

const PATH =
  `M${SEGMENTS[0][0].join(' ')} ` +
  SEGMENTS.map(([, a, b, c]) => `C${a.join(' ')} ${b.join(' ')} ${c.join(' ')}`).join(' ');

const COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#facc15', '#fb923c', '#ec4899'];

function cubic(p: [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t;
  const f = (i: 0 | 1) =>
    u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i];
  return [f(0), f(1)];
}

// Spread bulbs evenly along the path, each pointing away from the screen edge.
function bulbPositions(count: number) {
  const pts: Pt[] = [];
  SEGMENTS.forEach((s, si) => {
    for (let i = si === 0 ? 0 : 1; i <= 60; i++) pts.push(cubic(s, i / 60));
  });
  const lens = [0];
  for (let i = 1; i < pts.length; i++) {
    lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = lens[lens.length - 1];
  const out: { x: number; y: number; angle: number }[] = [];
  let j = 1;
  for (let k = 0; k < count; k++) {
    const target = ((k + 0.5) / count) * total;
    while (j < lens.length - 1 && lens[j] < target) j++;
    const [x0, y0] = pts[j - 1];
    const [x1, y1] = pts[j];
    const f = (target - lens[j - 1]) / (lens[j] - lens[j - 1] || 1);
    const x = x0 + (x1 - x0) * f;
    const y = y0 + (y1 - y0) * f;
    let nx = -(y1 - y0);
    let ny = x1 - x0;
    if (nx * (200 - x) + ny * (200 - y) < 0) {
      nx = -nx;
      ny = -ny;
    }
    out.push({ x, y, angle: (Math.atan2(ny, nx) * 180) / Math.PI - 90 });
  }
  return out;
}

const BULBS = bulbPositions(17);

function Garland({ id }: { id: string }) {
  return (
    <>
      <defs>
        <filter id={`ny-glow-${id}`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
      </defs>
      {/* Pine garland: a dark base with dashed strokes for needles */}
      <path d={PATH} fill="none" stroke="#0f3d22" strokeWidth="11" strokeLinecap="round" />
      <path d={PATH} fill="none" stroke="#166534" strokeWidth="11" strokeLinecap="round" strokeDasharray="1 2.2" />
      <path d={PATH} fill="none" stroke="#22c55e" strokeWidth="8" strokeLinecap="round" strokeDasharray="0.6 3.4" strokeDashoffset="1.5" opacity="0.45" />
      {/* Light wire */}
      <path d={PATH} fill="none" stroke="#052e16" strokeWidth="1.2" />
      {BULBS.map((b, i) => {
        const color = COLORS[i % COLORS.length];
        return (
          <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.angle})`}>
            <g className="ny-bulb" style={{ animationDelay: `${(i % 3) * 0.6}s` }}>
              <circle cx="0" cy="8" r="6.5" fill={color} opacity="0.55" filter={`url(#ny-glow-${id})`} />
              <path d="M0 3.2 C2.9 4.6 3.3 8.6 2.2 10.8 C1.5 12.2 0.6 12.8 0 12.9 C-0.6 12.8 -1.5 12.2 -2.2 10.8 C-3.3 8.6 -2.9 4.6 0 3.2 Z" fill={color} />
              <ellipse cx="-0.9" cy="6.6" rx="0.7" ry="1.6" fill="#ffffff" opacity="0.6" />
            </g>
            <rect x="-1.6" y="0.6" width="3.2" height="3.2" rx="0.6" fill="#14532d" />
          </g>
        );
      })}
    </>
  );
}

export default function RopeCorners() {
  // Only the two opposite corners: top left and bottom right.
  // On phones the bottom one sits just above the tab bar.
  const corner = 'pointer-events-none fixed z-50 w-32 h-32 md:w-52 md:h-52';
  return (
    <div aria-hidden="true">
      <svg viewBox="0 0 200 200" className={`${corner} left-0 top-[env(safe-area-inset-top)]`} overflow="visible">
        <Garland id="tl" />
      </svg>
      <svg
        viewBox="0 0 200 200"
        className={`${corner} right-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-0 -scale-x-100 -scale-y-100`}
      >
        <Garland id="br" />
      </svg>
    </div>
  );
}
