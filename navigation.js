/* Friends Hub V2 — app-like page navigation. Existing feature DOM is moved, never recreated. */
(()=>{"use strict";
const routes=[
 {id:"home",title:"خانه",icon:"⌂"},
 {id:"members",title:"اعضای گروه",icon:"♙"},
 {id:"public-chat",title:"گفت‌وگوی عمومی",icon:"▤"},
 {id:"gallery",title:"گالری خاطرات",icon:"▧"},
 {id:"music",title:"اتاق موسیقی",icon:"♫"},
 {id:"mafia",title:"اتاق مافیا",icon:"♜"},
 {id:"about",title:"درباره ما",icon:"✦"},
 {id:"account",title:"حساب کاربری",icon:"◉"}
];
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function init(){
 const main=document.querySelector("main");if(!main||document.querySelector(".fh-app-shell"))return;
 const original=[...main.children];
 const welcome=original.find(n=>n.classList.contains("welcome-panel"));
 const members=original.find(n=>n.id==="members");
 const pub=original.find(n=>n.id==="public-chat");
 const gallery=original.find(n=>n.id==="gallery");
 const music=original.find(n=>n.id==="music");
 const mafia=original.find(n=>n.id==="mafia");
 const about=original.find(n=>n.id==="about");
 const auth=document.getElementById("fhAuthPanel");
 const sections={members,pub,gallery,music,mafia,about,auth};
 const shell=el("div","fh-app-shell");
 const top=el("header","fh-app-topbar");
 const brand=el("a","fh-app-brand");brand.href="#home";brand.innerHTML='<span class="fh-brand-orb">FH</span><span><b>FRIENDS HUB</b><small>خانه دوستان؛ خانه خاطرات مشترک</small></span>';
 const topActions=el("div","fh-top-actions");
 const status=el("span","fh-live-indicator","● آنلاین");
 const accountBtn=el("button","fh-top-account","حساب من");accountBtn.type="button";accountBtn.dataset.route="account";
 topActions.append(status,accountBtn);top.append(brand,topActions);
 const nav=el("nav","fh-bottom-nav");nav.setAttribute("aria-label","ناوبری اصلی");
 const pages=el("div","fh-pages");
 const pageMap={};
 function makePage(id,title,description){
  const page=el("section","fh-page");page.id="fh-page-"+id;page.dataset.page=id;
  const heading=el("div","fh-page-heading");
  const back=el("button","fh-back-btn","← بازگشت");back.type="button";back.dataset.back="true";
  const meta=el("div","fh-page-meta");meta.append(el("p","fh-page-kicker","FRIENDS HUB"),el("h1","",title));
  if(description)meta.append(el("p","fh-page-description",description));
  heading.append(back,meta);page.append(heading);pages.append(page);pageMap[id]=page;return page;
 }
 const home=makePage("home","خوش اومدی به جمع خودمون","همه‌چیز برای گپ، بازی، موسیقی و خاطره؛ در یک خانه.");
 if(welcome)home.append(welcome);
 const dash=el("div","fh-dashboard");
 dash.innerHTML='<div class="fh-dashboard-intro"><span>YOUR PRIVATE UNIVERSE</span><h2>هر چیزی که برای جمع‌مون لازمه، همین‌جاست.</h2><p>برای ورود به هر بخش، کارت مربوط به آن را انتخاب کن.</p></div><div class="fh-feature-grid"></div>';
 const grid=dash.querySelector(".fh-feature-grid");
 const cards=[
  ["public-chat","گفت‌وگوی عمومی","پیام‌ها و گفت‌وگوی جمعی","▤"],
  ["members","گفت‌وگوی خصوصی","اعضا و شروع گفت‌وگوی دونفره","♙"],
  ["mafia","اتاق مافیا","ساخت اتاق و بازی گروهی","♜"],
  ["music","اتاق موسیقی","آهنگ‌های مشترک گروه","♫"],
  ["gallery","گالری خاطرات","عکس‌ها و ویدئوهای جمع","▧"],
  ["account","حساب کاربری","ورود و مدیریت حساب","◉"],
  ["about","درباره ما","داستان خانه دوستان","✦"]
 ];
 cards.forEach(([id,title,desc,icon])=>{const b=el("button","fh-feature-card");b.type="button";b.dataset.route=id;b.innerHTML='<span class="fh-feature-icon">'+icon+'</span><span class="fh-feature-copy"><b></b><small></small></span><span class="fh-feature-arrow">↗</span>';b.querySelector("b").textContent=title;b.querySelector("small").textContent=desc;grid.append(b);});
 home.append(dash);
 const pageDefs=[
  ["members","اعضای گروه","یک نفر را انتخاب کن تا پروفایلش را ببینی یا گفت‌وگوی خصوصی را شروع کنی.",members],
  ["public-chat","گفت‌وگوی عمومی","اتاق اصلی جمع؛ پیام، عکس، ویدئو و پیام صوتی.",pub],
  ["gallery","گالری خاطرات","لحظه‌هایی که می‌خواهیم برای همیشه نگه داریم.",gallery],
  ["music","اتاق موسیقی","موسیقی‌های مشترک گروه را گوش بده و آهنگ تازه اضافه کن.",music],
  ["mafia","اتاق مافیا","اتاق بساز، دوستانت را دعوت کن و بازی را شروع کن.",mafia],
  ["about","درباره ما","دوستی، موسیقی و خاطره.",about],
  ["account","حساب کاربری","برای استفاده از امکانات گروه وارد حساب خودت شو.",auth]
 ];
 pageDefs.forEach(([id,title,desc,node])=>{const p=makePage(id,title,desc);if(node)p.append(node);});
 if(!auth){const p=pageMap.account;p.append(el("p","fh-empty-account","پنل ورود هنوز آماده نشده؛ صفحه را تازه‌سازی کن."));}
 original.filter(n=>!Object.values(sections).includes(n)&&n!==welcome).forEach(n=>{if(n.parentNode===main)n.remove();});
 main.replaceChildren(shell);shell.append(top,pages,nav);
 const navItems=[["home","خانه","⌂"],["public-chat","گفت‌وگو","▤"],["members","اعضا","♙"],["music","موسیقی","♫"],["account","حساب","◉"]];
 navItems.forEach(([id,label,icon])=>{const b=el("button","fh-nav-item");b.type="button";b.dataset.route=id;b.innerHTML='<span></span><small></small>';b.querySelector("span").textContent=icon;b.querySelector("small").textContent=label;nav.append(b);});
 let current="home";
 function go(id,replace=false){
  if(!pageMap[id])id="home";current=id;
  Object.entries(pageMap).forEach(([key,page])=>{page.hidden=key!==id;page.classList.toggle("is-active",key===id);});
  shell.querySelectorAll("[data-route]").forEach(b=>b.classList.toggle("active",b.dataset.route===id));
  if(!replace)history.replaceState(null,"","#"+id);
  try{window.scrollTo({top:0,behavior:"smooth"});}catch(_){try{window.scrollTo(0,0);}catch(__){}}
  if(window.FriendsHubCinematic?.page)window.FriendsHubCinematic.page(id);
 }
 shell.addEventListener("click",e=>{
  const route=e.target.closest("[data-route]");if(route){go(route.dataset.route);return;}
  if(e.target.closest("[data-back]"))go("home");
 });
 brand.addEventListener("click",e=>{e.preventDefault();go("home");});
 window.addEventListener("hashchange",()=>{const id=location.hash.slice(1);if(pageMap[id]&&id!==current)go(id,true);});
 go(routes.some(r=>r.id===location.hash.slice(1))?location.hash.slice(1):"home",true);
 window.FriendsHubNavigation={go,get current(){return current;}};
 // Reveal the app only after its page shell and initial route are mounted.
 window.FriendsHubHideStartupSplash?.();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();