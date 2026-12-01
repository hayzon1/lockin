import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, ExternalLink, Target } from 'lucide-react';

// Set VITE_REQUIRE_INSTALL=false to switch the gate off without touching code.
const GATE_ENABLED = import.meta.env.VITE_REQUIRE_INSTALL !== 'false';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches
  );
}

function detect() {
  const ua = navigator.userAgent;
  const isIOS =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(ua);
  // Browsers inside other apps (Instagram, Facebook, TikTok, X, LinkedIn...) cannot install anything.
  const inAppBrowser = /FBAN|FBAV|Instagram|TikTok|musical_ly|Line\/|Twitter|LinkedInApp|Snapchat|; wv\)/i.test(ua);
  return { isIOS, isAndroid, isMobile: isIOS || isAndroid, inAppBrowser };
}

/** True when this visitor should be asked to add LOCKIN to their home screen. */
export function shouldAskToInstall(): boolean {
  if (!GATE_ENABLED) return false;
  const { isMobile } = detect();
  return isMobile && !isStandalone();
}

function Step({ n, icon, title, text }: { n: number; icon: React.ReactNode; title: string; text: string }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.12 * n, duration: 0.4 }}
      className="flex items-center gap-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-4"
    >
      <div className="relative shrink-0 w-14 h-14 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
        {icon}
        <span className="absolute -top-2 -left-2 w-5 h-5 rounded-full bg-emerald-500 text-zinc-950 text-[11px] font-bold flex items-center justify-center">
          {n}
        </span>
      </div>
      <div className="text-left min-w-0">
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">{text}</p>
      </div>
    </motion.li>
  );
}

export default function InstallGate({ onSkip }: { onSkip: () => void }) {
  const { isIOS, isAndroid, inAppBrowser } = detect();
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showEscape, setShowEscape] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    // Safety valve: if a phone cannot install for some reason, the user is never locked out for good.
    const t = window.setTimeout(() => setShowEscape(true), 20000);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.clearTimeout(t);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setPrompt(null);
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <div className="min-h-full flex flex-col items-center justify-center px-6 py-10 max-w-md mx-auto text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 160, damping: 16 }}
          className="w-20 h-20 rounded-[22px] bg-zinc-950 border border-emerald-500/30 shadow-[0_0_40px_-8px_rgba(16,185,129,0.5)] flex items-center justify-center mb-6"
        >
          <Target className="w-9 h-9 text-emerald-400" />
        </motion.div>

        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
          One last step
        </p>
        <h1 className="text-2xl font-bold tracking-tight mt-2">Put LOCKIN on your home screen</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
          It opens like a real app, full screen, one tap away. You will check in every day, so keep it where you can reach it.
        </p>

        {installed ? (
          <div className="mt-8 w-full rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
            <Smartphone className="w-6 h-6 mx-auto text-emerald-500 mb-2" />
            <p className="text-sm font-semibold">Added. Now open LOCKIN from your home screen.</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Close this tab and tap the LOCKIN icon. You may need to log in once more there.
            </p>
          </div>
        ) : inAppBrowser ? (
          <div className="mt-8 w-full rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-left">
            <ExternalLink className="w-5 h-5 text-amber-500 mb-2" />
            <p className="text-sm font-semibold">Open this page in your real browser first</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
              You are inside another app. Tap the menu (the three dots or the share icon) and choose
              {isIOS ? ' "Open in Safari"' : ' "Open in Chrome" or "Open in browser"'}. Then add LOCKIN from there.
            </p>
          </div>
        ) : isIOS ? (
          <ol className="mt-8 w-full space-y-3">
            <Step n={1} icon={<Share className="w-6 h-6" />} title="Tap the Share button" text="It is the square with an arrow, at the bottom (or top) of Safari." />
            <Step n={2} icon={<PlusSquare className="w-6 h-6" />} title='Choose "Add to Home Screen"' text="Scroll down in the share menu until you see it." />
            <Step n={3} icon={<Smartphone className="w-6 h-6" />} title='Tap "Add", then open LOCKIN' text="Open it from your home screen. You will log in once more there." />
          </ol>
        ) : prompt ? (
          <button
            onClick={install}
            className="mt-8 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-3.5 transition-colors"
          >
            <Download className="w-5 h-5" />
            Install LOCKIN
          </button>
        ) : (
          <ol className="mt-8 w-full space-y-3">
            <Step n={1} icon={<MoreVertical className="w-6 h-6" />} title="Tap the menu" text="The three dots at the top right of your browser." />
            <Step n={2} icon={<PlusSquare className="w-6 h-6" />} title='Choose "Install app" or "Add to Home screen"' text={isAndroid ? 'The wording changes a little between phones.' : 'Look for it in the browser menu.'} />
            <Step n={3} icon={<Smartphone className="w-6 h-6" />} title="Open LOCKIN from your home screen" text="You may need to log in once more there." />
          </ol>
        )}

        {showEscape && !installed && (
          <button
            onClick={onSkip}
            className="mt-8 text-xs text-zinc-500 underline underline-offset-4 hover:text-zinc-700 dark:hover:text-zinc-300"
          >
            I cannot add it right now, continue in the browser
          </button>
        )}
      </div>
    </div>
  );
}
