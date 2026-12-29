/* ==========================================================================
   Dr. Anish Kharal PWA Service Worker
   - Precaches core assets and the Offline Interactive Eye Vision Test
   - Serves /offline.html automatically when navigating while offline
   ========================================================================== */

const CACHE_NAME = "drkharal-pwa-v7";
const OFFLINE_URL = "/offline.html";

const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/publications.html",
  "/offline.html",
  "/assets/css/styles.css?v=20261229f",
  "/assets/css/styles.css",
  "/assets/js/feed.js?v=20261229f",
  "/assets/js/app.js?v=20261229f",
  "/data/publications.json",
  "/manifest.webmanifest",
  "/assets/icons/icon.svg",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Page navigations: Network-first, fall back to /offline.html (Interactive Eye Vision Test)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // 2. Daily publications JSON: Network-first with cached fallback
  if (url.pathname === "/data/publications.json") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/data/publications.json", clone));
          return response;
        })
        .catch(() => caches.match("/data/publications.json"))
    );
    return;
  }

  // 3. Static assets: Cache-first with background refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
