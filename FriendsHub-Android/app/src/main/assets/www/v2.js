/* Friends Hub v2 — Game Center + public room calls */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const quiz = [
    {q:"کدام ساز معمولاً چهار سیم دارد؟",a:["فلوت","ویولن","ترومپت","تیمپانی"],c:1},
    {q:"پایتخت ژاپن کدام شهر است؟",a:["سئول","پکن","توکیو","بانکوک"],c:2},
    {q:"کدام سیاره به سیاره سرخ معروف است؟",a:["مریخ","زهره","مشتری","عطارد"],c:0},
    {q:"آهنگساز «چهارفصل» کیست؟",a:["باخ","ویوالدی","شوپن","بتهوون"],c:1},
    {q:"کدام عدد اول است؟",a:["21","27","29","33"],c:2},
    {q:"واحد اندازه‌گیری فرکانس چیست؟",a:["متر","هرتز","ژول","وات"],c:1}
  ];
  let client=null, user=null, profile=null, room=null, channel=null, localRound=0, localScore=0, localLocked=false;
  const escape = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function injectStyles(){
    if($("fhV2Style")) return;
    const link=document.createElement("link"); link.id="fhV2Style"; link.rel="stylesheet"; link.href="v2.css"; document.head.append(link);
  }
  function injectUI(){
    if($("gameCenter")?.dataset.fhGameCenterReady==="true") return;
    const nav=document.querySelector(".main-nav");
    if(nav&&!nav.querySelector('a[href="#gameCenter"]')){const a=document.createElement("a");a.href="#gameCenter";a.textContent="🎮 بازی‌ها";nav.insertBefore(a,nav.children[2]||null);}
    const main=document.querySelector("main");
    const section=$("gameCenter")||document.createElement("section");
    section.id="gameCenter"; section.className="content-section fh-game-center";
    section.dataset.fhGameCenterReady="true";
    section.innerHTML=`
      <div class="section-heading"><div><p class="section-kicker">FRIENDS HUB ARCADE</p><h2>🎮 مرکز بازی‌ها</h2></div><span class="section-note">بازی تکی یا رقابت زنده با دوستان</span></div>
      <div class="fh-game-grid">
        <article class="fh-game-card featured"><div class="fh-game-icon">⚡</div><span class="fh-game-tag">LIVE MULTIPLAYER</span><h3>مسابقه اطلاعات عمومی</h3><p>اتاق بساز، دوستانت را دعوت کن و هم‌زمان به سؤال‌ها جواب بده.</p><button id="fhCreateRoom" class="fh-gold-btn">ساخت اتاق بازی</button></article>
        <article class="fh-game-card"><div class="fh-game-icon">🧠</div><span class="fh-game-tag">SINGLE PLAYER</span><h3>چالش ذهنی</h3><p>شش مرحله سؤال زمان‌دار؛ رکورد خودت را بهتر کن.</p><button id="fhSoloStart" class="fh-outline-btn">شروع بازی تکی</button></article>
        <article class="fh-game-card"><div class="fh-game-icon">🚪</div><span class="fh-game-tag">JOIN FRIENDS</span><h3>ورود به اتاق</h3><p>کد اتاقی را که دوستت فرستاده وارد کن.</p><div class="fh-join-row"><input id="fhRoomCode" maxlength="6" placeholder="کد ۶ رقمی"><button id="fhJoinRoom" class="fh-outline-btn">ورود</button></div></article>
      </div>
      <div id="fhGameStatus" class="fh-game-status" aria-live="polite">برای بازی آنلاین وارد حساب کاربری شو.</div>
      <div id="fhGameRoom" class="fh-room" hidden></div>
      <div id="fhSoloGame" class="fh-solo" hidden></div>`;
    if(!section.isConnected) main.append(section);
    const chat=document.querySelector("#publicChat .public-chat-card");
    if(chat&&!$("fhPublicAudio")){
      const controls=document.createElement("div"); controls.className="fh-call-bar";
      controls.innerHTML='<div><strong>اتاق تماس گروهی</strong><small>همه اعضا با همین دکمه وارد اتاق مشترک می‌شوند.</small></div><div class="fh-call-actions"><button id="fhPublicAudio" class="fh-outline-btn">📞 تماس صوتی</button><button id="fhPublicVideo" class="fh-gold-btn">🎥 تماس تصویری</button></div>';
      chat.append(controls);
    }
    if(!$("fhGameModal")){
      const modal=document.createElement("div"); modal.id="fhGameModal"; modal.className="fh-game-modal"; modal.hidden=true;
      modal.innerHTML='<div class="fh-game-backdrop" id="fhCloseGame"></div><section class="fh-game-dialog"><button class="fh-game-x" id="fhGameX" aria-label="بستن">×</button><div id="fhGameModalContent"></div></section>';
      document.body.append(modal);
    }
  }
  function status(msg,error=false){const el=$("fhGameStatus");if(el){el.textContent=msg;el.classList.toggle("error",error);}}
  function openModal(html){$("fhGameModalContent").innerHTML=html;$("fhGameModal").hidden=false;}
  function closeModal(){$("fhGameModal").hidden=true;}
  function makeCode(){return String(Math.floor(100000+Math.random()*900000));}
  function requireLogin(){if(!user||!profile){status("برای بازی آنلاین ابتدا وارد حساب شو.",true);return false;}return true;}
  async function createRoom(){
    if(!requireLogin()||!client)return;
    status("در حال ساخت اتاق...");
    const code=makeCode();
    const first=quiz[0];
    const {data,error}=await client.from("game_rooms").insert({room_code:code,host_id:user.id,game_type:"quiz",status:"waiting",round:0,question:{q:first.q,a:first.a,c:first.c}}).select().single();
    if(error){status("ساخت اتاق انجام نشد. ابتدا migration نسخه دوم باید روی Supabase اجرا شود.",true);return;}
    room=data; await joinRoomById(data.id,code);
  }
  async function joinRoom(){
    if(!requireLogin()||!client)return;
    const code=$("fhRoomCode").value.trim();
    if(!/^\d{6}$/.test(code)){status("کد اتاق باید ۶ رقم باشد.",true);return;}
    const {data,error}=await client.from("game_rooms").select("*").eq("room_code",code).eq("status","waiting").maybeSingle();
    if(error||!data){status("اتاقی با این کد پیدا نشد یا بازی شروع شده است.",true);return;}
    room=data; await joinRoomById(data.id,code);
  }
  async function joinRoomById(id,code){
    const {error}=await client.from("game_players").insert({room_id:id,user_id:user.id,display_name:profile.display_name});
    if(error && error.code!=="23505"){status("ورود به اتاق انجام نشد: "+error.message,true);return;}
    $("fhSoloGame").hidden=true; $("fhGameRoom").hidden=false;
    renderRoom(code);
    await refreshRoom();
    if(channel)await client.removeChannel(channel);
    channel=client.channel("fh-game-"+id)
      .on("postgres_changes",{event:"*",schema:"public",table:"game_rooms",filter:"id=eq."+id},refreshRoom)
      .on("postgres_changes",{event:"*",schema:"public",table:"game_players",filter:"room_id=eq."+id},refreshPlayers)
      .subscribe();
  }
  function renderRoom(code){
    $("fhGameRoom").innerHTML=`<div class="fh-room-head"><div><span class="fh-game-tag">PRIVATE GAME ROOM</span><h3>اتاق مسابقه</h3><p>کد دعوت: <b id="fhRoomCodeDisplay">${escape(code)}</b></p></div><button id="fhCopyCode" class="fh-outline-btn">کپی کد</button></div>
      <div class="fh-room-layout"><div class="fh-question-panel"><div id="fhRoundLabel" class="fh-game-tag">آماده‌سازی</div><h3 id="fhQuestion">منتظر میزبان...</h3><div id="fhAnswers" class="fh-answers"></div><p id="fhAnswerStatus" class="fh-game-status"></p><div class="fh-host-controls" id="fhHostControls"></div></div>
      <aside class="fh-player-panel"><h4>بازیکنان حاضر</h4><div id="fhPlayers"></div></aside></div>`;
    $("fhCopyCode").onclick=()=>navigator.clipboard?.writeText(code).then(()=>status("کد اتاق کپی شد.")).catch(()=>status("کد اتاق: "+code));
    refreshPlayers();
  }
  async function refreshRoom(){
    if(!room)return;
    const {data,error}=await client.from("game_rooms").select("*").eq("id",room.id).single();
    if(error)return; room=data;
    $("fhRoundLabel").textContent=room.status==="finished"?"پایان بازی":"مرحله "+(room.round+1)+" از "+quiz.length;
    $("fhQuestion").textContent=room.question?.q||"منتظر شروع بازی...";
    const answers=$("fhAnswers"); answers.innerHTML="";
    (room.question?.a||[]).forEach((a,i)=>{const b=document.createElement("button");b.className="fh-answer-btn";b.textContent=a;b.onclick=()=>answer(i);answers.append(b);});
    const host=room.host_id===user.id;
    $("fhHostControls").innerHTML=host?(room.status==="waiting"?'<button id="fhStartGame" class="fh-gold-btn">شروع مسابقه</button>':room.status==="finished"?"بازی تمام شد":(room.round>=quiz.length-1?'<button id="fhFinishGame" class="fh-gold-btn">پایان بازی</button>':'<button id="fhNextRound" class="fh-gold-btn">مرحله بعد</button>')):"";
    if($("fhStartGame"))$("fhStartGame").onclick=()=>advance(0,"playing");
    if($("fhNextRound"))$("fhNextRound").onclick=()=>advance(room.round+1,"playing");
    if($("fhFinishGame"))$("fhFinishGame").onclick=()=>client.from("game_rooms").update({status:"finished"}).eq("id",room.id).then(({error})=>{if(error)status(error.message,true);else refreshRoom();});
    if(room.status==="finished")$("fhAnswerStatus").textContent="مسابقه به پایان رسید. امتیازها را در فهرست بازیکنان ببین.";
    else if(room.status==="waiting")$("fhAnswerStatus").textContent="وقتی همه وارد شدند، میزبان بازی را شروع می‌کند.";
  }
  async function refreshPlayers(){
    if(!room)return;
    const {data,error}=await client.from("game_players").select("*").eq("room_id",room.id).order("joined_at");
    if(error)return;
    const box=$("fhPlayers"); if(!box)return;
    box.innerHTML=(data||[]).map(p=>'<div class="fh-player"><span>'+escape(p.display_name)+'</span><b>'+p.score+'</b></div>').join("");
  }
  async function answer(index){
    if(!room||room.status!=="playing")return;
    const {error}=await client.rpc("fh_submit_game_answer",{p_room_id:room.id,p_answer_index:index});
    if(error){$("fhAnswerStatus").textContent="ثبت پاسخ انجام نشد: "+error.message;return;}
    $("fhAnswerStatus").textContent="پاسخت ثبت شد؛ منتظر بقیه بازیکنان بمان.";
    document.querySelectorAll(".fh-answer-btn").forEach(b=>b.disabled=true);
    refreshPlayers();
  }
  async function advance(round,statusValue){
    const next=quiz[Math.min(round,quiz.length-1)];
    const {error}=await client.from("game_rooms").update({round,question:{q:next.q,a:next.a,c:next.c},status:statusValue}).eq("id",room.id);
    if(error){status("تغییر مرحله انجام نشد: "+error.message,true);return;}
    refreshRoom();
  }
  function soloStart(){localRound=0;localScore=0;localLocked=false;$("fhGameRoom").hidden=true;$("fhSoloGame").hidden=false;renderSolo();}
  function renderSolo(){
    const q=quiz[localRound]; if(!q){$("fhSoloGame").innerHTML='<div class="fh-result"><div class="fh-game-icon">🏆</div><h3>آفرین! چالش تمام شد.</h3><p>امتیاز تو: <b>'+localScore+' از '+quiz.length+'</b></p><button id="fhSoloAgain" class="fh-gold-btn">دوباره بازی کن</button></div>';$("fhSoloAgain").onclick=soloStart;return;}
    $("fhSoloGame").innerHTML='<div class="fh-solo-top"><span class="fh-game-tag">SOLO CHALLENGE</span><b>امتیاز: '+localScore+'</b></div><div class="fh-progress"><i style="width:'+((localRound+1)/quiz.length*100)+'%"></i></div><h3>'+escape(q.q)+'</h3><div class="fh-answers">'+q.a.map((a,i)=>'<button class="fh-answer-btn" data-answer="'+i+'">'+escape(a)+'</button>').join("")+'</div><p id="fhSoloFeedback" class="fh-game-status"></p>';
    $("fhSoloGame").querySelectorAll("[data-answer]").forEach(b=>b.onclick=()=>{if(localLocked)return;localLocked=true;const ok=Number(b.dataset.answer)===q.c;if(ok)localScore++;$("fhSoloFeedback").textContent=ok?"درست گفتی! ✨":"این بار نه؛ پاسخ درست: "+q.a[q.c];setTimeout(()=>{localRound++;localLocked=false;renderSolo();},1050);});
  }
  function openPublicCall(mode){
    if(!requireLogin())return;
    const roomName="FriendsHub-Public-Common-Room";
    const flags=mode==="audio"?"#config.startWithVideoMuted=true&config.startWithAudioMuted=false":"#config.startWithVideoMuted=false&config.startWithAudioMuted=false";
    const callUrl="https://meet.jit.si/"+roomName+flags;
    // داخل APK در همان WebView باز می‌شود تا تماس به پنجره‌ی خالی وابسته نباشد.
    window.location.assign(callUrl);
  }
  function init(){
    injectStyles();injectUI();
    $("fhCreateRoom").onclick=createRoom;$("fhJoinRoom").onclick=joinRoom;$("fhSoloStart").onclick=soloStart;
    $("fhPublicAudio").onclick=()=>openPublicCall("audio");$("fhPublicVideo").onclick=()=>openPublicCall("video");
    $("fhCloseGame").onclick=closeModal;$("fhGameX").onclick=closeModal;
    const started=Date.now();
    const timer=setInterval(()=>{
      if(window.supabaseClient && window.currentUser){clearInterval(timer);client=window.supabaseClient;user=window.currentUser;profile=window.currentProfile;}
      else if(Date.now()-started>20000)clearInterval(timer);
    },300);
    // Lexical globals from app.js are shared by classic scripts.
    const sync=setInterval(()=>{if(typeof currentUser!=="undefined"&&currentUser){client=supabaseClient;user=currentUser;profile=currentProfile;}else if(typeof currentUser!=="undefined"){user=null;profile=null;}},700);
    setTimeout(()=>clearInterval(sync),86400000);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();