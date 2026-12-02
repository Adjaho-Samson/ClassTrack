/* ==========================================================================
   ClassTrack V2 — service-worker.js
   Mise en cache de la COQUE d'application uniquement (HTML, CSS, JS, images,
   bibliothèques vendor).

   Règles de sécurité :
     · aucune requête vers l'API n'est mise en cache ;
     · aucune réponse contenant des données privées n'est mise en cache ;
     · les jetons QR et jetons d'authentification ne sont jamais stockés ;
     · seules les requêtes GET de même origine sont interceptées.
   ========================================================================== */

const VERSION = 'classtrack-v2.1.0';
const CACHE_PREFIX = 'classtrack-';
const SHELL_CACHE = VERSION + '-shell';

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

/* Les URL absolues évitent toute ambiguïté lors d'un déploiement sous /ClassTrack/. */
function shellUrl(path) {
  return new URL(path, self.registration.scope).href;
}

const SHELL_URLS = new Set(SHELL_ASSETS.map(shellUrl));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS.map(shellUrl)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* API, jetons et données privées : réseau uniquement, jamais de cache. */
  if (/(^|\/)api(?:\/|$)/.test(url.pathname) || url.search.includes('token')) {
    return;
  }

  /* Navigation : réseau d'abord, repli sur la coque si elle est disponible. */
  if (request.mode === 'navigate') {
    const indexUrl = shellUrl('./index.html');

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE)
              .then((cache) => cache.put(indexUrl, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          return (await caches.match(indexUrl))
            || (await caches.match(shellUrl('./')))
            || Response.error();
        })
    );
    return;
  }

  /* Ressources publiques de la coque : stale-while-revalidate. */
  if (SHELL_URLS.has(url.href)) {
    event.respondWith(
      caches.match(url.href).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(SHELL_CACHE)
                .then((cache) => cache.put(url.href, copy))
                .catch(() => {});
            }
            return response;
          })
          .catch(() => cached || Response.error());

        return cached || network;
      })
    );
  }
});
