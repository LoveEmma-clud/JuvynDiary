import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

test("Supabase setup guide documents every migration in executable order", async () => {
  const setup = await readFile(new URL("../../supabase/SETUP.md", import.meta.url), "utf8");
  const migrationDir = new URL("../../supabase/migrations/", import.meta.url);
  const migrations = (await readdir(migrationDir)).filter(name => name.endsWith(".sql")).sort();
  assert.ok(migrations.length > 0, "expected versioned SQL migrations");
  let previousIndex = -1;
  for (const migration of migrations) {
    const index = setup.indexOf("migrations/" + migration);
    assert.ok(index > previousIndex, "setup guide must list " + migration + " in chronological order");
    previousIndex = index;
  }
});
