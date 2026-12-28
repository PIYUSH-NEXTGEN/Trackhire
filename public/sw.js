/*
 * Trackit service worker: caches the app shell and every built asset so the app
 * opens and navigates offline after the first online visit.
 * User records live in IndexedDB, not in this cache.
 * Bump CACHE_NAME when the shell changes in a way that needs a fresh cache.
 */
const CACHE_NAME = 'trackit-shell-v6'
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/fonts/caveat-latin-700.woff2',
]

/**
 * Reads the Vite build manifest and adds every built JS/CSS asset to the cache.
 * This includes lazy route chunks, so pages that were never opened online still
 * work offline. Failures here do not stop the shell from working.
 */
async function precacheBuildAssets(cache) {
  try {
    const response = await fetch('/manifest.json', { cache: 'no-store' })
    if (!response.ok) return
    const manifest = await response.json()
    const urls = new Set()
    for (const entry of Object.values(manifest)) {
      if (!entry || typeof entry !== 'object') continue
      if (typeof entry.file === 'string') urls.add(`/${entry.file}`)
      if (Array.isArray(entry.css)) {
        for (const css of entry.css) if (typeof css === 'string') urls.add(`/${css}`)
      }
      if (Array.isArray(entry.assets)) {
        for (const asset of entry.assets) if (typeof asset === 'string') urls.add(`/${asset}`)
      }
    }
    await Promise.all(
      [...urls].map((url) =>
        cache.add(url).catch(() => {
          // One missing asset should not break installation of the rest.
        }),
      ),
    )
  } catch {
    // Offline install: the runtime fetch handler caches assets when they are loaded.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_SHELL)
        await precacheBuildAssets(cache)
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        const client = clients.find((item) => 'focus' in item)
        if (client) return client.focus()
        return self.clients.openWindow('/')
      }),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Navigations: try the network first (fresh HTML), fall back to the cached shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy))
          }
          return response
        })
        .catch(() =>
          // ignoreVary: static servers may send `Vary: Origin`; the shell is the same.
          caches.match('/index.html', { ignoreVary: true }).then(
            (cached) =>
              cached ||
              new Response('Trackit is offline and the app shell is not cached yet.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              }),
          ),
        ),
    )
    return
  }

  // Static assets: serve from cache first, otherwise fetch and cache a copy.
  event.respondWith(
    // ignoreVary: module/script requests carry Origin headers that cache.add() lacks.
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached
      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(
          () =>
            new Response('', {
              status: 504,
              statusText: 'Offline',
            }),
        )
    }),
  )
})
