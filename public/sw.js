const CACHE_NAME = 's28-digital-v8';
const STATIC_CACHE_NAME = 's28-static-v8';
const IMAGE_CACHE_NAME = 's28-images-v8';

const ASSETS_TO_CACHE = [
  '/',
  '/icon.png'
];

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (![CACHE_NAME, STATIC_CACHE_NAME, IMAGE_CACHE_NAME].includes(cacheName)) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);  if (url.pathname.startsWith('/__/')) return;

  // Skip non-GET requests, manifest.json, Vite dev requests, and Firestore/Firebase Auth endpoints
  if (
    request.method !== 'GET' || 
    url.pathname === '/manifest.json' ||
    url.pathname.endsWith('manifest.json') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.endsWith('.tsx') ||
    url.pathname.endsWith('.ts') ||
    url.pathname.endsWith('.jsx') ||
    url.searchParams.has('v') ||
    url.searchParams.has('t') ||
    url.pathname.includes('/@vite') ||
    url.pathname.includes('/@id') ||
    url.pathname.includes('/@fs') ||
    url.pathname.includes('/node_modules/') ||
    url.pathname.includes('virtual:') ||
    url.hostname.includes('firestore.googleapis.com') || 
    url.hostname.includes('identitytoolkit.googleapis.com') || 
    url.hostname.includes('securetoken.googleapis.com')
  ) {
    return;
  }

  // Strategy for Images: Cache-First, then Network with background cache update
  if (
    request.destination === 'image' || 
    url.pathname.endsWith('.png') || 
    url.pathname.endsWith('.jpg') || 
    url.pathname.endsWith('.jpeg') || 
    url.pathname.endsWith('.svg') || 
    url.pathname.endsWith('.webp')
  ) {
    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(request);
        if (cachedResponse) {
          // Update cache in background
          fetch(request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(request, networkResponse.clone());
            }
          }).catch(() => {});
          return cachedResponse;
        }
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response('', { status: 404, statusText: 'Not Found' });
        }
      })
    );
    return;
  }

  // Strategy for Static Assets (JS, CSS, Fonts): Stale-While-Revalidate
  if (
    request.destination === 'script' || 
    request.destination === 'style' || 
    request.destination === 'font' || 
    url.pathname.includes('/assets/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css')
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(request);
        const fetchPromise = fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const contentType = networkResponse.headers.get('content-type') || '';
            // Only cache valid asset responses, not HTML fallbacks
            if (!contentType.includes('text/html')) {
              cache.put(request, networkResponse.clone());
            }
          }
          return networkResponse;
        }).catch(() => null);

        if (cachedResponse) {
          const contentType = cachedResponse.headers.get('content-type') || '';
          if (!contentType.includes('text/html')) {
            return cachedResponse;
          }
        }
        const netResp = await fetchPromise;
        if (netResp) {
          const contentType = netResp.headers.get('content-type') || '';
          if (!contentType.includes('text/html')) {
            return netResp;
          }
        }
        return new Response('', { status: 404, statusText: 'Not Found' });
      })
    );
    return;
  }

  // Strategy for HTML/Navigation: Network-First with Cache fallback
  event.respondWith(
    fetch(request)
      .catch(async () => {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) return cachedResponse;
        if (request.mode === 'navigate') {
          const fallback = await caches.match('/');
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      })
  );
});
