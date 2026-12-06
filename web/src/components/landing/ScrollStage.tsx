import { useRef } from 'react';
import type { ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { BeatLabel } from './Beat';
import type { MotionValue } from 'framer-motion';

/**
 * How strongly scrolling moves the story. 1 is the original feel, 1.5 means every scroll
 * moves the story half as far again. The pinned part of each beat gets shorter by this much.
 */
export const SCROLL_SENSITIVITY = 1.5;

const stageHeight = (vh: number) => 100 + (vh - 100) / SCROLL_SENSITIVITY;

interface ScrollStageProps {
  /** How long the beat lasts, in screen heights (svh). */
  heightVh?: number;
  /** Name of this chapter. Shown while the screen slides in, so the gap after the last chapter is never empty. */
  teaser?: string;
  children: (progress: MotionValue<number>) => ReactNode;
}

/**
 * A tall section with a pinned screen inside it. `progress` goes 0 to 1 as the
 * user scrolls through the section, and back down when they scroll up.
 * With reduced motion the section is one normal screen showing the final state.
 */
export default function ScrollStage({ heightVh = 220, teaser, children }: ScrollStageProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 260, damping: 32, mass: 0.3 });
  const still = useMotionValue(1);
  const progress = reduce ? still : smooth;

  // 0 when the section's top edge is at the bottom of the window, 1 when it reaches the top.
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ['start end', 'start start'] });
  const teaserIn = useTransform(enter, [0.45, 0.8], [0, 1]);
  const teaserOut = useTransform(progress, [0, 0.04], [1, 0]);
  const teaserOpacity = useTransform([teaserIn, teaserOut], ([a, b]: number[]) => a * b);

  return (
    <motion.section ref={ref} className="relative" style={reduce ? undefined : { height: `${stageHeight(heightVh)}svh` }}>
      <div
        className={`flex flex-col items-center justify-center overflow-hidden px-6 pt-14 text-center ${
          reduce ? 'min-h-[100svh] py-20' : 'sticky top-0 h-[100svh]'
        }`}
      >
        {teaser && !reduce && (
          <motion.div
            aria-hidden
            style={{ opacity: teaserOpacity }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-500 dark:text-zinc-400">Next chapter</p>
            <BeatLabel>{teaser}</BeatLabel>
            <ChevronDown className="h-5 w-5 animate-bounce text-emerald-600 dark:text-emerald-400" />
          </motion.div>
        )}
        {children(progress)}
      </div>
    </motion.section>
  );
}
