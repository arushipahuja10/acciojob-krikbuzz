import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        maastricht: '#06212c',
        harbor: '#0b2936',
        'slate-teal': '#123747',
        moss: '#375c48',
        shamrock: '#4c9f7a',
        'meat-brown': '#eab73f',
        paradise: '#e94169',
        vanilla: '#cace9d',
        ivory: '#f4f6f0',
        crimson: '#c81e32',
        aqua: '#2ec4b6',
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-2': 'var(--bg-surface-2)',
        inset: 'var(--bg-inset)',
        'ink-primary': 'var(--text-primary)',
        'ink-secondary': 'var(--text-secondary)',
        'ink-muted': 'var(--text-muted)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
      },
    },
  },
  plugins: [],
};

export default config;
