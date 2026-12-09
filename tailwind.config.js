/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./App.tsx",
    "./**/*.{tsx,ts,jsx,js}",
  ],
  theme: {
    extend: {
      keyframes: {
        slideIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        heroRise: {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'none' },
        },
        heroPaper: {
          from: { opacity: '0', transform: 'translateX(40px) rotate(-1deg)' },
          to: { opacity: '1', transform: 'rotate(-4deg)' },
        },
        heroGrow: {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
        heroFade: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        heroBreathe: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
      },
      animation: {
        slideIn: 'slideIn 0.2s ease-out',
        'hero-rise': 'heroRise 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'hero-paper': 'heroPaper 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) 0.3s both',
        'hero-grow': 'heroGrow 0.3s ease-out both',
        'hero-glow': 'heroFade 1.2s ease-out both, heroBreathe 6s ease-in-out 1.2s infinite',
      },
    },
  },
  plugins: [],
}
