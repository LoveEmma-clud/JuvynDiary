import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

function createFetchHarness(fetchImpl = async () => new Response("asset"), cachedResponse = undefined) {
  let fetchHandler;
  let fetchCalls = 0;
  const writes = [];
  const matches = [];
  const cache = {
    async put(request, response) {
      writes.push({ request, response });
    },
    async match(request) {
      matches.push(request);
      return typeof cachedResponse === "function" ? cachedResponse(request) : cachedResponse;
    },
  };
  const context = {
    URL,
    Response,
    fetch: async request => {
      fetchCalls += 1;
      return fetchImpl(request);
    },
    caches: {
      async open() {
        return cache;
      },
    },
    self: {
      location: { origin: "https://diary.example" },
      registration: { scope: "https://diary.example/" },
      addEventListener(type, handler) {
        if (type === "fetch") fetchHandler = handler;
      },
    },
  };
  runInNewContext(source, context);
  assert.equal(typeof fetchHandler, "function");
  return {
    writes,
    matches,
    get fetchCalls() { return fetchCalls; },
    async dispatch(request) {
      let responsePromise;
      const event = {
        request,
        respondWith(value) {
          responsePromise = value;
        },
      };
      fetchHandler(event);
      return responsePromise;
    },
  };
}

test("service worker leaves JSON/API, JavaScript fallback paths, and writes uncached", async () => {
  const harness = createFetchHarness();
  for (const request of [
    { url: "https://diary.example/api/diaries.json", method: "GET", destination: "", mode: "cors" },
    { url: "https://diary.example/scripts/app.js", method: "GET", destination: "", mode: "cors" },
    { url: "https://diary.example/images/photo.webp", method: "POST", destination: "", mode: "cors" },
  ]) {
    assert.equal(await harness.dispatch(request), undefined);
  }
  assert.equal(harness.fetchCalls, 0);
  assert.equal(harness.writes.length, 0);
});

test("service worker does not intercept cross-origin assets", async () => {
  const harness = createFetchHarness();
  const response = await harness.dispatch({
    url: "https://cdn.example/image.webp",
    method: "GET",
    destination: "image",
    mode: "cors",
  });
  assert.equal(response, undefined);
  assert.equal(harness.fetchCalls, 0);
  assert.equal(harness.writes.length, 0);
});

test("service worker caches a successful same-origin static GET", async () => {
  const harness = createFetchHarness();
  const responsePromise = harness.dispatch({
    url: "https://diary.example/assets/seasonal/spring.webp",
    method: "GET",
    destination: "image",
    mode: "cors",
  });
  assert.ok(responsePromise, "static GET should be handled by respondWith");
  const response = await responsePromise;
  assert.equal(response.ok, true);
  assert.equal(harness.fetchCalls, 1);
  assert.equal(harness.writes.length, 1);
  assert.equal(harness.writes[0].request.url, "https://diary.example/assets/seasonal/spring.webp");
});

test("service worker does not cache unsuccessful same-origin responses", async () => {
  const harness = createFetchHarness(async () => new Response("not found", { status: 404 }));
  const response = await harness.dispatch({
    url: "https://diary.example/assets/missing.webp",
    method: "GET",
    destination: "image",
    mode: "cors",
  });
  assert.equal(response.status, 404);
  assert.equal(harness.fetchCalls, 1);
  assert.equal(harness.writes.length, 0);
});

test("service worker serves a cached static asset when the network is unavailable", async () => {
  const cachedResponse = new Response("cached seasonal asset");
  const harness = createFetchHarness(async () => {
    throw new Error("offline");
  }, cachedResponse);
  const response = await harness.dispatch({
    url: "https://diary.example/assets/seasonal/spring.webp",
    method: "GET",
    destination: "image",
    mode: "cors",
  });
  assert.equal(await response.text(), "cached seasonal asset");
  assert.equal(harness.fetchCalls, 1);
  assert.equal(harness.writes.length, 0);
});

test("service worker falls back to the cached app shell for an offline navigation", async () => {
  const shell = new Response("cached app shell");
  const harness = createFetchHarness(async () => {
    throw new Error("offline");
  }, request => request instanceof URL && request.href === "https://diary.example/index.html" ? shell : undefined);
  const response = await harness.dispatch({
    url: "https://diary.example/notes/entry-1",
    method: "GET",
    destination: "document",
    mode: "navigate",
  });
  assert.equal(await response.text(), "cached app shell");
  assert.equal(harness.fetchCalls, 1);
  assert.equal(harness.writes.length, 0);
  assert.equal(harness.matches.length, 1);
  assert.equal(harness.matches[0].href, "https://diary.example/index.html");
});


test("service worker never stores successful navigation responses", async () => {
  const harness = createFetchHarness(async () => new Response("account-specific route"));
  const response = await harness.dispatch({
    url: "https://diary.example/notes/private",
    method: "GET",
    destination: "document",
    mode: "navigate",
  });
  assert.equal(await response.text(), "account-specific route");
  assert.equal(harness.fetchCalls, 1);
  assert.equal(harness.writes.length, 0);
  assert.equal(harness.matches.length, 0);
});


test("service worker does not cache authorization-bearing static requests", async () => {
  const harness = createFetchHarness();
  const response = await harness.dispatch({
    url: "https://diary.example/assets/account-scoped.webp",
    method: "GET",
    destination: "image",
    mode: "cors",
    headers: new Headers({ authorization: "Bearer test-only-placeholder" }),
  });
  assert.equal(response, undefined);
  assert.equal(harness.fetchCalls, 0);
  assert.equal(harness.writes.length, 0);
});


test("service worker does not cache static responses marked private or no-store", async () => {
  for (const cacheControl of ["private, max-age=60", "public, no-store"]) {
    const harness = createFetchHarness(async () => new Response("account-scoped image", {
      headers: { "cache-control": cacheControl },
    }));
    const response = await harness.dispatch({
      url: "https://diary.example/assets/profile.webp",
      method: "GET",
      destination: "image",
      mode: "cors",
    });
    assert.equal(await response.text(), "account-scoped image");
    assert.equal(harness.writes.length, 0, cacheControl);
  }
});

test("service worker does not cache static responses that vary by cookie", async () => {
  const harness = createFetchHarness(async () => new Response("cookie-scoped image", {
    headers: { vary: "Accept-Encoding, Cookie" },
  }));
  const response = await harness.dispatch({
    url: "https://diary.example/assets/profile.webp",
    method: "GET",
    destination: "image",
    mode: "cors",
  });
  assert.equal(await response.text(), "cookie-scoped image");
  assert.equal(harness.writes.length, 0);
});
