const DB_NAME = "juvyndiary-local";
const DB_VERSION = 1;
const STORE = "entries";
const form = document.querySelector("#entry-form");
const titleInput = document.querySelector("#entry-title");
const bodyInput = document.querySelector("#entry-body");
const tagsInput = document.querySelector("#entry-tags");
const photoInput = document.querySelector("#entry-photo");
const preview = document.querySelector("#photo-preview");
const previewImage = document.querySelector("#preview-image");
const entriesList = document.querySelector("#entries-list");
const emptyState = document.querySelector("#empty-state");
const filters = document.querySelector("#tag-filters");
const countLabel = document.querySelector("#entry-count");
const saveButton = document.querySelector("#save-button");
const cancelEditButton = document.querySelector("#cancel-edit");
let selectedPhoto = null;
let photoRemoved = false;
let editingId = null;
let activeTag = "全部";
let entries = [];
let currentUserId = null;
let guestBrowseMode = false;
const visibilitySelect = document.querySelector("#entry-visibility");
function updateVisibilityControl(){
  const privateOption=visibilitySelect.querySelector('option[value="private"]');
  const publicOption=visibilitySelect.querySelector('option[value="public"]');
  if(currentUserId){
    privateOption.textContent="仅自己可见（账号云端保存）";
    publicOption.textContent="公开发布（审核通过后展示）";
  }else{
    privateOption.textContent="仅自己可见（保存在本机）";
    publicOption.textContent="公开发布（登录后上传到云端）";
    visibilitySelect.value="private";
  }
  publicOption.disabled=!currentUserId;
  const storageLabel=document.querySelector("#storage-mode-label");
  if(storageLabel)storageLabel.textContent=currentUserId?"账号云端日记":"本机日记";
}

document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("zh-CN",{dateStyle:"medium"}).format(new Date());
function openDatabase(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE,{keyPath:"id"});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function withStore(mode,operation){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,mode);
    const store=tx.objectStore(STORE);
    let request;
    try{request=operation(store);}catch(error){reject(error);db.close();return;}
    tx.oncomplete=()=>{resolve(request?.result);db.close();};
    tx.onerror=()=>{reject(tx.error);db.close();};
    tx.onabort=()=>{reject(tx.error);db.close();};
  });
}
const readAll=()=>withStore("readonly",store=>store.getAll());
const putEntry=entry=>withStore("readwrite",store=>store.put(entry));
const removeEntry=id=>withStore("readwrite",store=>store.delete(id));

function parseTags(value){return [...new Set(value.split(/[,，、]/).map(tag=>tag.trim()).filter(Boolean))].slice(0,12);}
function showPhoto(file){
  selectedPhoto=file||null;
  if(selectedPhoto) photoRemoved=false;
  if(!selectedPhoto){preview.hidden=true;previewImage.removeAttribute("src");return;}
  previewImage.src=URL.createObjectURL(selectedPhoto);
  preview.hidden=false;
}
photoInput.addEventListener("change",()=>showPhoto(photoInput.files?.[0]||null));
document.querySelector("#remove-photo").addEventListener("click",()=>{showPhoto(null);photoRemoved=true;photoInput.value="";});

function resetForm(){
  form.reset();showPhoto(null);photoRemoved=false;editingId=null;
  saveButton.textContent="保存日记";cancelEditButton.hidden=true;
}
cancelEditButton.addEventListener("click",resetForm);

form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(guestBrowseMode||!currentUserId){alert("游客只能浏览日记广场，注册并登录后才能写日记。");return;}
  const title=titleInput.value.trim();
  const body=bodyInput.value.trim();
  if(!title&&!body&&!selectedPhoto&&!editingId){alert("先写一点内容或选择一张照片吧。");return;}
  const previous=editingId?entries.find(item=>item.id===editingId):null;
  const entry={
    id:editingId||crypto.randomUUID(),
    title:title||"无标题",
    body,
    tags:parseTags(tagsInput.value),
    createdAt:previous?.createdAt||new Date().toISOString(),
    updatedAt:new Date().toISOString(),
    photo:selectedPhoto||(photoRemoved?null:previous?.photo)||null,
    visibility:visibilitySelect.value,
    ownerId:currentUserId,
    photoPath:previous?.photoPath||null,
    photoUrl:previous?.photoUrl||null
  };
  if(entry.visibility==="public"&&!currentUserId){alert("请先登录账号，才能公开发布。");return;}
  try{
    await putEntry(entry);
    if(currentUserId){
      try{await syncEntryToCloud(entry);}
      catch(syncError){console.error(syncError);alert("日记已保存在本机，但云端同步失败。请检查网络或后端配置后重试。");}
    }
    resetForm();
    await refreshEntries();
  }catch(error){console.error(error);alert("保存失败。请检查浏览器存储空间后重试。");}
});

function formatDate(value){return new Intl.DateTimeFormat("zh-CN",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}
function makeTag(tag){const span=document.createElement("span");span.className="entry-tag";span.textContent="# "+tag;return span;}
function render(){
  const visible=activeTag==="全部"?entries:entries.filter(entry=>entry.tags.includes(activeTag));
  entriesList.replaceChildren();
  countLabel.textContent=entries.length+" 篇";
  emptyState.hidden=visible.length>0;
  visible.forEach(entry=>{
    const card=document.createElement("article");card.className="entry-card";
    const heading=document.createElement("h3");heading.textContent=entry.title;
    const meta=document.createElement("div");meta.className="entry-meta";meta.textContent=formatDate(entry.createdAt);
    const body=document.createElement("p");body.className="entry-body";body.textContent=entry.body;
    card.append(heading,meta);if(entry.body)card.append(body);
    if(entry.photo instanceof Blob||entry.photoUrl){const image=document.createElement("img");image.className="entry-photo";image.alt="日记照片";image.src=entry.photo instanceof Blob?URL.createObjectURL(entry.photo):entry.photoUrl;card.append(image);}
    if(entry.tags.length){const tagRow=document.createElement("div");tagRow.className="entry-tags";entry.tags.forEach(tag=>tagRow.append(makeTag(tag)));card.append(tagRow);}
    const visibility=document.createElement("div");visibility.className="entry-meta";visibility.textContent=entry.visibility==="public"?(entry.moderationStatus==="pending"?"公开审核中":entry.moderationStatus==="hidden"?"审核未通过/已隐藏":"公开发布"):"仅自己可见";card.append(visibility);
    const canManage=!!currentUserId&&!guestBrowseMode&&entry.ownerId===currentUserId;
    if(canManage){
      const actions=document.createElement("div");actions.className="entry-actions";
      const edit=document.createElement("button");edit.textContent="编辑";edit.addEventListener("click",()=>editEntry(entry.id));
      const remove=document.createElement("button");remove.className="delete";remove.textContent="删除";remove.addEventListener("click",()=>deleteEntry(entry.id));
      actions.append(edit,remove);card.append(actions);
    }
    entriesList.append(card);
  });
  const allTags=[...new Set(entries.flatMap(entry=>entry.tags))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
  filters.replaceChildren();
  ["全部",...allTags].forEach(tag=>{
    const button=document.createElement("button");button.type="button";button.className="filter-chip"+(activeTag===tag?" active":"");button.textContent=tag==="全部"?"全部":"# "+tag;
    button.addEventListener("click",()=>{activeTag=tag;render();});filters.append(button);
  });
}
async function refreshEntries(){
  if(guestBrowseMode||!currentUserId){
    entries=[];
    updateVisibilityControl();
    render();
    return;
  }
  const local=(await readAll()).filter(item=>item.ownerId===currentUserId);
  entries=local;
  const client=window.JUVYN_SUPABASE_CLIENT;
  if(client&&currentUserId){
    const {data:remote,error}=await client.rpc("get_my_diary_entries");
    if(!error&&remote){
      const cloud=[];
      for(const row of remote){
        let photoUrl=null;
        if(row.photo_path){
          const {data:signed}=await client.storage.from("diary-photos").createSignedUrl(row.photo_path,3600);
          photoUrl=signed?.signedUrl||null;
        }
        const localCopy=local.find(item=>item.id===row.id);
        cloud.push({
          id:row.id,title:row.title,body:row.body,tags:row.tags||[],
          createdAt:row.created_at,updatedAt:row.updated_at,
          visibility:row.visibility,moderationStatus:row.moderation_status,ownerId:currentUserId,
          photo:localCopy?.photo instanceof Blob?localCopy.photo:null,
          photoPath:row.photo_path,photoUrl
        });
      }
      const cloudIds=new Set(cloud.map(item=>item.id));
      entries=[...cloud,...local.filter(item=>!cloudIds.has(item.id))];
    } else if(error){console.warn("Cloud diary sync unavailable",error);}
  }
  entries.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  updateVisibilityControl();
  render();
}
async function syncEntryToCloud(entry){
  const client=window.JUVYN_SUPABASE_CLIENT;
  if(!client||!currentUserId)return;
  const oldPhotoPath=entry.photoPath||null;
  let photoPath=oldPhotoPath;
  if(entry.photo instanceof Blob){
    const type=entry.photo.type||"image/jpeg";
    const ext=type.includes("png")?"png":type.includes("webp")?"webp":type.includes("heic")?"heic":"jpg";
    photoPath=currentUserId+"/"+entry.id+"."+ext;
    const {error:uploadError}=await client.storage.from("diary-photos").upload(photoPath,entry.photo,{upsert:true,contentType:type});
    if(uploadError)throw uploadError;
  }else if(photoRemoved){
    photoPath=null;
  }
  const row={id:entry.id,user_id:currentUserId,title:entry.title,body:entry.body,tags:entry.tags,visibility:entry.visibility,photo_path:photoPath,created_at:entry.createdAt,updated_at:entry.updatedAt};
  const {error}=await client.from("diary_entries").upsert(row,{onConflict:"id"});
  if(error)throw error;
  // Only remove the previous object after the diary row safely points to its new state.
  if(oldPhotoPath&&oldPhotoPath!==photoPath){
    const {error:removeError}=await client.storage.from("diary-photos").remove([oldPhotoPath]);
    if(removeError)console.warn("Old diary photo cleanup failed",removeError);
  }
}
function editEntry(id){
  const entry=entries.find(item=>item.id===id);if(!entry)return;
  editingId=id;titleInput.value=entry.title==="无标题"?"":entry.title;bodyInput.value=entry.body;tagsInput.value=entry.tags.join(", ");
  photoRemoved=false;showPhoto(entry.photo instanceof Blob?entry.photo:null);visibilitySelect.value=entry.visibility||"private";
  saveButton.textContent="保存修改";cancelEditButton.hidden=false;
  document.querySelector("#editor-title").scrollIntoView({behavior:"smooth",block:"start"});
}
async function deleteEntry(id){
  if(!confirm("确定删除这篇日记吗？此操作无法撤销。"))return;
  const target=entries.find(item=>item.id===id);
  if(currentUserId&&target?.ownerId===currentUserId){
    const client=window.JUVYN_SUPABASE_CLIENT;
    const {error}=await client.from("diary_entries").delete().eq("id",id);
    if(error){alert("云端删除失败："+error.message);return;}
    if(target.photoPath){
      const {error:photoError}=await client.storage.from("diary-photos").remove([target.photoPath]);
      if(photoError)console.warn("日记已删除，但照片清理失败",photoError);
    }
  }
  await removeEntry(id);await refreshEntries();
}
refreshEntries().catch(error=>{console.error(error);emptyState.textContent="无法读取本机日记。请确认浏览器支持网站存储。";});
window.addEventListener("juvyn:guest-mode",()=>{
  guestBrowseMode=true;
  currentUserId=null;
  refreshEntries().catch(console.error);
  refreshSquare().catch(console.error);
});
window.addEventListener("juvyn:authenticated",()=>{
  guestBrowseMode=false;
  refreshEntries().catch(console.error);
  refreshSquare().catch(console.error);
});
window.addEventListener("juvyn:auth-changed",event=>{
  currentUserId=event.detail?.userId||null;
  if(!guestBrowseMode)refreshEntries().catch(console.error);
});

if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("Service worker registration failed",error)));}


// Backups are user-controlled files; nothing is uploaded.
document.querySelector("#export-backup").addEventListener("click",async()=>{
  if(guestBrowseMode||!currentUserId){alert("请登录账号后再管理个人日记备份。");return;}
  try{
    const all=(await readAll()).filter(entry=>(entry.ownerId||null)===(currentUserId||null));
    const records=await Promise.all(all.map(async entry=>({
      ...entry,
      photo:entry.photo instanceof Blob?{type:entry.photo.type||"image/jpeg",data:await blobToDataUrl(entry.photo)}:null
    })));
    const payload={format:"JuvynDiary backup",version:1,exportedAt:new Date().toISOString(),entries:records};
    const blob=new Blob([JSON.stringify(payload)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");link.href=url;link.download="JuvynDiary-backup-"+new Date().toISOString().slice(0,10)+".json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){console.error(error);alert("備份导出失败，请稍后重试。");}
});
function blobToDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
  });
}
function dataUrlToBlob(data){
  const parts=data.split(",");const mime=(parts[0].match(/data:(.*?);base64/)||[])[1]||"application/octet-stream";
  const binary=atob(parts[1]);const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return new Blob([bytes],{type:mime});
}
document.querySelector("#import-backup").addEventListener("change",async event=>{
  const file=event.target.files?.[0];event.target.value="";if(!file)return;
  if(guestBrowseMode||!currentUserId){alert("请登录账号后再导入个人日记备份。");return;}
  try{
    const payload=JSON.parse(await file.text());
    if(payload.format!=="JuvynDiary backup"||payload.version!==1||!Array.isArray(payload.entries))throw new Error("Unsupported backup");
    if(!confirm("导入备份会把备份中的日记加入当前设备，不会删除现有日记。继续吗？"))return;
    for(const item of payload.entries){
      if(!item||typeof item.id!=="string"||typeof item.title!=="string"||typeof item.body!=="string"||!Array.isArray(item.tags))continue;
      const photo=item.photo&&typeof item.photo.data==="string"?dataUrlToBlob(item.photo.data):null;
      await putEntry({...item,photo,visibility:"private",ownerId:currentUserId,photoPath:null,photoUrl:null});
    }
    await refreshEntries();alert("备份导入完成。");
  }catch(error){console.error(error);alert("无法导入这个备份文件，请确认它来自 JuvynDiary。");}
});


const squareList=document.querySelector("#square-list");
const squareEmpty=document.querySelector("#square-empty");
const squareCount=document.querySelector("#square-count");


function formatCommentTime(value){
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return "";
  const now=new Date();
  const seconds=Math.max(0,Math.floor((now-date)/1000));
  if(seconds<60)return "刚刚";
  if(seconds<3600)return Math.floor(seconds/60)+"分钟前";
  if(seconds<86400)return Math.floor(seconds/3600)+"小时前";
  const sameYear=date.getFullYear()===now.getFullYear();
  const yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
  if(date.getFullYear()===yesterday.getFullYear()&&date.getMonth()===yesterday.getMonth()&&date.getDate()===yesterday.getDate()){
    return "昨天 "+new Intl.DateTimeFormat("zh-CN",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(date);
  }
  const parts=new Intl.DateTimeFormat("zh-CN",{
    ...(sameYear?{}:{year:"numeric"}),month:"numeric",day:"numeric",
    hour:"2-digit",minute:"2-digit",hourCycle:"h23"
  }).format(date);
  return parts;
}

async function renderDiaryComments(container,entryId,client){
  const {data:comments,error}=await client.from("public_diary_comments")
    .select("id,entry_id,parent_comment_id,content,created_at,deleted_at,is_mine")
    .eq("entry_id",entryId).order("created_at",{ascending:true}).limit(200);
  if(error){const note=document.createElement("p");note.className="hint";note.textContent="评论暂时无法加载。";container.append(note);return;}
  const list=document.createElement("div");list.className="comment-list";
  const byParent=new Map();
  for(const item of comments||[]){
    const key=item.parent_comment_id||"root";
    if(!byParent.has(key))byParent.set(key,[]);
    byParent.get(key).push(item);
  }
  const renderOne=(item,depth=0)=>{
    const node=document.createElement("div");node.className="diary-comment";node.dataset.commentId=item.id;
    if(depth)node.classList.add("diary-comment-reply");
    const meta=document.createElement("div");meta.className="comment-meta";
    const author=document.createElement("span");author.textContent="Juvyn 用户";
    const time=document.createElement("time");time.dateTime=item.created_at;time.textContent=formatCommentTime(item.created_at);time.title=new Date(item.created_at).toLocaleString();
    meta.append(author,time);
    const content=document.createElement("p");content.className="comment-content";content.textContent=item.content;
    node.append(meta,content);
    if(currentUserId&&!item.deleted_at&&depth===0){
      const reply=document.createElement("button");reply.type="button";reply.className="comment-reply-button";reply.textContent="回复";
      reply.addEventListener("click",()=>{
        const existing=node.querySelector(".comment-reply-form");
        if(existing){existing.remove();return;}
        const formEl=document.createElement("form");formEl.className="comment-reply-form";
        const input=document.createElement("textarea");input.maxLength=1000;input.rows=2;input.placeholder="写下你的回复…";input.required=true;
        const send=document.createElement("button");send.type="submit";send.textContent="发送回复";
        formEl.append(input,send);
        formEl.addEventListener("submit",async event=>{
          event.preventDefault();const value=input.value.trim();if(!value)return;
          send.disabled=true;
          try{
            const {error}=await client.from("diary_comments").insert({entry_id:entryId,parent_comment_id:item.id,user_id:currentUserId,content:value});
            if(error)throw error;
            await refreshSquare();
          }catch(err){alert("回复发送失败："+err.message);send.disabled=false;}
        });
        node.append(formEl);input.focus();
      });
      node.append(reply);
      if(item.is_mine){
        const remove=document.createElement("button");remove.type="button";remove.className="comment-reply-button";remove.textContent="删除";
        remove.addEventListener("click",async()=>{
          if(!confirm("确定删除这条评论吗？"))return;
          remove.disabled=true;
          try{const {error}=await client.from("diary_comments").update({deleted_at:new Date().toISOString()}).eq("id",item.id).eq("user_id",currentUserId);if(error)throw error;await refreshSquare();}
          catch(err){alert("删除失败："+err.message);remove.disabled=false;}
        });
        node.append(remove);
      }
    }
    const children=byParent.get(item.id)||[];
    if(children.length){
      const replies=document.createElement("div");replies.className="comment-replies";
      children.forEach(child=>replies.append(renderOne(child,depth+1)));
      node.append(replies);
    }
    return node;
  };
  (byParent.get("root")||[]).forEach(item=>list.append(renderOne(item)));
  if(!comments?.length){const empty=document.createElement("p");empty.className="hint";empty.textContent="还没有评论，来留下第一条友善的留言吧。";list.append(empty);}
  container.append(list);
}


const markAllMessagesButton=document.querySelector("#mark-all-messages-read");
if(markAllMessagesButton)markAllMessagesButton.addEventListener("click",async()=>{
  const client=window.JUVYN_SUPABASE_CLIENT;
  if(!client||!currentUserId||guestBrowseMode)return;
  markAllMessagesButton.disabled=true;
  try{
    const {error}=await client.from("user_notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",currentUserId).is("read_at",null);
    if(error)throw error;
    await refreshMessages();
  }catch(err){alert("标记已读失败："+err.message);}
  finally{markAllMessagesButton.disabled=false;}
});

async function refreshMessages(){
  const client=window.JUVYN_SUPABASE_CLIENT;
  const list=document.querySelector("#message-list");
  const empty=document.querySelector("#message-empty");
  const badge=document.querySelector("#message-unread-badge");
  const count=document.querySelector("#message-count");
  if(!client||!currentUserId||guestBrowseMode){
    list.replaceChildren();badge.hidden=true;count.textContent="互动通知";empty.hidden=false;return;
  }
  const {data:items,error}=await client.from("user_notifications")
    .select("id,entry_id,comment_id,notification_type,created_at,read_at")
    .eq("recipient_id",currentUserId).order("created_at",{ascending:false}).limit(50);
  list.replaceChildren();
  if(error){empty.hidden=false;empty.textContent="暂时无法加载消息，请稍后重试。";badge.hidden=true;return;}
  const unread=(items||[]).filter(item=>!item.read_at).length;
  badge.textContent=unread>99?"99+":String(unread);badge.hidden=unread===0;
  count.textContent=(items?.length||0)+" 条互动通知";
  empty.hidden=!!items?.length;
  if(!items?.length)return;
  const entryIds=[...new Set(items.map(item=>item.entry_id))];
  const {data:entries,error:entryError}=await client.from("public_diary_feed")
    .select("id,title").in("id",entryIds);
  if(entryError)console.warn("Unable to load notification diary titles",entryError);
  const titles=new Map((entries||[]).map(item=>[item.id,item.title||"无标题日记"]));
  for(const item of items){
    const card=document.createElement("article");card.className="entry-card message-card";
    const label=document.createElement("p");label.className="message-label";
    label.textContent=item.notification_type==="comment_reply"?"有人回复了你的评论":"有人评论了你的公开日记";
    const title=document.createElement("p");title.className="message-entry-title";title.textContent=titles.get(item.entry_id)||"这篇日记当前不可查看";
    const time=document.createElement("time");time.className="entry-meta";time.dateTime=item.created_at;time.textContent=formatCommentTime(item.created_at);time.title=new Date(item.created_at).toLocaleString();
    const open=document.createElement("button");open.type="button";open.textContent=item.read_at?"查看评论":"查看并标记已读";
    if(!item.read_at)card.classList.add("message-unread");
    open.addEventListener("click",async()=>{
      open.disabled=true;
      try{
        if(!item.read_at){
          const {error}=await client.from("user_notifications").update({read_at:new Date().toISOString()}).eq("id",item.id).eq("recipient_id",currentUserId);
          if(error)throw error;
        }
        const url=new URL(location.href);url.searchParams.set("entry",item.entry_id);history.replaceState(null,"",url);
        window.dispatchEvent(new CustomEvent("juvyn:navigate-tab",{detail:{tab:"square"}}));
        await refreshSquare();
        requestAnimationFrame(()=>{
          const target=document.querySelector('[data-comment-id="'+CSS.escape(item.comment_id)+'"]');
          if(target){target.scrollIntoView({behavior:"smooth",block:"center"});target.classList.add("comment-highlight");}
        });
        await refreshMessages();
      }catch(err){alert("打开消息失败："+err.message);open.disabled=false;}
    });
    card.append(label,title,time,open);list.append(card);
  }
}

async function refreshSquare(){
  const client=window.JUVYN_SUPABASE_CLIENT;
  if(!client){squareList.replaceChildren();squareEmpty.hidden=false;squareEmpty.textContent="连接云端账号服务后即可浏览公开日记广场。";return;}
  let feedQuery=client.from("public_diary_feed")
    .select("id,title,body,tags,created_at,photo_path")
    .eq("visibility","public").order("created_at",{ascending:false});
  const sharedEntryId=new URLSearchParams(location.search).get("entry");
  if(sharedEntryId)feedQuery=feedQuery.eq("id",sharedEntryId);
  const {data:rows,error}=await feedQuery.limit(sharedEntryId?1:50);
  squareList.replaceChildren();
  if(error){squareEmpty.hidden=false;squareEmpty.textContent="暂时无法加载日记广场，请稍后重试。";console.warn(error);return;}
  squareCount.textContent=sharedEntryId?"分享的公开日记":(rows?.length||0)+" 篇公开日记";
  if(!rows?.length){squareEmpty.hidden=false;squareEmpty.textContent=sharedEntryId?"这篇日记不存在，或作者已将它改为私密。":"广场还没有公开日记，来发布第一篇吧。";return;}
  squareEmpty.hidden=true;
  const ids=rows.map(row=>row.id);
  const [countsResult,likesResult,favoritesResult]=await Promise.all([
    client.rpc("get_public_diary_like_counts",{p_entry_ids:ids}),
    currentUserId?client.from("diary_likes").select("entry_id").eq("user_id",currentUserId).in("entry_id",ids):Promise.resolve({data:[]}),
    currentUserId?client.from("diary_favorites").select("entry_id").eq("user_id",currentUserId).in("entry_id",ids):Promise.resolve({data:[]})
  ]);
  const counts=new Map((countsResult.data||[]).map(item=>[item.entry_id,Number(item.like_count)]));
  const liked=new Set((likesResult.data||[]).map(item=>item.entry_id));
  const saved=new Set((favoritesResult.data||[]).map(item=>item.entry_id));
  for(const row of rows){
    const card=document.createElement("article");card.className="entry-card";
    const title=document.createElement("h3");title.textContent=row.title||"无标题";
    const author=document.createElement("div");author.className="entry-meta";author.textContent="Juvyn 用户 · "+formatDate(row.created_at);
    card.append(title,author);
    if(row.body){const body=document.createElement("p");body.className="entry-body";body.textContent=row.body;card.append(body);}
    if(row.photo_path){
      const {data}=await client.storage.from("diary-photos").createSignedUrl(row.photo_path,900);
      if(data?.signedUrl){const img=document.createElement("img");img.className="entry-photo";img.alt="公开日记照片";img.src=data.signedUrl;card.append(img);}
    }
    if(row.tags?.length){const tags=document.createElement("div");tags.className="entry-tags";row.tags.forEach(tag=>tags.append(makeTag(tag)));card.append(tags);}
    const actions=document.createElement("div");actions.className="entry-actions";
    const like=document.createElement("button");like.type="button";like.textContent=(liked.has(row.id)?"已赞":"点赞")+" · "+(counts.get(row.id)||0);
    like.addEventListener("click",async()=>{
      if(!currentUserId){alert("请先登录，才能点赞。");return;}
      like.disabled=true;
      try{
        if(liked.has(row.id)){const {error}=await client.from("diary_likes").delete().eq("user_id",currentUserId).eq("entry_id",row.id);if(error)throw error;}
        else{const {error}=await client.from("diary_likes").insert({user_id:currentUserId,entry_id:row.id});if(error)throw error;}
        await refreshSquare();
      }catch(error){alert("操作失败："+error.message);like.disabled=false;}
    });
    const favorite=document.createElement("button");favorite.type="button";favorite.textContent=saved.has(row.id)?"已收藏":"收藏";
    favorite.addEventListener("click",async()=>{
      if(!currentUserId){alert("请先登录，才能收藏。");return;}
      favorite.disabled=true;
      try{
        if(saved.has(row.id)){const {error}=await client.from("diary_favorites").delete().eq("user_id",currentUserId).eq("entry_id",row.id);if(error)throw error;}
        else{const {error}=await client.from("diary_favorites").insert({user_id:currentUserId,entry_id:row.id});if(error)throw error;}
        await refreshSquare();
      }catch(error){alert("操作失败："+error.message);favorite.disabled=false;}
    });
    const share=document.createElement("button");share.type="button";share.textContent="分享";
    share.addEventListener("click",async()=>{
      const shareBase=location.hostname==="appassets.androidplatform.net"
        ? (window.JUVYN_SUPABASE_CONFIG?.publicAppUrl||location.href)
        : location.href;
      const url=new URL(shareBase);url.searchParams.set("entry",row.id);
      const shareData={title:row.title||"JuvynDiary 公开日记",text:row.body||"看看这篇公开日记",url:url.toString()};
      try{if(navigator.share)await navigator.share(shareData);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url.toString());alert("公开日记链接已复制。");}else{prompt("复制公开日记链接",url.toString());}}
      catch(error){if(error.name!=="AbortError")alert("分享失败，请重试。");}
    });
    const report=document.createElement("button");report.type="button";report.textContent="举报";
    report.addEventListener("click",async()=>{
      if(!currentUserId){alert("请先登录，才能提交举报。");return;}
      const choice=prompt("请选择举报原因：1 违法内容  2 骚扰  3 威胁  4 垃圾信息  5 侵犯隐私  6 其他");
      const reasons={1:"illegal_content",2:"harassment",3:"threats",4:"spam",5:"privacy_violation",6:"other"};
      const reason=reasons[String(choice||"").trim()];
      if(!reason)return;
      const details=prompt("可补充说明（最多 500 字，可留空）")||"";
      if(details.length>500){alert("补充说明不能超过 500 字。");return;}
      report.disabled=true;
      try{
        const {error}=await client.rpc("submit_diary_report",{p_entry_id:row.id,p_reason:reason,p_details:details});
        if(error)throw error;
        alert("举报已提交，感谢你帮助维护社区环境。");
      }catch(error){alert("提交失败："+error.message);report.disabled=false;}
    });
    if(currentUserId){actions.append(like,favorite,share,report);card.append(actions);}
    const commentSection=document.createElement("section");commentSection.className="comments-section";
    const commentHeading=document.createElement("h4");commentHeading.textContent="评论与回复";
    commentSection.append(commentHeading);
    if(currentUserId){
      const commentForm=document.createElement("form");commentForm.className="comment-form";
      const commentInput=document.createElement("textarea");commentInput.rows=2;commentInput.maxLength=1000;commentInput.placeholder="写下评论…";commentInput.required=true;
      const commentSend=document.createElement("button");commentSend.type="submit";commentSend.textContent="发表评论";
      commentForm.append(commentInput,commentSend);
      commentForm.addEventListener("submit",async event=>{
        event.preventDefault();const value=commentInput.value.trim();if(!value)return;
        commentSend.disabled=true;
        try{
          const {error}=await client.from("diary_comments").insert({entry_id:row.id,user_id:currentUserId,content:value});
          if(error)throw error;
          await refreshSquare();await refreshMessages();
        }catch(err){alert("评论发送失败："+err.message);commentSend.disabled=false;}
      });
      commentSection.append(commentForm);
    }
    await renderDiaryComments(commentSection,row.id,client);
    card.append(commentSection);
    squareList.append(card);
  }
}

window.addEventListener("juvyn:auth-changed",()=>refreshSquare().catch(console.error));
window.addEventListener("juvyn:auth-changed",()=>refreshMessages().catch(console.error));
window.addEventListener("juvyn:navigate-tab",event=>{if(event.detail?.tab==="messages")refreshMessages().catch(console.error);});

const adminPanel=document.querySelector("#admin-moderation-panel");
const adminList=document.querySelector("#admin-moderation-list");
const adminEmpty=document.querySelector("#admin-moderation-empty");
async function refreshAdminModeration(){
  const client=window.JUVYN_SUPABASE_CLIENT;
  if(!client||!currentUserId){adminPanel.hidden=true;return;}
  try{
    const {data:isOwner,error:ownerError}=await client.rpc("is_juvyndiary_owner");
    if(ownerError||!isOwner){adminPanel.hidden=true;return;}
    adminPanel.hidden=false;
    const {data:reports,error}=await client.rpc("get_admin_moderation_queue",{p_limit:50});
    adminList.replaceChildren();
    if(error)throw error;
    adminEmpty.hidden=!!reports?.length;
    for(const item of reports||[]){
      const card=document.createElement("article");card.className="entry-card";
      const heading=document.createElement("h3");heading.textContent=item.diary_title||"无标题公开日记";
      const reason=document.createElement("p");reason.textContent="举报原因："+item.report_reason+" · "+formatDate(item.report_time);
      const body=document.createElement("p");body.className="entry-body";body.textContent=item.diary_body||"（无正文）";
      const detail=document.createElement("p");detail.className="hint";detail.textContent="举报补充："+(item.report_details||"无");
      const actions=document.createElement("div");actions.className="entry-actions";
      const hide=document.createElement("button");hide.type="button";hide.textContent="隐藏这篇公开日记";
      const dismiss=document.createElement("button");dismiss.type="button";dismiss.textContent="驳回举报";
      async function resolve(action,button){
        button.disabled=true;
        try{
          const {error}=await client.rpc("resolve_diary_report",{p_report_id:item.report_id,p_action:action});
          if(error)throw error;
          await refreshAdminModeration();await refreshSquare();
        }catch(error){alert("审核操作失败："+error.message);button.disabled=false;}
      }
      hide.addEventListener("click",()=>{if(confirm("确认将这篇公开日记从广场隐藏？"))resolve("hide",hide);});
      dismiss.addEventListener("click",()=>resolve("dismiss",dismiss));
      actions.append(hide,dismiss);card.append(heading,reason,body,detail,actions);adminList.append(card);
    }
    const pendingList=document.querySelector("#admin-pending-list");
    const pendingEmpty=document.querySelector("#admin-pending-empty");
    const {data:pending,error:pendingError}=await client.rpc("get_admin_pending_public_entries",{p_limit:50});
    if(pendingError)throw pendingError;
    pendingList.replaceChildren();
    pendingEmpty.hidden=!!pending?.length;
    for(const item of pending||[]){
      const card=document.createElement("article");card.className="entry-card";
      const heading=document.createElement("h3");heading.textContent=item.diary_title||"无标题公开日记";
      const body=document.createElement("p");body.className="entry-body";body.textContent=item.diary_body||"（无正文）";
      const time=document.createElement("p");time.className="hint";time.textContent="提交时间："+formatDate(item.diary_time);
      const actions=document.createElement("div");actions.className="entry-actions";
      const approve=document.createElement("button");approve.type="button";approve.textContent="审核通过并公开";
      const reject=document.createElement("button");reject.type="button";reject.textContent="拒绝并隐藏";
      async function review(action,button){
        button.disabled=true;
        try{
          const {error}=await client.rpc("resolve_public_diary_review",{p_entry_id:item.entry_id,p_action:action});
          if(error)throw error;
          await refreshAdminModeration();await refreshSquare();
        }catch(error){alert("审核操作失败："+error.message);button.disabled=false;}
      }
      approve.addEventListener("click",()=>review("approve",approve));
      reject.addEventListener("click",()=>review("reject",reject));
      actions.append(approve,reject);card.append(heading,body,time,actions);pendingList.append(card);
    }
    const securityList=document.querySelector("#admin-security-list");
    const securityEmpty=document.querySelector("#admin-security-empty");
    const {data:events,error:eventsError}=await client.rpc("get_admin_security_events",{p_limit:100});
    if(eventsError)throw eventsError;
    securityList.replaceChildren();
    securityEmpty.hidden=!!events?.length;
    for(const event of events||[]){
      const row=document.createElement("article");row.className="entry-card";
      const label=document.createElement("p");label.textContent=event.user_code+" · "+(event.event_type==="login_success"?"登录成功":event.event_type==="login_failure"?"登录失败":"安全事件");
      const time=document.createElement("p");time.className="hint";time.textContent=formatDate(event.occurred_at);
      row.append(label,time);securityList.append(row);
    }
  }catch(error){adminPanel.hidden=true;console.warn("Admin moderation unavailable:",error);}
}
window.addEventListener("juvyn:auth-changed",()=>refreshAdminModeration());
refreshAdminModeration();


refreshSquare().catch(console.error);
