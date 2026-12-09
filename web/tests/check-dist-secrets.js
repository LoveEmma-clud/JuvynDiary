import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../dist/", import.meta.url);
const forbiddenNames = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "VITE_SUPABASE_SERVICE_ROLE_KEY",
  "OPENAI_API_KEY",
  "RESEND_API_KEY",
  "OTP_WEBHOOK_SECRET",
  "OTP_HASH_SECRET",
  "GITHUB_STATUS_TOKEN",
];
const jwtPattern = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const failures = [];

function inspect(path) {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path)) inspect(join(path, name));
    return;
  }

  const content = readFileSync(path);
  const text = content.toString("utf8");
  for (const name of forbiddenNames) {
    if (text.includes(name)) failures.push(`${relative(root.pathname, path)} contains forbidden secret name ${name}`);
  }

  for (const token of text.match(jwtPattern) || []) {
    try {
      const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
      if (payload.role === "service_role") {
        failures.push(`${relative(root.pathname, path)} contains a Supabase service-role JWT`);
      }
    } catch {
      // Ignore non-JWT strings that merely resemble a token.
    }
  }
}

inspect(root.pathname);
if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
} else {
  console.log("Production bundle secret scan passed.");
}
