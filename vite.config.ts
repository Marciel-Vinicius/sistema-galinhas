import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // O exceljs (~940 kB) só é usado ao exportar planilha. Fora do
        // precache ele não pesa na primeira abertura no celular.
        globIgnores: ['**/exceljs*.js'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // config.js nunca é cacheado: assim trocar as credenciais tem efeito imediato
        navigateFallbackDenylist: [/^\/config\.js$/],
        runtimeCaching: [
          {
            urlPattern: /\/config\.js$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'config' },
          },
        ],
      },
      manifest: {
        name: 'Controle de Galinhas',
        short_name: 'Galinhas',
        description: 'Controle de produção, plantel e financeiro da criação',
        lang: 'pt-BR',
        theme_color: '#0d1117',
        background_color: '#0d1117',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          grafico: ['recharts'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
})
