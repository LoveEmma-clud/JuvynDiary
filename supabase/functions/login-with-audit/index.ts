// Supabase Auth verifies credentials; this gateway records rejected attempts only.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (status: number, payload: Record<string, unknown>) =>
  new Response(JSON.stringify(payload), { status, headers: corsHeaders });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json(503, { error: "登录服务尚未完成安全配置。" });
  let payload: { email?: string; password?: string };
  try { payload = await request.json(); } catch { return json(400, { error: "登录信息格式不正确。" }); }
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length > 1024) {
    return json(400, { error: "请输入有效邮箱和密码。" });
  }
  let authResponse: Response;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { apikey: anonKey, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ email, password })
    });
  } catch { return json(503, { error: "登录服务暂不可用，请稍后重试。" }); }
  if (!authResponse.ok && authResponse.status !== 400 && authResponse.status !== 401) {
    return json(authResponse.status === 429 ? 429 : 503, {
      error: authResponse.status === 429 ? "尝试次数过多，请稍后再试。" : "登录服务暂不可用，请稍后重试。"
    });
  }
  if (!authResponse.ok) {
    try {
      await fetch(`${supabaseUrl}/rest/v1/rpc/record_failed_login`, {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ p_email: email })
      });
    } catch { /* Keep account-existence details out of the response. */ }
    return json(401, { error: "邮箱或密码不正确。" });
  }
  return json(200, await authResponse.json());
});
