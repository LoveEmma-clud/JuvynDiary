const form = document.querySelector("#approval-form");
const challengeInput = document.querySelector("#challenge");
const codeInput = document.querySelector("#code");
const result = document.querySelector("#result");
const params = new URLSearchParams(location.search);
challengeInput.value = params.get("challenge") || "";

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const challengeId = challengeInput.value.trim();
  const code = codeInput.value.trim();
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    result.textContent = "审批页面尚未配置服务地址，请联系软件维护者。";
    return;
  }
  if (!/^[0-9a-f-]{36}$/i.test(challengeId) || !/^\d{6}$/.test(code)) {
    result.textContent = "请检查挑战编号和 6 位验证码。";
    return;
  }
  const button = form.querySelector("button");
  button.disabled = true;
  button.textContent = "正在验证…";
  result.textContent = "";
  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/functions/v1/code-change-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": anonKey },
      body: JSON.stringify({ action: "verify", challengeId, code }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "验证失败，请稍后重试。");
    result.textContent = "验证成功：此提交版本已获得邮箱审批。";
    codeInput.value = "";
    button.textContent = "已完成审批";
  } catch (error) {
    result.textContent = error instanceof Error ? error.message : "验证失败，请稍后重试。";
    button.disabled = false;
    button.textContent = "重新验证";
  }
});
