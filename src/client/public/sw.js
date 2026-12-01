/* Facil — service worker (PWA Fase 2, release 0.15.0).
 *
 * Escopo minimo e seguro:
 * - navegacoes: rede primeiro, cai para o shell em cache quando offline;
 * - assets e demais GETs mesma origem: cache primeiro, rede como fundo;
 * - `/api/*`, `/build-info.json` e o proprio `/sw.js`: NUNCA passam pelo SW.
 */
const SHELL = "facil-shell-v1";
// Lista injetada no build (`scripts/inject-sw-precache.mjs`): shell + todos
// os chunks com hash. Em dev (sem injeção), cai para o mínimo.
const CORE = ["__PRECACHE_ASSETS__"];
const BYPASS = ["/sw.js", "/build-info.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (BYPASS.includes(url.pathname)) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL).then((cache) => cache.put("/index.html", copy));
          return response;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (hit) =>
        hit ||
        fetch(event.request).then((response) => {
          const copy = response.clone();
          caches.open(SHELL).then((cache) => cache.put(event.request, copy));
          return response;
        }),
    ),
  );
});
