import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        maastricht: '#06212c',
        harbor: '#0b2c3a',
        'slate-teal': '#10394a',
        moss: '#375c48',
        shamrock: '#4c9f7a',
        'meat-brown': '#eab73f',
        paradise: '#e94169',
        vanilla: '#cace9d',
        ivory: '#f4f6f0',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(2, 12, 17, 0.7)',
        glow: '0 0 24px -6px rgba(234, 183, 63, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
