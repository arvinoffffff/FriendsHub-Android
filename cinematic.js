/* Friends Hub V2 cinematic micro-interactions */
(()=> {
  const toast=(title,message)=>{
    let el=document.querySelector(".fh-toast");
    if(!el){el=document.createElement("div");el.className="fh-toast";el.setAttribute("role","status");document.body.appendChild(el);}
    el.innerHTML="<strong></strong><span></span>";
    el.querySelector("strong").textContent=title;
    el.querySelector("span").textContent=message;
    el.classList.add("show");
    clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove("show"),4200);
  };
  let audioCtx=null,lastSound=0;
  const sound=(kind="message")=>{
    const now=Date.now();if(now-lastSound<650)return;lastSound=now;
    try{
      const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
      audioCtx=audioCtx||new C();if(audioCtx.state==="suspended")audioCtx.resume();
      const t=audioCtx.currentTime;
      const notes=kind==="call"?[392,523.25,659.25]:[660,880];
      notes.forEach((freq,i)=>{
        const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
        osc.type="sine";osc.frequency.setValueAtTime(freq,t+i*.16);
        gain.gain.setValueAtTime(.0001,t+i*.16);
        gain.gain.exponentialRampToValueAtTime(kind==="call"?.075:.035,t+i*.16+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,t+i*.16+.32);
        osc.connect(gain);gain.connect(audioCtx.destination);osc.start(t+i*.16);osc.stop(t+i*.16+.34);
      });
    }catch(_){}
  };
  document.addEventListener("pointerdown",()=>{if(audioCtx?.state==="suspended")audioCtx.resume().catch(()=>{});},{once:true});
  document.addEventListener("click",e=>{
    const link=e.target.closest('a[href^="#"]');if(!link)return;
    const target=document.querySelector(link.getAttribute("href"));if(!target)return;
    target.classList.remove("fh-arrive");requestAnimationFrame(()=>target.classList.add("fh-arrive"));
  });
  const style=document.createElement("style");style.textContent=".fh-arrive{animation:fhArrive .48s cubic-bezier(.2,.8,.2,1)}@keyframes fhArrive{from{opacity:.55;transform:translateY(12px)}to{opacity:1;transform:none}}";document.head.appendChild(style);
  const seen=new WeakSet();
  const watch=()=>{
    const call=document.getElementById("fhIncomingCall");
    if(call&&!seen.has(call)){seen.add(call);sound("call");toast("تماس ورودی","درخواست تماس جدید دریافت شد.");}
  };
  new MutationObserver(watch).observe(document.documentElement,{childList:true,subtree:true});
  const pageTitles={home:"خانه",members:"اعضای گروه","public-chat":"گفت‌وگوی عمومی",gallery:"گالری خاطرات",music:"اتاق موسیقی",mafia:"اتاق مافیا",about:"درباره ما",account:"حساب کاربری"};
  window.FriendsHubCinematic={
    notify:(title,message)=>{sound("message");toast(title,message);},
    page:(id)=>{document.documentElement.dataset.fhPage=id;document.title=(pageTitles[id]||"Friends Hub")+" | Friends Hub";},
    callAlert:(name)=>{sound("call");toast("تماس ورودی",name?("درخواست تماس از "+name):"درخواست تماس جدید دریافت شد.");}
  };

  // Animated Friends Hub startup mark
  const showStartupMark=()=>{
    let splash=document.getElementById("fh-startup-splash");
    let css=null;
    if(!splash){
      splash=document.createElement("div");
    splash.id="fh-startup-splash";
    splash.setAttribute("role","img");
    splash.setAttribute("aria-label","Friends Hub");
    splash.innerHTML='<div class="fh-splash-orbit fh-splash-orbit-one"></div><div class="fh-splash-orbit fh-splash-orbit-two"></div><div class="fh-splash-logo">FH</div><div class="fh-splash-name">FRIENDS <span>HUB</span></div><div class="fh-splash-tagline">خانه دوستان؛ خانه خاطرات مشترک</div><div class="fh-splash-progress"><i></i></div>';
    css=document.createElement("style");
    css.textContent=`
      #fh-startup-splash{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#202b42 0%,#101522 48%,#090d16 100%);color:#f5e7b6;opacity:1;transition:opacity .55s ease,visibility .55s ease}
      #fh-startup-splash.is-leaving{opacity:0;visibility:hidden;pointer-events:none}
      .fh-splash-logo{position:relative;z-index:2;width:104px;height:104px;display:grid;place-items:center;border:1px solid #e3c36a;border-radius:30px;background:linear-gradient(145deg,#29364d,#111827);box-shadow:0 0 24px #d6b65d55,inset 0 0 22px #d6b65d22;color:#f2d47d;font:800 42px/1 Arial,sans-serif;letter-spacing:-2px;animation:fhLogoReveal 1.15s cubic-bezier(.2,.8,.2,1) both,fhLogoFloat 2.4s ease-in-out 1.15s infinite}
      .fh-splash-orbit{position:absolute;width:154px;height:154px;border:1px solid #d6b65d66;border-radius:38px;transform:rotate(45deg);animation:fhOrbit 3s linear infinite}
      .fh-splash-orbit-two{width:190px;height:190px;border-color:#d6b65d33;animation-direction:reverse;animation-duration:4.5s}
      .fh-splash-name{margin-top:30px;font:800 21px/1.3 Arial,sans-serif;letter-spacing:4px;animation:fhTextReveal .8s .35s both}
      .fh-splash-name span{color:#e5c76c}
      .fh-splash-tagline{margin-top:9px;color:#aeb8c9;font:500 12px/1.8 Tahoma,sans-serif;animation:fhTextReveal .8s .55s both}
      .fh-splash-progress{width:116px;height:2px;margin-top:27px;background:#ffffff20;overflow:hidden;border-radius:5px}
      .fh-splash-progress i{display:block;width:45%;height:100%;background:#e5c76c;box-shadow:0 0 9px #e5c76c;animation:fhProgress 1.7s ease-in-out infinite}
      @keyframes fhLogoReveal{from{opacity:0;transform:scale(.55) rotate(-18deg);filter:blur(8px)}to{opacity:1;transform:scale(1) rotate(0);filter:blur(0)}}
      @keyframes fhLogoFloat{0%,100%{translate:0 0}50%{translate:0 -7px}}
      @keyframes fhOrbit{to{rotate:405deg}}
      @keyframes fhTextReveal{from{opacity:0;translate:0 10px}to{opacity:1;translate:0 0}}
      @keyframes fhProgress{from{translate:-130% 0}to{translate:260% 0}}
      @media(prefers-reduced-motion:reduce){#fh-startup-splash *{animation:none!important}}
    `;
    document.head.appendChild(css);
    }
    if(!splash.isConnected)document.body.appendChild(splash);
    window.FriendsHubHideStartupSplash=()=>{if(!splash||!splash.isConnected)return;splash.classList.add("is-leaving");window.setTimeout(()=>{splash.remove();css?.remove();},650);};
  };
  // The script is loaded at the end of body, so render the splash immediately.
  // Do not wait for DOMContentLoaded: other startup scripts may delay that event.
  showStartupMark();

})();