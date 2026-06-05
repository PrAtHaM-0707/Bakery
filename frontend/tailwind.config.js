/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bgMain: '#0d0e12',
        bgSidebar: 'rgba(22, 24, 33, 0.7)',
        bgCard: 'rgba(30, 33, 45, 0.45)',
        bgCardHover: 'rgba(36, 40, 56, 0.65)',
        borderColor: 'rgba(255, 255, 255, 0.08)',
        borderColorFocus: 'rgba(236, 72, 153, 0.4)',
        primaryPink: '#ec4899',
        primaryHover: '#db2777',
        primaryGlow: 'rgba(236, 72, 153, 0.25)',
        accentGold: '#f59e0b',
        accentGlow: 'rgba(245, 158, 11, 0.2)',
        textMain: '#f3f4f6',
        textMuted: '#9ca3af',
        successGreen: '#10b981',
        dangerRed: '#ef4444'
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        outfit: ['Outfit', 'sans-serif']
      }
    },
  },
  plugins: [],
}
