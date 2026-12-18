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
})();