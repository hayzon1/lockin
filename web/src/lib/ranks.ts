// LOCKIN ranks, kept in step with RankService on the server.
// XP comes from showing up (each day's completion, weighted by how many habits were due),
// perfect days and trophies. A rank is never taken back.

export interface RankInfo {
  name: string;
  xp: number; // where the rank starts
  color: string;
  light: string;
}

export const RANKS: RankInfo[] = [
  { name: 'Novice', xp: 0, color: '#71717a', light: '#e4e4e7' },
  { name: 'Enthusiast', xp: 50, color: '#65a30d', light: '#d9f99d' },
  { name: 'Amateur', xp: 150, color: '#16a34a', light: '#bbf7d0' },
  { name: 'Regular', xp: 350, color: '#0d9488', light: '#99f6e4' },
  { name: 'Consistent', xp: 700, color: '#0284c7', light: '#bae6fd' },
  { name: 'Locked In', xp: 1200, color: '#059669', light: '#a7f3d0' },
  { name: 'Disciplined', xp: 2000, color: '#7c3aed', light: '#ddd6fe' },
  { name: 'Elite', xp: 3200, color: '#d97706', light: '#fde68a' },
  { name: 'Bulletproof', xp: 5000, color: '#a16207', light: '#f5e1b8' },
  { name: 'Legend', xp: 8000, color: '#be123c', light: '#fecdd3' },
];

let emblemCount = 0;

/**
 * The rank emblem as SVG markup (200x260, same frame as the trophies): a shield in the rank's
 * colour with chevrons that stack up through each band of three ranks, and a star for Legend.
 */
export function rankEmblemSvg(rank: number): string {
  const r = RANKS[Math.max(0, Math.min(rank, RANKS.length - 1))];
  const id = `lkr${++emblemCount}`;
  const chevrons = rank === RANKS.length - 1 ? 0 : (rank % 3) + 1;
  const band = Math.floor(rank / 3); // 0, 1, 2: thin, medium, gold-rimmed
  const rim = band >= 2 ? '#e6cc9a' : band === 1 ? '#e4e4e7' : 'rgba(255,255,255,0.35)';
  const chev = Array.from({ length: chevrons }, (_, i) => {
    const y = 150 - i * 26;
    return `<path d="M62 ${y} L100 ${y - 22} L138 ${y} L138 ${y + 14} L100 ${y - 8} L62 ${y + 14} Z" fill="url(#${id}-c)"/>`;
  }).join('');
  const star =
    rank === RANKS.length - 1
      ? `<path d="M100 78 L111 108 L143 108 L117 127 L127 158 L100 139 L73 158 L83 127 L57 108 L89 108 Z" fill="url(#${id}-c)"/>`
      : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="100%" height="100%">
  <defs>
    <linearGradient id="${id}-s" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${r.light}"/><stop offset=".45" stop-color="${r.color}"/><stop offset="1" stop-color="#0a0a0f"/>
    </linearGradient>
    <linearGradient id="${id}-c" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${r.light}"/>
    </linearGradient>
    <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7c5a1e"/><stop offset=".5" stop-color="#f3dfae"/><stop offset="1" stop-color="#7c5a1e"/>
    </linearGradient>
    <radialGradient id="${id}-h" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="${r.color}" stop-opacity=".45"/><stop offset="1" stop-color="${r.color}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="100" cy="115" rx="98" ry="98" fill="url(#${id}-h)"/>
  <path d="M100 18 L168 42 V112 C168 158 138 188 100 206 C62 188 32 158 32 112 V42 Z" fill="url(#${id}-s)" stroke="${rim}" stroke-width="4"/>
  <path d="M100 30 L157 50 V112 C157 150 133 176 100 192 C67 176 43 150 43 112 V50 Z" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  ${chev}${star}
  <rect x="40" y="218" width="120" height="30" rx="5" fill="#0b0b10"/>
  <rect x="40" y="228" width="120" height="10" fill="url(#${id}-g)"/>
</svg>`;
}

export function rankColor(rank: number): string {
  return RANKS[Math.max(0, Math.min(rank, RANKS.length - 1))].color;
}
