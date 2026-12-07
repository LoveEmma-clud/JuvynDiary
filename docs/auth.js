(() => {
  const config = window.JUVYN_SUPABASE_CONFIG || {};
  const configured = typeof config.url === "string" && config.url.startsWith("https://")
    && typeof config.anonKey === "string" && config.anonKey.length > 20
    && !config.url.includes("YOUR_") && !config.anonKey.includes("YOUR_");
  const state = document.querySelector("#account-state");
  const notice = document.querySelector("#backend-notice");
  const form = document.querySelector("#auth-form");
  const signedIn = document.querySelector("#signed-in-panel");
  const friendTools = document.querySelector("#friend-tools");
  const supabaseLib = window.supabase;
  let client = null;
  let currentUser = null;

  const message = (text) => { notice.textContent = text; };
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  if (!configured || !supabaseLib?.createClient) {
    state.textContent = "本机模式";
    message("账号后端尚未配置。请先按 supabase/SETUP.md 创建免费项目，并把项目 URL 与 anon/public key 填入 config.js。现在日记仍只保存在本机。");
    form.querySelectorAll("#auth-name,#auth-email,#auth-password,#login-button,#signup-button").forEach(el => el.disabled = true);
    return;
  }

  client = supabaseLib.createClient(config.url, config.anonKey);
  window.JUVYN_SUPABASE_CLIENT = client;
  function notifyApp(user){
    window.JUVYN_AUTH_USER_ID = user?.id || null;
    window.dispatchEvent(new CustomEvent("juvyn:auth-changed", { detail: { userId: window.JUVYN_AUTH_USER_ID } }));
  }
  window.JUVYN_SUPABASE_CLIENT = client;
  function notifyApp(user){window.JUVYN_AUTH_USER_ID=user?.id||null;window.dispatchEvent(new CustomEvent("juvyn:auth-changed",{detail:{userId:window.JUVYN_AUTH_USER_ID}}));}

  async function showProfile(user) {
    if (currentUser?.id === user.id && !signedIn.hidden) return;
    currentUser = user;
    state.textContent = "已登录";
    form.hidden = true;
    signedIn.hidden = false;
    friendTools.hidden = false;
    document.querySelector("#signed-in-email").textContent = user.email || "已登录账户";
    const { data, error } = await client.from("user_profiles")
      .select("display_name,user_code,qr_token").eq("user_id", user.id).single();
    if (error) {
      notifyApp(null);
      friendTools.hidden = true;
      message("账号已登录，但读取个人资料失败。请确认已在 Supabase SQL Editor 执行 schema.sql。云端日记与公开发布暂不可用。");
      console.error(error);
      return;
    }
    notifyApp(user);
    document.querySelector("#user-code").textContent = data.user_code;
    const qr = document.querySelector("#qr-code");
    qr.replaceChildren();
    if (window.QRCode) {
      new QRCode(qr, { text: data.qr_token, width: 132, height: 132, correctLevel: QRCode.CorrectLevel.M });
    } else {
      qr.textContent = data.qr_token;
    }
    message("账号已连接。当前版本的日记正文仍保存在本机；请勿把本机日记误认为已同步到云端。");
    await loadFriendRequests();
  }

  async function loadFriendRequests() {
    if (!currentUser) return;
    const list = document.querySelector("#friend-request-list");
    list.replaceChildren();
    const { data: requests, error } = await client.from("friend_requests")
      .select("id,sender_id,receiver_id,status,created_at")
      .eq("receiver_id", currentUser.id).eq("status", "pending")
      .order("created_at", { ascending: false });
    if (error) { list.append(make("p", "hint", "暂时无法读取好友申请。")); return; }
    list.append(make("strong", "", "待处理的好友申请"));
    if (!requests?.length) list.append(make("p", "hint", "暂无待处理申请。"));
    const ids = (requests || []).map(item => item.sender_id);
    const { data: profiles } = ids.length
      ? await client.from("user_profiles").select("user_id,display_name,user_code").in("user_id", ids)
      : { data: [] };
    for (const request of requests || []) {
      const profile = profiles?.find(item => item.user_id === request.sender_id);
      const row = make("div", "friend-request");
      row.append(make("span", "", (profile?.display_name || "Juvyn 用户") + " · " + (profile?.user_code || "")));
      const controls = make("span", "friend-actions");
      const accept = make("button", "", "接受");
      accept.type = "button";
      accept.addEventListener("click", async () => {
        accept.disabled = true;
        const { error: acceptError } = await client.rpc("accept_friend_request", { p_request_id: request.id });
        if (acceptError) { alert("接受失败：" + acceptError.message); accept.disabled = false; return; }
        await loadFriendRequests();
      });
      const decline = make("button", "", "拒绝");
      decline.type = "button";
      decline.addEventListener("click", async () => {
        decline.disabled = true;
        const { error: declineError } = await client.from("friend_requests")
          .update({ status: "declined", updated_at: new Date().toISOString() }).eq("id", request.id);
        if (declineError) { alert("拒绝失败：" + declineError.message); decline.disabled = false; return; }
        await loadFriendRequests();
      });
      controls.append(accept, decline);
      row.append(controls);
      list.append(row);
    }

    const { data: links, error: linksError } = await client.from("friendships")
      .select("user_low,user_high")
      .or("user_low.eq." + currentUser.id + ",user_high.eq." + currentUser.id);
    list.append(make("strong", "", "我的好友"));
    if (linksError || !links?.length) {
      list.append(make("p", "hint", "还没有已成为好友的联系人。"));
      return;
    }
    const friendIds = links.map(link => link.user_low === currentUser.id ? link.user_high : link.user_low);
    const { data: friends } = await client.from("user_profiles")
      .select("user_id,display_name,user_code").in("user_id", friendIds);
    for (const friend of friends || []) {
      list.append(make("div", "friend-request", (friend.display_name || "Juvyn 用户") + " · " + friend.user_code));
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const name = document.querySelector("#auth-name").value.trim();
    const button = document.querySelector("#login-button");
    button.disabled = true;
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    button.disabled = false;
    if (error) { message("登录失败：" + error.message); return; }
    if (data.user) await showProfile(data.user);
  });

  document.querySelector("#signup-button").addEventListener("click", async () => {
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const displayName = document.querySelector("#auth-name").value.trim();
    if (!email || password.length < 8) { message("请填写邮箱，并设置至少 8 位密码。"); return; }
    const button = document.querySelector("#signup-button");
    button.disabled = true;
    const { data, error } = await client.auth.signUp({
      email, password, options: { data: { display_name: displayName || "Juvyn" } }
    });
    button.disabled = false;
    if (error) { message("注册失败：" + error.message); return; }
    if (data.session && data.user) await showProfile(data.user);
    else message("注册请求已提交。请到邮箱完成验证，再返回这里登录。");
  });

  document.querySelector("#logout-button").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) { message("退出失败：" + error.message); return; }
    currentUser = null;
    notifyApp(null);
    signedIn.hidden = true;
    friendTools.hidden = true;
    form.hidden = false;
    state.textContent = "未登录";
    message("已退出账号。本机日记仍保留在这台设备上。");
  });

  document.querySelector("#add-friend-button").addEventListener("click", async () => {
    const identity = document.querySelector("#friend-identity").value.trim();
    if (!identity) { message("请输入好友数字编码或二维码中的身份标识。"); return; }
    const button = document.querySelector("#add-friend-button");
    button.disabled = true;
    const { error } = await client.rpc("send_friend_request_by_identity", { p_identity: identity });
    button.disabled = false;
    if (error) { message("发送好友申请失败：" + error.message); return; }
    document.querySelector("#friend-identity").value = "";
    message("好友申请已发送。");
    await loadFriendRequests();
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) { message("无法读取登录状态：" + error.message); return; }
    if (data.session?.user) showProfile(data.session.user);
    else { notifyApp(null); state.textContent = "未登录"; message("可以使用邮箱注册或登录。"); }
  });
  client.auth.onAuthStateChange((_event, session) => {
    if (session?.user && !currentUser) showProfile(session.user);
  });
  let qrStream = null;
  let qrScanActive = false;
  const qrVideo = document.querySelector("#qr-video");
  const qrCanvas = document.querySelector("#qr-canvas");
  const qrContext = qrCanvas.getContext("2d", { willReadFrequently: true });
  const scanButton = document.querySelector("#scan-friend-qr");

  async function stopQrScan() {
    qrScanActive = false;
    if (qrStream) qrStream.getTracks().forEach(track => track.stop());
    qrStream = null;
    qrVideo.pause();
    qrVideo.srcObject = null;
    qrVideo.hidden = true;
    scanButton.textContent = "扫描好友二维码";
  }
  async function scanFrame() {
    if (!qrScanActive || qrVideo.readyState !== qrVideo.HAVE_ENOUGH_DATA) {
      if (qrScanActive) requestAnimationFrame(scanFrame);
      return;
    }
    qrCanvas.width = qrVideo.videoWidth;
    qrCanvas.height = qrVideo.videoHeight;
    qrContext.drawImage(qrVideo, 0, 0, qrCanvas.width, qrCanvas.height);
    const pixels = qrContext.getImageData(0, 0, qrCanvas.width, qrCanvas.height);
    const result = window.jsQR?.(pixels.data, pixels.width, pixels.height, { inversionAttempts: "dontInvert" });
    if (result?.data) {
      document.querySelector("#friend-identity").value = result.data.trim();
      await stopQrScan();
      message("二维码识别成功，请点击“发送好友申请”确认。");
      return;
    }
    requestAnimationFrame(scanFrame);
  }
  scanButton.addEventListener("click", async () => {
    if (qrScanActive) { await stopQrScan(); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      message("当前浏览器不支持摄像头扫码，请手动输入好友数字编码或二维码内容。");
      return;
    }
    try {
      qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      qrVideo.srcObject = qrStream;
      qrVideo.hidden = false;
      await qrVideo.play();
      qrScanActive = true;
      scanButton.textContent = "停止扫描";
      requestAnimationFrame(scanFrame);
    } catch (error) {
      await stopQrScan();
      message("无法打开摄像头。请在浏览器权限设置中允许 JuvynDiary 使用摄像头，或手动输入好友编码。");
    }
  });
  window.addEventListener("pagehide", stopQrScan);

})();
