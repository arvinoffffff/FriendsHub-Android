/* Friends Hub Arcade — multiplayer games, invitations and room chat */
(() => {
"use strict";
const $=id=>document.getElementById(id);
const questions=[
{q:"کدام ساز معمولاً چهار سیم دارد؟",a:["فلوت","ویولن","ترومپت","تیمپانی"],c:1},
{q:"پایتخت ژاپن کدام شهر است؟",a:["سئول","پکن","توکیو","بانکوک"],c:2},
{q:"کدام سیاره به سیاره سرخ معروف است؟",a:["مریخ","زهره","مشتری","عطارد"],c:0},
{q:"آهنگساز «چهارفصل» کیست؟",a:["باخ","ویوالدی","شوپن","بتهوون"],c:1},
{q:"کدام عدد اول است؟",a:["21","27","29","33"],c:2},
{q:"واحد اندازه‌گیری فرکانس چیست؟",a:["متر","هرتز","ژول","وات"],c:1}
];
const names={quiz:"مسابقه اطلاعات عمومی",tic_tac_toe:"دوز",rps:"سنگ، کاغذ، قیچی",number_guess:"حدس عدد"};
let db=null,me=null,myProfile=null,activeRoom=null,roomChannel=null,roomPlayers=[],soloState=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function session(){try{db=typeof supabaseClient!=="undefined"?supabaseClient:db;me=typeof currentUser!=="undefined"?currentUser:me;myProfile=typeof currentProfile!=="undefined"?currentProfile:myProfile;}catch(_){}return !!(db&&me&&myProfile);}
function say(s,bad=false){const e=$("fhArcadeStatus");if(e){e.textContent=s;e.classList.toggle("error",bad);}}
function addCss(){
if($("fhArcadeStyle"))return;
const s=document.createElement("style");s.id="fhArcadeStyle";
s.textContent=".fh-arcade-tools{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.fh-arcade-card-actions{display:flex;gap:7px;flex-wrap:wrap}.fh-room-chat{margin-top:18px;border-top:1px solid #354057;padding-top:12px}.fh-room-chat-messages{height:170px;overflow:auto;background:#0d1421;border-radius:10px;padding:9px}.fh-room-chat-message{font-size:12px;padding:5px 0;border-bottom:1px solid #263248;overflow-wrap:anywhere}.fh-room-chat-message b{color:#e5c76c}.fh-room-chat-form{display:flex;gap:6px;margin-top:8px}.fh-room-chat-form input,.fh-guess-form input{min-width:0;flex:1;background:#0d1421;color:#fff;border:1px solid #39445b;border-radius:9px;padding:10px}.fh-room-chat-form button{border:0;border-radius:9px;padding:8px 13px;background:#d6b85c;color:#172033}.fh-ttt-board{display:grid;grid-template-columns:repeat(3,minmax(65px,95px));gap:8px;justify-content:center;margin:18px auto}.fh-ttt-cell{aspect-ratio:1;border:1px solid #9a7a31;border-radius:13px;background:#202b40;color:#f0d47a;font-size:34px;font-weight:800}.fh-ttt-cell:disabled{opacity:.9}.fh-turn-label,.fh-number-range{display:flex;justify-content:center;gap:10px;margin:10px;color:#e5c76c}.fh-rps-actions,.fh-invite-options{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin:16px 0}.fh-number-range b{font-size:23px}.fh-guess-form{display:flex;gap:8px;margin:14px 0}.fh-hint,.fh-last-round{text-align:center;color:#e5c76c}.fh-final-scores{max-width:340px;margin:12px auto}.fh-final-scores div{display:flex;justify-content:space-between;padding:8px;border-bottom:1px solid #354057}.fh-final-scores b{color:#e5c76c}.fh-invite-options button{min-width:45%}.fh-arcade-subtitle{color:#aeb5c4;font-size:12px}.fh-game-card .fh-arcade-card-actions button{flex:1}.fh-game-card .fh-arcade-card-actions button:disabled{opacity:.5}.fh-room-head>div:last-child{display:flex;gap:6px;flex-wrap:wrap}@media(max-width:600px){.fh-room-layout{grid-template-columns:1fr}.fh-guess-form{flex-direction:column}.fh-invite-options button{min-width:100%}}";
document.head.append(s);
}
function buildCenter(){
const root=$("gameCenter");if(!root)return false;
root.innerHTML='<div class="section-heading"><div><p class="section-kicker">FRIENDS HUB ARCADE</p><h2>🎮 مرکز بازی‌ها</h2></div><span class="section-note">بازی تکی و رقابت آنلاین با دوستان</span></div>'+
'<div class="fh-game-grid">'+
card("⚡","مسابقه اطلاعات عمومی","شش مرحله پرسش و پاسخ؛ تا ۶ بازیکن، امتیاز و اعلام برنده.","quiz","ساخت اتاق","بازی تکی")+
card("⭕","دوز آنلاین","رقابت دونفره با نوبت‌های همگام و نتیجه خودکار.","tic_tac_toe","ساخت اتاق دوز","بازی با هوش مصنوعی")+
card("✊","سنگ، کاغذ، قیچی","رقابت هم‌زمان تا رسیدن یکی از بازیکنان به ۳ امتیاز.","rps","ساخت اتاق","بازی تکی")+
card("🔢","حدس عدد","عدد مخفی را با راهنمایی بالاتر و پایین‌تر پیدا کنید؛ ۲ تا ۶ نفر.","number_guess","ساخت اتاق","چالش تکی")+
'<article class="fh-game-card"><div class="fh-game-icon">🚪</div><span class="fh-game-tag">JOIN FRIENDS</span><h3>ورود به اتاق</h3><p>کد شش‌رقمی دوستت را وارد کن.</p><div class="fh-join-row"><input id="fhArcadeCode" maxlength="6" inputmode="numeric" placeholder="کد ۶ رقمی"><button id="fhArcadeJoin" class="fh-outline-btn">ورود</button></div></article></div>'+
'<div id="fhArcadeStatus" class="fh-game-status" aria-live="polite">برای ساخت یا ورود به اتاق بازی، وارد حساب کاربری شو.</div>'+
'<div id="fhArcadeRoom" class="fh-room" hidden></div><div id="fhArcadeSolo" class="fh-solo" hidden></div>';
root.querySelectorAll("[data-create]").forEach(b=>b.onclick=()=>createRoom(b.dataset.create));
root.querySelectorAll("[data-solo]").forEach(b=>b.onclick=()=>startSolo(b.dataset.solo));
$("fhArcadeJoin").onclick=joinByCode;
return true;
}
function card(icon,title,desc,type,createLabel,soloLabel){
return '<article class="fh-game-card"><div class="fh-game-icon">'+icon+'</div><span class="fh-game-tag">'+(type==="quiz"?"LIVE MULTIPLAYER":"FRIENDS GAME")+'</span><h3>'+title+'</h3><p>'+desc+'</p><div class="fh-arcade-card-actions"><button class="fh-gold-btn" data-create="'+type+'">'+createLabel+'</button><button class="fh-outline-btn" data-solo="'+type+'">'+soloLabel+'</button></div></article>';
}
function code6(){return String(Math.floor(100000+Math.random()*900000));}
function mustLogin(){if(!session()){say("برای بازی آنلاین ابتدا وارد حساب شو.",true);return false;}return true;}
async function createRoom(type,inviteName){
if(!mustLogin())return;
let recipient=null;
if(inviteName){
const r=await db.from("profiles").select("id,display_name").eq("display_name",inviteName).maybeSingle();
if(r.error||!r.data){say(inviteName+" هنوز حساب کاربری نساخته است.",true);return;}recipient=r.data;
}
say("در حال ساخت اتاق "+names[type]+"...");
let result;
for(let i=0;i<3;i++){result=await db.from("game_rooms").insert({room_code:code6(),host_id:me.id,game_type:type,status:"waiting",round:0,question:type==="quiz"?questions[0]:{},game_state:{}}).select().single();if(!result.error||result.error.code!=="23505")break;}
if(result.error){say("ساخت اتاق انجام نشد: "+result.error.message,true);return;}
activeRoom=result.data;await joinRoom(activeRoom.id,activeRoom.room_code);
if(recipient){
const body="🎮 دعوت به بازی Friends Hub\nبازی: "+names[type]+"\nکد اتاق: "+activeRoom.room_code+"\nبرای ورود، از مرکز بازی‌ها کد شش‌رقمی را وارد کن.";
const sent=await db.from("messages").insert({sender_id:me.id,receiver_id:recipient.id,content:body});
say(sent.error?"اتاق ساخته شد، اما دعوت ارسال نشد. کد: "+activeRoom.room_code:"دعوت بازی برای "+recipient.display_name+" فرستاده شد. کد اتاق: "+activeRoom.room_code,!!sent.error);
}
}
async function joinByCode(){
if(!mustLogin())return;
const code=$("fhArcadeCode").value.trim();
if(!/^\d{6}$/.test(code)){say("کد اتاق باید شش رقم باشد.",true);return;}
const r=await db.from("game_rooms").select("*").eq("room_code",code).eq("status","waiting").maybeSingle();
if(r.error||!r.data){say("اتاقی با این کد پیدا نشد یا بازی شروع شده است.",true);return;}
activeRoom=r.data;await joinRoom(r.data.id,code);
}
async function joinRoom(id,code){
const j=await db.from("game_players").insert({room_id:id,user_id:me.id,display_name:myProfile.display_name});
if(j.error&&j.error.code!=="23505"){say("ورود به اتاق انجام نشد: "+j.error.message,true);return;}
$("fhArcadeSolo").hidden=true;$("fhArcadeRoom").hidden=false;
renderRoomShell(code);await refreshPlayers();await refreshRoom();await loadRoomChat();
if(roomChannel)await db.removeChannel(roomChannel);
roomChannel=db.channel("fh-arcade-"+id)
.on("postgres_changes",{event:"*",schema:"public",table:"game_rooms",filter:"id=eq."+id},async()=>{await refreshRoom();await refreshPlayers();})
.on("postgres_changes",{event:"*",schema:"public",table:"game_players",filter:"room_id=eq."+id},async()=>{await refreshPlayers();await refreshRoom();})
.on("postgres_changes",{event:"INSERT",schema:"public",table:"game_chat",filter:"room_id=eq."+id},e=>appendRoomChat(e.new))
.subscribe();
}
function renderRoomShell(code){
$("fhArcadeRoom").innerHTML='<div class="fh-room-head"><div><span id="fhArcadeGameLabel" class="fh-game-tag">LIVE GAME ROOM</span><h3>اتاق بازی</h3><p>کد دعوت: <b>'+esc(code)+'</b></p></div><div><button id="fhArcadeCopy" class="fh-outline-btn">کپی کد</button><button id="fhArcadeLeave" class="fh-outline-btn">خروج از اتاق</button></div></div>'+
'<div class="fh-room-layout"><div class="fh-question-panel"><div id="fhArcadeRound" class="fh-game-tag">آماده‌سازی</div><div id="fhArcadePlay"></div><p id="fhArcadeFeedback" class="fh-game-status"></p><div id="fhArcadeHost" class="fh-host-controls"></div></div>'+
'<aside class="fh-player-panel"><h4>بازیکنان حاضر</h4><div id="fhArcadePlayers"></div><div class="fh-room-chat"><h4>گفت‌وگوی اتاق</h4><div id="fhArcadeChat" class="fh-room-chat-messages"></div><form id="fhArcadeChatForm" class="fh-room-chat-form"><input id="fhArcadeChatInput" maxlength="300" placeholder="پیام برای بازیکنان..." autocomplete="off"><button>ارسال</button></form></div></aside></div>';
$("fhArcadeCopy").onclick=()=>copyCode(code);$("fhArcadeLeave").onclick=leaveRoom;$("fhArcadeChatForm").onsubmit=sendRoomChat;
}
async function copyCode(code){try{await navigator.clipboard.writeText(code);say("کد اتاق کپی شد.");}catch(_){window.prompt("کد اتاق را کپی کن:",code);}}
async function refreshRoom(){
if(!activeRoom)return;
const r=await db.from("game_rooms").select("*").eq("id",activeRoom.id).single();if(r.error)return;activeRoom=r.data;
$("fhArcadeGameLabel").textContent=names[activeRoom.game_type]||"بازی";
$("fhArcadeRound").textContent=activeRoom.status==="waiting"?"اتاق انتظار":activeRoom.status==="finished"?"پایان بازی":activeRoom.game_type==="quiz"?"مرحله "+(activeRoom.round+1)+" از "+questions.length:"بازی زنده";
renderPlay();renderHost();
}
async function refreshPlayers(){
if(!activeRoom)return;
const r=await db.from("game_players").select("*").eq("room_id",activeRoom.id).order("joined_at");if(r.error)return;roomPlayers=r.data||[];
const box=$("fhArcadePlayers");if(box)box.innerHTML=roomPlayers.map(p=>'<div class="fh-player"><span>'+esc(p.display_name)+(p.user_id===activeRoom.host_id?' <small>میزبان</small>':'')+'</span><b>'+p.score+'</b></div>').join("");
if(activeRoom)renderPlay();
}
function renderHost(){
const box=$("fhArcadeHost");if(!box||!activeRoom)return;
if(activeRoom.status==="waiting"){
box.innerHTML=activeRoom.host_id===me.id?'<button id="fhArcadeStart" class="fh-gold-btn">شروع بازی</button>':'منتظر شروع بازی توسط میزبان...';
if($("fhArcadeStart"))$("fhArcadeStart").onclick=startGame;
}else if(activeRoom.game_type==="quiz"&&activeRoom.status==="playing"&&activeRoom.host_id===me.id){
const done=roomPlayers.filter(p=>p.answered_round===activeRoom.round).length,all=roomPlayers.length>=2&&done===roomPlayers.length;
box.innerHTML='<button id="fhArcadeNext" class="fh-gold-btn" '+(all?'':'disabled')+'>'+(activeRoom.round===questions.length-1?'پایان مسابقه':'مرحله بعد')+'</button><small>'+(all?'همه پاسخ دادند.':'منتظر پاسخ '+(roomPlayers.length-done)+' نفر...')+'</small>';
$("fhArcadeNext").onclick=activeRoom.round===questions.length-1?finishQuiz:nextQuiz;
}else box.innerHTML="";
}
async function startGame(){
const r=await db.rpc("fh_start_game_room",{p_room_id:activeRoom.id});
if(r.error){$("fhArcadeFeedback").textContent=r.error.message;return;}await refreshRoom();await refreshPlayers();
}
async function nextQuiz(){
const n=activeRoom.round+1,q=questions[n];
const r=await db.from("game_rooms").update({round:n,question:q}).eq("id",activeRoom.id);
if(r.error){say(r.error.message,true);return;}await refreshRoom();await refreshPlayers();
}
async function finishQuiz(){
const r=await db.from("game_rooms").update({status:"finished"}).eq("id",activeRoom.id);
if(r.error){say(r.error.message,true);return;}await refreshRoom();
}
function renderPlay(){
const box=$("fhArcadePlay");if(!box||!activeRoom)return;
if(activeRoom.status==="waiting"){box.innerHTML="<h3>منتظر بازیکنان...</h3><p>کد اتاق را برای دوستت بفرست. شروع بازی به حداقل دو نفر نیاز دارد.</p>";return;}
if(activeRoom.status==="finished"){renderWinner(box);return;}
if(activeRoom.game_type==="quiz")renderQuiz(box);
if(activeRoom.game_type==="tic_tac_toe")renderTtt(box);
if(activeRoom.game_type==="rps")renderRps(box);
if(activeRoom.game_type==="number_guess")renderGuess(box);
}
function renderWinner(box){
const w=activeRoom.game_state?.winner,draw=activeRoom.game_state?.result==="draw",win=roomPlayers.find(p=>p.user_id===w);
const rank=[...roomPlayers].sort((a,b)=>b.score-a.score);
box.innerHTML='<div class="fh-result"><div class="fh-game-icon">🏆</div><h3>'+(draw?"بازی مساوی شد!":win?"برنده: "+esc(win.display_name):"بازی تمام شد!")+'</h3><p>امتیاز نهایی</p><div class="fh-final-scores">'+rank.map(p=>'<div><span>'+esc(p.display_name)+'</span><b>'+p.score+'</b></div>').join("")+'</div></div>';
}
function renderQuiz(box){
const q=activeRoom.question||questions[activeRoom.round],p=roomPlayers.find(x=>x.user_id===me.id),done=p?.answered_round===activeRoom.round;
box.innerHTML='<h3>'+esc(q.q)+'</h3><div class="fh-answers">'+q.a.map((a,i)=>'<button class="fh-answer-btn" data-q="'+i+'" '+(done?"disabled":"")+'>'+esc(a)+'</button>').join("")+'</div>';
box.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>submitQuiz(+b.dataset.q));
$("fhArcadeFeedback").textContent=done?"پاسخت ثبت شده؛ منتظر بقیه بمان.":"یک گزینه را انتخاب کن.";
}
async function submitQuiz(i){
const r=await db.rpc("fh_submit_game_answer",{p_room_id:activeRoom.id,p_answer_index:i});
if(r.error){$("fhArcadeFeedback").textContent=r.error.message;return;}
$("fhArcadeFeedback").textContent="پاسخت ثبت شد.";await refreshPlayers();renderHost();
}
function renderTtt(box){
const s=activeRoom.game_state||{},board=s.board||Array(9).fill(""),first=roomPlayers[0],second=roomPlayers[1];
const mark=id=>id===first?.user_id?"X":id===second?.user_id?"O":"",turn=s.turn===me.id;
box.innerHTML='<div class="fh-turn-label">'+(turn?"نوبت توست!":"نوبت "+esc(roomPlayers.find(p=>p.user_id===s.turn)?.display_name||"دوستت"))+'</div><div class="fh-ttt-board">'+board.map((id,i)=>'<button class="fh-ttt-cell" data-ttt="'+i+'" '+(id||!turn?"disabled":"")+'>'+mark(id)+'</button>').join("")+'</div><small>'+esc(first?.display_name||"")+" (X) · "+esc(second?.display_name||"")+" (O)"+'</small>';
box.querySelectorAll("[data-ttt]").forEach(b=>b.onclick=()=>gameAction({type:"tic_tac_toe",index:+b.dataset.ttt}));
$("fhArcadeFeedback").textContent=turn?"خانه خالی را انتخاب کن.":"منتظر نوبت خودت بمان.";
}
function renderRps(box){
const p=roomPlayers.find(x=>x.user_id===me.id),done=p?.answered_round===activeRoom.round,last=activeRoom.game_state?.last_choices,n=["سنگ ✊","کاغذ ✋","قیچی ✌️"];
box.innerHTML='<div class="fh-rps-score">'+roomPlayers.map(x=>'<span>'+esc(x.display_name)+': <b>'+x.score+'</b></span>').join("")+'</div>'+(last?'<p class="fh-last-round">انتخاب دور قبل: '+n[last[0]]+' · '+n[last[1]]+'</p>':"")+'<h3>انتخابت را ثبت کن</h3><div class="fh-rps-actions">'+n.map((x,i)=>'<button class="fh-answer-btn" data-rps="'+i+'" '+(done?"disabled":"")+'>'+x+'</button>').join("")+'</div>';
box.querySelectorAll("[data-rps]").forEach(b=>b.onclick=()=>gameAction({type:"rps",choice:+b.dataset.rps}));
$("fhArcadeFeedback").textContent=done?"انتخابت ثبت شد؛ منتظر حریف بمان.":"اولین نفر با ۳ امتیاز برنده است.";
}
function renderGuess(box){
const s=activeRoom.game_state||{},turn=roomPlayers[(s.turn_index||0)%Math.max(roomPlayers.length,1)],mine=turn?.user_id===me.id;
box.innerHTML='<div class="fh-number-range"><span>بازه فعلی</span><b>'+s.min+' تا '+s.max+'</b></div><h3>'+(mine?"نوبت توست؛ حدس بزن.":"نوبت "+esc(turn?.display_name||"بازیکن بعدی"))+'</h3><form id="fhArcadeGuess" class="fh-guess-form"><input id="fhArcadeGuessValue" type="number" min="'+s.min+'" max="'+s.max+'" placeholder="عدد بین '+s.min+' و '+s.max+'" '+(mine?"":"disabled")+' required><button class="fh-gold-btn" '+(mine?"":"disabled")+'>ثبت حدس</button></form><p class="fh-hint">'+esc(s.hint||"عدد مخفی بین ۱ تا ۱۰۰ است.")+'</p>';
$("fhArcadeGuess").onsubmit=e=>{e.preventDefault();gameAction({type:"number_guess",guess:+$("fhArcadeGuessValue").value});};
$("fhArcadeFeedback").textContent=mine?"عدد را در بازه فعلی وارد کن.":"منتظر نوبتت بمان.";
}
async function gameAction(action){
const r=await db.rpc("fh_submit_game_action",{p_room_id:activeRoom.id,p_action:action});
if(r.error){$("fhArcadeFeedback").textContent=r.error.message;return;}
if(r.data?.hint)$("fhArcadeFeedback").textContent=r.data.hint;
await refreshRoom();await refreshPlayers();
}
async function loadRoomChat(){
const box=$("fhArcadeChat");if(!box)return;
const r=await db.from("game_chat").select("*").eq("room_id",activeRoom.id).order("created_at").limit(80);
if(r.error){box.textContent="گفت‌وگوی اتاق در دسترس نیست.";return;}
box.innerHTML="";(r.data||[]).forEach(appendRoomChat);
}
function appendRoomChat(m){
const box=$("fhArcadeChat");if(!box||box.querySelector('[data-chat-id="'+m.id+'"]'))return;
const row=document.createElement("div");row.className="fh-room-chat-message";row.dataset.chatId=m.id;
const name=document.createElement("b");name.textContent=m.display_name+": ";
const body=document.createElement("span");body.textContent=m.content;row.append(name,body);box.append(row);box.scrollTop=box.scrollHeight;
}
async function sendRoomChat(e){
e.preventDefault();const input=$("fhArcadeChatInput"),content=input.value.trim();if(!content)return;
const r=await db.from("game_chat").insert({room_id:activeRoom.id,user_id:me.id,display_name:myProfile.display_name,content}).select().single();
if(r.error){$("fhArcadeFeedback").textContent="پیام ارسال نشد: "+r.error.message;return;}appendRoomChat(r.data);input.value="";
}
async function leaveRoom(){if(activeRoom)await db.rpc("fh_leave_game_room",{p_room_id:activeRoom.id});if(roomChannel){await db.removeChannel(roomChannel);roomChannel=null;}activeRoom=null;roomPlayers=[];$("fhArcadeRoom").hidden=true;say("از اتاق بازی خارج شدی.");}
function startSolo(type){
soloState={type,round:0,score:0,locked:false,board:Array(9).fill(""),target:Math.floor(Math.random()*100)+1,min:1,max:100,attempts:0,me:0,cpu:0};
$("fhArcadeRoom").hidden=true;$("fhArcadeSolo").hidden=false;
if(type==="quiz")soloQuiz();if(type==="tic_tac_toe")soloTtt();if(type==="rps")soloRps();if(type==="number_guess")soloGuess();
}
function soloQuiz(){
const q=questions[soloState.round],box=$("fhArcadeSolo");
if(!q){box.innerHTML='<div class="fh-result"><div class="fh-game-icon">🏆</div><h3>چالش تمام شد!</h3><p>امتیاز تو: <b>'+soloState.score+' از '+questions.length+'</b></p><button id="fhSoloAgain" class="fh-gold-btn">دوباره بازی کن</button></div>';$("fhSoloAgain").onclick=()=>startSolo("quiz");return;}
box.innerHTML='<div class="fh-solo-top"><span class="fh-game-tag">SOLO QUIZ</span><b>امتیاز: '+soloState.score+'</b></div><div class="fh-progress"><i style="width:'+((soloState.round+1)/questions.length*100)+'%"></i></div><h3>'+esc(q.q)+'</h3><div class="fh-answers">'+q.a.map((a,i)=>'<button class="fh-answer-btn" data-solo-q="'+i+'">'+esc(a)+'</button>').join("")+'</div><p id="fhSoloFeedback" class="fh-game-status"></p>';
box.querySelectorAll("[data-solo-q]").forEach(b=>b.onclick=()=>{if(soloState.locked)return;soloState.locked=true;const ok=+b.dataset.soloQ===q.c;if(ok)soloState.score++;$("fhSoloFeedback").textContent=ok?"درست گفتی! ✨":"پاسخ درست: "+q.a[q.c];setTimeout(()=>{soloState.round++;soloState.locked=false;soloQuiz();},850);});
}
function winTtt(b,m){const w=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];return w.some(x=>x.every(i=>b[i]===m));}
function miniMax(b,max){
if(winTtt(b,"O"))return 10;if(winTtt(b,"X"))return -10;if(b.every(Boolean))return 0;
let best=max?-Infinity:Infinity;
for(let i=0;i<9;i++)if(!b[i]){b[i]=max?"O":"X";const v=miniMax(b,!max);b[i]="";best=max?Math.max(best,v):Math.min(best,v);}return best;
}
function soloTtt(){
const b=soloState.board,done=winTtt(b,"X")||winTtt(b,"O")||b.every(Boolean),result=winTtt(b,"X")?"تو برنده شدی! 🎉":winTtt(b,"O")?"هوش مصنوعی این دور را برد.":"بازی مساوی شد.";
const box=$("fhArcadeSolo");box.innerHTML='<div class="fh-solo-top"><span class="fh-game-tag">دوز · VS AI</span><b>X: تو · O: هوش مصنوعی</b></div><div class="fh-ttt-board">'+b.map((v,i)=>'<button class="fh-ttt-cell" data-ai="'+i+'" '+(v||done?"disabled":"")+'>'+v+'</button>').join("")+'</div><p class="fh-game-status">'+(done?result:"نوبت توست؛ هوش مصنوعی بهترین حرکتش را پیدا می‌کند.")+'</p><button id="fhSoloReset" class="fh-outline-btn">شروع دوباره</button>';
box.querySelectorAll("[data-ai]").forEach(btn=>btn.onclick=()=>{const i=+btn.dataset.ai;if(b[i])return;b[i]="X";if(!winTtt(b,"X")&&!b.every(Boolean)){let best=-Infinity,move=-1;for(let j=0;j<9;j++)if(!b[j]){b[j]="O";const s=miniMax(b,false);b[j]="";if(s>best){best=s;move=j;}}if(move>=0)b[move]="O";}soloTtt();});
$("fhSoloReset").onclick=()=>startSolo("tic_tac_toe");
}
function soloRps(){
const s=soloState,n=["سنگ ✊","کاغذ ✋","قیچی ✌️"],box=$("fhArcadeSolo");
box.innerHTML='<div class="fh-solo-top"><span class="fh-game-tag">سنگ، کاغذ، قیچی</span><b>تو '+s.me+' — حریف '+s.cpu+'</b></div><h3>انتخابت را انجام بده</h3><div class="fh-rps-actions">'+n.map((x,i)=>'<button class="fh-answer-btn" data-rps-solo="'+i+'" '+(s.me>=3||s.cpu>=3?"disabled":"")+'>'+x+'</button>').join("")+'</div><p id="fhSoloRpsHint" class="fh-game-status">اولین نفر با ۳ امتیاز برنده است.</p><button id="fhSoloRpsReset" class="fh-outline-btn">شروع دوباره</button>';
box.querySelectorAll("[data-rps-solo]").forEach(btn=>btn.onclick=()=>{const a=+btn.dataset.rpsSolo,b=Math.floor(Math.random()*3);let msg="مساوی!";if(a!==b){if((a+1)%3===b)s.cpu++;else s.me++;msg=s.me>s.cpu?"این دور را بردی!":"این دور را حریف برد.";}$("fhSoloRpsHint").textContent="تو: "+n[a]+" · حریف: "+n[b]+" — "+msg+(s.me>=3?" قهرمان شدی! 🏆":s.cpu>=3?" حریف برنده شد.":"");$("fhArcadeSolo").querySelector(".fh-solo-top b").textContent="تو "+s.me+" — حریف "+s.cpu;$("fhArcadeSolo").querySelectorAll("[data-rps-solo]").forEach(x=>x.disabled=s.me>=3||s.cpu>=3);});
$("fhSoloRpsReset").onclick=()=>startSolo("rps");
}
function soloGuess(){
const s=soloState,box=$("fhArcadeSolo");
box.innerHTML='<div class="fh-solo-top"><span class="fh-game-tag">چالش حدس عدد</span><b>تعداد حدس: '+s.attempts+'</b></div><div class="fh-number-range"><span>بازه</span><b>'+s.min+' تا '+s.max+'</b></div><h3>عدد مخفی بین ۱ تا ۱۰۰ را پیدا کن.</h3><form id="fhSoloGuessForm" class="fh-guess-form"><input id="fhSoloGuessValue" type="number" min="'+s.min+'" max="'+s.max+'" placeholder="حدست را بنویس" required><button class="fh-gold-btn">حدس بزن</button></form><p id="fhSoloGuessHint" class="fh-game-status"></p><button id="fhSoloGuessReset" class="fh-outline-btn">عدد جدید</button>';
$("fhSoloGuessForm").onsubmit=e=>{e.preventDefault();const v=+$("fhSoloGuessValue").value;if(v<s.min||v>s.max){$("fhSoloGuessHint").textContent="عدد باید در بازه فعلی باشد.";return;}s.attempts++;if(v===s.target){$("fhSoloGuessHint").textContent="آفرین! عدد را در "+s.attempts+" حدس پیدا کردی. 🏆";$("fhSoloGuessForm").querySelector("button").disabled=true;}else{if(v<s.target)s.min=v+1;else s.max=v-1;soloGuess();$("fhSoloGuessHint").textContent=v<s.target?"بالاتر برو!":"پایین‌تر بیا!";}};
$("fhSoloGuessReset").onclick=()=>startSolo("number_guess");
}
function inviteFromProfile(){
if(!session()){say("برای دعوت به بازی ابتدا وارد حساب شو.",true);return;}
const target=typeof activeMember!=="undefined"?activeMember:null;if(!target){say("ابتدا پروفایل دوستت را باز کن.",true);return;}
const modal=$("fhGameModal");if(!modal){say("پنجره دعوت آماده نیست.",true);return;}
$("fhGameModalContent").innerHTML='<span class="fh-game-tag">FRIEND INVITATION</span><h3>دعوت از '+esc(target.name)+' به بازی</h3><p>یک اتاق می‌سازیم و کد ورود را در گفت‌وگوی خصوصی برای دوستت می‌فرستیم.</p><div class="fh-invite-options">'+Object.keys(names).map(k=>'<button class="fh-answer-btn" data-invite="'+k+'">'+names[k]+'</button>').join("")+'</div>';
modal.hidden=false;
$("fhGameModalContent").querySelectorAll("[data-invite]").forEach(b=>b.onclick=()=>{modal.hidden=true;createRoom(b.dataset.invite,target.name);});
}
function bindInvite(){
const b=$("miniGameBtn");if(b)b.onclick=inviteFromProfile;
}
function boot(){
addCss();
const timer=setInterval(()=>{if($("gameCenter")&&session()){buildCenter();clearInterval(timer);}else if($("gameCenter")&&!session()){buildCenter();clearInterval(timer);}},250);
setTimeout(()=>clearInterval(timer),20000);
const after=()=>{setTimeout(bindInvite,0);};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",after);else after();
new MutationObserver(bindInvite).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();