/* Friends Hub — WebRTC group calls inside the public messenger */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const STATE_ID = 1;
  const MAX_CALL_AGE_HOURS = 4;
  const MAX_PARTICIPANTS = 6;
  let channel = null;
  let localStream = null;
  let activeRoom = null;
  let activeMode = "audio";
  let peers = new Map();
  let joining = false;
  let micEnabled = true;
  let cameraEnabled = true;

  function addStyles() {
    if ($("fhPublicCallCss")) return;
    const link = document.createElement("link");
    link.id = "fhPublicCallCss";
    link.rel = "stylesheet";
    link.href = "public-calls.css";
    document.head.append(link);
  }

  function buildModal() {
    if ($("fhPublicCallModal")) return;
    const modal = document.createElement("div");
    modal.id = "fhPublicCallModal";
    modal.className = "fh-call-modal";
    modal.hidden = true;
    modal.innerHTML = `
      <div class="fh-call-shade" data-fh-call-close></div>
      <section class="fh-call-window" role="dialog" aria-modal="true" aria-labelledby="fhCallTitle">
        <header class="fh-call-header">
          <div><span class="fh-call-kicker">FRIENDS HUB • PUBLIC ROOM</span><h2 id="fhCallTitle">تماس گروهی</h2><p id="fhCallSubtitle">در حال آماده‌سازی تماس...</p></div>
          <button type="button" class="fh-call-close" data-fh-call-close aria-label="بستن">×</button>
        </header>
        <div id="fhCallFrame" class="fh-call-frame">
          <div class="fh-call-loading"><span class="fh-call-pulse"></span><b>در حال اتصال...</b><small>برای استفاده از میکروفون یا دوربین، مجوز را تأیید کن.</small></div>
        </div>
        <footer class="fh-call-footer">
          <span id="fhCallStatus">در انتظار اتصال</span>
          <div class="fh-call-controls">
            <button id="fhCallMic" type="button" class="fh-call-control">🎙️ میکروفون روشن</button>
            <button id="fhCallCamera" type="button" class="fh-call-control">📷 دوربین روشن</button>
            <button id="fhCallAudioUnlock" type="button" class="fh-call-control" hidden>🔊 فعال‌سازی صدای اعضا</button>
            <button id="fhCallLeave" type="button" class="fh-call-leave">خروج از تماس</button>
          </div>
        </footer>
      </section>`;
    document.body.append(modal);
    modal.querySelectorAll("[data-fh-call-close]").forEach(el => el.addEventListener("click", leaveCall));
    $("fhCallLeave").addEventListener("click", leaveCall);
    $("fhCallAudioUnlock").addEventListener("click", enableRemoteAudio);
    $("fhCallMic").addEventListener("click", toggleMic);
    $("fhCallCamera").addEventListener("click", toggleCamera);
  }

  function setStatus(message, isError = false) {
    const status = $("fhCallStatus");
    if (status) {
      status.textContent = message;
      status.classList.toggle("error", isError);
    }
    const subtitle = $("fhCallSubtitle");
    if (subtitle && isError) subtitle.textContent = message;
  }

  function makeRoomName() {
    const random = window.crypto?.randomUUID
      ? window.crypto.randomUUID().replace(/-/g, "")
      : Array.from({length: 32}, () => Math.floor(Math.random() * 16).toString(16)).join("");
    return "fh-public-" + random;
  }

  async function getOrCreateCallRoom() {
    const {data, error} = await supabaseClient.from("public_call_state")
      .select("id,room_name,started_by,started_at").eq("id", STATE_ID).maybeSingle();
    if (error) throw error;
    if (data) {
      const age = Date.now() - new Date(data.started_at).getTime();
      if (Number.isFinite(age) && age < MAX_CALL_AGE_HOURS * 3600000) return data;
      const replacement = {room_name: makeRoomName(), started_by: currentUser.id, started_at: new Date().toISOString()};
      const {data: renewed, error: renewError} = await supabaseClient.from("public_call_state")
        .update(replacement).eq("id", STATE_ID).select().maybeSingle();
      if (renewError) throw renewError;
      if (renewed) return renewed;
      const {data: latest, error: latestError} = await supabaseClient.from("public_call_state")
        .select("id,room_name,started_by,started_at").eq("id", STATE_ID).single();
      if (latestError) throw latestError;
      return latest;
    }
    const fresh = {id: STATE_ID, room_name: makeRoomName(), started_by: currentUser.id, started_at: new Date().toISOString()};
    const {data: created, error: createError} = await supabaseClient.from("public_call_state").insert(fresh).select().single();
    if (!createError) return created;
    const {data: raced, error: racedError} = await supabaseClient.from("public_call_state")
      .select("id,room_name,started_by,started_at").eq("id", STATE_ID).single();
    if (racedError) throw createError;
    return raced;
  }

  function addParticipantTile(id, name, local = false) {
    const grid = $("fhCallFrame");
    let tile = document.getElementById("fh-call-tile-" + id);
    if (tile) return tile;
    tile = document.createElement("div");
    tile.className = "fh-call-tile" + (local ? " local" : "");
    tile.id = "fh-call-tile-" + id;
    const video = document.createElement("video");
    video.autoplay = true;
    video.playsInline = true;
    video.muted = local;
    video.setAttribute("playsinline", "");
    const audio = document.createElement("audio");
    audio.autoplay = true;
    audio.playsInline = true;
    audio.muted = false;
    audio.volume = 1;
    audio.setAttribute("playsinline", "");
    const avatar = document.createElement("div");
    avatar.className = "fh-call-avatar";
    avatar.textContent = (name || "؟").trim().slice(0, 1);
    const label = document.createElement("span");
    label.className = "fh-call-name";
    label.textContent = local ? (name || "من") + " • شما" : (name || "عضو گروه");
    tile.append(video, audio, avatar, label);
    grid.append(tile);
    return tile;
  }

  function attachStream(id, name, stream, local = false) {
    const tile = addParticipantTile(id, name, local);
    const video = tile.querySelector("video");
    const audio = tile.querySelector("audio");
    const hasVideo = stream.getVideoTracks().some(track => track.readyState === "live");
    video.srcObject = stream;
    audio.srcObject = (!local && !hasVideo) ? stream : null;
    video.hidden = !hasVideo;
    audio.hidden = local || hasVideo;
    tile.classList.toggle("audio-only", !hasVideo);
    if (!local) {
      const unlock = $("fhCallAudioUnlock");
      if (unlock) unlock.hidden = false;
      const media = hasVideo ? video : audio;
      media.muted = false;
      media.volume = 1;
      media.play().catch(() => {
        if (unlock) unlock.hidden = false;
        setStatus("برای شنیدن صدای اعضا، دکمه «فعال‌سازی صدای اعضا» را بزن.", true);
      });
    }
  }

 
  async function enableRemoteAudio() {
    let failed = 0;
    for (const [peerId] of peers) {
      const tile = document.getElementById("fh-call-tile-" + peerId);
      if (!tile) continue;
      const video = tile.querySelector("video");
      const audio = tile.querySelector("audio");
      const media = video && !video.hidden ? video : audio;
      if (!media || !media.srcObject) continue;
      media.muted = false;
      media.volume = 1;
      try { await media.play(); } catch (_) { failed++; }
    }
    if (failed) setStatus("پخش صدا هنوز مسدود است؛ مجوز صدای مرورگر یا تنظیم صدای دستگاه را بررسی کن.", true);
    else setStatus("پخش صدای اعضا فعال شد.");
  }

  function removeParticipant(id) {
    const tile = document.getElementById("fh-call-tile-" + id);
    if (tile) {
      const video = tile.querySelector("video");
      const audio = tile.querySelector("audio");
      if (video) video.srcObject = null;
      if (audio) audio.srcObject = null;
      tile.remove();
    }
  }

  async function sendSignal(to, signal) {
    if (!channel) return;
    await channel.send({
      type: "broadcast",
      event: "signal",
      payload: {to, from: currentUser.id, signal}
    });
  }

  async function createPeer(peerId, metadata, shouldOffer) {
    if (peers.has(peerId)) return peers.get(peerId).pc;
    if (peers.size >= MAX_PARTICIPANTS - 1) {
      setStatus("این نسخه تماس گروهی حداکثر " + MAX_PARTICIPANTS + " نفر را پشتیبانی می‌کند.", true);
      return null;
    }
    const pc = new RTCPeerConnection({
      iceServers: [
        {urls: "stun:stun.relay.metered.ca:80"},
        {urls: "stun:stun.l.google.com:19302"},
        {
          urls: "turn:openrelay.metered.ca:80",
          username: "openrelayproject",
          credential: "openrelayproject"
        },
        {
          urls: "turn:openrelay.metered.ca:443",
          username: "openrelayproject",
          credential: "openrelayproject"
        },
        {
          urls: "turn:openrelay.metered.ca:443?transport=tcp",
          username: "openrelayproject",
          credential: "openrelayproject"
        },
        {
          urls: "turns:openrelay.metered.ca:443?transport=tcp",
          username: "openrelayproject",
          credential: "openrelayproject"
        }
      ]
    });
    const peer = {pc, name: metadata?.name || "عضو گروه", candidates: []};
    peers.set(peerId, peer);
    if (localStream) localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
    pc.onicecandidate = event => {
      if (event.candidate) sendSignal(peerId, {type: "candidate", candidate: event.candidate}).catch(() => {});
    };
    pc.ontrack = event => {
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      attachStream(peerId, peer.name, stream, false);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") setStatus("تماس برقرار است • " + (peers.size + 1) + " نفر");
      if (pc.connectionState === "failed") setStatus("ارتباط مستقیم با یکی از اعضا برقرار نشد؛ ممکن است شبکه به سرور واسط TURN نیاز داشته باشد.", true);
      if (pc.connectionState === "disconnected") setStatus("ارتباط یکی از اعضا ناپایدار شده است.");
    };
    addParticipantTile(peerId, peer.name, false);
    if (shouldOffer) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal(peerId, {type: "offer", description: pc.localDescription});
    }
    return pc;
  }

  async function handleSignal(payload) {
    if (!payload || payload.to !== currentUser.id || !payload.from || !payload.signal) return;
    const signal = payload.signal;
    let peer = peers.get(payload.from);
    let pc = peer?.pc;
    if (signal.type === "offer") {
      pc = await createPeer(payload.from, null, false);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(signal.description));
      const queued = peers.get(payload.from).candidates.splice(0);
      for (const candidate of queued) await pc.addIceCandidate(new RTCIceCandidate(candidate));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal(payload.from, {type: "answer", description: pc.localDescription});
    } else if (signal.type === "answer" && pc) {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.description));
      const queued = peer.candidates.splice(0);
      for (const candidate of queued) await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } else if (signal.type === "candidate") {
      if (!peer) {
        pc = await createPeer(payload.from, null, false);
        peer = peers.get(payload.from);
      }
      if (!pc || !peer) return;
      if (pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      else peer.candidates.push(signal.candidate);
    }
  }

  async function syncParticipants() {
    if (!channel || !currentUser) return;
    const state = channel.presenceState();
    for (const [peerId, entries] of Object.entries(state)) {
      if (peerId === currentUser.id || peers.has(peerId)) continue;
      const meta = Array.isArray(entries) ? entries[0] : null;
      const shouldOffer = String(currentUser.id) < String(peerId);
      try { await createPeer(peerId, meta, shouldOffer); }
      catch (error) { setStatus("اتصال به یکی از اعضا انجام نشد: " + error.message, true); }
    }
    const activeIds = new Set(Object.keys(state));
    for (const peerId of peers.keys()) {
      if (!activeIds.has(peerId)) dropPeer(peerId);
    }
  }

  function dropPeer(peerId) {
    const peer = peers.get(peerId);
    if (peer) {
      try { peer.pc.close(); } catch (_) {}
      peers.delete(peerId);
    }
    removeParticipant(peerId);
  }

  async function joinSignaling() {
    channel = supabaseClient.channel("friends-hub-call-" + activeRoom.room_name, {
      config: {broadcast: {self: false}, presence: {key: currentUser.id}}
    });
    channel
      .on("presence", {event: "sync"}, syncParticipants)
      .on("presence", {event: "join"}, syncParticipants)
      .on("presence", {event: "leave"}, event => {
        const id = event.key;
        if (id) {
          dropPeer(id);
          setStatus("یکی از اعضا از تماس خارج شد.");
        }
      })
      .on("broadcast", {event: "signal"}, event => {
        handleSignal(event.payload).catch(error => setStatus("خطای اتصال تماس: " + error.message, true));
      });
    await new Promise((resolve, reject) => {
      channel.subscribe(async state => {
        if (state === "SUBSCRIBED") {
          try {
            await channel.track({name: currentProfile.display_name, mode: activeMode, joined_at: new Date().toISOString()});
            resolve();
          } catch (error) { reject(error); }
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
          reject(new Error("اتصال زنده برقرار نشد. دوباره تلاش کن."));
        }
      });
    });
    await syncParticipants();
  }

  async function start(mode, options = {}) {
    if (joining || channel) return;
    if (!currentUser || !currentProfile || !supabaseClient) {
      const status = $("publicChatStatus");
      if (status) status.textContent = "برای ورود به تماس گروهی ابتدا وارد حساب کاربری شو.";
      return;
    }
    joining = true;
    activeMode = mode === "video" ? "video" : "audio";
    buildModal();
    $("fhPublicCallModal").hidden = false;
    document.body.classList.add("fh-call-open");
    $("fhCallTitle").textContent = options.privateCall
      ? (activeMode === "video" ? "تماس تصویری خصوصی" : "تماس صوتی خصوصی")
      : (activeMode === "video" ? "تماس تصویری گروهی" : "تماس صوتی گروهی");
    $("fhCallSubtitle").textContent = options.privateCall
      ? "در حال اتصال به تماس خصوصی..."
      : "در حال پیدا کردن اتاق عمومی...";
    $("fhCallFrame").innerHTML = '<div class="fh-call-loading"><span class="fh-call-pulse"></span><b>در حال آماده‌سازی تماس...</b><small>برای استفاده از میکروفون یا دوربین، مجوز را تأیید کن.</small></div>';
    setStatus("در حال اتصال...");
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
        throw new Error("مرورگر داخلی این دستگاه از تماس زنده پشتیبانی نمی‌کند یا به‌روزرسانی لازم دارد.");
      }
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true},
        video: activeMode === "video" ? {width: {ideal: 640}, height: {ideal: 480}, frameRate: {ideal: 24, max: 30}} : false
      });
      activeRoom = options.roomName ? {room_name: options.roomName} : await getOrCreateCallRoom();
      $("fhCallFrame").innerHTML = "";
      attachStream(currentUser.id, currentProfile.display_name, localStream, true);
      $("fhCallCamera").hidden = activeMode !== "video";
      $("fhCallCamera").textContent = activeMode === "video" ? "📷 دوربین روشن" : "📷 فقط صوت";
      await joinSignaling();
      $("fhCallSubtitle").textContent = options.privateCall
        ? "تماس خصوصی با " + (options.remoteName || "عضو گروه") + "؛ او هم باید دکمه تماس را بزند."
        : "همه اعضای واردشده با همین دکمه وارد اتاق مشترک می‌شوند.";
      setStatus(options.privateCall
        ? "وارد اتاق خصوصی شدی؛ منتظر پیوستن " + (options.remoteName || "دوستت") + " بمان."
        : "به اتاق تماس پیوستی؛ منتظر ورود دوستانت بمان.");
    } catch (error) {
      const message = error.message || "شروع تماس انجام نشد.";
      await cleanup(true);
      $("fhPublicCallModal").hidden = false;
      document.body.classList.add("fh-call-open");
      $("fhCallTitle").textContent = "اتصال به تماس ناموفق بود";
      $("fhCallSubtitle").textContent = "دسترسی‌ها و اتصال اینترنت را بررسی کن و دوباره تلاش کن.";
      $("fhCallFrame").innerHTML = '<div class="fh-call-error">اتصال برقرار نشد.<br><small>' + String(message).replace(/[<>&"]/g, "") + '</small></div>';
      setStatus(message, true);
    } finally {
      joining = false;
    }
  }

  function toggleMic() {
    if (!localStream) return;
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach(track => track.enabled = micEnabled);
    $("fhCallMic").textContent = micEnabled ? "🎙️ میکروفون روشن" : "🔇 میکروفون خاموش";
    $("fhCallMic").classList.toggle("is-muted", !micEnabled);
  }

  function toggleCamera() {
    if (!localStream) return;
    const tracks = localStream.getVideoTracks();
    if (!tracks.length) {
      setStatus("این تماس صوتی است؛ برای فعال شدن دوربین، تماس تصویری را انتخاب کن.", true);
      return;
    }
    cameraEnabled = !cameraEnabled;
    tracks.forEach(track => track.enabled = cameraEnabled);
    $("fhCallCamera").textContent = cameraEnabled ? "📷 دوربین روشن" : "🚫 دوربین خاموش";
    $("fhCallCamera").classList.toggle("is-muted", !cameraEnabled);
  }

  async function cleanup(keepModal = false) {
    if (channel) {
      const old = channel;
      channel = null;
      try { await supabaseClient.removeChannel(old); } catch (_) {}
    }
    for (const id of [...peers.keys()]) dropPeer(id);
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      localStream = null;
    }
    activeRoom = null;
    micEnabled = true;
    cameraEnabled = true;
    const modal = $("fhPublicCallModal");
    if (modal && !keepModal) modal.hidden = true;
    if (!keepModal) document.body.classList.remove("fh-call-open");
    if ($("fhCallMic")) {
      $("fhCallMic").classList.remove("is-muted");
      $("fhCallMic").textContent = "🎙️ میکروفون روشن";
    }
    if ($("fhCallCamera")) {
      $("fhCallCamera").classList.remove("is-muted");
      $("fhCallCamera").textContent = "📷 دوربین روشن";
      $("fhCallCamera").hidden = false;
    }
    if ($("fhCallAudioUnlock")) $("fhCallAudioUnlock").hidden = true;
  }

  function leaveCall() {
    cleanup();
  }

  function bindButtons() {
    // دکمه‌ها از v2.js و app.js مستقیماً API تماس داخلی را فراخوانی می‌کنند.
  }

  function startPrivate(mode, roomName, remoteName) {
    if (!roomName) throw new Error("شناسه اتاق تماس خصوصی معتبر نیست.");
    return start(mode, {privateCall: true, roomName, remoteName});
  }

  function init() {
    addStyles();
    buildModal();
    bindButtons();
    const chat = document.querySelector("#publicChat");
    if (chat) new MutationObserver(bindButtons).observe(chat, {childList: true, subtree: true});
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && (channel || joining)) leaveCall();
    });
  }

  window.FriendsHubPublicCalls = {start, startPrivate, leave: leaveCall};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();