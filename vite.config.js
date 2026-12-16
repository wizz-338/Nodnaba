import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' keeps every asset path relative, so the build works on
// https://<user>.github.io/<repo>/ regardless of the repository name.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      // check.html is the developer-only Supabase self-test page;
      // games/mordy/ is MORDY: Endless Hunt, a page of its own (Three.js)
      input: { main: 'index.html', check: 'check.html', mordy: 'games/mordy/index.html' },
    },
  },
})
