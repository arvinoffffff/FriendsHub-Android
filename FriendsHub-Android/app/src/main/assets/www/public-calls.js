/* Friends Hub — Embedded group audio/video calls in public chat */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const CHANNEL_STATE_ID = 1;
  const MAX_CALL_AGE_HOURS = 4;
  let api = null;
  let activeRoom = null;
  let activeMode = "audio";
  let scriptPromise = null;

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
          <div><span class="fh-call-kicker">FRIENDS HUB • PUBLIC ROOM</span><h2 id="fhCallTitle">تماس گروهی</h2><p id="fhCallSubtitle">در حال آماده‌سازی تماس امن...</p></div>
          <button type="button" class="fh-call-close" data-fh-call-close aria-label="بستن">×</button>
        </header>
        <div id="fhCallFrame" class="fh-call-frame"><div class="fh-call-loading"><span class="fh-call-pulse"></span><b>در حال اتصال به اتاق تماس...</b><small>ممکن است چند لحظه طول بکشد.</small></div></div>
        <footer class="fh-call-footer">
          <span id="fhCallStatus">اتصال برقرار نشده است</span>
          <button id="fhCallLeave" type="button" class="fh-call-leave">خروج از تماس</button>
        </footer>
      </section>`;
    document.body.append(modal);
    modal.querySelectorAll("[data-fh-call-close]").forEach(el => el.addEventListener("click", leaveCall));
    $("fhCallLeave").addEventListener("click", leaveCall);
  }

  function loadJitsiApi() {
    if (window.JitsiMeetExternalAPI) return Promise.resolve();
    if (scriptPromise) return scriptPromise;
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://meet.jit.si/external_api.js";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("بارگذاری سرویس تماس انجام نشد. اتصال اینترنت را بررسی کن."));
      document.head.append(script);
    });
    return scriptPromise;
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
    return "friends-hub-public-" + random;
  }

  async function getOrCreateCallRoom() {
    const client = supabaseClient;
    const user = currentUser;
    const { data, error } = await client.from("public_call_state")
      .select("id,room_name,started_by,started_at")
      .eq("id", CHANNEL_STATE_ID)
      .maybeSingle();
    if (error) throw error;

    if (data) {
      const age = Date.now() - new Date(data.started_at).getTime();
      if (Number.isFinite(age) && age < MAX_CALL_AGE_HOURS * 60 * 60 * 1000) {
        return {...data, isHost: data.started_by === user.id};
      }
      const replacement = {room_name: makeRoomName(), started_by: user.id, started_at: new Date().toISOString()};
      const {data: renewed, error: renewError} = await client.from("public_call_state")
        .update(replacement).eq("id", CHANNEL_STATE_ID).select().maybeSingle();
      if (renewError) throw renewError;
      if (renewed) return {...renewed, isHost: true};
      const {data: latest, error: latestError} = await client.from("public_call_state")
        .select("id,room_name,started_by,started_at").eq("id", CHANNEL_STATE_ID).single();
      if (latestError) throw latestError;
      return {...latest, isHost: latest.started_by === user.id};
    }

    const fresh = {id: CHANNEL_STATE_ID, room_name: makeRoomName(), started_by: user.id, started_at: new Date().toISOString()};
    const {data: created, error: createError} = await client.from("public_call_state")
      .insert(fresh).select().single();
    if (!createError) return {...created, isHost: true};

    // If two members start together, the unique singleton row lets the second one join the first.
    const {data: raced, error: racedError} = await client.from("public_call_state")
      .select("id,room_name,started_by,started_at").eq("id", CHANNEL_STATE_ID).single();
    if (racedError) throw createError;
    return {...raced, isHost: raced.started_by === user.id};
  }

  async function start(mode) {
    if (!currentUser || !currentProfile || !supabaseClient) {
      const status = document.getElementById("publicChatStatus");
      if (status) status.textContent = "برای ورود به تماس گروهی ابتدا وارد حساب کاربری شو.";
      return;
    }
    if (api) {
      $("fhPublicCallModal").hidden = false;
      return;
    }
    activeMode = mode === "video" ? "video" : "audio";
    buildModal();
    $("fhPublicCallModal").hidden = false;
    document.body.classList.add("fh-call-open");
    $("fhCallTitle").textContent = activeMode === "video" ? "تماس تصویری گروهی" : "تماس صوتی گروهی";
    $("fhCallSubtitle").textContent = "در حال پیدا کردن اتاق عمومی...";
    $("fhCallFrame").innerHTML = '<div class="fh-call-loading"><span class="fh-call-pulse"></span><b>در حال آماده‌سازی تماس...</b><small>برای استفاده از میکروفون یا دوربین، مجوز را تأیید کن.</small></div>';
    setStatus("در حال اتصال...");

    try {
      activeRoom = await getOrCreateCallRoom();
      await loadJitsiApi();
      const frame = $("fhCallFrame");
      frame.innerHTML = "";
      const roomName = activeRoom.room_name;
      api = new window.JitsiMeetExternalAPI("meet.jit.si", {
        roomName,
        parentNode: frame,
        width: "100%",
        height: "100%",
        userInfo: {displayName: currentProfile.display_name || "عضو Friends Hub"},
        configOverwrite: {
          prejoinPageEnabled: false,
          startWithAudioMuted: false,
          startWithVideoMuted: activeMode === "audio",
          disableDeepLinking: true,
          enableWelcomePage: false,
          enableClosePage: false,
          disableInviteFunctions: true,
          resolution: 720,
          constraints: {video: {height: {ideal: 720, max: 720, min: 180}}}
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
          SHOW_BRAND_WATERMARK: false,
          SHOW_POWERED_BY: false,
          MOBILE_APP_PROMO: false,
          TOOLBAR_BUTTONS: ["microphone", "camera", "desktop", "chat", "participants-pane", "raisehand", "tileview", "fullscreen", "hangup"]
        }
      });
      api.addEventListener("videoConferenceJoined", () => setStatus("به تماس گروهی متصل شدی."));
      api.addEventListener("participantJoined", event => setStatus((event.displayName || "یک عضو") + " به تماس پیوست."));
      api.addEventListener("participantLeft", () => setStatus("یکی از اعضا از تماس خارج شد."));
      api.addEventListener("readyToClose", cleanup);
      api.addEventListener("cameraError", () => setStatus("دسترسی دوربین ممکن نشد؛ مجوز دوربین را بررسی کن.", true));
      api.addEventListener("micError", () => setStatus("دسترسی میکروفون ممکن نشد؛ مجوز میکروفون را بررسی کن.", true));
    } catch (error) {
      setStatus(error.message || "شروع تماس انجام نشد.", true);
      $("fhCallFrame").innerHTML = '<div class="fh-call-error">اتصال برقرار نشد.<br><small>' + String(error.message || "").replace(/[<>&"]/g, "") + '</small></div>';
    }
  }

  function cleanup() {
    if (api) {
      const old = api;
      api = null;
      try { old.dispose(); } catch (_) {}
    }
    activeRoom = null;
    const modal = $("fhPublicCallModal");
    if (modal) modal.hidden = true;
    document.body.classList.remove("fh-call-open");
  }

  function leaveCall() {
    if (api) {
      try { api.executeCommand("hangup"); } catch (_) {}
      cleanup();
    } else {
      cleanup();
    }
  }

  function bindButtons() {
    const audio = $("fhPublicAudio");
    const video = $("fhPublicVideo");
    if (audio) audio.onclick = () => start("audio");
    if (video) video.onclick = () => start("video");
  }

  function init() {
    addStyles();
    buildModal();
    bindButtons();
    const observer = new MutationObserver(bindButtons);
    const chat = document.querySelector("#publicChat");
    if (chat) observer.observe(chat, {childList: true, subtree: true});
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && api) leaveCall();
    });
  }

  window.FriendsHubPublicCalls = {start, leave: leaveCall};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();