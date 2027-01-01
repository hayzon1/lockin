import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './season';

// Soft fireworks bursting now and then behind the app, with gold glitter
// drifting down. Drawn on one canvas, paused while the tab is hidden.

const COLORS = ['#fbbf24', '#fde68a', '#34d399', '#10b981', '#f472b6', '#60a5fa', '#ffffff'];

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number };
type Flake = { x: number; y: number; vy: number; sway: number; phase: number; size: number; alpha: number };

export default function FestiveFireworks() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const sparks: Spark[] = [];
    const flakes: Flake[] = Array.from({ length: Math.round(Math.min(60, w / 22)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vy: 0.15 + Math.random() * 0.35,
      sway: 0.3 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      size: 0.8 + Math.random() * 1.8,
      alpha: 0.25 + Math.random() * 0.45,
    }));

    const burst = () => {
      const x = w * (0.15 + Math.random() * 0.7);
      const y = h * (0.12 + Math.random() * 0.35);
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const count = 46 + Math.floor(Math.random() * 24);
      const speed = 1.6 + Math.random() * 1.4;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.1;
        const s = speed * (0.6 + Math.random() * 0.4);
        const max = 70 + Math.random() * 40;
        sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, color, size: 1.2 + Math.random() * 1.2 });
      }
    };

    let raf = 0;
    let next = performance.now() + 1200;
    const tick = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const dark = document.documentElement.classList.contains('dark');

      if (now > next) {
        burst();
        if (Math.random() < 0.35) window.setTimeout(burst, 260);
        next = now + 3500 + Math.random() * 4000;
      }

      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.025;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const t = p.life / p.max;
        ctx.globalAlpha = t * (dark ? 0.8 : 0.6);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = dark ? '#fde68a' : '#f59e0b';
      for (const f of flakes) {
        f.y += f.vy;
        f.phase += 0.01;
        f.x += Math.sin(f.phase) * f.sway * 0.3;
        if (f.y > h + 5) {
          f.y = -5;
          f.x = Math.random() * w;
        }
        ctx.globalAlpha = f.alpha * (dark ? 1 : 0.7);
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 w-full h-full" />;
}
