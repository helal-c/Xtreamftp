var CACHE_NAME = 'xtremex-portal-v4.1.0';
var CORE_ASSETS = [
  './',
  './index.html',
  './classic.html',
  './design2.html',
  './design3.html',
  './manifest.json',
  './assets/css/style06c8.css?v=3.1.2',
  './assets/css/neon.css?v=4.0.0',
  './assets/css/line-health.css?v=4.1.0',
  './assets/js/catalog.js?v=4.1.0',
  './assets/js/app06c8.js?v=3.1.1',
  './assets/js/neon.js?v=4.1.0',
  './assets/js/line-health.js?v=4.1.0',
  './assets/js/unpkg.com_lucide@latest.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/xtremex-tab.png',
  './uploads/pop1.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME) { return caches.delete(key); }
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  var url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) { return; }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) { return cached; }
      return fetch(request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
