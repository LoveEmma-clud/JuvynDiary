import { createClient } from "@supabase/supabase-js";

(() => {
  "use strict";
  const url = import.meta.env.VITE_SUPABASE_URL || "";
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
  const configured = /^https:\/\//.test(url) && anonKey.length > 20 && !/YOUR[-_]/i.test(url + anonKey);
  if (!configured) return;

  const client = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  let currentUser = null;
  const attached = new WeakSet();

  const element = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };

  async function refreshSession() {
    const { data } = await client.auth.getSession();
    currentUser = data.session?.user || null;
  }

  function addCommentPanel(card) {
    const diaryId = card.dataset.entryId;
    if (!diaryId || attached.has(card)) return;
    attached.add(card);

    const panel = element("section", "comment-panel");
    const toggle = element("button", "comment-toggle", "查看评论");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    const content = element("div", "comment-content");
    content.hidden = true;
    const list = element("div", "comment-list");
    const status = element("p", "comment-status");
    const form = element("form", "comment-form");
    const textarea = element("textarea");
    textarea.maxLength = 1000;
    textarea.placeholder = "写下友善的评论…";
    textarea.setAttribute("aria-label", "评论内容");
    const submit = element("button", "", "发送评论");
    submit.type = "submit";
    const note = element("p", "comment-note");
    note.textContent = "请保持友善。游客可以浏览评论，登录后才能发表评论。";
    form.append(textarea, submit);
    content.append(list, status, form, note);
    panel.append(toggle, content);
    card.append(panel);

    let replyTo = null;
    let loaded = false;

    function updateFormAccess() {
      const allowed = Boolean(currentUser);
      form.hidden = !allowed;
      note.hidden = allowed;
    }

    async function loadComments() {
      list.replaceChildren(element("p", "comment-note", "正在加载评论…"));
      const { data, error } = await client.from("public_diary_comments")
        .select("id,diary_id,parent_comment_id,content,created_at,is_mine,author_name")
        .eq("diary_id", diaryId)
        .order("created_at", { ascending: true });
      if (error) {
        list.replaceChildren(element("p", "comment-note", "评论暂时无法加载，请稍后重试。"));
        console.warn("JuvynDiary comment load failed:", error);
        return;
      }
      list.replaceChildren();
      const comments = data || [];
      if (!comments.length) {
        list.append(element("p", "comment-note", "还没有评论，来写下第一条吧。"));
        return;
      }
      for (const comment of comments) {
        const row = element("article", "comment-item" + (comment.parent_comment_id ? " reply" : ""));
        const meta = element("div", "comment-meta");
        meta.append(element("strong", "", comment.author_name || "Juvyn 用户"));
        meta.append(element("time", "", new Date(comment.created_at).toLocaleString("zh-CN")));
        const body = element("p", "comment-text", comment.content || "");
        row.append(meta, body);
        const actions = element("div", "comment-actions");
        if (!comment.parent_comment_id) {
          const reply = element("button", "", "回复");
          reply.type = "button";
          reply.addEventListener("click", () => {
            replyTo = comment.id;
            textarea.focus();
            status.textContent = "正在回复这条评论；再次点击回复可更换对象。";
          });
          actions.append(reply);
        }
        if (comment.is_mine && comment.content !== "该评论已删除") {
          const remove = element("button", "", "删除");
          remove.type = "button";
          remove.addEventListener("click", async () => {
            remove.disabled = true;
            const { error: deleteError } = await client.from("diary_comments")
              .update({ deleted_at: new Date().toISOString() }).eq("id", comment.id);
            if (deleteError) {
              status.textContent = "删除评论失败，请稍后重试。";
              remove.disabled = false;
            } else {
              status.textContent = "评论已删除。";
              await loadComments();
            }
          });
          actions.append(remove);
        }
        if (actions.childElementCount) row.append(actions);
        list.append(row);
      }
    }

    toggle.addEventListener("click", async () => {
      const opening = content.hidden;
      content.hidden = !opening;
      toggle.setAttribute("aria-expanded", String(opening));
      toggle.textContent = opening ? "收起评论" : "查看评论";
      if (opening && !loaded) {
        loaded = true;
        await loadComments();
      }
      updateFormAccess();
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!currentUser) {
        status.textContent = "请先登录后发表评论。";
        return;
      }
      const text = textarea.value.trim();
      if (!text || text.length > 1000) {
        status.textContent = "评论需要填写 1 至 1000 个字符。";
        return;
      }
      submit.disabled = true;
      const { error } = await client.from("diary_comments").insert({
        diary_id: diaryId,
        user_id: currentUser.id,
        parent_comment_id: replyTo,
        content: text
      });
      submit.disabled = false;
      if (error) {
        status.textContent = error.message?.includes("wait") ? "评论太频繁，请稍后再试。" : "评论发送失败，请稍后重试。";
        console.warn("JuvynDiary comment submit failed:", error);
        return;
      }
      textarea.value = "";
      replyTo = null;
      status.textContent = "评论已发送。";
      await loadComments();
    });

    updateFormAccess();
  }

  function scanCards() {
    document.querySelectorAll("#square-list .entry-card[data-entry-id]").forEach(addCommentPanel);
  }

  function syncCommentAccess() {
    document.querySelectorAll("#square-list .comment-panel").forEach(panel => {
      const form = panel.querySelector(".comment-form");
      const note = panel.querySelector(".comment-note:last-child");
      if (form) form.hidden = !currentUser;
      if (note) note.hidden = Boolean(currentUser);
    });
  }

  refreshSession().then(() => { scanCards(); syncCommentAccess(); });
  client.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    syncCommentAccess();
  });

  const square = document.querySelector("#square-list");
  if (square) {
    new MutationObserver(scanCards).observe(square, { childList: true, subtree: true });
    scanCards();
  }
})();
