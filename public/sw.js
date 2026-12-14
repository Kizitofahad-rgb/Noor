// Noor Progressive Web App Service Worker (v5 - Complete Offline Sanctuary Edition)
const STATIC_CACHE = 'noor-static-v5';
const DYNAMIC_CACHE = 'noor-dynamic-v5';
const QURAN_CACHE = 'noor-quran-v5';
const AUDIO_CACHE = 'noor-audio-v5';
const FONTS_CACHE = 'noor-fonts-v5';

const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/noor_logo.jpg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

// Install: precache the core app shell + full production bundle manifest when available
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then(async (cache) => {
        await Promise.allSettled(
          PRECACHE_ASSETS.map((asset) => cache.add(asset).catch(() => null))
        );

        try {
          const manifestRes = await fetch('/precache-manifest.json', { cache: 'no-store' });
          if (manifestRes.ok) {
            const data = await manifestRes.json();
            if (Array.isArray(data.urls) && data.urls.length > 0) {
              await Promise.allSettled(
                data.urls.map((assetUrl) => cache.add(assetUrl).catch(() => null))
              );
            }
          }
        } catch {
          // Dev mode does not use dist/precache-manifest.json
        }
      })
      .then(() => self.skipWaiting())
  );
});

// Activate: clean up outdated caches and claim clients immediately
self.addEventListener('activate', (event) => {
  const currentCaches = [
    STATIC_CACHE,
    DYNAMIC_CACHE,
    QURAN_CACHE,
    AUDIO_CACHE,
    FONTS_CACHE,
  ];
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (!currentCaches.includes(cacheName)) {
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Receive runtime precache requests from the active app shell
self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'PRECACHE_RUNTIME_URLS' && Array.isArray(event.data.urls)) {
    const urls = event.data.urls.filter((u) => typeof u === 'string' && u.startsWith('http'));
    event.waitUntil(
      caches.open(STATIC_CACHE).then(async (cache) => {
        await Promise.allSettled(
          urls.map(async (rawUrl) => {
            try {
              const parsed = new URL(rawUrl);
              if (
                parsed.pathname.startsWith('/@vite') ||
                parsed.pathname.startsWith('/@react-refresh') ||
                parsed.pathname.startsWith('/api/')
              ) {
                return;
              }
              const existing = await cache.match(rawUrl);
              if (!existing) {
                const res = await fetch(rawUrl);
                if (res && res.ok) {
                  await cache.put(rawUrl, res);
                }
              }
            } catch {
              // Skip uncacheable runtime resource
            }
          })
        );
      })
    );
  }
});

// Fetch event: smart caching strategies tailored for offline Quran, App Shell & Audio access
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET') {
    return;
  }

  // Never intercept or cache Vite dev/HMR internals or non-offline API routes
  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/@id/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname === '/sw.js' ||
    url.searchParams.has('v') ||
    url.searchParams.has('t') ||
    url.searchParams.has('import') ||
    url.searchParams.has('direct') ||
    url.searchParams.has('html-proxy') ||
    (url.pathname.startsWith('/api/') && !url.pathname.includes('/api/quran'))
  ) {
    return;
  }

  // 1. Google Fonts Cache (Amiri, Playfair Display, Plus Jakarta Sans, Source Serif 4)
  if (url.origin.includes('fonts.googleapis.com') || url.origin.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.open(FONTS_CACHE).then((cache) => {
        return cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                cache.put(request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => cached);
        });
      })
    );
    return;
  }

  // 2. Quran Content & Tafsir API Caching (/api/quran/*, api.quran.com, alquran.cloud, jsdelivr tafsir)
  if (
    url.pathname.includes('/api/quran') ||
    url.origin.includes('api.alquran.cloud') ||
    url.origin.includes('api.quran.com') ||
    (url.origin.includes('cdn.jsdelivr.net') && url.pathname.includes('tafsir_api'))
  ) {
    event.respondWith(
      caches.open(QURAN_CACHE).then(async (cache) => {
        const cachedResponse = await cache.match(request);
        if (cachedResponse) {
          // Background revalidate when online without blocking instant offline/cached load
          fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                cache.put(request, networkResponse.clone());
              }
            })
            .catch(() => {});
          return cachedResponse;
        }

        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response(
            JSON.stringify({ error: 'Offline and Surah not cached yet' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }
      })
    );
    return;
  }

  // 3. Quran Audio Files (EveryAyah & MP3Quran servers)
  if (
    url.origin.includes('mp3quran.net') ||
    url.origin.includes('everyayah.com') ||
    url.origin.includes('verses.quran.com') ||
    url.pathname.endsWith('.mp3')
  ) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        try {
          const response = await fetch(request);
          if (response && (response.status === 200 || response.type === 'opaque')) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached;
        }
      })
    );
    return;
  }

  // 4. Navigation Requests (HTML / App Shell): Network first with instant cached fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            caches.open(STATIC_CACHE).then((cache) => {
              cache.put('/', networkResponse.clone());
              cache.put('/index.html', networkResponse.clone());
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const rootCached = await caches.match('/');
          if (rootCached) return rootCached;
          return caches.match('/index.html');
        })
    );
    return;
  }

  // 5. Static & Bundled Assets (JS chunks, CSS stylesheets, bundled images, icons, manifest)
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        if (!url.pathname.startsWith('/assets/')) {
          fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                caches.open(DYNAMIC_CACHE).then((cache) => {
                  cache.put(request, networkResponse);
                });
              }
            })
            .catch(() => {});
        }
        return cached;
      }

      return fetch(request)
        .then((networkResponse) => {
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type === 'opaque'
          ) {
            return networkResponse;
          }

          const responseToCache = networkResponse.clone();
          const targetCache = url.pathname.startsWith('/assets/') ? STATIC_CACHE : DYNAMIC_CACHE;
          caches.open(targetCache).then((cache) => {
            cache.put(request, responseToCache);
          });

          return networkResponse;
        })
        .catch(() => {
          if (request.destination === 'image') {
            return caches.match('/icon.svg');
          }
        });
    })
  );
});

// ============================================================================
// PUSH NOTIFICATIONS & NATIVE LOCK SCREEN / DESKTOP ALERTS
// ============================================================================
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: 'Noor · Words of Wisdom', body: event.data.text() };
    }
  }

  const title = data.title || 'Noor · Words of Wisdom';
  const options = {
    body: data.body || 'Pause for a quiet moment of wisdom and remembrance in Noor.',
    icon: data.icon || '/pwa-192x192.png',
    badge: '/icon.svg',
    image: data.image || undefined,
    tag: data.tag || 'noor-devotional-notification',
    renotify: Boolean(data.renotify),
    vibrate: [150, 75, 150],
    data: {
      url: data.url || '/?tab=home',
      timestamp: Date.now(),
      category: data.category || 'general',
    },
    actions: [
      { action: 'open', title: 'Read Wisdom' },
      { action: 'dismiss', title: 'Later' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const targetPath = event.notification.data?.url || '/?tab=home';
  const fullTargetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          try {
            client.postMessage({ type: 'NOOR_NAVIGATE', url: fullTargetUrl });
          } catch {}
          if ('navigate' in client && client.url !== fullTargetUrl) {
            try {
              client.navigate(fullTargetUrl);
            } catch {}
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(fullTargetUrl);
      }
    })
  );
});
