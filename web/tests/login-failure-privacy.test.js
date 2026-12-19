import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("failed-login endpoint persists only a masked email identifier", async () => {
  const source = await readFile(new URL("../../supabase/functions/record-login-failure/index.ts", import.meta.url), "utf8");
  assert.match(source, /function maskEmail\(email: string\): string/);
  assert.match(source, /const identifier = maskEmail\(email\)/);
  assert.match(source, /p_identifier: identifier/);
  assert.doesNotMatch(source, /p_identifier:\s*email/);
  assert.doesNotMatch(source, /console\.(?:log|info|error)\([^\n]*email/);
});

test("failed-login endpoint rejects malformed and oversized identifiers before recording", async () => {
  const source = await readFile(new URL("../../supabase/functions/record-login-failure/index.ts", import.meta.url), "utf8");
  assert.match(source, /email\.length > 254/);
  assert.match(source, /!\/\^\[\^\\s@\]\+@/);
  assert.ok(source.indexOf("return json(400, { message: \"Invalid identifier\" })") < source.indexOf("const identifier = maskEmail(email)"));
});

test("failed-login recording is rate-limited and never returns the submitted identifier", async () => {
  const source = await readFile(new URL("../../supabase/functions/record-login-failure/index.ts", import.meta.url), "utf8");
  assert.match(source, /if \(!recorded\) return json\(429/);
  assert.match(source, /return json\(200, \{ recorded: true \}\)/);
  assert.doesNotMatch(source, /return json\(200, \{[^}]*email/);
});

test("failed-login endpoint bounds raw request bytes before JSON parsing", async () => {
  const source = await readFile(new URL("../../supabase/functions/record-login-failure/index.ts", import.meta.url), "utf8");
  assert.match(source, /content-length/);
  assert.match(source, /request\.body\.getReader\(\)/);
  assert.match(source, /total \+= value\.byteLength/);
  assert.match(source, /if \(total > limit\)/);
  assert.match(source, /await reader\.cancel\(\)/);
  assert.match(source, /readBoundedBody\(request, 512\)/);
  assert.ok(source.indexOf("const rawBody = await readBoundedBody") < source.indexOf("JSON.parse(rawBody)"));
});

test("failed-login endpoint rejects non-object JSON payloads", async () => {
  const source = await readFile(new URL("../../supabase/functions/record-login-failure/index.ts", import.meta.url), "utf8");
  assert.match(source, /!payload \|\| typeof payload !== "object" \|\| Array\.isArray\(payload\)/);
  assert.ok(source.indexOf("Array.isArray(payload)") < source.indexOf("const email ="));
});


test("failed-login endpoint rejects oversized declared bodies before reading the stream", async () => {
  const source = await readFile(new URL("../../supabase/functions/record-login-failure/index.ts", import.meta.url), "utf8");
  const declaredLengthCheck = source.indexOf('declaredLength > 512');
  const streamRead = source.indexOf('readBoundedBody(request, 512)');
  assert.ok(declaredLengthCheck >= 0, "declared content length must be bounded");
  assert.ok(streamRead > declaredLengthCheck, "declared length must be checked before consuming the body");
  assert.match(source, /return json\(413, \{ message: "Request too large" \}\)/);
});
