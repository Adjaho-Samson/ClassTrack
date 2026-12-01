/* ==========================================================================
   ClassTrack V2 — service-worker.js
   Mise en cache de la COQUE d'application uniquement (HTML, CSS, JS, images,
   bibliothèques vendor).

   Règles de sécurité respectées :
     · aucune requête vers l'API (/api/) n'est mise en cache ;
     · aucune réponse contenant des données privées n'est mise en cache ;
     · les jetons QR (toujours fournis par le backend) ne sont jamais stockés ;
     · seules les requêtes GET de même origine sont interceptées.
   ========================================================================== */

const VERSION = 'classtrack-v2.0.0';
const SHELL_CACHE = VERSION + '-shell';

/* Coquille de l'application (fichiers statiques publics uniquement) */
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/css/main.css',
  './assets/css/components.css',
  './assets/css/dashboard.css',
  './assets/css/auth.css',
  './assets/css/responsive.css',
  './assets/images/icon.svg',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/icon-180.png',
  './assets/images/icon-maskable-512.png',
  './assets/images/favicon-32.png',
  './assets/vendor/lucide.min.js',
  './assets/vendor/chart.umd.js',
  './assets/vendor/qrcode.js',
  './assets/vendor/html5-qrcode.min.js',
  './assets/js/config.js',
  './assets/js/utils.js',
  './assets/js/icons.js',
  './assets/js/store.js',
  './assets/js/mock-data.js',
  './assets/js/api.js',
  './assets/js/ui.js',
  './assets/js/charts.js',
  './assets/js/notifications.js',
  './assets/js/geolocation.js',
  './assets/js/qr-display.js',
  './assets/js/scanner.js',
  './assets/js/router.js',
  './assets/js/auth.js',
  './assets/js/app.js',
  './assets/js/pages/shared.js',
  './assets/js/pages/admin-dashboard.js',
  './assets/js/pages/admin-classes.js',
  './assets/js/pages/admin-users.js',
  './assets/js/pages/admin-sessions.js',
  './assets/js/pages/admin-history.js',
  './assets/js/pages/manager-dashboard.js',
  './assets/js/pages/manager-sessions.js',
  './assets/js/pages/manager-location.js',
  './assets/js/pages/manager-qr.js',
  './assets/js/pages/manager-students.js',
  './assets/js/pages/student-dashboard.js',
  './assets/js/pages/student-scan.js',
  './assets/js/pages/student-history.js',
  './assets/js/pages/student-stats.js',
  './assets/js/pages/notifications-page.js',
  './assets/js/pages/profile-page.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn('[ClassTrack SW] installation partielle :', err))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  /* On ne traite que les requêtes GET de même origine */
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* 1. API & données privées : JAMAIS de cache */
  if (url.pathname.startsWith('/api') || url.pathname.includes('/api/') || url.search.includes('token')) {
    return;
  }

  /* 2. Navigation : réseau d'abord, repli sur la coque mise en cache */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  /* 3. Ressources statiques de la coque : stale-while-revalidate */
  const cacheKey = './' + url.pathname.replace(/^\/+/, '');
  if (SHELL_ASSETS.indexOf(cacheKey) > -1) {
    event.respondWith(
      caches.match(cacheKey).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  /* 4. Tout le reste : réseau uniquement */
});
