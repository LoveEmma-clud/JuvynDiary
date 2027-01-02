const CACHE = "juvyndiary-shell-v14";
const SHELL = ["./", "./index.html", "./palette.css", "./assets/seasonal/spring.webp", "./assets/seasonal/summer.webp", "./assets/seasonal/autumn.webp", "./assets/seasonal/winter.webp"];
const STATIC_DESTINATIONS = new Set(["script", "style", "image", "font"]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key.startsWith("juvyndiary-shell-") && key !== CACHE).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const isStaticAsset = request.destination
    ? STATIC_DESTINATIONS.has(request.destination)
    : /\\.(?:webmanifest|ico|png|svg|webp|woff2?)$/i.test(url.pathname);

  // Never cache API calls, POSTs, cross-origin responses, or explicitly authenticated
  // requests: an image/script URL must not turn an auth-scoped response into shared cache data.
  if (request.method !== "GET" || url.origin !== self.location.origin || request.headers?.has("authorization")) return;

  // A same-origin navigation can still contain account-specific HTML. Keep it
  // network-first and never persist its response in Cache Storage.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(new URL("./index.html", self.registration.scope))) || Response.error();
      })
    );
    return;
  }

  if (!isStaticAsset) return;

  event.respondWith(
    fetch(request).then(async response => {
      const cacheControl = response.headers?.get("cache-control") || "";
      const vary = response.headers?.get("vary") || "";
      const isPrivateResponse = /(?:^|,)\\s*(?:private|no-store)\\b/i.test(cacheControl);
      const variesByCookie = /(?:^|,)\\s*cookie\\s*(?:,|$)/i.test(vary);

      // Cache Storage is shared across sessions. Respect explicit HTTP privacy
      // directives and cookie-varying responses even when the URL looks static.
      if (response.ok && response.type !== "opaque" && !isPrivateResponse && !variesByCookie) {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    }).catch(async () => {
      // Keep offline reads inside this app's namespace; global caches.match()
      // could return another same-origin app's response for an identical URL.
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      return Response.error();
    })
  );
});
