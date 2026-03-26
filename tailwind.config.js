/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#0d0d0f',
        surface: '#161618',
        card: '#1e1e22',
        'card-hover': '#26262c',
        border: '#2a2a30',
        red: {
          DEFAULT: '#e63946',
          light: '#ff6b6b',
          dark: '#c1121f',
          glow: 'rgba(230, 57, 70, 0.3)',
        },
        text: {
          primary: '#f0f0f5',
          secondary: '#9999aa',
          muted: '#555566',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'serif'],
        body: ['var(--font-body)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      boxShadow: {
        clay: '6px 6px 0px 0px rgba(230, 57, 70, 0.5), inset 0 1px 0 rgba(255,255,255,0.05)',
        'clay-sm': '3px 3px 0px 0px rgba(230, 57, 70, 0.4)',
        'clay-lg': '8px 8px 0px 0px rgba(230, 57, 70, 0.5), inset 0 1px 0 rgba(255,255,255,0.08)',
        'clay-dark': '6px 6px 0px 0px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)',
        glow: '0 0 20px rgba(230, 57, 70, 0.4)',
        'glow-lg': '0 0 40px rgba(230, 57, 70, 0.3)',
      },
      borderRadius: {
        clay: '16px',
        'clay-lg': '24px',
        'clay-xl': '32px',
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
        'slide-up': 'slideUp 0.5s ease-out',
        'fade-in': 'fadeIn 0.4s ease-out',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(230, 57, 70, 0.4)' },
          '50%': { boxShadow: '0 0 40px rgba(230, 57, 70, 0.7)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        slideUp: {
          from: { opacity: 0, transform: 'translateY(20px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
      },
    },
  },
  plugins: [],
}
