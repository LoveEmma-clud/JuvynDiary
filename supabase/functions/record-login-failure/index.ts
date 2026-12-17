import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "invalid";
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return visible + "***@" + domain;
}

async function readBoundedBody(request: Request, limit = 512): Promise<string | null> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch { /* stream already closed */ }
    return null;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { message: "Method not allowed" });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) return json(503, { message: "Security event service unavailable" });

  // This public telemetry endpoint reads at most 512 request-body bytes.
  // Enforce the limit while consuming the stream, before buffering or parsing.
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > 512) {
    return json(413, { message: "Request too large" });
  }
  const rawBody = await readBoundedBody(request, 512);
  if (rawBody === null) return json(413, { message: "Request too large or unreadable" });

  let payload: { email?: string };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { message: "Invalid request" });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json(400, { message: "Invalid request" });
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(400, { message: "Invalid identifier" });
  }

  const identifier = maskEmail(email);
  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: recorded, error } = await admin.rpc("record_login_failure", {
    p_identifier: identifier,
  });
  if (error) return json(503, { message: "Security event service unavailable" });
  if (!recorded) return json(429, { message: "Too many attempts" });
  return json(200, { recorded: true });
});
