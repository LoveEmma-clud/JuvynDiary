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

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { message: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL");
  const toEmail = Deno.env.get("FEEDBACK_TO_EMAIL");

  // Fail closed. No feedback is emailed unless moderation and delivery are configured.
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !openAiKey || !resendKey || !fromEmail || !toEmail) {
    return json(503, { message: "反馈审核服务尚未完成配置，请稍后再试。" });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json(401, { message: "请先登录后再提交反馈。" });

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json(401, { message: "登录状态无效，请重新登录。" });

  let payload: { type?: string; content?: string; replyEmail?: string | null };
  try {
    payload = await request.json();
  } catch {
    return json(400, { message: "反馈内容格式不正确。" });
  }

  const type = payload.type;
  const content = typeof payload.content === "string" ? payload.content.trim() : "";
  const replyEmail = typeof payload.replyEmail === "string" ? payload.replyEmail.trim() : null;
  if (!["suggestion", "bug", "other"].includes(type || "") || content.length < 1 || content.length > 5000) {
    return json(400, { message: "请检查反馈类型和内容长度。" });
  }
  if (replyEmail && (replyEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyEmail))) {
    return json(400, { message: "联系邮箱格式不正确。" });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: recordId, error: reserveError } = await admin.rpc(
    "reserve_feedback_submission",
    {
      p_user_id: userData.user.id,
      p_feedback_type: type,
      p_content: content,
      p_reply_email: replyEmail,
    },
  );
  if (reserveError) return json(503, { message: "暂时无法提交反馈，请稍后重试。" });
  if (!recordId) return json(429, { message: "每天最多提交 5 条反馈，请明天再试。" });

  let moderation: Record<string, unknown>;
  try {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: "omni-moderation-latest", input: content }),
    });
    if (!response.ok) throw new Error("Moderation service unavailable");
    const result = await response.json();
    const item = result.results?.[0];
    if (!item || typeof item.flagged !== "boolean") throw new Error("Invalid moderation response");
    moderation = {
      flagged: item.flagged,
      categories: item.categories || {},
      checked_at: new Date().toISOString(),
    };
    if (item.flagged) {
      const { error: rejectUpdateError } = await admin.from("feedback_submissions").update({
        moderation_status: "rejected",
        moderation_result: moderation,
        delivery_status: "not_sent",
      }).eq("id", recordId);
      if (rejectUpdateError) {
        return json(503, { message: "审核已拒绝该反馈，邮件未发送；审核记录暂时无法保存。" });
      }
      return json(400, { message: "反馈未通过内容安全审核，因此没有发送邮件。请修改内容后再提交。" });
    }
  } catch {
    const { error: failureUpdateError } = await admin.from("feedback_submissions").update({
      moderation_status: "failed",
      moderation_result: { error: "moderation_unavailable", checked_at: new Date().toISOString() },
      delivery_status: "not_sent",
    }).eq("id", recordId);
    if (failureUpdateError) {
      return json(503, { message: "内容安全审核不可用，邮件未发送；失败状态暂时无法保存。" });
    }
    return json(503, { message: "内容安全审核暂时不可用，反馈未发送。请稍后重试。" });
  }

  const { error: approvalUpdateError } = await admin.from("feedback_submissions")
    .update({
      moderation_status: "approved",
      moderation_result: moderation,
      delivery_status: "not_sent",
    })
    .eq("id", recordId);
  if (approvalUpdateError) return json(503, { message: "反馈审核结果保存失败，邮件未发送。" });

  const kind = type === "suggestion" ? "产品建议" : type === "bug" ? "问题 / Bug" : "其他";
  const emailText = [
    "JuvynDiary 用户反馈",
    `类型：${kind}`,
    "用户：已登录用户（身份信息仅保存在站内反馈记录中）",
    `联系邮箱：${replyEmail || "未提供"}`,
    "",
    content,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: `[JuvynDiary] ${kind}`,
        text: emailText,
        reply_to: replyEmail || undefined,
      }),
    });
    if (!response.ok) throw new Error("Email delivery failed");
    const { error: sentUpdateError } = await admin.from("feedback_submissions")
      .update({ delivery_status: "sent" }).eq("id", recordId);
    if (sentUpdateError) {
      return json(502, { message: "反馈邮件可能已发送，但发送状态未能保存。请勿重复提交相同内容。" });
    }
    return json(200, { message: "反馈已通过 AI 内容审核并发送，感谢你的建议。" });
  } catch {
    const { error: deliveryUpdateError } = await admin.from("feedback_submissions")
      .update({ delivery_status: "failed" }).eq("id", recordId);
    if (deliveryUpdateError) {
      return json(502, { message: "反馈已通过审核，但邮件发送失败且状态未能保存。" });
    }
    return json(502, { message: "反馈已通过审核并保存，但邮件发送失败。请稍后重试。" });
  }
});
