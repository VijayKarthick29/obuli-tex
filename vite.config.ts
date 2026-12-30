import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset base: the same dist/ works at a domain root, Netlify/Vercel,
  // or a GitHub Pages project subpath (/obuli-tex/) without rebuilding.
  base: './',
  plugins: [react()],
})
