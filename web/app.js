import { createClient } from "@supabase/supabase-js";

(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const config = { url: import.meta.env.VITE_SUPABASE_URL || "", anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || "" };
  const configured = /^https:\/\//.test(config.url || "") &&
    typeof config.anonKey === "string" && config.anonKey.length > 20 &&
    !/YOUR[-_]/i.test(config.url + config.anonKey);
  // Enabled only by the dedicated Android developer-test build workflow.
  const developerPreview = import.meta.env.VITE_DEVELOPER_PREVIEW === "true";
  // Do not even instantiate a Supabase client in local preview mode. This makes
  // accidental production reads/writes impossible from the developer APK.
  const client = configured && !developerPreview
    ? createClient(config.url, config.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      })
    : null;
  const LOCAL_DIARIES_KEY = "juvyndiary.developer-preview.diaries.v1";
  // Signed Storage URLs are bearer links and cannot be revoked individually.
  // Keep their exposure window short; the app refreshes them on the next load.
  const PHOTO_SIGNED_URL_TTL_SECONDS = 300;
  let localDiaries = [];
  if (developerPreview) {
    try { localDiaries = JSON.parse(localStorage.getItem(LOCAL_DIARIES_KEY) || "[]"); }
    catch { localDiaries = []; }
    if (!Array.isArray(localDiaries)) localDiaries = [];
  }
  const saveLocalDiaries = () => localStorage.setItem(LOCAL_DIARIES_KEY, JSON.stringify(localDiaries));
  const fileAsDataUrl = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("照片读取失败。"));
    reader.readAsDataURL(file);
  });

  let authMode = "login";
  let currentUser = null;
  let isGuest = false;
  let selectedPhotos = [];
  let photoPreviewUrls = [];
  let editingDiary = null;
  let profile = null;
  let qrReader = null;
  let qrControls = null;

  const setText = (selector, value) => { $(selector).textContent = value || ""; };
  const show = (selector, visible) => $(selector).classList.toggle("hidden", !visible);
  const announce = (selector, value) => setText(selector, value);

  const SETTINGS_KEY = "juvyndiary.preferences.v1";
  const DEFAULT_SETTINGS = { fontSize: "normal", defaultVisibility: "private", reduceMotion: false, frameRate: "60", language: "zh-CN" };
  let userSettings = { ...DEFAULT_SETTINGS };

  function applyDefaultDiaryVisibility() {
    const choice = document.querySelector('input[name="visibility"][value="' + userSettings.defaultVisibility + '"]');
    if (choice) choice.checked = true;
  }

  function applyUserSettings() {
    document.body.classList.toggle("settings-large-text", userSettings.fontSize === "large");
    document.body.classList.toggle("settings-reduced-motion", userSettings.reduceMotion);
    $("#settings-font-size").value = userSettings.fontSize;
    $("#settings-default-visibility").value = userSettings.defaultVisibility;
    $("#settings-reduce-motion").checked = userSettings.reduceMotion;
    $("#settings-frame-rate").value = userSettings.frameRate;
    if ($("#settings-language")) $("#settings-language").value = userSettings.language;
    document.documentElement.lang = userSettings.language;
    document.body.style.setProperty("--petal-before-steps", String(8 * Number(userSettings.frameRate)));
    document.body.style.setProperty("--petal-after-steps", String(10 * Number(userSettings.frameRate)));
    applyDefaultDiaryVisibility();
  }

  function loadUserSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      userSettings = {
        fontSize: saved.fontSize === "large" ? "large" : "normal",
        defaultVisibility: saved.defaultVisibility === "public" ? "public" : "private",
        reduceMotion: saved.reduceMotion === true,
        frameRate: ["30", "60", "120"].includes(String(saved.frameRate)) ? String(saved.frameRate) : "60",
        language: ["zh-CN", "ja", "en", "zh-TW"].includes(saved.language) ? saved.language : "zh-CN"
      };
    } catch {
      userSettings = { ...DEFAULT_SETTINGS };
    }
    applyUserSettings();
  }

  function saveUserSettings() {
    userSettings = {
      fontSize: $("#settings-font-size").value === "large" ? "large" : "normal",
      defaultVisibility: $("#settings-default-visibility").value === "public" ? "public" : "private",
      reduceMotion: $("#settings-reduce-motion").checked,
      frameRate: ["30", "60", "120"].includes($("#settings-frame-rate").value) ? $("#settings-frame-rate").value : "60",
      language: ["zh-CN", "ja", "en", "zh-TW"].includes($("#settings-language")?.value) ? $("#settings-language").value : "zh-CN"
    };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings));
      applyUserSettings();
      announce("#settings-message", "已立即保存到当前设备。");
    } catch {
      announce("#settings-message", "当前浏览器无法保存设置，请检查存储权限。");
    }
  }

  function updateSettingsAccount() {
    setText("#settings-account-email", currentUser?.email || "当前为本地开发者测试账号");
  }

  function clearPhotoPreview() {
    photoPreviewUrls.forEach(url => URL.revokeObjectURL(url));
    photoPreviewUrls = [];
    $("#photo-preview").replaceChildren();
  }

  function switchAuthMode(mode) {
    authMode = mode;
    document.querySelectorAll("[data-auth-mode]").forEach(button =>
      button.classList.toggle("active", button.dataset.authMode === mode));
    show("#name-label", mode === "signup");
    $("#display-name").required = mode === "signup";
    $("#display-name").setAttribute("aria-required", mode === "signup" ? "true" : "false");
    show("#terms-consent", mode === "signup");
    show("#resend-confirmation", mode === "signup");
    $("#accept-terms").required = mode === "signup";
    if (mode !== "signup") $("#accept-terms").checked = false;
    show("#guest-enter", mode === "guest");
    show("#auth-form", mode !== "guest");
    show("#oauth-actions", mode !== "guest");
    $("#auth-submit").textContent = mode === "signup" ? "创建账号" : "登录";
    $("#password").autocomplete = mode === "signup" ? "new-password" : "current-password";
    announce("#auth-message", mode === "guest"
      ? "游客模式仅能浏览公开日记，不能发布、留言或提交意见。"
      : mode === "signup" ? "注册后请按提示完成邮箱验证。" : "欢迎回来，请登录你的账号。");
  }

  function openApp(guest) {
    isGuest = guest;
    show("#auth-screen", false);
    show("#app-screen", true);
    document.querySelectorAll(".nav-item").forEach(button => {
      const restricted = ["messages", "write", "feedback", "me"].includes(button.dataset.view);
      button.classList.toggle("hidden", guest && restricted);
    });
    if (guest) {
      $("#header-account").textContent = "登录";
      $("#header-account").setAttribute("aria-label", "退出游客模式并登录");
      show("#messages-view", false);
      show("#write-view", false);
      show("#feedback-view", false);
      show("#me-view", false);
      setText("#header-subtitle", "游客浏览 · 仅可查看公开日记");
    } else {
      $("#header-account").textContent = "♡";
      $("#header-account").setAttribute("aria-label", "我的账号");
      setText("#header-subtitle", developerPreview ? "开发者本地测试模式 · 数据仅保存在本机" : (profile?.display_name || currentUser?.email || "每一篇日记，都是生活的收藏。"));
      setText("#profile-name", profile?.display_name || currentUser?.email || "Juvyn 用户");
      setText("#profile-code", profile?.user_code ? "专属编码：" + profile.user_code : "正在读取专属编码…");
    }
    switchView("square");
    loadSquare();
    if (!guest) loadMyDiaries();
  }

  function switchView(name) {
    if (isGuest && name !== "square") return;
    document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
    $("#" + name + "-view").classList.remove("hidden");
    const navItems = [...document.querySelectorAll(".nav-item")].filter(button => !button.classList.contains("hidden"));
    navItems.forEach(button => button.classList.toggle("active", button.dataset.view === name));
    const activeIndex = Math.max(0, navItems.findIndex(button => button.dataset.view === name));
    $("#app-screen").style.setProperty("--nav-active-offset", `${activeIndex * 100}%`);
    $("#app-screen").style.setProperty("--nav-active-gap", `${activeIndex * 2}px`);
    $("#app-screen").style.setProperty("--nav-visible-count", String(Math.max(1, navItems.length)));
    show("#settings-main-content", true);
    show("#settings-easter-egg-view", false);
    show("#me-main-content", true);
    show("#my-diaries-view", false);
    $("#view-root").focus({ preventScroll: true });
    if (name === "square") loadSquare();
    if (name === "messages") loadSocialConnections();
    if (name === "me") { loadMyDiaries(); loadAdminPanel(); }
    if (name === "settings") { applyUserSettings(); updateSettingsAccount(); }
    if (name === "write" && !editingDiary) applyDefaultDiaryVisibility();
  }

  const LOCAL_COMMENTS_KEY = "juvyndiary.developer-preview.comments.v1";
  let localComments = [];
  if (developerPreview) {
    try { localComments = JSON.parse(localStorage.getItem(LOCAL_COMMENTS_KEY) || "[]"); }
    catch { localComments = []; }
    if (!Array.isArray(localComments)) localComments = [];
  }
  const saveLocalComments = () => localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(localComments));

  function visibleDiaryComments(comments) {
    const deletedIds = new Set(comments
      .filter(comment => Boolean(comment.deleted_at) || (comment.content || comment.body || "") === "该评论已删除")
      .map(comment => comment.id));
    const hiddenIds = new Set(deletedIds);
    let changed = true;
    while (changed) {
      changed = false;
      comments.forEach(comment => {
        if (comment.parent_comment_id && hiddenIds.has(comment.parent_comment_id) && !hiddenIds.has(comment.id)) {
          hiddenIds.add(comment.id);
          changed = true;
        }
      });
    }
    return comments.filter(comment => !hiddenIds.has(comment.id));
  }

  function renderDiaryComments(entry, list, comments, onReply, reload) {
    comments = visibleDiaryComments(comments);
    list.replaceChildren();
    if (!comments.length) {
      list.append(Object.assign(document.createElement("p"), {
        className: "comment-empty", textContent: "还没有评论，来写下第一条吧。"
      }));
    }
    comments.forEach(comment => {
      const content = comment.content || comment.body || "";
      const row = document.createElement("article");
      row.className = "comment-row" + (comment.parent_comment_id ? " comment-reply" : "");
      const meta = document.createElement("div");
      meta.className = "comment-meta";
      meta.textContent = (comment.author_name || "Juvyn 用户") + " · " +
        (comment.created_at ? new Date(comment.created_at).toLocaleString("zh-CN") : "");
      const body = document.createElement("p");
      body.className = "comment-body";
      body.textContent = content;
      row.append(meta, body);

      const actions = document.createElement("div");
      actions.className = "comment-actions";
      if (!comment.parent_comment_id && currentUser && !isGuest) {
        const reply = document.createElement("button");
        reply.type = "button";
        reply.className = "text-button comment-reply-button";
        reply.textContent = "回复";
        reply.addEventListener("click", () => onReply(comment));
        actions.append(reply);
      }
      const canDelete = developerPreview || comment.can_delete === true;
      if (canDelete) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button comment-delete";
        remove.textContent = "删除评论";
        remove.addEventListener("click", async () => {
          if (!confirm("确定删除这条评论吗？")) return;
          if (developerPreview) {
            localComments = localComments.map(item => item.id === comment.id
              ? { ...item, deleted_at: new Date().toISOString() } : item);
            saveLocalComments();
          } else {
            const { error } = await client.from("diary_comments")
              .update({ deleted_at: new Date().toISOString() }).eq("id", comment.id);
            if (error) {
              list.append(Object.assign(document.createElement("p"), {
                className: "notice", textContent: "删除失败，请稍后重试。"
              }));
              console.error(error);
              return;
            }
          }
          await reload();
        });
        actions.append(remove);
      }
      if (actions.childElementCount) row.append(actions);
      list.append(row);
    });
  }

  async function loadDiaryComments(entry, host) {
    host.replaceChildren();
    const list = document.createElement("div");
    list.className = "comment-list";
    list.textContent = "正在加载评论…";
    host.append(list);
    const status = document.createElement("p");
    status.className = "comment-status";
    let replyTo = null;
    const input = document.createElement("textarea");
    input.rows = 2;
    input.maxLength = 1000;
    input.required = true;
    input.placeholder = "写下友善的评论（最多 1000 字）";
    const onReply = comment => {
      replyTo = comment.id;
      input.focus();
      status.textContent = "正在回复这条评论。";
    };
    const reload = () => loadDiaryComments(entry, host);
    let comments = [];
    if (developerPreview) {
      comments = localComments.filter(item => item.diary_id === entry.id)
        .slice().sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map(item => ({
          ...item,
          content: item.deleted_at ? "该评论已删除" : (item.content || item.body || ""),
          can_delete: true
        }));
    } else {
      const { data, error } = await client.from("public_diary_comments")
        .select("id,diary_id,parent_comment_id,content,created_at,is_mine,can_delete,author_name")
        .eq("diary_id", entry.id).order("created_at", { ascending: true }).limit(100);
      if (error) {
        list.textContent = "评论暂时无法加载，请确认数据库评论迁移已执行。";
        console.error(error);
        return;
      }
      comments = data || [];
    }
    renderDiaryComments(entry, list, comments, onReply, reload);
    if (!currentUser || isGuest) {
      host.append(Object.assign(document.createElement("p"), {
        className: "comment-hint", textContent: "登录后即可发表评论。"
      }));
      return;
    }
    const form = document.createElement("form");
    form.className = "comment-form";
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "secondary-button";
    submit.textContent = "发送评论";
    form.append(input, submit);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const content = input.value.trim();
      if (!content || content.length > 1000 || submit.disabled) return;
      submit.disabled = true;
      if (developerPreview) {
        localComments.push({
          id: crypto.randomUUID(), diary_id: entry.id, user_id: currentUser.id,
          parent_comment_id: replyTo, author_name: "开发者测试账号",
          content, created_at: new Date().toISOString(), deleted_at: null
        });
        saveLocalComments();
      } else {
        const { error } = await client.from("diary_comments").insert({
          diary_id: entry.id, user_id: currentUser.id, parent_comment_id: replyTo, content
        });
        if (error) {
          submit.disabled = false;
          status.textContent = error.message?.includes("wait")
            ? "评论太频繁，请稍后再试。" : "评论发送失败，请稍后重试。";
          console.error(error);
          return;
        }
      }
      input.value = "";
      replyTo = null;
      status.textContent = "评论已发送。";
      await reload();
    });
    host.append(status, form);
  }

  function entryCard(entry, mine = false) {
    const card = document.createElement("article");
    card.className = "entry-card";
    const heading = document.createElement("h3");
    heading.textContent = entry.title || "无标题";
    const meta = document.createElement("div");
    meta.className = "entry-meta";
    const date = entry.created_at ? new Date(entry.created_at).toLocaleString("zh-CN") : "";
    meta.textContent = (entry.author_name || "Juvyn 用户") + " · " + date +
      (mine ? (entry.visibility === "private" ? " · 仅自己可见" : " · 公开") : "");
    const body = document.createElement("p");
    body.className = "entry-body";
    body.textContent = entry.body || "";
    card.append(heading, meta, body);
    if (!mine) {
      const commentToggle = document.createElement("button");
      commentToggle.type = "button";
      commentToggle.className = "text-button comment-toggle";
      commentToggle.textContent = "评论 / 查看评论";
      commentToggle.setAttribute("aria-expanded", "false");
      const commentPanel = document.createElement("section");
      commentPanel.className = "comment-panel hidden";
      commentToggle.addEventListener("click", async () => {
        const opening = commentPanel.classList.contains("hidden");
        commentPanel.classList.toggle("hidden", !opening);
        commentToggle.setAttribute("aria-expanded", String(opening));
        if (opening) await loadDiaryComments(entry, commentPanel);
      });
      const commentActions = document.createElement("div");
      commentActions.className = "entry-tags";
      commentActions.append(commentToggle);
      card.append(commentActions, commentPanel);
    }
    if (Array.isArray(entry.tags) && entry.tags.length) {
      const tags = document.createElement("div");
      tags.className = "entry-tags";
      entry.tags.forEach(value => {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "#" + value;
        tags.append(tag);
      });
      card.append(tags);
    }
    if (Array.isArray(entry.photo_urls) && entry.photo_urls.length) {
      const photos = document.createElement("div");
      photos.className = "entry-photos";
      entry.photo_urls.forEach((url, index) => {
        if (!url) return;
        const img = document.createElement("img");
        img.src = url;
        img.alt = "日记照片";
        img.loading = "lazy";
        img.addEventListener("error", async () => {
          const path = entry.photo_paths?.[index];
          if (developerPreview || !client || !path || img.dataset.urlRefreshAttempted === "true") return;
          img.dataset.urlRefreshAttempted = "true";
          try {
            const { data, error } = await client.storage.from("diary-photos")
              .createSignedUrl(path, PHOTO_SIGNED_URL_TTL_SECONDS);
            if (!error && data?.signedUrl) img.src = data.signedUrl;
          } catch {
            // Do not loop: leave the failed image visible if refresh is unavailable.
          }
        }, { once: true });
        photos.append(img);
      });
      card.append(photos);
    }
    if (!mine && currentUser && !isGuest && !developerPreview) {
      const report = document.createElement("button");
      report.type = "button";
      report.className = "text-button";
      report.textContent = "举报";
      report.addEventListener("click", async () => {
        const reason = prompt("请简要说明举报原因（最多 1000 字）：");
        if (!reason?.trim()) return;
        const { error } = await client.from("content_reports").insert({
          reporter_id: currentUser.id, diary_id: entry.id, reason: reason.trim().slice(0, 1000)
        });
        announce("#square-message", error ? "举报提交失败，请稍后重试。" : "举报已提交，感谢你帮助维护社区环境。");
      });
      const actions = document.createElement("div");
      actions.className = "entry-tags";
      actions.append(report);
      card.append(actions);
    }
    if (mine) {
      const actions = document.createElement("div");
      actions.className = "entry-tags";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "text-button";
      edit.textContent = "编辑";
      edit.addEventListener("click", () => {
        editingDiary = entry;
        $("#diary-title").value = entry.title || "";
        $("#diary-body").value = entry.body || "";
        $("#diary-tags").value = (entry.tags || []).join("，");
        document.querySelector('input[name="visibility"][value="' + entry.visibility + '"]').checked = true;
        $("#diary-submit").textContent = "保存修改";
        show("#cancel-edit", true);
        switchView("write");
        announce("#diary-message", "正在编辑这篇日记。");
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button";
      remove.textContent = "删除";
      remove.addEventListener("click", async () => {
        if (!confirm("确定删除这篇日记吗？")) return;
        if (developerPreview) {
          localDiaries = localDiaries.filter(item => item.id !== entry.id);
          saveLocalDiaries();
          loadMyDiaries();
          loadSquare();
          announce("#diary-message", "本地测试日记已删除。");
          return;
        }
        const { error } = await client.from("diaries").delete().eq("id", entry.id);
        if (error) {
          announce("#diary-message", "删除失败，请稍后重试。");
          return;
        }
        if (entry.photo_paths?.length) {
          try {
            const { error: cleanupError } = await client.storage.from("diary-photos").remove(entry.photo_paths);
            if (cleanupError) announce("#diary-message", "日记已删除，但部分照片清理失败；请联系管理员处理。");
          } catch {
            announce("#diary-message", "日记已删除，但照片清理请求失败；请联系管理员处理。");
          }
        }
        loadMyDiaries();
      });
      actions.append(edit, remove);
      card.append(actions);
    }
    return card;
  }

  async function attachPhotoUrls(entries) {
    if (!client || !entries.length) return entries;
    return Promise.all(entries.map(async entry => {
      const paths = Array.isArray(entry.photo_paths) ? entry.photo_paths : [];
      const urls = [];
      for (const path of paths) {
        const { data } = await client.storage.from("diary-photos").createSignedUrl(path, PHOTO_SIGNED_URL_TTL_SECONDS);
        // Keep array positions aligned with photo_paths so an expired URL can be refreshed.
        urls.push(data?.signedUrl || null);
      }
      return { ...entry, photo_urls: urls };
    }));
  }

  async function loadSquare() {
    const list = $("#square-list");
    list.replaceChildren();
    if (developerPreview) {
      const entries = localDiaries.filter(entry => entry.visibility === "public").map(entry => ({ ...entry, author_name: "开发者测试账号", photo_urls: entry.photo_urls || [] }));
      if (!entries.length) list.append(Object.assign(document.createElement("div"), { className: "empty-state", textContent: "本地测试广场暂无公开日记。" }));
      else entries.forEach(entry => list.append(entryCard(entry, false)));
      return;
    }
    if (!client) {
      list.append(Object.assign(document.createElement("div"), {
        className: "empty-state", textContent: "云端服务尚未配置。完成 Supabase 配置后，这里会显示公开日记。"
      }));
      return;
    }
    const { data, error } = await client.from("public_diaries")
      .select("id,title,body,tags,photo_paths,created_at,author_name")
      .order("created_at", { ascending: false }).limit(50);
    if (error) {
      list.textContent = "暂时无法加载日记广场，请稍后重试。";
      console.error(error);
      return;
    }
    const entries = await attachPhotoUrls(data || []);
    if (!entries.length) {
      list.append(Object.assign(document.createElement("div"), {
        className: "empty-state", textContent: "广场还没有公开日记，期待第一篇分享。"
      }));
      return;
    }
    entries.forEach(entry => list.append(entryCard(entry)));
  }

  async function loadMyDiaries() {
    if (developerPreview) {
      const list = $("#my-diaries");
      list.replaceChildren();
      if (!localDiaries.length) list.append(Object.assign(document.createElement("div"), { className: "empty-state", textContent: "还没有本地测试日记，点击底部“写日记”开始测试。" }));
      else localDiaries.slice().sort((a,b) => b.created_at.localeCompare(a.created_at)).forEach(entry => list.append(entryCard(entry, true)));
      return;
    }
    if (!client || !currentUser || isGuest) return;
    const list = $("#my-diaries");
    list.replaceChildren();
    const { data, error } = await client.from("diaries")
      .select("id,user_id,title,body,tags,visibility,photo_paths,created_at")
      .eq("user_id", currentUser.id).order("created_at", { ascending: false }).limit(100);
    if (error) {
      list.textContent = "暂时无法读取你的日记。";
      console.error(error);
      return;
    }
    const entries = await attachPhotoUrls(data || []);
    if (!entries.length) {
      list.append(Object.assign(document.createElement("div"), {
        className: "empty-state", textContent: "还没有日记，写下第一篇吧。"
      }));
      return;
    }
    entries.forEach(entry => list.append(entryCard(entry, true)));
  }

  async function loadAdminPanel() {
    if (developerPreview) {
      show("#admin-panel", false);
      return;
    }
    if (!client || !currentUser || isGuest) return;
    const { data: isAdmin, error: roleError } = await client.rpc("is_current_user_admin");
    if (roleError || !isAdmin) {
      show("#admin-panel", false);
      return;
    }
    show("#admin-panel", true);
    const securityList = $("#admin-security-list");
    const reportList = $("#admin-reports-list");
    const actionList = $("#admin-actions-list");
    securityList.replaceChildren();
    reportList.replaceChildren();
    actionList.replaceChildren();

    const { data: events, error: eventsError } = await client.from("login_security_events")
      .select("id,user_id,event_type,created_at,details").order("created_at", { ascending: false }).limit(100);
    if (eventsError) {
      securityList.textContent = "无法读取安全记录。";
    } else if (!events?.length) {
      securityList.textContent = "暂无安全记录。";
    } else {
      events.forEach(event => {
        const row = document.createElement("div");
        row.className = "friend-row";
        const label = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = event.event_type === "register_success" ? "注册成功" :
          event.event_type === "login_success" ? "登录成功" :
          event.event_type === "login_failure" ? "登录失败" : "安全异常";
        const detail = document.createElement("small");
        detail.textContent = (event.user_id || event.details?.identifier || "未知账号") + " · " +
          new Date(event.created_at).toLocaleString("zh-CN");
        label.append(title, detail);
        row.append(label);
        securityList.append(row);
      });
    }

    const { data: reports, error: reportsError } = await client.from("content_reports")
      .select("id,reporter_id,diary_id,reason,status,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (reportsError) {
      reportList.textContent = "无法读取举报记录。";
    } else if (!reports?.length) {
      reportList.textContent = "暂无举报记录。";
    } else {
      for (const report of reports) {
        const { data: diary } = await client.from("public_diaries")
          .select("title,body").eq("id", report.diary_id).maybeSingle();
        const row = document.createElement("div");
        row.className = "friend-row admin-report";
        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = (diary?.title || "公开日记") + " · " + report.status;
        const detail = document.createElement("small");
        detail.textContent = report.reason + " · " + new Date(report.created_at).toLocaleString("zh-CN");
        info.append(title, detail);
        const actions = document.createElement("div");
        [["reviewing","处理中"],["resolved","已处理"],["rejected","驳回"]].forEach(([status,label]) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = label;
          button.disabled = report.status === status;
          button.addEventListener("click", async () => {
            button.disabled = true;
            const { error } = await client.rpc("admin_update_report_status", {
              p_report_id: report.id, p_status: status
            });
            if (error) announce("#diary-message", "更新举报状态失败。");
            await loadAdminPanel();
          });
          actions.append(button);
        });
        row.append(info, actions);
        reportList.append(row);
      }
    }

    const { data: actions, error: actionsError } = await client.from("admin_action_logs")
      .select("id,action,target_type,target_id,created_at,details")
      .order("created_at", { ascending: false }).limit(100);
    if (actionsError) {
      actionList.textContent = "无法读取管理操作记录。";
    } else if (!actions?.length) {
      actionList.textContent = "暂无管理操作记录。";
    } else {
      actions.forEach(item => {
        const row = document.createElement("div");
        row.className = "friend-row";
        row.textContent = item.action + " · " + item.target_type + " · " +
          new Date(item.created_at).toLocaleString("zh-CN");
        actionList.append(row);
      });
    }
  }

  async function loadSocialConnections() {
    if (developerPreview) {
      $("#friend-requests").textContent = "开发者预览模式不连接好友服务。";
      $("#friend-list").textContent = "好友列表需要云端服务。";
      return;
    }
    if (!client || !currentUser || isGuest) return;
    const requests = $("#friend-requests");
    const friends = $("#friend-list");
    requests.replaceChildren();
    friends.replaceChildren();
    const { data, error } = await client.rpc("get_my_social_connections");
    if (error) {
      requests.textContent = "暂时无法读取好友信息，请确认已执行最新数据库脚本。";
      console.error(error);
      return;
    }
    const incoming = (data || []).filter(item => item.kind === "request");
    const connected = (data || []).filter(item => item.kind === "friend");
    if (!incoming.length) requests.append(Object.assign(document.createElement("div"), {
      className: "empty-state", textContent: "暂无待处理好友申请。"
    }));
    incoming.forEach(item => {
      const row = document.createElement("div");
      row.className = "friend-row";
      const info = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = item.display_name || "Juvyn 用户";
      const code = document.createElement("small");
      code.textContent = "编码：" + item.user_code;
      info.append(name, code);
      const actions = document.createElement("div");
      const accept = document.createElement("button");
      accept.type = "button";
      accept.textContent = "接受";
      accept.addEventListener("click", async () => {
        accept.disabled = true;
        const { error: acceptError } = await client.rpc("accept_friend_request", { p_request_id: item.request_id });
        if (acceptError) announce("#friend-message", "接受失败，请稍后重试。");
        await loadSocialConnections();
      });
      const decline = document.createElement("button");
      decline.type = "button";
      decline.className = "danger";
      decline.textContent = "拒绝";
      decline.addEventListener("click", async () => {
        decline.disabled = true;
        const { error: declineError } = await client.from("friend_requests")
          .update({ status: "declined", updated_at: new Date().toISOString() })
          .eq("id", item.request_id);
        if (declineError) announce("#friend-message", "拒绝失败，请稍后重试。");
        await loadSocialConnections();
      });
      actions.append(accept, decline);
      row.append(info, actions);
      requests.append(row);
    });
    if (!connected.length) friends.append(Object.assign(document.createElement("div"), {
      className: "empty-state", textContent: "还没有好友。"
    }));
    connected.forEach(item => {
      const row = document.createElement("div");
      row.className = "friend-row";
      const info = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = item.display_name || "Juvyn 用户";
      const code = document.createElement("small");
      code.textContent = "编码：" + item.user_code;
      info.append(name, code);
      row.append(info);
      friends.append(row);
    });
  }

  async function stopQrScanner() {
    if (qrControls) qrControls.stop();
    qrControls = null;
    show("#qr-scan-video", false);
    $("#scan-friend-qr").textContent = "扫描好友二维码";
  }

  async function loadProfile(user) {
    if (!client || !user) return;
    const { data, error } = await client.from("user_profiles")
      .select("display_name,user_code,qr_token").eq("user_id", user.id).single();
    if (error || !data) {
      announce("#profile-code", "个人资料尚未就绪，请检查数据库初始化。");
      console.error(error);
      return;
    }
    profile = data;
    setText("#profile-name", data.display_name || user.email);
    setText("#profile-code", "专属编码：" + data.user_code);
    const qr = $("#profile-qr");
    qr.replaceChildren();
    const canvas = document.createElement("canvas");
    qr.append(canvas);
    const { default: QRCode } = await import("qrcode");
    QRCode.toCanvas(canvas, data.qr_token, { width: 132, margin: 1 }, error => {
      if (error) qr.textContent = "二维码生成失败";
    });
  }

  async function uploadPhotos(files, diaryId) {
    const paths = [];
    try {
      for (const file of files) {
        if (!file.type.startsWith("image/")) throw new Error("只能上传图片文件。");
        if (file.size > 8 * 1024 * 1024) throw new Error("单张照片不能超过 8 MB。");
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
        const path = currentUser.id + "/" + diaryId + "/" + crypto.randomUUID() + "-" + safeName;
        const { error } = await client.storage.from("diary-photos").upload(path, file, {
          cacheControl: "3600", upsert: false, contentType: file.type
        });
        if (error) throw error;
        paths.push(path);
      }
      return paths;
    } catch (error) {
      if (paths.length) {
        try {
          const { error: cleanupError } = await client.storage.from("diary-photos").remove(paths);
          if (cleanupError) console.warn("照片上传失败后的清理未完成：", cleanupError);
        } catch (cleanupError) {
          console.warn("照片上传失败后的清理请求异常：", cleanupError);
        }
      }
      throw error;
    }
  }

  document.querySelectorAll("[data-auth-mode]").forEach(button =>
    button.addEventListener("click", () => switchAuthMode(button.dataset.authMode)));
  document.querySelectorAll("[data-view]").forEach(button =>
    button.addEventListener("click", () => switchView(button.dataset.view)));

  $("#my-diaries-open").addEventListener("click", async () => {
    show("#me-main-content", false);
    show("#my-diaries-view", true);
    $("#view-root").focus({ preventScroll: true });
    await loadMyDiaries();
  });
  $("#my-diaries-back").addEventListener("click", () => {
    show("#my-diaries-view", false);
    show("#me-main-content", true);
    $("#view-root").focus({ preventScroll: true });
  });
  $("#settings-open").addEventListener("click", () => switchView("settings"));
  $("#settings-back").addEventListener("click", () => switchView("me"));
  $("#settings-easter-egg-open").addEventListener("click", () => {
    show("#settings-main-content", false);
    show("#settings-easter-egg-view", true);
    $("#view-root").focus({ preventScroll: true });
  });
  $("#settings-easter-egg-back").addEventListener("click", () => {
    show("#settings-easter-egg-view", false);
    show("#settings-main-content", true);
    $("#view-root").focus({ preventScroll: true });
  });
  ["#settings-font-size", "#settings-default-visibility", "#settings-reduce-motion", "#settings-frame-rate", "#settings-language"].forEach(selector => {
    const control = $(selector);
    if (!control) return;
    control.addEventListener("change", saveUserSettings);
  });
  $("#settings-logout-button").addEventListener("click", () => $("#logout-button").click());

  $("#resend-confirmation").addEventListener("click", async () => {
    if (!client) {
      announce("#auth-message", "账号服务尚未配置，暂时无法发送验证邮件。");
      return;
    }
    const email = $("#email").value.trim();
    if (!email) {
      announce("#auth-message", "请先填写注册时使用的邮箱。");
      $("#email").focus();
      return;
    }
    const button = $("#resend-confirmation");
    button.disabled = true;
    try {
      const { error } = await client.auth.resend({ type: "signup", email });
      if (error) throw error;
      announce("#auth-message", "验证邮件已重新发送，请检查收件箱和垃圾邮件文件夹。");
    } catch (error) {
      announce("#auth-message", "发送失败：" + (error.message || "请稍后重试。"));
    } finally {
      button.disabled = false;
    }
  });

  $("#guest-enter").addEventListener("click", () => openApp(true));

  $("#auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!client) {
      announce("#auth-message", "账号服务尚未配置，暂时无法注册或登录。");
      return;
    }
    const button = $("#auth-submit");
    button.disabled = true;
    const email = $("#email").value.trim();
    const password = $("#password").value;
    try {
      if (authMode === "signup") {
        if (!$("#accept-terms").checked) {
          announce("#auth-message", "请先阅读并同意隐私政策与社区规范。");
          return;
        }
        const displayName = $("#display-name").value.trim();
        if (!displayName || displayName.length > 24) {
          announce("#auth-message", "注册时请填写 1 至 24 个字符的昵称。");
          $("#display-name").focus();
          return;
        }
        const { data, error } = await client.auth.signUp({
          email, password, options: { data: { display_name: displayName } }
        });
        if (error) throw error;
        if (data.session && data.user) {
          currentUser = data.user;
          await loadProfile(currentUser);
          openApp(false);
        } else {
          announce("#auth-message", "注册请求已提交，请到邮箱完成验证后再登录。");
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        currentUser = data.user;
        const { error: auditError } = await client.rpc("record_login_success");
        if (auditError) console.warn("登录安全记录写入失败：", auditError);
        await loadProfile(currentUser);
        openApp(false);
      }
    } catch (error) {
      if (authMode === "login" && client) {
        // Record only a masked account identifier; never send or store the password.
        client.functions.invoke("record-login-failure", { body: { email } }).catch(() => {});
      }
      announce("#auth-message", "操作失败：" + (error.message || "请检查输入和网络。"));
    } finally {
      button.disabled = false;
    }
  });

  $("#add-friend-button").addEventListener("click", async () => {
    if (developerPreview) {
      announce("#friend-message", "开发者本地预览模式：好友申请需要云端服务，当前不会真实发送。");
      return;
    }
    if (!client || !currentUser || isGuest) return;
    const identity = $("#friend-identity").value.trim();
    if (!identity) {
      announce("#friend-message", "请先输入好友数字编码或二维码身份标识。");
      return;
    }
    const button = $("#add-friend-button");
    button.disabled = true;
    try {
      const { error } = await client.rpc("send_friend_request_by_identity", { p_identity: identity });
      if (error) throw error;
      $("#friend-identity").value = "";
      announce("#friend-message", "好友申请已发送。");
      loadSocialConnections();
    } catch (error) {
      announce("#friend-message", "发送失败：" + (error.message || "请检查编码是否正确。"));
    } finally {
      button.disabled = false;
    }
  });

  $("#scan-friend-qr").addEventListener("click", async () => {
    if (qrControls) {
      await stopQrScanner();
      return;
    }
    try {
      show("#qr-scan-video", true);
      $("#scan-friend-qr").textContent = "停止扫描";
      if (!qrReader) {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        qrReader = new BrowserQRCodeReader();
      }
      qrControls = await qrReader.decodeFromVideoDevice(undefined, $("#qr-scan-video"), (result) => {
        if (!result) return;
        $("#friend-identity").value = result.getText().trim();
        stopQrScanner();
        announce("#friend-message", "二维码识别成功，请点击“发送好友申请”确认。");
      });
    } catch (error) {
      await stopQrScanner();
      announce("#friend-message", "无法打开摄像头，请检查浏览器权限，或手动输入好友编码。");
    }
  });
  window.addEventListener("pagehide", stopQrScanner);

  $("#diary-photos").addEventListener("change", event => {
    selectedPhotos = [...event.target.files].slice(0, 6);
    clearPhotoPreview();
    const preview = $("#photo-preview");
    selectedPhotos.forEach(file => {
      const img = document.createElement("img");
      img.alt = "待上传照片预览";
      const previewUrl = URL.createObjectURL(file);
      photoPreviewUrls.push(previewUrl);
      img.src = previewUrl;
      preview.append(img);
    });
    if (event.target.files.length > 6) announce("#diary-message", "最多选择 6 张照片。");
  });

  $("#diary-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (developerPreview) {
      const title = $("#diary-title").value.trim();
      const body = $("#diary-body").value.trim();
      if (!title && !body && !selectedPhotos.length && !editingDiary) {
        announce("#diary-message", "请至少填写文字或选择照片。");
        return;
      }
      const button = $("#diary-submit");
      button.disabled = true;
      try {
        const newPhotos = await Promise.all(selectedPhotos.map(fileAsDataUrl));
        const tags = $("#diary-tags").value.split(/[，,]/).map(tag => tag.trim()).filter(Boolean).slice(0, 10);
        const visibility = document.querySelector('input[name="visibility"]:checked').value;
        const record = {
          id: editingDiary?.id || crypto.randomUUID(), title: title || "无标题", body, tags, visibility,
          photo_urls: [...(editingDiary?.photo_urls || []), ...newPhotos], photo_paths: [],
          created_at: editingDiary?.created_at || new Date().toISOString()
        };
        const previous = localDiaries.findIndex(item => item.id === record.id);
        if (previous >= 0) localDiaries[previous] = record; else localDiaries.unshift(record);
        saveLocalDiaries();
        $("#diary-form").reset();
        applyDefaultDiaryVisibility();
        selectedPhotos = [];
        editingDiary = null;
        clearPhotoPreview();
        $("#diary-submit").textContent = "保存日记";
        show("#cancel-edit", false);
        announce("#diary-message", "本地测试日记已保存（仅此设备可见，不会上传云端）。");
        loadMyDiaries();
        loadSquare();
      } catch (error) {
        announce("#diary-message", "本地保存失败：" + (error.message || "请减少照片数量或大小后重试。"));
      } finally { button.disabled = false; }
      return;
    }
    if (!client || !currentUser || isGuest) return;
    const title = $("#diary-title").value.trim();
    const body = $("#diary-body").value.trim();
    if (!title && !body && !selectedPhotos.length && !editingDiary) {
      announce("#diary-message", "请至少填写文字或选择照片。");
      return;
    }
    const button = $("#diary-submit");
    button.disabled = true;
    const diaryId = editingDiary?.id || crypto.randomUUID();
    let newPhotoPaths = [];
    try {
      newPhotoPaths = await uploadPhotos(selectedPhotos, diaryId);
      const tags = $("#diary-tags").value.split(/[，,]/).map(tag => tag.trim()).filter(Boolean).slice(0, 10);
      const visibility = document.querySelector('input[name="visibility"]:checked').value;
      const payload = {
        title: title || "无标题", body, tags, visibility,
        photo_paths: [...(editingDiary?.photo_paths || []), ...newPhotoPaths]
      };
      const result = editingDiary
        ? await client.from("diaries").update(payload).eq("id", diaryId).eq("user_id", currentUser.id)
        : await client.from("diaries").insert({ id: diaryId, user_id: currentUser.id, ...payload });
      if (result.error) throw result.error;
      newPhotoPaths = [];
      $("#diary-form").reset();
        applyDefaultDiaryVisibility();
      selectedPhotos = [];
      editingDiary = null;
      clearPhotoPreview();
      $("#diary-submit").textContent = "保存日记";
      show("#cancel-edit", false);
      announce("#diary-message", "日记已保存。");
      loadMyDiaries();
      loadSquare();
    } catch (error) {
      if (newPhotoPaths.length) {
        try {
          const { error: cleanupError } = await client.storage.from("diary-photos").remove(newPhotoPaths);
          if (cleanupError) console.warn("日记保存失败后的照片清理未完成：", cleanupError);
        } catch (cleanupError) {
          console.warn("日记保存失败后的照片清理请求异常：", cleanupError);
        }
      }
      announce("#diary-message", "保存失败：" + (error.message || "请稍后重试。"));
    } finally {
      button.disabled = false;
    }
  });

  $("#cancel-edit").addEventListener("click", () => {
    editingDiary = null;
    selectedPhotos = [];
    $("#diary-form").reset();
        applyDefaultDiaryVisibility();
    clearPhotoPreview();
    $("#diary-submit").textContent = "保存日记";
    show("#cancel-edit", false);
    announce("#diary-message", "");
  });

  $("#feedback-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (developerPreview) {
      const content = $("#feedback-content").value.trim();
      if (!content) { announce("#feedback-message", "请先填写反馈内容。"); return; }
      announce("#feedback-message", "开发者本地预览：表单交互正常；此模式不会审核或发送邮件。");
      return;
    }
    if (!client || !currentUser || isGuest) return;
    const button = $("#feedback-form button[type=\"submit\"]");
    if (button.disabled) return;
    button.disabled = true;
    try {
      const { data, error } = await client.functions.invoke("submit-feedback", {
        body: {
          type: $("#feedback-type").value,
          content: $("#feedback-content").value.trim(),
          replyEmail: $("#feedback-email").value.trim() || null
        }
      });
      if (error) throw error;
      announce("#feedback-message", data?.message || "反馈已提交，感谢你的建议。");
      $("#feedback-form").reset();
    } catch (error) {
      announce("#feedback-message", "提交失败：" + (error.message || "请稍后重试。"));
    } finally {
      button.disabled = false;
    }
  });

  $("#logout-button").addEventListener("click", async () => {
    if (client && !developerPreview) await client.auth.signOut();
    currentUser = null;
    profile = null;
    isGuest = false;
    show("#app-screen", false);
    show("#auth-screen", true);
    switchAuthMode("login");
  });
  $("#header-account").addEventListener("click", () => {
    if (isGuest) {
      isGuest = false;
      show("#app-screen", false);
      show("#auth-screen", true);
      switchAuthMode("login");
    } else {
      switchView("me");
    }
  });

  document.querySelectorAll("[data-provider]").forEach(button => {
    button.addEventListener("click", () => announce("#auth-message", "微信和 QQ 登录需要先在服务商控制台开通 OAuth 凭据，配置完成后再启用。"));
  });

  if (!configured) {
    announce("#auth-message", "当前为未配置状态。可以先以游客身份浏览界面；配置 Supabase 后才能使用账号、云端日记和意见反馈。");
  }
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.warn));
  }
  if (developerPreview) {
    currentUser = { id: "developer-local-preview", email: "developer@local.test" };
    profile = { display_name: "开发者测试账号", user_code: "LOCAL-TEST", qr_token: "LOCAL-TEST" };
    show("#auth-screen", false);
    openApp(false);
  } else if (client) {
    client.auth.getSession().then(async ({ data, error }) => {
      if (error) return;
      if (data.session?.user) {
        currentUser = data.session.user;
        await loadProfile(currentUser);
        openApp(false);
      }
    });
  }
  loadUserSettings();
  if (!developerPreview) switchAuthMode("login");
})();