(()=>{"use strict";
const $=id=>document.getElementById(id);
const views={
 home:[".welcome-panel"],
 chats:["#public-chat"],
 members:["#members"],
 games:["#gameCenter","#mafia"],
 more:["#gallery","#music","#about"]
};
const labels=[["home","⌂","خانه"],["chats","☏","گفت‌وگو"],["members","♙","اعضا"],["games","♟","بازی‌ها"],["more","•••","بیشتر"]];
let active="home";
function applyView(name){
 if(!views[name])return;
 active=name;
 document.body.dataset.fhView=name;
 document.querySelectorAll(".fh-nav-btn").forEach(b=>b.setAttribute("aria-current",b.dataset.view===name?"page":"false"));
 const selectors=Object.values(views).flat();
 selectors.forEach(sel=>document.querySelectorAll(sel).forEach(el=>el.classList.add("fh-view-hidden")));
 (views[name]||[]).forEach(sel=>document.querySelectorAll(sel).forEach(el=>el.classList.remove("fh-view-hidden")));
 const auth=$("fhAuthPanel");if(auth)auth.classList.remove("fh-view-hidden");
 const footer=document.querySelector("footer");if(footer)footer.classList.toggle("fh-view-hidden",name!=="more");
 window.scrollTo(0,0);
 closeDrawer();
}
function closeDrawer(){
 $("fhDrawer")?.classList.remove("open");
 $("fhDrawerBackdrop")?.classList.add("fh-view-hidden");
 document.body.classList.remove("fh-drawer-open");
}
function openDrawer(){
 $("fhDrawer")?.classList.add("open");
 $("fhDrawerBackdrop")?.classList.remove("fh-view-hidden");
 document.body.classList.add("fh-drawer-open");
}
function init(){
 if($("fhTopbar"))return;
 document.querySelector("main")?.classList.add("fh-shell-view");
 const top=document.createElement("header");top.id="fhTopbar";top.className="fh-topbar";
 top.innerHTML='<button class="fh-icon-btn" id="fhMenuBtn" aria-label="باز کردن منو">☰</button><div class="fh-brand"><span class="fh-brand-mark">FH</span><span>FRIENDS HUB</span></div><button class="fh-icon-btn" id="fhQuickHome" aria-label="رفتن به خانه">⌂</button>';
 document.body.append(top);
 const nav=document.createElement("nav");nav.className="fh-bottom-nav";nav.setAttribute("aria-label","منوی اصلی");
 nav.innerHTML=labels.map(([key,icon,label])=>'<button class="fh-nav-btn" data-view="'+key+'" type="button" aria-current="false"><span class="fh-nav-icon">'+icon+'</span><span>'+label+'</span></button>').join("");
 document.body.append(nav);
 const backdrop=document.createElement("div");backdrop.id="fhDrawerBackdrop";backdrop.className="fh-drawer-backdrop fh-view-hidden";
 const drawer=document.createElement("aside");drawer.id="fhDrawer";drawer.className="fh-drawer";drawer.setAttribute("aria-label","منوی بیشتر");
 drawer.innerHTML='<div class="fh-drawer-head"><button class="fh-icon-btn" id="fhDrawerClose" aria-label="بستن منو">×</button></div><div class="fh-drawer-profile"><div class="fh-drawer-avatar" id="fhDrawerAvatar">FH</div><div class="fh-drawer-user"><strong id="fhDrawerName">حساب من</strong><span>● آنلاین</span></div></div><button class="fh-drawer-edit" id="fhDrawerProfile" type="button">✎　ویرایش پروفایل</button><div class="fh-drawer-separator"></div><button class="fh-drawer-item fh-drawer-toggle" id="fhNotificationsToggle" type="button"><span>♟</span>اعلان‌ها <i class="fh-toggle" aria-hidden="true"></i></button><button class="fh-drawer-item" data-drawer-action="members" type="button"><span>♟</span>مدیریت اعضا</button><button class="fh-drawer-item" data-drawer-action="requests" type="button"><span>⬟</span>درخواست‌های عضویت <b id="fhRequestBadge" hidden>0</b></button><button class="fh-drawer-item" data-drawer-action="calls" type="button"><span>☎</span>تماس‌ها</button><button class="fh-drawer-item" data-drawer-action="games" type="button"><span>🎮</span>بازی‌ها</button><button class="fh-drawer-item" data-drawer-action="music" type="button"><span>♫</span>موسیقی</button><button class="fh-drawer-item" data-drawer-action="gallery" type="button"><span>▧</span>گالری</button><button class="fh-drawer-item fh-drawer-settings" data-drawer-action="settings" type="button"><span>⚙</span>تنظیمات</button><button class="fh-drawer-item" data-drawer-action="help" type="button"><span>?</span>راهنما و پشتیبانی</button><button class="fh-drawer-item fh-drawer-logout" id="fhDrawerLogout" type="button"><span>⇥</span>خروج از حساب</button><div class="fh-drawer-brand"><div>♛</div><strong>Friends Hub</strong><small>خانه دوستان؛ خانه خاطرات مشترک</small></div>';
 document.body.append(backdrop,drawer);
 nav.addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)applyView(b.dataset.view)});
 drawer.addEventListener("click",e=>{
  const action=e.target.closest("[data-drawer-action]")?.dataset.drawerAction;
  if(action){
   if(action==="members")applyView("members");
   else if(action==="games")applyView("games");
   else if(action==="music"||action==="gallery"||action==="settings"||action==="help"){applyView("more");const target=action==="music"?"music":action==="gallery"?"gallery":action==="settings"?"settings":"about";document.getElementById(target)?.scrollIntoView({behavior:"auto",block:"start"});}
   else if(action==="requests"){applyView("chats");document.getElementById("publicChatAdminRequests")?.scrollIntoView({behavior:"auto",block:"start"});}
   else if(action==="calls"){applyView("members");document.querySelector('[data-call]')?.scrollIntoView({behavior:"auto",block:"center"});}
  }
 });
 $("fhDrawerProfile").addEventListener("click",()=>{closeDrawer();const modal=$("profileModal");if(modal){modal.hidden=false;modal.classList.add("show");modal.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");}});
 const notificationButton=$("fhNotificationsToggle");
 const notificationEnabled=localStorage.getItem("fh-notifications-enabled")!=="false";
 notificationButton?.classList.toggle("is-off",!notificationEnabled);
 notificationButton?.addEventListener("click",()=>{const enabled=notificationButton.classList.toggle("is-off")===false;localStorage.setItem("fh-notifications-enabled",String(enabled));});
 $("fhDrawerLogout").addEventListener("click",()=>{closeDrawer();const logout=document.querySelector('[data-action="logout"],#logoutBtn,#signOutBtn,button[onclick*="logout"]');if(logout)logout.click();else window.dispatchEvent(new CustomEvent("fh:logout-request"));});
 const profileName=document.querySelector("#profileModal [data-profile-name],#profileModal h2,#profileModal h3");
 if(profileName&&$("fhDrawerName"))$("fhDrawerName").textContent=profileName.textContent.trim();

 $("fhMenuBtn").addEventListener("click",openDrawer);
 $("fhQuickHome").addEventListener("click",()=>applyView("home"));
 $("fhDrawerClose").addEventListener("click",closeDrawer);
 backdrop.addEventListener("click",closeDrawer);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeDrawer();const modal=$("profileModal");if(modal?.classList.contains("show")){modal.classList.remove("show");modal.hidden=true;modal.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");}}});
 document.addEventListener("click",e=>{const close=e.target.closest('[data-close="profile"]');if(close){const modal=$("profileModal");if(modal){modal.classList.remove("show");modal.hidden=true;modal.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");}}});
 applyView("home");
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();