// Stars twinkling in the background, behind all the app content.

// Small deterministic generator so the sky looks the same on every render.
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const DOTS = Array.from({ length: 40 }, (_, i) => ({
  top: rand(i + 1) * 100,
  left: rand(i + 101) * 100,
  size: 1 + Math.round(rand(i + 201) * 2),
  delay: rand(i + 301) * 4,
  duration: 2 + rand(i + 401) * 3,
  tone: i % 5,
}));

const SPARKLES = Array.from({ length: 8 }, (_, i) => ({
  top: rand(i + 501) * 100,
  left: rand(i + 601) * 100,
  size: 7 + Math.round(rand(i + 701) * 6),
  delay: rand(i + 801) * 5,
  duration: 3 + rand(i + 901) * 3,
}));

const TONES = [
  'bg-amber-400 dark:bg-amber-200',
  'bg-zinc-400 dark:bg-white',
  'bg-amber-300 dark:bg-amber-100',
  'bg-emerald-400 dark:bg-emerald-300',
  'bg-zinc-300 dark:bg-white',
];

export default function FestiveSky() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-70">
      {DOTS.map((d, i) => (
        <span
          key={i}
          className={`ny-star absolute rounded-full ${TONES[d.tone]}`}
          style={{
            top: `${d.top}%`,
            left: `${d.left}%`,
            width: d.size,
            height: d.size,
            animationDelay: `${d.delay}s`,
            animationDuration: `${d.duration}s`,
          }}
        />
      ))}
      {SPARKLES.map((s, i) => (
        <svg
          key={`s${i}`}
          viewBox="0 0 24 24"
          className="ny-star absolute text-amber-400/80 dark:text-amber-200/80"
          style={{
            top: `${s.top}%`,
            left: `${s.left}%`,
            width: s.size,
            height: s.size,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        >
          <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill="currentColor" />
        </svg>
      ))}
    </div>
  );
}
