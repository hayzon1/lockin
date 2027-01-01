// New Year festive window: January 1 to 7, in the user's own local time.
// After that everything festive switches itself off, no deploy needed.
// Add ?festive=newyear to the URL to preview it on any other day.

const LAST_DAY = 7;

export function newYearSeason(now: Date = new Date()): number | null {
  try {
    if (new URLSearchParams(window.location.search).get('festive') === 'newyear') {
      return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    }
  } catch {
    // ignore
  }
  return now.getMonth() === 0 && now.getDate() <= LAST_DAY ? now.getFullYear() : null;
}

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

// Same as readFlag/setFlag, but forgotten when the app or tab is closed.
export function readSessionFlag(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function setSessionFlag(key: string): void {
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    // storage can be unavailable, festive extras are optional
  }
}

export function setFlag(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // storage can be unavailable, festive extras are optional
  }
}
