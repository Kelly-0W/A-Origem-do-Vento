/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Cormorant Garamond', 'serif'],
        body: ['DM Sans', 'sans-serif'],
      },
      colors: {
        void: '#160f0c',
        panel: '#241815',
        'panel-border': 'rgba(219,180,120,0.18)',
        blood: {
          DEFAULT: '#87382c',
          dark: '#51231d',
          bright: '#cf765d',
        },
        forest: {
          DEFAULT: '#72553c',
          dark: '#39271f',
        },
        gold: '#d8ab65',
        mist: '#b5a48e',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: 0, transform: 'translateY(8px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        flicker: {
          '0%, 100%': { opacity: 1 },
          '45%': { opacity: 0.85 },
          '50%': { opacity: 0.6 },
          '55%': { opacity: 0.9 },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        flicker: 'flicker 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
