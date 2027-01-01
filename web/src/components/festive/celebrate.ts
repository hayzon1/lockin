import confetti from 'canvas-confetti';
import { prefersReducedMotion } from './season';

const COLORS = ['#fbbf24', '#f59e0b', '#fde68a', '#10b981', '#34d399', '#ffffff'];

// Two side cannons plus a burst in the middle, in gold and LOCKIN green.
export function celebrate(): void {
  if (prefersReducedMotion()) return;
  const end = Date.now() + 1500;
  const frame = () => {
    confetti({ particleCount: 4, angle: 60, spread: 65, origin: { x: 0, y: 0.8 }, colors: COLORS, zIndex: 9999 });
    confetti({ particleCount: 4, angle: 120, spread: 65, origin: { x: 1, y: 0.8 }, colors: COLORS, zIndex: 9999 });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
  confetti({
    particleCount: 110,
    spread: 110,
    startVelocity: 42,
    origin: { y: 0.35 },
    colors: COLORS,
    scalar: 0.95,
    zIndex: 9999,
  });
}
