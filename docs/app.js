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
const visibilitySelect = document.querySelector("#entry-visibility");
function updateVisibilityControl(){
  const privateOption=visibilitySelect.querySelector('option[value="private"]');
  const publicOption=visibilitySelect.querySelector('option[value="public"]');
  if(currentUserId){
    privateOption.textContent="仅自己可见（账号云端保存）";
    publicOption.textContent="公开发布（所有人可见）";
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
document.querySelector("#guest-mode").addEventListener("click",()=>{document.querySelector("#account-state").textContent="游客模式";document.querySelector("#backend-notice").textContent="游客模式已开启。日记只保存在这台设备的浏览器中，不会同步到其他设备。";document.querySelector("#editor-title").scrollIntoView({behavior:"smooth",block:"start"});});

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
    const visibility=document.createElement("div");visibility.className="entry-meta";visibility.textContent=entry.visibility==="public"?"公开发布":"仅自己可见";card.append(visibility);
    const canManage=currentUserId?entry.ownerId===currentUserId:!entry.ownerId;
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
  const local=(await readAll()).filter(item=>(item.ownerId||null)===(currentUserId||null));
  entries=local;
  const client=window.JUVYN_SUPABASE_CLIENT;
  if(client){
    let remoteQuery=client.from("diary_entries").select("*");
    if(!currentUserId) remoteQuery=remoteQuery.eq("visibility","public");
    const {data:remote,error}=await remoteQuery.order("created_at",{ascending:false});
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
          visibility:row.visibility,ownerId:row.user_id,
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
  let photoPath=entry.photoPath||null;
  if(entry.photo instanceof Blob){
    const type=entry.photo.type||"image/jpeg";
    const ext=type.includes("png")?"png":type.includes("webp")?"webp":type.includes("heic")?"heic":"jpg";
    photoPath=currentUserId+"/"+entry.id+"."+ext;
    const {error:uploadError}=await client.storage.from("diary-photos").upload(photoPath,entry.photo,{upsert:true,contentType:type});
    if(uploadError)throw uploadError;
  }else if(photoRemoved&&photoPath){
    const {error:removeError}=await client.storage.from("diary-photos").remove([photoPath]);
    if(removeError)throw removeError;
    photoPath=null;
  }
  const row={id:entry.id,user_id:currentUserId,title:entry.title,body:entry.body,tags:entry.tags,visibility:entry.visibility,photo_path:photoPath,created_at:entry.createdAt,updated_at:entry.updatedAt};
  const {error}=await client.from("diary_entries").upsert(row,{onConflict:"id"});
  if(error)throw error;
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
    if(target.photoPath){const {error:photoError}=await client.storage.from("diary-photos").remove([target.photoPath]);if(photoError)console.warn(photoError);}
    const {error}=await client.from("diary_entries").delete().eq("id",id);
    if(error){alert("云端删除失败："+error.message);return;}
  }
  await removeEntry(id);await refreshEntries();
}
refreshEntries().catch(error=>{console.error(error);emptyState.textContent="无法读取本机日记。请确认浏览器支持网站存储。";});
window.addEventListener("juvyn:auth-changed",event=>{currentUserId=event.detail?.userId||null;refreshEntries().catch(console.error);});

if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("Service worker registration failed",error)));}


// Backups are user-controlled files; nothing is uploaded.
document.querySelector("#export-backup").addEventListener("click",async()=>{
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
