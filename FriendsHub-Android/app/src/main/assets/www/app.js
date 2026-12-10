// FRIENDS HUB — Online Chat
"use strict";

const SUPABASE_URL = "https://akednqaatzeqjcxmzlcv.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZabQKp46Cge7KLzOiRpU4A_4sTyN_mi";
const GROUP_OWNER_USER_ID = "c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882";

let members = [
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
let membersChannel=null;
let callWindow=null;

function byId(id){return document.getElementById(id);}

let publicChatChannel=null;
let publicChatSeen=new Set();

async function loadPublicChat(){
  const box=byId("publicChatMessages");
  if(!box||!supabaseClient)return;
  if(!currentUser){
    box.innerHTML='<p class="chat-notice">برای دیدن پیام‌ها و شرکت در گفت‌وگو وارد حساب کاربری شو.</p>';
    return;
  }
  box.innerHTML='<p class="chat-notice">در حال بارگذاری پیام‌ها...</p>';
  const {data,error}=await supabaseClient
    .from("public_messages")
    .select("id,sender_id,content,created_at,profiles(display_name)")
    .order("created_at",{ascending:true})
    .limit(100);
  if(error){
    box.innerHTML='<p class="chat-notice">بارگذاری گفت‌وگوی عمومی انجام نشد.</p>';
    setPublicChatStatus(error.message,true);
    return;
  }
  box.innerHTML="";
  publicChatSeen.clear();
  (data||[]).forEach(appendPublicMessage);
  box.scrollTop=box.scrollHeight;
  setPublicChatStatus("گفت‌وگوی زنده اعضای Friends Hub");
  subscribePublicChat();
}
function setPublicChatStatus(message,isError=false){
  const el=byId("publicChatStatus");
  if(el){el.textContent=message;el.style.color=isError?"#ff8c8c":"#969baa";}
}
function appendPublicMessage(message){
  const box=byId("publicChatMessages");
  if(!box||publicChatSeen.has(message.id))return;
  publicChatSeen.add(message.id);
  const notice=box.querySelector(".chat-notice");
  if(notice)notice.remove();
  const item=document.createElement("div");
  item.className="public-chat-message"+(message.sender_id===currentUser?.id?" mine":"");
  const author=document.createElement("strong");
  author.className="public-chat-author";
  author.textContent=message.profiles?.display_name||(message.sender_id===currentUser?.id?currentProfile?.display_name:"عضو گروه");
  const body=document.createElement("div");
  body.textContent=message.content||"";
  const time=document.createElement("small");
  time.className="public-chat-time";
  time.textContent=new Date(message.created_at).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"});
  item.append(author,body,time);
  box.appendChild(item);
  box.scrollTop=box.scrollHeight;
}
function subscribePublicChat(){
  if(publicChatChannel) supabaseClient.removeChannel(publicChatChannel);
  publicChatChannel=supabaseClient.channel("friends-hub-public-room")
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"public_messages"},async payload=>{
      const {data}=await supabaseClient.from("profiles").select("display_name").eq("id",payload.new.sender_id).maybeSingle();
      appendPublicMessage({...payload.new,profiles:data});
    }).subscribe();
}
async function sendPublicMessage(event){
  event.preventDefault();
  if(!currentUser||!currentProfile){
    setPublicChatStatus("برای ارسال پیام ابتدا وارد حساب شو.",true);return;
  }
  const input=byId("publicChatInput");
  const content=input.value.trim();
  if(!content)return;
  const button=byId("publicChatForm").querySelector("button");
  button.disabled=true;
  const {data,error}=await supabaseClient.from("public_messages")
    .insert({sender_id:currentUser.id,content})
    .select("id,sender_id,content,created_at")
    .single();
  button.disabled=false;
  if(error){setPublicChatStatus("ارسال پیام انجام نشد: "+error.message,true);return;}
  input.value="";
  appendPublicMessage({...data,profiles:{display_name:currentProfile.display_name}});
}

function avatarDataUrl(member){
const initials=member.name.trim().split(/\s+/).map(part=>part[0]||"").slice(0,2).join("");
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#252d40"/><circle cx="64" cy="64" r="58" fill="none" stroke="#c6a34a" stroke-width="3"/><text x="64" y="78" text-anchor="middle" font-family="Tahoma,sans-serif" font-size="48" font-weight="700" fill="#e5c76c">${initials}</text></svg>`;
return "data:image/svg+xml;charset=UTF-8,"+encodeURIComponent(svg);
}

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

function createAuthPanel(){
  if(byId("fhAuthPanel"))return;
  const panel=document.createElement("section");
  panel.id="fhAuthPanel";
  panel.dir="rtl";
  panel.style.cssText="max-width:760px;margin:18px auto;padding:18px;border:1px solid rgba(212,175,55,.45);border-radius:16px;background:#101b32;color:#fff;font-family:inherit;box-sizing:border-box";

  panel.innerHTML=`
    <h3 style="color:#e5c76b">ورود اعضای Friends Hub</h3>
    <input id="fhName" list="fhMemberNames" placeholder="نام عضو (از فهرست انتخاب کن)" style="padding:12px;margin:4px;width:min(100%,320px);box-sizing:border-box">
    <datalist id="fhMemberNames"></datalist>
    <input id="fhPassword" type="password" placeholder="رمز عبور (حداقل ۶ نویسه)" autocomplete="current-password" style="padding:12px;margin:4px;width:min(100%,320px);box-sizing:border-box">
    <small style="display:block;color:#d9c987;margin:6px 4px">اولین بار که وارد شوی، همین رمز برای حساب این نام ثبت می‌شود. رمزت را خصوصی نگه دار.</small>
    <br><button id="fhLogin" type="button" disabled>در حال اتصال...</button>
    <button id="fhLogout" type="button" hidden>خروج</button><p id="fhStatus"></p>`;

  const main=document.querySelector("main")||document.body;
  main.prepend(panel);

  panel.querySelectorAll("button").forEach(button=>{
    button.style.cssText="padding:10px 18px;margin:4px;border:0;border-radius:9px;background:#d6b85c;color:#152039;font-weight:bold";
  });

  byId("fhLogin").addEventListener("click",login);
  byId("fhLogout").addEventListener("click",logout);
}

function normalizeMemberName(value){
 return String(value??"").normalize("NFKC")
  .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
  .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
  .replace(/\s+/g," ").trim();
}

function getAuthFields(){
  const nameInput=byId("fhName");
  const passwordInput=byId("fhPassword");
  if(!nameInput||!passwordInput)throw new Error("فرم ورود بارگذاری نشده؛ صفحه را یک‌بار تازه‌سازی کن.");
  return {name:String(nameInput.value||"").trim(),password:String(passwordInput.value||"")};
}
function validatePassword(password){if(!password)throw new Error("رمز عبور را وارد کن.");if(password.length<6)throw new Error("رمز عبور باید حداقل ۶ نویسه باشد.");}
function readableAuthError(error){return String(error?.message||"عملیات انجام نشد؛ دوباره تلاش کن.");}
async function callMemberAuth(action,fields){
 if(!supabaseClient)throw new Error("اتصال به سرور هنوز آماده نیست؛ چند ثانیه صبر کن و دوباره بزن.");
 const {data:{session}}=await supabaseClient.auth.getSession();
 const headers={"Content-Type":"application/json","apikey":SUPABASE_KEY};
 if(session?.access_token)headers.Authorization="Bearer "+session.access_token;
 const response=await fetch(SUPABASE_URL+"/functions/v1/member-auth",{method:"POST",headers,body:JSON.stringify({action,...fields})});
 let result={};try{result=await response.json();}catch(_){}
 if(!response.ok||result.error)throw new Error(result.error||"عملیات انجام نشد.");
 if(action==="login"){
  if(!result.access_token||!result.refresh_token)throw new Error("پاسخ ورود از سرور کامل نبود.");
  const {error}=await supabaseClient.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token});
  if(error)throw error;
 }
 return result;
}
async function findRegisteredMemberName(inputName){
 if(!supabaseClient)throw new Error("اتصال به سرور هنوز آماده نیست؛ چند ثانیه صبر کن و دوباره بزن.");
 const normalized=normalizeMemberName(inputName);
 if(!normalized)throw new Error("نام عضو را از فهرست انتخاب کن.");
 const {data,error}=await supabaseClient.from("members").select("name");
 if(error)throw error;
 const match=(data||[]).find(m=>normalizeMemberName(m.name)===normalized);
 if(!match)throw new Error("این نام در فهرست اعضای ثبت‌شده پیدا نشد.");
 return match.name;
}

async function login(){
 try{
  if(!supabaseClient)throw new Error("هنوز به سرور وصل نشدیم؛ چند ثانیه صبر کن و دوباره تلاش کن.");
  const fields=getAuthFields();validatePassword(fields.password);
  const name=await findRegisteredMemberName(fields.name);
  setStatus("در حال ورود یا ساخت حساب برای اولین بار...");
  const result=await callMemberAuth("login",{name,password:fields.password});
  await refreshSession();
  if(currentUser) await ensureProfile(currentUser,name);
  setStatus(result.new_account?"حساب با موفقیت ساخته شد؛ از این به بعد فقط با همین رمز وارد شو.":"با موفقیت وارد شدی.");
 }catch(error){setStatus(readableAuthError(error),true);}
}

async function ensureProfile(user,name){
  const {data,error}=await supabaseClient
    .from("profiles")
    .upsert({id:user.id,display_name:name},{onConflict:"id"})
    .select()
    .single();

  if(error)throw error;
  currentProfile=data;
}

async function logout(){
  const {error}=await supabaseClient.auth.signOut();
  if(error)setStatus(error.message,true);
  else{
    currentUser=null;
    currentProfile=null;
    activeMember=null;
    if(realtimeChannel)await supabaseClient.removeChannel(realtimeChannel);
    if(publicChatChannel){await supabaseClient.removeChannel(publicChatChannel);publicChatChannel=null;}
    setStatus("از حساب خارج شدی.");
    await refreshSession();
  }
}

async function refreshSession(){
  const {data}=await supabaseClient.auth.getSession();
  currentUser=data.session?.user||null;

  if(currentUser){
    const {data:profile,error:profileError}=await supabaseClient
      .from("profiles")
      .select("id,display_name")
      .eq("id",currentUser.id)
      .maybeSingle();

    currentProfile=profileError?null:profile;
    if(profileError) setStatus("خطای بارگذاری پروفایل: "+profileError.message,true);
  }else{
    currentProfile=null;
  }

  const logoutButton=byId("fhLogout");
  const nameInput=byId("fhName");
  if(logoutButton)logoutButton.hidden=!currentUser;
  if(nameInput)nameInput.disabled=false;

  if(currentProfile&&nameInput){
    nameInput.value=currentProfile.display_name||"";
  }

  renderMembers();
  updateMemberTools();
  // اعضا از دیتابیس اصلی خوانده می‌شوند، حتی پیش از ورود؛ ثبت‌نام فقط نام‌های ثبت‌شده را می‌پذیرد.
  await loadMembers();
  subscribeMembers();
  await loadPublicChat();
}async function loadMembers(){
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("members").select("id,name,role,bio,avatar_url").order("created_at",{ascending:true});
  if(error){setStatus("فهرست اعضای ذخیره‌شده بارگذاری نشد: "+error.message,true);return;}
  if(Array.isArray(data)){
    const savedNames=new Set(data.map(m=>m.name));
    const defaults=members.filter(m=>!savedNames.has(m.name));
    members=[...data.map(m=>({...m,seed:m.name})),...defaults];
    renderMembers();
    const options=byId("fhMemberNames");
    if(options)options.innerHTML=members.map(member=>'<option value="'+escapeHTML(member.name)+'"></option>').join("");
  }
}
function isGroupAdmin(){
  if(!currentUser) return false;
  // شناسهٔ حساب مالک اولویت دارد؛ نام «آروین» فقط مسیر جایگزین برای
  // زمانی است که APK/دیتابیس با شناسهٔ قدیمی مالک ساخته شده باشد.
  return currentUser.id===GROUP_OWNER_USER_ID;
}
function subscribeMembers(){
  if(!supabaseClient || membersChannel)return;
  membersChannel=supabaseClient.channel("friends-hub-members")
    .on("postgres_changes",{event:"*",schema:"public",table:"members"},()=>loadMembers())
    .subscribe();
}
function updateMemberTools(){
  const tools=byId("memberAdminTools");
  if(tools)tools.hidden=!isGroupAdmin();
}
function openAddMember(){
  if(!isGroupAdmin()){setStatus("فقط مدیر گروه می‌تواند عضو اضافه کند.",true);return;}
  const modal=byId("addMemberModal");
  if(modal){modal.hidden=false;modal.classList.add("show");modal.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");}
}
async function saveNewMember(event){
  event.preventDefault();
  if(!isGroupAdmin()){setStatus("دسترسی افزودن عضو نداری.",true);return;}
  const name=byId("newMemberName").value.trim();
  const role=byId("newMemberRole").value.trim()||"عضو گروه";
  const bio=byId("newMemberBio").value.trim();
  const file=byId("newMemberAvatar").files?.[0];
  if(!name){setStatus("نام عضو را وارد کن.",true);return;}
  let avatar_url=null;
  if(file){
    if(file.size>2*1024*1024){setStatus("حجم تصویر باید کمتر از ۲ مگابایت باشد.",true);return;}
    avatar_url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
  }
  const {data,error}=await supabaseClient.from("members").insert({name,role,bio,avatar_url,created_by:currentUser.id}).select("id,name,role,bio,avatar_url").single();
  if(error){setStatus("ثبت عضو انجام نشد: "+error.message,true);return;}
  // رکورد در Supabase ذخیره شده؛ فهرست را دوباره از سرور می‌خوانیم تا همه دستگاه‌ها یکسان باشند.
  await loadMembers();
  byId("addMemberForm").reset();
  closeModal("addMember");
  setStatus("عضو جدید با موفقیت اضافه شد.");
}
function renderMembers(){
  const grid=byId("membersGrid");
  if(!grid)return;

  grid.innerHTML=members.map(member=>`
    <button type="button" class="member-card" data-member="${escapeHTML(member.name)}" aria-label="نمایش پروفایل ${escapeHTML(member.name)}">
      <img class="member-avatar" src="${member.avatar_url||avatarDataUrl(member)}"
      alt="تصویر نمایه ${escapeHTML(member.name)}" loading="lazy">
      <h3>${escapeHTML(member.name)}</h3>
      <p>${escapeHTML(member.role)}</p>
    </button>
  `).join("");

  updateMemberTools();
  const count=byId("memberCount");if(count)count.textContent=String(members.length);
  grid.querySelectorAll("[data-member]").forEach(card=>{
    card.addEventListener("click",()=>{
      openMember(card.dataset.member);
    });
  });
}

function ensureProfileCloseButton(){
  const modal=byId("profileModal");
  if(!modal)return;
  let button=byId("profileCloseFixed");
  if(!button){
    button=document.createElement("button");
    button.id="profileCloseFixed";
    button.type="button";
    button.className="close-button";
    button.textContent="×";
    button.setAttribute("aria-label","بستن پروفایل");
    button.addEventListener("click",()=>closeModal("profile"));
    modal.appendChild(button);
  }
  // دکمه بیرون از کارتِ اسکرول‌شونده و ثابت روی صفحه می‌ماند؛
  // بنابراین محتوای پروفایل یا نوار بالای برنامه نمی‌تواند آن را بپوشاند.
  Object.assign(button.style,{
    position:"fixed",
    top:"max(12px, env(safe-area-inset-top))",
    right:"max(12px, env(safe-area-inset-right))",
    left:"auto",
    zIndex:"2005",
    width:"48px",
    height:"48px",
    display:"grid",
    placeItems:"center",
    padding:"0",
    border:"2px solid #e5c76c",
    borderRadius:"14px",
    background:"#171c29",
    color:"#ffffff",
    fontSize:"34px",
    lineHeight:"1",
    opacity:"1",
    visibility:"visible",
    pointerEvents:"auto",
    boxShadow:"0 4px 18px rgba(0,0,0,.65)"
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
    avatar.src=member.avatar_url||avatarDataUrl(member);
    avatar.alt="تصویر نمایه "+member.name;
    avatarBox.appendChild(avatar);
  }

  if(byId("profileName"))byId("profileName").textContent=member.name;
  if(byId("profileRole"))byId("profileRole").textContent=member.role;
  if(byId("profileBio"))byId("profileBio").textContent=member.bio;
  const deleteBtn=byId("deleteMemberBtn");if(deleteBtn){deleteBtn.hidden=!isGroupAdmin()||member.name==="آروین";deleteBtn.onclick=()=>deleteMemberAccount(member.name);}

  const modal=byId("profileModal");
  if(modal){
    ensureProfileCloseButton();
    modal.hidden=false;
    modal.classList.add("show");
    modal.setAttribute("aria-hidden","false");
    document.body.classList.add("modal-open");
  }
}

async function deleteMemberAccount(name){
 if(!isGroupAdmin()){setStatus("فقط مدیر اصلی می‌تواند عضو حذف کند.",true);return;}
 if(!confirm("عضو «"+name+"» و حساب کاربری‌اش برای همیشه حذف شوند؟"))return;
 try{
  const result=await callMemberAuth("delete",{name});
  if(!result.success)throw new Error("حذف عضو انجام نشد.");
  await loadMembers();closeModal("profile");setStatus("عضو و حساب کاربری‌اش حذف شدند.");
 }catch(error){setStatus(error.message||"حذف عضو انجام نشد.",true);}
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
}async function startCall(mode){
  if(!currentUser||!currentProfile){
    setStatus("برای تماس، ابتدا وارد حساب خودت شو.",true);
    return;
  }
  if(!activeMember){
    setStatus("ابتدا یک عضو را انتخاب کن.",true);
    return;
  }
  if(activeMember.name===currentProfile.display_name){
    setStatus("نمی‌توانی با خودت تماس بگیری.",true);
    return;
  }

  try{
    let recipientId=activeMember.profileId;
    if(!recipientId){
      const {data,error}=await supabaseClient
        .from("profiles")
        .select("id,display_name")
        .eq("display_name",activeMember.name)
        .maybeSingle();
      if(error)throw error;
      if(!data)throw new Error(activeMember.name+" هنوز حساب نساخته است.");
      recipientId=data.id;
      activeMember.profileId=recipientId;
    }

    // شناسه اتاق برای هر دو عضو یکسان و از شناسه حساب‌ها ساخته می‌شود.
    const pair=[currentUser.id,recipientId].sort().join(":");
    let hash=2166136261;
    for(let i=0;i<pair.length;i++){
      hash^=pair.charCodeAt(i);
      hash=Math.imul(hash,16777619);
    }
    const room="FriendsHub-"+(hash>>>0).toString(36);
    const config=mode==="audio"
      ? "#config.startWithVideoMuted=true&config.startWithAudioMuted=false&config.prejoinPageEnabled=true"
      : "#config.startWithVideoMuted=false&config.startWithAudioMuted=false&config.prejoinPageEnabled=true";
    setStatus("در حال باز کردن اتاق تماس با "+activeMember.name+"...");
    window.location.href="https://meet.jit.si/"+room+config;
    setStatus("اتاق تماس با "+activeMember.name+" باز شد. او هم باید از همین دکمه تماس وارد شود.");
  }catch(error){
    setStatus(error.message||"شروع تماس ممکن نشد.",true);
  }
}

const MEDIA_BUCKET="friends-hub-media";
const MEDIA_MAX_BYTES=100*1024*1024;
const gallerySeen=new Set();

function setMediaStatus(id,message,isError=false){
  const el=byId(id);
  if(el){el.textContent=message;el.style.color=isError?"#ff8c8c":"#b9d8c2";}
}

function mediaTypeFor(file){
  if(file.type.startsWith("image/"))return "image";
  if(file.type.startsWith("video/"))return "video";
  if(file.type.startsWith("audio/"))return "audio";
  return null;
}

function appendGalleryMedia(media){
  const grid=byId("galleryGrid");
  if(!grid||!media?.id||gallerySeen.has(media.id))return;
  gallerySeen.add(media.id);
  const card=document.createElement("figure");
  card.className="gallery-item";
  card.style.cssText="margin:0;min-width:0;display:flex;flex-direction:column;gap:8px;padding:8px;border:1px solid rgba(212,175,55,.2);border-radius:14px;background:#111b2d";
  let element;
  if(media.media_type==="video"){
    element=document.createElement("video");
    element.controls=true;
    element.playsInline=true;
    element.preload="metadata";
  }else{
    element=document.createElement("img");
    element.alt=media.name||"خاطره گروه";
    element.loading="lazy";
  }
  element.src=media.public_url;
  element.style.cssText="display:block;width:100%;max-height:260px;object-fit:contain;border-radius:10px;background:#080e1a";
  const caption=document.createElement("figcaption");
  caption.textContent=media.name||"خاطره گروه";
  caption.style.cssText="font-size:12px;color:#d9c987;overflow-wrap:anywhere";
  card.append(element,caption);
  grid.prepend(card);
  const empty=byId("galleryEmpty");
  if(empty)empty.hidden=true;
}

let musicTracks=[];
let musicIndex=0;
function renderPlaylist(){
  const list=byId("playlist");
  if(!list)return;
  list.innerHTML="";
  musicTracks.forEach((track,index)=>{
    const li=document.createElement("li");
    const button=document.createElement("button");
    button.type="button";
    button.textContent=(index===musicIndex?"▶ ":"♫ ")+track.name;
    button.addEventListener("click",()=>{musicIndex=index;playMusicTrack();renderPlaylist();});
    li.append(button);
    list.append(li);
  });
}
function playMusicTrack(autoplay=true){
  if(!musicTracks.length)return;
  const player=byId("audioPlayer");
  if(!player)return;
  const track=musicTracks[musicIndex];
  player.src=track.public_url;
  if(byId("songTitle"))byId("songTitle").textContent=track.name;
  if(autoplay)player.play().catch(()=>setMediaStatus("musicStatus","برای پخش آهنگ، دکمه پخش را بزن."));
  renderPlaylist();
}

async function loadSavedMedia(){
  if(!supabaseClient)return;
  setMediaStatus("galleryStatus","در حال بارگذاری خاطره‌های ذخیره‌شده...");
  const {data,error}=await supabaseClient.from("gallery_media")
    .select("id,name,public_url,media_type,mime_type,size_bytes,created_at")
    .order("created_at",{ascending:true}).limit(300);
  if(error){
    setMediaStatus("galleryStatus","بارگذاری رسانه‌ها انجام نشد: "+error.message,true);
    return;
  }
  gallerySeen.clear();
  const grid=byId("galleryGrid");
  if(grid)grid.innerHTML="";
  musicTracks=[];
  (data||[]).forEach(media=>{
    if(media.media_type==="audio")musicTracks.push(media);
    else appendGalleryMedia(media);
  });
  const empty=byId("galleryEmpty");
  if(empty)empty.hidden=gallerySeen.size>0;
  musicIndex=0;
  if(musicTracks.length)playMusicTrack(false);
  else if(byId("songTitle"))byId("songTitle").textContent="هنوز آهنگی انتخاب نشده";
  renderPlaylist();
  setMediaStatus("galleryStatus",(data||[]).length+" فایل ذخیره‌شده در فضای مشترک گروه");
  setMediaStatus("musicStatus",musicTracks.length?musicTracks.length+" آهنگ ذخیره‌شده":"هنوز آهنگی ذخیره نشده");
}

async function uploadSharedMedia(file){
  if(!currentUser){
    throw new Error("برای افزودن عکس، فیلم یا آهنگ ابتدا وارد حساب کاربری شو.");
  }
  const mediaType=mediaTypeFor(file);
  if(!mediaType)throw new Error("فقط عکس، ویدئو یا فایل صوتی قابل افزودن است.");
  if(file.size>MEDIA_MAX_BYTES)throw new Error("حجم هر فایل باید حداکثر ۱۰۰ مگابایت باشد.");
  if(!file.size)throw new Error("فایل انتخاب‌شده خالی است.");
  const safeName=(file.name||"media").replace(/[^a-zA-Z0-9._-]+/g,"_").slice(-100)||"media";
  const random=window.crypto?.randomUUID?window.crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2);
  const path=currentUser.id+"/"+random+"-"+safeName;
  const {error:uploadError}=await supabaseClient.storage.from(MEDIA_BUCKET).upload(path,file,{
    cacheControl:"3600",upsert:false,contentType:file.type||"application/octet-stream"
  });
  if(uploadError)throw uploadError;
  const {data:publicData}=supabaseClient.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  const record={
    name:file.name||safeName,
    file_path:path,
    public_url:publicData.publicUrl,
    media_type:mediaType,
    mime_type:file.type||"application/octet-stream",
    size_bytes:file.size,
    uploaded_by:currentUser.id
  };
  const {data,error}=await supabaseClient.from("gallery_media").insert(record)
    .select("id,name,public_url,media_type,mime_type,size_bytes,created_at").single();
  if(error)throw new Error("فایل آپلود شد اما ثبت آن در گالری انجام نشد: "+error.message);
  if(mediaType==="audio"){
    musicTracks.push(data);
    musicTracks.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
    musicIndex=musicTracks.findIndex(track=>track.id===data.id);
    playMusicTrack(false);
    setMediaStatus("musicStatus","آهنگ با موفقیت در فضای مشترک ذخیره شد.");
  }else{
    appendGalleryMedia(data);
    setMediaStatus("galleryStatus","فایل با موفقیت در گالری مشترک ذخیره شد.");
  }
}

function setupGallery(){
  const input=byId("galleryInput");
  if(!input)return;
  input.addEventListener("change",async()=>{
    const files=[...input.files];
    if(!files.length)return;
    for(let i=0;i<files.length;i++){
      setMediaStatus("galleryStatus","در حال ذخیره فایل "+(i+1)+" از "+files.length+"...");
      try{await uploadSharedMedia(files[i]);}
      catch(error){setMediaStatus("galleryStatus",error.message||"ذخیره فایل انجام نشد.",true);}
    }
    input.value="";
  });
}

function setupMusic(){
  const input=byId("musicInput");
  const player=byId("audioPlayer");
  if(!player)return;
  if(input)input.addEventListener("change",async()=>{
    const files=[...input.files].filter(file=>file.type.startsWith("audio/"));
    if(!files.length){setMediaStatus("musicStatus","فایل صوتی معتبری انتخاب نشده است.",true);input.value="";return;}
    for(let i=0;i<files.length;i++){
      setMediaStatus("musicStatus","در حال ذخیره آهنگ "+(i+1)+" از "+files.length+"...");
      try{await uploadSharedMedia(files[i]);}
      catch(error){setMediaStatus("musicStatus",error.message||"ذخیره آهنگ انجام نشد.",true);}
    }
    input.value="";
  });
  if(byId("playBtn"))byId("playBtn").onclick=()=>{
    if(!musicTracks.length){setMediaStatus("musicStatus","اول یک آهنگ اضافه کن.");return;}
    if(player.paused)player.play().catch(()=>setMediaStatus("musicStatus","پخش خودکار مسدود است؛ دوباره پخش را بزن."));
    else player.pause();
  };
  if(byId("nextBtn"))byId("nextBtn").onclick=()=>{
    if(musicTracks.length){musicIndex=(musicIndex+1)%musicTracks.length;playMusicTrack();renderPlaylist();}
  };
  if(byId("prevBtn"))byId("prevBtn").onclick=()=>{
    if(musicTracks.length){musicIndex=(musicIndex-1+musicTracks.length)%musicTracks.length;playMusicTrack();renderPlaylist();}
  };
  player.addEventListener("ended",()=>{
    if(musicTracks.length){musicIndex=(musicIndex+1)%musicTracks.length;playMusicTrack();}
  });
}

async function init(){
  // اجزای اصلی سایت، مخصوصاً کارت اعضا، نباید به اتصال سوپابیس وابسته باشند.
  createAuthPanel();
  renderMembers();
  setupGallery();
  setupMusic();

  // بستن پنجره‌ها
  document.querySelectorAll("[data-close]").forEach(button=>{
    button.addEventListener("click",()=>{
      closeModal(button.getAttribute("data-close"));
    });
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"){
      closeModal("profile");
      closeModal("chat");
    }
  });

  if(byId("openChatBtn"))byId("openChatBtn").onclick=startChat;
  if(byId("addMemberBtn"))byId("addMemberBtn").onclick=openAddMember;
  if(byId("addMemberForm"))byId("addMemberForm").addEventListener("submit",saveNewMember);
  if(byId("chatForm"))byId("chatForm").addEventListener("submit",sendMessage);
  if(byId("publicChatForm"))byId("publicChatForm").addEventListener("submit",sendPublicMessage);
  if(byId("voiceCallBtn"))byId("voiceCallBtn").onclick=()=>startCall("audio");
  if(byId("videoCallBtn"))byId("videoCallBtn").onclick=()=>startCall("video");
  if(byId("miniGameBtn"))byId("miniGameBtn").onclick=()=>alert("دعوت بازی هنوز فعال نشده است.");

  try{
    await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
    supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
    const loginButton=byId("fhLogin");
    if(loginButton){loginButton.disabled=false;loginButton.textContent="ورود";}
    await refreshSession();
    await loadSavedMedia();
  }catch(error){
    const loginButton=byId("fhLogin");
    if(loginButton){loginButton.disabled=true;loginButton.textContent="اتصال برقرار نشد";}
    setStatus("بخش ورود و گفت‌وگو فعلاً به سرور وصل نشد؛ نمایش اعضا همچنان فعال است. "+error.message,true);
  }
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init);
}else{
  init();
}