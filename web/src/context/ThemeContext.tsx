import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { Theme } from '../types';
import { useAuth } from './AuthContext';
import * as api from '../services/api';

type ResolvedTheme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme, persist?: boolean) => void;
}

const STORAGE_KEY = 'lockin-theme';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

function getInitialTheme(): Theme {
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      return stored;
    }
  }
  return 'dark';
}

// Remember where the last tap or click happened, so the theme change spreads from there.
let lastPointer: { x: number; y: number } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastPointer = { x: e.clientX, y: e.clientY };
    },
    { capture: true, passive: true }
  );
}

// An irregular, ink-like outline: a circle whose edge wobbles a little.
function inkShape(cx: number, cy: number, radius: number, phase: number[], wobble: number): string {
  const points: string[] = [];
  const n = 64;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w =
      0.5 * Math.sin(3 * a + phase[0]) + 0.3 * Math.sin(7 * a + phase[1]) + 0.2 * Math.sin(11 * a + phase[2]);
    const r = Math.max(0, radius * (1 + wobble * w));
    points.push(`${(cx + r * Math.cos(a)).toFixed(1)}px ${(cy + r * Math.sin(a)).toFixed(1)}px`);
  }
  return `polygon(${points.join(', ')})`;
}

function inkReveal(apply: () => void) {
  type VT = { ready: Promise<void> };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduced) {
    apply();
    return;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const { x, y } = lastPointer ?? { x: w - 40, y: 40 };
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const p = [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28];
  const drift = (d: number) => p.map((v, i) => v + d * (i + 1));

  const transition = doc.startViewTransition(apply);
  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            inkShape(x, y, 0, p, 0.18),
            inkShape(x, y, far * 0.3, drift(0.4), 0.18),
            inkShape(x, y, far * 0.7, drift(0.8), 0.12),
            inkShape(x, y, far * 1.25, drift(1.2), 0.08),
          ],
        },
        { duration: 1600, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    })
    .catch(() => {
      // the browser skipped the transition; the theme is already applied
    });
}

function applyThemeClass(resolved: ResolvedTheme) {
  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshUser } = useAuth();
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme;

  // Listen to OS theme preference changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Sync theme from authenticated user preferences when user logs in or refreshes
  useEffect(() => {
    if (user?.theme && (user.theme === 'dark' || user.theme === 'light' || user.theme === 'system')) {
      setThemeState(user.theme);
      window.localStorage.setItem(STORAGE_KEY, user.theme);
    }
  }, [user?.id, user?.theme]);

  // Apply class to <html> whenever resolvedTheme changes
  useEffect(() => {
    applyThemeClass(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = useCallback(
    (nextTheme: Theme, persist = false) => {
      const nextResolved: ResolvedTheme = nextTheme === 'system' ? systemTheme : nextTheme;
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
      if (nextResolved !== resolvedTheme) {
        // Spread the new theme across the screen like ink from where the user tapped.
        inkReveal(() => {
          flushSync(() => setThemeState(nextTheme));
          applyThemeClass(nextResolved);
        });
      } else {
        setThemeState(nextTheme);
      }

      if (persist && user) {
        api
          .updateUser({ theme: nextTheme })
          .then(() => refreshUser())
          .catch(() => {
            // Keep local theme applied even if background save fails
          });
      }
    },
    [user, refreshUser, resolvedTheme, systemTheme]
  );

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
