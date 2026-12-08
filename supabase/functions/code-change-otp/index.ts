import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-otp-webhook-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const APPROVER_EMAILS = ["emmamaker659@gmail.com", "2601705048@qq.com"];
const REPOSITORY = "LoveEmma-clud/JuvynDiary";
const STATUS_CONTEXT = "JuvynDiary/email-otp";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function hashCode(secret: string, challengeId: string, code: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(challengeId + ":" + code));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
function makeCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 1_000_000).padStart(6, "0");
}
async function githubRequest(path: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.headers || {}),
    },
  });
}
async function checkPullRequest(pr: number, sha: string, token: string): Promise<boolean> {
  const response = await githubRequest(`/repos/${REPOSITORY}/pulls/${pr}`, token);
  if (!response.ok) return false;
  const data = await response.json();
  return data.state === "open" && data.base?.ref === "main" && data.head?.sha === sha;
}
async function setCommitStatus(sha: string, state: "pending" | "success", description: string, token: string): Promise<boolean> {
  const response = await githubRequest(`/repos/${REPOSITORY}/statuses/${sha}`, token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state, context: STATUS_CONTEXT, description }),
  });
  return response.ok;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { message: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL");
  const webhookSecret = Deno.env.get("OTP_WEBHOOK_SECRET");
  const hashSecret = Deno.env.get("OTP_HASH_SECRET");
  const githubToken = Deno.env.get("GITHUB_STATUS_TOKEN");
  if (!supabaseUrl || !serviceRoleKey || !resendKey || !fromEmail || !webhookSecret || !hashSecret || !githubToken) {
    return json(503, { message: "Code approval service is not configured; merge remains blocked." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let payload: { action?: string; repository?: string; pullRequest?: number; headSha?: string; challengeId?: string; code?: string };
  try { payload = await request.json(); } catch { return json(400, { message: "Invalid request body." }); }

  if (payload.action === "request") {
    const suppliedSecret = request.headers.get("x-otp-webhook-secret") || "";
    if (!safeEqual(suppliedSecret, webhookSecret)) return json(401, { message: "Unauthorized." });
    const pr = Number(payload.pullRequest);
    const sha = typeof payload.headSha === "string" ? payload.headSha.toLowerCase() : "";
    if (payload.repository !== REPOSITORY || !Number.isInteger(pr) || pr < 1 || !/^[0-9a-f]{40}$/.test(sha)) {
      return json(400, { message: "Invalid repository or pull request reference." });
    }
    if (!(await checkPullRequest(pr, sha, githubToken))) return json(409, { message: "Pull request head changed or is not an open PR targeting main." });

    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count, error: rateError } = await admin.from("code_change_otp_challenges")
      .select("id", { count: "exact", head: true })
      .eq("repository", REPOSITORY).eq("pull_request_number", pr).gte("created_at", since);
    if (rateError) return json(503, { message: "Could not verify approval rate limit." });
    if ((count || 0) >= 3) return json(429, { message: "Too many approval-code requests. Try again later." });

    const code = makeCode();
    const id = crypto.randomUUID();
    const codeHash = await hashCode(hashSecret, id, code);
    const { error: insertError } = await admin.from("code_change_otp_challenges").insert({
      id, repository: REPOSITORY, pull_request_number: pr, head_sha: sha,
      code_hash: codeHash, expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (insertError) return json(503, { message: "Could not create approval challenge." });

    if (!(await setCommitStatus(sha, "pending", "Waiting for owner email verification", githubToken))) {
      await admin.from("code_change_otp_challenges").update({ consumed_at: new Date().toISOString() }).eq("id", id);
      return json(502, { message: "Could not set the required pending commit status." });
    }

    const approvalPageUrl = Deno.env.get("APPROVAL_PAGE_URL") || "";
    const approvalLink = approvalPageUrl ? approvalPageUrl.replace(/\/$/, "") + "/approve.html?challenge=" + id : "请打开已部署的 JuvynDiary 网站 /approve.html";
    const deliveries = await Promise.all(APPROVER_EMAILS.map(async (email) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: `[JuvynDiary] PR #${pr} 代码修改审批验证码`,
          text: `JuvynDiary 收到一个代码修改审批请求。\n仓库：${REPOSITORY}\nPR：#${pr}\n提交版本：${sha}\n审批挑战编号：${id}\n\n验证码：${code}\n有效期：10 分钟。\n任意一个指定邮箱验证成功即可批准此提交版本。若不是你发起的请求，请忽略此邮件。\n\n请勿转发验证码。`,
        }),
      });
      return response.ok;
    }));
    if (deliveries.some((ok) => !ok)) {
      await admin.from("code_change_otp_challenges").update({ consumed_at: new Date().toISOString() }).eq("id", id);
      return json(502, { message: "At least one approval email could not be delivered; no approval is granted." });
    }
    return json(200, { message: "Approval codes sent to the two configured approver inboxes.", challengeId: id });
  }

  if (payload.action === "verify") {
    const id = typeof payload.challengeId === "string" ? payload.challengeId : "";
    const code = typeof payload.code === "string" ? payload.code.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^\d{6}$/.test(code)) return json(400, { message: "Invalid challenge or code." });
    const { data: challenge, error } = await admin.from("code_change_otp_challenges")
      .select("id,repository,pull_request_number,head_sha,code_hash,expires_at,attempts,consumed_at")
      .eq("id", id).maybeSingle();
    if (error || !challenge) return json(404, { message: "Approval challenge not found." });
    if (challenge.consumed_at || new Date(challenge.expires_at).getTime() <= Date.now() || challenge.attempts >= 5) {
      return json(410, { message: "This approval code has expired or has already been used." });
    }

    const suppliedHash = await hashCode(hashSecret, id, code);
    if (!safeEqual(suppliedHash, challenge.code_hash)) {
      const { data: attemptCount, error: attemptError } = await admin.rpc(
        "increment_code_change_otp_attempt",
        { p_challenge_id: id },
      );
      if (attemptError || attemptCount == null) {
        return json(410, { message: "This approval code has expired or has already been used." });
      }
      if (attemptCount >= 5) {
        return json(429, { message: "Too many incorrect codes. Request a new approval code." });
      }
      return json(400, { message: "Incorrect code. Check the email and try again." });
    }

    if (challenge.repository !== REPOSITORY || !(await checkPullRequest(challenge.pull_request_number, challenge.head_sha, githubToken))) {
      return json(409, { message: "The pull request has changed; request a new code for its latest commit." });
    }

    const now = new Date().toISOString();
    const { data: claimed, error: claimError } = await admin.from("code_change_otp_challenges")
      .update({ consumed_at: now })
      .eq("id", id).is("consumed_at", null).gt("expires_at", now).lt("attempts", 5)
      .select("id").maybeSingle();
    if (claimError || !claimed) return json(409, { message: "This code was already used or expired." });

    if (!(await setCommitStatus(challenge.head_sha, "success", "Owner verified by email OTP", githubToken))) {
      await admin.from("code_change_otp_challenges").update({ consumed_at: null }).eq("id", id).eq("consumed_at", now);
      return json(502, { message: "GitHub approval status could not be written; retry verification." });
    }
    return json(200, { message: "Email verification succeeded for this exact pull request commit." });
  }

  return json(400, { message: "Unknown action." });
});
