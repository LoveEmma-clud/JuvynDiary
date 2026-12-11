const CACHE = "juvyndiary-shell-v7";
const SHELL = ["./", "./index.html", "./assets/seasonal/spring.webp", "./assets/seasonal/summer.webp", "./assets/seasonal/autumn.webp", "./assets/seasonal/winter.svg", "./assets/seasonal/spring.svg", "./assets/seasonal/summer.svg", "./assets/seasonal/autumn.svg"];
const STATIC_DESTINATIONS = new Set(["document", "script", "style", "image", "font"]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const isStaticAsset = request.destination
    ? STATIC_DESTINATIONS.has(request.destination)
    : /\.(?:webmanifest|ico|png|svg|webp|woff2?)$/i.test(url.pathname);

  // Never cache API calls, POSTs, or cross-origin responses that could contain user data.
  if (request.method !== "GET" || url.origin !== self.location.origin || !isStaticAsset) return;

  event.respondWith(
    fetch(request).then(async response => {
      if (response.ok && response.type !== "opaque") {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") return caches.match("./index.html");
      return Response.error();
    })
  );
});
