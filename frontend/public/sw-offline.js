/**
 * sw-offline.js — Service Worker PWA Hors-Ligne (Harmonie-Retrouvailles)
 * 100 % modulaire : permet d'ouvrir les pages et de consulter les données en cache sans Internet.
 */
const SHELL_CACHE = 'hr-shell-v1';
const ASSETS_CACHE = 'hr-assets-v1';
const API_CACHE = 'hr-api-v1';

const CORE_SHELL_URLS = [
  '/',
  '/index.html',
  '/login.html',
  '/admin-login.html',
  '/parent-dashboard.html',
  '/teacher-dashboard.html',
  '/prefet-dashboard.html',
  '/admin-dashboard.html',
  '/compta-dashboard.html',
  '/rh-dashboard.html',
  '/pointage.html',
  '/inscription.html',
  '/lecteur.html',
  '/parent-activation.html',
  '/manifest.json',
  '/responsive.js',
  '/offline-sync.js',
  '/favicon.svg',
  '/models/tiny_face_detector_model-weights_manifest.json',
  '/models/face_landmark_68_model-weights_manifest.json',
  '/models/face_recognition_model-weights_manifest.json'
];

// Routes API autorisées en lecture hors-ligne (jamais auth / admin / visio / R2)
const CACHEABLE_API_PREFIXES = [
  '/api/etudiants',
  '/api/rapports',
  '/api/parent/enfants',
  '/api/bibliotheque',
  '/api/rh/pointages',
  '/api/utilisateurs'
];

const EXTERNAL_CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.allSettled(
        CORE_SHELL_URLS.map(async (url) => {
          try {
            const resp = await fetch(url, { cache: 'reload' });
            if (resp && resp.ok) {
              await cache.put(url, resp);
            }
          } catch (_) {
            // Ignorer silencieusement une URL absente en dev
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([SHELL_CACHE, ASSETS_CACHE, API_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !allowed.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event && event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'CLEAR_API_CACHE') {
    event.waitUntil(caches.delete(API_CACHE));
  } else if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isCacheableApiGet(url, request) {
  if (url.origin !== self.location.origin) return false;
  if (!url.pathname.startsWith('/api/')) return false;
  if (url.searchParams.has('action')) return false;
  if (!request.headers.has('Authorization')) return false;
  return CACHEABLE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

async function networkFirstWithCache(request, cacheName, fallbackMatcher) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackMatcher) {
      const alt = await fallbackMatcher(cache);
      if (alt) return alt;
    }
    throw err;
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    fetchPromise.catch(() => {});
    return cached;
  }

  const networkResponse = await fetchPromise;
  if (networkResponse) return networkResponse;
  return new Response('Ressource indisponible hors connexion.', { status: 503 });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Ne jamais intercepter Vite HMR ni OneSignal
  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/__vite') ||
    url.hostname.includes('onesignal.com')
  ) {
    return;
  }

  // 1. Requêtes API en lecture : Network-First avec secours hors-ligne
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    if (!isCacheableApiGet(url, request)) return;
    event.respondWith(
      networkFirstWithCache(request, API_CACHE).catch(
        () =>
          new Response(
            JSON.stringify({
              offline: true,
              message: 'Hors connexion et aucune donnée locale en cache pour cette vue.'
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          )
      )
    );
    return;
  }

  // 2. Navigations HTML (y compris cleanUrls Vercel /login -> /login.html)
  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirstWithCache(request, SHELL_CACHE, async (cache) => {
        if (!url.pathname.endsWith('.html') && url.pathname !== '/') {
          const withHtml = await cache.match(url.pathname + '.html');
          if (withHtml) return withHtml;
        }
        return (await cache.match('/index.html')) || (await cache.match('/'));
      }).catch(() => new Response('<h1>Mode hors connexion</h1><p>Page non encore mise en cache.</p>', {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      }))
    );
    return;
  }

  // 3. Ressources statiques locales (assets Vite, modèles face-api, JS/CSS/images)
  if (url.origin === self.location.origin) {
    const isLocalDev = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (isLocalDev) {
      event.respondWith(networkFirstWithCache(request, ASSETS_CACHE));
    } else {
      event.respondWith(staleWhileRevalidate(request, ASSETS_CACHE));
    }
    return;
  }

  // 4. CDN externes (Tailwind, Lucide, face-api, Google Fonts)
  if (EXTERNAL_CDN_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith('.' + host))) {
    event.respondWith(staleWhileRevalidate(request, ASSETS_CACHE));
  }
});
