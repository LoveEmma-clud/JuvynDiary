import fs from "node:fs";
import assert from "node:assert/strict";

const schema = fs.readFileSync("supabase/schema.sql", "utf8");
const app = fs.readFileSync("docs/app.js", "utf8");

assert.match(schema, /alter table public\\.diary_entries enable row level security/i);
assert.match(schema, /create or replace view public\\.public_diary_feed[\\s\\S]*?where visibility='public'/i);
assert.match(schema, /grant select on public\\.public_diary_feed to anon, authenticated/i);
assert.match(schema, /revoke select on table public\\.diary_entries from anon, authenticated/i);
assert.match(schema, /create or replace function public\\.get_my_diary_entries\\(\\)/i);
assert.match(schema, /where auth\\.uid\\(\\) is not null and d\\.user_id=auth\\.uid\\(\\)/i);
assert.doesNotMatch(schema, /grant select(?: \\([^)]*\\))? on (?:table )?public\\.diary_entries to anon/i);
assert.match(schema, /alter table public\\.diary_likes enable row level security/i);
assert.match(schema, /alter table public\\.diary_favorites enable row level security/i);
assert.match(schema, /create policy "users read own favorites"[\\s\\S]*?using\\(user_id=auth\\.uid\\(\\)\\)/i);
assert.match(schema, /create or replace function public\\.get_public_diary_like_counts/i);
assert.match(schema, /d\\.visibility='public'[\\s\\S]*?cardinality\\(coalesce\\(p_entry_ids, array\\[\\]::uuid\\[\\]\\)\\) <= 50/i);
assert.match(schema, /from public\\.public_diary_feed d where d\\.photo_path=storage\\.objects\\.name/i);

assert.match(app, /rpc\\("get_my_diary_entries"\\)/);
assert.match(app, /from\\("public_diary_feed"\\)/);
assert.match(app, /\\.eq\\("visibility","public"\\)/);
assert.doesNotMatch(app, /select\\("id,user_id,title,body,tags,created_at,photo_path"\\)/);
assert.match(app, /visibility:row\\.visibility,ownerId:currentUserId/);
assert.match(app, /Only remove the previous object after the diary row safely points to its new state/);

console.log("Privacy invariants passed (static source checks only).");
