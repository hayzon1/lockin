import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download } from 'lucide-react';

// LOCKIN Awards: a milestone gets a stage, spotlights and a padlock trophy
// cast in the metal of its tier. The share card is drawn on the device.

export interface Tier {
  days: number;
  title: string;
  metal: string;
  stops: [string, string, string];
  glow: string;
}

export const TIERS: Tier[] = [
  { days: 7, title: 'The First Lock', metal: 'Bronze', stops: ['#f6d2b0', '#c27a44', '#6b3417'], glow: '#f59e0b' },
  { days: 14, title: 'The Fortnight Vault', metal: 'Silver', stops: ['#ffffff', '#b4b4bd', '#4b4b55'], glow: '#e4e4e7' },
  { days: 21, title: 'The Anchor', metal: 'Sapphire', stops: ['#dbeafe', '#3b82f6', '#172554'], glow: '#60a5fa' },
  { days: 30, title: 'The Thirty', metal: 'Gold', stops: ['#fff3c4', '#e6b34a', '#7c4f0f'], glow: '#fbbf24' },
  { days: 60, title: 'The Emerald Vault', metal: 'Emerald', stops: ['#d1fae5', '#10b981', '#053b2b'], glow: '#10b981' },
  { days: 90, title: 'Bulletproof', metal: 'Obsidian', stops: ['#f4f4f5', '#3f3f46', '#050507'], glow: '#d4b072' },
];

export function tierFor(days: number): Tier {
  return TIERS.find((t) => t.days === days) ?? TIERS[0];
}

// The trophy as SVG markup, so the same art is used on screen and in the share card.
// Each trophy gets its own gradient ids: with several on one page, shared ids would
// make every trophy take the colours of the first one.
let trophyCount = 0;

export function trophySvg(t: Tier, engrave?: string, shine = false): string {
  return trophyMarkup(t, engrave, shine).replace(/lkt-/g, `lkt${++trophyCount}-`);
}

function trophyMarkup(t: Tier, engrave?: string, shine = false): string {
  const [hi, mid, lo] = t.stops;
  // A light sweep clipped to the lock, only on screen (not in the share card).
  const sweep = shine
    ? `<clipPath id="lkt-clip"><rect x="38" y="98" width="124" height="98" rx="20"/><path d="M53.5 108 V78 a46.5 46.5 0 0 1 93 0 V108 H129.5 V78 a29.5 29.5 0 0 0 -59 0 V108 Z"/></clipPath>
  <g clip-path="url(#lkt-clip)"><rect class="lk-trophy-sweep" x="-60" y="30" width="40" height="200" fill="url(#lkt-sweep)" transform="skewX(-18)"/></g>`
    : '';
  const text = engrave
    ? `<text x="100" y="236.8" text-anchor="middle" font-family="'JetBrains Mono Variable', monospace" font-size="7.5" font-weight="700" letter-spacing="2.6" fill="#3b2a0a">${engrave}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%">
  <defs>
    <linearGradient id="lkt-m" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset=".7" stop-color="${lo}"/><stop offset="1" stop-color="${mid}"/>
    </linearGradient>
    <linearGradient id="lkt-s" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${lo}"/><stop offset=".35" stop-color="${hi}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/>
    </linearGradient>
    <linearGradient id="lkt-g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8a6322"/><stop offset=".3" stop-color="#f3dca0"/><stop offset=".55" stop-color="#c9a15a"/><stop offset=".8" stop-color="#f6e6b8"/><stop offset="1" stop-color="#8a6322"/>
    </linearGradient>
    <linearGradient id="lkt-k" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b1b1f"/><stop offset="1" stop-color="#050507"/>
    </linearGradient>
    <radialGradient id="lkt-key" cx=".5" cy=".4" r=".6">
      <stop offset="0" stop-color="#a7f3d0"/><stop offset=".5" stop-color="#10b981"/><stop offset="1" stop-color="#022c1f"/>
    </radialGradient>
    <linearGradient id="lkt-sweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="lkt-halo" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="${t.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="100" cy="120" rx="96" ry="96" fill="url(#lkt-halo)"/>
  <path d="M62 108 V78 a38 38 0 0 1 76 0 V108" fill="none" stroke="url(#lkt-s)" stroke-width="17" stroke-linecap="round"/>
  <path d="M66 104 V78 a34 34 0 0 1 24 -32.5" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>
  <rect x="38" y="98" width="124" height="98" rx="20" fill="url(#lkt-m)"/>
  <rect x="42" y="102" width="116" height="90" rx="17" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.5"/>
  <path d="M38 118 L62 98 H110 L38 170 Z" fill="#ffffff" fill-opacity=".16"/>
  <path d="M162 150 L162 176 A20 20 0 0 1 142 196 L120 196 Z" fill="#000000" fill-opacity=".18"/>
  <circle cx="100" cy="138" r="12" fill="url(#lkt-key)"/>
  <path d="M94 144 H106 L103 168 H97 Z" fill="url(#lkt-key)"/>
  <circle cx="100" cy="138" r="12" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="1"/>
  ${sweep}
  <rect x="58" y="200" width="84" height="12" rx="3" fill="url(#lkt-k)"/>
  <rect x="58" y="200" width="84" height="1.6" fill="url(#lkt-g)"/>
  <rect x="40" y="212" width="120" height="40" rx="5" fill="url(#lkt-k)"/>
  <rect x="40" y="228" width="120" height="12" fill="url(#lkt-g)"/>
  <rect x="40" y="212" width="120" height="1.2" fill="#ffffff" fill-opacity=".18"/>
  ${text}
</svg>`;
}

export function prettyDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export const SPARKS = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${((i * 53) % 92) + 4}%`,
  size: (i % 3) + 1.5,
  delay: `${(i * 0.37) % 3}s`,
}));

// days is the trophy (the run's length), todayIso the day it was earned, score the run's overall %.
export default function Award({ name, days, todayIso, runName, score, onClose }: { name: string; days: number; todayIso: string; runName?: string; score?: number | null; onClose: () => void }) {
  const tier = tierFor(days);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const year = todayIso.slice(0, 4);
  const pct = score != null ? `${Math.round(score)}%` : null;
  const runLine = runName ? `${runName}, finished${pct ? ` at ${pct}` : ''}.` : `A ${tier.days}-day run, done.`;

  const leave = () => {
    setLeaving(true);
    window.setTimeout(onClose, 700);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && leave();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const download = async () => {
    setBusy(true);
    try {
      const blob = await drawAwardCard(tier, name, todayIso, runLine);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lockin-award-${tier.days}-days.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className={`lk-award ${leaving ? 'is-leaving' : ''}`} style={{ ['--tier' as string]: tier.glow }} onClick={leave}>
      <div className="lk-award-beam lk-award-beam-l" aria-hidden="true" />
      <div className="lk-award-beam lk-award-beam-r" aria-hidden="true" />
      <div className="lk-award-floor" aria-hidden="true" />
      {SPARKS.map((s, i) => (
        <span key={i} className="lk-award-spark" aria-hidden="true" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay }} />
      ))}

      <div className="lk-award-stage" onClick={(e) => e.stopPropagation()}>
        <p className="lk-award-kicker">LOCKIN Awards {year}</p>
        <div className="lk-award-trophy">
          <div className="lk-award-trophy-inner" dangerouslySetInnerHTML={{ __html: trophySvg(tier, `${tier.days} DAYS`, true) }} />
        </div>
        <p className="lk-award-tier">
          {tier.metal} · {tier.days}-day run
        </p>
        <h2 className="lk-award-title">{tier.title}</h2>
        <p className="lk-award-to">
          Awarded to <span className="lk-award-name">{name || 'You'}</span>
        </p>
        <p className="lk-award-line">{runLine}</p>
        <p className="lk-award-date">{prettyDate(todayIso)}</p>
        <div className="lk-award-actions">
          <button type="button" onClick={download} disabled={busy} className="lk-ritual-btn inline-flex items-center gap-2">
            <Download className="w-4 h-4" />
            {busy ? 'Preparing...' : 'Download share card'}
          </button>
          <button type="button" onClick={leave} className="px-4 py-3 rounded-xl text-sm text-zinc-300 border border-white/15 hover:bg-white/5 cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function drawAwardCard(tier: Tier, name: string, todayIso: string, runLine: string): Promise<Blob> {
  return drawStageCard({
    svg: trophySvg(tier),
    engrave: `${tier.days} DAYS`,
    glow: tier.glow,
    kicker: `LOCKIN Awards ${todayIso.slice(0, 4)}`,
    tierLine: `${tier.metal} · ${tier.days}-day run`,
    title: tier.title,
    toLabel: 'Awarded to',
    name,
    line: runLine,
    dateIso: todayIso,
  });
}

export interface StageCard {
  svg: string; // the art, 200x260 viewBox
  engrave?: string; // text on the plinth band, drawn here because SVG images load no fonts
  glow: string;
  kicker: string;
  tierLine: string;
  title: string;
  toLabel: string;
  name: string;
  line: string;
  dateIso: string;
}

/** The 1080x1350 share card used by awards and rank-ups: spotlights, art, titles. */
export async function drawStageCard(o: StageCard): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load('400 120px "Instrument Serif"'),
      document.fonts.load('italic 400 80px "Instrument Serif"'),
      document.fonts.load('600 24px "JetBrains Mono Variable"'),
    ]);
  } catch {
    // fall back to system fonts
  }
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#06070c');
  bg.addColorStop(0.55, '#081210');
  bg.addColorStop(1, '#030405');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Spotlight beams from the top corners
  const beam = (x: number, dir: number) => {
    const grad = g.createLinearGradient(x, 0, W / 2, 760);
    grad.addColorStop(0, 'rgba(255,245,220,0.22)');
    grad.addColorStop(1, 'rgba(255,245,220,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, -20);
    g.lineTo(x + dir * 90, -20);
    g.lineTo(W / 2 + dir * 260, 820);
    g.lineTo(W / 2 - dir * 120, 820);
    g.closePath();
    g.fill();
  };
  beam(120, 1);
  beam(W - 120, -1);

  const halo = g.createRadialGradient(W / 2, 470, 0, W / 2, 470, 460);
  halo.addColorStop(0, hexA(o.glow, 0.35));
  halo.addColorStop(1, hexA(o.glow, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);

  g.save();
  g.translate(W / 2, 800);
  g.scale(1, 0.22);
  const floor = g.createRadialGradient(0, 0, 0, 0, 0, 380);
  floor.addColorStop(0, 'rgba(16,185,129,0.32)');
  floor.addColorStop(1, 'rgba(16,185,129,0)');
  g.fillStyle = floor;
  g.beginPath();
  g.arc(0, 0, 380, 0, Math.PI * 2);
  g.fill();
  g.restore();

  for (let i = 0; i < 70; i++) {
    const x = (i * 197) % W;
    const y = (i * 131) % 900;
    g.fillStyle = `rgba(255,236,190,${0.15 + ((i * 7) % 10) / 20})`;
    g.beginPath();
    g.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
    g.fill();
  }

  // Trophy (drawn without text: fonts do not load inside an SVG image)
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('trophy'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg);
  });
  const tw = 440;
  const th = tw * 1.3;
  const ty = 150;
  g.drawImage(img, (W - tw) / 2, ty, tw, th);
  g.textAlign = 'center';
  if (o.engrave) {
    g.fillStyle = '#3b2a0a';
    g.font = '700 20px "JetBrains Mono Variable", monospace';
    g.fillText(spaced(o.engrave), W / 2, ty + (236.8 / 260) * th);
  }

  const mono = (t: string, y: number, color: string, size: number) => {
    g.font = `600 ${size}px "JetBrains Mono Variable", ui-monospace, monospace`;
    g.fillStyle = color;
    g.fillText(spaced(t.toUpperCase()), W / 2, y);
  };
  mono(o.kicker, 110, 'rgba(230,204,154,0.95)', 26);
  mono(o.tierLine, 820, hexA(o.glow, 0.95), 22);
  g.font = '400 110px "Instrument Serif", Georgia, serif';
  g.fillStyle = '#ffffff';
  g.fillText(o.title, W / 2, 940);
  g.font = '400 40px "Instrument Serif", Georgia, serif';
  g.fillStyle = 'rgba(212,212,216,0.85)';
  g.fillText(o.toLabel, W / 2, 1020);
  g.font = 'italic 400 84px "Instrument Serif", Georgia, serif';
  g.fillStyle = '#e6cc9a';
  g.fillText(o.name || 'You', W / 2, 1100);
  g.font = '400 30px "Inter Variable", system-ui, sans-serif';
  g.fillStyle = 'rgba(212,212,216,0.8)';
  g.fillText(o.line, W / 2, 1165);
  mono(prettyDate(o.dateIso), 1215, 'rgba(161,161,170,0.9)', 20);
  mono('TOO TUFF / BULLETPROOF MINDSET', 1270, 'rgba(161,161,170,0.7)', 16);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

function spaced(t: string) {
  return t.split('').join(String.fromCharCode(8202));
}
function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
