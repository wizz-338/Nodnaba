import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' keeps every asset path relative, so the build works on
// https://<user>.github.io/<repo>/ regardless of the repository name.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    // 산군 호조's art stays files of their own (PNG and JSON requested as
    // such, never inlined); every other asset as before
    assetsInlineLimit: (file) => (file.includes('san-gun-hojo/art/') ? false : undefined),
    rollupOptions: {
      // check.html is the developer-only Supabase self-test page;
      // games/mordy/ is MORDY: Endless Hunt, a page of its own (Three.js);
      // games/san-gun-hojo/ is 무화비즘 : 산군 호조 (Canvas 2D, the director's
      // review build: not in the GAME menu yet)
      input: { main: 'index.html', check: 'check.html', mordy: 'games/mordy/index.html', sanGunHojo: 'games/san-gun-hojo/index.html' },
    },
  },
})
