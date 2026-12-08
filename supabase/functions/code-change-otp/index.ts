import { createClient } from "npm:@supabase/supabase-js@2";

const APPROVER_EMAILS = ["emmamaker659@gmail.com", "2601705048@qq.com"];
const REPOSITORY = "LoveEmma-clud/JuvynDiary";
const STATUS_CONTEXT = "JuvynDiary/email-otp";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-otp-webhook-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashCode(secret: string, challengeId: string, code: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(challengeId + ":" + code),
  );
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function makeCode(): string {
  // Rejection sampling avoids modulo bias over the six-digit code space.
  const range = 0x1_0000_0000;
  const limit = Math.floor(range / 1_000_000) * 1_000_000;
  const bytes = new Uint32Array(1);
  do {
    crypto.getRandomValues(bytes);
  } while (bytes[0] >= limit);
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

async function setCommitStatus(
  sha: string,
  state: "pending" | "success" | "failure",
  description: string,
  token: string,
): Promise<boolean> {
  const response = await githubRequest(`/repos/${REPOSITORY}/statuses/${sha}`, token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state, context: STATUS_CONTEXT, description }),
  });
  return response.ok;
}

function approvalPage(challengeId: string): Response {
  const safeId = /^[0-9a-f-]{36}$/i.test(challengeId) ? challengeId : "";
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>JuvynDiary 代码修改审批</title>
<style>
:root{color-scheme:light dark;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:Canvas;color:CanvasText}
main{width:min(92vw,420px);box-sizing:border-box;padding:28px;border:1px solid #8886;border-radius:18px}
h1{font-size:22px;margin:0 0 10px}p{line-height:1.6;color:GrayText}
label{display:block;margin:18px 0 7px;font-weight:600}
input{box-sizing:border-box;width:100%;padding:13px;border:1px solid #8888;border-radius:10px;font:inherit}
button{width:100%;margin-top:18px;padding:13px;border:0;border-radius:10px;background:#3867d6;color:white;font:inherit;font-weight:700}
button:disabled{opacity:.6}#result{min-height:24px;overflow-wrap:anywhere}
small{color:GrayText}
</style>
</head>
<body><main>
<h1>JuvynDiary 代码修改审批</h1>
<p>请核对审批邮件中的仓库、PR 编号和提交版本。只有你本人发起或确认的修改才输入验证码。验证码有效期为 10 分钟，且只能使用一次。</p>
<form id="approval-form">
<label for="challenge">审批挑战编号</label>
<input id="challenge" name="challenge" autocomplete="off" required value="${safeId}">
<label for="code">邮箱验证码</label>
<input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
<button id="submit" type="submit">验证并批准此提交版本</button>
</form>
<p id="result" role="status" aria-live="polite"></p>
<small>如果你没有发起这次修改，请关闭页面并忽略邮件。</small>
</main>
<script>
const form=document.querySelector("#approval-form");
const result=document.querySelector("#result");
form.addEventListener("submit",async(event)=>{
  event.preventDefault();
  const challengeId=document.querySelector("#challenge").value.trim();
  const code=document.querySelector("#code").value.trim();
  if(!/^[0-9a-f-]{36}$/i.test(challengeId)||!/^\\d{6}$/.test(code)){
    result.textContent="请检查挑战编号和 6 位验证码。";return;
  }
  const button=document.querySelector("#submit");
  button.disabled=true;button.textContent="正在验证…";result.textContent="";
  try{
    const response=await fetch(location.pathname+location.search,{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action:"verify",challengeId,code})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.message||"验证失败，请稍后重试。");
    result.textContent="验证成功：此提交版本已获得邮箱审批。";
    document.querySelector("#code").value="";
    button.textContent="已完成审批";
  }catch(error){
    result.textContent=error instanceof Error?error.message:"验证失败，请稍后重试。";
    button.disabled=false;button.textContent="重新验证";
  }
});
</script></body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method === "GET") {
    return approvalPage(new URL(request.url).searchParams.get("challenge") || "");
  }
  if (request.method !== "POST") return json(405, { message: "Method not allowed." });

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

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let payload: {
    action?: string;
    repository?: string;
    pullRequest?: number;
    headSha?: string;
    challengeId?: string;
    code?: string;
  };
  try {
    payload = await request.json();
  } catch {
    return json(400, { message: "Invalid request body." });
  }

  if (payload.action === "request") {
    const suppliedSecret = request.headers.get("x-otp-webhook-secret") || "";
    if (!safeEqual(suppliedSecret, webhookSecret)) return json(401, { message: "Unauthorized." });

    const pr = Number(payload.pullRequest);
    const sha = typeof payload.headSha === "string" ? payload.headSha.toLowerCase() : "";
    if (
      payload.repository !== REPOSITORY ||
      !Number.isInteger(pr) ||
      pr < 1 ||
      !/^[0-9a-f]{40}$/.test(sha)
    ) {
      return json(400, { message: "Invalid repository or pull request reference." });
    }
    if (!(await checkPullRequest(pr, sha, githubToken))) {
      return json(409, { message: "Pull request head changed or is not an open PR targeting main." });
    }

    const code = makeCode();
    const id = crypto.randomUUID();
    const codeHash = await hashCode(hashSecret, id, code);
    const { data: createdChallenge, error: insertError } = await admin.rpc(
      "create_code_change_otp_challenge",
      {
        p_id: id,
        p_repository: REPOSITORY,
        p_pull_request_number: pr,
        p_head_sha: sha,
        p_code_hash: codeHash,
        p_expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      },
    );
    if (insertError) return json(503, { message: "Could not create approval challenge." });
    if (!createdChallenge) return json(429, { message: "Too many approval-code requests. Try again later." });

    if (!(await setCommitStatus(sha, "pending", "Waiting for owner email verification", githubToken))) {
      await admin.from("code_change_otp_challenges").update({ consumed_at: new Date().toISOString() }).eq("id", id);
      return json(502, { message: "Could not set the required pending commit status." });
    }

    const approvalLink = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/code-change-otp?challenge=${encodeURIComponent(id)}`;
    const deliveries = await Promise.all(APPROVER_EMAILS.map(async (email) => {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: `[JuvynDiary] PR #${pr} 代码修改审批验证码`,
            text: `JuvynDiary 收到一个代码修改审批请求。\n仓库：${REPOSITORY}\nPR：#${pr}\n提交版本：${sha}\n审批挑战编号：${id}\n\n验证码：${code}\n有效期：10 分钟。\n任意一个指定邮箱验证成功即可批准此提交版本。若不是你发起的请求，请忽略此邮件。\n\n审批页面：${approvalLink}\n请勿转发验证码。`,
          }),
        });
        return response.ok;
      } catch {
        return false;
      }
    }));
    if (deliveries.every((ok) => !ok)) {
      await admin.from("code_change_otp_challenges")
        .update({ consumed_at: new Date().toISOString() }).eq("id", id);
      await setCommitStatus(sha, "failure", "Approval email delivery failed; request a new code", githubToken);
      return json(502, { message: "At least one approval email could not be sent; no approval is granted." });
    }
    return json(200, { message: "Approval code delivered to at least one configured approver inbox.", challengeId: id });
  }

  if (payload.action === "verify") {
    const id = typeof payload.challengeId === "string" ? payload.challengeId : "";
    const code = typeof payload.code === "string" ? payload.code.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^\d{6}$/.test(code)) {
      return json(400, { message: "Invalid challenge or code." });
    }

    const { data: challenge, error } = await admin.from("code_change_otp_challenges")
      .select("id,repository,pull_request_number,head_sha,code_hash,expires_at,attempts,consumed_at")
      .eq("id", id).maybeSingle();
    if (error || !challenge) return json(404, { message: "Approval challenge not found." });
    if (
      challenge.consumed_at ||
      new Date(challenge.expires_at).getTime() <= Date.now() ||
      challenge.attempts >= 5
    ) {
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

    if (
      challenge.repository !== REPOSITORY ||
      !(await checkPullRequest(challenge.pull_request_number, challenge.head_sha, githubToken))
    ) {
      return json(409, { message: "The pull request has changed; request a new code for its latest commit." });
    }

    const now = new Date().toISOString();
    const { data: claimed, error: claimError } = await admin.from("code_change_otp_challenges")
      .update({ consumed_at: now })
      .eq("id", id).is("consumed_at", null).gt("expires_at", now).lt("attempts", 5)
      .select("id").maybeSingle();
    if (claimError || !claimed) {
      return json(409, { message: "This code was already used or expired." });
    }

    if (!(await setCommitStatus(challenge.head_sha, "success", "Owner verified by email OTP", githubToken))) {
      return json(502, { message: "GitHub approval status could not be written; request a fresh code after checking the service." });
    }
    return json(200, { message: "Email verification succeeded for this exact pull request commit." });
  }

  return json(400, { message: "Unknown action." });
});
