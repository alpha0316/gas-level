import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// base './' lets the build run from any folder: Vercel, Netlify, GitHub Pages or a plain web host
export default defineConfig(({ mode }) => ({
  base: './',
  // `npm run dev:phone` serves https, because phones only share motion with secure pages
  plugins: [react(), ...(mode === 'phone' ? [basicSsl()] : [])],
  // listen on the local network too, so a phone on the same Wi-Fi can open the app
  server: { host: true },
  preview: { host: true },
  build: { target: 'es2020', chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
}));
