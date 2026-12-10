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
    <input id="fhName" list="fhMemberNames" placeholder="نام عضو (دقیقاً مطابق فهرست)" style="padding:12px;margin:4px;width:min(100%,320px);box-sizing:border-box">
    <datalist id="fhMemberNames"></datalist>
    <input id="fhEmail" type="email" placeholder="ایمیل (فقط برای ثبت‌نام اولیه)" hidden style="padding:12px;margin:4px;width:min(100%,320px);box-sizing:border-box">
    <input id="fhPassword" type="password" placeholder="رمز عبور" autocomplete="current-password" style="padding:12px;margin:4px;width:min(100%,320px);box-sizing:border-box">
    <small style="display:block;color:#d9c987;margin:6px 4px">برای ورود فقط نام عضو و رمز عبور لازم است. ایمیل فقط یک‌بار هنگام ساخت یا تکمیل حساب پرسیده می‌شود.</small>
    <br>
    <button id="fhLogin" type="button">ورود</button>
    <button id="fhSignup" type="button">ثبت‌نام / تکمیل حساب</button>
    <button id="fhLogout" type="button" hidden>خروج</button>
    <p id="fhStatus"></p>
  `;

  const main=document.querySelector("main")||document.body;
  main.prepend(panel);

  panel.querySelectorAll("button").forEach(button=>{
    button.style.cssText="padding:10px 18px;margin:4px;border:0;border-radius:9px;background:#d6b85c;color:#152039;font-weight:bold";
  });

  byId("fhLogin").addEventListener("click",()=>{
    byId("fhEmail").hidden=true;
    login();
  });
  byId("fhSignup").addEventListener("click",()=>{
    const email=byId("fhEmail");
    if(email.hidden){
      email.hidden=false;
      email.focus();
      setStatus("برای ثبت‌نام یا تکمیل حساب، ایمیل فقط یک‌بار لازم است؛ ورودهای بعدی با نام و رمز انجام می‌شود.");
      return;
    }
    signup();
  });
  byId("fhLogout").addEventListener("click",logout);
}

function getAuthFields(){
  return {
    name:byId("fhName").value.trim(),
    email:byId("fhEmail").value.trim().toLowerCase(),
    password:byId("fhPassword").value
  };
}

function validatePassword(password){
  if(!password)throw new Error("رمز عبور را وارد کن.");
  if(password.length<6)throw new Error("رمز عبور باید حداقل ۶ نویسه باشد.");
}
function readableAuthError(error){
  const message=String(error?.message||"");
  if(error?.code==="23505"||message.includes("profiles_display_name_unique_idx")){
    return "این نام قبلاً برای یک حساب ثبت شده است. از گزینه ورود استفاده کن.";
  }
  if(error?.code==="P0001"||message.includes("نام نمایشی")){
    return "نام نمایشی معتبر نیست یا قبلاً ثبت شده است. نام را دقیقاً از فهرست اعضا انتخاب کن.";
  }
  return message||"عملیات انجام نشد؛ دوباره تلاش کن.";
}

async function callMemberAuth(action,fields){
  const response=await fetch(SUPABASE_URL+"/functions/v1/member-auth",{
    method:"POST",
    headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY},
    body:JSON.stringify({action,...fields})
  });
  let result={};
  try{result=await response.json();}catch(_){}
  if(!response.ok||result.error){
    const error=new Error(result.error||"عملیات ورود انجام نشد.");
    error.code=result.code||"";
    throw error;
  }
  if(!result.access_token||!result.refresh_token)throw new Error("پاسخ ورود از سرور کامل نبود.");
  const {error}=await supabaseClient.auth.setSession({
    access_token:result.access_token,
    refresh_token:result.refresh_token
  });
  if(error)throw error;
  return result;
}

function normalizeMemberName(name){
  return String(name||"")
    .normalize("NFKC")
    .replace(/[يى]/g,"ی")
    .replace(/ك/g,"ک")
    .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
    .replace(/\s+/g," ")
    .trim();
}

async function findRegisteredMemberName(inputName){
  const normalized=normalizeMemberName(inputName);
  if(!normalized)throw new Error("نام نمایشی را وارد کن.");

  const {data,error}=await supabaseClient
    .from("members")
    .select("name");

  if(error)throw error;

  const match=(data||[]).find(member=>
    normalizeMemberName(member.name)===normalized
  );

  if(!match){
    throw new Error("این نام در فهرست اعضای ثبت‌شده Friends Hub پیدا نشد.");
  }

  return match.name;
}

async function signup(){
  try{
    const fields=getAuthFields();
    validatePassword(fields.password);
    if(!fields.email)throw new Error("برای ثبت‌نام اولیه، ایمیل را وارد کن.");
    const registeredName=await findRegisteredMemberName(fields.name);

    setStatus("در حال تکمیل حساب...");
    try{
      await callMemberAuth("link",{
        name:registeredName,email:fields.email,password:fields.password
      });
      const {data}=await supabaseClient.auth.getUser();
      await ensureProfile(data.user,registeredName);
      byId("fhEmail").hidden=true;
      await refreshSession();
      setStatus("حساب با موفقیت تکمیل شد. از این به بعد فقط با نام و رمز وارد می‌شوی.");
      return;
    }catch(linkError){
      if(linkError.code!=="NO_ACCOUNT")throw linkError;
    }

    setStatus("در حال ساخت حساب جدید...");
    const {data,error}=await supabaseClient.auth.signUp({
      email:fields.email,
      password:fields.password
    });
    if(error)throw error;
    if(!data.session){
      setStatus("حساب ساخته شد. ایمیل را تأیید کن؛ سپس یک‌بار از همین بخش «ثبت‌نام / تکمیل حساب» استفاده کن تا نامت به حساب وصل شود.");
      return;
    }
    await ensureProfile(data.user,registeredName);
    byId("fhEmail").hidden=true;
    await refreshSession();
    setStatus("ثبت‌نام موفق بود.");
  }catch(error){
    setStatus(readableAuthError(error),true);
  }
}

async function login(){
  try{
    const fields=getAuthFields();
    if(!fields.name)throw new Error("نامت را از فهرست اعضا وارد کن.");
    validatePassword(fields.password);
    setStatus("در حال ورود با نام عضو...");
    await callMemberAuth("login",{name:fields.name,password:fields.password});
    await refreshSession();
    setStatus("با موفقیت وارد شدی.");
  }catch(error){
    setStatus(readableAuthError(error),true);
  }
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
 byId("fhName").disabled=false;

  if(currentProfile){
    byId("fhName").value=currentProfile.display_name;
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
  const ownerById=currentUser.id===GROUP_OWNER_USER_ID;
  const ownerByRegisteredName=!!currentProfile &&
    normalizeMemberName(currentProfile.display_name)==="آروین";
  return ownerById || ownerByRegisteredName;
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

  const modal=byId("profileModal");
  if(modal){
    ensureProfileCloseButton();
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

function setupGallery(){
  const input=byId("galleryInput");
  const grid=byId("galleryGrid");
  if(!input||!grid)return;

  input.addEventListener("change",()=>{
    [...input.files].forEach(file=>{
      const url=URL.createObjectURL(file);
      const item=document.createElement(
        file.type.startsWith("video/")?"video":"img"
      );

      item.src=url;
      item.controls=file.type.startsWith("video/");
      item.style.cssText="max-width:100%;max-height:220px;border-radius:12px";
      grid.prepend(item);
    });

    input.value="";
  });
}

function setupMusic(){
  const input=byId("musicInput");
  const player=byId("audioPlayer");
  if(!input||!player)return;

  let tracks=[];
  let index=0;

  function playTrack(){
    if(!tracks.length)return;
    player.src=tracks[index].url;
    if(byId("songTitle"))byId("songTitle").textContent=tracks[index].name;
    player.play().catch(()=>{});
  }

  input.addEventListener("change",()=>{
    tracks=[...input.files]
      .filter(f=>f.type.startsWith("audio/"))
      .map(f=>({name:f.name,url:URL.createObjectURL(f)}));

    index=0;
    if(tracks.length)playTrack();
    input.value="";
  });

  if(byId("playBtn")){
    byId("playBtn").onclick=()=>{
      if(player.paused)player.play();
      else player.pause();
    };
  }

  if(byId("nextBtn")){
    byId("nextBtn").onclick=()=>{
      if(tracks.length){
        index=(index+1)%tracks.length;
        playTrack();
      }
    };
  }

  if(byId("prevBtn")){
    byId("prevBtn").onclick=()=>{
      if(tracks.length){
        index=(index-1+tracks.length)%tracks.length;
        playTrack();
      }
    };
  }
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
    await refreshSession();
  }catch(error){
    setStatus("بخش ورود و گفت‌وگو فعلاً به سرور وصل نشد؛ نمایش اعضا همچنان فعال است. "+error.message,true);
  }
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init);
}else{
  init();
}