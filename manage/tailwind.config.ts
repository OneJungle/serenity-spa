import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FAF9F6',
        ink: '#2D2D2D',
        peach: '#E8B4A0',
        sage: {
          DEFAULT: '#7C9A82',
          dark: '#3E5C48',
          soft: '#E7F0E9',
        },
        ember: {
          950: '#FAF9F6',
          900: '#FFFFFF',
          850: '#F4F1EB',
          800: '#E7F0E9',
          700: '#E6E1D8',
        },
        bronze: {
          300: '#E8B4A0',
          400: '#5F7F66',
          500: '#7C9A82',
        },
        candle: '#7C9A82',
        cream: {
          DEFAULT: '#2D2D2D',
          muted: '#6F6A64',
        },
        ash: '#8A847C',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        sm: '0 1px 2px rgba(45, 45, 45, 0.06)',
      },
    },
  },
  plugins: [],
}

export default config
