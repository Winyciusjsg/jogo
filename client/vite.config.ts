import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' funciona no GitHub Pages; allow '..' libera a pasta shared/
export default defineConfig({
  base: './',
  server: { fs: { allow: ['..'] } },
  build: { target: 'es2022' },
  plugins: [VitePWA({
    registerType: 'autoUpdate',
    workbox: { maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
    manifest: {
      name: 'Meu RPG', short_name: 'Meu RPG', lang: 'pt-BR',
      start_url: './', scope: './',
      display: 'fullscreen', orientation: 'landscape',
      background_color: '#16213a', theme_color: '#16213a',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
  })],
});
