(()=>{"use strict";
const $=id=>document.getElementById(id);
function init(){
 if($("fhMessengerRoot"))return;
 const root=document.createElement("div");root.id="fhMessengerRoot";
 root.innerHTML=[
 '<header class="fh-topbar"><button class="fh-icon-btn" id="fhMenuBtn" aria-label="منو">☰</button><div class="fh-brand"><span class="fh-brand-mark">FH</span><span>FRIENDS HUB</span></div><div class="fh-top-actions"><button class="fh-icon-btn" id="fhSearchBtn" aria-label="جست‌وجو">⌕</button><button class="fh-icon-btn" id="fhCreateBtn" aria-label="ساخت مورد جدید">＋</button></div></header>',
 '<main class="fh-app-main"><section id="fhAuthGate"><div id="fhAuthMount"></div></section><section id="fhMainUI" hidden>',
 '<div class="fh-page-heading"><div><p class="fh-eyebrow">YOUR SPACE</p><h1 id="fhPageTitle">گفت‌وگوها</h1></div><span class="fh-online-pill"><i></i> آنلاین</span></div>',
 '<div class="fh-section-tabs" id="fhSectionTabs"><button class="is-active" data-list-tab="chats">گفت‌وگوها</button><button data-list-tab="groups">گروه‌ها</button><button data-list-tab="channels">کانال‌ها</button></div>',
 '<section id="fhListView"><div id="fhListTools" class="fh-list-tools"><span id="fhListCount">گفت‌وگوهای شما</span><button id="fhNewDirectBtn" type="button">＋ گفت‌وگوی جدید</button></div><div id="fhItemsList"></div><div id="fhEmptyState" class="fh-empty-state" hidden><div class="fh-empty-art"><span>●</span><b>●</b><i>●</i></div><h2>هنوز گفت‌وگویی نداری!</h2><p>برای شروع، با شماره موبایل یک نفر گفت‌وگوی خصوصی بساز یا گروه و کانال خودت را ایجاد کن.</p><div class="fh-empty-actions"><button data-open-action="direct">جست‌وجوی کاربر</button><button data-open-action="group">ساخت گروه</button><button data-open-action="channel">ساخت کانال</button></div></div></section>',
 '<section id="fhChatView" hidden><div class="fh-chat-head"><button id="fhBackToList" class="fh-icon-btn" aria-label="بازگشت">›</button><div class="fh-chat-head-avatar" id="fhChatAvatar">FH</div><div class="fh-chat-head-copy"><strong id="fhChatTitle">گفت‌وگو</strong><small id="fhChatSubtitle">پیام‌رسان Friends Hub</small></div><button id="fhChatMembersBtn" class="fh-icon-btn" hidden title="افزودن عضو">＋</button></div><div id="fhMessageList" class="fh-message-list"><p class="fh-chat-placeholder">هنوز پیامی وجود ندارد. اولین پیام را بفرست!</p></div><form id="fhMessageForm" class="fh-message-form"><label class="fh-attach-btn" for="fhMessageFile" title="پیوست">📎</label><input id="fhMessageFile" type="file" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip" hidden><button id="fhRecordAudioBtn" class="fh-attach-btn" type="button" title="ضبط پیام صوتی">🎙️</button><input id="fhMessageInput" maxlength="4000" placeholder="پیامت را بنویس..." autocomplete="off" required><button type="submit" aria-label="ارسال">➤</button></form></section>',
 '<section id="fhChannelsView" hidden></section>',
 '<section id="fhContactsView" hidden><div class="fh-list-tools"><span>مخاطبین</span><button data-open-action="direct">＋ افزودن گفت‌وگو با شماره</button></div><div class="fh-empty-state"><h2>پیدا کردن افراد</h2><p>شماره موبایل شخص را با کد کشور وارد کن تا اگر حساب قابل جست‌وجو داشت، گفت‌وگوی خصوصی باز شود.</p><button data-open-action="direct">جست‌وجوی شماره</button></div></section>',
 '<section id="fhCallsView" hidden><div class="fh-empty-state"><h2>تماس‌ها</h2><p>سوابق تماس و تماس‌های ورودی در این بخش قرار می‌گیرند.</p></div></section>',
 '<section id="fhSettingsView" hidden><div class="fh-settings-card"><h2>تنظیمات حساب</h2><button id="fhEditProfileBtn">✎ ویرایش پروفایل</button><label class="fh-discovery-row"><span><strong>پیدا شدن با شماره موبایل</strong><small>اگر خاموش شود، دیگران با وارد کردن شماره‌ات نمی‌توانند پیدایت کنند.</small></span><input id="fhDiscoverableToggle" type="checkbox" checked></label><button id="fhLogoutBtn" class="fh-logout-btn">خروج از حساب</button></div></section>',
 '</section></main>',
 '<nav class="fh-bottom-nav"><button data-bottom-view="contacts"><span>♙</span><small>مخاطبین</small></button><button data-bottom-view="calls"><span>☎</span><small>تماس‌ها</small></button><button class="is-active" data-bottom-view="chats"><span>▤</span><small>گفت‌وگوها</small></button><button data-bottom-view="settings"><span>⚙</span><small>تنظیمات</small></button></nav>',
 '<div id="fhDrawerBackdrop" class="fh-drawer-backdrop" hidden></div><aside id="fhDrawer" class="fh-drawer" aria-label="منوی حساب"><div class="fh-drawer-head"><button id="fhDrawerClose" class="fh-icon-btn">×</button><strong>منوی حساب</strong></div><div class="fh-drawer-profile"><div class="fh-drawer-avatar" id="fhDrawerAvatar">FH</div><div><strong id="fhDrawerName">حساب من</strong><small>Friends Hub</small></div></div><button id="fhDrawerProfile">✎ ویرایش پروفایل</button><button data-bottom-view="settings">⚙ تنظیمات</button><button id="fhNotificationsBtn">🔔 فعال‌سازی اعلان‌ها</button><button id="fhDrawerLogout" class="fh-logout-btn">خروج از حساب</button></aside>',
 '<div id="fhActionModal" class="fh-action-modal" hidden><div class="fh-action-backdrop" data-action-close></div><section class="fh-action-card"><button class="fh-action-close" data-action-close>×</button><p class="fh-eyebrow">FRIENDS HUB</p><h2 id="fhActionTitle">شروع گفت‌وگو</h2><form id="fhActionForm"></form><p id="fhActionStatus" aria-live="polite"></p></section></div>',
 '<div id="fhToast" class="fh-toast" aria-live="polite"></div>'
 ].join("");
 document.body.appendChild(root);
 const auth=$("fhAuthPanel");if(auth)$("fhAuthMount").appendChild(auth);
 document.querySelectorAll("body > main .modal").forEach(modal=>document.body.appendChild(modal));
 const oldMain=document.querySelector("body > main");if(oldMain)oldMain.classList.add("fh-legacy-hidden");
 const oldHero=document.querySelector("body > header.hero");if(oldHero)oldHero.classList.add("fh-legacy-hidden");
 const oldNav=document.querySelector("body > nav.main-nav");if(oldNav)oldNav.classList.add("fh-legacy-hidden");
 const oldFooter=document.querySelector("body > footer");if(oldFooter)oldFooter.classList.add("fh-legacy-hidden");
 document.body.classList.add("fh-messenger-body");
 $("fhMenuBtn").addEventListener("click",()=>{$("fhDrawer").classList.add("open");$("fhDrawerBackdrop").hidden=false;});
 $("fhDrawerClose").addEventListener("click",closeDrawer);$("fhDrawerBackdrop").addEventListener("click",closeDrawer);
 $("fhSearchBtn").addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:open-action",{detail:{kind:"direct"}})));
 $("fhCreateBtn").addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:open-action",{detail:{kind:"menu"}})));
 $("fhNewDirectBtn").addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:open-action",{detail:{kind:"direct"}})));
 $("fhBackToList").addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:back-to-list")));
 $("fhChatMembersBtn").addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:add-group-member")));
 $("fhMessageForm").addEventListener("submit",e=>{e.preventDefault();window.dispatchEvent(new CustomEvent("fh:send-message"));});
 $("fhMessageFile").addEventListener("change",()=>window.dispatchEvent(new CustomEvent("fh:send-attachment")));\n $("fhRecordAudioBtn").addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:toggle-recording")));
 $("fhNotificationsBtn").addEventListener("click",async()=>{if(!("Notification" in window)){alert("اعلان در این محیط پشتیبانی نمی‌شود.");return;}const p=await Notification.requestPermission();$("fhNotificationsBtn").textContent=p==="granted"?"🔔 اعلان‌ها فعال است":"🔔 فعال‌سازی اعلان‌ها";});
 $("fhEditProfileBtn").addEventListener("click",()=>{if(typeof openOwnProfileEditor==="function")openOwnProfileEditor();});
 $("fhDrawerProfile").addEventListener("click",()=>{closeDrawer();if(typeof openOwnProfileEditor==="function")openOwnProfileEditor();});
 $("fhLogoutBtn").addEventListener("click",()=>{if(typeof logout==="function")logout();});
 $("fhDrawerLogout").addEventListener("click",()=>{closeDrawer();if(typeof logout==="function")logout();});
 document.querySelectorAll("[data-bottom-view]").forEach(b=>b.addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:bottom-view",{detail:{view:b.dataset.bottomView}}))));
 document.querySelectorAll("[data-list-tab]").forEach(b=>b.addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:list-tab",{detail:{tab:b.dataset.listTab}}))));
 document.querySelectorAll("[data-open-action]").forEach(b=>b.addEventListener("click",()=>window.dispatchEvent(new CustomEvent("fh:open-action",{detail:{kind:b.dataset.openAction}}))));
 document.querySelectorAll("[data-action-close]").forEach(b=>b.addEventListener("click",closeAction));
 $("fhActionForm").addEventListener("submit",e=>{e.preventDefault();window.dispatchEvent(new CustomEvent("fh:submit-action"));});
 $("fhDiscoverableToggle").addEventListener("change",e=>window.dispatchEvent(new CustomEvent("fh:discoverability",{detail:{enabled:e.target.checked}})));
 window.addEventListener("fh:show-auth",()=>{ $("fhAuthGate").hidden=false;$("fhMainUI").hidden=true;document.querySelector(".fh-bottom-nav").hidden=true;$("fhMenuBtn").hidden=true;$("fhSearchBtn").hidden=true;$("fhCreateBtn").hidden=true;});
 window.addEventListener("fh:show-app",()=>{ $("fhAuthGate").hidden=true;$("fhMainUI").hidden=false;document.querySelector(".fh-bottom-nav").hidden=false;$("fhMenuBtn").hidden=false;$("fhSearchBtn").hidden=false;$("fhCreateBtn").hidden=false;});
}
function closeDrawer(){$("fhDrawer")?.classList.remove("open");if($("fhDrawerBackdrop"))$("fhDrawerBackdrop").hidden=true;}
function closeAction(){if($("fhActionModal"))$("fhActionModal").hidden=true;}
window.fhCloseAction=closeAction;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();