import { motion, useScroll, useSpring } from 'framer-motion';
import AutoPlay from '../components/landing/AutoPlay';
import LandingHeader from '../components/landing/LandingHeader';
import HeroBeat from '../components/landing/HeroBeat';
import ProblemBeat from '../components/landing/ProblemBeat';
import SolutionBeat from '../components/landing/SolutionBeat';
import LongGoalBeat from '../components/landing/LongGoalBeat';
import WindowBeat from '../components/landing/WindowBeat';
import RitualBeat from '../components/landing/RitualBeat';
import StreakBeat from '../components/landing/StreakBeat';
import ProofBeat from '../components/landing/ProofBeat';
import StepsBeat from '../components/landing/StepsBeat';
import TooTuffBadge from '../components/TooTuffBadge';
import FestiveBackdrop from '../components/festive/FestiveBackdrop';

interface LandingPageProps {
  onLogin: () => void;
  onGetStarted: () => void;
}

export default function LandingPage({ onLogin, onGetStarted }: LandingPageProps) {
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <div className="isolate min-h-screen bg-zinc-50 text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100">
      <FestiveBackdrop />
      <LandingHeader onLogin={onLogin} />
      <AutoPlay />
      <motion.div
        aria-hidden
        style={{ scaleX: bar }}
        className="fixed left-0 right-0 top-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)] z-20 h-0.5 origin-left bg-emerald-500"
      />
      <main>
        <HeroBeat />
        <ProblemBeat />
        <SolutionBeat />
        <LongGoalBeat />
        <WindowBeat />
        <RitualBeat />
        <StreakBeat />
        <ProofBeat />
        <StepsBeat onGetStarted={onGetStarted} />
      </main>
      <footer className="border-t border-zinc-200/60 px-6 py-10 text-center dark:border-zinc-800/60">
        <TooTuffBadge />
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-500">LOCKIN is made to help you build a bulletproof mindset, one day at a time.</p>
      </footer>
    </div>
  );
}
