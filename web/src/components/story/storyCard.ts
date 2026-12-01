import type { DailyStory } from '../../types';

const W = 1080;
const H = 1920;
const GREEN = '#10b981';
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trim()}…`;
}

function prettyDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** Draws the story as a phone-sized (1080 x 1920) picture and returns it as a PNG. */
export async function renderStoryCard(story: DailyStory): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a0a0b');
  bg.addColorStop(1, '#07150f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Rings, like the LOCKIN mark
  ctx.strokeStyle = 'rgba(16,185,129,0.14)';
  ctx.lineWidth = 3;
  for (const r of [260, 420, 580, 740]) {
    ctx.beginPath();
    ctx.arc(W - 60, 80, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(W - 60, 80, 0, W - 60, 80, 620);
  glow.addColorStop(0, 'rgba(16,185,129,0.22)');
  glow.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 800);

  const pad = 96;
  const inner = W - pad * 2;
  let y = 150;

  // Brand
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(pad + 28, y - 14, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pad + 28, y - 14, 11, 0, Math.PI * 2);
  ctx.fillStyle = GREEN;
  ctx.fill();
  ctx.fillStyle = '#fafafa';
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText('LOCKIN', pad + 80, y);

  // Date
  y += 130;
  ctx.fillStyle = GREEN;
  ctx.font = `500 32px ${MONO}`;
  ctx.fillText(prettyDate(story.date).toUpperCase(), pad, y);

  // Headline
  y += 40;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 82px ${FONT}`;
  const headLines = wrap(ctx, story.headline, inner).slice(0, 3);
  for (const l of headLines) {
    y += 96;
    ctx.fillText(l, pad, y);
  }

  // Story
  y += 40;
  ctx.fillStyle = '#d4d4d8';
  ctx.font = `400 42px ${FONT}`;
  for (const l of wrap(ctx, story.body, inner).slice(0, 14)) {
    y += 62;
    ctx.fillText(l, pad, y);
  }

  // Stats
  y += 90;
  const chips: string[] = [];
  if (story.habitsTotal > 0) chips.push(`${story.habitsDone}/${story.habitsTotal} habits`);
  if (story.tasksTotal > 0) chips.push(`${story.tasksDone}/${story.tasksTotal} tasks`);
  ctx.font = `600 34px ${FONT}`;
  let x = pad;
  for (const c of chips) {
    const w = ctx.measureText(c).width + 56;
    ctx.fillStyle = 'rgba(16,185,129,0.14)';
    ctx.strokeStyle = 'rgba(16,185,129,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y - 46, w, 70, 35);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(c, x + 28, y);
    x += w + 20;
  }

  // Things done
  y += 40;
  const items = story.doneItems.slice(0, 5);
  ctx.font = `400 36px ${FONT}`;
  for (const item of items) {
    y += 66;
    ctx.fillStyle = GREEN;
    ctx.font = `700 36px ${FONT}`;
    ctx.fillText('✓', pad, y);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = `400 36px ${FONT}`;
    ctx.fillText(fit(ctx, item, inner - 64), pad + 64, y);
  }

  // Footer
  ctx.fillStyle = '#71717a';
  ctx.font = `500 30px ${MONO}`;
  ctx.fillText(`${window.location.host || 'lockin'}  ·  stay locked in`, pad, H - 120);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png');
  });
}
