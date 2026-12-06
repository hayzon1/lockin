import { useRef } from 'react';
import type { ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring } from 'framer-motion';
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
  children: (progress: MotionValue<number>) => ReactNode;
}

/**
 * A tall section with a pinned screen inside it. `progress` goes 0 to 1 as the
 * user scrolls through the section, and back down when they scroll up.
 * With reduced motion the section is one normal screen showing the final state.
 */
export default function ScrollStage({ heightVh = 220, children }: ScrollStageProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 260, damping: 32, mass: 0.3 });
  const still = useMotionValue(1);
  const progress = reduce ? still : smooth;


  return (
    <motion.section ref={ref} className="relative" style={reduce ? undefined : { height: `${stageHeight(heightVh)}svh` }}>
      <div
        className={`flex flex-col items-center justify-center overflow-hidden px-6 pt-14 text-center ${
          reduce ? 'min-h-[100svh] py-20' : 'sticky top-0 h-[100svh]'
        }`}
      >
        {children(progress)}
      </div>
    </motion.section>
  );
}
