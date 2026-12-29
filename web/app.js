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
  const saveLocalDiaries = () => {
    try { localStorage.setItem(LOCAL_DIARIES_KEY, JSON.stringify(localDiaries)); return true; }
    catch { return false; }
  };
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

  const setText = (selector, value) => { $(selector).textContent = translateText(value || ""); };
  const show = (selector, visible) => $(selector).classList.toggle("hidden", !visible);
  const announce = (selector, value) => setText(selector, value);

  const SETTINGS_KEY = "juvyndiary.preferences.v1";
  const DEFAULT_SETTINGS = { fontSize: "normal", defaultVisibility: "private", reduceMotion: false, frameRate: "60", particleDensity: "moderate", language: "zh-CN" };
  const LOCALE_TEXT = {
    ja: {
      "登录":"ログイン","注册":"新規登録","游客浏览":"ゲスト閲覧","昵称":"ニックネーム","给自己取个昵称":"ニックネームを入力",
      "邮箱":"メールアドレス","密码":"パスワード","至少 8 位":"8文字以上","创建账号":"アカウント作成","重新发送验证邮件":"確認メールを再送",
      "隐私政策":"プライバシーポリシー","社区规范":"コミュニティガイドライン","日记广场":"日記広場","公开日记":"公開日記",
      "看看大家愿意分享的生活片段。":"みんなが共有した日々のひとコマを見てみましょう。",
      "消息":"メッセージ","通过专属编码或二维码身份标识添加好友":"専用コードまたはQRコードで友達を追加",
      "输入好友数字编码或二维码内容":"友達のコードまたはQRコード情報を入力","发送好友申请":"友達申請を送信","扫描好友二维码":"友達のQRコードをスキャン",
      "好友申请":"友達申請","我的好友":"友達","还没有好友。":"まだ友達はいません。",
      "写日记":"日記を書く","标题":"タイトル","给今天起个标题":"今日のタイトルを入力","正文":"本文",
      "此刻的心情、今天发生的事……":"今の気持ち、今日あったこと……","标签":"タグ","例如：生活、旅行、成长，用逗号分隔":"例：日常、旅行、成長。カンマで区切る",
      "照片（可选）":"写真（任意）","谁可以看见":"公開範囲","仅自己可见":"自分のみ","发布到日记广场":"日記広場に公開",
      "保存日记":"日記を保存","取消编辑":"編集をキャンセル","意见反馈":"フィードバック","反馈类型":"種類",
      "产品建议":"機能の提案","问题 / Bug":"不具合 / バグ","其他":"その他","内容":"内容",
      "联系邮箱（选填）":"返信先メールアドレス（任意）","提交反馈":"送信","我的":"マイページ","退出登录":"ログアウト",
      "我的日记":"自分の日記","收藏并管理自己写下的每一篇日记":"自分の日記を保存・管理","设置":"設定",
      "显示、隐私偏好与账号选项":"表示・プライバシー・アカウント設定","管理员中心":"管理者センター",
      "语言设置":"言語設定","界面语言":"表示言語","简体中文":"簡体字中国語","日本語":"日本語","English":"英語","繁體中文":"繁体字中国語",
      "语言偏好会保存在当前设备；其他语言的完整界面翻译将逐步完善。":"言語設定はこの端末に保存されます。翻訳は順次追加されます。",
      "显示设置":"表示設定","字体大小":"文字サイズ","标准":"標準","较大":"大きい",
      "动态效果帧率":"アニメーションのフレームレート","省电柔和":"省電力・穏やか","流畅（推荐）":"滑らか（おすすめ）","高刷新率设备":"高リフレッシュレート端末",
      "减少界面动画":"アニメーションを減らす","关闭装饰性动效，提升舒适度":"装飾アニメーションを停止して快適性を向上",
      "隐私偏好":"プライバシー設定","新日记默认可见范围":"新しい日記のデフォルト公開範囲","仅自己可见（推荐）":"自分のみ（おすすめ）",
      "此选项只影响之后新建日记的默认值，不会更改已有日记。发布前仍可在写日记页面单独调整。":"この設定は今後作成する日記にのみ適用され、既存の日記は変更されません。投稿前に個別設定もできます。",
      "账号与安全":"アカウントとセキュリティ","当前账号":"現在のアカウント","通用设置":"一般設定",
      "推送通知":"プッシュ通知","暂未接入":"未対応","隐私政策":"プライバシーポリシー","社区规范":"コミュニティガイドライン",
      "彩蛋":"お楽しみ","藏着一份小小的祝福":"小さなお祝いのメッセージ","返回我的":"マイページに戻る","返回设置":"設定に戻る",
      "每一篇日记，都是生活的收藏。":"日記の一ページ一ページが、暮らしの宝物。","尚未登录":"未ログイン",
      "暂无待处理申请。":"保留中の申請はありません。","正在加载公开日记…":"公開日記を読み込み中…","正在加载评论…":"コメントを読み込み中…",
      "还没有评论，来写下第一条吧。":"まだコメントはありません。最初のコメントを書きましょう。","回复":"返信","删除评论":"コメントを削除",
      "评论 / 查看评论":"コメント / コメントを見る","发送评论":"コメントを送信","登录后即可发表评论。":"ログインするとコメントできます。",
      "请至少填写文字或选择照片。":"本文を入力するか写真を選択してください。","日记已保存。":"日記を保存しました。",
      "请先填写反馈内容。":"フィードバックを入力してください。","反馈已提交，感谢你的建议。":"送信しました。ご意見ありがとうございます。",
      "本地测试日记已保存（仅此设备可见，不会上传云端）。":"テスト日記を端末に保存しました（この端末のみ。クラウドにはアップロードされません）。"

      ,"广场":"広場","意见":"フィードバック","COMMUNITY":"コミュニティ","MESSAGES":"メッセージ","YOUR MOMENT":"あなたのひととき","YOUR VOICE":"あなたの声","MY SPACE":"マイスペース","PREFERENCES":"設定",
      "春の小径 · 春日樱径":"春の小径","静かな庭 · 静谧庭院":"静かな庭","朝の富士 · 富士晨光":"朝の富士","京の灯り · 京都灯影":"京の灯り","町家の午後 · 町屋午后":"町家の午後",
      "30 FPS · 省电柔和":"30 FPS · 省電力","60 FPS · 流畅（推荐）":"60 FPS · 滑らか（おすすめ）","120 FPS · 高刷新率设备":"120 FPS · 高リフレッシュレート端末",
      "照片仅在你授权选择后上传。私密日记及其照片只允许作者访问。":"写真は許可された場合のみアップロードされます。非公開の日記と写真にアクセスできるのは作成者のみです。",
      "反馈仅供产品改进。提交后，反馈内容会交由 AI 内容安全服务审核；审核通过后通过邮件发送给开发者。请勿填写密码、验证码或私密日记内容。":"フィードバックは製品改善にのみ使用されます。送信後、AI安全審査を通過した内容のみ開発者にメール送信されます。パスワード、確認コード、非公開の日記は入力しないでください。",
      "语言偏好会保存在当前设备；其他语言的完整界面翻译将逐步完善。":"言語設定はこの端末に保存されます。ほかの言語の翻訳は順次追加されます。"
    },
    en: {
      "登录":"Log in","注册":"Sign up","游客浏览":"Browse as guest","昵称":"Display name","给自己取个昵称":"Choose a display name",
      "邮箱":"Email","密码":"Password","至少 8 位":"At least 8 characters","创建账号":"Create account","重新发送验证邮件":"Resend verification email",
      "隐私政策":"Privacy policy","社区规范":"Community guidelines","日记广场":"Diary Square","公开日记":"Public diaries",
      "看看大家愿意分享的生活片段。":"Explore moments people choose to share.","消息":"Messages",
      "通过专属编码或二维码身份标识添加好友":"Add friends with a unique code or QR identity","输入好友数字编码或二维码内容":"Enter a friend code or QR content",
      "发送好友申请":"Send friend request","扫描好友二维码":"Scan friend QR code","好友申请":"Friend requests","我的好友":"My friends",
      "还没有好友。":"No friends yet.","写日记":"Write diary","标题":"Title","给今天起个标题":"Give today a title","正文":"Entry",
      "此刻的心情、今天发生的事……":"Your thoughts and moments from today…","标签":"Tags",
      "例如：生活、旅行、成长，用逗号分隔":"e.g. life, travel, growth; separate with commas","照片（可选）":"Photos (optional)",
      "谁可以看见":"Who can see this","仅自己可见":"Only me","发布到日记广场":"Publish to Diary Square",
      "保存日记":"Save diary","取消编辑":"Cancel editing","意见反馈":"Feedback","反馈类型":"Feedback type",
      "产品建议":"Suggestion","问题 / Bug":"Issue / bug","其他":"Other","内容":"Message","联系邮箱（选填）":"Contact email (optional)",
      "提交反馈":"Submit feedback","我的":"Me","退出登录":"Log out","我的日记":"My diaries",
      "收藏并管理自己写下的每一篇日记":"View and manage the diaries you have written","设置":"Settings",
      "显示、隐私偏好与账号选项":"Display, privacy and account preferences","管理员中心":"Admin center",
      "语言设置":"Language","界面语言":"Interface language","简体中文":"Simplified Chinese","日本語":"Japanese","English":"English","繁體中文":"Traditional Chinese",
      "语言偏好会保存在当前设备；其他语言的完整界面翻译将逐步完善。":"Your language preference is saved on this device. More translations are being added.",
      "显示设置":"Display","字体大小":"Font size","标准":"Default","较大":"Large",
      "动态效果帧率":"Animation frame rate","省电柔和":"Battery saver","流畅（推荐）":"Smooth (recommended)","高刷新率设备":"High-refresh-rate devices",
      "减少界面动画":"Reduce motion","关闭装饰性动效，提升舒适度":"Turn off decorative motion for greater comfort",
      "隐私偏好":"Privacy","新日记默认可见范围":"Default visibility for new diaries","仅自己可见（推荐）":"Private (recommended)",
      "此选项只影响之后新建日记的默认值，不会更改已有日记。发布前仍可在写日记页面单独调整。":"This only sets the default for new diaries. Existing diaries are unchanged; you can adjust visibility before publishing.",
      "账号与安全":"Account & security","当前账号":"Current account","通用设置":"General",
      "推送通知":"Push notifications","暂未接入":"Not available yet","彩蛋":"Easter egg","藏着一份小小的祝福":"A little message for you",
      "返回我的":"Back to Me","返回设置":"Back to Settings","每一篇日记，都是生活的收藏。":"Every diary is a keepsake of life.",
      "尚未登录":"Not logged in","暂无待处理申请。":"No pending requests.","正在加载公开日记…":"Loading public diaries…",
      "正在加载评论…":"Loading comments…","还没有评论，来写下第一条吧。":"No comments yet. Be the first to write one.",
      "回复":"Reply","删除评论":"Delete comment","评论 / 查看评论":"Comment / View comments","发送评论":"Send comment",
      "登录后即可发表评论。":"Log in to comment.","请至少填写文字或选择照片。":"Enter text or choose a photo.",
      "日记已保存。":"Diary saved.","请先填写反馈内容。":"Please enter your feedback.",
      "反馈已提交，感谢你的建议。":"Feedback submitted. Thank you!","本地测试日记已保存（仅此设备可见，不会上传云端）。":"Test diary saved on this device only. It was not uploaded to the cloud."

      ,"广场":"Square","意见":"Feedback","COMMUNITY":"COMMUNITY","MESSAGES":"MESSAGES","YOUR MOMENT":"YOUR MOMENT","YOUR VOICE":"YOUR VOICE","MY SPACE":"MY SPACE","PREFERENCES":"PREFERENCES",
      "春の小径 · 春日樱径":"Sakura path","静かな庭 · 静谧庭院":"Quiet garden","朝の富士 · 富士晨光":"Mount Fuji at dawn","京の灯り · 京都灯影":"Kyoto lanterns","町家の午後 · 町屋午后":"Machiya afternoon",
      "30 FPS · 省电柔和":"30 FPS · Battery saver","60 FPS · 流畅（推荐）":"60 FPS · Smooth (recommended)","120 FPS · 高刷新率设备":"120 FPS · High-refresh-rate devices",
      "照片仅在你授权选择后上传。私密日记及其照片只允许作者访问。":"Photos are uploaded only after you choose them. Only the author can access private diaries and their photos.",
      "反馈仅供产品改进。提交后，反馈内容会交由 AI 内容安全服务审核；审核通过后通过邮件发送给开发者。请勿填写密码、验证码或私密日记内容。":"Feedback is used to improve the product. After submission, it is reviewed by an AI safety service and emailed to the developer only if approved. Never include passwords, verification codes, or private diary content.",
      "语言偏好会保存在当前设备；其他语言的完整界面翻译将逐步完善。":"Your language preference is saved on this device. Additional interface translations are being completed."
    },
    "zh-TW": {
      "登录":"登入","注册":"註冊","游客浏览":"訪客瀏覽","昵称":"暱稱","给自己取个昵称":"為自己取個暱稱",
      "邮箱":"電子郵件","密码":"密碼","至少 8 位":"至少 8 個字元","创建账号":"建立帳號","重新发送验证邮件":"重新寄送驗證郵件",
      "隐私政策":"隱私權政策","社区规范":"社群規範","日记广场":"日記廣場","公开日记":"公開日記",
      "看看大家愿意分享的生活片段。":"看看大家願意分享的生活片段。","消息":"訊息",
      "通过专属编码或二维码身份标识添加好友":"透過專屬編碼或 QR Code 身分識別新增好友","输入好友数字编码或二维码内容":"輸入好友數字編碼或 QR Code 內容",
      "发送好友申请":"送出好友邀請","扫描好友二维码":"掃描好友 QR Code","好友申请":"好友邀請","我的好友":"我的好友",
      "还没有好友。":"目前還沒有好友。","写日记":"寫日記","标题":"標題","给今天起个标题":"為今天取個標題","正文":"內文",
      "此刻的心情、今天发生的事……":"此刻的心情、今天發生的事……","标签":"標籤",
      "例如：生活、旅行、成长，用逗号分隔":"例如：生活、旅行、成長，以逗號分隔","照片（可选）":"照片（選填）",
      "谁可以看见":"誰可以查看","仅自己可见":"僅自己可見","发布到日记广场":"發布到日記廣場",
      "保存日记":"儲存日記","取消编辑":"取消編輯","意见反馈":"意見回饋","反馈类型":"回饋類型",
      "产品建议":"產品建議","问题 / Bug":"問題 / Bug","其他":"其他","内容":"內容","联系邮箱（选填）":"聯絡電子郵件（選填）",
      "提交反馈":"提交回饋","我的":"我的","退出登录":"登出","我的日记":"我的日記",
      "收藏并管理自己写下的每一篇日记":"收藏並管理自己寫下的每一篇日記","设置":"設定",
      "显示、隐私偏好与账号选项":"顯示、隱私偏好與帳號選項","管理员中心":"管理員中心",
      "语言设置":"語言設定","界面语言":"介面語言","简体中文":"簡體中文","日本語":"日文","English":"英文","繁體中文":"繁體中文",
      "语言偏好会保存在当前设备；其他语言的完整界面翻译将逐步完善。":"語言偏好會儲存在目前裝置；其他語言的完整介面翻譯將逐步完善。",
      "显示设置":"顯示設定","字体大小":"字體大小","标准":"標準","较大":"較大",
      "动态效果帧率":"動態效果影格率","省电柔和":"省電柔和","流畅（推荐）":"流暢（推薦）","高刷新率设备":"高更新率裝置",
      "减少界面动画":"減少介面動畫","关闭装饰性动效，提升舒适度":"關閉裝飾性動效，提升舒適度",
      "隐私偏好":"隱私偏好","新日记默认可见范围":"新日記預設可見範圍","仅自己可见（推荐）":"僅自己可見（推薦）",
      "此选项只影响之后新建日记的默认值，不会更改已有日记。发布前仍可在写日记页面单独调整。":"此選項只影響之後新建日記的預設值，不會更改既有日記。發布前仍可在寫日記頁面個別調整。",
      "账号与安全":"帳號與安全","当前账号":"目前帳號","通用设置":"一般設定","推送通知":"推播通知","暂未接入":"尚未整合",
      "彩蛋":"彩蛋","藏着一份小小的祝福":"藏著一份小小的祝福","返回我的":"返回我的","返回设置":"返回設定",
      "每一篇日记，都是生活的收藏。":"每一篇日記，都是生活的收藏。","尚未登录":"尚未登入",
      "暂无待处理申请。":"目前沒有待處理的邀請。","正在加载公开日记…":"正在載入公開日記…","正在加载评论…":"正在載入留言…",
      "还没有评论，来写下第一条吧。":"還沒有留言，來寫下第一則吧。","回复":"回覆","删除评论":"刪除留言",
      "评论 / 查看评论":"留言 / 查看留言","发送评论":"送出留言","登录后即可发表评论。":"登入後即可發表留言。",
      "请至少填写文字或选择照片。":"請至少輸入文字或選擇照片。","日记已保存。":"日記已儲存。",
      "请先填写反馈内容。":"請先填寫回饋內容。","反馈已提交，感谢你的建议。":"回饋已送出，感謝你的建議。",
      "本地测试日记已保存（仅此设备可见，不会上传云端）。":"本機測試日記已儲存（僅此裝置可見，不會上傳雲端）。"
      ,"广场":"廣場","意见":"意見回饋","COMMUNITY":"社群","MESSAGES":"訊息","YOUR MOMENT":"你的時刻","YOUR VOICE":"你的聲音","MY SPACE":"我的空間","PREFERENCES":"偏好設定",
      "春の小径 · 春日樱径":"春日櫻花小徑","静かな庭 · 静谧庭院":"靜謐庭院","朝の富士 · 富士晨光":"富士晨光","京の灯り · 京都灯影":"京都燈影","町家の午後 · 町屋午后":"町屋午後",
      "30 FPS · 省电柔和":"30 FPS · 省電柔和","60 FPS · 流畅（推荐）":"60 FPS · 流暢（推薦）","120 FPS · 高刷新率设备":"120 FPS · 高更新率裝置",
      "照片仅在你授权选择后上传。私密日记及其照片只允许作者访问。":"照片僅在你授權選取後上傳。私密日記及其照片只允許作者存取。",
      "反馈仅供产品改进。提交后，反馈内容会交由 AI 内容安全服务审核；审核通过后通过邮件发送给开发者。请勿填写密码、验证码或私密日记内容。":"回饋僅供產品改進。提交後，內容會交由 AI 內容安全服務審核；審核通過後才會以電子郵件寄送給開發者。請勿填寫密碼、驗證碼或私密日記內容。",
      "语言偏好会保存在当前设备；其他语言的完整界面翻译将逐步完善。":"語言偏好會儲存在目前裝置；其他語言的完整介面翻譯將逐步完善。"
    }
  };
  const localeLookup = (() => {
    const result = {};
    for (const [locale, entries] of Object.entries(LOCALE_TEXT)) {
      result[locale] = new Map(Object.entries(entries));
      for (const [source, translated] of Object.entries(entries)) result[locale].set(translated, translated);
    }
    return result;
  })();
  function translateText(value, locale = userSettings.language) {
    if (!value || locale === "zh-CN") return value;
    const trimmed = value.trim();
    const translated = localeLookup[locale]?.get(trimmed);
    return translated ? value.replace(trimmed, translated) : value;
  }
  const originalTextNodes = new WeakMap();
  const originalAttributes = new WeakMap();
  function applyLocale() {
    const locale = userSettings.language;
    document.documentElement.lang = locale;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest("script,style,textarea")) continue;
      if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
      node.nodeValue = translateText(originalTextNodes.get(node), locale);
    }
    document.querySelectorAll("input[placeholder],textarea[placeholder],[aria-label]").forEach(element => {
      let originals = originalAttributes.get(element);
      if (!originals) { originals = {}; originalAttributes.set(element, originals); }
      for (const attribute of ["placeholder", "aria-label"]) {
        const current = element.getAttribute(attribute);
        if (current && !(attribute in originals)) originals[attribute] = current;
        if (originals[attribute]) element.setAttribute(attribute, translateText(originals[attribute], locale));
      }
    });
    const title = document.querySelector("#settings-language-title");
    if (title) title.textContent = translateText("语言设置", locale);
  }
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
    $("#settings-particle-density").value = userSettings.particleDensity;
    const particlePresets = {
      none: { before: "none", after: "none", opacity: "0" },
      few: { before: "28px 58px 0 -2px rgba(255,232,241,.8), 104px 116px 0 -1px rgba(226,139,174,.72)", after: "-54px 84px 0 -1px rgba(255,232,241,.76), 46px 142px 0 -2px rgba(226,139,174,.7)", opacity: ".3" },
      moderate: { before: "28px 58px 0 -2px rgba(255,232,241,.8), 104px 116px 0 -1px rgba(226,139,174,.72), -38px 184px 0 -2px rgba(255,232,241,.78), 148px 232px 0 -1px rgba(226,139,174,.68)", after: "-54px 84px 0 -1px rgba(255,232,241,.76), 46px 142px 0 -2px rgba(226,139,174,.7), -116px 198px 0 -1px rgba(255,232,241,.78), 92px 254px 0 -2px rgba(226,139,174,.68)", opacity: ".34" },
      many: { before: "28px 58px 0 -2px rgba(255,232,241,.8), 104px 116px 0 -1px rgba(226,139,174,.72), -38px 184px 0 -2px rgba(255,232,241,.78), 148px 232px 0 -1px rgba(226,139,174,.68), -92px 286px 0 -2px rgba(255,232,241,.8), 72px 342px 0 -1px rgba(226,139,174,.72), 184px 402px 0 -2px rgba(255,232,241,.76)", after: "-54px 84px 0 -1px rgba(255,232,241,.76), 46px 142px 0 -2px rgba(226,139,174,.7), -116px 198px 0 -1px rgba(255,232,241,.78), 92px 254px 0 -2px rgba(226,139,174,.68), -76px 312px 0 -1px rgba(255,232,241,.8), 132px 374px 0 -2px rgba(226,139,174,.72), -148px 432px 0 -1px rgba(255,232,241,.76)", opacity: ".4" }
    };
    const density = particlePresets[userSettings.particleDensity] || particlePresets.moderate;
    document.body.style.setProperty("--particle-before-shadows", density.before);
    document.body.style.setProperty("--particle-after-shadows", density.after);
    document.body.style.setProperty("--particle-opacity", density.opacity);
    ensureSeasonalParticles();
    applySeasonalParticleDensity();
    if ($("#settings-language")) $("#settings-language").value = userSettings.language;
    applyLocale();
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
        particleDensity: ["none", "few", "moderate", "many"].includes(saved.particleDensity) ? saved.particleDensity : "moderate",
        language: ["zh-CN", "ja", "en", "zh-TW"].includes(saved.language) ? saved.language : "zh-CN"
      };
    } catch {
      userSettings = { ...DEFAULT_SETTINGS };
    }
    applyUserSettings();
  }

  // Keep open tabs on the same device consistent when preferences change elsewhere.
  // The browser fires this event only in other same-origin documents, so the
  // current tab's immediate-save path remains the single source of its own update.
  window.addEventListener("storage", event => {
    if (event.key !== SETTINGS_KEY && event.key !== null) return;
    loadUserSettings();
  });

  function saveUserSettings() {
    const previousSettings = userSettings;
    userSettings = {
      fontSize: $("#settings-font-size").value === "large" ? "large" : "normal",
      defaultVisibility: $("#settings-default-visibility").value === "public" ? "public" : "private",
      reduceMotion: $("#settings-reduce-motion").checked,
      frameRate: ["30", "60", "120"].includes($("#settings-frame-rate").value) ? $("#settings-frame-rate").value : "60",
      particleDensity: ["none", "few", "moderate", "many"].includes($("#settings-particle-density").value) ? $("#settings-particle-density").value : "moderate",
      language: ["zh-CN", "ja", "en", "zh-TW"].includes($("#settings-language")?.value) ? $("#settings-language").value : "zh-CN"
    };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings));
      applyUserSettings();
      announce("#settings-message", "已立即保存到当前设备。");
    } catch {
      userSettings = previousSettings;
      applyUserSettings();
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
    document.querySelectorAll("[data-auth-mode]").forEach(button => {
      const selected = button.dataset.authMode === mode;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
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

  let navIndicatorAnimation = null;
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const handleMotionPreferenceChange = event => {
    if (!event.matches) return;
    navIndicatorAnimation?.cancel();
    navIndicatorAnimation = null;
  };
  if (typeof motionPreference?.addEventListener === "function") {
    motionPreference.addEventListener("change", handleMotionPreferenceChange);
  } else {
    motionPreference?.addListener?.(handleMotionPreferenceChange);
  }
  function updateNavIndicator() {
    const nav = document.querySelector(".bottom-nav");
    const indicator = nav?.querySelector(".nav-indicator");
    const activeItem = nav?.querySelector(".nav-item.active:not(.hidden)");
    if (!nav || !indicator || !activeItem) return;
    const navRect = nav.getBoundingClientRect();
    const itemRect = activeItem.getBoundingClientRect();
    if (!navRect.width || !itemRect.width) return;
    const x = itemRect.left - navRect.left;
    // While dragging, the RAF finger tracker owns transform writes. Updating
    // the active page must not snap the glass pill to a tab boundary.
    if (nav.classList.contains("nav-drag-test")) return;
    const previousX = Number(indicator.dataset.x || x);
    const hasPreviousPosition = indicator.dataset.positioned === "true";
    const targetTransform = `translate3d(${x}px, 0, 0)`;
    indicator.style.width = `${itemRect.width}px`;
    indicator.style.transform = targetTransform;
    indicator.dataset.x = String(x);
    indicator.dataset.positioned = "true";
    if (navIndicatorAnimation) {
      navIndicatorAnimation.cancel();
      navIndicatorAnimation = null;
    }
    const reduceMotion = userSettings.reduceMotion || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!hasPreviousPosition || reduceMotion || typeof indicator.animate !== "function") return;
    indicator.style.transformOrigin = x >= previousX ? "left center" : "right center";
    navIndicatorAnimation = indicator.animate([
      { transform: `translate3d(${previousX}px, 0, 0) scaleX(1)`, offset: 0 },
      { transform: `translate3d(${x}px, 0, 0) scaleX(1.17)`, offset: .68 },
      { transform: `translate3d(${x}px, 0, 0) scaleX(.94)`, offset: .86 },
      { transform: `${targetTransform} scaleX(1)`, offset: 1 }
    ], { duration: 260, easing: "cubic-bezier(.22,.75,.25,1)", fill: "none" });
    navIndicatorAnimation.onfinish = () => {
      navIndicatorAnimation?.cancel();
      navIndicatorAnimation = null;
    };
  }

  // Long-press the dock, then drag the selection across items.
  // The indicator follows through a short, frame-rate-independent spring so it
  // stays fluid without snapping between tab centers.
  (() => {
    const nav = document.querySelector(".bottom-nav");
    if (!nav) return;
    const indicator = nav.querySelector(".nav-indicator");
    const HOLD_TO_DRAG_MS = 220;
    const DRAG_THRESHOLD = 6;
    const FOLLOW_TIME_CONSTANT_MS = 12;
    let activePointer = null, startX = 0, startY = 0, holdTimer = 0;
    let holdReady = false, dragging = false;
    let dragItems = [], itemMetrics = [], lastIndex = -1;
    let dragFrame = 0, pendingClientX = 0, navLeft = 0;
    let currentLeft = 0, currentWidth = 0, lastFrameTime = 0;

    const chooseIndex = clientX => {
      if (!itemMetrics.length) return;
      let nearest = 0, distance = Infinity;
      for (let i = 0; i < itemMetrics.length; i++) {
        const metric = itemMetrics[i];
        const delta = Math.abs(clientX - (navLeft + metric.center));
        if (delta < distance) { distance = delta; nearest = i; }
      }
      if (nearest !== lastIndex) {
        lastIndex = nearest;
        switchView(dragItems[nearest].dataset.view, { deferData: true });
      }
    };

    const getTarget = () => {
      const localX = Math.max(0, Math.min(pendingClientX - navLeft, nav.clientWidth));
      let left = 0, width = itemMetrics[0].width;
      if (localX <= itemMetrics[0].center) {
        left = itemMetrics[0].left;
      } else if (localX >= itemMetrics[itemMetrics.length - 1].center) {
        const last = itemMetrics[itemMetrics.length - 1];
        left = last.left; width = last.width;
      } else {
        for (let i = 0; i < itemMetrics.length - 1; i++) {
          const a = itemMetrics[i], b = itemMetrics[i + 1];
          if (localX >= a.center && localX <= b.center) {
            const t = (localX - a.center) / Math.max(1, b.center - a.center);
            left = a.left + (b.left - a.left) * t;
            width = a.width + (b.width - a.width) * t;
            break;
          }
        }
      }
      return { left, width };
    };

    const paintDragFrame = timestamp => {
      dragFrame = 0;
      if (!dragging || !itemMetrics.length) return;
      const target = getTarget();
      const elapsed = lastFrameTime ? Math.min(48, timestamp - lastFrameTime) : 16.67;
      lastFrameTime = timestamp;
      const reduceMotion = userSettings.reduceMotion || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const progress = reduceMotion ? 1 : 1 - Math.exp(-elapsed / FOLLOW_TIME_CONSTANT_MS);
      currentLeft += (target.left - currentLeft) * progress;
      currentWidth += (target.width - currentWidth) * progress;
      if (indicator) {
        indicator.style.width = `${currentWidth}px`;
        indicator.style.transform = `translate3d(${currentLeft}px,0,0)`;
        indicator.dataset.x = String(currentLeft);
        indicator.dataset.positioned = "true";
      }
      if (Math.abs(target.left - currentLeft) > .25 || Math.abs(target.width - currentWidth) > .25) {
        scheduleDragFrame();
      } else {
        currentLeft = target.left;
        currentWidth = target.width;
      }
    };

    const scheduleDragFrame = () => {
      if (!dragFrame) dragFrame = requestAnimationFrame(paintDragFrame);
    };

    const clearHold = () => {
      if (holdTimer) window.clearTimeout(holdTimer);
      holdTimer = 0;
    };

    nav.addEventListener("pointerdown", event => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      clearHold();
      activePointer = event.pointerId;
      startX = pendingClientX = event.clientX;
      startY = event.clientY;
      holdReady = false;
      dragging = false;
      dragItems = [...nav.querySelectorAll(".nav-item:not(.hidden)")];
      const navRect = nav.getBoundingClientRect();
      navLeft = navRect.left;
      itemMetrics = dragItems.map(item => {
        const rect = item.getBoundingClientRect();
        return { left: rect.left - navLeft, width: rect.width, center: rect.left - navLeft + rect.width / 2 };
      });
      lastIndex = dragItems.findIndex(item => item.classList.contains("active"));
      try { nav.setPointerCapture(activePointer); } catch {}
      holdTimer = window.setTimeout(() => {
        if (activePointer === event.pointerId) holdReady = true;
      }, HOLD_TO_DRAG_MS);
    }, { passive: true });

    nav.addEventListener("pointermove", event => {
      if (event.pointerId !== activePointer) return;
      const movedX = event.clientX - startX;
      const movedY = event.clientY - startY;
      if (!holdReady && !dragging) {
        if (Math.hypot(movedX, movedY) > DRAG_THRESHOLD) clearHold();
        return;
      }
      if (!dragging && Math.abs(movedX) >= DRAG_THRESHOLD) {
        dragging = true;
        clearHold();
        nav.classList.add("nav-drag-test");
        nav.dataset.dragged = "true";
        const activeMetric = itemMetrics[Math.max(0, lastIndex)];
        currentLeft = activeMetric?.left ?? 0;
        currentWidth = activeMetric?.width ?? 0;
        lastFrameTime = 0;
      }
      if (!dragging) return;
      pendingClientX = event.clientX;
      chooseIndex(pendingClientX);
      scheduleDragFrame();
      event.preventDefault();
    }, { passive: false });

    const finish = event => {
      if (event.pointerId !== activePointer) return;
      clearHold();
      if (dragging) {
        if (dragFrame) { cancelAnimationFrame(dragFrame); dragFrame = 0; }
        const selected = dragItems[lastIndex]?.dataset.view;
        nav.classList.remove("nav-drag-test");
        updateNavIndicator();
        if (selected) refreshViewData(selected);
        window.setTimeout(() => { delete nav.dataset.dragged; }, 220);
      }
      activePointer = null;
      holdReady = false;
      dragging = false;
      dragItems = [];
      itemMetrics = [];
      lastFrameTime = 0;
    };

    nav.addEventListener("pointerup", finish);
    nav.addEventListener("pointercancel", finish);
    nav.addEventListener("lostpointercapture", finish);
    nav.addEventListener("click", event => {
      if (nav.dataset.dragged === "true") {
        event.preventDefault();
        event.stopPropagation();
        delete nav.dataset.dragged;
      }
    }, true);
  })();

  window.addEventListener("resize", updateNavIndicator, { passive: true });


  let seasonalParticlesReady = false;
  function ensureSeasonalParticles() {
    if (seasonalParticlesReady) return;
    const landscape = document.createElement("div");
    landscape.id = "seasonal-landscape";
    landscape.setAttribute("aria-hidden", "true");
    const particles = document.createElement("div");
    particles.id = "seasonal-particles";
    particles.setAttribute("aria-hidden", "true");
    const glyphs = ["spring","summer","autumn","winter"];
    for (let i = 0; i < 34; i++) {
      const particle = document.createElement("span");
      particle.className = "season-particle";
      particle.dataset.particleIndex = String(i);
      particle.style.setProperty("--x", (2 + ((i * 37) % 96)) + "%");
      particle.style.setProperty("--size", (12 + ((i * 7) % 13)) + "px");
      particle.style.setProperty("--alpha", (0.48 + ((i * 11) % 40) / 100).toFixed(2));
      particle.style.setProperty("--duration", (13 + ((i * 13) % 17)) + "s");
      particle.style.setProperty("--delay", (-((i * 7) % 28)) + "s");
      particle.style.setProperty("--drift-a", (((i % 2) ? 1 : -1) * (12 + (i % 23))) + "vw");
      particle.style.setProperty("--drift-b", (((i % 3) ? -1 : 1) * (8 + (i % 19))) + "vw");
      particle.style.setProperty("--drift-c", (((i % 2) ? -1 : 1) * (10 + (i % 17))) + "vw");
      particle.style.setProperty("--drift-d", (((i % 3) ? 1 : -1) * (14 + (i % 21))) + "vw");
      particles.appendChild(particle);
    }
    document.body.append(landscape, particles);
    seasonalParticlesReady = true;
  }
  function applySeasonalParticleDensity() {
    const counts = { none: 0, few: 8, moderate: 18, many: 34 };
    const density = counts[userSettings.particleDensity] ?? counts.moderate;
    document.body.dataset.particleDensity = userSettings.particleDensity || "moderate";
    document.querySelectorAll("#seasonal-particles .season-particle").forEach((particle, index) => {
      const visible = index < density;
      particle.hidden = !visible;
      particle.style.display = visible ? "block" : "none";
      particle.setAttribute("aria-hidden", "true");
    });
  }

  function paintSeasonalParticles(season) {
    const activeSeason = ["spring", "summer", "autumn", "winter"].includes(season) ? season : "spring";
    document.querySelectorAll("#seasonal-particles .season-particle").forEach((particle, index) => {
      particle.textContent = "";
      particle.dataset.season = activeSeason;
      particle.style.setProperty("--turn", ((index * 47) % 360) + "deg");
      particle.style.setProperty("--sway", (8 + (index % 7) * 2) + "px");
      particle.style.animationPlayState = "running";
    });
  }

  function updateSeasonalAtmosphere(viewName) {
    const seasons = { square: "spring", messages: "summer", write: "autumn", feedback: "winter" };
    const season = seasons[viewName] || document.body.dataset.season || "spring";
    const changed = document.body.dataset.season !== season;
    document.body.dataset.activeView = viewName;
    document.body.dataset.season = season;
    ensureSeasonalParticles();
    // Density is applied once at creation / settings change, not on every swipe frame.
    if (!seasonalParticlesReady || document.body.dataset.particleDensityApplied !== (userSettings.particleDensity || "moderate")) {
      applySeasonalParticleDensity();
      document.body.dataset.particleDensityApplied = userSettings.particleDensity || "moderate";
    }
    if (changed || !document.body.dataset.particlesPainted) {
      paintSeasonalParticles(season);
      document.body.dataset.particlesPainted = "true";
    }
  }

  function refreshViewData(name) {
    if (name === "square") loadSquare();
    if (name === "messages") loadSocialConnections();
    if (name === "me") { loadMyDiaries(); loadAdminPanel(); }
    if (name === "settings") { applyUserSettings(); updateSettingsAccount(); }
    if (name === "write" && !editingDiary) applyDefaultDiaryVisibility();
  }

  function switchView(name, options = {}) {
    if (isGuest && name !== "square") return;
    // During a finger drag, keep the hot path to visibility/class changes only.
    // Seasonal DOM work and data refresh are committed once on pointer release.
    if (!options.deferData) updateSeasonalAtmosphere(name);
    document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
    $("#" + name + "-view").classList.remove("hidden");
    const navItems = [...document.querySelectorAll(".nav-item")].filter(button => !button.classList.contains("hidden"));
    navItems.forEach(button => {
      const selected = button.dataset.view === name;
      button.classList.toggle("active", selected);
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    updateNavIndicator();
    show("#settings-main-content", true);
    show("#settings-easter-egg-view", false);
    show("#me-main-content", true);
    show("#my-diaries-view", false);
    if (!options.deferData) {
      $("#view-root").focus({ preventScroll: true });
      refreshViewData(name);
    }
  }

  const LOCAL_COMMENTS_KEY = "juvyndiary.developer-preview.comments.v1";
  let localComments = [];
  if (developerPreview) {
    try { localComments = JSON.parse(localStorage.getItem(LOCAL_COMMENTS_KEY) || "[]"); }
    catch { localComments = []; }
    if (!Array.isArray(localComments)) localComments = [];
  }
  const saveLocalComments = () => {
    try { localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(localComments)); return true; }
    catch { return false; }
  };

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
      const canDelete = !isGuest && (developerPreview || comment.can_delete === true);
      if (canDelete) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button comment-delete";
        remove.textContent = "删除评论";
        remove.addEventListener("click", async () => {
          if (!confirm("确定删除这条评论吗？")) return;
          if (developerPreview) {
            const previousComments = localComments;
            localComments = localComments.map(item => item.id === comment.id
              ? { ...item, deleted_at: new Date().toISOString() } : item);
            if (!saveLocalComments()) {
              localComments = previousComments;
              list.append(Object.assign(document.createElement("p"), {
                className: "notice", textContent: "本机存储空间不足，评论未删除。"
              }));
              return;
            }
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
      // Re-check authorization at submit time: a previously rendered form may outlive a session change.
      if (!currentUser || isGuest) {
        submit.disabled = false;
        status.textContent = "请登录后再发表评论。";
        return;
      }
      const content = input.value.trim();
      if (!content || content.length > 1000 || submit.disabled) return;
      submit.disabled = true;
      if (developerPreview) {
        const localComment = {
          id: crypto.randomUUID(), diary_id: entry.id, user_id: currentUser.id,
          parent_comment_id: replyTo, author_name: "开发者测试账号",
          content, created_at: new Date().toISOString(), deleted_at: null
        };
        localComments.push(localComment);
        if (!saveLocalComments()) {
          localComments = localComments.filter(item => item.id !== localComment.id);
          submit.disabled = false;
          status.textContent = "本机存储空间不足，评论未保存。";
          return;
        }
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

  let activePhotoViewer = null;

  function closePhotoViewer() {
    if (!activePhotoViewer) return;
    const { overlay, trigger } = activePhotoViewer;
    overlay.remove();
    activePhotoViewer = null;
    document.removeEventListener("keydown", handlePhotoViewerKeydown);
    trigger?.focus?.();
  }

  function handlePhotoViewerKeydown(event) {
    if (!activePhotoViewer) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closePhotoViewer();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      activePhotoViewer.move(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      activePhotoViewer.move(-1);
    }
  }

  function openPhotoViewer(urls, startIndex, trigger) {
    const validUrls = urls.filter(url => typeof url === "string" && url.trim());
    if (!validUrls.length) return;
    closePhotoViewer();
    let index = Math.min(Math.max(startIndex, 0), validUrls.length - 1);
    const overlay = document.createElement("div");
    overlay.className = "photo-lightbox";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "照片查看器");

    const image = document.createElement("img");
    image.className = "photo-lightbox-image";
    image.alt = "放大查看的日记照片";

    const close = document.createElement("button");
    close.type = "button";
    close.className = "photo-lightbox-close";
    close.setAttribute("aria-label", "关闭照片");
    close.textContent = "×";
    close.addEventListener("click", closePhotoViewer);

    const counter = document.createElement("span");
    counter.className = "photo-lightbox-counter";

    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "photo-lightbox-nav photo-lightbox-prev";
    previous.setAttribute("aria-label", "上一张照片");
    previous.textContent = "‹";

    const next = document.createElement("button");
    next.type = "button";
    next.className = "photo-lightbox-nav photo-lightbox-next";
    next.setAttribute("aria-label", "下一张照片");
    next.textContent = "›";

    const update = () => {
      image.src = validUrls[index];
      counter.textContent = validUrls.length > 1 ? (index + 1) + " / " + validUrls.length : "";
      previous.classList.toggle("hidden", validUrls.length < 2);
      next.classList.toggle("hidden", validUrls.length < 2);
    };
    const move = delta => {
      index = (index + delta + validUrls.length) % validUrls.length;
      update();
    };
    previous.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) closePhotoViewer();
    });
    image.addEventListener("click", event => event.stopPropagation());
    overlay.append(close, previous, image, next, counter);
    document.body.append(overlay);
    activePhotoViewer = { overlay, trigger, move };
    document.addEventListener("keydown", handlePhotoViewerKeydown);
    update();
    close.focus();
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
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", "点击放大查看照片");
        const openImage = () => {
          const images = Array.from(photos.querySelectorAll("img"));
          const urls = images.map(item => item.currentSrc || item.src);
          openPhotoViewer(urls, images.indexOf(img), img);
        };
        img.addEventListener("click", event => {
          event.stopPropagation();
          openImage();
        });
        img.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            openImage();
          }
        });
        img.addEventListener("error", async () => {
          const path = entry.photo_paths?.[index];
          if (developerPreview || !client || !path || img.dataset.urlRefreshAttempted === "true") return;
          img.dataset.urlRefreshAttempted = "true";
          img.setAttribute("aria-busy", "true");
          try {
            const { data, error } = await client.storage.from("diary-photos")
              .createSignedUrl(path, PHOTO_SIGNED_URL_TTL_SECONDS);
            if (!error && typeof data?.signedUrl === "string") {
              const refreshedUrl = new URL(data.signedUrl);
              const configuredOrigin = new URL(config.url).origin;
              const expectedPhotoPath = "/storage/v1/object/sign/diary-photos/" + path;
              if (refreshedUrl.protocol === "https:" && refreshedUrl.origin === configuredOrigin &&
                !refreshedUrl.username && !refreshedUrl.password && !refreshedUrl.hash &&
                decodeURIComponent(refreshedUrl.pathname) === expectedPhotoPath) {
                img.src = refreshedUrl.href;
                img.removeAttribute("aria-busy");
                return;
              }
            }
          } catch {
            // Do not loop: leave the failed image visible if refresh is unavailable.
          }
          img.removeAttribute("aria-busy");
          img.alt = "照片暂时无法加载，请重新打开日记重试";
          img.setAttribute("aria-label", img.alt);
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
        if (report.disabled) return;
        // Re-check authorization because a rendered report button may outlive its session.
        if (!client || !currentUser || isGuest || developerPreview) {
          announce("#square-message", "请登录后再举报公开日记。");
          return;
        }
        const reason = prompt("请简要说明举报原因（最多 1000 字）：");
        if (!reason?.trim()) return;
        report.disabled = true;
        report.setAttribute("aria-busy", "true");
        report.textContent = "正在提交…";
        try {
          const { error } = await client.from("content_reports").insert({
            reporter_id: currentUser.id, diary_id: entry.id, reason: reason.trim().slice(0, 1000)
          });
          if (error) throw error;
          announce("#square-message", "举报已提交，感谢你帮助维护社区环境。");
        } catch {
          announce("#square-message", "举报提交失败，请检查网络后重试。");
        } finally {
          report.disabled = false;
          report.removeAttribute("aria-busy");
          report.textContent = "举报";
        }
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
          const previousDiaries = localDiaries;
          localDiaries = localDiaries.filter(item => item.id !== entry.id);
          if (!saveLocalDiaries()) {
            localDiaries = previousDiaries;
            announce("#diary-message", "本机存储空间不足，日记未删除。");
            return;
          }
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
      const requests = $("#friend-requests");
      const friends = $("#friend-list");
      requests.replaceChildren(Object.assign(document.createElement("div"), {
        className: "empty-state compact-empty",
        textContent: "目前没有好友申请。"
      }));
      friends.replaceChildren(Object.assign(document.createElement("div"), {
        className: "empty-state compact-empty",
        textContent: "本地预览暂不连接好友服务；接入云端后即可添加和管理好友。"
      }));
      announce("#friend-message", "本地预览可从相册识别二维码并填入好友编码；发送好友申请需要云端服务。");
      $("#add-friend-button").disabled = true;
      $("#scan-friend-qr").disabled = false;
      $("#friend-identity").disabled = false;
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

  function applyFriendQrIdentity(raw, source) {
    const identity = String(raw ?? "").trim();
    if (!identity || identity.length > 64 || [...identity].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
      announce("#friend-message", "二维码内容无效或过长，请使用 JuvynDiary 的好友身份二维码。");
      return false;
    }
    $("#friend-identity").value = identity;
    announce("#friend-message", source === "gallery"
      ? "相册二维码识别成功，请核对好友编码后再发送申请。"
      : "二维码识别成功，请核对好友编码后再发送申请。");
    return true;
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
  ["#settings-font-size", "#settings-default-visibility", "#settings-reduce-motion", "#settings-frame-rate", "#settings-particle-density", "#settings-language"].forEach(selector => {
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
        applyFriendQrIdentity(result.getText(), "camera");
        stopQrScanner();
      });
    } catch (error) {
      await stopQrScanner();
      announce("#friend-message", "无法打开摄像头，请检查浏览器权限，或手动输入好友编码。");
    }
  });
  $("#choose-friend-qr").addEventListener("click", () => $("#friend-qr-image").click());
  $("#friend-qr-image").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      announce("#friend-message", "请选择二维码图片文件。");
      event.target.value = "";
      return;
    }
    let imageUrl = "";
    try {
      if (!qrReader) {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        qrReader = new BrowserQRCodeReader();
      }
      imageUrl = URL.createObjectURL(file);
      const result = await qrReader.decodeFromImageUrl(imageUrl);
      applyFriendQrIdentity(result.getText(), "gallery");
    } catch {
      announce("#friend-message", "未能识别这张二维码图片，请换一张清晰图片或手动输入编码。");
    } finally {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      event.target.value = "";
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
        // Work on a copy so a quota/security failure cannot leave unsaved state in memory.
        const previousDiaries = localDiaries;
        localDiaries = [...localDiaries];
        const previous = localDiaries.findIndex(item => item.id === record.id);
        if (previous >= 0) localDiaries[previous] = record; else localDiaries.unshift(record);
        if (!saveLocalDiaries()) {
          localDiaries = previousDiaries;
          throw new Error("设备存储不可用或空间不足，日记未保存。");
        }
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
    const submittingUserId = currentUser.id;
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
      // A session can change while photo uploads are in flight. Never attach an
      // old form or its uploaded photos to a different account after that change.
      if (isGuest || !currentUser || currentUser.id !== submittingUserId) {
        throw new Error("登录状态已变化，请重新确认账号后再保存日记。");
      }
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
    const submittingUserId = currentUser.id;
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
      // Ignore a response from a session that changed while the request was in flight.
      if (!currentUser || isGuest || currentUser.id !== submittingUserId) return;
      if (error) throw error;
      announce("#feedback-message", data?.message || "反馈已提交，感谢你的建议。");
      $("#feedback-form").reset();
    } catch (error) {
      if (!currentUser || isGuest || currentUser.id !== submittingUserId) return;
      announce("#feedback-message", "提交失败：" + (error.message || "请稍后重试。"));
    } finally {
      button.disabled = false;
    }
  });

  $("#logout-button").addEventListener("click", async () => {
    if (client && !developerPreview) {
      try {
        const { error } = await client.auth.signOut();
        if (error) throw error;
      } catch (error) {
        const message = "退出登录失败，请检查网络后重试。";
        announce("#logout-message", message);
        announce("#settings-message", message);
        console.warn("退出登录失败：", error);
        return;
      }
    }
    announce("#logout-message", "");
    announce("#settings-message", "");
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