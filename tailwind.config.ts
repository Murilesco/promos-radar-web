import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: ['./src/components/**/*.{ts,tsx}', './src/app/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        primary: { DEFAULT: 'var(--primary)', foreground: 'var(--primary-foreground)' },
        secondary: { DEFAULT: 'var(--secondary)', foreground: 'var(--secondary-foreground)' },
        destructive: { DEFAULT: 'var(--destructive)', foreground: 'var(--destructive-foreground)' },
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        accent: { DEFAULT: 'var(--accent)', foreground: 'var(--accent-foreground)' },
        card: { DEFAULT: 'var(--card)', foreground: 'var(--card-foreground)' },
        popover: { DEFAULT: 'var(--popover)', foreground: 'var(--popover-foreground)' },
        // Tokens do design system (src/styles/temas.css): bg-ds-surface, text-ds-text-2…
        ds: {
          bg: 'var(--ds-bg)',
          surface: 'var(--ds-surface)',
          'surface-2': 'var(--ds-surface-2)',
          'surface-3': 'var(--ds-surface-3)',
          'surface-4': 'var(--ds-surface-4)',
          border: 'var(--ds-border)',
          'border-2': 'var(--ds-border-2)',
          'border-3': 'var(--ds-border-3)',
          primary: 'var(--ds-primary)',
          success: 'var(--ds-success)',
          warning: 'var(--ds-warning)',
          danger: 'var(--ds-danger)',
          info: 'var(--ds-info)',
          text: 'var(--ds-text)',
          'text-2': 'var(--ds-text-2)',
          'text-3': 'var(--ds-text-3)',
          'text-4': 'var(--ds-text-4)',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        'ds-card': 'var(--ds-shadow-card)',
        'ds-card-hover': 'var(--ds-shadow-card-hover)',
      },
    },
  },
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  plugins: [require('tailwindcss-animate')],
}
export default config
