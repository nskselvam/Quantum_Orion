import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'Sora', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace']
      },
      colors: {
        bg: '#061120',
        panel: '#0c1a30',
        panelSoft: '#102341',
        borderSoft: '#1c335a',
        neon: '#2ef2d0',
        alert: '#ff5d5d',
        amber: '#f5b74a',
        ok: '#46e08b'
      },
      boxShadow: {
        panel: '0 16px 40px rgba(2, 8, 22, 0.45)'
      },
      backgroundImage: {
        'grid-noise': 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)'
      }
    }
  },
  plugins: []
};

export default config;
