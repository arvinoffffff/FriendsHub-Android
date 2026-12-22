(()=>{"use strict";
const $=id=>document.getElementById(id);
let listTab="chats",bottomView="chats",conversations=[],channels=[],activeConversation=null,activeChannel=null,activeMode=null,liveChannel=null,actionKind=null,audioRecorder=null,audioChunks=[],audioStream=null,selectedGroupMembers=new Map();
const toast=(msg,error=false)=>{const el=$("fhToast");if(!el)return;el.textContent=msg;el.classList.toggle("error",!!error);el.classList.add("show");clearTimeout(window.__fhToastTimer);window.__fhToastTimer=setTimeout(()=>el.classList.remove("show"),3200);};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function showSection(id){["fhListView","fhChatView","fhChannelsView","fhContactsView","fhCallsView","fhSettingsView"].forEach(x=>{if($(x))$(x).hidden=x!==id;});}
function updateBottom(view){bottomView=view;document.querySelectorAll("[data-bottom-view]").forEach(b=>b.classList.toggle("is-active",b.dataset.bottomView===view));const titles={chats:"گفت‌وگوها",contacts:"مخاطبین",calls:"تماس‌ها",settings:"تنظیمات"};if($("fhPageTitle"))$("fhPageTitle").textContent=titles[view]||"گفت‌وگوها";document.querySelector(".fh-page-heading").hidden=false;if($("fhSectionTabs"))$("fhSectionTabs").hidden=view!=="chats";if(view==="chats"){listTab="chats";document.querySelectorAll("[data-list-tab]").forEach(b=>b.classList.toggle("is-active",b.dataset.listTab==="chats"));$("fhListTools").hidden=false;showSection("fhListView");loadConversations();}else if(view==="contacts"){showSection("fhContactsView");}else if(view==="calls"){showSection("fhCallsView");loadCallHistory();}else{showSection("fhSettingsView");loadDiscoverability();}}
function setListTab(tab){listTab=tab;document.querySelectorAll("[data-list-tab]").forEach(b=>b.classList.toggle("is-active",b.dataset.listTab===tab));$("fhPageTitle").textContent=tab==="chats"?"گفت‌وگوها":tab==="groups"?"گروه‌ها":"کانال‌ها";$("fhListTools").hidden=tab==="channels";$("fhSectionTabs").hidden=false;document.querySelector(".fh-page-heading").hidden=false;if(tab==="channels"){showSection("fhChannelsView");loadChannels();}else{showSection("fhListView");loadConversations();}}
async function boot(){if(!currentUser){window.dispatchEvent(new CustomEvent("fh:show-auth"));reset();return;}window.dispatchEvent(new CustomEvent("fh:show-app"));if($("fhDrawerName"))$("fhDrawerName").textContent=currentProfile?.display_name||"حساب من";if($("fhDrawerAvatar"))$("fhDrawerAvatar").textContent=(currentProfile?.display_name||"FH").slice(0,2);updateBottom("chats");setListTab("chats");}
function reset(){conversations=[];channels=[];activeConversation=null;activeChannel=null;activeMode=null;if(liveChannel&&supabaseClient)supabaseClient.removeChannel(liveChannel);liveChannel=null;showSection("fhListView");}
async function loadConversations(){
 if(!currentUser||!supabaseClient)return;
 const box=$("fhItemsList");box.innerHTML='<div class="fh-loading">در حال بارگذاری...</div>';
 try{
  const {data,error}=await supabaseClient.from("conversation_members").select("conversation_id,role,joined_at,conversations(id,kind,title,created_at)").eq("user_id",currentUser.id).order("joined_at",{ascending:false}).limit(150);
  if(error)throw error;
  const rows=(data||[]).map(x=>({...x.conversations,myRole:x.role})).filter(Boolean);
  if(!rows.length){conversations=[];renderConversationList();return;}
  const [memberResults,lastResult]=await Promise.all([
   Promise.all(rows.map(x=>supabaseClient.rpc("get_conversation_members",{p_conversation_id:x.id}))),
   supabaseClient.from("conversation_messages").select("conversation_id,content,created_at").in("conversation_id",rows.map(x=>x.id)).order("created_at",{ascending:false}).limit(150)
  ]);
  if(lastResult.error)throw lastResult.error;
  const peersById=new Map(rows.map((x,i)=>[x.id,(memberResults[i]?.data||[]).filter(p=>p.user_id!==currentUser.id)[0]||null]));
  const lastById=new Map();
  for(const message of (lastResult.data||[])){if(!lastById.has(message.conversation_id))lastById.set(message.conversation_id,message);}
  conversations=rows.filter(x=>listTab==="groups"?x.kind==="group":x.kind==="direct").map(x=>({...x,peer:peersById.get(x.id),preview:lastById.get(x.id)?.content||"هنوز پیامی ارسال نشده"}));
  renderConversationList();
 }catch(e){box.innerHTML='<p class="fh-error">بارگذاری گفت‌وگوها ناموفق بود: '+esc(e.message)+'</p>';}
}
function renderConversationList(){const box=$("fhItemsList"),empty=$("fhEmptyState");const rows=conversations;if(!rows.length){box.innerHTML="";empty.hidden=false;return;}empty.hidden=true;box.innerHTML=rows.map(c=>{const name=c.kind==="group"?c.title:(c.peer?.display_name||"گفت‌وگوی خصوصی");const avatar=c.kind==="group"?"👥":(c.peer?.avatar_url?'<img src="'+esc(c.peer.avatar_url)+'" alt="">':esc((name||"FH").slice(0,2)));return '<button class="fh-conversation-item" data-open-conversation="'+esc(c.id)+'"><span class="fh-item-avatar">'+avatar+'</span><span class="fh-item-copy"><strong>'+esc(name)+'</strong><small>'+esc(c.preview)+'</small></span><span class="fh-item-time">'+new Date(c.created_at).toLocaleDateString("fa-IR")+'</span></button>';}).join("");box.querySelectorAll("[data-open-conversation]").forEach(b=>b.addEventListener("click",()=>openConversation(b.dataset.openConversation)));}
async function openConversation(id){const c=conversations.find(x=>x.id===id);if(!c)return;activeConversation=c;activeChannel=null;activeMode="conversation";$("fhSectionTabs").hidden=true;document.querySelector(".fh-page-heading").hidden=true;$("fhListView").hidden=true;$("fhChannelsView").hidden=true;$("fhChatView").hidden=false;$("fhChatTitle").textContent=c.kind==="group"?c.title:(c.peer?.display_name||"گفت‌وگوی خصوصی");$("fhChatSubtitle").textContent=c.kind==="group"?"گروه":"گفت‌وگوی خصوصی";$("fhChatAvatar").textContent=c.kind==="group"?"👥":(c.peer?.display_name||"FH").slice(0,2);$("fhChatMembersBtn").hidden=c.kind!=="group"||!["owner","admin"].includes(c.myRole);$("fhChatMembersBtn").textContent="⚙";$("fhChatMembersBtn").title="مدیریت اعضای گروه";await loadConversationMessages();subscribeConversation();}
async function loadConversationMessages(){const box=$("fhMessageList");box.innerHTML="";const {data,error}=await supabaseClient.from("conversation_messages").select("id,conversation_id,sender_id,content,attachment_url,attachment_type,edited_at,created_at").eq("conversation_id",activeConversation.id).order("created_at",{ascending:true}).limit(200);if(error){box.textContent=error.message;return;}if(!data?.length){box.innerHTML='<p class="fh-chat-placeholder">هنوز پیامی وجود ندارد. اولین پیام را بفرست!</p>';return;}data.forEach(renderMessage);}
function renderMessage(m){const box=$("fhMessageList");if(box.querySelector('[data-message-id="'+m.id+'"]'))return;const p=document.querySelector(".fh-chat-placeholder");if(p)p.remove();const row=document.createElement("article");row.className="fh-message "+(m.sender_id===currentUser.id?"mine":"theirs");row.dataset.messageId=m.id;const body=document.createElement("div");body.textContent=m.content||"";row.append(body);if(m.attachment_url){const tag=m.attachment_type?.startsWith("video/")?"video":m.attachment_type?.startsWith("audio/")?"audio":"a";const media=document.createElement(tag);if(tag==="a"){media.href=m.attachment_url;media.textContent="📎 مشاهده فایل";media.target="_blank";}else{media.src=m.attachment_url;media.controls=true;media.playsInline=true;}media.className="fh-message-media";row.append(media);}const time=document.createElement("small");time.textContent=new Date(m.created_at).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"})+(m.edited_at?" · ویرایش‌شده":"");row.append(time);if(m.sender_id===currentUser.id){const actions=document.createElement("div");actions.className="fh-message-actions";actions.innerHTML='<button type="button" data-edit-message>ویرایش</button><button type="button" data-delete-message>حذف</button>';actions.querySelector("[data-edit-message]").onclick=()=>editMessage(m);actions.querySelector("[data-delete-message]").onclick=()=>deleteMessage(m);row.append(actions);}box.append(row);box.scrollTop=box.scrollHeight;}
async function editMessage(m){const next=prompt("متن ویرایش‌شده:",m.content||"");if(next===null||!next.trim())return;const table=activeMode==="channel"?"channel_posts":"conversation_messages";const {data,error}=await supabaseClient.from(table).update({content:next.trim(),edited_at:new Date().toISOString()}).eq("id",m.id).select().single();if(error){toast(error.message,true);return;}const old=$("fhMessageList").querySelector('[data-message-id="'+m.id+'"]');if(old)old.remove();renderMessage(data);}
async function deleteMessage(m){if(!confirm("این پیام حذف شود؟"))return;const table=activeMode==="channel"?"channel_posts":"conversation_messages";const {error}=await supabaseClient.from(table).delete().eq("id",m.id);if(error){toast(error.message,true);return;}const old=$("fhMessageList").querySelector('[data-message-id="'+m.id+'"]');if(old)old.remove();toast("پیام حذف شد.");}

async function toggleAudioRecording(){
 const button=$("fhRecordAudioBtn");
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){toast("ضبط پیام صوتی در این دستگاه پشتیبانی نمی‌شود.",true);return;}
 if(audioRecorder&&audioRecorder.state==="recording"){audioRecorder.stop();if(button)button.textContent="🎙️";return;}
 if(!activeConversation&&!activeChannel){toast("ابتدا یک گفت‌وگو یا کانال را باز کن.",true);return;}
 try{
  audioStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
  audioChunks=[];
  const mime=["audio/webm;codecs=opus","audio/webm","audio/mp4"].find(t=>MediaRecorder.isTypeSupported(t));
  audioRecorder=new MediaRecorder(audioStream,mime?{mimeType:mime}:undefined);
  audioRecorder.ondataavailable=e=>{if(e.data&&e.data.size)audioChunks.push(e.data);};
  audioRecorder.onstop=async()=>{
   try{
    const type=audioRecorder?.mimeType||"audio/webm";
    const blob=new Blob(audioChunks,{type});
    if(blob.size>10*1024*1024)throw new Error("حجم پیام صوتی بیشتر از ۱۰ مگابایت است.");
    if(blob.size)await uploadMessengerFile(new File([blob],"voice-"+Date.now()+".webm",{type}));
   }catch(e){toast(e.message,true);}
   finally{audioStream?.getTracks().forEach(t=>t.stop());audioStream=null;audioRecorder=null;audioChunks=[];if(button)button.textContent="🎙️";}
  };
  audioRecorder.start(500);
  if(button)button.textContent="⏹ توقف ضبط";
  toast("در حال ضبط پیام صوتی؛ برای پایان دوباره دکمه را بزن.");
 }catch(e){audioStream?.getTracks().forEach(t=>t.stop());audioStream=null;toast(e.message||"دسترسی میکروفون داده نشد.",true);}
}

async function sendAttachment(){const input=$("fhMessageFile"),file=input.files?.[0];if(!file)return;if(file.size>50*1024*1024){toast("حداکثر حجم فایل ۵۰ مگابایت است.",true);input.value="";return;}if(!activeConversation&&!activeChannel){toast("ابتدا یک گفت‌وگو باز کن.",true);return;}const safe=file.name.replace(/[^\p{L}\p{N}._-]/gu,"_");const path=currentUser.id+"/"+Date.now()+"-"+safe;try{toast("در حال بارگذاری فایل...");const {error:upErr}=await supabaseClient.storage.from("messenger-media").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});if(upErr)throw upErr;const {data}=supabaseClient.storage.from("messenger-media").getPublicUrl(path);const payload={content:file.name,attachment_url:data.publicUrl,attachment_type:file.type||"application/octet-stream",sender_id:currentUser.id};const table=activeMode==="channel"?"channel_posts":"conversation_messages";payload[activeMode==="channel"?"channel_id":"conversation_id"]=activeMode==="channel"?activeChannel.id:activeConversation.id;const {data:msg,error}=await supabaseClient.from(table).insert(payload).select().single();if(error)throw error;renderMessage(msg);toast("فایل ارسال شد.");}catch(e){toast(e.message,true);}finally{input.value="";}}
function subscribeConversation(){if(liveChannel)supabaseClient.removeChannel(liveChannel);liveChannel=supabaseClient.channel("fh-conversation-"+activeConversation.id).on("postgres_changes",{event:"*",schema:"public",table:"conversation_messages",filter:"conversation_id=eq."+activeConversation.id},p=>{if(p.eventType==="INSERT"){renderMessage(p.new);if(p.new.sender_id!==currentUser.id&&"Notification" in window&&Notification.permission==="granted")new Notification("پیام جدید در Friends Hub",{body:p.new.content||"یک فایل دریافت شد."});}else if(p.eventType==="UPDATE"){const old=$("fhMessageList").querySelector('[data-message-id="'+p.new.id+'"]');if(old)old.remove();renderMessage(p.new);}else if(p.eventType==="DELETE"){$("fhMessageList").querySelector('[data-message-id="'+p.old.id+'"]')?.remove();}}).subscribe();}
async function sendMessage(){if(!activeConversation||!currentUser)return;const input=$("fhMessageInput"),content=input.value.trim();if(!content)return;input.disabled=true;try{const {data,error}=await supabaseClient.from("conversation_messages").insert({conversation_id:activeConversation.id,sender_id:currentUser.id,content}).select().single();if(error)throw error;input.value="";renderMessage(data);}catch(e){toast(e.message,true);}finally{input.disabled=false;input.focus();}}
function openAction(kind){actionKind=kind;$("fhActionStatus").textContent="";const form=$("fhActionForm"),title=$("fhActionTitle"),modal=$("fhActionModal");if(kind==="menu"){title.textContent="ایجاد مورد جدید";form.innerHTML='<button type="button" data-pick="direct">گفت‌وگوی خصوصی جدید</button><button type="button" data-pick="group">ساخت گروه</button><button type="button" data-pick="channel">ساخت کانال</button>';form.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>openAction(b.dataset.pick)));}else if(kind==="direct"){title.textContent="گفت‌وگوی خصوصی جدید";form.innerHTML='<label>جست‌وجو با نام کاربری یا شماره تلفن<input id="fhDirectoryQuery" type="search" autocomplete="off" placeholder="نام کاربری یا شماره تلفن"></label><button id="fhDirectorySearch" type="button">جست‌وجو</button><div id="fhDirectoryResults" class="fh-items-list" aria-live="polite"></div>';form.querySelector("#fhDirectorySearch").addEventListener("click",searchPeopleAndStart);form.querySelector("#fhDirectoryQuery").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchPeopleAndStart();}});}else if(kind==="group"){
 selectedGroupMembers.clear();title.textContent="ساخت گروه";
 form.innerHTML='<label>نام گروه<input id="fhActionTitleInput" maxlength="60" required placeholder="مثلاً دوستان"></label><label>افزودن اعضا با نام کاربری یا شماره<input id="fhGroupQuery" type="search" autocomplete="off" placeholder="نام کاربری یا شماره تلفن"></label><button id="fhGroupSearch" type="button">جست‌وجوی اعضا</button><div id="fhGroupSelected" class="fh-group-selected"></div><div id="fhGroupResults" class="fh-items-list" aria-live="polite"></div><button type="submit">ساخت گروه</button>';
 form.querySelector("#fhGroupSearch").addEventListener("click",searchGroupMembers);
 form.querySelector("#fhGroupQuery").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchGroupMembers();}});
}else if(kind==="channel"){title.textContent="ساخت کانال";form.innerHTML='<label>نام کانال<input id="fhActionTitleInput" maxlength="60" required></label><label>شناسه عمومی (اختیاری)<input id="fhActionUsername" maxlength="24" placeholder="my_channel"></label><label>توضیحات<textarea id="fhActionDescription" maxlength="500" rows="3"></textarea></label><label>نوع کانال<select id="fhActionVisibility"><option value="public">عمومی</option><option value="private">خصوصی</option></select></label><button type="submit">ساخت کانال</button>';}modal.hidden=false;const f=$("fhActionPhone")||$("fhActionTitleInput");f?.focus();}

 function renderSelectedGroupMembers(){
  const box=$("fhGroupSelected");if(!box)return;
  if(!selectedGroupMembers.size){box.innerHTML='<small>هنوز عضوی انتخاب نشده؛ می‌توانی گروه را فقط با خودت بسازی.</small>';return;}
  box.innerHTML=[...selectedGroupMembers.values()].map(p=>'<button type="button" class="fh-group-chip" data-remove-group-member="'+esc(p.user_id)+'">'+esc(p.display_name||p.username||"کاربر")+' ×</button>').join("");
  box.querySelectorAll("[data-remove-group-member]").forEach(b=>b.addEventListener("click",()=>{selectedGroupMembers.delete(b.dataset.removeGroupMember);renderSelectedGroupMembers();}));
 }
 async function searchGroupMembers(){
  const query=$("fhGroupQuery")?.value.trim(),box=$("fhGroupResults"),button=$("fhGroupSearch");
  if(!query||query.length<2){box.textContent="حداقل دو نویسه وارد کن.";return;}
  button.disabled=true;box.textContent="در حال جست‌وجو...";
  try{
   const {data,error}=await supabaseClient.rpc("search_user_directory",{p_query:query});
   if(error)throw error;
   box.innerHTML="";
   if(!data?.length){box.textContent="کاربری پیدا نشد.";return;}
   data.forEach(person=>{
    const item=document.createElement("button");item.type="button";item.className="fh-directory-result";
    const name=document.createElement("strong");name.textContent=person.display_name||person.username||"کاربر";
    const meta=document.createElement("small");meta.textContent="@"+(person.username||"")+" · "+(person.phone_display||"شماره ثبت نشده");
    item.append(name,meta);
    const refresh=()=>{item.classList.toggle("is-selected",selectedGroupMembers.has(person.user_id));item.setAttribute("aria-pressed",String(selectedGroupMembers.has(person.user_id)));};
    refresh();
    item.addEventListener("click",()=>{if(selectedGroupMembers.has(person.user_id))selectedGroupMembers.delete(person.user_id);else selectedGroupMembers.set(person.user_id,person);refresh();renderSelectedGroupMembers();});
    box.appendChild(item);
   });
   renderSelectedGroupMembers();
  }catch(e){box.textContent=e.message||"جست‌وجو انجام نشد.";}finally{button.disabled=false;}
 }
async function searchPeopleAndStart(){
 const query=$("fhDirectoryQuery")?.value.trim(),box=$("fhDirectoryResults"),button=$("fhDirectorySearch");
 if(!query||query.length<2){box.textContent="حداقل دو نویسه وارد کن.";return;}
 button.disabled=true;box.textContent="در حال جست‌وجو...";
 try{
  const {data,error}=await supabaseClient.rpc("search_user_directory",{p_query:query});
  if(error)throw error;
  box.innerHTML="";
  if(!data?.length){box.textContent="کاربری پیدا نشد.";return;}
  data.forEach(person=>{
   const item=document.createElement("button");item.type="button";item.className="fh-directory-result";
   const name=document.createElement("strong");name.textContent=person.display_name||person.username||"کاربر";
   const meta=document.createElement("small");meta.textContent="@"+(person.username||"")+" · "+(person.phone_display||"شماره ثبت نشده");
   item.append(name,meta);item.addEventListener("click",async()=>{
    item.disabled=true;try{
     const result=await supabaseClient.rpc("start_direct_conversation_by_user",{p_peer_id:person.user_id});
     if(result.error)throw result.error;const row=Array.isArray(result.data)?result.data[0]:result.data;
     if(!row?.conversation_id)throw new Error("گفت‌وگو ساخته نشد.");
     window.fhCloseAction();bottomView="chats";updateBottom("chats");await loadConversations();openConversation(row.conversation_id);
    }catch(e){toast(e.message||"شروع گفت‌وگو انجام نشد.",true);item.disabled=false;}
   });box.appendChild(item);
  });
 }catch(e){box.textContent=e.message||"جست‌وجو انجام نشد.";}finally{button.disabled=false;}
}
async function submitAction(){try{const button=$("fhActionForm").querySelector('button[type="submit"]');if(button)button.disabled=true;if(actionKind==="direct"){const phone=$("fhActionPhone").value.trim();const {data,error}=await supabaseClient.rpc("start_direct_conversation",{p_phone:phone});if(error)throw error;const result=Array.isArray(data)?data[0]:data;if(!result?.conversation_id)throw new Error("گفت‌وگو ساخته نشد.");window.fhCloseAction();bottomView="chats";updateBottom("chats");await loadConversations();openConversation(result.conversation_id);}else if(actionKind==="group"){
 const title=$("fhActionTitleInput").value.trim();
 const {data,error}=await supabaseClient.rpc("create_group_conversation",{p_title:title});if(error)throw error;
 let failed=0;
 for(const person of selectedGroupMembers.values()){
  const add=await supabaseClient.rpc("manage_conversation_member_by_user",{p_conversation_id:data,p_user_id:person.user_id,p_action:"add"});
  if(add.error)failed++;
 }
 window.fhCloseAction();listTab="groups";document.querySelectorAll("[data-list-tab]").forEach(b=>b.classList.toggle("is-active",b.dataset.listTab==="groups"));$("fhPageTitle").textContent="گروه‌ها";$("fhListTools").hidden=false;$("fhSectionTabs").hidden=false;document.querySelector(".fh-page-heading").hidden=false;showSection("fhListView");await loadConversations();
 if(failed)toast("گروه ساخته شد، اما افزودن "+failed+" عضو ناموفق بود.",true);
 openConversation(data);
}else if(actionKind==="channel"){const title=$("fhActionTitleInput").value.trim(),username=$("fhActionUsername").value.trim(),description=$("fhActionDescription").value.trim(),visibility=$("fhActionVisibility").value;const {data,error}=await supabaseClient.rpc("create_channel",{p_title:title,p_description:description,p_username:username,p_visibility:visibility});if(error)throw error;window.fhCloseAction();listTab="channels";setListTab("channels");await loadChannels();openChannel(data);}}catch(e){$("fhActionStatus").textContent=e.message;toast(e.message,true);}finally{const b=$("fhActionForm").querySelector('button[type="submit"]');if(b)b.disabled=false;}}
async function loadChannels(){const box=$("fhChannelsView");box.innerHTML='<div class="fh-list-tools"><span>کانال‌ها</span><button id="fhCreateChannelInline">＋ ساخت کانال</button></div><div id="fhChannelList" class="fh-items-list"></div>';box.querySelector("#fhCreateChannelInline").addEventListener("click",()=>openAction("channel"));const list=box.querySelector("#fhChannelList");try{const {data,error}=await supabaseClient.from("channels").select("id,title,description,username,visibility,created_by,created_at").order("created_at",{ascending:false}).limit(100);if(error)throw error;const {data:mine}=await supabaseClient.from("channel_members").select("channel_id,role").eq("user_id",currentUser.id);const memberships=new Map((mine||[]).map(x=>[x.channel_id,x.role]));channels=(data||[]).map(c=>({...c,myRole:memberships.get(c.id)||null}));if(!channels.length){list.innerHTML='<div class="fh-empty-state"><h2>هنوز کانالی نیست</h2><p>اولین کانال را خودت بساز.</p><button id="fhCreateChannelEmpty">ساخت کانال</button></div>';list.querySelector("#fhCreateChannelEmpty").onclick=()=>openAction("channel");return;}list.innerHTML=channels.map(c=>'<button class="fh-conversation-item" data-open-channel="'+esc(c.id)+'"><span class="fh-item-avatar">📣</span><span class="fh-item-copy"><strong>'+esc(c.title)+'</strong><small>'+(c.myRole?"عضو کانال":c.visibility==="public"?"کانال عمومی":"خصوصی")+'</small></span><span class="fh-channel-tag">'+(c.visibility==="public"?"عمومی":"خصوصی")+'</span></button>').join("");list.querySelectorAll("[data-open-channel]").forEach(b=>b.addEventListener("click",()=>openChannel(b.dataset.openChannel)));}catch(e){list.textContent=e.message;}}
async function openChannel(id){let c=channels.find(x=>x.id===id);if(!c)return;if(!c.myRole){if(c.visibility!=="public"){toast("این کانال خصوصی است.",true);return;}const {error}=await supabaseClient.from("channel_members").insert({channel_id:id,user_id:currentUser.id,role:"member"});if(error&&error.code!=="23505"){toast(error.message,true);return;}c.myRole="member";}activeChannel=c;activeConversation=null;activeMode="channel";$("fhSectionTabs").hidden=true;document.querySelector(".fh-page-heading").hidden=true;showSection("fhChatView");$("fhChatTitle").textContent=c.title;$("fhChatSubtitle").textContent="کانال "+(c.username?"@"+c.username:"");$("fhChatAvatar").textContent="📣";$("fhChatMembersBtn").hidden=!["owner","admin"].includes(c.myRole);$("fhChatMembersBtn").textContent="⚙";$("fhChatMembersBtn").title="مدیریت اعضای کانال";await loadChannelPosts();subscribeChannel();}
async function loadChannelPosts(){const box=$("fhMessageList");box.innerHTML="";const {data,error}=await supabaseClient.from("channel_posts").select("id,channel_id,sender_id,content,attachment_url,attachment_type,edited_at,created_at").eq("channel_id",activeChannel.id).order("created_at",{ascending:true}).limit(200);if(error){box.textContent=error.message;return;}if(!data?.length)box.innerHTML='<p class="fh-chat-placeholder">هنوز پستی در این کانال منتشر نشده است.</p>';else data.forEach(renderMessage);const canPost=["owner","admin"].includes(activeChannel.myRole);$("fhMessageForm").hidden=!canPost;$("fhMessageInput").placeholder="متن پست را بنویس...";}
function subscribeChannel(){if(liveChannel)supabaseClient.removeChannel(liveChannel);liveChannel=supabaseClient.channel("fh-channel-"+activeChannel.id).on("postgres_changes",{event:"*",schema:"public",table:"channel_posts",filter:"channel_id=eq."+activeChannel.id},p=>{if(p.eventType==="INSERT"){renderMessage(p.new);if(p.new.sender_id!==currentUser.id&&"Notification" in window&&Notification.permission==="granted")new Notification("پست جدید در Friends Hub",{body:p.new.content||"یک فایل منتشر شد."});}else if(p.eventType==="UPDATE"){const old=$("fhMessageList").querySelector('[data-message-id="'+p.new.id+'"]');if(old)old.remove();renderMessage(p.new);}else if(p.eventType==="DELETE"){$("fhMessageList").querySelector('[data-message-id="'+p.old.id+'"]')?.remove();}}).subscribe();}
async function sendChannelPost(){const input=$("fhMessageInput"),content=input.value.trim();if(!content||!activeChannel)return;input.disabled=true;try{const {data,error}=await supabaseClient.from("channel_posts").insert({channel_id:activeChannel.id,sender_id:currentUser.id,content}).select().single();if(error)throw error;input.value="";renderMessage(data);}catch(e){toast(e.message,true);}finally{input.disabled=false;}}

async function loadCallHistory(){
 const box=$("fhCallsView");if(!box||!currentUser)return;
 box.innerHTML='<div class="fh-list-tools"><span>تماس‌های اخیر</span></div><div class="fh-items-list"><div class="fh-loading">در حال بارگذاری تماس‌ها...</div></div>';
 const list=box.querySelector(".fh-items-list");
 try{
  const {data,error}=await supabaseClient.from("call_history").select("id,caller_id,receiver_id,mode,status,started_at,ended_at").or("caller_id.eq."+currentUser.id+",receiver_id.eq."+currentUser.id).order("created_at",{ascending:false}).limit(50);
  if(error)throw error;
  if(!data?.length){list.innerHTML='<div class="fh-empty-state"><div class="fh-empty-art">☎</div><h2>هنوز تماسی نداری</h2><p>تماس‌های صوتی و تصویری بعد از اولین تماس اینجا نمایش داده می‌شوند.</p></div>';return;}
  const ids=[...new Set(data.flatMap(x=>[x.caller_id,x.receiver_id]).filter(x=>x!==currentUser.id))];
  const {data:people,error:peopleError}=await supabaseClient.from("profiles").select("id,display_name,avatar_url").in("id",ids);
  if(peopleError)throw peopleError;
  const byId=new Map((people||[]).map(x=>[x.id,x]));
  list.innerHTML=data.map(call=>{
   const outgoing=call.caller_id===currentUser.id,peer=byId.get(outgoing?call.receiver_id:call.caller_id);
   const state={completed:"برقرار شد",missed:"بی‌پاسخ",rejected:"ردشده",cancelled:"لغوشده"}[call.status]||"تماس";
   const icon=call.status==="missed"||call.status==="rejected"?"↙":outgoing?"↗":"↙";
   const label=(call.mode==="video"?"تماس تصویری":"تماس صوتی")+" · "+state;
   return '<article class="fh-conversation-item"><span class="fh-item-avatar">'+(call.mode==="video"?"🎥":"☎")+'</span><span class="fh-item-copy"><strong>'+esc(peer?.display_name||"کاربر")+'</strong><small>'+esc(label)+'</small></span><span class="fh-item-time">'+new Date(call.started_at).toLocaleString("fa-IR",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})+'</span></article>';
  }).join("");
 }catch(e){list.innerHTML='<p class="fh-error">تاریخچه تماس بارگذاری نشد: '+esc(e.message)+'</p>';}
}

async function manageCurrentMembers(){
 if(!activeConversation&&!activeChannel)return;
 const isChannel=activeMode==="channel",id=isChannel?activeChannel.id:activeConversation.id;
 const owner=isChannel?activeChannel.myRole==="owner":activeConversation.myRole==="owner";
 const choices=owner?"add=افزودن، promote=ارتقای مدیر، demote=عزل مدیر، remove=حذف عضو":"add=افزودن، remove=حذف عضو";
 const action=prompt("مدیریت "+(isChannel?"کانال":"گروه")+"\n"+choices+"\n\nیکی از عبارت‌ها را وارد کن: add / "+(owner?"promote / demote / ":"")+"remove","add");
 if(!action)return;
 const allowed=owner?["add","promote","demote","remove"]:["add","remove"];
 if(!allowed.includes(action.trim())){toast("عملیات معتبر نیست.",true);return;}
 if(isChannel){
  const phone=prompt("شماره موبایل عضو را وارد کن:");if(!phone)return;
  const {error}=await supabaseClient.rpc("manage_channel_member_by_phone",{p_channel_id:id,p_phone:phone.trim(),p_action:action.trim()});
  if(error){toast(error.message,true);return;}
  toast("مدیریت اعضای کانال انجام شد.");await loadChannels();return;
 }
 const query=prompt("نام کاربری یا شماره نمایشی عضو را وارد کن:");
 if(!query)return;
 try{
  const {data,error}=await supabaseClient.rpc("search_user_directory",{p_query:query.trim()});
  if(error)throw error;
  if(!data?.length)throw new Error("کاربری با این مشخصات پیدا نشد.");
  const options=data.map((p,i)=>(i+1)+". "+(p.display_name||p.username)+" (@"+(p.username||"")+")").join("\n");
  const picked=prompt("شماره کاربر موردنظر را وارد کن:\n"+options,"1");
  if(!picked)return;
  const person=data[Number(picked)-1];if(!person)throw new Error("انتخاب معتبر نیست.");
  const result=await supabaseClient.rpc("manage_conversation_member_by_user",{p_conversation_id:id,p_user_id:person.user_id,p_action:action.trim()});
  if(result.error)throw result.error;
  toast(({add:"عضو اضافه شد.",promote:"عضو به مدیر ارتقا یافت.",demote:"دسترسی مدیریت برداشته شد.",remove:"عضو حذف شد."})[action.trim()]);
  await loadConversations();
 }catch(e){toast(e.message||"مدیریت اعضا انجام نشد.",true);}
}
async function loadDiscoverability(){const {data,error}=await supabaseClient.from("profiles").select("discoverable_by_phone").eq("id",currentUser.id).single();if(error){toast(error.message,true);return;}$("fhDiscoverableToggle").checked=data.discoverable_by_phone!==false;}
async function setDiscoverability(enabled){const {error}=await supabaseClient.from("profiles").update({discoverable_by_phone:enabled}).eq("id",currentUser.id);if(error){toast(error.message,true);$("fhDiscoverableToggle").checked=!enabled;}else toast(enabled?"پیدا شدن با شماره فعال شد.":"پیدا شدن با شماره غیرفعال شد.");}
function backToList(){if(liveChannel)supabaseClient.removeChannel(liveChannel);liveChannel=null;activeConversation=null;activeChannel=null;activeMode=null;document.querySelector(".fh-page-heading").hidden=false;if(bottomView==="chats"){if(listTab==="channels"){setListTab("channels");}else{showSection("fhListView");$("fhSectionTabs").hidden=false;loadConversations();}}else updateBottom("chats");}
window.addEventListener("fh:session-changed",boot);
window.addEventListener("fh:open-action",e=>openAction(e.detail.kind));
window.addEventListener("fh:submit-action",submitAction);
window.addEventListener("fh:send-message",()=>activeMode==="channel"?sendChannelPost():sendMessage());
window.addEventListener("fh:send-attachment",sendAttachment);
window.addEventListener("fh:toggle-recording",toggleAudioRecording);
window.addEventListener("fh:back-to-list",backToList);
window.addEventListener("fh:add-group-member",manageCurrentMembers);
window.addEventListener("fh:manage-members",manageCurrentMembers);
window.addEventListener("fh:bottom-view",e=>updateBottom(e.detail.view));
window.addEventListener("fh:list-tab",e=>setListTab(e.detail.tab));
window.addEventListener("fh:discoverability",e=>setDiscoverability(e.detail.enabled));
window.addEventListener("fh:call-history-updated",()=>{if(bottomView==="calls")loadCallHistory();});
window.addEventListener("fh:show-auth",()=>{reset();});
if(document.readyState!=="loading"&&currentUser)setTimeout(boot,0);
})();