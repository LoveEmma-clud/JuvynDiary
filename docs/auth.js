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
  let profileLoadToken = 0;

  const message = text => { notice.textContent = text; };
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function notifyApp(user) {
    window.JUVYN_AUTH_USER_ID = user?.id || null;
    window.dispatchEvent(new CustomEvent("juvyn:auth-changed", {
      detail: { userId: window.JUVYN_AUTH_USER_ID }
    }));
  }

  function clearSessionUI() {
    profileLoadToken++;
    currentUser = null;
    notifyApp(null);
    signedIn.hidden = true;
    friendTools.hidden = true;
    form.hidden = false;
    state.textContent = "未登录";
    message("已退出账号。游客模式只能浏览日记广场；注册或登录后可使用完整功能。");
    window.dispatchEvent(new CustomEvent("juvyn:signed-out"));
  }

  if (!configured || !supabaseLib?.createClient) {
    state.textContent = "账号服务未就绪";
    const reason = !supabaseLib?.createClient
      ? "账号服务组件未能加载。请检查网络连接后刷新页面。"
      : "账号后端尚未配置。请先按 supabase/SETUP.md 配置免费的 Supabase Project URL 与 anon/public key。";
    message(reason + " 你仍可填写昵称、邮箱和密码；配置完成前，注册和登录暂时无法提交。");
    form.addEventListener("submit", event => {
      event.preventDefault();
      message(reason + " 请完成配置后再尝试登录。");
    });
    document.querySelector("#signup-button").addEventListener("click", () => {
      const email = document.querySelector("#auth-email").value.trim();
      const password = document.querySelector("#auth-password").value;
      const displayName = document.querySelector("#auth-name").value.trim();
      if (!displayName) {
        message("请先填写昵称。");
        document.querySelector("#auth-name").focus();
        return;
      }
      if (!email || password.length < 8) {
        message("请填写有效邮箱，并设置至少 8 位密码。");
        return;
      }
      message(reason + " 你的资料尚未发送或保存，请先完成账号服务配置。");
    });
    return;
  }

  client = supabaseLib.createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
  window.JUVYN_SUPABASE_CLIENT = client;

  async function showProfile(user) {
    if (!user) return clearSessionUI();
    if (currentUser?.id === user.id && !signedIn.hidden && window.JUVYN_AUTH_USER_ID === user.id) return;

    const requestToken = ++profileLoadToken;
    const accountChanged = currentUser?.id !== user.id;
    currentUser = user;
    if (accountChanged) notifyApp(null);
    state.textContent = "正在读取账号";
    form.hidden = true;
    signedIn.hidden = false;
    friendTools.hidden = true;
    document.querySelector("#signed-in-email").textContent = user.email || "已登录账户";

    try {
      const { data, error } = await client.from("user_profiles")
        .select("display_name,user_code,qr_token").eq("user_id", user.id).single();
      if (requestToken !== profileLoadToken || currentUser?.id !== user.id) return;
      if (error || !data) {
        notifyApp(null);
        state.textContent = "账号待配置";
        message("账号已登录，但个人资料尚不可用。请确认已在 Supabase SQL Editor 执行最新的 schema.sql，然后刷新页面。为保护隐私，云端日记功能暂不可用。");
        console.error(error);
        return;
      }

      notifyApp(user);
      window.dispatchEvent(new CustomEvent("juvyn:authenticated"));
      state.textContent = "已登录";
      document.querySelector("#user-code").textContent = data.user_code;
      const qr = document.querySelector("#qr-code");
      qr.replaceChildren();
      if (window.QRCode) {
        new QRCode(qr, {
          text: data.qr_token,
          width: 132,
          height: 132,
          correctLevel: QRCode.CorrectLevel.M
        });
      } else {
        qr.textContent = data.qr_token;
      }
      friendTools.hidden = false;
      message("账号已连接。登录后新保存的日记会尝试同步到云端；以前的游客日记不会自动上传。请先完成双账号隐私测试，再保存真实私密内容。");
      await loadFriendRequests();
    } catch (error) {
      if (requestToken !== profileLoadToken) return;
      notifyApp(null);
      state.textContent = "账号待检查";
      message("读取账号资料时发生网络错误。请检查网络和 Supabase 配置后刷新页面。");
      console.error(error);
    }
  }

  async function loadFriendRequests() {
    if (!currentUser) return;
    const userId = currentUser.id;
    const list = document.querySelector("#friend-request-list");
    list.replaceChildren();

    const { data: requests, error } = await client.from("friend_requests")
      .select("id,sender_id,receiver_id,status,created_at")
      .eq("receiver_id", userId).eq("status", "pending")
      .order("created_at", { ascending: false });
    if (currentUser?.id !== userId) return;
    if (error) {
      list.append(make("p", "hint", "暂时无法读取好友申请，请稍后重试。"));
      return;
    }

    list.append(make("strong", "", "待处理的好友申请"));
    if (!requests?.length) list.append(make("p", "hint", "暂无待处理申请。"));
    const ids = (requests || []).map(item => item.sender_id);
    const { data: profiles } = ids.length
      ? await client.from("user_profiles").select("user_id,display_name,user_code").in("user_id", ids)
      : { data: [] };
    if (currentUser?.id !== userId) return;

    for (const request of requests || []) {
      const profile = profiles?.find(item => item.user_id === request.sender_id);
      const row = make("div", "friend-request");
      row.append(make("span", "", (profile?.display_name || "Juvyn 用户") + " · " + (profile?.user_code || "")));
      const controls = make("span", "friend-actions");
      const accept = make("button", "", "接受");
      accept.type = "button";
      accept.addEventListener("click", async () => {
        accept.disabled = true;
        try {
          const { error: acceptError } = await client.rpc("accept_friend_request", { p_request_id: request.id });
          if (acceptError) throw acceptError;
          await loadFriendRequests();
        } catch (error) {
          alert("接受失败：" + error.message);
          accept.disabled = false;
        }
      });
      const decline = make("button", "", "拒绝");
      decline.type = "button";
      decline.addEventListener("click", async () => {
        decline.disabled = true;
        try {
          const { error: declineError } = await client.from("friend_requests")
            .update({ status: "declined", updated_at: new Date().toISOString() }).eq("id", request.id);
          if (declineError) throw declineError;
          await loadFriendRequests();
        } catch (error) {
          alert("拒绝失败：" + error.message);
          decline.disabled = false;
        }
      });
      controls.append(accept, decline);
      row.append(controls);
      list.append(row);
    }

    const { data: links, error: linksError } = await client.from("friendships")
      .select("user_low,user_high")
      .or("user_low.eq." + userId + ",user_high.eq." + userId);
    if (currentUser?.id !== userId) return;
    list.append(make("strong", "", "我的好友"));
    if (linksError || !links?.length) {
      list.append(make("p", "hint", "还没有已成为好友的联系人。"));
      return;
    }
    const friendIds = links.map(link => link.user_low === userId ? link.user_high : link.user_low);
    const { data: friends } = await client.from("user_profiles")
      .select("user_id,display_name,user_code").in("user_id", friendIds);
    if (currentUser?.id !== userId) return;
    for (const friend of friends || []) {
      list.append(make("div", "friend-request", (friend.display_name || "Juvyn 用户") + " · " + friend.user_code));
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const button = document.querySelector("#login-button");
    if (!email || !document.querySelector("#auth-email").validity.valid || !password) {
      message("请输入有效邮箱和密码。");
      return;
    }
    button.disabled = true;
    try {
      // Supabase Auth verifies credentials; the gateway records rejected attempts server-side.
      const { data, error } = await client.functions.invoke("login-with-audit", {
        body: { email, password }
      });
      if (error) throw error;
      if (!data?.access_token || !data?.refresh_token) {
        throw new Error("登录服务返回的数据不完整，请稍后重试。");
      }
      const { data: sessionData, error: sessionError } = await client.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token
      });
      if (sessionError) throw sessionError;
      if (sessionData.user) {
        const { error: auditError } = await client.rpc("record_login_success");
        if (auditError) console.warn("Login audit event could not be recorded:", auditError);
        await showProfile(sessionData.user);
      }
    } catch (error) {
      message("登录失败：邮箱或密码不正确，或登录服务暂不可用。");
      console.warn("Sign-in was not completed:", error);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#signup-button").addEventListener("click", async () => {
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const displayName = document.querySelector("#auth-name").value.trim();
    if (!displayName) {
      message("请填写昵称。");
      document.querySelector("#auth-name").focus();
      return;
    }
    if (!email || !document.querySelector("#auth-email").validity.valid || password.length < 8) {
      message("请填写有效邮箱，并设置至少 8 位密码。");
      return;
    }
    const button = document.querySelector("#signup-button");
    button.disabled = true;
    try {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName || "Juvyn" } }
      });
      if (error) throw error;
      if (data.session && data.user) await showProfile(data.user);
      else message("注册请求已提交。请到邮箱完成验证，再返回这里登录。");
    } catch (error) {
      message("注册失败：" + error.message);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#logout-button").addEventListener("click", async () => {
    const button = document.querySelector("#logout-button");
    button.disabled = true;
    const { error } = await client.auth.signOut();
    button.disabled = false;
    if (error) {
      message("退出失败：" + error.message);
      return;
    }
    clearSessionUI();
  });

  document.querySelector("#add-friend-button").addEventListener("click", async () => {
    const identity = document.querySelector("#friend-identity").value.trim();
    if (!identity) {
      message("请输入好友数字编码或二维码中的身份标识。");
      return;
    }
    const button = document.querySelector("#add-friend-button");
    button.disabled = true;
    try {
      const { error } = await client.rpc("send_friend_request_by_identity", { p_identity: identity });
      if (error) throw error;
      document.querySelector("#friend-identity").value = "";
      message("好友申请已发送。");
      await loadFriendRequests();
    } catch (error) {
      message("发送好友申请失败：" + error.message);
    } finally {
      button.disabled = false;
    }
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      message("无法读取登录状态：" + error.message);
      return;
    }
    if (data.session?.user) showProfile(data.session.user);
    else {
      notifyApp(null);
      state.textContent = "未登录";
      message("可以使用邮箱注册或登录，也可以游客身份浏览日记广场。");
    }
  });

  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session?.user) {
      if (event === "SIGNED_OUT") clearSessionUI();
      return;
    }
    if (event === "SIGNED_IN" && currentUser?.id !== session.user.id) {
      queueMicrotask(() => showProfile(session.user));
    }
  });

  let qrStream = null;
  let qrScanActive = false;
  const qrVideo = document.querySelector("#qr-video");
  const qrCanvas = document.querySelector("#qr-canvas");
  const qrContext = qrCanvas.getContext("2d", { willReadFrequently: true });
  const scanButton = document.querySelector("#scan-friend-qr");
  const chooseQrButton = document.querySelector("#choose-friend-qr");
  const qrImageInput = document.querySelector("#friend-qr-image");

  function acceptQrResult(value) {
    const identity = String(value || "").trim();
    if (!identity) return false;
    document.querySelector("#friend-identity").value = identity;
    message("二维码识别成功，请核对身份后点击“发送好友申请”。");
    return true;
  }

  async function decodeQrImage(file) {
    if (!file || !file.type.startsWith("image/")) {
      message("请选择手机相册中的二维码图片。");
      return;
    }
    if (!window.jsQR) {
      message("二维码识别组件未能加载。请检查网络后重试，或手动输入好友数字编码。");
      return;
    }
    let bitmap = null;
    let objectUrl = null;
    try {
      if ("createImageBitmap" in window) {
        bitmap = await createImageBitmap(file);
      } else {
        const image = new Image();
        objectUrl = URL.createObjectURL(file);
        image.src = objectUrl;
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = () => reject(new Error("图片无法读取"));
        });
        bitmap = image;
      }
      const sourceWidth = bitmap.width;
      const sourceHeight = bitmap.height;
      if (!sourceWidth || !sourceHeight) throw new Error("图片尺寸无效");
      const scale = Math.min(1, 1800 / Math.max(sourceWidth, sourceHeight));
      qrCanvas.width = Math.max(1, Math.round(sourceWidth * scale));
      qrCanvas.height = Math.max(1, Math.round(sourceHeight * scale));
      qrContext.clearRect(0, 0, qrCanvas.width, qrCanvas.height);
      qrContext.drawImage(bitmap, 0, 0, qrCanvas.width, qrCanvas.height);
      const pixels = qrContext.getImageData(0, 0, qrCanvas.width, qrCanvas.height);
      const result = window.jsQR(pixels.data, pixels.width, pixels.height, {
        inversionAttempts: "attemptBoth"
      });
      if (!result?.data) {
        message("没有识别到二维码。请换一张清晰、完整的二维码图片再试。");
        return;
      }
      acceptQrResult(result.data);
    } catch (error) {
      console.warn("QR image decoding failed", error);
      message("读取二维码图片失败。请换一张常见格式的图片后重试。");
    } finally {
      if (bitmap && typeof bitmap.close === "function") bitmap.close();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      qrImageInput.value = "";
    }
  }

  chooseQrButton.addEventListener("click", () => qrImageInput.click());
  qrImageInput.addEventListener("change", () => {
    const file = qrImageInput.files?.[0];
    if (file) decodeQrImage(file);
  });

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
      acceptQrResult(result.data);
      await stopQrScan();
      return;
    }
    requestAnimationFrame(scanFrame);
  }

  scanButton.addEventListener("click", async () => {
    if (qrScanActive) {
      await stopQrScan();
      return;
    }
    if (!window.jsQR) {
      message("二维码识别组件未能加载。请检查网络后重试，或手动输入好友数字编码。");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      message("当前浏览器不支持摄像头扫码，请手动输入好友数字编码或从相册选择二维码图片。");
      return;
    }
    try {
      qrStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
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