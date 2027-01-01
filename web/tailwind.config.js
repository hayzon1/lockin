/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Luxury type: refined serif for display, clean grotesque for UI, mono for micro-labels.
      fontFamily: {
        sans: ['"Inter Variable"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', '"Times New Roman"', 'serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      // Motion with weight: slow start, soft landing, no bounce.
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.65, 0, 0.35, 1)',
        heavy: 'cubic-bezier(0.65, 0, 0.35, 1)',
      },
      transitionDuration: {
        DEFAULT: '320ms',
      },
      colors: {
        champagne: {
          200: '#f3e3c3',
          300: '#e6cc9a',
          400: '#d4b072',
          500: '#c0975a',
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        border: 'hsl(var(--border))',
        emerald: {
          500: '#10b981',
          600: '#059669',
        }
      },
    },
  },
  plugins: [],
}
