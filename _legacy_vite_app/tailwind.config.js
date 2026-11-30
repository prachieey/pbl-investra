/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Midnight Black / Electric Cobalt / Acid Lime Brand System
        midnight: '#030407',
        page: '#030407',
        surface: {
          1: '#080B12',
          2: '#0D121C',
          3: '#131A28',
          DEFAULT: '#080B12',
        },

        // Text hierarchy
        ink: {
          primary: '#F2F5FB',
          secondary: '#A3ADC2',
          tertiary: '#6B7690',
        },

        // Electric Cobalt scale
        cobalt: {
          300: '#6C9CF5',
          400: '#3C7BEA',
          500: '#1558c9',
          700: '#0E3F94',
          tint: 'rgba(21, 88, 201, 0.18)',
          glow: 'rgba(21, 88, 201, 0.35)',
        },

        // Acid Lime scale
        acid: {
          300: '#E3FF6B',
          400: '#d4ff24',
          600: '#9CC20E',
          tint: 'rgba(212, 255, 36, 0.12)',
        },

        // Semantic colours
        coral: {
          DEFAULT: '#FF5C70',
          tint: 'rgba(255, 92, 112, 0.12)',
        },
        amber: {
          brand: '#F5B84B',
          tint: 'rgba(245, 184, 75, 0.12)',
        },
        slate: {
          neutral: '#8A94AB',
        },

        // Semantic aliases
        investra: {
          page: '#030407',
          surface: '#080B12',
          elevated: '#0D121C',
          card: 'rgba(255, 255, 255, 0.035)',
          border: 'rgba(255, 255, 255, 0.08)',
          'border-subtle': 'rgba(255, 255, 255, 0.04)',
          'border-strong': 'rgba(60, 123, 234, 0.45)',
          positive: '#d4ff24',
          negative: '#FF5C70',
          neutral: '#8A94AB',
          warning: '#F5B84B',
          info: '#6C9CF5',
        },
      },
      fontFamily: {
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        heading: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        ui: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        tabular: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        'card': '16px',
        'panel': '20px',
        'modal': '24px',
      },
      boxShadow: {
        'glass-1': '0 4px 24px -1px rgba(0, 0, 0, 0.55), inset 0 1px 0 0 rgba(255, 255, 255, 0.07)',
        'glass-1-hover': '0 10px 32px -2px rgba(0, 0, 0, 0.7), 0 0 22px -4px rgba(21, 88, 201, 0.25), inset 0 1px 0 0 rgba(255, 255, 255, 0.1)',
        'glass-2': '0 8px 32px -2px rgba(0, 0, 0, 0.65), inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
        'glass-3': '0 24px 64px -4px rgba(0, 0, 0, 0.88), 0 0 28px -4px rgba(21, 88, 201, 0.28)',
        'cobalt-sm': '0 0 16px rgba(21, 88, 201, 0.35)',
        'lime-sm': '0 0 14px rgba(212, 255, 36, 0.26)',
      },
      animation: {
        'fade-up': 'fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'fade-in': 'fadeIn 0.25s ease-out forwards',
        'scale-up': 'scaleUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scaleUp: {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};
