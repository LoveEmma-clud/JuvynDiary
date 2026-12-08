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

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { message: "Method not allowed" });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) return json(503, { message: "Security event service unavailable" });

  let payload: { email?: string };
  try {
    payload = await request.json();
  } catch {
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
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await admin.from("login_security_events")
    .select("id", { count: "exact", head: true })
    .eq("event_type", "login_failure")
    .eq("details->>identifier", identifier)
    .gte("created_at", since);
  if (error) return json(503, { message: "Security event service unavailable" });
  if ((count || 0) >= 10) return json(429, { message: "Too many attempts" });

  const { error: insertError } = await admin.from("login_security_events").insert({
    user_id: null,
    event_type: "login_failure",
    details: { identifier },
  });
  if (insertError) return json(503, { message: "Security event service unavailable" });
  return json(200, { recorded: true });
});
