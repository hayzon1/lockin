// A small Christmas cap that sits on the LOCKIN logo during the festive week.
export default function SantaHat({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={`pointer-events-none drop-shadow-sm ${className}`}>
      <path d="M12 44 C16 24 30 10 46 12 C52 13 56 18 58 24 C52 22 46 24 44 30 C42 36 44 42 46 46 Z" fill="#dc2626" />
      <path d="M12 44 C16 24 30 10 46 12 C40 16 32 26 28 44 Z" fill="#ef4444" opacity="0.6" />
      <rect x="6" y="40" width="46" height="12" rx="6" fill="#f8fafc" />
      <circle cx="58" cy="26" r="6" fill="#f8fafc" />
    </svg>
  );
}
