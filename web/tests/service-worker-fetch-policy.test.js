import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

function createFetchHarness(fetchImpl = async () => new Response("asset")) {
  let fetchHandler;
  let fetchCalls = 0;
  const writes = [];
  const cache = {
    async put(request, response) {
      writes.push({ request, response });
    },
    async match() {
      return undefined;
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
      addEventListener(type, handler) {
        if (type === "fetch") fetchHandler = handler;
      },
    },
  };
  runInNewContext(source, context);
  assert.equal(typeof fetchHandler, "function");
  return {
    writes,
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
