/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gray: {
          750: '#374151',
          850: '#1f2937',
        },
        // FairPersona "passport and stamps" palette (design v1)
        paper: '#F6F3EC',
        line: '#E3DED2',
        ink: {
          DEFAULT: '#14161F',
          2: '#22252F',
          muted: '#5A5D6B',
          on: '#F6F3EC',
          'on-muted': '#A6A8B3',
        },
        signal: {
          DEFAULT: '#FF5B2E',
          text: '#C8381A',
          deep: '#A3300F',
          soft: '#FFE3D9',
        },
        verified: {
          DEFAULT: '#1F9D74',
          soft: '#DDF3EA',
        },
        stamp: {
          butter: '#FFE07A',
          lilac: '#D9CCFF',
          sky: '#BFE3FF',
          mint: '#C6EFD9',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        accent: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['Geist', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        hard: '4px 4px 0 #14161F',
        'hard-sm': '3px 3px 0 #14161F',
      },
      animation: {
        'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
