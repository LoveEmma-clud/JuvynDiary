import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const schema = await readFile(new URL("../../supabase/schema.sql", import.meta.url), "utf8");
const migrations = [
  "202612100002_public_diary_view_omit_owner_uuid.sql",
  "202612100003_restrict_public_table_reads.sql"
];
const migrationText = await Promise.all(migrations.map(name =>
  readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8")
));

function policyBody(source, policyName) {
  const match = source.match(new RegExp('create policy "' + policyName + '"[\\s\\S]*?;'));
  assert.ok(match, "missing storage policy: " + policyName);
  return match[0];
}

test("diary photo storage bucket is private and does not allow public bucket access", () => {
  assert.match(schema, /values\\s*\\('diary-photos',\\s*'diary-photos',\\s*false/i);
  assert.match(schema, /on conflict \\(id\\) do update set public = false/i);
  for (const migration of migrationText) {
    assert.match(migration, /diary-photos/);
    assert.doesNotMatch(migration, /update storage\\.buckets[\\s\\S]{0,160}public\\s*=\\s*true/i);
  }
});

test("private diary photos are readable only by their owner unless linked to a public diary", () => {
  const body = policyBody(schema, "owners and public diary readers view photos");
  assert.match(body, /for select to anon, authenticated using/i);
  assert.match(body, /bucket_id = 'diary-photos'/);
  assert.match(body, /storage\\.foldername\\(name\\)\\)\\[1\\] = auth\\.uid\\(\\)::text/);
  assert.match(body, /exists\\s*\\([\\s\\S]*?from public\\.public_diaries d[\\s\\S]*?name = any\\(d\\.photo_paths\\)/);
  assert.doesNotMatch(body, /from public\\.diaries\\s+d/i);
});

test("public-photo access policy is rebuilt from the safe public diary view, not the private base table", () => {
  for (const migration of migrationText) {
    const start = migration.indexOf('create policy "owners and public diary readers view photos"');
    if (start < 0) continue;
    const body = migration.slice(start, migration.indexOf(";", start) + 1);
    assert.match(body, /public\\.public_diaries/);
    assert.doesNotMatch(body, /public\\.diaries\\s+d/i);
  }
});

test("authenticated diary row policy restricts private diary reads to the owning account", () => {
  assert.match(schema, /create policy "diary owner reads own diaries" on public\\.diaries\\s+for select to authenticated using \\(user_id = auth\\.uid\\(\\)\\)/i);
  assert.match(schema, /revoke all on public\\.diaries from public, anon/i);
});
