import type { Config } from 'tailwindcss';

// Montez Productions brand, dark only. Component styles live in src/styles.css.
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: '#03031A',
        hero: '#020214',
        fg: '#EEEBFF',
        lead: '#B4B8D6',
        strong: '#D9D7EE',
        muted: '#9AA0C3',
        dim: '#7C82AE',
        primary: '#7570FF',
        accent: '#A98BFA',
        live: '#4ADE80',
        'live-fg': '#86EFAC',
        danger: '#FF6B81',
        'danger-fg': '#FF9AA8'
      },
      fontFamily: {
        heading: ['"Funnel Display"', 'Geist', 'sans-serif'],
        body: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'monospace']
      }
    }
  },
  plugins: []
};

export default config;
