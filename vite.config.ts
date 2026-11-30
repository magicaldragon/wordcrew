import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  version: string
}

/**
 * Publishes the app version as a tiny `version.json` marker (and exposes it to
 * the bundle via `__APP_VERSION__`). The running client fetches this marker to
 * detect a deployed MAJOR version bump and offer a reload; minor/patch releases
 * stay silent because the service worker auto-updates them.
 */
const versionMarker: Plugin = {
  name: 'wordcrew-version-marker',
  configureServer(server) {
    server.middlewares.use('/version.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify({ version: pkg.version }))
    })
  },
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ version: pkg.version }),
    })
  },
}

// https://vitejs.dev/config/
export default defineConfig({
  // Relative asset paths so the build works both from a domain root (web/PWA)
  // and from file:// (offline APK packaging).
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    rollupOptions: {
      output: {
        // Keep the rarely-changing libraries in their own long-lived chunks so an
        // app-code release does not invalidate them in the browser/PWA cache.
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          // The pronunciation dictionary is ~4 MB and only ever needed for voice answers
          // (dynamic import). Its own chunk keeps it out of the always-loaded vendor
          // bundle and out of the precache manifest — it is cached on first voice use.
          if (id.includes('cmu-pronouncing-dictionary')) return 'pronunciations';
          // PDF.js is only needed once the admin opens the lesson builder.
          if (id.includes('pdfjs-dist')) return 'vendor-pdf';
          if (id.includes('/firebase/firestore/') || id.includes('/@firebase/firestore/')) return 'vendor-firestore';
          if (id.includes('/firebase/auth/') || id.includes('/@firebase/auth/')) return 'vendor-auth';
          if (id.includes('/firebase/') || id.includes('/@firebase/')) return 'vendor-firebase';
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return 'vendor-react';
          return 'vendor';
        },
      },
    },
  },
  plugins: [
    react(),
    versionMarker,
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'WordCrew — Vocabulary practice for class',
        short_name: 'WordCrew',
        description:
          'A classroom vocabulary tool for 2+ players: one describes the word, the crew guesses. CEFR packs Pre-A1 to B2, works offline.',
        categories: ['education'],
        theme_color: '#0d0d14',
        background_color: '#0d0d14',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // `/__/auth/*` and `/__/firebase/*` are Firebase's sign-in helper pages, proxied
        // by the Worker onto this origin (see services/firebase.ts). They are real pages
        // from Firebase, not the SPA, so the navigation fallback must not answer them with
        // the cached index.html — that would leave the popup/redirect handshake with
        // nothing to load.
        navigateFallbackDenylist: [/^\/__\//, /^\/api\//],
        // Precache the app shell (hashed JS/CSS + fonts + icons).
        // Audio is deliberately NOT precached: it is cached on first play so the
        // install stays light, then playback keeps working offline. The pronunciation
        // dictionary is treated the same way — too big to force on players who never
        // speak, cached the first time a voice answer needs it.
        globPatterns: ['**/*.{js,css,html,svg,woff2,png,jpg}'],
        globIgnores: ['**/pronunciations-*.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/pronunciations-.*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'wordcrew-pronunciations',
              expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/audio/'),
            handler: 'CacheFirst',
            options: {
              // v4 marks the "full-length cues" batch: times-up / result / countdown-go were
              // replaced by their full originals, and the skip / play-again files were renamed.
              // The cache is CacheFirst with a one-year TTL, so keeping the old name would
              // leave the shorter files playing on devices that installed the PWA earlier.
              cacheName: 'wordcrew-audio-v4',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
