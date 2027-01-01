// Each habit gets its own jewel tone, picked from its id so it never changes.
// Used only in small doses (a ring, a dot) so colour pops like gems in a vault.

export const JEWELS = [
  { name: 'emerald', hex: '#10b981' },
  { name: 'sapphire', hex: '#3b82f6' },
  { name: 'amber', hex: '#f59e0b' },
  { name: 'violet', hex: '#8b5cf6' },
  { name: 'coral', hex: '#fb7185' },
  { name: 'teal', hex: '#14b8a6' },
] as const;

export function jewelFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return JEWELS[h % JEWELS.length];
}

// A short tap on phones that support it (Android). iPhones ignore it.
export function haptic(ms = 12) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // not supported
  }
}
