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
 drawer.innerHTML='<div class="fh-drawer-head"><strong class="fh-drawer-title">FRIENDS HUB</strong><button class="fh-icon-btn" id="fhDrawerClose" aria-label="بستن منو">×</button></div>'+labels.map(([key,icon,label])=>'<button class="fh-drawer-item" data-drawer-view="'+key+'" type="button"><span>'+icon+'</span>'+label+'</button>').join("")+'<div style="border-top:1px solid var(--fh-line);margin:14px 0"></div><button class="fh-drawer-item" data-drawer-view="more" type="button"><span>▧</span>گالری و موسیقی</button>';
 document.body.append(backdrop,drawer);
 nav.addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)applyView(b.dataset.view)});
 drawer.addEventListener("click",e=>{const b=e.target.closest("[data-drawer-view]");if(b)applyView(b.dataset.drawerView)});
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