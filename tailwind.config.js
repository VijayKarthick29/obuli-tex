/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: 'hsl(var(--card))',
        'card-foreground': 'hsl(var(--card-foreground))',
        primary: 'hsl(var(--primary))',
        'primary-foreground': 'hsl(var(--primary-foreground))',
        border: 'hsl(var(--border))',
        muted: 'hsl(var(--muted))',
        'muted-foreground': 'hsl(var(--muted-foreground))',
        ink: '#070910',
        tex: {
          silk: '#7B2CBF',
          gold: '#D4AF37',
          brightgold: '#F0C75E',
          amber: '#F59E0B',
          navy: '#0F172A',
          charcoal: '#1E293B',
          cream: '#FCFAF7'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        serif: ['Cinzel', 'Playfair Display', 'serif'],
        display: ['Cinzel', 'Playfair Display', 'serif'],
        bill: ['"Courier New"', 'Courier', 'monospace']
      },
      boxShadow: {
        gold: '0 20px 60px -24px rgba(212, 175, 55, 0.45)',
        panel: '0 30px 80px -40px rgba(0, 0, 0, 0.9)'
      }
    },
  },
  plugins: [],
}
