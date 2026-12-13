// FRIENDS HUB — Online Chat
"use strict";

const SUPABASE_URL = "https://akednqaatzeqjcxmzlcv.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZabQKp46Cge7KLzOiRpU4A_4sTyN_mi";

const members = [
  {name:"آروین",role:"مالک گروه",bio:"مدیر و سازنده Friends Hub",seed:"Arvin"},
  {name:"ماهِد",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"Mahad"},
  {name:"مهدیرضا",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"MehdiReza"},
  {name:"محمد امین",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"MohammadAmin"},
  {name:"محمد مهدی",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"MohammadMahdi"},
  {name:"ماهان",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"Mahan"},
  {name:"سبحان",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"Sobhan"},
  {name:"عرفان",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"Erfan"},
  {name:"طاها",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"Taha"},
  {name:"مهدی داوود",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"MehdiDavood"},
  {name:"ابراهیم",role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:"Ebrahim"}
];

let supabaseClient=null;
let currentUser=null;
let currentProfile=null;
let activeMember=null;
let realtimeChannel=null;
let callWindow=null;
let mafiaUiReady=false;
let activeMafiaRoomId=localStorage.getItem("fh_active_mafia_room")||null;
let activeMafiaRoom=null;
let mafiaPlayers=[];
let mafiaModeratorName="";
let mafiaChannel=null;
let myMafiaRole=null;

function byId(id){return document.getElementById(id);}

function escapeHTML(value){
  return String(value??"").replace(/[&<>"']/g,ch=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
}

function setStatus(message,isError=false){
  const el=byId("fhStatus");
  if(el){
    el.textContent=message;
    el.style.color=isError?"#ff8c8c":"#b9d8c2";
  }
}

function loadScript(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src=src;
    script.onload=resolve;
    script.onerror=reject;
    document.head.appendChild(script);
  });
}

function renderMemberOptions(){
  const select=byId("fhName");
  if(!select)return;
  const selected=select.value;
  select.innerHTML='<option value="">انتخاب نام از فهرست اعضا</option>'+members.map(member=>
    `<option value="${escapeHTML(member.name)}">${escapeHTML(member.name)}</option>`
  ).join("");
  if(members.some(member=>member.name===selected))select.value=selected;
}

async function loadMemberRoster(){
  const {data,error}=await supabaseClient
    .from("members")
    .select("name,role,bio,seed,avatar_url,created_at")
    .order("created_at",{ascending:true});
  if(error)throw error;
  if(!Array.isArray(data))return;
  members.splice(0,members.length,...data.map(row=>({
    name:row.name,
    role:row.role||"عضو گروه",
    bio:row.bio||"یکی از اعضای Friends Hub",
    seed:row.seed||row.name,
    avatar_url:row.avatar_url||null
  })));
  renderMemberOptions();
  renderMembers();
}

function updateMemberAdminControls(){
  const button=byId("fhAddMemberBtn");
  if(button)button.hidden=currentUser?.id!=="c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882";
}

async function addMemberToServer(){
  if(currentUser?.id!=="c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882"){
    setStatus("فقط مدیر اصلی می‌تواند عضو جدید اضافه کند.",true);
    return;
  }
  const entered=prompt("نام عضو جدید را وارد کن:");
  if(entered===null)return;
  const name=entered.normalize("NFKC").replace(/\s+/g," ").trim();
  if(name.length<2||name.length>40){setStatus("نام باید بین ۲ تا ۴۰ نویسه باشد.",true);return;}
  if(members.some(member=>member.name.toLocaleLowerCase()===name.toLocaleLowerCase())){
    setStatus("این نام از قبل در فهرست اعضا وجود دارد.",true);return;
  }
  const button=byId("fhAddMemberBtn");
  if(button)button.disabled=true;
  setStatus("در حال افزودن عضو به سرور...");
  try{
    const {data,error}=await supabaseClient.from("members").insert({
      name,role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:name,created_by:currentUser.id
    }).select("name,role,bio,seed,avatar_url,created_at").single();
    if(error)throw error;
    members.push({name:data.name,role:data.role||"عضو گروه",bio:data.bio||"یکی از اعضای Friends Hub",seed:data.seed||data.name,avatar_url:data.avatar_url||null});
    renderMemberOptions();
    renderMembers();
    setStatus(`عضو «${data.name}» با موفقیت در سرور ثبت شد.`);
  }catch(error){
    setStatus(error.message||"افزودن عضو انجام نشد.",true);
  }finally{
    if(button)button.disabled=false;
  }
}

function createAuthPanel(){
  if(byId("fhAuthPanel"))return;
  const panel=document.createElement("section");
  panel.id="fhAuthPanel";
  panel.dir="rtl";
  panel.style.cssText="max-width:760px;margin:18px auto;padding:18px;border:1px solid rgba(212,175,55,.45);border-radius:16px;background:#101b32;color:#fff;font-family:inherit;box-sizing:border-box";

  panel.innerHTML=`
    <h3 style="color:#e5c76b">ورود اعضای Friends Hub</h3>
    <label for="fhName" style="display:block;margin:10px 4px 5px">نام نمایشی</label>
    <select id="fhName" style="padding:12px;margin:4px;min-width:220px;max-width:100%">
      <option value="">در حال دریافت فهرست اعضا...</option>
    </select>
    <input id="fhPassword" type="password" minlength="6" maxlength="72" placeholder="رمز عبور" autocomplete="current-password" style="padding:12px;margin:4px">
    <br>
    <button id="fhLogin" type="button">ورود</button>
    <button id="fhLogout" type="button" hidden>خروج</button>
    <p id="fhStatus" aria-live="polite"></p>
  `;

  const main=document.querySelector("main")||document.body;
  main.prepend(panel);

  panel.querySelectorAll("button").forEach(button=>{
    button.style.cssText="padding:10px 18px;margin:4px;border:0;border-radius:9px;background:#d6b85c;color:#152039;font-weight:bold";
  });
  renderMemberOptions();
  byId("fhLogin").addEventListener("click",login);
  byId("fhPassword").addEventListener("keydown",event=>{if(event.key==="Enter")login();});
  byId("fhLogout").addEventListener("click",logout);
}

function getAuthFields(){
  return {
    name:byId("fhName").value,
    password:byId("fhPassword").value
  };
}

function validateCredentials({name,password}){
  if(!name||!members.some(member=>member.name===name))throw new Error("نام نمایشی را از فهرست اعضا انتخاب کن.");
  if(!password||password.length<6)throw new Error("رمز عبور باید حداقل ۶ نویسه باشد.");
}

async function login(){
  try{
    const fields=getAuthFields();
    validateCredentials(fields);
    setStatus("در حال ورود...");

    const response=await fetch(`${SUPABASE_URL}/functions/v1/member-auth`,{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY},
      body:JSON.stringify({action:"login",name:fields.name,password:fields.password})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||"ورود انجام نشد؛ دوباره تلاش کن.");
    if(!result.access_token||!result.refresh_token)throw new Error("پاسخ ورود از سرور کامل نبود.");

    const {error}=await supabaseClient.auth.setSession({
      access_token:result.access_token,
      refresh_token:result.refresh_token
    });
    if(error)throw error;
    await refreshSession();
    setStatus("با موفقیت وارد شدی.");
  }catch(error){
    setStatus(error.message||"ورود انجام نشد.",true);
  }
}

async function logout(){
  const {error}=await supabaseClient.auth.signOut();
  if(error)setStatus(error.message,true);
  else{
    await endCall(false);
    if(inboxChannel){await supabaseClient.removeChannel(inboxChannel);inboxChannel=null;inboxReadyPromise=null;}
    currentUser=null;
    currentProfile=null;
    activeMember=null;
    if(realtimeChannel)await supabaseClient.removeChannel(realtimeChannel);
    setStatus("از حساب خارج شدی.");
    await refreshSession();
  }
}

async function refreshSession(){
  const {data}=await supabaseClient.auth.getSession();
  currentUser=data.session?.user||null;

  if(currentUser){
    const {data:profile}=await supabaseClient
      .from("profiles")
      .select("id,display_name")
      .eq("id",currentUser.id)
      .maybeSingle();

    currentProfile=profile;
  }else{
    currentProfile=null;
  }

  byId("fhLogout").hidden=!currentUser;
  updateMemberAdminControls();
  if(currentProfile&&byId("fhName"))byId("fhName").value=currentProfile.display_name;
  renderMembers();
  if(mafiaUiReady)renderMafiaAuthState();
  if(currentUser){setupCallInbox().catch(error=>setStatus(error.message,true));loadPublicChat();connectPublicChatRealtime();}
  else {if(inboxChannel){supabaseClient.removeChannel(inboxChannel);inboxChannel=null;inboxReadyPromise=null;}if(publicChatChannel){supabaseClient.removeChannel(publicChatChannel);publicChatChannel=null;}}
}function renderMembers(){
  const grid=byId("membersGrid");
  if(!grid)return;

  grid.innerHTML=members.map(member=>`
    <button type="button" class="member-card" data-member="${escapeHTML(member.name)}" aria-label="نمایش پروفایل ${escapeHTML(member.name)}">
      <img class="member-avatar" src="https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(member.seed)}"
      alt="تصویر نمایه ${escapeHTML(member.name)}" loading="lazy">
      <h3>${escapeHTML(member.name)}</h3>
      <p>${escapeHTML(member.role)}</p>
    </button>
  `).join("");

  grid.querySelectorAll("[data-member]").forEach(card=>{
    card.addEventListener("click",()=>{
      openMember(card.dataset.member);
    });
  });
}

function openMember(name){
  const member=members.find(m=>m.name===name);
  if(!member)return;

  activeMember=member;

  const avatarBox=byId("profileAvatar");
  if(avatarBox){
    avatarBox.innerHTML="";
    const avatar=document.createElement("img");
    avatar.src=`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(member.seed)}`;
    avatar.alt="تصویر نمایه "+member.name;
    avatarBox.appendChild(avatar);
  }

  if(byId("profileName"))byId("profileName").textContent=member.name;
  if(byId("profileRole"))byId("profileRole").textContent=member.role;
  if(byId("profileBio"))byId("profileBio").textContent=member.bio;

  const modal=byId("profileModal");
  if(modal){
    modal.hidden=false;
    modal.classList.add("show");
    modal.setAttribute("aria-hidden","false");
    document.body.classList.add("modal-open");
  }
}

function closeModal(name){
  const modal=byId(name+"Modal");
  if(!modal)return;
  modal.classList.remove("show");
  modal.setAttribute("aria-hidden","true");
  modal.hidden=true;
  if(!document.querySelector(".modal.show"))document.body.classList.remove("modal-open");
}

async function startChat(){
  if(!currentUser||!currentProfile){
    setStatus("اول وارد حساب خودت شو.");
    return;
  }

  if(!activeMember)return;

  if(activeMember.name===currentProfile.display_name){
    setStatus("نمی‌توانی با خودت چت کنی.");
    return;
  }

  const {data:recipient,error}=await supabaseClient
    .from("profiles")
    .select("id,display_name")
    .eq("display_name",activeMember.name)
    .maybeSingle();

  if(error){
    setStatus(error.message,true);
    return;
  }

  if(!recipient){
    setStatus(activeMember.name+" هنوز حساب نساخته است.");
    return;
  }

  const profileModal=byId("profileModal");
  const chatModal=byId("chatModal");
  if(profileModal){
    profileModal.classList.remove("show");
    profileModal.setAttribute("aria-hidden","true");
    profileModal.hidden=true;
  }
  byId("chatTitle").textContent="گفت‌وگو با "+activeMember.name;
  if(chatModal){
    chatModal.hidden=false;
    chatModal.classList.add("show");
    chatModal.setAttribute("aria-hidden","false");
    document.body.classList.add("modal-open");
  }

  activeMember.profileId=recipient.id;

  await loadMessages(recipient.id);

  if(realtimeChannel)
    await supabaseClient.removeChannel(realtimeChannel);

  realtimeChannel=supabaseClient
    .channel("chat-"+currentUser.id+"-"+recipient.id)
    .on("postgres_changes",{
      event:"INSERT",
      schema:"public",
      table:"messages"
    },payload=>{
      const msg=payload.new;

      if(
        (msg.sender_id===currentUser.id&&msg.receiver_id===recipient.id)||
        (msg.sender_id===recipient.id&&msg.receiver_id===currentUser.id)
      ){
        appendMessage(msg);
      }
    })
    .subscribe();
}async function loadMessages(recipientId){
  const box=byId("chatMessages");
  if(!box)return;

  box.innerHTML="";

  const {data,error}=await supabaseClient
    .from("messages")
    .select("*")
    .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${recipientId}),and(sender_id.eq.${recipientId},receiver_id.eq.${currentUser.id})`)
    .order("created_at",{ascending:true})
    .limit(200);

  if(error){
    box.textContent=error.message;
    return;
  }

  (data||[]).forEach(appendMessage);
}

function appendMessage(message){
  const box=byId("chatMessages");
  if(!box)return;
  if(box.querySelector(`[data-message-id="${message.id}"]`))return;

  const mine=message.sender_id===currentUser?.id;
  const item=document.createElement("div");
  item.className="chat-message "+(mine?"mine":"theirs");
  item.dataset.messageId=message.id;

  const content=document.createElement("div");
  content.textContent=message.content||"";
  const time=document.createElement("small");
  time.textContent=new Date(message.created_at).toLocaleString("fa-IR");
  item.append(content,time);
  box.appendChild(item);
  box.scrollTop=box.scrollHeight;
}

async function sendMessage(event){
  event.preventDefault();

  const input=byId("chatInput");
  const content=input.value.trim();

  if(!content||!activeMember?.profileId||!currentUser)return;

  const {data,error}=await supabaseClient
    .from("messages")
    .insert({
      sender_id:currentUser.id,
      receiver_id:activeMember.profileId,
      content:content
    })
    .select()
    .single();

  if(error){
    setStatus(error.message,true);
    return;
  }

  input.value="";
  appendMessage(data);

}

// گفت‌وگوی عمومی: متن، تصویر، ویدئو و پیام صوتی/تصویری ضبط‌شده
let publicChatChannel=null;
let publicRecorder=null;
let publicRecorderStream=null;
let publicRecordedChunks=[];
let publicRecordingKind=null;

function setPublicChatStatus(message,isError=false){
  const el=byId("publicChatStatus");
  if(el){el.textContent=message;el.style.color=isError?"#ff9999":"#c6d9c8";}
}
async function deletePublicChatMessage(messageId,button){
  if(!currentUser||!supabaseClient)return;
  if(!confirm("این پیام برای همه حذف شود؟"))return;
  if(button)button.disabled=true;
  const {error}=await supabaseClient.from("public_messages").delete().eq("id",messageId);
  if(error){
    if(button)button.disabled=false;
    setPublicChatStatus("حذف پیام انجام نشد: "+error.message,true);
    return;
  }
  const box=byId("publicChatMessages");
  box?.querySelector(`[data-public-message="${messageId}"]`)?.remove();
  setPublicChatStatus("پیام حذف شد.");
}
function renderPublicChatMessage(message){
  const box=byId("publicChatMessages");
  if(!box||box.querySelector(`[data-public-message="${message.id}"]`))return;
  const notice=box.querySelector(".chat-notice");if(notice)notice.remove();
  const item=document.createElement("article");
  item.className="chat-message "+(message.sender_id===currentUser?.id?"mine":"theirs");
  item.dataset.publicMessage=message.id;
  const author=document.createElement("strong");
  author.className="public-chat-author";
  author.textContent=message.sender_name||"عضو گروه";
  item.appendChild(author);
  const canDelete = message.sender_id===currentUser?.id || currentUser?.id==="c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882";
  const messageActions=document.createElement("div");
  messageActions.className="public-chat-message-actions";
  if(message.media_type==="audio" && message.media_url){
    const listenBtn=document.createElement("button");
    listenBtn.type="button";
    listenBtn.className="public-chat-listen";
    listenBtn.textContent="▶ گوش دادن";
    listenBtn.setAttribute("aria-label","پخش پیام صوتی");
    listenBtn.addEventListener("click",async()=>{
      const audio=item.querySelector("audio.public-chat-media");
      if(!audio)return;
      if(audio.paused){
        try{await audio.play();listenBtn.textContent="⏸ توقف";}
        catch(e){setPublicChatStatus("پخش صدا انجام نشد؛ از کنترل پخش‌کننده استفاده کن.",true);}
      }else{audio.pause();listenBtn.textContent="▶ ادامه پخش";}
    });
    messageActions.appendChild(listenBtn);
  }
  if(canDelete){
    const deleteBtn=document.createElement("button");
    deleteBtn.type="button";
    deleteBtn.className="public-chat-delete";
    deleteBtn.textContent="حذف پیام";
    deleteBtn.setAttribute("aria-label","حذف این پیام");
    deleteBtn.addEventListener("click",()=>deletePublicChatMessage(message.id,deleteBtn));
    messageActions.appendChild(deleteBtn);
  }
  if(messageActions.childElementCount)item.appendChild(messageActions);
  if(message.content){
    const textNode=document.createElement("div");textNode.textContent=message.content;item.appendChild(textNode);
  }
  if(message.media_url){
    let media;
    if(message.media_type==="image"){
      media=document.createElement("img");media.alt="تصویر ارسال‌شده";media.loading="lazy";
    }else if(message.media_type==="video"){
      media=document.createElement("video");media.controls=true;media.playsInline=true;media.preload="metadata";
    }else{
      media=document.createElement("audio");media.controls=true;media.preload="auto";
      media.addEventListener("ended",()=>{
        const listenBtn=item.querySelector(".public-chat-listen");
        if(listenBtn)listenBtn.textContent="▶ گوش دادن";
      });
      media.addEventListener("pause",()=>{
        const listenBtn=item.querySelector(".public-chat-listen");
        if(listenBtn && media.currentTime>0 && !media.ended)listenBtn.textContent="▶ ادامه پخش";
      });
      media.addEventListener("play",()=>{
        const listenBtn=item.querySelector(".public-chat-listen");
        if(listenBtn)listenBtn.textContent="⏸ توقف";
      });
    }
    media.src=message.media_url;
    media.className="public-chat-media";
    item.appendChild(media);
  }
  const time=document.createElement("small");
  time.textContent=message.created_at?new Date(message.created_at).toLocaleString("fa-IR"):"";
  item.appendChild(time);box.appendChild(item);box.scrollTop=box.scrollHeight;
}
async function loadPublicChat(){
  if(!supabaseClient)return;
  const box=byId("publicChatMessages");if(!box)return;
  const {data,error}=await supabaseClient.from("public_messages")
    .select("*").order("created_at",{ascending:true}).limit(300);
  if(error){setPublicChatStatus("گفت‌وگوی عمومی آماده نیست: "+error.message,true);return;}
  box.innerHTML="";
  if(!data?.length){box.innerHTML='<p class="chat-notice">هنوز پیامی در گفت‌وگوی عمومی نیست. اولین پیام را بفرست!</p>';return;}
  data.forEach(renderPublicChatMessage);
}
function setupPublicChat(){
  const form=byId("publicChatForm");
  if(form)form.addEventListener("submit",sendPublicText);
  const file=byId("publicChatFile");
  if(file)file.addEventListener("change",async()=>{
    const chosen=file.files?.[0];file.value="";
    if(chosen)await sendPublicMedia(chosen,chosen.type.startsWith("image/")?"image":chosen.type.startsWith("video/")?"video":null);
  });
  byId("recordAudioBtn")?.addEventListener("click",()=>startPublicRecording("audio"));
  byId("recordVideoBtn")?.addEventListener("click",()=>startPublicRecording("video"));
  byId("stopRecordBtn")?.addEventListener("click",stopPublicRecording);
}
async function requirePublicChatLogin(){
  if(!currentUser||!currentProfile)throw new Error("برای ارسال پیام، ابتدا وارد حساب Friends Hub شو.");
}
async function insertPublicMessage({content="",media_url=null,media_type=null,file_path=null}){
  const {data,error}=await supabaseClient.from("public_messages").insert({
    sender_id:currentUser.id,sender_name:currentProfile.display_name,
    content,media_url,media_type,file_path
  }).select().single();
  if(error)throw error;
  renderPublicChatMessage(data);
}
async function sendPublicText(event){
  event.preventDefault();
  const input=byId("publicChatInput"),content=input.value.trim();
  if(!content)return;
  try{await requirePublicChatLogin();await insertPublicMessage({content});input.value="";setPublicChatStatus("پیام ارسال شد.");}
  catch(e){setPublicChatStatus(e.message,true);}
}
async function uploadPublicChatFile(file,kind){
  await requirePublicChatLogin();
  if(!kind)throw new Error("فقط عکس یا ویدئو قابل ارسال است.");
  if(file.size>50*1024*1024)throw new Error("حجم فایل باید کمتر از ۵۰ مگابایت باشد.");
  const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8)||"bin";
  const id=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path=`${currentUser.id}/public-chat/${id}.${ext}`;
  const {error:upErr}=await supabaseClient.storage.from(MEDIA_BUCKET)
    .upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false,cacheControl:"3600"});
  if(upErr)throw upErr;
  const {data:{publicUrl}}=supabaseClient.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  try{await insertPublicMessage({media_url:publicUrl,media_type:kind,file_path:path});}
  catch(e){await supabaseClient.storage.from(MEDIA_BUCKET).remove([path]).catch(()=>{});throw e;}
}
async function sendPublicMedia(file,kind){
  try{setPublicChatStatus("در حال بارگذاری فایل...");await uploadPublicChatFile(file,kind);setPublicChatStatus("فایل برای همه اعضا ارسال شد.");}
  catch(e){setPublicChatStatus(e.message||"ارسال فایل انجام نشد.",true);}
}
async function startPublicRecording(kind){
  try{
    await requirePublicChatLogin();
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error("ضبط صدا/تصویر در این مرورگر پشتیبانی نمی‌شود.");
    if(publicRecorder&&publicRecorder.state!=="inactive")throw new Error("یک ضبط در حال انجام است.");
    publicRecordingKind=kind;
    publicRecorderStream=await navigator.mediaDevices.getUserMedia(kind==="audio"
      ?{audio:{echoCancellation:true,noiseSuppression:true},video:false}
      :{audio:true,video:{facingMode:"user"}});
    const options={};
    const preferred=kind==="audio"?["audio/webm;codecs=opus","audio/webm","audio/mp4"]:["video/webm;codecs=vp8,opus","video/webm","video/mp4"];
    const mime=preferred.find(t=>MediaRecorder.isTypeSupported(t));
    if(mime)options.mimeType=mime;
    publicRecordedChunks=[];
    publicRecorder=new MediaRecorder(publicRecorderStream,options);
    publicRecorder.ondataavailable=e=>{if(e.data?.size)publicRecordedChunks.push(e.data);};
    publicRecorder.onerror=()=>setPublicChatStatus("ضبط با خطا مواجه شد.",true);
    publicRecorder.onstop=async()=>{
      try{
        const blob=new Blob(publicRecordedChunks,{type:publicRecorder.mimeType||(kind==="audio"?"audio/webm":"video/webm")});
        if(blob.size>50*1024*1024)throw new Error("حجم ضبط بیش از ۵۰ مگابایت است.");
        const ext=blob.type.includes("mp4")?"mp4":"webm";
        const file=new File([blob],`friends-hub-${kind}-${Date.now()}.${ext}`,{type:blob.type});
        await uploadPublicChatFile(file,kind);
        setPublicChatStatus(kind==="audio"?"پیام صوتی ارسال شد.":"پیام تصویری ارسال شد.");
      }catch(e){setPublicChatStatus(e.message||"ارسال ضبط انجام نشد.",true);}
      finally{publicRecorderStream?.getTracks().forEach(t=>t.stop());publicRecorderStream=null;publicRecorder=null;publicRecordedChunks=[];byId("stopRecordBtn").disabled=true;const preview=byId("publicChatPreview");if(preview){preview.pause();preview.srcObject=null;preview.hidden=true;}}
    };
    if(kind==="video"){
      const preview=byId("publicChatPreview");
      if(preview){preview.srcObject=publicRecorderStream;preview.hidden=false;preview.muted=true;preview.play().catch(()=>{});}
    }
    publicRecorder.start(1000);
    byId("stopRecordBtn").disabled=false;
    setPublicChatStatus(kind==="audio"?"در حال ضبط پیام صوتی...":"در حال ضبط پیام تصویری...");
  }catch(e){publicRecorderStream?.getTracks().forEach(t=>t.stop());publicRecorderStream=null;setPublicChatStatus(e.message,true);}
}
function stopPublicRecording(){
  if(publicRecorder&&publicRecorder.state!=="inactive"){publicRecorder.stop();setPublicChatStatus("در حال آماده‌سازی و ارسال ضبط...");}
}
function connectPublicChatRealtime(){
  if(!supabaseClient||!currentUser)return;
  if(publicChatChannel)supabaseClient.removeChannel(publicChatChannel);
  publicChatChannel=supabaseClient.channel("fh-public-chat")
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"public_messages"},payload=>renderPublicChatMessage(payload.new))
    .on("postgres_changes",{event:"DELETE",schema:"public",table:"public_messages"},payload=>{
      const oldId=payload.old?.id;
      if(oldId!==undefined){byId("publicChatMessages")?.querySelector(`[data-public-message="${oldId}"]`)?.remove();}
    })
    .subscribe();
}
async function startCall(mode){
  try{
    if(!currentUser||!currentProfile){setStatus("برای تماس، ابتدا وارد حساب خودت شو.",true);return;}
    if(!activeMember){setStatus("ابتدا یک عضو را انتخاب کن.",true);return;}
    if(activeMember.name===currentProfile.display_name){setStatus("نمی‌توانی با خودت تماس بگیری.",true);return;}
    if(callSession){setStatus("یک تماس در حال اجراست؛ ابتدا آن را تمام کن.",true);return;}
    const {data:recipient,error}=await supabaseClient.from("profiles").select("id,display_name").eq("display_name",activeMember.name).maybeSingle();
    if(error)throw error;
    if(!recipient)throw new Error(activeMember.name+" هنوز حساب نساخته است.");
    activeMember.profileId=recipient.id;
    await setupCallInbox();
    const pair=[currentUser.id,recipient.id].sort().join(":");
    const room="fh-call:"+pair;
    callSession={role:"caller",mode,remoteId:recipient.id,remoteName:recipient.display_name,room,accepted:false,queuedCandidates:[],offerSent:false};
    await createCallWindow(mode,recipient.display_name);
    await joinPairChannel();
    const sent=await inboxChannel.send({type:"broadcast",event:"call-invite",payload:{from:currentUser.id,fromName:currentProfile.display_name,to:recipient.id,mode,room,createdAt:Date.now()}});
    if(sent!="ok")throw new Error("دعوت تماس ارسال نشد؛ کانال تماس را بررسی کن.");
    callSession.timeout=setTimeout(()=>{if(callSession&&callSession.role==="caller"&&!callSession.accepted){setStatus("پاسخی دریافت نشد؛ تماس پایان یافت.",true);endCall(false);}},45000);
    setStatus("درخواست تماس برای "+recipient.display_name+" ارسال شد؛ منتظر پاسخ هستیم.");
  }catch(error){
    setStatus(error.message||"شروع تماس ممکن نشد.",true);
    await endCall(false);
  }
}

let inboxChannel=null;
let inboxReadyPromise=null;
let pairChannel=null;
let callSession=null;
let pendingInvite=null;
let incomingCallBox=null;

async function getIceServers(){
  const fallback=[{urls:["stun:stun.l.google.com:19302"]}];
  try{
    const {data}=await supabaseClient.auth.getSession();
    const token=data.session?.access_token;
    if(!token)return fallback;
    const response=await fetch(SUPABASE_URL+"/functions/v1/turn-credentials",{
      method:"GET",headers:{"Authorization":"Bearer "+token,"apikey":SUPABASE_KEY}
    });
    if(!response.ok)throw new Error("TURN credentials unavailable: "+response.status);
    const body=await response.json();
    if(!Array.isArray(body.iceServers)||!body.iceServers.length)throw new Error("No ICE servers returned");
    return body.iceServers;
  }catch(error){
    console.warn("Friends Hub TURN config unavailable; using STUN fallback",error);
    setStatus("سرور TURN در دسترس نیست؛ تماس با STUN امتحان می‌شود.",true);
    return fallback;
  }
}

async function setupCallInbox(){
  if(!supabaseClient||!currentUser)return;
  if(inboxChannel&&inboxReadyPromise){await inboxReadyPromise;return;}
  if(inboxChannel)await supabaseClient.removeChannel(inboxChannel);
  inboxChannel=supabaseClient.channel("fh-user:"+currentUser.id,{config:{private:true,broadcast:{self:false}}});
  inboxChannel.on("broadcast",{event:"call-invite"},async({payload})=>{
    if(!payload||payload.to!==currentUser?.id||callSession)return;
    await showIncomingInvite(payload);
  });
  inboxReadyPromise=new Promise((resolve,reject)=>{
    inboxChannel.subscribe(status=>{
      if(status==="SUBSCRIBED")resolve();
      if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")reject(new Error("اتصال کانال دریافت تماس برقرار نشد."));
    });
  });
  try{await inboxReadyPromise;}catch(error){inboxChannel=null;inboxReadyPromise=null;throw error;}
}

async function joinPairChannel(){
  if(!callSession)throw new Error("اطلاعات تماس موجود نیست.");
  if(pairChannel)await supabaseClient.removeChannel(pairChannel);
  pairChannel=supabaseClient.channel(callSession.room,{config:{private:true,broadcast:{self:false}}});
  pairChannel.on("broadcast",{event:"signal"},async({payload})=>{
    try{await handleCallSignal(payload);}catch(error){console.error(error);setStatus("خطای ارتباط تماس: "+error.message,true);}
  });
  await new Promise((resolve,reject)=>{
    pairChannel.subscribe(status=>{
      if(status==="SUBSCRIBED")resolve();
      if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")reject(new Error("اتصال اتاق تماس برقرار نشد."));
    });
  });
}

async function sendCallSignal(type,extra={}){
  if(!pairChannel||!callSession)return;
  const result=await pairChannel.send({type:"broadcast",event:"signal",payload:{type,from:currentUser.id,to:callSession.remoteId,...extra}});
  if(result!=="ok")console.warn("Call signal send result:",result);
}

async function showIncomingInvite(invite){
  if(pendingInvite||callSession)return;
  pendingInvite=invite;
  incomingCallBox=document.createElement("section");
  incomingCallBox.id="fhIncomingCall";
  incomingCallBox.dir="rtl";
  incomingCallBox.style.cssText="position:fixed;inset:0;z-index:10001;background:#000b;display:grid;place-items:center;padding:18px;font-family:inherit";
  incomingCallBox.innerHTML=`<div style="width:min(100%,360px);padding:24px;border-radius:18px;background:#171c29;border:1px solid #c6a34a;color:#fff;text-align:center"><h3 style="color:#e5c76c;margin-bottom:8px">تماس ورودی</h3><p id="fhIncomingText" style="margin-bottom:18px"></p><button id="fhAcceptCall" style="padding:10px 18px;border:0;border-radius:9px;background:#d6b85c;margin:4px;font-weight:bold">پاسخ</button><button id="fhRejectCall" style="padding:10px 18px;border:0;border-radius:9px;background:#41495a;color:#fff;margin:4px">رد تماس</button></div>`;
  byId("fhIncomingText").textContent=(invite.fromName||"یکی از اعضا")+" با شما تماس "+(invite.mode==="video"?"تصویری":"صوتی")+" می‌گیرد.";
  document.body.appendChild(incomingCallBox);
  byId("fhAcceptCall").onclick=acceptIncomingCall;
  byId("fhRejectCall").onclick=rejectIncomingCall;
  try{
    callSession={role:"callee",mode:invite.mode,remoteId:invite.from,remoteName:invite.fromName,room:invite.room,accepted:false,queuedCandidates:[],offer:null};
    await joinPairChannel();
    await sendCallSignal("ready");
  }catch(error){
    setStatus(error.message,true);await endCall(false);
  }
}

async function acceptIncomingCall(){
  if(!pendingInvite||!callSession)return;
  if(incomingCallBox){incomingCallBox.remove();incomingCallBox=null;}
  callSession.accepted=true;
  try{
    await createCallWindow(callSession.mode,callSession.remoteName);
    await startLocalMedia();
    if(callSession.offer)await answerReceivedOffer(callSession.offer);
    setStatus("تماس برقرار می‌شود...");
  }catch(error){setStatus("دسترسی به میکروفون/دوربین ممکن نشد: "+error.message,true);await endCall(true);}
  pendingInvite=null;
}

async function rejectIncomingCall(){
  if(callSession)await sendCallSignal("reject");
  if(incomingCallBox){incomingCallBox.remove();incomingCallBox=null;}
  pendingInvite=null;
  await endCall(false);
  setStatus("تماس رد شد.");
}

async function createCallWindow(mode,remoteName){
  let box=byId("fhCallWindow");
  if(box)box.remove();
  box=document.createElement("section");box.id="fhCallWindow";box.dir="rtl";
  box.style.cssText="position:fixed;inset:0;z-index:10000;background:#0b0f18f5;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;color:#fff;font-family:inherit";
  box.innerHTML=`<div style="width:min(100%,760px);background:#171c29;border:1px solid #c6a34a;border-radius:20px;padding:18px;text-align:center"><h3 id="fhCallTitle" style="color:#e5c76c;margin-bottom:14px"></h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px"><video id="fhRemoteVideo" autoplay playsinline style="width:100%;min-height:180px;max-height:48vh;object-fit:cover;background:#090d15;border-radius:12px"></video><video id="fhLocalVideo" autoplay muted playsinline style="width:100%;min-height:140px;max-height:28vh;object-fit:cover;background:#090d15;border-radius:12px"></video></div><p id="fhCallState" style="color:#bfc4d0;margin:10px 0">در حال اتصال...</p><div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap"><button id="fhMuteBtn" style="padding:10px 15px;border:0;border-radius:9px;background:#30394d;color:#fff">بی‌صدا</button><button id="fhCameraBtn" style="padding:10px 15px;border:0;border-radius:9px;background:#30394d;color:#fff">خاموش‌کردن دوربین</button><button id="fhHangupBtn" style="padding:10px 15px;border:0;border-radius:9px;background:#a53d45;color:#fff">پایان تماس</button></div></div>`;
  document.body.appendChild(box);
  byId("fhCallTitle").textContent=(mode==="video"?"تماس تصویری با ":"تماس صوتی با ")+remoteName;
  if(mode==="audio"){byId("fhRemoteVideo").style.display="none";byId("fhLocalVideo").style.display="none";}
  byId("fhMuteBtn").onclick=toggleMute;
  byId("fhCameraBtn").onclick=toggleCamera;
  byId("fhHangupBtn").onclick=()=>endCall(true);
}

async function startLocalMedia(){
  if(!callSession)return;
  const constraints={audio:true,video:callSession.mode==="video"?{facingMode:"user"}:false};
  callSession.localStream=await navigator.mediaDevices.getUserMedia(constraints);
  byId("fhLocalVideo").srcObject=callSession.localStream;
  if(!callSession.pc){
    const iceServers=await getIceServers();
    callSession.pc=new RTCPeerConnection({iceServers,iceCandidatePoolSize:4});
    callSession.remoteStream=new MediaStream();
    const remote=byId("fhRemoteVideo");if(remote)remote.srcObject=callSession.remoteStream;
    callSession.pc.ontrack=event=>{
      event.streams[0]?.getTracks().forEach(track=>callSession.remoteStream.addTrack(track));
      if(byId("fhCallState"))byId("fhCallState").textContent="تماس متصل است.";
    };
    callSession.pc.onicecandidate=event=>{if(event.candidate)sendCallSignal("candidate",{candidate:event.candidate.toJSON()});};
    callSession.pc.onconnectionstatechange=()=>{
      const state=callSession?.pc?.connectionState;
      if(byId("fhCallState"))byId("fhCallState").textContent=state==="connected"?"تماس متصل است.":state==="connecting"?"در حال برقراری تماس...":state==="failed"?"اتصال ناموفق بود؛ شبکه یا TURN را بررسی کنید.":state==="disconnected"?"ارتباط قطع شده؛ در انتظار اتصال مجدد...":state||"";
    };
    callSession.localStream.getTracks().forEach(track=>callSession.pc.addTrack(track,callSession.localStream));
  }
}

async function handleCallSignal(message){
  if(!callSession||!message||message.from!==callSession.remoteId||message.to!==currentUser.id)return;
  if(message.type==="ready"&&callSession.role==="caller"&&!callSession.offerSent){
    callSession.accepted=true;
    clearTimeout(callSession.timeout);
    await startLocalMedia();
    const offer=await callSession.pc.createOffer();
    await callSession.pc.setLocalDescription(offer);
    callSession.offerSent=true;
    await sendCallSignal("offer",{description:callSession.pc.localDescription});
    if(byId("fhCallState"))byId("fhCallState").textContent="در انتظار پاسخ...";
  }else if(message.type==="offer"&&callSession.role==="callee"){
    callSession.offer=message.description;
    if(callSession.accepted)await answerReceivedOffer(message.description);
  }else if(message.type==="answer"&&callSession.role==="caller"){
    await callSession.pc.setRemoteDescription(new RTCSessionDescription(message.description));
    await flushIceCandidates();
  }else if(message.type==="candidate"){
    const candidate=new RTCIceCandidate(message.candidate);
    if(callSession.pc?.remoteDescription)await callSession.pc.addIceCandidate(candidate);
    else callSession.queuedCandidates.push(candidate);
  }else if(message.type==="reject"){
    setStatus("طرف مقابل تماس را رد کرد.",true);await endCall(false);
  }else if(message.type==="hangup"){
    setStatus("تماس توسط طرف مقابل پایان یافت.");await endCall(false);
  }
}

async function answerReceivedOffer(description){
  if(!callSession?.pc||callSession.answerSent)return;
  await callSession.pc.setRemoteDescription(new RTCSessionDescription(description));
  await flushIceCandidates();
  const answer=await callSession.pc.createAnswer();
  await callSession.pc.setLocalDescription(answer);
  callSession.answerSent=true;
  await sendCallSignal("answer",{description:callSession.pc.localDescription});
  if(byId("fhCallState"))byId("fhCallState").textContent="در حال اتصال...";
}

async function flushIceCandidates(){
  if(!callSession?.pc?.remoteDescription)return;
  const pending=callSession.queuedCandidates.splice(0);
  for(const candidate of pending){try{await callSession.pc.addIceCandidate(candidate);}catch(error){console.warn(error);}}
}

function toggleMute(){
  const tracks=callSession?.localStream?.getAudioTracks()||[];
  if(!tracks.length)return;
  const enabled=!tracks[0].enabled;tracks.forEach(track=>track.enabled=enabled);
  byId("fhMuteBtn").textContent=enabled?"بی‌صدا":"فعال‌کردن صدا";
}
function toggleCamera(){
  const tracks=callSession?.localStream?.getVideoTracks()||[];
  if(!tracks.length)return;
  const enabled=!tracks[0].enabled;tracks.forEach(track=>track.enabled=enabled);
  byId("fhCameraBtn").textContent=enabled?"خاموش‌کردن دوربین":"روشن‌کردن دوربین";
}

async function endCall(notify=true){
  const old=callSession;
  if(old&&notify&&pairChannel){try{await sendCallSignal("hangup");}catch(_){}}
  if(old?.timeout)clearTimeout(old.timeout);
  if(old?.localStream)old.localStream.getTracks().forEach(track=>track.stop());
  if(old?.pc){old.pc.ontrack=null;old.pc.onicecandidate=null;old.pc.close();}
  callSession=null;pendingInvite=null;
  if(pairChannel){await supabaseClient.removeChannel(pairChannel).catch(()=>{});pairChannel=null;}
  if(incomingCallBox){incomingCallBox.remove();incomingCallBox=null;}
  const box=byId("fhCallWindow");if(box)box.remove();
}

const MEDIA_BUCKET="friends-hub-media";
const MAX_MEDIA_BYTES=100*1024*1024;
let savedTracks=[];
let trackIndex=0;

function mediaKind(file){
  if(file.type.startsWith("audio/"))return "audio";
  if(file.type.startsWith("video/"))return "video";
  if(file.type.startsWith("image/"))return "image";
  return null;
}

function renderGalleryItem(media){
  const grid=byId("galleryGrid");
  if(!grid)return;
  if(grid.querySelector(`[data-media-id="${media.id}"]`))return;
  const wrap=document.createElement("div");
  wrap.className="gallery-item";
  wrap.dataset.mediaId=media.id;
  let element;
  if(media.media_type==="video"){
    element=document.createElement("video");
    element.controls=true;
    element.preload="metadata";
    element.playsInline=true;
  }else if(media.media_type==="audio"){
    element=document.createElement("div");
    element.className="gallery-audio";
    element.textContent="🎵 "+media.name;
  }else{
    element=document.createElement("img");
    element.alt=media.name||"خاطره گروه";
    element.loading="lazy";
  }
  if(media.media_type!=="audio")element.src=media.public_url;
  wrap.appendChild(element);
  if(media.media_type==="audio"){
    const audio=document.createElement("audio");
    audio.controls=true;
    audio.preload="none";
    audio.src=media.public_url;
    wrap.appendChild(audio);
  }
  grid.prepend(wrap);
  const empty=byId("galleryEmpty");
  if(empty)empty.hidden=true;
}

function renderPlaylist(){
  const list=byId("playlist");
  if(!list)return;
  list.innerHTML="";
  savedTracks.forEach((track,i)=>{
    const li=document.createElement("li");
    const button=document.createElement("button");
    button.type="button";
    button.textContent=track.name;
    if(i===trackIndex)button.classList.add("active");
    button.addEventListener("click",()=>playSavedTrack(i));
    li.appendChild(button);
    list.appendChild(li);
  });
}

async function uploadMedia(file){
  if(!currentUser){
    setStatus("برای ذخیره دائمی عکس، ویدئو یا آهنگ ابتدا وارد حساب شو.",true);
    return null;
  }
  const kind=mediaKind(file);
  if(!kind)throw new Error("این نوع فایل پشتیبانی نمی‌شود.");
  if(file.size<=0||file.size>MAX_MEDIA_BYTES)
    throw new Error("حجم فایل باید کمتر از ۱۰۰ مگابایت باشد.");

  const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,10)||"bin";
  const uniqueId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path=`${currentUser.id}/${uniqueId}.${ext}`;
  setStatus("در حال بارگذاری و ذخیره دائمی فایل...");

  const {error:uploadError}=await supabaseClient.storage
    .from(MEDIA_BUCKET)
    .upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false,cacheControl:"3600"});
  if(uploadError)throw uploadError;

  const {data:{publicUrl}}=supabaseClient.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  const {data,error}=await supabaseClient.from("gallery_media").insert({
    name:file.name,
    file_path:path,
    public_url:publicUrl,
    media_type:kind,
    mime_type:file.type||null,
    size_bytes:file.size,
    uploaded_by:currentUser.id
  }).select().single();
  if(error){
    // اگر ثبت مشخصات در جدول شکست خورد، فایل بی‌ردپا در Storage باقی نماند.
    await supabaseClient.storage.from(MEDIA_BUCKET).remove([path]).catch(()=>{});
    throw error;
  }
  return data;
}

async function loadSavedMedia(){
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("gallery_media")
    .select("id,name,public_url,media_type,mime_type,size_bytes,created_at")
    .order("created_at",{ascending:true}).limit(300);
  if(error){
    setStatus("فایل‌ها بارگذاری شدند، اما فهرست خاطرات دریافت نشد: "+error.message,true);
    return;
  }
  const grid=byId("galleryGrid");
  if(grid)grid.innerHTML="";
  savedTracks=[];
  (data||[]).forEach(media=>{
    if(media.media_type==="audio")savedTracks.push(media);
    else renderGalleryItem(media);
  });
  trackIndex=0;
  renderPlaylist();
  const empty=byId("galleryEmpty");
  if(empty)empty.hidden=!!(data||[]).some(m=>m.media_type!=="audio");
  if(savedTracks.length){
    const player=byId("audioPlayer");
    if(player&&!player.src){
      player.src=savedTracks[0].public_url;
      if(byId("songTitle"))byId("songTitle").textContent=savedTracks[0].name;