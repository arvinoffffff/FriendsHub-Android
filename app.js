// FRIENDS HUB — Online Chat
// Auth startup and private-chat close controls hardened for the current Android build.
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
let supabaseInitPromise=null;
let loginBusy=false;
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
let sessionWatchTimer=null;
let sessionCheckBusy=false;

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

function fetchWithTimeout(input,init={}){
  const rawUrl=typeof input==="string"?input:(input?.url||"");
  const isStorage=rawUrl.includes("/storage/v1/object/");
  const timeoutMs=isStorage?120000:15000;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  return fetch(input,{...init,signal:controller.signal})
    .catch(error=>{
      if(error?.name==="AbortError")throw new Error(isStorage?"بارگذاری فایل بیش از حد طول کشید؛ اتصال اینترنت را بررسی کن.":"سرور در ۱۵ ثانیه پاسخ نداد؛ اتصال اینترنت یا وضعیت سرور را بررسی کن و دوباره تلاش کن.");
      throw error;
    })
    .finally(()=>clearTimeout(timer));
}

function loadScript(src,timeoutMs=12000){
  return new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src=src;
    script.async=true;
    let settled=false;
    const finish=(error)=>{
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      script.onload=null;
      script.onerror=null;
      if(error){script.remove();reject(error);}
      else resolve();
    };
    const timer=setTimeout(()=>finish(new Error("بارگذاری کتابخانه بیش از حد طول کشید: "+src)),timeoutMs);
    script.onload=()=>finish();
    script.onerror=()=>finish(new Error("فایل کتابخانه در دسترس نیست: "+new URL(src,window.location.href).hostname));
    document.head.appendChild(script);
  });
}

async function loadSupabaseSdk(){
  if(typeof window.supabase?.createClient==="function")return;
  const sources=[
    "./supabase.min.js",
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1",
    "https://unpkg.com/@supabase/supabase-js@2.120.1"
  ];
  const errors=[];
  for(const src of sources){
    try{
      await loadScript(src,15000);
      if(typeof window.supabase?.createClient==="function")return;
      errors.push(src+": فایل بارگذاری شد اما createClient پیدا نشد.");
    }catch(error){
      errors.push(error.message||String(error));
    }
  }
  throw new Error("کتابخانه اتصال Supabase از فایل داخلی و دو CDN بارگذاری نشد. اینترنت را بررسی کن و دوباره تلاش کن. "+errors.join(" | "));
}

async function ensureSupabaseClient(){
  if(supabaseClient?.auth)return supabaseClient;
  if(supabaseInitPromise)return supabaseInitPromise;
  supabaseInitPromise=(async()=>{
    // Prefer the bundled SDK; use two pinned CDN mirrors only as a web-deployment fallback.
    await loadSupabaseSdk();
    const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{global:{fetch:fetchWithTimeout}});
    if(!client?.auth||typeof client.auth.getSession!=="function")throw new Error("ساخت اتصال Supabase کامل نشد.");
    supabaseClient=client;
    return client;
  })();
  try{return await supabaseInitPromise;}
  catch(error){supabaseInitPromise=null;throw error;}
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
  renderAdminMemberOptions();
  renderMembers();
}

function updateMemberAdminControls(){
  const isOwner=currentUser?.id==="c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882";
  const button=byId("fhAddMemberBtn");
  if(button)button.hidden=!isOwner;
  const tools=byId("fhAdminTools");
  if(tools)tools.hidden=!isOwner;
  renderAdminMemberOptions();
}

function renderAdminMemberOptions(){
  const select=byId("fhAdminMember");
  if(!select)return;
  const selected=select.value;
  select.innerHTML='<option value="">انتخاب عضو برای مدیریت</option>'+members
    .filter(member=>member.name!=="آروین")
    .map(member=>`<option value="${escapeHTML(member.name)}">${escapeHTML(member.name)}</option>`).join("");
  if(members.some(member=>member.name===selected))select.value=selected;
}

async function managerFunctionRequest(payload){
  if(!supabaseClient?.auth)throw new Error("اتصال سرور آماده نیست؛ دوباره تلاش کن.");
  const {data:{session}}=await supabaseClient.auth.getSession();
  if(!session?.access_token)throw new Error("نشست مدیر معتبر نیست؛ دوباره وارد شو.");
  const response=await fetch(`${SUPABASE_URL}/functions/v1/member-auth`,{
    method:"POST",
    headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":`Bearer ${session.access_token}`},
    body:JSON.stringify(payload)
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||"عملیات انجام نشد.");
  return result;
}

async function manageMemberAccount(mode){
  if(currentUser?.id!=="c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882"){
    setStatus("فقط مدیر اصلی می‌تواند حساب اعضا را مدیریت کند.",true);return;
  }
  const name=byId("fhAdminMember")?.value;
  const password=byId("fhAdminPassword")?.value||"";
  if(!name){setStatus("ابتدا عضو موردنظر را انتخاب کن.",true);return;}
  if(mode==="set_password"&&password.length<6){setStatus("رمز جدید باید حداقل ۶ نویسه باشد.",true);return;}
  const message=mode==="set_password"
    ? `رمز حساب «${name}» تغییر کند و نشست‌های قبلی‌اش باطل شوند؟`
    : mode==="delete"
      ? `حساب ورود و عضو «${name}» به‌طور کامل حذف شوند؟ این کار برگشت‌پذیر نیست.`
      : `حساب «${name}» از همه دستگاه‌ها خارج شود؟`;
  if(!confirm(message))return;
  const buttons=[byId("fhSetMemberPasswordBtn"),byId("fhKickMemberBtn"),byId("fhDeleteMemberBtn")].filter(Boolean);
  buttons.forEach(button=>button.disabled=true);
  setStatus(mode==="delete"?"در حال حذف کامل عضو و حساب ورود...":"در حال اعمال تغییرات امنیتی...");
  try{
    let result;
    if(mode==="delete"){
      result=await managerFunctionRequest({action:"delete",name});
      if(byId("fhAdminPassword"))byId("fhAdminPassword").value="";
      await loadMemberRoster();
      setStatus(`عضو «${name}» و حساب ورودش با موفقیت حذف شدند.`);
    }else{
      result=await managerFunctionRequest({action:"manage_account",mode,name,password});
      if(byId("fhAdminPassword"))byId("fhAdminPassword").value="";
      setStatus(mode==="set_password"
        ? (result.new_account
            ? `برای «${name}» حساب ساخته شد و رمز تعیین شد.`
            : `رمز «${name}» تغییر کرد و ${result.revoked_sessions??0} نشست قبلی باطل شد.`)
        : `نشست‌های حساب «${name}» باطل شد (${result.revoked_sessions??0} نشست).`);
    }
  }catch(error){setStatus(error.message||"عملیات انجام نشد.",true);}
  finally{buttons.forEach(button=>button.disabled=false);}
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
  if(name.toLocaleLowerCase()==="آروین"||members.some(member=>member.name.toLocaleLowerCase()===name.toLocaleLowerCase())){
    setStatus("این نام از قبل در فهرست اعضا وجود دارد یا برای مدیر اصلی رزرو شده است.",true);return;
  }
  const password=prompt(`رمز عبور عضو «${name}» را وارد کن (حداقل ۶ نویسه):`);
  if(password===null)return;
  if(password.length<6||password.length>72){setStatus("رمز عبور باید بین ۶ تا ۷۲ نویسه باشد.",true);return;}
  const confirmPassword=prompt("برای اطمینان، رمز عبور را دوباره وارد کن:");
  if(confirmPassword===null)return;
  if(password!==confirmPassword){setStatus("دو رمز واردشده یکسان نیستند.",true);return;}
  const button=byId("fhAddMemberBtn");
  if(button)button.disabled=true;
  setStatus("در حال ساخت عضو و حساب ورود...");
  try{
    await managerFunctionRequest({action:"create_member",name,password});
    await loadMemberRoster();
    setStatus(`عضو «${name}» همراه با حساب ورود و رمز تعیین‌شده ساخته شد.`);
  }catch(error){
    setStatus(error.message||"ساخت عضو انجام نشد.",true);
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
    <div id="fhAdminTools" class="fh-admin-tools" hidden>
      <div class="fh-admin-heading"><div><h4>🔐 پنل مدیریت حساب‌ها</h4><p>مدیریت رمز، نشست‌ها و حساب اعضای گروه</p></div><span class="fh-admin-owner">مدیر اصلی</span></div>
      <label for="fhAdminMember">انتخاب عضو</label>
      <select id="fhAdminMember"><option value="">در حال دریافت فهرست...</option></select>
      <label for="fhAdminPassword">رمز اولیه یا رمز جدید (۶ تا ۷۲ نویسه)</label>
      <input id="fhAdminPassword" type="password" minlength="6" maxlength="72" autocomplete="new-password" placeholder="رمز عبور عضو را وارد کن">
      <div class="fh-admin-actions">
        <button id="fhSetMemberPasswordBtn" type="button">تعیین / تغییر رمز و خروج از دستگاه‌ها</button>
        <button id="fhKickMemberBtn" type="button">فقط خروج از همه دستگاه‌ها</button>
        <button id="fhDeleteMemberBtn" class="fh-admin-danger" type="button">حذف کامل عضو و حساب کاربری</button>
      </div>
      <small>از این قسمت می‌توانی برای عضو حساب بسازی و رمز اولیه تعیین کنی، رمز قبلی را عوض کنی یا او را از همه دستگاه‌ها خارج کنی. حذف کامل عضو برگشت‌پذیر نیست. این پنل فقط برای حساب مدیر اصلی نمایش داده می‌شود.</small>
    </div>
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
  byId("fhSetMemberPasswordBtn")?.addEventListener("click",()=>manageMemberAccount("set_password"));
  byId("fhKickMemberBtn")?.addEventListener("click",()=>manageMemberAccount("kick"));
  byId("fhDeleteMemberBtn")?.addEventListener("click",()=>manageMemberAccount("delete"));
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
  const button=byId("fhLogin");
  if(loginBusy)return;
  loginBusy=true;
  if(button){button.disabled=true;button.textContent="در حال ورود…";}
  setStatus("در حال ورود...");
  try{
    await ensureSupabaseClient();
    if(!supabaseClient?.auth)throw new Error("اتصال سرور آماده نشد؛ صفحه را تازه‌سازی کن و دوباره تلاش کن.");
    const fields=getAuthFields();
    validateCredentials(fields);

    const response=await fetchWithTimeout(`${SUPABASE_URL}/functions/v1/member-auth`,{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY},
      body:JSON.stringify({action:"login",name:fields.name,password:fields.password})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||`ورود انجام نشد (کد ${response.status}). دوباره تلاش کن.`);
    if(!result.access_token||!result.refresh_token)throw new Error("پاسخ ورود از سرور کامل نبود.");

    const {error}=await supabaseClient.auth.setSession({
      access_token:result.access_token,
      refresh_token:result.refresh_token
    });
    if(error)throw error;
    const sessionState=await refreshSession();
    setStatus(sessionState?.profileLoadError
      ? "ورود انجام شد، اما دریافت پروفایل کامل نشد. صفحه را تازه‌سازی کن."
      : "با موفقیت وارد شدی.");
  }catch(error){
    setStatus(error.message||"ورود انجام نشد.",true);
  }finally{
    loginBusy=false;
    if(button){button.disabled=false;button.textContent="ورود";}
  }
}

async function logout(){
  if(!supabaseClient?.auth){setStatus("اتصال سرور آماده نیست؛ خروج انجام نشد.",true);return;}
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
  await ensureSupabaseClient();
  if(!supabaseClient?.auth)throw new Error("اتصال احراز هویت آماده نیست.");
  const {data,error:sessionError}=await supabaseClient.auth.getSession();
  if(sessionError)throw sessionError;
  currentUser=data.session?.user||null;
  let profileLoadError=null;

  if(currentUser){
    try{
      const {data:profile,error}=await supabaseClient
        .from("profiles")
        .select("id,display_name")
        .eq("id",currentUser.id)
        .maybeSingle();
      if(error)throw error;
      currentProfile=profile;
      if(!profile)profileLoadError=new Error("پروفایل این حساب در جدول اعضا پیدا نشد.");
    }catch(error){
      currentProfile=null;
      profileLoadError=error;
      console.warn("Friends Hub: login succeeded, but profile loading failed.",error);
    }
  }else{
    currentProfile=null;
  }

  byId("fhLogout").hidden=!currentUser;
  updateMemberAdminControls();
  if(currentUser){
    if(sessionWatchTimer)clearInterval(sessionWatchTimer);
    sessionWatchTimer=setInterval(checkRemoteSession,20000);
  }else if(sessionWatchTimer){clearInterval(sessionWatchTimer);sessionWatchTimer=null;}
  if(currentProfile&&byId("fhName"))byId("fhName").value=currentProfile.display_name;
  renderMembers();
  if(mafiaUiReady)renderMafiaAuthState();
  if(currentUser){
    setupCallInbox().catch(error=>console.warn("Friends Hub call inbox is temporarily unavailable.",error));
    setupPublicGroupCallInbox().catch(error=>{console.warn("Friends Hub group call inbox unavailable.",error);setPublicChatStatus(error.message||"دعوت تماس گروهی آماده نیست.",true);});
    loadPublicChat().catch(error=>setPublicChatStatus("بارگذاری گفت‌وگوی عمومی ناموفق بود: "+(error.message||"خطای شبکه"),true));
    connectPublicChatRealtime();
  }else{
    if(inboxChannel){supabaseClient.removeChannel(inboxChannel);inboxChannel=null;inboxReadyPromise=null;}
    if(fhGroupInviteChannel){supabaseClient.removeChannel(fhGroupInviteChannel);fhGroupInviteChannel=null;}
    endPublicGroupCall(false);
    if(publicChatChannel){supabaseClient.removeChannel(publicChatChannel);publicChatChannel=null;}
  }
  return {profileLoadError};
}

async function checkRemoteSession(){
  if(!supabaseClient||!currentUser||sessionCheckBusy)return;
  sessionCheckBusy=true;
  try{
    const {data:{session}}=await supabaseClient.auth.getSession();
    if(!session?.access_token)return;
    const response=await fetch(`${SUPABASE_URL}/functions/v1/member-auth`,{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":`Bearer ${session.access_token}`},
      body:JSON.stringify({action:"check_session"})
    });
    const result=await response.json().catch(()=>({}));
    if(response.ok&&result.active===false){
      await supabaseClient.auth.signOut({scope:"local"});
      await refreshSession();
      setStatus("این حساب از دستگاه دیگری خارج شده است. برای ورود دوباره با مدیر هماهنگ کن.",true);
    }
  }catch(error){
    // خطای موقت شبکه نباید کاربر را بی‌دلیل از حساب خارج کند.
  }finally{sessionCheckBusy=false;}
}

function renderMembers(){
  const grid=byId("membersGrid");
  if(!grid)return;

  grid.innerHTML=members.map(member=>`
    <button type="button" class="member-card" data-member="${escapeHTML(member.name)}" aria-label="نمایش پروفایل ${escapeHTML(member.name)}">
      <img class="member-avatar" src="${escapeHTML(member.avatar_url||("https://api.dicebear.com/9.x/initials/svg?seed="+encodeURIComponent(member.seed)))}"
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

async function updateMyProfileAvatar(file){
  try{
    if(!currentUser||!currentProfile)throw new Error("برای تغییر تصویر پروفایل ابتدا وارد حساب خودت شو.");
    if(!file||!file.type.startsWith("image/"))throw new Error("لطفاً یک عکس انتخاب کن.");
    if(file.size>5*1024*1024)throw new Error("حجم عکس پروفایل باید حداکثر ۵ مگابایت باشد.");
    const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8)||"jpg";
    const id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now());
    const path=`${currentUser.id}/avatars/${id}.${ext}`;
    setStatus("در حال بارگذاری تصویر پروفایل...");
    const {error:uploadError}=await supabaseClient.storage.from(MEDIA_BUCKET)
      .upload(path,file,{contentType:file.type,upsert:false,cacheControl:"3600"});
    if(uploadError)throw uploadError;
    const {data:{publicUrl}}=supabaseClient.storage.from(MEDIA_BUCKET).getPublicUrl(path);
    const {error:updateError}=await supabaseClient.from("members")
      .update({avatar_url:publicUrl}).eq("name",currentProfile.display_name);
    if(updateError)throw updateError;
    const member=members.find(item=>item.name===currentProfile.display_name);
    if(member)member.avatar_url=publicUrl;
    renderMembers();
    if(member)openMember(member.name);
    setStatus("تصویر پروفایل با موفقیت ذخیره شد.");
  }catch(error){setStatus(error.message||"تغییر تصویر پروفایل انجام نشد.",true);}
}

function openMember(name){
  const member=members.find(m=>m.name===name);
  if(!member)return;

  activeMember=member;

  const avatarBox=byId("profileAvatar");
  if(avatarBox){
    avatarBox.innerHTML="";
    const avatar=document.createElement("img");
    avatar.src=member.avatar_url||`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(member.seed)}`;
    avatar.alt="تصویر نمایه "+member.name;
    avatarBox.appendChild(avatar);
  }
  const canEditAvatar=!!currentUser&&!!currentProfile&&currentProfile.display_name===member.name;
  if(byId("changeProfileAvatarBtn"))byId("changeProfileAvatarBtn").hidden=!canEditAvatar;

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
  const box=byId("publicChatMessages");if(!box)return;
  if(!supabaseClient){
    box.innerHTML='<p class="chat-notice">در حال اتصال گفت‌وگوی عمومی به سرور…</p>';
    return;
  }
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
  byId("fhPublicAudioCallBtn")?.addEventListener("click",()=>startPublicGroupCall("audio"));
  byId("fhPublicVideoCallBtn")?.addEventListener("click",()=>startPublicGroupCall("video"));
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
    .upload(path,file,{contentType:uploadContentType(file),upsert:false,cacheControl:"3600"});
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
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"public_messages"},payload=>{renderPublicChatMessage(payload.new);if(payload.new?.sender_id!==currentUser?.id)window.FriendsHubCinematic?.notify("پیام جدید",(payload.new?.sender_name||"یکی از اعضا")+" پیامی فرستاد.");})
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
  incomingCallBox.innerHTML=`<div class="fh-call-card"><p class="section-kicker">FRIENDS HUB · INCOMING</p><div class="fh-call-orbit"><span class="fh-call-avatar">✦</span></div><h3>تماس ورودی</h3><p id="fhIncomingText" style="color:#d5d9e3;margin:10px 0 18px"></p><div class="fh-call-actions"><div><button id="fhRejectCall" aria-label="رد تماس">✕</button><span class="fh-call-label">رد تماس</span></div><div><button id="fhAcceptCall" aria-label="پاسخ به تماس">☎</button><span class="fh-call-label">پاسخ</span></div></div></div>`;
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
  box.innerHTML=`<button id="fhCallCloseBtn" type="button" aria-label="بستن تماس" title="بستن و پایان تماس" style="position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:12px;z-index:10002;width:48px;height:48px;min-width:48px;min-height:48px;display:grid;place-items:center;padding:0;border:2px solid #e5c76c;border-radius:50%;background:#111a2a;color:#ffe5a0;font:700 34px/1 Arial,sans-serif;box-shadow:0 4px 22px #000b;cursor:pointer">×</button><div style="width:min(100%,760px);background:#171c29;border:1px solid #c6a34a;border-radius:20px;padding:18px;text-align:center"><h3 id="fhCallTitle" style="color:#e5c76c;margin-bottom:14px"></h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px"><video id="fhRemoteVideo" autoplay playsinline style="width:100%;min-height:180px;max-height:48vh;object-fit:cover;background:#090d15;border-radius:12px"></video><video id="fhLocalVideo" autoplay muted playsinline style="width:100%;min-height:140px;max-height:28vh;object-fit:cover;background:#090d15;border-radius:12px"></video></div><p id="fhCallState" style="color:#bfc4d0;margin:10px 0">در حال اتصال...</p><div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap"><button id="fhMuteBtn" style="padding:10px 15px;border:0;border-radius:9px;background:#30394d;color:#fff">بی‌صدا</button><button id="fhCameraBtn" style="padding:10px 15px;border:0;border-radius:9px;background:#30394d;color:#fff">خاموش‌کردن دوربین</button><button id="fhHangupBtn" style="padding:10px 15px;border:0;border-radius:9px;background:#a53d45;color:#fff">پایان تماس</button></div></div>`;
  document.body.appendChild(box);
  byId("fhCallTitle").textContent=(mode==="video"?"تماس تصویری با ":"تماس صوتی با ")+remoteName;
  if(mode==="audio"){byId("fhRemoteVideo").style.display="none";byId("fhLocalVideo").style.display="none";}
  byId("fhMuteBtn").onclick=toggleMute;
  byId("fhCameraBtn").onclick=toggleCamera;
  byId("fhHangupBtn").onclick=()=>endCall(true);
  byId("fhCallCloseBtn").onclick=()=>endCall(true);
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


/* Public group calling: separate WebRTC mesh; does not touch message/media recording handlers. */
let fhGroupInviteChannel=null;
let fhGroupRoomChannel=null;
let fhGroupCall=null;
let fhGroupInviteOverlay=null;

async function setupPublicGroupCallInbox(){
  if(!supabaseClient||!currentUser)return;
  if(fhGroupInviteChannel)return;
  const channel=supabaseClient.channel("fh-public-group-call-invites",{config:{private:true,broadcast:{self:false}}});
  channel.on("broadcast",{event:"group-invite"},async({payload})=>{
    if(!payload||!currentUser||payload.hostId===currentUser.id||fhGroupCall||fhGroupInviteOverlay)return;
    showPublicGroupCallInvite(payload);
  });
  await new Promise((resolve,reject)=>{
    channel.subscribe(status=>{
      if(status==="SUBSCRIBED"){fhGroupInviteChannel=channel;resolve();}
      if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")reject(new Error("دریافت دعوت تماس گروهی ممکن نشد؛ کانال تماس در دسترس نیست."));
    });
  });
}
function showPublicGroupCallInvite(invite){
  if(fhGroupInviteOverlay||fhGroupCall)return;
  const box=document.createElement("section");box.className="fh-group-call-invite";box.dir="rtl";
  box.innerHTML='<div><p class="section-kicker">FRIENDS HUB · GROUP CALL</p><h3>دعوت به تماس گروهی</h3><p id="fhGroupInviteText"></p><div class="fh-group-call-invite-actions"><button id="fhGroupInviteReject" class="danger" type="button">رد تماس</button><button id="fhGroupInviteAccept" type="button">پیوستن</button></div></div>';
  box.querySelector("#fhGroupInviteText").textContent=(invite.hostName||"یکی از اعضا")+" یک تماس گروهی "+(invite.mode==="video"?"تصویری":"صوتی")+" شروع کرده است.";
  document.body.appendChild(box);fhGroupInviteOverlay=box;
  box.querySelector("#fhGroupInviteReject").onclick=()=>{box.remove();fhGroupInviteOverlay=null;};
  box.querySelector("#fhGroupInviteAccept").onclick=async()=>{
    box.remove();fhGroupInviteOverlay=null;
    try{await joinPublicGroupCall(invite);}
    catch(error){setStatus(error.message||"پیوستن به تماس گروهی ناموفق بود.",true);await endPublicGroupCall(false);}
  };
}
async function startPublicGroupCall(mode){
  try{
    if(!currentUser||!currentProfile)throw new Error("برای تماس گروهی ابتدا وارد حساب شو.");
    if(fhGroupCall||callSession)throw new Error("ابتدا تماس فعلی را پایان بده.");
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("دسترسی میکروفون/دوربین در این مرورگر پشتیبانی نمی‌شود.");
    await setupPublicGroupCallInbox();
    const localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:mode==="video"?{facingMode:"user"}:false});
    const room=(window.crypto?.randomUUID?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2));
    fhGroupCall={room,mode,host:true,joined:true,localStream,peers:new Map(),pendingCandidates:new Map(),participants:new Map([[currentUser.id,currentProfile.display_name]])};
    await openPublicGroupCallWindow();
    await joinPublicGroupRoom();
    const sent=await fhGroupInviteChannel.send({type:"broadcast",event:"group-invite",payload:{room,mode,hostId:currentUser.id,hostName:currentProfile.display_name,createdAt:Date.now()}});
    if(sent!=="ok")throw new Error("دعوت تماس گروهی ارسال نشد.");
    setGroupCallState("تماس ساخته شد؛ منتظر پیوستن اعضا هستیم.");
  }catch(error){setStatus(error.message||"شروع تماس گروهی ناموفق بود.",true);await endPublicGroupCall(false);}
}
async function joinPublicGroupCall(invite){
  if(!currentUser||!currentProfile)throw new Error("ابتدا وارد حساب شو.");
  if(fhGroupCall||callSession)throw new Error("یک تماس دیگر در حال اجراست.");
  const localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:invite.mode==="video"?{facingMode:"user"}:false});
  fhGroupCall={room:invite.room,mode:invite.mode,host:false,joined:true,localStream,peers:new Map(),pendingCandidates:new Map(),participants:new Map([[currentUser.id,currentProfile.display_name]])};
  await openPublicGroupCallWindow();
  await joinPublicGroupRoom();
  await sendPublicGroupSignal({type:"join",from:currentUser.id,name:currentProfile.display_name});
  setGroupCallState("به تماس پیوستی؛ در حال اتصال به اعضا...");
}
async function openPublicGroupCallWindow(){
  const box=document.createElement("section");box.id="fhPublicGroupCallWindow";box.className="fh-group-call-overlay";box.dir="rtl";
  box.innerHTML='<div class="fh-group-call-card"><div class="fh-group-call-top"><div><p class="section-kicker">FRIENDS HUB · LIVE ROOM</p><h2 id="fhGroupCallTitle">تماس گروهی</h2></div><strong id="fhGroupCallCount">۱ نفر</strong></div><p id="fhGroupCallState">در حال اتصال...</p><div id="fhGroupCallGrid" class="fh-group-call-grid"></div><div class="fh-group-call-controls"><button id="fhGroupMuteBtn" type="button">بی‌صدا</button><button id="fhGroupCameraBtn" type="button">خاموش‌کردن دوربین</button><button id="fhGroupHangupBtn" class="danger" type="button">پایان تماس</button></div></div>';
  document.body.appendChild(box);
  byId("fhGroupCallTitle").textContent=fhGroupCall.mode==="video"?"تماس گروهی تصویری":"تماس گروهی صوتی";
  byId("fhGroupCameraBtn").hidden=fhGroupCall.mode!=="video";
  byId("fhGroupMuteBtn").onclick=togglePublicGroupMute;
  byId("fhGroupCameraBtn").onclick=togglePublicGroupCamera;
  byId("fhGroupHangupBtn").onclick=()=>endPublicGroupCall(true);
  addPublicGroupTile(currentUser.id,currentProfile.display_name,fhGroupCall.localStream,true);
  updatePublicGroupCount();
}
function addPublicGroupTile(id,name,stream,isLocal=false){
  const grid=byId("fhGroupCallGrid");if(!grid)return;
  const key="fhGroupPeer-"+id.replace(/[^a-zA-Z0-9_-]/g,"");
  if(byId(key))return;
  const tile=document.createElement("div");tile.className="fh-group-call-tile";tile.id=key;
  const label=document.createElement("strong");label.textContent=isLocal?name+" (شما)":name;tile.appendChild(label);
  if(fhGroupCall.mode==="video"){
    const video=document.createElement("video");video.autoplay=true;video.playsInline=true;video.muted=isLocal;video.srcObject=stream;tile.appendChild(video);video.play().catch(()=>{});
  }else{
    const audio=document.createElement("audio");audio.autoplay=true;audio.playsInline=true;audio.srcObject=stream;tile.appendChild(audio);audio.play().catch(()=>{}); 
  }
  grid.appendChild(tile);
}
function removePublicGroupTile(id){
  const key="fhGroupPeer-"+id.replace(/[^a-zA-Z0-9_-]/g,"");byId(key)?.remove();
}
function updatePublicGroupCount(){
  const count=fhGroupCall?1+fhGroupCall.peers.size:0;
  if(byId("fhGroupCallCount"))byId("fhGroupCallCount").textContent=count+" نفر";
}
function setGroupCallState(message){if(byId("fhGroupCallState"))byId("fhGroupCallState").textContent=message;}
async function joinPublicGroupRoom(){
  if(fhGroupRoomChannel)await supabaseClient.removeChannel(fhGroupRoomChannel);
  const channel=supabaseClient.channel("fh-public-group-room:"+fhGroupCall.room,{config:{private:true,broadcast:{self:false}}});
  channel.on("broadcast",{event:"group-signal"},async({payload})=>{
    try{await handlePublicGroupSignal(payload);}catch(error){console.error("Group call signal",error);setGroupCallState("خطای تماس: "+(error.message||"ارتباط ناموفق"));}
  });
  await new Promise((resolve,reject)=>{
    channel.subscribe(status=>{
      if(status==="SUBSCRIBED"){fhGroupRoomChannel=channel;resolve();}
      if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")reject(new Error("اتصال به اتاق تماس گروهی برقرار نشد؛ تنظیمات Realtime را بررسی کن."));
    });
  });
}
async function sendPublicGroupSignal(payload){
  if(!fhGroupRoomChannel||!fhGroupCall)return;
  const result=await fhGroupRoomChannel.send({type:"broadcast",event:"group-signal",payload:{room:fhGroupCall.room,...payload}});
  if(result!=="ok")throw new Error("ارسال پیام هماهنگی تماس ناموفق بود.");
}
async function createPublicGroupPeer(remoteId,remoteName,initiator){
  if(!fhGroupCall||fhGroupCall.peers.has(remoteId))return fhGroupCall?.peers.get(remoteId);
  const iceServers=await getIceServers();
  const pc=new RTCPeerConnection({iceServers,iceCandidatePoolSize:2});
  const remoteStream=new MediaStream();
  const peer={pc,remoteStream,name:remoteName||"عضو گروه",candidates:[]};
  fhGroupCall.peers.set(remoteId,peer);
  fhGroupCall.participants.set(remoteId,peer.name);
  fhGroupCall.localStream.getTracks().forEach(track=>pc.addTrack(track,fhGroupCall.localStream));
  pc.ontrack=event=>{
    const stream=event.streams?.[0];
    if(stream)stream.getTracks().forEach(track=>{if(!remoteStream.getTracks().some(t=>t.id===track.id))remoteStream.addTrack(track);});
    if(!byId("fhGroupPeer-"+remoteId.replace(/[^a-zA-Z0-9_-]/g,"")))addPublicGroupTile(remoteId,peer.name,remoteStream,false);
  };
  pc.onicecandidate=event=>{if(event.candidate)sendPublicGroupSignal({type:"candidate",from:currentUser.id,to:remoteId,candidate:event.candidate.toJSON()}).catch(console.warn);};
  pc.onconnectionstatechange=()=>{
    if(pc.connectionState==="connected"){setGroupCallState("تماس گروهی متصل است.");}
    if(pc.connectionState==="failed"||pc.connectionState==="disconnected")setGroupCallState("ارتباط با "+peer.name+" قطع یا ناموفق شد؛ شبکه و TURN را بررسی کنید.");
  };
  if(initiator){
    const offer=await pc.createOffer();await pc.setLocalDescription(offer);
    await sendPublicGroupSignal({type:"offer",from:currentUser.id,to:remoteId,name:currentProfile.display_name,description:pc.localDescription});
  }
  updatePublicGroupCount();
  return peer;
}
async function handlePublicGroupSignal(message){
  if(!fhGroupCall||!message||message.room!==fhGroupCall.room||message.from===currentUser.id)return;
  if(message.type==="join"){
    if(!fhGroupCall.peers.has(message.from)){
      await createPublicGroupPeer(message.from,message.name,true);
    }
    return;
  }
  if(message.to!==currentUser.id)return;
  if(message.type==="offer"){
    const peer=await createPublicGroupPeer(message.from,message.name,false);
    await peer.pc.setRemoteDescription(new RTCSessionDescription(message.description));
    for(const candidate of peer.candidates.splice(0)){try{await peer.pc.addIceCandidate(candidate);}catch(e){console.warn(e);}}
    const answer=await peer.pc.createAnswer();await peer.pc.setLocalDescription(answer);
    await sendPublicGroupSignal({type:"answer",from:currentUser.id,to:message.from,name:currentProfile.display_name,description:peer.pc.localDescription});
  }else if(message.type==="answer"){
    const peer=fhGroupCall.peers.get(message.from);if(!peer)return;
    await peer.pc.setRemoteDescription(new RTCSessionDescription(message.description));
    for(const candidate of peer.candidates.splice(0)){try{await peer.pc.addIceCandidate(candidate);}catch(e){console.warn(e);}}
  }else if(message.type==="candidate"){
    const peer=fhGroupCall.peers.get(message.from),candidate=new RTCIceCandidate(message.candidate);
    if(peer?.pc.remoteDescription)await peer.pc.addIceCandidate(candidate);else if(peer)peer.candidates.push(candidate);
  }else if(message.type==="leave"){
    const peer=fhGroupCall.peers.get(message.from);
    if(peer){peer.pc.close();fhGroupCall.peers.delete(message.from);removePublicGroupTile(message.from);updatePublicGroupCount();}
  }else if(message.type==="end"){
    setGroupCallState("تماس توسط سازنده پایان یافت.");await endPublicGroupCall(false);
  }
}
function togglePublicGroupMute(){
  const tracks=fhGroupCall?.localStream?.getAudioTracks()||[];if(!tracks.length)return;
  const enabled=!tracks[0].enabled;tracks.forEach(track=>track.enabled=enabled);
  byId("fhGroupMuteBtn").textContent=enabled?"بی‌صدا":"فعال‌کردن صدا";
}
function togglePublicGroupCamera(){
  const tracks=fhGroupCall?.localStream?.getVideoTracks()||[];if(!tracks.length)return;
  const enabled=!tracks[0].enabled;tracks.forEach(track=>track.enabled=enabled);
  byId("fhGroupCameraBtn").textContent=enabled?"خاموش‌کردن دوربین":"روشن‌کردن دوربین";
}
async function endPublicGroupCall(notify=true){
  const old=fhGroupCall;if(!old)return;
  if(notify&&fhGroupRoomChannel){
    try{await sendPublicGroupSignal({type:old.host?"end":"leave",from:currentUser.id,name:currentProfile?.display_name||"عضو"});}catch(_){}
  }
  old.localStream?.getTracks().forEach(track=>track.stop());
  old.peers.forEach(peer=>peer.pc.close());old.peers.clear();
  if(fhGroupRoomChannel){await supabaseClient.removeChannel(fhGroupRoomChannel).catch(()=>{});fhGroupRoomChannel=null;}
  byId("fhPublicGroupCallWindow")?.remove();fhGroupCall=null;
}

const MEDIA_BUCKET="friends-hub-media";
const MAX_MEDIA_BYTES=100*1024*1024;
let savedTracks=[];
let trackIndex=0;

function mediaKind(file){
  const type=(file.type||"").toLowerCase();
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  if(type.startsWith("audio/")||["mp3","m4a","aac","wav","ogg","oga","flac"].includes(ext))return "audio";
  if(type.startsWith("video/")||["mp4","mov","webm","mkv"].includes(ext))return "video";
  if(type.startsWith("image/")||["jpg","jpeg","png","gif","webp","heic"].includes(ext))return "image";
  return null;
}

// بعضی گوشی‌ها فایل M4A را با MIME ناسازگار audio/x-m4a معرفی می‌کنند.
// برای Storage آن را با MIME استاندارد MP4 Audio می‌فرستیم.
function uploadContentType(file){
  const type=(file.type||"").toLowerCase().split(";")[0].trim();
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  if(ext==="m4a"||type==="audio/x-m4a")return "audio/mp4";
  if(type)return type;
  const byExtension={
    mp3:"audio/mpeg",aac:"audio/aac",wav:"audio/wav",ogg:"audio/ogg",
    oga:"audio/ogg",flac:"audio/flac",mp4:"video/mp4",mov:"video/quicktime",
    webm:"video/webm",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",
    gif:"image/gif",webp:"image/webp",heic:"image/heic"
  };
  return byExtension[ext]||"application/octet-stream";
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
  if(!supabaseClient)throw new Error("اتصال به سرور هنوز آماده نیست. چند لحظه صبر کن و دوباره تلاش کن.");
  // نشست را تازه می‌خوانیم تا انتخاب فایل با نشست قدیمی بی‌صدا رد نشود.
  const {data:sessionData,error:sessionError}=await supabaseClient.auth.getSession();
  if(sessionError)throw sessionError;
  currentUser=sessionData.session?.user||null;
  if(!currentUser)throw new Error("برای ذخیره دائمی فایل ابتدا وارد حساب Friends Hub شو.");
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
    .upload(path,file,{contentType:uploadContentType(file),upsert:false,cacheControl:"3600"});
  if(uploadError)throw uploadError;

  const {data:{publicUrl}}=supabaseClient.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  const {data,error}=await supabaseClient.from("gallery_media").insert({
    name:file.name,
    file_path:path,
    public_url:publicUrl,
    media_type:kind,
    mime_type:uploadContentType(file),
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
    }
  }
}

function setupGallery(){
  const input=byId("galleryInput");
  if(!input)return;
  input.addEventListener("change",async()=>{
    const files=[...input.files];
    input.value="";
    let failed=false;
    for(const file of files){
      try{
        const media=await uploadMedia(file);
        if(media&&media.media_type!=="audio")renderGalleryItem(media);
      }catch(error){
        failed=true;
        setStatus("بارگذاری «"+file.name+"» انجام نشد: "+(error.message||"خطای شبکه"),true);
      }
    }
    if(files.length&&!failed)setStatus("بارگذاری فایل‌ها به پایان رسید و در گروه ذخیره شد.");
  });
}

function playSavedTrack(index){
  if(!savedTracks.length)return;
  trackIndex=(index+savedTracks.length)%savedTracks.length;
  const player=byId("audioPlayer");
  if(!player)return;
  player.src=savedTracks[trackIndex].public_url;
  if(byId("songTitle"))byId("songTitle").textContent=savedTracks[trackIndex].name;
  renderPlaylist();
  player.play().catch(()=>setStatus("برای پخش آهنگ، دکمه پخش را لمس کن."));
}

function setupMusic(){
  const input=byId("musicInput");
  const player=byId("audioPlayer");
  const status=byId("musicUploadStatus");
  if(!input||!player)return;

  // در بعضی مرورگرهای موبایل، فعال‌سازی input مخفی از طریق label قابل اتکا نیست.
  // انتخاب فایل را مستقیماً از رویداد لمس کاربر باز می‌کنیم.
  const uploadLabel=document.querySelector('label[for="musicInput"]');
  if(uploadLabel){
    uploadLabel.addEventListener("click",(event)=>{
      event.preventDefault();
      if(input.disabled)return;
      input.click();
    });
  }

  const musicStatus=(message,isError=false)=>{
    if(status){
      status.textContent=message;
      status.style.color=isError?"#ff9999":"#b9d8c2";
    }
    setStatus(message,isError);
  };

  input.addEventListener("change",async()=>{
    const files=[...input.files];
    input.value="";
    if(!files.length)return;

    let uploaded=0;
    const failures=[];
    input.disabled=true;
    try{
      if(!supabaseClient)throw new Error("اتصال به سرور برقرار نیست. صفحه را تازه‌سازی کن.");
      const {data:sessionData,error:sessionError}=await supabaseClient.auth.getSession();
      if(sessionError)throw sessionError;
      currentUser=sessionData.session?.user||null;
      if(!currentUser)throw new Error("برای افزودن آهنگ ابتدا وارد حساب Friends Hub شو.");

      for(const file of files){
        try{
          if(mediaKind(file)!=="audio")throw new Error("این فایل صوتی شناخته نشد؛ فرمت MP3، M4A، WAV یا OGG انتخاب کن.");
          musicStatus("در حال آپلود «"+file.name+"»...");
          const media=await uploadMedia(file);
          if(media&&media.media_type==="audio"){
            savedTracks.push(media);
            uploaded++;
          }else{
            throw new Error("فایل آپلود شد اما در فهرست موسیقی ثبت نشد.");
          }
        }catch(error){
          failures.push(file.name+": "+(error.message||"خطای نامشخص"));
        }
      }

      renderPlaylist();
      if(uploaded){
        const firstNewIndex=Math.max(0,savedTracks.length-uploaded);
        if(!player.src||player.paused)playSavedTrack(firstNewIndex);
      }
      if(failures.length){
        musicStatus((uploaded?uploaded+" آهنگ ذخیره شد. ":"")+"آپلود بعضی فایل‌ها ناموفق بود: "+failures.join(" | "),true);
      }else{
        musicStatus(uploaded+" آهنگ با موفقیت در فضای دائمی گروه ذخیره شد.");
      }
    }catch(error){
      musicStatus(error.message||"آپلود آهنگ انجام نشد. اتصال اینترنت و ورود به حساب را بررسی کن.",true);
    }finally{
      input.disabled=false;
    }
  });

  if(byId("playBtn"))byId("playBtn").onclick=()=>{
    if(player.paused)player.play().catch(()=>musicStatus("برای پخش آهنگ، دکمه پخش را لمس کن."));
    else player.pause();
  };
  if(byId("nextBtn"))byId("nextBtn").onclick=()=>playSavedTrack(trackIndex+1);
  if(byId("prevBtn"))byId("prevBtn").onclick=()=>playSavedTrack(trackIndex-1);
  player.addEventListener("ended",()=>{
    if(savedTracks.length>1)playSavedTrack(trackIndex+1);
  });
}

let mafiaVoiceChannel=null, mafiaLocalStream=null, mafiaPeers=new Map(), mafiaPendingCandidates=new Map(), mafiaMicEnabled=false, mafiaIceServers=[{urls:["stun:stun.l.google.com:19302"]}];
const mafiaPhaseNames={lobby:"لابی",night:"شب",day:"روز",voting:"رأی‌گیری",finished:"پایان بازی"};
const mafiaRoleNames={mafia:"مافیا",doctor:"دکتر",detective:"کارآگاه",citizen:"شهروند"};
function mafiaMessage(message,isError=false){const el=byId("mafiaStatus");if(el){el.textContent=message;el.style.color=isError?"#ff9999":"#c8d8c8";}}
function setupMafiaUI(){
  mafiaUiReady=true;
  if(byId("mafiaCreateBtn"))byId("mafiaCreateBtn").onclick=createMafiaRoom;
  if(byId("mafiaJoinBtn"))byId("mafiaJoinBtn").onclick=joinMafiaRoom;
  if(byId("mafiaChooseModeratorBtn"))byId("mafiaChooseModeratorBtn").onclick=chooseMafiaModerator;
  if(byId("mafiaStartBtn"))byId("mafiaStartBtn").onclick=startMafiaGame;
  if(byId("mafiaLeaveBtn"))byId("mafiaLeaveBtn").onclick=()=>{activeMafiaRoomId=null;localStorage.removeItem("fh_active_mafia_room");activeMafiaRoom=null;mafiaPlayers=[];myMafiaRole=null;if(mafiaChannel){supabaseClient.removeChannel(mafiaChannel);mafiaChannel=null;}if(mafiaVoiceChannel){supabaseClient.removeChannel(mafiaVoiceChannel);mafiaVoiceChannel=null;}if(mafiaLocalStream)mafiaLocalStream.getTracks().forEach(t=>t.stop());mafiaLocalStream=null;mafiaPeers.forEach(pc=>pc.close());mafiaPeers.clear();mafiaPendingCandidates.clear();renderMafiaAuthState();};
  document.querySelectorAll("[data-mafia-phase]").forEach(btn=>btn.addEventListener("click",()=>setMafiaPhase(btn.dataset.mafiaPhase)));
  if(byId("mafiaMicBtn"))byId("mafiaMicBtn").onclick=async()=>{await toggleMafiaMic();document.querySelectorAll("[data-mafia-audio]").forEach(audio=>audio.play().catch(()=>{}));};
  // مرورگر موبایل ممکن است پخش خودکار صدای دریافتی را تا اولین لمس کاربر مسدود کند.
  document.addEventListener("pointerdown",()=>{document.querySelectorAll("[data-mafia-audio]").forEach(audio=>audio.play().catch(()=>{}));},{passive:true});
  if(byId("mafiaSetTurnBtn"))byId("mafiaSetTurnBtn").onclick=setMafiaSpeaker;
  renderMafiaAuthState();
}
function renderMafiaAuthState(){
  const signed=!!currentUser;
  if(byId("mafiaAuthRequired"))byId("mafiaAuthRequired").hidden=signed;
  if(byId("mafiaLobbyActions"))byId("mafiaLobbyActions").hidden=!signed||!!activeMafiaRoomId;
  if(byId("mafiaRoomPanel"))byId("mafiaRoomPanel").hidden=!signed||!activeMafiaRoomId;
  if(!signed){activeMafiaRoomId=null;activeMafiaRoom=null;mafiaPlayers=[];myMafiaRole=null;if(mafiaChannel&&supabaseClient){supabaseClient.removeChannel(mafiaChannel);mafiaChannel=null;}}
  if(signed&&activeMafiaRoomId){loadMafiaRoom().then(subscribeMafiaRoom).catch(e=>{mafiaMessage("اتاق ذخیره‌شده در دسترس نیست؛ می‌توانی دوباره وارد اتاق شوی.",true);activeMafiaRoomId=null;localStorage.removeItem("fh_active_mafia_room");renderMafiaAuthState();});}
}
async function createMafiaRoom(){
  try{if(!currentUser)throw new Error("ابتدا وارد حساب شو.");mafiaMessage("در حال ساخت اتاق...");
    const cap=Number(byId("mafiaCapacity").value);const {data,error}=await supabaseClient.rpc("mafia_create_room",{p_seat_limit:cap});if(error)throw error;
    activeMafiaRoomId=data.id;localStorage.setItem("fh_active_mafia_room",activeMafiaRoomId);myMafiaRole=null;renderMafiaAuthState();await loadMafiaRoom();subscribeMafiaRoom();mafiaMessage("اتاق ساخته شد. کد را برای دوستانت بفرست.");
  }catch(e){mafiaMessage(e.message||"ساخت اتاق انجام نشد.",true);}
}
async function joinMafiaRoom(){
  try{if(!currentUser)throw new Error("ابتدا وارد حساب شو.");const code=byId("mafiaJoinCode").value.trim();if(!/^\d{6}$/.test(code))throw new Error("کد اتاق باید ۶ رقم باشد.");mafiaMessage("در حال ورود به اتاق...");
    const {data,error}=await supabaseClient.rpc("mafia_join_room",{p_room_code:code});if(error)throw error;
    activeMafiaRoomId=data.id;localStorage.setItem("fh_active_mafia_room",activeMafiaRoomId);myMafiaRole=null;renderMafiaAuthState();await loadMafiaRoom();subscribeMafiaRoom();mafiaMessage("با موفقیت وارد اتاق شدی.");
  }catch(e){mafiaMessage(e.message||"ورود به اتاق انجام نشد.",true);}
}
function subscribeMafiaRoom(){
  if(mafiaChannel&&supabaseClient)supabaseClient.removeChannel(mafiaChannel);
  if(!activeMafiaRoomId)return;
  mafiaChannel=supabaseClient.channel("mafia-room-"+activeMafiaRoomId)
    .on("postgres_changes",{event:"*",schema:"public",table:"mafia_rooms",filter:"id=eq."+activeMafiaRoomId},()=>loadMafiaRoom().catch(e=>mafiaMessage(e.message,true)))
    .on("postgres_changes",{event:"*",schema:"public",table:"mafia_players",filter:"room_id=eq."+activeMafiaRoomId},()=>loadMafiaRoom().catch(e=>mafiaMessage(e.message,true)))
    .subscribe(async status=>{ if(status==="SUBSCRIBED") await setupMafiaVoiceChannel(); });
}
async function loadMafiaRoom(){
  if(!activeMafiaRoomId||!supabaseClient||!currentUser)return;
  const [roomRes,playersRes]=await Promise.all([
    supabaseClient.from("mafia_rooms").select("*").eq("id",activeMafiaRoomId).single(),
    supabaseClient.from("mafia_players").select("*").eq("room_id",activeMafiaRoomId).order("seat_number")
  ]);
  if(roomRes.error)throw roomRes.error;if(playersRes.error)throw playersRes.error;
  activeMafiaRoom=roomRes.data;mafiaPlayers=playersRes.data||[];
  mafiaModeratorName="";
  if(activeMafiaRoom.moderator_id){const {data:modProfile}=await supabaseClient.from("profiles").select("display_name").eq("id",activeMafiaRoom.moderator_id).maybeSingle();mafiaModeratorName=modProfile?.display_name||"";}
  renderMafiaRoom();
  if(mafiaVoiceChannel)startMafiaPeerOffers();
  if(activeMafiaRoom.status==="playing"||activeMafiaRoom.status==="finished"){
    const {data,error}=await supabaseClient.rpc("mafia_my_role",{p_room_id:activeMafiaRoomId});
    if(!error)myMafiaRole=data;else myMafiaRole=null;
  }else myMafiaRole=null;
  renderMafiaRoom();
}
function renderMafiaRoom(){
  if(!activeMafiaRoom)return;
  const room=activeMafiaRoom,me=mafiaPlayers.find(p=>p.user_id===currentUser?.id);
  byId("mafiaRoomPanel").hidden=false;byId("mafiaLobbyActions").hidden=true;
  byId("mafiaRoomCode").textContent=room.room_code;
  byId("mafiaPhaseLabel").textContent=mafiaPhaseNames[room.phase]||room.phase;
  byId("mafiaPlayerCount").textContent=`${mafiaPlayers.length} / ${room.seat_limit} بازیکن`;
  byId("mafiaModeratorLabel").textContent=room.moderator_id?`گرداننده: ${escapeHTML(mafiaModeratorName||"انتخاب‌شده")}`:"گرداننده انتخاب نشده";
  byId("mafiaTableHint").textContent=room.status==="waiting"?"منتظر تکمیل صندلی‌ها و شروع بازی":room.phase==="night"?"مرحله شب؛ طبق راهنمای گرداننده عمل کنید":room.phase==="day"?"مرحله گفت‌وگوی روز":room.phase==="voting"?"زمان رأی‌گیری":"بازی به پایان رسیده است";
  const seats=byId("mafiaSeats");
  const cards=[];
  for(let n=1;n<=room.seat_limit;n++){
    const p=mafiaPlayers.find(x=>x.seat_number===n);
    if(!p){cards.push(`<div class="mafia-seat empty"><span class="seat-number">صندلی ${n}</span><small>خالی</small></div>`);continue;}
    const isMod=p.user_id===room.moderator_id,isSelf=p.user_id===currentUser?.id;
    cards.push(`<div class="mafia-seat ${isMod?"moderator":""} ${isSelf?"self":""}"><span class="seat-number">صندلی ${n}</span><strong>${escapeHTML(p.display_name)}</strong><small>${isMod?"👑 گرداننده":isSelf?"شما":"بازیکن"}</small></div>`);
  }
  seats.innerHTML=cards.join("");
  const isHost=room.host_id===currentUser?.id,isModerator=room.moderator_id===currentUser?.id;
  byId("mafiaHostControls").hidden=!(isHost&&room.status==="waiting");
  byId("mafiaModeratorSelect").hidden=!!room.moderator_id;
  byId("mafiaChooseModeratorBtn").hidden=!!room.moderator_id;
  byId("mafiaModeratorControls").hidden=!(isModerator&&room.status==="playing");
  byId("mafiaRoleCard").hidden=!myMafiaRole;
  if(myMafiaRole)byId("mafiaRoleName").textContent=mafiaRoleNames[myMafiaRole]||"نقش بازیکن";
  if(isHost&&room.status==="waiting"){
    const select=byId("mafiaModeratorSelect");const old=select.value;
    select.innerHTML=mafiaPlayers.map(p=>`<option value="${p.user_id}">${escapeHTML(p.display_name)}${p.user_id===currentUser.id?" (شما)":""}</option>`).join("");
    if(room.moderator_id)select.value=room.moderator_id;else if(old)select.value=old;
    byId("mafiaStartBtn").disabled=mafiaPlayers.length<4||!room.moderator_id;
  }
  const canModerate=isHost||isModerator;
  byId("mafiaTurnWrap").hidden=!(isModerator&&room.status==="playing");
  const turnSelect=byId("mafiaTurnSelect");
  if(turnSelect){turnSelect.innerHTML=mafiaPlayers.filter(p=>p.user_id!==room.moderator_id).map(p=>`<option value="${p.user_id}">${escapeHTML(p.display_name)}</option>`).join("");if(room.active_speaker_id)turnSelect.value=room.active_speaker_id;}
  const kickList=byId("mafiaKickList");
  if(kickList)kickList.innerHTML=canModerate?mafiaPlayers.filter(p=>p.user_id!==currentUser.id&&p.user_id!==room.moderator_id).map(p=>`<button type="button" data-mafia-kick="${p.user_id}">⛔ اخراج ${escapeHTML(p.display_name)}</button>`).join(""):"";
  if(kickList)kickList.querySelectorAll("[data-mafia-kick]").forEach(b=>b.onclick=()=>kickMafiaPlayer(b.dataset.mafiaKick));
  updateMafiaMicPermission();
}
function mafiaCanSpeak(){
  if(!activeMafiaRoom||!currentUser)return false;
  return currentUser.id===activeMafiaRoom.moderator_id || (activeMafiaRoom.status==="playing" && activeMafiaRoom.phase==="day" && activeMafiaRoom.active_speaker_id===currentUser.id);
}
function updateMafiaMicPermission(){
  const allowed=mafiaCanSpeak();
  const isModerator=!!activeMafiaRoom&&currentUser?.id===activeMafiaRoom.moderator_id;
  if(mafiaLocalStream)mafiaLocalStream.getAudioTracks().forEach(t=>t.enabled=isModerator?mafiaMicEnabled:(allowed&&mafiaMicEnabled));
  const btn=byId("mafiaMicBtn");if(btn){btn.disabled=!allowed||(isModerator&&mafiaMicEnabled);btn.textContent=isModerator&&mafiaMicEnabled?"🎙️ میکروفون گرداننده همیشه روشن":(mafiaMicEnabled?"🔇 قطع میکروفون":"🎤 فعال‌سازی میکروفون");}
  const status=byId("mafiaVoiceStatus");if(status)status.textContent=isModerator?(mafiaMicEnabled?"میکروفون گرداننده همیشه روشن است و در تمام مراحل صدا دارد.":"برای روشن‌شدن دائمی میکروفون گرداننده، اجازهٔ میکروفون مرورگر را بده."):(allowed?(mafiaMicEnabled?"میکروفون روشن است؛ صدای تو برای اتاق پخش می‌شود.":"نوبت صحبت توست؛ برای حرف‌زدن میکروفون را روشن کن."):"میکروفون فقط در نوبت تعیین‌شده فعال می‌شود.");
}
async function toggleMafiaMic(){
  try{
    if(!mafiaCanSpeak())throw new Error("هنوز نوبت صحبت تو نیست.");
    if(!mafiaLocalStream){mafiaLocalStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});await attachMafiaLocalTracks();}
    mafiaMicEnabled=currentUser.id===activeMafiaRoom.moderator_id?true:!mafiaMicEnabled;updateMafiaMicPermission();
  }catch(e){mafiaMessage(e.message||"دسترسی میکروفون ممکن نشد.",true);}
}
async function setupMafiaVoiceChannel(){
  if(!activeMafiaRoomId||!supabaseClient)return;
  if(mafiaVoiceChannel)supabaseClient.removeChannel(mafiaVoiceChannel);
  mafiaPeers.forEach(pc=>pc.close());mafiaPeers.clear();mafiaPendingCandidates.clear();
  // دریافت تنظیمات ICE/TURN باید قبل از ساخت هر RTCPeerConnection انجام شود.
  try{mafiaIceServers=await getIceServers();}catch(e){console.warn("Mafia TURN unavailable",e);}
  mafiaVoiceChannel=supabaseClient.channel("mafia-voice-"+activeMafiaRoomId,{config:{broadcast:{self:false}}});
  mafiaVoiceChannel.on("broadcast",{event:"hello"},async({payload})=>{
    if(!payload?.from||payload.from===currentUser?.id)return;
    if(!payload.reply)mafiaVoiceChannel?.send({type:"broadcast",event:"hello",payload:{from:currentUser.id,reply:true}}).catch(()=>{});
    if(String(currentUser.id)<String(payload.from)){
      const existing=mafiaPeers.get(payload.from);
      if(!existing||["failed","closed"].includes(existing.connectionState)){
        if(existing){existing.close();mafiaPeers.delete(payload.from);}
        createMafiaPeer(payload.from,true);
      }else if(existing.signalingState==="have-local-offer"&&existing.localDescription){
        // اگر اولین offer پیش از اتصال عضو جدید ارسال شده و گم شده باشد، دوباره بفرست.
        sendMafiaSignal(payload.from,{description:existing.localDescription}).catch(err=>console.warn("Mafia offer retry",err));
      }
    }
  }).on("broadcast",{event:"signal"},async({payload})=>{
    if(!payload||payload.to!==currentUser?.id||payload.from===currentUser?.id)return;
    let pc=mafiaPeers.get(payload.from);
    if(!pc)pc=createMafiaPeer(payload.from,false);
    try{
      if(payload.description){
        if(pc.remoteDescription?.sdp===payload.description.sdp) return;
        await pc.setRemoteDescription(payload.description);
        const queued=mafiaPendingCandidates.get(payload.from)||[];
        mafiaPendingCandidates.delete(payload.from);
        for(const candidate of queued){try{await pc.addIceCandidate(candidate);}catch(err){console.warn("Mafia queued ICE candidate",err);}}
        if(payload.description.type==="offer"){
          const answer=await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendMafiaSignal(payload.from,{description:pc.localDescription});
        }
      }
      if(payload.candidate){
        if(pc.remoteDescription){try{await pc.addIceCandidate(payload.candidate);}catch(err){console.warn("Mafia ICE candidate",err);}}
        else{const queued=mafiaPendingCandidates.get(payload.from)||[];queued.push(payload.candidate);mafiaPendingCandidates.set(payload.from,queued);}
      }
    }catch(err){console.warn("Mafia voice signaling",err);}
  }).subscribe(async status=>{if(status==="SUBSCRIBED"){
    if(currentUser?.id===activeMafiaRoom?.moderator_id&&!mafiaLocalStream){
      try{mafiaLocalStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});mafiaMicEnabled=true;}
      catch(e){mafiaMessage("برای میکروفون همیشگی گرداننده، اجازهٔ میکروفون مرورگر را فعال کن.",true);}
    }
    updateMafiaMicPermission();await attachMafiaLocalTracks();await startMafiaPeerOffers();
    // پس از آماده‌شدن TURN و میکروفون، حضور را چند بار اعلام می‌کنیم تا اعضای دیررس هم پیدا شوند.
    for(let i=0;i<5;i++)setTimeout(()=>{if(mafiaVoiceChannel)mafiaVoiceChannel.send({type:"broadcast",event:"hello",payload:{from:currentUser.id}}).catch(()=>{});},i*1200);
  }});
}
function createMafiaPeer(remoteId,initiator){
  // همیشه از ابتدا یک مسیر صوتی مذاکره می‌کنیم؛ بعداً فقط track را جایگزین می‌کنیم
  // تا روشن‌شدن میکروفون باعث offer هم‌زمان و گیرکردن signalingState نشود.
  const pc=new RTCPeerConnection({iceServers:mafiaIceServers,iceCandidatePoolSize:4});
  const audioTransceiver=pc.addTransceiver("audio",{direction:"sendrecv"});
  pc.__mafiaAudioSender=audioTransceiver.sender;
  mafiaPeers.set(remoteId,pc);
  if(mafiaLocalStream){
    const localAudio=mafiaLocalStream.getAudioTracks()[0];
    if(localAudio)pc.__mafiaAudioSender.replaceTrack(localAudio).catch(err=>console.warn("Mafia replace local audio",err));
  }
  pc.ontrack=e=>{
    let audio=document.querySelector(`[data-mafia-audio="${remoteId}"]`);
    if(!audio){
      audio=document.createElement("audio");
      audio.autoplay=true;
      audio.playsInline=true;
      audio.setAttribute("playsinline","");
      audio.dataset.mafiaAudio=remoteId;
      byId("mafiaAudioPeers")?.appendChild(audio);
    }
    const remoteStream=e.streams?.[0]||new MediaStream([e.track]);
    audio.srcObject=remoteStream;
    audio.play().catch(()=>{});
  };
  pc.onicecandidate=e=>{if(e.candidate)sendMafiaSignal(remoteId,{candidate:e.candidate.toJSON()});};
  pc.onconnectionstatechange=()=>{
    if(["failed","closed"].includes(pc.connectionState)){
      pc.close();
      if(mafiaPeers.get(remoteId)===pc)mafiaPeers.delete(remoteId);
    }
  };
  if(initiator){
    pc.createOffer()
      .then(o=>pc.setLocalDescription(o))
      .then(()=>sendMafiaSignal(remoteId,{description:pc.localDescription}))
      .catch(err=>console.warn("Mafia initial offer",err));
  }
  return pc;
}
async function sendMafiaSignal(to,data){if(mafiaVoiceChannel)await mafiaVoiceChannel.send({type:"broadcast",event:"signal",payload:{...data,to,from:currentUser.id}});}
async function attachMafiaLocalTracks(){
  if(!mafiaLocalStream)return;
  const track=mafiaLocalStream.getAudioTracks()[0];
  if(!track)return;
  const updates=[];
  for(const [id,pc] of mafiaPeers){
    let sender=pc.__mafiaAudioSender;
    if(!sender){
      sender=pc.getSenders().find(item=>item.track?.kind==="audio")||
        pc.getTransceivers().find(item=>item.receiver?.track?.kind==="audio")?.sender;
      pc.__mafiaAudioSender=sender||null;
    }
    if(sender){
      updates.push(sender.replaceTrack(track).catch(err=>console.warn("Mafia audio track attach",id,err)));
    }
  }
  await Promise.all(updates);
}
async function startMafiaPeerOffers(){
  for(const p of mafiaPlayers){
    if(p.user_id===currentUser.id)continue;
    const existing=mafiaPeers.get(p.user_id);
    if(existing&&["failed","closed"].includes(existing.connectionState)){existing.close();mafiaPeers.delete(p.user_id);}
    if(String(currentUser.id)<String(p.user_id)&&!mafiaPeers.has(p.user_id))createMafiaPeer(p.user_id,true);
  }
}
async function setMafiaSpeaker(){
  try{const id=byId("mafiaTurnSelect").value;if(!id)throw new Error("بازیکنی برای نوبت بعد انتخاب کن.");const {error}=await supabaseClient.rpc("mafia_set_speaker",{p_room_id:activeMafiaRoomId,p_speaker_id:id});if(error)throw error;await loadMafiaRoom();mafiaMessage("نوبت صحبت ثبت شد.");}
  catch(e){mafiaMessage(e.message||"ثبت نوبت انجام نشد. ابتدا اسکریپت SQL همراه بسته را اجرا کن.",true);}
}
async function kickMafiaPlayer(id){
  if(!confirm("این بازیکن از اتاق مافیا اخراج شود؟"))return;
  try{const {error}=await supabaseClient.rpc("mafia_kick_player",{p_room_id:activeMafiaRoomId,p_player_id:id});if(error)throw error;await loadMafiaRoom();mafiaMessage("بازیکن از اتاق اخراج شد.");}
  catch(e){mafiaMessage(e.message||"اخراج انجام نشد. ابتدا اسکریپت SQL همراه بسته را اجرا کن.",true);}
}
async function chooseMafiaModerator(){
  try{const id=byId("mafiaModeratorSelect").value;if(!id)throw new Error("یک گرداننده انتخاب کن.");const {error}=await supabaseClient.rpc("mafia_choose_moderator",{p_room_id:activeMafiaRoomId,p_moderator_id:id});if(error)throw error;await loadMafiaRoom();mafiaMessage("گرداننده انتخاب شد.");}
  catch(e){mafiaMessage(e.message,true);}
}
async function startMafiaGame(){
  try{if(!confirm("بازی شروع شود و نقش‌ها به‌صورت محرمانه پخش شوند؟"))return;const {error}=await supabaseClient.rpc("mafia_start_game",{p_room_id:activeMafiaRoomId});if(error)throw error;await loadMafiaRoom();mafiaMessage("بازی شروع شد؛ هر بازیکن فقط نقش خودش را می‌بیند.");}
  catch(e){mafiaMessage(e.message,true);}
}
async function setMafiaPhase(phase){
  try{const {error}=await supabaseClient.rpc("mafia_set_phase",{p_room_id:activeMafiaRoomId,p_phase:phase});if(error)throw error;await loadMafiaRoom();mafiaMessage("مرحله بازی تغییر کرد.");}
  catch(e){mafiaMessage(e.message,true);}
}

async function init(){
  // اجزای اصلی سایت، مخصوصاً کارت اعضا، نباید به اتصال سوپابیس وابسته باشند.
  const safeSetup=(label,fn)=>{
    try{fn();}
    catch(error){
      console.error("Friends Hub startup:",label,error);
      setStatus("بخشی از برنامه بارگذاری نشد ("+label+"): "+(error?.message||error),true);
    }
  };
  safeSetup("پنل ورود",createAuthPanel);
  const loginButton=byId("fhLogin");
  if(loginButton){loginButton.disabled=true;loginButton.textContent="در حال اتصال به سرور…";}
  setStatus("در حال آماده‌سازی اتصال امن به سرور…");
  safeSetup("فهرست اعضا",renderMembers);
  if(byId("fhAddMemberBtn"))byId("fhAddMemberBtn").addEventListener("click",addMemberToServer);
  safeSetup("گالری",setupGallery);
  safeSetup("موسیقی",setupMusic);
  safeSetup("مافیا",setupMafiaUI);
  safeSetup("گفت‌وگوی عمومی",setupPublicChat);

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

  if(byId("changeProfileAvatarBtn"))byId("changeProfileAvatarBtn").addEventListener("click",()=>byId("profileAvatarInput")?.click());
  if(byId("profileAvatarInput"))byId("profileAvatarInput").addEventListener("change",async event=>{
    const file=event.target.files?.[0];event.target.value="";
    if(file)await updateMyProfileAvatar(file);
  });
  if(byId("openChatBtn"))byId("openChatBtn").onclick=startChat;
  // Dedicated close handler for the private conversation (independent of modal delegation).
  if(byId("fhPrivateChatCloseBtn"))byId("fhPrivateChatCloseBtn").addEventListener("click",()=>closeModal("chat"));
  if(byId("chatForm"))byId("chatForm").addEventListener("submit",sendMessage);
  if(byId("voiceCallBtn"))byId("voiceCallBtn").onclick=()=>startCall("audio");
  if(byId("videoCallBtn"))byId("videoCallBtn").onclick=()=>startCall("video");
  if(byId("miniGameBtn"))byId("miniGameBtn").onclick=()=>alert("دعوت بازی هنوز فعال نشده است.");

  try{
    await ensureSupabaseClient();
    // ورود را بلافاصله پس از آماده‌شدن کلاینت فعال کن؛ بارگذاری داده‌های جانبی نباید آن را قفل کند.
    if(loginButton){loginButton.disabled=false;loginButton.textContent="ورود";}
    setStatus("اتصال سرور آماده است.");
  }catch(error){
    if(loginButton){loginButton.disabled=true;loginButton.textContent="اتصال برقرار نشد";}
    setPublicChatStatus("گفت‌وگوی عمومی به سرور وصل نشد: "+error.message,true);
    setStatus("اتصال سرور آماده نشد. "+error.message,true);
    return;
  }

  // Load independent server-backed sections concurrently to reduce startup wait time.
  const startupTasks=await Promise.allSettled([
    loadMemberRoster(),
    refreshSession(),
    loadSavedMedia(),
    loadPublicChat()
  ]);
  const taskNames=["فهرست اعضا","بازیابی نشست","گالری و موسیقی","گفت‌وگوی عمومی"];
  startupTasks.forEach((result,index)=>{
    if(result.status==="rejected"){
      console.warn("Friends Hub startup "+taskNames[index]+":",result.reason);
      if(index===3)setPublicChatStatus("گفت‌وگوی عمومی بارگذاری نشد: "+(result.reason?.message||"خطای شبکه"),true);
      else if(index===0||index===1)setStatus("اتصال برقرار است، اما "+taskNames[index]+" کامل نشد.",true);
    }
  });

  if(currentUser)connectPublicChatRealtime();
  if(currentUser)renderMafiaAuthState();
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init);
}else{
  init();
}