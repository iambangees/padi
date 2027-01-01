/* Padi app — state, voice, chat, care systems, customise. */
(function () {
  "use strict";
  var Anim = window.PadiAnim, Brain = window.PadiBrain, Icons = window.PadiIcons, Voice = window.PadiVoice, Face = window.PadiFace, Games = window.PadiGames, Shop = window.PadiShop, Music = window.PadiMusic, Photo = window.PadiPhoto, Routine = window.PadiRoutine, Perf = window.PadiPerf, Polish = window.PadiPolish, Life = window.PadiLife;
  Icons.hydrate(document);
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULTS = {
    petName: "Padi", userName: "", pidgin: false, tts: true, sound: true,
    voiceStyle: "chipmunk", voicePitch: 100, fur: "orange", pattern: true, outfit: "none", room: "living", movement: "wander", quality: "auto", motionFeel: "natural",
    meters: { hunger: 72, happiness: 78, energy: 80 },
    coins: 40, xp: 0, level: 1, games: null, memory: null, shop: null, music: null, photo: null, routine: null,
    chatPending: null, hintStep: 0, life: null, lastChatIntent: "", lastChatAction: "", lastPickText: "",
    lastSeen: Date.now(), lastDay: "", greetedDay: ""
  };
  /* Day 10 save hardening: a corrupt main save falls back to the
     rotating on-device backup instead of wiping Padi, and every core
     field is type-checked/clamped before anything trusts it. */
  var SAVE_KEY = "padi-v1", SAVE_BACKUP_KEY = "padi-v1-backup";
  var recoveredSave = false;
  function readSave(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        ? parsed : null;
    } catch (e) { return null; }
  }
  var loadedSave = readSave(SAVE_KEY);
  if (!loadedSave) {
    loadedSave = readSave(SAVE_BACKUP_KEY);
    if (loadedSave) recoveredSave = true;
  }
  var state = Object.assign({}, DEFAULTS, loadedSave || {});
  Object.assign(state, Perf.sanitiseCore(state));
  state.games = Games.normaliseRecords(state.games);
  state.memory = Brain.normaliseMemory(state.memory);
  state.shop = Shop.normaliseShop(state.shop, state.outfit, state.room);
  state.music = Music.normaliseMusic(state.music);
  state.photo = Photo.normalisePhoto(state.photo);
  state.routine = Routine.normaliseRoutine(state.routine, new Date());
  state.life = Life.normaliseLife(state.life);
  state.room = state.shop.room;
  /* Day 11: the first-tap hint tour is for new owners only — anyone
     with an existing save already knows their way around. */
  if (loadedSave && loadedSave.hintStep === undefined)
    state.hintStep = Polish.HINTS.length;
  state.hintStep = Polish.normaliseHintStep(state.hintStep);

  // decay over real elapsed time (cap at 48h so a holiday is not a tragedy)
  var hoursAway = Math.min((Date.now() - (state.lastSeen || Date.now())) / 3600000, 48);
  state.meters = Brain.decayMeters(state.meters, hoursAway);
  var today = new Date().toDateString();
  var dailyCoins = 0;
  if (state.lastDay !== today) { dailyCoins = 20; state.coins += 20; state.lastDay = today; }

  var lastBackupWrite = 0;
  var saveSuspended = false; /* restore/reset: do not overwrite on exit */
  function save() {
    if (saveSuspended) return;
    state.lastSeen = Date.now();
    try {
      var json = JSON.stringify(state);
      localStorage.setItem(SAVE_KEY, json);
      /* rotating safety copy, at most every five minutes */
      if (Date.now() - lastBackupWrite > 300000) {
        lastBackupWrite = Date.now();
        try { localStorage.setItem(SAVE_BACKUP_KEY, json); } catch (e2) {}
      }
    } catch (e) {}
  }
  /* Never lose the last minutes to a tab kill: save on the way out. */
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) save();
  });

  /* ---------- performance governor (Day 10) ---------- */
  function perfHints() {
    return {
      deviceMemory: navigator.deviceMemory,
      hardwareConcurrency: navigator.hardwareConcurrency,
      pixelRatio: window.devicePixelRatio || 1,
      screenPixels: (window.screen ? window.screen.width * window.screen.height : 0),
      saveData: !!(navigator.connection && navigator.connection.saveData)
    };
  }
  var governor = Perf.createGovernor(state.quality, perfHints());
  var pet = null;
  function applyTier() {
    if (pet) pet.setQuality(Perf.tierByIndex(governor.tier));
    renderQuality();
  }
  function onFrameMs(ms) {
    if (governor.feed(ms) !== null) applyTier();
  }
  if (navigator.getBattery) {
    navigator.getBattery().then(function (battery) {
      function batteryCheck() {
        if (governor.setBattery(battery.level, battery.charging) !== null)
          applyTier();
        else renderQuality();
      }
      battery.addEventListener("levelchange", batteryCheck);
      battery.addEventListener("chargingchange", batteryCheck);
      batteryCheck();
    }).catch(function () {});
  }

  /* ---------- 3D pet ---------- */
  pet = new window.PadiPet($("petCanvas"), {
    onPoke: onPoke, onExpression: renderEmotion, onFrame: onFrameMs,
    onContextLost: function () { $("contextCard").hidden = false; },
    onContextRestored: function () {
      $("contextCard").hidden = true;
      toast(state.pidgin ? "I don come back!" : "Padi is back.");
    }
  });
  pet.setQuality(Perf.tierByIndex(governor.tier));
  pet.setFur(state.fur, state.pattern);
  pet.setEquipped(state.shop.equipped);
  pet.setTint(Shop.tintById(state.shop.tint).hex);
  pet.setRoom(state.shop.room);
  state.movement = pet.setMovement(state.movement || "wander");
  state.motionFeel = pet.setFeel(state.motionFeel || "natural");
  pet.start();
  window.__padi = { pet: pet, state: state };

  /* ---------- sound synth ---------- */
  var audioCtx = null;
  function ac() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function tone(freqA, freqB, dur, type, gainVal, delay) {
    if (!state.sound) return;
    try {
      var ctx = ac(), t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freqA, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqB, 1), t0 + dur);
      g.gain.setValueAtTime(gainVal || 0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  var SFX = {
    boing: function () { tone(180, 620, 0.32, "sine", 0.16); },
    pop: function () { tone(520, 180, 0.12, "triangle", 0.18); },
    squeak: function () { tone(900, 1400, 0.16, "sine", 0.12); },
    purr: function () { for (var i = 0; i < 6; i++) tone(72, 60, 0.14, "triangle", 0.14, i * 0.15); },
    chime: function () { [660, 880, 1100].forEach(function (f, i) { tone(f, f, 0.28, "sine", 0.1, i * 0.11); }); },
    munch: function () { for (var i = 0; i < 4; i++) tone(300, 140, 0.09, "square", 0.05, i * 0.22); },
    splash: function () { tone(900, 300, 0.4, "sine", 0.07); tone(1200, 500, 0.35, "sine", 0.05, 0.15); },
    sing: function () { [523, 659, 784, 659, 880, 784].forEach(function (f, i) { tone(f, f, 0.34, "triangle", 0.11, i * 0.42); }); },
    dance: function () { [262, 262, 392, 330, 262, 262, 440, 392].forEach(function (f, i) { tone(f, f, 0.2, "square", 0.05, i * 0.24); }); },
    thud: function () { tone(120, 45, 0.35, "sine", 0.2); }
  };
  var ACTION_SFX = {
    backflip: "boing", jump: "boing", spin: "squeak", wave: "pop", hello: "pop",
    sing: "sing", dance: "dance", laugh: "squeak", eat: "munch", drink: "pop",
    bath: "splash", fall: "thud", happy: "chime", pokeBelly: "purr", walk: "pop",
    pokeHead: "squeak", pokeBody: "pop", sleep: "purr"
  };

  /* ---------- UI helpers ---------- */
  var bubbleTimer = null;
  function say(text, speakIt) {
    var b = $("bubble");
    b.textContent = text;
    b.classList.add("show");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { b.classList.remove("show"); }, 5200);
    addMsg(text, "pet");
    if (speakIt !== false) speak(text);
  }
  function addMsg(text, who) {
    var log = $("chatLog");
    var div = document.createElement("div");
    div.className = "msg " + who;
    div.textContent = text;
    log.appendChild(div);
    while (log.children.length > 40) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }
  var toastTimer = null;
  function toast(text, opts) {
    var el = $("toast"), btn = $("toastAction");
    $("toastText").textContent = text;
    if (opts && opts.actionLabel && opts.onAction) {
      btn.textContent = opts.actionLabel; btn.hidden = false;
      btn.onclick = function () {
        el.hidden = true; clearTimeout(toastTimer); opts.onAction();
      };
    } else { btn.hidden = true; btn.onclick = null; }
    el.hidden = false;
    el.classList.remove("toast-in"); void el.offsetWidth;
    el.classList.add("toast-in");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; },
      Polish.toastMs(text, !!(opts && opts.actionLabel)));
  }
  function undoToast(text, restore) {
    toast(text, { actionLabel: "Undo", onAction: restore });
  }
  function speak(text) {
    if (!state.tts || !state.sound || !("speechSynthesis" in window)) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var st = Voice.styleById(state.voiceStyle);
      u.pitch = Math.max(0, Math.min(2, st.tts[0] * (state.voicePitch || 100) / 100));
      u.rate = st.tts[1];
      u.onstart = function () { pet.setSpeaking(true); };
      u.onend = u.onerror = function () { pet.setSpeaking(false); };
      speechSynthesis.speak(u);
      // safety: mouth never sticks open
      setTimeout(function () { pet.setSpeaking(false); }, Math.min(9000, 1400 + text.length * 75));
    } catch (e) {}
  }

  function renderMeters() {
    $("meterHunger").style.width = state.meters.hunger + "%";
    $("meterHappy").style.width = state.meters.happiness + "%";
    $("meterEnergy").style.width = state.meters.energy + "%";
    $("meterHunger").setAttribute("aria-valuenow", Polish.meterValue(state.meters.hunger));
    $("meterHappy").setAttribute("aria-valuenow", Polish.meterValue(state.meters.happiness));
    $("meterEnergy").setAttribute("aria-valuenow", Polish.meterValue(state.meters.energy));
    $("coinCount").textContent = state.coins;
    if ($("shopCoins")) $("shopCoins").textContent = state.coins;
    $("levelCount").textContent = state.level;
    $("xpLabel").textContent = "Level " + state.level + " · " + state.xp + "/" + Brain.xpForLevel(state.level) + " XP";
    $("meterXp").style.width = Math.min(100, state.xp / Brain.xpForLevel(state.level) * 100) + "%";
    $("meterXp").setAttribute("aria-valuenow",
      Polish.meterValue(state.xp / Brain.xpForLevel(state.level) * 100));
    var mood = Brain.moodOf(state.meters);
    pet.setMood(mood);
    $("moodLabel").textContent = {
      great: "Feeling great", good: "Feeling good", okay: "Doing okay",
      hungry: "Hungry", sleepy: "Sleepy", low: "Needs care"
    }[mood];
    $("petNameTitle").textContent = state.petName;
    document.title = state.petName + " — my phone pet";
  }
  function gainXp(amount, happyBoost) {
    var before = state.level;
    var r = Brain.addXp(state, amount);
    state.xp = r.xp; state.level = r.level; state.coins += r.coinsEarned;
    if (happyBoost) state.meters.happiness = Brain.clamp(state.meters.happiness + happyBoost);
    if (r.leveledUp && state.level > before) {
      SFX.chime();
      toast(state.petName + " reached level " + state.level + "! +" + r.coinsEarned + " coins. New tricks may be unlocked.");
      pet.play("happy");
    }
    renderMeters(); save();
  }

  function doAction(action, opts) {
    opts = opts || {};
    if (action === "sing" || action === "dance") {
      startPerformance(action === "sing"
        ? { mode: state.music.mode === "dance" ? "both" : state.music.mode }
        : { mode: "dance" });
      if (!opts.noXp) gainXp(6, 2);
      renderMeters(); save();
      careDone("music");
      return;
    }
    if (perf) stopPerformance({ silent: true });
    pet.play(action);
    if (ACTION_SFX[action]) SFX[ACTION_SFX[action]]();
    if (action === "sleep" || action === "rest") {
      state.meters.energy = Brain.clamp(state.meters.energy + 30);
    }
    if (!opts.noXp) gainXp(6, 2);
    renderMeters(); save();
    var careKind = { eat: "feed", drink: "drink", bath: "bath",
      backflip: "trick", jump: "trick", spin: "trick", wave: "trick",
      laugh: "trick", fall: "trick", walk: "trick", hello: "trick" }[action];
    if (careKind) careDone(careKind);
  }

  /* ---------- Day 11 polish: first-tap hints ---------- */
  function renderHint() {
    var hint = Polish.hintAt(state.hintStep), el = $("stageHint");
    if (!hint) { el.hidden = true; return; }
    el.hidden = false; el.textContent = hint.text;
  }
  function hintDone(id) {
    var next = Polish.advanceHint(state.hintStep, id);
    if (next !== state.hintStep) { state.hintStep = next; renderHint(); save(); }
  }

  function onPoke(part) {
    hintDone("poke");
    if (part === "head") {
      doAction("pokeHead");
      say(state.pidgin ? "Hehe, my head dey sweet me." : "Hehe, head pats. My favourite.", false);
    } else if (part === "belly") {
      doAction("pokeBelly");
      SFX.purr();
      say(state.pidgin ? "Belly rub! I love you die." : "Belly rubs. I love you.", false);
      gainXp(4, 4);
    } else if (part === "floor") {
      pet.setExpression("curious", 2.4);
      SFX.pop();
      say(state.pidgin ? "I dey come! Wait for me small." : "Coming! Wait for me.", false);
      gainXp(3, 2);
    } else if (part === "body") {
      doAction("pokeBody");
      say(state.pidgin ? "You poke me? Oya, poke back!" : "You poked me. Poke back!", false);
    } else {
      pet.play("jump"); SFX.boing();
    }
  }

  /* ---------- action bar ---------- */
  document.querySelectorAll("[data-action]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var action = btn.getAttribute("data-action");
      var lines = {
        backflip: "Watch me fly!", sing: "La la la, my concert don start!",
        dance: state.pidgin ? "Gbese! Dance with me!" : "Dance with me!",
        wave: state.pidgin ? "How far!" : "Hello hello!", jump: "Up we go!",
        bath: state.pidgin ? "Baf time! Mind the bubbles o." : "Bath time. Mind the bubbles.",
        walk: state.pidgin ? "Oya, make I waka small." : "Stroll time. Watch my little legs.",
        sleep: state.pidgin ? "Make I sleep small..." : "Nap time..."
      };
      doAction(action);
      if (action !== "sing" && action !== "dance" && lines[action])
        say(lines[action], true);
    });
  });
  $("btnJoke").addEventListener("click", function () { handleChat("tell me a joke", true); });
  $("btnPhoto").addEventListener("click", function () {
    openPhotoStudio({ camera: state.photo.backdrop === "camera" });
  });
  $("btnSound").innerHTML = Icons.icon(state.sound ? "volume" : "volumeOff", 20);
  $("btnSound").addEventListener("click", function () {
    state.sound = !state.sound;
    this.innerHTML = Icons.icon(state.sound ? "volume" : "volumeOff", 20);
    this.setAttribute("aria-pressed", String(state.sound));
    if (!state.sound && "speechSynthesis" in window) speechSynthesis.cancel();
    if (perfMaster) perfMaster.gain.value = state.sound ? 0.9 : 0;
    save();
  });

  /* ---------- tabs ---------- */
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      var name = tab.getAttribute("data-panel");
      /* Full-screen stage: tapping the open tab closes its sheet and
         gives Padi the whole screen back. */
      switchPanel(currentPanel === name ? null : name);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!$("voiceCard").hidden) { $("voiceCard").hidden = true; syncSheetClass(); }
    else if (currentPanel) switchPanel(null);
  });

  /* ---------- chat ---------- */
  var QUICK = ["Do a backflip", "Sing for me", "How far?", "Tell me a joke",
    "How are you?", "What do you remember?", "Teach me Pidgin", "Tell me a proverb",
    "Quiz me", "Walk around", "Make a face", "Play a game", "I am bored",
    "Dance", "Sing a song", "Dance party", "Open the shop", "Take a photo", "My reminders", "Do something spontaneous", "What can you do?"];
  QUICK.forEach(function (q) {
    var b = document.createElement("button");
    b.className = "quick"; b.type = "button"; b.textContent = q;
    b.addEventListener("click", function () { handleChat(q); });
    $("quickRow").appendChild(b);
  });
  function handleChat(text, silentUser) {
    if (!silentUser) addMsg(text, "me");
    careDone("chat");
    /* Day 9 reminders ("remind me to drink water at 6pm") ring for real. */
    if (!state.chatPending) {
      var routineReq = Routine.parseRoutineRequest(text, new Date());
      if (routineReq) {
        var routineReply = handleRoutineRequest(routineReq);
        say(routineReply, false);
        gainXp(4, 2);
        renderMeters(); save();
        return { text: routineReply, routine: routineReq };
      }
    }
    /* Day 10 performance requests ("battery saver", "how fast are
       you", "backup") change real settings. */
    if (!state.chatPending) {
      var perfReq = Perf.parsePerfRequest(text);
      if (perfReq) {
        var perfReply = handlePerfRequest(perfReq);
        say(perfReply, false);
        gainXp(3, 1);
        renderMeters(); save();
        return { text: perfReply, perf: perfReq };
      }
    }
    /* Day 12 movement-feel requests ("move calmly", "bounce more"). */
    if (!state.chatPending) {
      var motionReq = Anim.parseMotionRequest(text);
      if (motionReq) {
        var motionReply = handleMotionRequest(motionReq);
        say(motionReply, false);
        gainXp(3, 1);
        renderMeters(); save();
        return { text: motionReply, motion: motionReq };
      }
    }
    /* Day 13 spontaneous behaviour ("do something spontaneous",
       "be more spontaneous", "quiet down") controls real moments. */
    if (!state.chatPending) {
      var lifeReq = Life.parseLifeRequest(text);
      if (lifeReq) {
        var lifeResult = handleLifeRequest(lifeReq);
        if (!lifeResult.alreadySaid) say(lifeResult.text, false);
        gainXp(3, 1);
        renderMeters(); save();
        return { text: lifeResult.text, life: lifeReq };
      }
    }
    /* Day 8 photo requests ("take a selfie", "say cheese") open the
       studio with Padi posed. */
    if (!state.chatPending) {
      var photoReq = Photo.parsePhotoRequest(text);
      if (photoReq) {
        var photoReply = handlePhotoRequest(photoReq);
        say(photoReply, false);
        gainXp(4, 2);
        renderMeters(); save();
        return { text: photoReply, photo: photoReq };
      }
    }
    /* Day 7 music requests ("sing the lullaby", "stop the music") start
       or stop a real performance. */
    if (!state.chatPending) {
      var musicReq = Music.parseMusicRequest(text);
      if (musicReq) {
        var musicReply = handleMusicRequest(musicReq);
        say(musicReply, false);
        gainXp(5, 2);
        renderMeters(); save();
        return { text: musicReply, music: musicReq };
      }
    }
    /* Day 6 shop requests ("wear the crown", "go to the beach") are
       handled here so they can actually dress him / move rooms. */
    if (!state.chatPending) {
      var shopReq = Shop.parseShopRequest(text);
      if (shopReq) {
        var shopReply = handleShopRequest(shopReq);
        say(shopReply);
        gainXp(5, 2);
        renderMeters(); save();
        return { text: shopReply, shop: shopReq };
      }
    }
    var now = new Date();
    var reply = Brain.chatReply(text, {
      petName: state.petName, userName: state.userName, pidgin: state.pidgin,
      meters: state.meters, hour: now.getHours(),
      seed: Math.floor(Math.random() * 1000000),
      memory: state.memory, pending: state.chatPending,
      lastIntent: state.lastChatIntent, lastAction: state.lastChatAction,
      lastPickText: state.lastPickText, level: state.level, room: state.room,
      timeLabel: now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      dateLabel: now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })
    });
    if (reply.setUserName !== undefined) {
      state.userName = reply.setUserName; $("userNameInput").value = reply.setUserName;
    }
    if (reply.setPetName) { state.petName = reply.setPetName; $("petNameInput").value = reply.setPetName; }
    if (reply.setPidgin !== undefined) {
      state.pidgin = reply.setPidgin; $("pidginToggle").checked = reply.setPidgin;
    }
    if (reply.remember || reply.note || reply.forget) {
      state.memory = Brain.applyMemory(state.memory, reply);
      renderMemoryCard();
    }
    if (reply.pending !== undefined) state.chatPending = reply.pending;
    if (reply.intent) state.lastChatIntent = reply.intent;
    if (reply.pickText) state.lastPickText = reply.pickText;
    if (reply.action) { state.lastChatAction = reply.action; doAction(reply.action); }
    if (reply.expression) pet.setExpression(reply.expression, 4.5);
    say(reply.text);
    if (reply.game) setTimeout(function () {
      openGames(reply.game === "any" ? null : reply.game);
    }, 400);
    gainXp(5, 2);
    renderMeters(); save();
    return reply;
  }

  /* ---------- memory card (Day 5) ---------- */
  var TEACH = [
    "My favourite food is ", "My favourite colour is ", "I live in ",
    "I like ", "My birthday is ", "Remember that "
  ];
  TEACH.forEach(function (starter) {
    var b = document.createElement("button");
    b.className = "teach"; b.type = "button";
    b.textContent = starter.trim() + "...";
    b.addEventListener("click", function () {
      var input = $("chatInput");
      input.value = starter;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    $("teachRow").appendChild(b);
  });
  function renderMemoryCard() {
    var list = Brain.memoryList(state.memory);
    var count = list.length + (state.userName ? 1 : 0);
    $("memoryCount").textContent = count + (count === 1 ? " fact" : " facts");
    $("memoryEmpty").hidden = count > 0;
    $("btnMemoryClear").hidden = count === 0;
    var wrap = $("memoryList");
    wrap.innerHTML = "";
    if (state.userName) {
      var nameItem = document.createElement("span");
      nameItem.className = "memory-item";
      nameItem.innerHTML = Icons.icon("heart", 16) + "<b>Your name</b>";
      nameItem.appendChild(document.createTextNode(state.userName));
      wrap.appendChild(nameItem);
    }
    list.forEach(function (item) {
      var el = document.createElement("span");
      el.className = "memory-item";
      el.setAttribute("data-memory-key", item.key);
      el.innerHTML = Icons.icon(item.icon, 16) + "<b></b>";
      el.querySelector("b").textContent = item.label;
      el.appendChild(document.createTextNode(item.value));
      var del = document.createElement("button");
      del.className = "forget"; del.type = "button";
      del.setAttribute("aria-label", "Forget " + item.label + ": " + item.value);
      del.innerHTML = Icons.icon("x", 14);
      del.addEventListener("click", function () {
        var before = JSON.parse(JSON.stringify(state.memory));
        state.memory = Brain.applyMemory(state.memory, { forget: item.key });
        renderMemoryCard(); save();
        undoToast((state.pidgin ? "I don forget: " : "Forgotten: ") +
          item.label + " — " + item.value, function () {
            state.memory = before; renderMemoryCard(); save();
            toast(state.pidgin ? "I don remember am again." : "Remembered again.");
          });
      });
      el.appendChild(del);
      wrap.appendChild(el);
    });
  }
  $("btnMemoryAsk").addEventListener("click", function () {
    handleChat(state.pidgin ? "Wetin you remember?" : "What do you remember?");
  });
  $("btnMemoryClear").addEventListener("click", function () {
    var before = JSON.parse(JSON.stringify(state.memory));
    var beforeName = state.userName;
    state.memory = Brain.applyMemory(state.memory, { forget: "all" });
    state.userName = ""; $("userNameInput").value = "";
    renderMemoryCard(); save();
    pet.play("wave");
    undoToast(state.pidgin ? "I don forget everything. Fresh start, my person."
                           : "Forgotten everything. Fresh start.", function () {
      state.memory = before; state.userName = beforeName;
      $("userNameInput").value = beforeName;
      renderMemoryCard(); save();
      toast(state.pidgin ? "Everything don come back." : "Everything is back.");
    });
  });
  renderMemoryCard();
  $("chatForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("chatInput").value.trim();
    if (!v) {
      var inp = $("chatInput");
      inp.classList.remove("nudge"); void inp.offsetWidth;
      inp.classList.add("nudge"); inp.focus();
      return;
    }
    $("chatInput").value = "";
    handleChat(v);
  });
  $("pidginToggle").checked = state.pidgin;
  $("pidginToggle").addEventListener("change", function () {
    state.pidgin = this.checked; save();
    say(state.pidgin ? "Na Pidgin mode be this. How far na!" : "English mode. Hello again!", true);
    pet.play("dance"); SFX.dance();
  });
  $("ttsToggle").checked = state.tts;
  $("ttsToggle").addEventListener("change", function () { state.tts = this.checked; save(); });

  /* ---------- voice: repeat-back + commands (v2) ---------- */
  var recorder = null, recChunks = [], lastVoiceBlob = null, recording = false;
  var lastBuffer = null, lipRaf = null, micAnalyser = null, micStream = null;

  // level meter bars
  var levelBars = [];
  for (var lb = 0; lb < 18; lb++) {
    var bar = document.createElement("i");
    $("levelBars").appendChild(bar); levelBars.push(bar);
  }
  function setLevel(level01, label) {
    var lit = Math.round(level01 * levelBars.length);
    levelBars.forEach(function (b, i) {
      b.style.height = (18 + (i / levelBars.length) * 82) + "%";
      b.className = i < lit ? (i > levelBars.length - 4 ? "hot" : "on") : "";
    });
    if (label) $("levelLabel").textContent = label;
  }
  setLevel(0, "Ready");

  /* Drive Padi's mouth + the meter from a live analyser until stopWhen(). */
  function driveLipSync(analyser, label, stopWhen) {
    cancelAnimationFrame(lipRaf);
    var data = new Float32Array(analyser.fftSize);
    var mouth = 0;
    (function tick() {
      if (stopWhen()) { pet.setMouthLevel(null); setLevel(0, "Ready"); return; }
      analyser.getFloatTimeDomainData(data);
      var level = Voice.rms(data);
      mouth = Voice.smoothMouth(mouth, Voice.mouthFromRms(level));
      pet.setMouthLevel(mouth);
      setLevel(Voice.meterFromRms(level), label);
      lipRaf = requestAnimationFrame(tick);
    })();
  }

  // voice style cards (options depth: 10 styles, icon + plain description)
  Voice.STYLES.forEach(function (style) {
    var b = document.createElement("button");
    b.className = "voice-style" + (style.id === state.voiceStyle ? " selected" : "");
    b.type = "button"; b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(style.id === state.voiceStyle));
    b.setAttribute("data-voice", style.id);
    b.innerHTML = Icons.icon(style.icon, 22) + "<b></b><span></span>";
    b.children[1].textContent = style.name;
    b.children[2].textContent = style.desc;
    b.addEventListener("click", function () {
      state.voiceStyle = style.id;
      document.querySelectorAll(".voice-style").forEach(function (c) {
        var on = c === b;
        c.classList.toggle("selected", on);
        c.setAttribute("aria-checked", String(on));
      });
      save(); SFX.pop();
      if (lastBuffer) playRepeat();
      else say("This is my " + style.name + " voice. Tap Talk and I will copy you.", true);
    });
    $("voiceStyles").appendChild(b);
  });
  // pitch tweak slider
  $("pitchSlider").value = state.voicePitch || 100;
  $("pitchOut").textContent = (state.voicePitch || 100) + "%";
  var pitchTimer = null;
  $("pitchSlider").addEventListener("input", function () {
    state.voicePitch = parseInt(this.value, 10);
    $("pitchOut").textContent = state.voicePitch + "%";
    save();
    clearTimeout(pitchTimer);
    if (lastBuffer) pitchTimer = setTimeout(playRepeat, 350);
  });
  $("btnReplay").addEventListener("click", function () { if (lastBuffer) playRepeat(); });

  $("btnTalk").addEventListener("click", function () {
    hintDone("talk");
    $("voiceCard").hidden = false;
    syncSheetClass();
    if (recording) { stopRecording(); return; }
    startRecording();
  });
  function setVoiceStatus(t) { $("voiceStatus").textContent = t; }
  function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setVoiceStatus("This browser cannot record audio. Typing and buttons still work fully.");
      say(state.pidgin ? "My ear no fit record for this browser. Type give me instead." :
        "I cannot record in this browser. Type to me instead.", false);
      return;
    }
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    }).then(function (stream) {
      micStream = stream; recChunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = function (e) { if (e.data.size) recChunks.push(e.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        recording = false; micAnalyser = null;
        $("btnTalk").classList.remove("recording");
        $("recDot").hidden = true;
        lastVoiceBlob = new Blob(recChunks, { type: recorder.mimeType || "audio/webm" });
        $("btnDownloadVoice").hidden = false;
        decodeAndPlay(lastVoiceBlob);
      };
      recorder.start();
      recording = true;
      $("btnTalk").classList.add("recording");
      $("recDot").hidden = false;
      setVoiceStatus("Listening... talk now, tap Talk again to stop. Max 10 seconds.");
      pet.play("wave");
      // live mic meter + Padi nods along to your voice while you talk
      try {
        var ctx = ac();
        micAnalyser = ctx.createAnalyser(); micAnalyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(micAnalyser);
        driveLipSync(micAnalyser, "Listening", function () { return !recording; });
      } catch (e) {}
      setTimeout(function () { if (recording) stopRecording(); }, 10000);
    }).catch(function () {
      setVoiceStatus("Microphone permission was not given. Allow it to use Talk, or type instead.");
    });
  }
  function stopRecording() { if (recorder && recording) recorder.stop(); }

  function drawWaveform(samples) {
    var c = $("waveCanvas"), g = c.getContext("2d");
    var peaks = Voice.computePeaks(samples, 56);
    c.hidden = false;
    g.clearRect(0, 0, c.width, c.height);
    var w = c.width / peaks.length;
    peaks.forEach(function (pk, i) {
      var h = Math.max(4, pk * (c.height - 10));
      g.fillStyle = i % 2 ? "#ff7ba5" : "#ffb84d";
      g.beginPath();
      if (g.roundRect) g.roundRect(i * w + 1.5, (c.height - h) / 2, w - 3, h, 4);
      else g.rect(i * w + 1.5, (c.height - h) / 2, w - 3, h);
      g.fill();
    });
  }

  function decodeAndPlay(blob) {
    blob.arrayBuffer().then(function (buf) { return ac().decodeAudioData(buf); })
      .then(function (audioBuf) {
        // trim leading/trailing silence so Padi starts talking at once
        var ch = audioBuf.getChannelData(0);
        var trim = Voice.findTrim(ch, 0.02, Math.floor(audioBuf.sampleRate * 0.06));
        if (trim.end - trim.start < audioBuf.sampleRate * 0.25) {
          setVoiceStatus("That was too quiet or too short. Tap Talk and say a full sentence.");
          say(state.pidgin ? "I no hear you well. Talk am again, louder." :
            "I barely heard that. Try again, a little louder.", false);
          setLevel(0, "Too quiet");
          return;
        }
        var ctx = ac();
        var trimmed = ctx.createBuffer(audioBuf.numberOfChannels,
          trim.end - trim.start, audioBuf.sampleRate);
        for (var c = 0; c < audioBuf.numberOfChannels; c++) {
          trimmed.copyToChannel(
            audioBuf.getChannelData(c).subarray(trim.start, trim.end), c);
        }
        lastBuffer = trimmed;
        $("btnReplay").hidden = false;
        drawWaveform(trimmed.getChannelData(0));
        playRepeat();
      }).catch(function () {
        setVoiceStatus("Could not play that recording back. Try again, a little longer.");
      });
  }

  function playRepeat() {
    if (!lastBuffer) return;
    var ctx = ac();
    var style = Voice.styleById(state.voiceStyle);
    var gain = Voice.normaliseGain(Voice.peak(lastBuffer.getChannelData(0)));
    var chain = Voice.buildChain(ctx, lastBuffer, style,
      (state.voicePitch || 100) / 100, gain);
    var done = false;
    chain.source.onended = function () {
      setTimeout(function () { done = true; pet.setSpeaking(false); }, style.echo ? 900 : 60);
    };
    pet.play("happy");
    setVoiceStatus("That is you, " + style.name + " style. Tap another voice to hear it that way.");
    chain.start();
    driveLipSync(chain.analyser, "Repeating", function () { return done; });
    gainXp(6, 3);
  }
  $("btnDownloadVoice").addEventListener("click", function () {
    if (!lastVoiceBlob) return;
    var a = document.createElement("a");
    a.href = URL.createObjectURL(lastVoiceBlob);
    a.download = state.petName.toLowerCase() + "-voice-note.webm";
    document.body.appendChild(a); a.click(); a.remove();
    toast("Voice note saved. Share it anywhere.");
  });
  $("btnCommand").addEventListener("click", function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setVoiceStatus("Voice commands are not supported in this browser (Chrome supports them). Typing always works.");
      say(state.pidgin ? "Voice command no dey this browser. Type am, I go do am." :
        "Voice commands do not work in this browser. Type it and I will do it.", false);
      return;
    }
    var rec = new SR();
    rec.lang = "en-NG"; rec.interimResults = false; rec.maxAlternatives = 1;
    setVoiceStatus("Listening for a command... say: do a backflip");
    pet.play("wave");
    rec.onresult = function (e) {
      var text = e.results[0][0].transcript;
      setVoiceStatus("Heard: " + text);
      handleChat(text);
    };
    rec.onerror = function (e) {
      setVoiceStatus("Command listening stopped (" + e.error + "). Check mic permission and data, or type instead.");
    };
    try { rec.start(); } catch (e) { setVoiceStatus("Could not start listening. Try again."); }
  });

  /* ---------- feed & care ---------- */
  Brain.FOODS.forEach(function (food) {
    var b = document.createElement("button");
    b.className = "food"; b.type = "button";
    b.innerHTML = "<b></b><span></span><span class='cost'></span>";
    b.children[0].textContent = food.name;
    b.children[1].textContent = "+" + food.hunger + " belly, +" + food.happiness + " happy" +
      (food.energy ? ", +" + food.energy + " energy" : "");
    b.children[2].textContent = food.cost ? food.cost + " coins" : "Free";
    b.addEventListener("click", function () {
      if (state.coins < food.cost) {
        toast("Not enough coins. Play and chat to earn more — fish is always free.");
        pet.play("sad");
        return;
      }
      state.coins -= food.cost;
      state.meters.hunger = Brain.clamp(state.meters.hunger + food.hunger);
      state.meters.happiness = Brain.clamp(state.meters.happiness + food.happiness);
      if (food.energy) state.meters.energy = Brain.clamp(state.meters.energy + food.energy);
      doAction("eat");
      say(state.pidgin ? food.name + "! Na my favourite. Thank you!" :
        food.name + ". Delicious. Thank you!", false);
      gainXp(8, 0);
      renderMeters(); save();
    });
    $("foodGrid").appendChild(b);
  });
  $("btnDrink").addEventListener("click", function () {
    state.meters.hunger = Brain.clamp(state.meters.hunger + 6);
    doAction("drink"); say("Refreshing. Thank you.", false);
  });
  $("btnRest").addEventListener("click", function () {
    doAction("sleep"); say(state.pidgin ? "Make I rest small..." : "Resting...", false);
  });
  $("btnPlay").addEventListener("click", function () {
    openGames();
    say(state.pidgin ? "Play time! Pick game, make we win coins." :
      "Play time. Pick a game and let us win some coins.", false);
  });

  /* ---------- tricks ---------- */
  function renderTricks() {
    var grid = $("trickGrid"); grid.innerHTML = "";
    var icons = { wave: "wave", walk: "footprints", jump: "jump", spin: "spin", dance: "dance",
      sing: "music", backflip: "flip", laugh: "laugh", fall: "sparkle" };
    Brain.TRICKS.forEach(function (trick) {
      var locked = state.level < trick.level;
      var b = document.createElement("button");
      b.className = "trick" + (locked ? " locked" : ""); b.type = "button";
      b.innerHTML = Icons.icon(icons[trick.action] || "sparkle", 24) + "<b></b><span></span>";
      b.children[1].textContent = trick.name;
      b.children[2].textContent = locked ? "Unlocks at level " + trick.level : "Tap to perform";
      b.addEventListener("click", function () {
        if (locked) {
          toast(trick.name + " unlocks at level " + trick.level + ". Feed, play and chat to grow.");
          pet.play("sad"); return;
        }
        doAction(trick.action);
      });
      grid.appendChild(b);
    });
  }

  /* ---------- faces (Day 3) ---------- */
  function renderEmotion(name) {
    var def = Face.expressionById(name || pet.expression());
    var pill = $("emotionPill");
    pill.innerHTML = Icons.icon(def.icon, 16) + "<span></span>";
    pill.children[1].textContent = def.name;
    pill.classList.remove("pop");
    void pill.offsetWidth;
    pill.classList.add("pop");
    setTimeout(function () { pill.classList.remove("pop"); }, 200);
    document.querySelectorAll(".face-btn").forEach(function (b) {
      var on = b.getAttribute("data-face") === def.id;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  var FACE_SFX = { joyful: "chime", love: "purr", surprised: "squeak",
    curious: "pop", playful: "squeak", shy: "pop", proud: "chime",
    content: "purr", sleepy: "purr", sad: "pop", worried: "pop", grumpy: "thud" };
  Face.EXPRESSIONS.forEach(function (def) {
    var b = document.createElement("button");
    b.className = "face-btn"; b.type = "button";
    b.setAttribute("data-face", def.id);
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = Icons.icon(def.icon, 26) + "<b></b><span></span>";
    b.children[1].textContent = def.name;
    b.children[2].textContent = def.desc;
    b.addEventListener("click", function () {
      pet.setExpression(def.id, 4.5);
      if (FACE_SFX[def.id]) SFX[FACE_SFX[def.id]]();
      say(state.pidgin ? def.pidgin : def.line, false);
      gainXp(3, 2);
    });
    $("faceGrid").appendChild(b);
  });
  renderEmotion(pet.expression());


  /* ---------- sing-along studio (Day 7) ----------
     Original songs + choreographed dances, generated live with WebAudio:
     melody with vibrato/formant shaping, chords, bass, kick/clap/hat.
     The audio clock drives karaoke lyrics, the 3D choreography, beat
     dots and tap-the-beat judging, so everything stays in sync. */
  var perf = null;
  var perfMaster = null, perfVoiceBus = null, perfAnalyser = null,
    perfEchoSend = null, noiseBuf = null;
  var MOVE_LABELS = { bounce: "Bounce", swayL: "Sway left", swayR: "Sway right",
    clap: "Clap", waveL: "Wave left paw", waveR: "Wave right paw",
    spin: "Spin", hop: "Hop", stepL: "Step left", stepR: "Step right",
    point: "Point", bow: "Take a bow", robotL: "Robot left",
    robotR: "Robot right", shimmy: "Shimmy", glideL: "Glide left",
    glideR: "Glide right", sing: "Sing" };

  function perfGraph(ctx) {
    if (perfMaster) return;
    perfMaster = ctx.createGain();
    perfMaster.gain.value = state.sound ? 0.9 : 0;
    perfMaster.connect(ctx.destination);
    perfAnalyser = ctx.createAnalyser();
    perfAnalyser.fftSize = 512;
    perfVoiceBus = ctx.createGain();
    perfVoiceBus.connect(perfAnalyser);
    perfAnalyser.connect(perfMaster);
    /* echo hall: feedback delay fed from the voice bus */
    var delay = ctx.createDelay(1); delay.delayTime.value = 0.27;
    var fb = ctx.createGain(); fb.gain.value = 0.34;
    var damp = ctx.createBiquadFilter(); damp.type = "lowpass";
    damp.frequency.value = 2200;
    perfEchoSend = ctx.createGain(); perfEchoSend.gain.value = 0;
    perfVoiceBus.connect(perfEchoSend);
    perfEchoSend.connect(delay); delay.connect(damp); damp.connect(fb);
    fb.connect(delay); delay.connect(perfMaster);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  function noiseHit(ctx, t, dur, filterType, freq, q, gainVal) {
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    var f = ctx.createBiquadFilter(); f.type = filterType;
    f.frequency.value = freq; f.Q.value = q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(perfMaster);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }
  function scheduleEvent(ctx, ev, t, spb) {
    var voice = Music.voiceById(state.music.voice);
    if (ev.type === "note") {
      var freq = Music.midiToFreq(ev.midi + voice.octave);
      var dur = Math.max(0.14, ev.dur * spb * 0.94);
      var osc = ctx.createOscillator(); osc.type = voice.wave;
      osc.frequency.value = freq;
      if (voice.vibrato) {
        var lfo = ctx.createOscillator(); lfo.frequency.value = 5.6;
        var lfoGain = ctx.createGain(); lfoGain.gain.value = 0;
        lfoGain.gain.setValueAtTime(0, t);
        lfoGain.gain.linearRampToValueAtTime(freq * voice.vibrato, t + Math.min(0.35, dur));
        lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
        lfo.start(t); lfo.stop(t + dur + 0.05);
      }
      var formant = ctx.createBiquadFilter(); formant.type = "peaking";
      formant.frequency.value = voice.octave > 0 ? 1400 : 900;
      formant.Q.value = 0.9; formant.gain.value = 5;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.21, t + 0.035);
      g.gain.setValueAtTime(0.21, Math.max(t + 0.04, t + dur - 0.07));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(formant); formant.connect(g); g.connect(perfVoiceBus);
      osc.start(t); osc.stop(t + dur + 0.05);
      if (voice.robot) { /* detuned fifth shadow = beep-boop sheen */
        var osc2 = ctx.createOscillator(); osc2.type = "square";
        osc2.frequency.value = freq * 1.5;
        var g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
        g2.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc2.connect(g2); g2.connect(perfVoiceBus);
        osc2.start(t); osc2.stop(t + dur + 0.05);
      }
    } else if (ev.type === "chord") {
      ev.midis.forEach(function (midi) {
        var o = ctx.createOscillator(); o.type = "triangle";
        o.frequency.value = Music.midiToFreq(midi + 12);
        var lp = ctx.createBiquadFilter(); lp.type = "lowpass";
        lp.frequency.value = 1500;
        var cg = ctx.createGain();
        var cdur = ev.dur * spb;
        cg.gain.setValueAtTime(0.0001, t);
        cg.gain.exponentialRampToValueAtTime(0.05, t + 0.09);
        cg.gain.exponentialRampToValueAtTime(0.001, t + cdur);
        o.connect(lp); lp.connect(cg); cg.connect(perfMaster);
        o.start(t); o.stop(t + cdur + 0.05);
      });
    } else if (ev.type === "bass") {
      var bo = ctx.createOscillator(); bo.type = "sine";
      bo.frequency.value = Music.midiToFreq(ev.midi);
      var bg = ctx.createGain();
      var bdur = ev.dur * spb;
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.17, t + 0.025);
      bg.gain.exponentialRampToValueAtTime(0.001, t + bdur);
      bo.connect(bg); bg.connect(perfMaster);
      bo.start(t); bo.stop(t + bdur + 0.05);
    } else if (ev.type === "kick") {
      var ko = ctx.createOscillator(); ko.type = "sine";
      ko.frequency.setValueAtTime(155, t);
      ko.frequency.exponentialRampToValueAtTime(46, t + 0.2);
      var kg = ctx.createGain();
      kg.gain.setValueAtTime(0.5, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      ko.connect(kg); kg.connect(perfMaster);
      ko.start(t); ko.stop(t + 0.26);
    } else if (ev.type === "clap") {
      noiseHit(ctx, t, 0.16, "bandpass", 1700, 1.1, 0.16);
      noiseHit(ctx, t + 0.035, 0.2, "bandpass", 1500, 1.1, 0.1);
    } else if (ev.type === "hat") {
      noiseHit(ctx, t, ev.accent ? 0.09 : 0.045, "highpass", 7200, 0.7,
        ev.accent ? 0.075 : 0.04);
    }
  }

  function perfTitle(p) {
    if (p.mode === "dance") return p.dance.name;
    if (p.mode === "sing") return p.song.name;
    return p.song.name + " + " + p.dance.name;
  }
  function buildKaraoke(p) {
    var wrap = $("karaoke"); wrap.innerHTML = "";
    if (p.mode === "dance") {
      var d = document.createElement("div");
      d.className = "k-line current"; d.id = "danceMoveLine";
      d.textContent = "Get ready to copy the moves";
      wrap.appendChild(d);
      return;
    }
    p.song.lines.forEach(function (line, lineIdx) {
      var div = document.createElement("div");
      div.className = "k-line"; div.setAttribute("data-line", lineIdx);
      var at = lineIdx * Music.BEATS_PER_LINE;
      line.forEach(function (n) {
        var span = document.createElement("span");
        span.className = "k-syl";
        span.setAttribute("data-beat", at);
        span.textContent = n[2];
        div.appendChild(span);
        at += n[1];
      });
      wrap.appendChild(div);
    });
  }
  function startPerformance(opts) {
    opts = opts || {};
    var mode = opts.mode || state.music.mode;
    var song = Music.songById(opts.songId || state.music.song) || Music.SONGS[0];
    var dance = Music.danceById(opts.danceId || state.music.dance) || Music.DANCES[0];
    if (mode !== "dance" && state.level < song.level) {
      toast(song.name + " unlocks at level " + song.level + ". Feed, play and chat to grow.");
      pet.play("sad"); return false;
    }
    if (mode !== "sing" && state.level < dance.level) {
      toast(dance.name + " unlocks at level " + dance.level + ". Feed, play and chat to grow.");
      pet.play("sad"); return false;
    }
    if (perf) stopPerformance({ silent: true, noReward: true });
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    state.music.song = song.id; state.music.dance = dance.id;
    state.music.mode = mode; save();
    var bpm = (mode === "dance" ? dance.bpm : song.bpm) * state.music.tempo / 100;
    var spb = 60 / bpm;
    var backing = Music.backingById(state.music.backing);
    var events = (mode === "dance" ? Music.buildDanceSchedule(dance)
      : Music.buildSongSchedule(song, mode)).filter(function (ev) {
        if (ev.type === "note") return true;
        if (ev.type === "chord") return backing.chords;
        if (ev.type === "bass") return backing.bass;
        return backing.drums;
      });
    var ctx = ac(); perfGraph(ctx);
    if (ctx.state === "suspended") ctx.resume();
    perfMaster.gain.value = state.sound ? 0.9 : 0;
    perfEchoSend.gain.value =
      Music.voiceById(state.music.voice).echo && mode !== "dance" ? 0.5 : 0;
    var countIn = 4;
    var startTime = ctx.currentTime + 0.18 + countIn * spb;
    perf = { ctx: ctx, mode: mode, song: song, dance: dance, bpm: bpm, spb: spb,
      events: events, idx: 0, startTime: startTime, countIn: countIn,
      totalBeats: mode === "dance" ? Music.danceTotalBeats()
        : Music.totalBeats(song),
      notes: events.filter(function (e) { return e.type === "note"; }),
      paused: false, hits: 0, taps: 0, combo: 0, bestCombo: 0, score: 0,
      lastTapBeat: -999, lastLine: -1, lastBeatInt: -999, finished: false,
      interval: null, raf: null };
    /* count-in clicks so the first beat is easy to catch */
    for (var ci = 0; ci < countIn; ci++) {
      var ct = startTime - (countIn - ci) * spb;
      noiseHit(ctx, ct, 0.07, "highpass", 6000, 0.7, ci === countIn - 1 ? 0.14 : 0.07);
    }
    pet.startPerformance({ sing: mode !== "dance",
      danceId: mode === "sing" ? null : dance.id,
      expression: mode === "dance" ? "playful" : song.expression });
    pet.setPerformanceBeat(-countIn);
    $("nowPlaying").hidden = false;
    $("npTitle").innerHTML = Icons.icon(mode === "dance" ? dance.icon : song.icon, 19) +
      "<span></span>";
    $("npTitle").children[1].textContent = perfTitle(perf);
    $("lyricStrip").hidden = false;
    $("lyricStrip").textContent = "Ready...";
    $("comboText").textContent = "Tap the beat!";
    $("tapJudge").textContent = "Every beat counts. Perfect taps build your combo.";
    setPauseButton(false);
    buildKaraoke(perf);
    renderMusic();
    perf.interval = setInterval(scheduleAhead, 90);
    scheduleAhead();
    perf.raf = requestAnimationFrame(perfTick);
    if (opts.announce !== false)
      say((mode === "dance" ? dance.name + "! Copy my moves!"
        : song.name + "! Sing along with me!"), false);
    return true;
  }
  function scheduleAhead() {
    if (!perf || perf.paused) return;
    var ctx = perf.ctx;
    var horizon = ctx.currentTime + 0.3;
    while (perf.idx < perf.events.length) {
      var ev = perf.events[perf.idx];
      var t = perf.startTime + ev.beat * perf.spb;
      if (t > horizon) break;
      scheduleEvent(ctx, ev, Math.max(t, ctx.currentTime + 0.01), perf.spb);
      perf.idx++;
    }
  }
  function perfBeatNow() {
    if (!perf) return 0;
    return (perf.ctx.currentTime - perf.startTime) / perf.spb;
  }
  var analyserData = null;
  function perfTick() {
    if (!perf) return;
    perf.raf = requestAnimationFrame(perfTick);
    var beat = perfBeatNow();
    pet.setPerformanceBeat(beat);
    var beatInt = Math.floor(beat);
    /* beat dots (count-in beats light up too) */
    var dot = ((beatInt % 4) + 4) % 4;
    var dots = $("beatDots").children;
    for (var i = 0; i < dots.length; i++)
      dots[i].className = i === dot && beat > -perf.countIn ? "on" : "";
    $("npProgress").style.width =
      Math.max(0, Math.min(100, beat / perf.totalBeats * 100)) + "%";
    if (beat < 0) {
      $("lyricStrip").textContent = "Ready... " + Math.ceil(-beat);
    } else if (perf.mode === "dance") {
      if (beatInt !== perf.lastBeatInt) {
        perf.lastBeatInt = beatInt;
        var mv = pet.performanceMove();
        var label = MOVE_LABELS[mv] || "Dance";
        var line = $("danceMoveLine");
        if (line) line.textContent = label + "!";
        $("lyricStrip").textContent = perf.dance.name + " — " + label;
      }
    } else {
      var lineIdx = Music.lineAtBeat(perf.song, beat);
      if (lineIdx !== perf.lastLine) {
        perf.lastLine = lineIdx;
        var lines = $("karaoke").children;
        for (var li = 0; li < lines.length; li++) {
          lines[li].className = "k-line" +
            (li === lineIdx ? " current" : li < lineIdx ? " done" : "");
        }
        $("lyricStrip").textContent = Music.lineText(perf.song, lineIdx);
      }
      var syls = $("karaoke").querySelectorAll(".k-syl");
      syls.forEach(function (span) {
        span.classList.toggle("sung",
          parseFloat(span.getAttribute("data-beat")) <= beat);
      });
      /* lip-sync: real voice level, with a note envelope underneath so
         the mouth still moves when sound is off */
      var level = 0.06;
      if (perfAnalyser && state.sound) {
        if (!analyserData) analyserData = new Uint8Array(perfAnalyser.fftSize);
        perfAnalyser.getByteTimeDomainData(analyserData);
        var sum = 0;
        for (var s2 = 0; s2 < analyserData.length; s2++) {
          var v = (analyserData[s2] - 128) / 128;
          sum += v * v;
        }
        level = Math.max(level, Math.sqrt(sum / analyserData.length) * 3.4);
      }
      for (var ni = 0; ni < perf.notes.length; ni++) {
        var n = perf.notes[ni];
        if (beat >= n.beat && beat <= n.beat + n.dur) {
          level = Math.max(level, 0.8);
          break;
        }
      }
      pet.setMouthLevel(Math.min(1.3, level));
    }
    if (beat >= perf.totalBeats + 0.8) finishPerformance();
  }
  function setPauseButton(paused) {
    $("btnPerfPause").innerHTML =
      Icons.icon(paused ? "play" : "pause", 17) + (paused ? " Resume" : " Pause");
  }
  function pausePerformance() {
    if (!perf) return;
    var ctx = perf.ctx;
    if (perf.paused) {
      perf.paused = false; ctx.resume(); setPauseButton(false);
    } else {
      perf.paused = true; ctx.suspend(); setPauseButton(true);
    }
  }
  function cleanupPerformance() {
    if (!perf) return;
    clearInterval(perf.interval);
    if (perf.raf) cancelAnimationFrame(perf.raf);
    if (perf.ctx.state === "suspended") perf.ctx.resume();
    pet.stopPerformance();
    $("nowPlaying").hidden = true;
    $("lyricStrip").hidden = true;
    perf = null;
  }
  function payPerformance(p, frac, completed, silent) {
    var reward = Music.rewardFor({ mode: p.mode, frac: frac,
      completed: completed, hits: p.hits, bestCombo: p.bestCombo });
    state.music = Music.recordPerformance(state.music, {
      mode: p.mode, songId: p.mode !== "dance" ? p.song.id : null,
      danceId: p.mode !== "sing" ? p.dance.id : null,
      hits: p.hits, bestCombo: p.bestCombo }, reward);
    state.coins += reward.coins;
    state.meters.happiness = Brain.clamp(state.meters.happiness +
      (completed ? 7 : 3));
    if (p.mode !== "sing")
      state.meters.energy = Brain.clamp(state.meters.energy - 4);
    renderMeters(); renderMusic(); save();
    if (reward.xp) gainXp(reward.xp, 0);
    return reward;
  }
  function finishPerformance() {
    if (!perf || perf.finished) return;
    perf.finished = true;
    var p = perf;
    cleanupPerformance();
    var reward = payPerformance(p, 1, true, false);
    pet.play("happy");
    pet.setExpression("proud", 4.5);
    SFX.chime();
    var comboLine = p.bestCombo >= 8
      ? " Best combo x" + p.bestCombo + "!" : "";
    say(state.pidgin
      ? "Na show be that!" + comboLine + " We earn " + reward.coins + " coins."
      : "What a show!" + comboLine + " We earned " + reward.coins + " coins.",
      false);
    toast(perfTitle(p) + " complete: +" + reward.coins + " coins, +" +
      reward.xp + " XP");
  }
  function stopPerformance(opts) {
    opts = opts || {};
    if (!perf) return false;
    var p = perf;
    var frac = Math.max(0, Math.min(1, perfBeatNow() / p.totalBeats));
    cleanupPerformance();
    if (!opts.noReward && frac >= 0.4) {
      var reward = payPerformance(p, frac, false, opts.silent);
      if (!opts.silent)
        toast("Show stopped: +" + reward.coins + " coins, +" + reward.xp + " XP");
    } else {
      renderMusic();
    }
    if (!opts.silent)
      say(state.pidgin ? "Okay, show don stop. We go run am again!"
        : "Okay, show stopped. Encore later!", false);
    return true;
  }
  function tapBeat() {
    if (!perf || perf.paused) return;
    var beat = perfBeatNow();
    if (beat < -0.25) return;
    var nearest = Math.round(beat);
    if (nearest === perf.lastTapBeat) return;
    perf.lastTapBeat = nearest;
    var judged = Music.judgeTap((beat - nearest) * perf.spb);
    perf.taps++;
    if (judged.hit) {
      perf.hits++; perf.combo++;
      perf.bestCombo = Math.max(perf.bestCombo, perf.combo);
      perf.score += judged.points + Math.min(50, perf.combo * 2);
      tone(520 + Math.min(perf.combo, 16) * 28, 700 + perf.combo * 28,
        0.09, "triangle", 0.07);
    } else {
      perf.combo = 0;
      tone(190, 130, 0.14, "sine", 0.06);
    }
    $("tapJudge").textContent = judged.label + "! Score " + perf.score +
      (perf.combo > 1 ? " · combo x" + perf.combo : "");
    $("comboText").textContent = perf.combo > 1
      ? "Combo x" + perf.combo : "Tap the beat!";
    var pad = $("tapPad");
    pad.classList.remove("judge-perfect", "judge-miss");
    void pad.offsetWidth;
    pad.classList.add(judged.label === "Perfect" ? "judge-perfect"
      : judged.hit ? "judge-perfect" : "judge-miss");
    setTimeout(function () {
      pad.classList.remove("judge-perfect", "judge-miss");
    }, 220);
  }
  $("tapPad").addEventListener("pointerdown", function (e) {
    e.preventDefault(); tapBeat();
  });
  document.addEventListener("keydown", function (e) {
    if (!perf || e.code !== "Space") return;
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
    e.preventDefault(); tapBeat();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && perf && !perf.paused) pausePerformance();
  });
  $("btnPerfPause").addEventListener("click", pausePerformance);
  $("btnPerfStop").addEventListener("click", function () { stopPerformance({}); });
  $("btnPerform").addEventListener("click", function () {
    startPerformance({});
  });
  $("btnSurpriseSong").addEventListener("click", function () {
    var songs = Music.SONGS.filter(function (s) { return state.level >= s.level; });
    var dances = Music.DANCES.filter(function (d) { return state.level >= d.level; });
    startPerformance({
      mode: "both",
      songId: songs[Math.floor(Math.random() * songs.length)].id,
      danceId: dances[Math.floor(Math.random() * dances.length)].id });
  });
  $("btnMusic").addEventListener("click", function () {
    switchPanel("music");
  });
  $("tempoSlider").addEventListener("input", function () {
    state.music.tempo = parseInt(this.value, 10);
    $("tempoOut").textContent = state.music.tempo + "%";
    save(); renderPerfSummary();
  });

  function renderPerfSummary() {
    var song = Music.songById(state.music.song);
    var dance = Music.danceById(state.music.dance);
    var mode = state.music.mode;
    var bpm = Math.round((mode === "dance" ? dance.bpm : song.bpm) *
      state.music.tempo / 100);
    $("perfSummary").textContent =
      (mode === "dance" ? dance.name : mode === "sing" ? song.name
        : song.name + " with the " + dance.name) +
      " · " + Music.voiceById(state.music.voice).name + " voice · " +
      Music.backingById(state.music.backing).name + " · " + bpm + " BPM";
  }
  function musicCard(item, kind) {
    var locked = state.level < item.level;
    var selected = kind === "song"
      ? state.music.song === item.id : state.music.dance === item.id;
    var plays = state.music.plays[item.id] || 0;
    var b = document.createElement("button");
    b.className = "song-card" + (selected ? " selected" : "") +
      (locked ? " locked" : "");
    b.type = "button";
    b.setAttribute("data-" + kind, item.id);
    b.setAttribute("aria-pressed", String(selected));
    b.innerHTML = '<span class="shop-ico">' + Icons.icon(item.icon, 25) +
      "</span><b></b><span class=\"desc\"></span><span class=\"meta\"></span>";
    b.children[1].textContent = item.name;
    b.children[2].textContent = item.desc;
    b.children[3].innerHTML = Icons.icon(locked ? "lock" : "timer", 14) +
      "<span></span>";
    b.children[3].children[1].textContent = locked
      ? "Unlocks at level " + item.level
      : item.bpm + " BPM" + (plays ? " · played " + plays + "x" : "");
    b.addEventListener("click", function () {
      if (locked) {
        toast(item.name + " unlocks at level " + item.level +
          ". Feed, play and chat to grow.");
        pet.play("sad"); return;
      }
      if (kind === "song") {
        state.music.song = item.id;
        if (state.music.mode === "dance") state.music.mode = "both";
        /* little preview: first line of the melody */
        if (!perf) {
          var spb = 60 / item.bpm, at = 0;
          item.lines[0].forEach(function (n) {
            tone(Music.midiToFreq(item.root +
              Music.degreeToSemitone(n[0])), Music.midiToFreq(item.root +
              Music.degreeToSemitone(n[0])), n[1] * spb * 0.9,
              "triangle", 0.09, at);
            at += n[1] * spb;
          });
          pet.setExpression(item.expression, 3);
        }
      } else {
        state.music.dance = item.id;
        if (state.music.mode === "sing") state.music.mode = "both";
        if (!perf) { pet.play("dance"); SFX.dance(); }
      }
      save(); renderMusic();
    });
    return b;
  }
  function renderMusic() {
    var rec = state.music;
    var stats = $("musicStats"); stats.innerHTML = "";
    [["disc", rec.performances + (rec.performances === 1 ? " show" : " shows")],
     ["music", rec.songsSung + (rec.songsSung === 1 ? " song" : " songs")],
     ["flame", "best combo x" + rec.bestCombo]].forEach(function (pair) {
      var wrap = document.createElement("span");
      wrap.innerHTML = hudPill(pair[0], pair[1], false);
      wrap.firstChild.children[1].textContent = pair[1];
      stats.appendChild(wrap.firstChild);
    });
    var modeRow = $("modeRow"); modeRow.innerHTML = "";
    Music.MODES.forEach(function (m) {
      var b = document.createElement("button");
      b.className = "chip" + (rec.mode === m.id ? " selected" : "");
      b.type = "button"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(rec.mode === m.id));
      b.setAttribute("data-mode", m.id);
      b.innerHTML = Icons.icon(m.icon, 15) + "<span></span>";
      b.children[1].textContent = m.name;
      b.addEventListener("click", function () {
        state.music.mode = m.id; save(); SFX.pop(); renderMusic();
      });
      modeRow.appendChild(b);
    });
    var songGrid = $("songGrid"); songGrid.innerHTML = "";
    Music.SONGS.forEach(function (s) { songGrid.appendChild(musicCard(s, "song")); });
    var danceGrid = $("danceGrid"); danceGrid.innerHTML = "";
    Music.DANCES.forEach(function (d) { danceGrid.appendChild(musicCard(d, "dance")); });
    var voiceGrid = $("singVoiceGrid"); voiceGrid.innerHTML = "";
    Music.VOICES.forEach(function (v) {
      var b = document.createElement("button");
      b.className = "voice-style" + (rec.voice === v.id ? " selected" : "");
      b.type = "button"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(rec.voice === v.id));
      b.setAttribute("data-sing-voice", v.id);
      b.innerHTML = Icons.icon(v.icon, 22) + "<b></b><span></span>";
      b.children[1].textContent = v.name;
      b.children[2].textContent = v.desc;
      b.addEventListener("click", function () {
        state.music.voice = v.id; save(); renderMusic();
        if (!perf) [0, 2, 4].forEach(function (deg, i) {
          tone(Music.midiToFreq(60 + Music.degreeToSemitone(deg) + v.octave),
            Music.midiToFreq(60 + Music.degreeToSemitone(deg) + v.octave),
            0.22, v.wave, 0.08, i * 0.16);
        });
      });
      voiceGrid.appendChild(b);
    });
    var backingGrid = $("backingGrid"); backingGrid.innerHTML = "";
    Music.BACKINGS.forEach(function (bk) {
      var b = document.createElement("button");
      b.className = "voice-style" + (rec.backing === bk.id ? " selected" : "");
      b.type = "button"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(rec.backing === bk.id));
      b.setAttribute("data-backing", bk.id);
      b.innerHTML = Icons.icon(bk.icon, 22) + "<b></b><span></span>";
      b.children[1].textContent = bk.name;
      b.children[2].textContent = bk.desc;
      b.addEventListener("click", function () {
        state.music.backing = bk.id; save(); SFX.pop(); renderMusic();
      });
      backingGrid.appendChild(b);
    });
    $("tempoSlider").value = rec.tempo;
    $("tempoOut").textContent = rec.tempo + "%";
    renderPerfSummary();
  }

  /* Chat music requests, answered with a real performance. */
  function handleMusicRequest(req) {
    var pidgin = state.pidgin;
    if (req.type === "stop") {
      if (perf) { stopPerformance({ silent: true }); }
      return pidgin ? "Okay, music don stop. My throat dey rest small."
        : "Okay, music stopped. My throat is resting.";
    }
    if (req.type === "list" || req.type === "open") {
      switchPanel("music");
        var names = Music.SONGS.map(function (s) { return s.name; }).join(", ");
      return pidgin
        ? "Na my songs be this: " + names + ". Pick one, or just say sing!"
        : "My songs: " + names + ". Pick one in the Music tab, or just say sing!";
    }
    if (req.type === "song") {
      var song = req.id ? Music.songById(req.id)
        : Music.songById(state.music.song);
      if (state.level < song.level)
        return pidgin
          ? song.name + " go unlock for level " + song.level + ". Make we grow first!"
          : song.name + " unlocks at level " + song.level + ". Let us grow first!";
      var mode = state.music.mode === "dance" ? "both" : state.music.mode;
      startPerformance({ mode: mode, songId: song.id, announce: false });
      return pidgin ? "Oya! " + song.name + " — sing along with me, tap the beat!"
        : "Here we go: " + song.name + ". Sing along and tap the beat!";
    }
    if (req.type === "dance") {
      var dance = req.id ? Music.danceById(req.id)
        : Music.danceById(state.music.dance);
      if (state.level < dance.level)
        return pidgin
          ? dance.name + " go unlock for level " + dance.level + ". Make we grow first!"
          : dance.name + " unlocks at level " + dance.level + ". Let us grow first!";
      startPerformance({ mode: "dance", danceId: dance.id, announce: false });
      return pidgin ? "Gbese! " + dance.name + " — copy my moves!"
        : dance.name + " time. Copy my moves!";
    }
    /* both */
    startPerformance({ mode: "both", announce: false });
    return pidgin ? "Full show! Sing plus dance — tap the beat make combo grow!"
      : "Full show: singing and dancing. Tap the beat to grow your combo!";
  }

  /* ---------- mini-games (Day 4) ---------- */
  var currentGame = null, gameFinished = false;
  var gameTimers = [], catchRaf = null, memoryClock = null;
  function later(fn, ms) { var id = setTimeout(fn, ms); gameTimers.push(id); return id; }
  function clearGameTimers() {
    gameTimers.forEach(clearTimeout); gameTimers = [];
    if (catchRaf) cancelAnimationFrame(catchRaf); catchRaf = null;
    if (memoryClock) clearInterval(memoryClock); memoryClock = null;
  }
  var currentPanel = null;
  function syncSheetClass() {
    document.body.classList.toggle("sheet-open",
      !!currentPanel || !$("voiceCard").hidden);
  }
  function switchPanel(name) {
    if (name) $("voiceCard").hidden = true;
    document.querySelectorAll(".tab").forEach(function (t) {
      var on = t.getAttribute("data-panel") === name;
      t.classList.toggle("selected", on);
      t.setAttribute("aria-selected", String(on));
    });
    ["chat", "feed", "tricks", "music", "photo", "games", "style", "day"].forEach(function (p) {
      $("panel-" + p).hidden = p !== name;
    });
    if (name) {
      hintDone("tabs");
      if (name === "games" || name === "music") hintDone("explore");
    }
    if (name === "photo" && currentPanel !== "photo") enterPhotoStudio();
    if (name !== "photo" && currentPanel === "photo") exitPhotoStudio();
    currentPanel = name;
    if (name) $("panel-" + name).scrollTop = 0;
    syncSheetClass();
  }
  /* Close buttons on every sheet, so the full stage is one tap away. */
  ["chat", "feed", "tricks", "music", "photo", "games", "style", "day"].forEach(function (p) {
    var b = document.createElement("button");
    b.className = "sheet-close"; b.type = "button";
    b.setAttribute("aria-label", "Close panel");
    b.innerHTML = Icons.icon("x", 18);
    b.addEventListener("click", function () { switchPanel(null); });
    $("panel-" + p).prepend(b);
  });
  (function () {
    var b = document.createElement("button");
    b.className = "sheet-close"; b.type = "button";
    b.setAttribute("aria-label", "Close voice panel");
    b.innerHTML = Icons.icon("x", 18);
    b.addEventListener("click", function () {
      $("voiceCard").hidden = true; syncSheetClass();
    });
    $("voiceCard").prepend(b);
  })();
  /* Day 11: every sheet gets a real drag handle — pull down (or right
     on desktop side panels) to close, flick works, short pulls snap
     back. Tapping the handle closes too, for discoverability. */
  function addSheetDrag(el, closeFn) {
    var handle = document.createElement("button");
    handle.className = "sheet-handle"; handle.type = "button";
    handle.setAttribute("aria-label", "Close panel. Drag down or tap.");
    handle.innerHTML = "<i></i>";
    el.prepend(handle);
    var start = null;
    function axis() {
      return window.matchMedia("(min-width: 900px)").matches ? "x" : "y";
    }
    handle.addEventListener("pointerdown", function (e) {
      start = { x: e.clientX, y: e.clientY, t: performance.now(),
        last: 0, lastT: performance.now(), v: 0, moved: false };
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add("dragging");
    });
    handle.addEventListener("pointermove", function (e) {
      if (!start) return;
      var raw = axis() === "x" ? e.clientX - start.x : e.clientY - start.y;
      var now = performance.now();
      if (now > start.lastT)
        start.v = (raw - start.last) / (now - start.lastT);
      start.last = raw; start.lastT = now;
      if (Math.abs(raw) > 4) start.moved = true;
      var off = Polish.sheetDragOffset(raw);
      el.style.transform = axis() === "x"
        ? "translateX(" + off + "px)" : "translateY(" + off + "px)";
    });
    function release(e) {
      if (!start) return;
      var raw = axis() === "x" ? e.clientX - start.x : e.clientY - start.y;
      var size = axis() === "x" ? el.offsetWidth : el.offsetHeight;
      var decision = Polish.sheetDragDecision(raw, start.v, size);
      var wasDrag = start.moved;
      start = null;
      el.classList.remove("dragging");
      el.style.transform = "";
      if (decision === "close" || !wasDrag) closeFn();
    }
    handle.addEventListener("pointerup", release);
    handle.addEventListener("pointercancel", function () {
      start = null; el.classList.remove("dragging"); el.style.transform = "";
    });
    /* keyboard: Enter/Space on the handle closes (click without drag) */
    handle.addEventListener("click", function (e) {
      if (e.detail === 0) closeFn();
    });
  }
  ["chat", "feed", "tricks", "music", "photo", "games", "style", "day"].forEach(function (p) {
    addSheetDrag($("panel-" + p), function () { switchPanel(null); });
  });
  addSheetDrag($("voiceCard"), function () {
    $("voiceCard").hidden = true; syncSheetClass();
  });

  /* Day 11: scroll-edge fades so a cut-off action bar / tab dock
     reads as "more this way", plus an honest offline pill. */
  function wireScrollFades(el) {
    if (!el) return;
    function update() {
      var f = Polish.scrollFades(el.scrollLeft, el.scrollWidth, el.clientWidth);
      el.classList.toggle("fade-left", f.left);
      el.classList.toggle("fade-right", f.right);
    }
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    setTimeout(update, 60); setTimeout(update, 600);
  }
  wireScrollFades(document.querySelector(".action-bar"));
  wireScrollFades(document.querySelector(".tabs"));
  function renderNet() { $("netPill").hidden = navigator.onLine !== false; }
  window.addEventListener("offline", function () {
    renderNet();
    toast(state.pidgin ? "Network don go, but I still dey here with you."
                       : "You are offline. Padi still works fully on this device.");
  });
  window.addEventListener("online", function () {
    renderNet(); toast(state.pidgin ? "Network don come back!" : "Back online.");
  });
  renderNet();
  renderHint();

  function hudPill(icon, text, hot) {
    return '<span class="pill' + (hot ? " hot" : "") + '">' + Icons.icon(icon, 15) +
      "<span></span></span>";
  }
  function setHud(items) {
    var hud = $("gameHud"); hud.innerHTML = "";
    items.forEach(function (it) {
      var wrap = document.createElement("span");
      wrap.innerHTML = hudPill(it.icon, it.text, it.hot);
      var pill = wrap.firstChild;
      pill.children[1].textContent = it.text;
      hud.appendChild(pill);
    });
  }
  function renderGamesHub() {
    var rec = state.games;
    var stats = $("gamesStats"); stats.innerHTML = "";
    [[ "trophy", rec.wins + " wins" ], [ "gamepad", rec.played + " played" ],
     [ "coin", rec.coinsEarned + " coins won" ]].forEach(function (pair) {
      var wrap = document.createElement("span");
      wrap.innerHTML = hudPill(pair[0], pair[1], false);
      wrap.firstChild.children[1].textContent = pair[1];
      stats.appendChild(wrap.firstChild);
    });
    var dRow = $("difficultyRow"); dRow.innerHTML = "";
    Object.keys(Games.DIFFICULTIES).forEach(function (id) {
      var d = Games.DIFFICULTIES[id];
      var b = document.createElement("button");
      b.className = "chip" + (rec.difficulty === id ? " selected" : "");
      b.type = "button"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(rec.difficulty === id));
      b.setAttribute("data-difficulty", id);
      b.textContent = d.name;
      b.addEventListener("click", function () {
        state.games.difficulty = id; save(); SFX.pop(); renderGamesHub();
      });
      dRow.appendChild(b);
    });
    $("difficultyHint").textContent = Games.difficulty(rec.difficulty).desc +
      ". Applies to all three games.";
    var grid = $("gameGrid"); grid.innerHTML = "";
    Games.GAMES.forEach(function (g) {
      var b = document.createElement("button");
      b.className = "game-card"; b.type = "button";
      b.setAttribute("data-game", g.id);
      b.innerHTML = '<span class="game-ico">' + Icons.icon(g.icon, 26) + "</span>" +
        "<b></b><span></span>" +
        '<span class="best">' + Icons.icon("trophy", 14) + "<span></span></span>";
      b.children[1].textContent = g.name;
      b.children[2].textContent = g.desc;
      b.children[3].children[1].textContent =
        rec.best[g.id] > 0 ? "Best: " + rec.best[g.id] : "No score yet — be the first";
      b.addEventListener("click", function () { openGame(g.id); });
      grid.appendChild(b);
    });
  }
  function openGames(gameId) {
    switchPanel("games");
    if (gameId && Games.gameById(gameId)) openGame(gameId);
    else { closeGameToHub(); }
  }
  function closeGameToHub() {
    clearGameTimers();
    currentGame = null;
    $("gameStage").hidden = true;
    $("gamesHub").hidden = false;
    renderGamesHub();
  }
  function openGame(id) {
    careDone("play");
    clearGameTimers();
    currentGame = id; gameFinished = false;
    var g = Games.gameById(id);
    $("gamesHub").hidden = true;
    $("gameStage").hidden = false;
    $("gameTitle").textContent = g.name;
    $("gameHow").textContent = g.how;
    $("gameDiffPill").textContent = Games.difficulty(state.games.difficulty).name;
    $("gameResult").hidden = true;
    $("catchWrap").hidden = id !== "catch";
    $("memoryWrap").hidden = id !== "memory";
    $("saysWrap").hidden = id !== "says";
    SFX.pop();
    pet.setExpression("curious", 3);
    if (id === "catch") initCatch();
    else if (id === "memory") startMemory();
    else initSays();
  }
  $("btnGameBack").addEventListener("click", closeGameToHub);
  $("btnGames").addEventListener("click", function () {
    openGames();
    say(state.pidgin ? "Game time! Pick one, make we play." :
      "Game time. Pick one and let us play.", false);
  });

  function finishGame(id, score, won, headline, detail) {
    if (gameFinished) return;
    gameFinished = true;
    var reward = Games.rewardFor(id, state.games.difficulty, score, won);
    var recorded = Games.recordResult(state.games, id, score, won, reward.coins);
    recorded.records.difficulty = state.games.difficulty;
    state.games = recorded.records;
    state.coins += reward.coins;
    state.meters.energy = Brain.clamp(state.meters.energy - 4);
    var box = $("gameResult");
    box.hidden = false;
    box.innerHTML = "<b></b><span></span>" +
      '<span class="reward"></span>' +
      '<div class="game-controls"><button class="btn-primary" id="btnPlayAgain">' +
      Icons.icon("replay", 18) + " Play again</button>" +
      '<button class="btn-secondary" id="btnResultHub">' + Icons.icon("gamepad", 18) +
      " All games</button></div>";
    box.children[0].textContent = headline + (recorded.isBest && score > 0 ? " New best score." : "");
    box.children[1].textContent = detail;
    box.children[2].textContent = "+" + reward.coins + " coins, +" + reward.xp + " XP";
    $("btnPlayAgain").addEventListener("click", function () { openGame(id); });
    $("btnResultHub").addEventListener("click", closeGameToHub);
    if (won) {
      pet.play("dance"); SFX.chime();
      pet.setExpression("proud", 4.5);
      say(state.pidgin ? "Champion! Na you win am. I proud of you die." :
        "Champion. You won, and I am so proud of you.", false);
    } else {
      pet.play("happy"); SFX.pop();
      pet.setExpression("playful", 4);
      say(state.pidgin ? "No wahala, we go try again. You still collect small reward." :
        "No worries, we go again. You still earned a little reward.", false);
    }
    gainXp(reward.xp, won ? 7 : 3);
    renderMeters(); save();
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ----- Treat Catch ----- */
  var catchGame = null, catchTargetX = 0.5, catchLastTs = 0, catchPopups = [];
  function catchHud() {
    if (!catchGame) return;
    setHud([
      { icon: "target", text: "Score " + catchGame.score },
      { icon: "timer", text: Math.ceil(catchGame.timeLeft) + "s left",
        hot: catchGame.timeLeft <= 5 && !catchGame.over },
      { icon: "flame", text: "Combo x" + catchGame.combo, hot: catchGame.combo >= 4 },
      { icon: "basket", text: catchGame.caught + " caught" }
    ]);
  }
  function drawFishShape(g, x, y, s, body, fin) {
    g.save(); g.translate(x, y);
    g.fillStyle = fin;
    g.beginPath(); g.moveTo(-s * 0.7, 0); g.lineTo(-s * 1.25, -s * 0.55);
    g.lineTo(-s * 1.25, s * 0.55); g.closePath(); g.fill();
    g.fillStyle = body;
    g.beginPath(); g.ellipse(0, 0, s, s * 0.62, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#232946";
    g.beginPath(); g.arc(s * 0.45, -s * 0.15, s * 0.11, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function drawStarShape(g, x, y, s) {
    g.save(); g.translate(x, y); g.fillStyle = "#ffd23d";
    g.strokeStyle = "#e8a10c"; g.lineWidth = 2;
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? s * 0.45 : s, a = -Math.PI / 2 + i * Math.PI / 5;
      var px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  function drawChilliShape(g, x, y, s) {
    g.save(); g.translate(x, y); g.rotate(0.5);
    g.fillStyle = "#e63b3b";
    g.beginPath();
    g.moveTo(0, -s);
    g.quadraticCurveTo(s * 1.1, -s * 0.2, s * 0.35, s * 1.15);
    g.quadraticCurveTo(s * 0.1, s * 0.35, -s * 0.45, -s * 0.55);
    g.closePath(); g.fill();
    g.strokeStyle = "#2e9e5b"; g.lineWidth = 4; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.3, -s * 1.35, s * 0.7, -s * 1.4); g.stroke();
    g.restore();
  }
  function drawCatch() {
    var c = $("catchCanvas"), g = c.getContext("2d");
    var W = c.width, H = c.height;
    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#2b3a67"); grad.addColorStop(0.78, "#3a4a80");
    grad.addColorStop(0.78, "#6b4a2f"); grad.addColorStop(1, "#54381f");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    /* bunting */
    var cols = ["#ffb84d", "#ff7ba5", "#4fe0c0", "#b79ced"];
    for (var i = 0; i < 9; i++) {
      g.fillStyle = cols[i % 4];
      var bx = 26 + i * (W - 52) / 8, by = 20 + Math.sin(i / 8 * Math.PI) * 16;
      g.beginPath(); g.moveTo(bx - 13, by); g.lineTo(bx + 13, by);
      g.lineTo(bx, by + 24); g.closePath(); g.fill();
    }
    if (!catchGame) {
      g.fillStyle = "rgba(244,246,255,.92)";
      g.font = "700 30px system-ui, sans-serif"; g.textAlign = "center";
      g.fillText("Treats will fall from up here", W / 2, H * 0.42);
      g.font = "500 20px system-ui, sans-serif"; g.fillStyle = "rgba(169,180,216,.95)";
      g.fillText("Catch fish and golden stars. Dodge chillies.", W / 2, H * 0.42 + 38);
    } else {
      catchGame.items.forEach(function (it) {
        var x = (it.x + Math.sin(it.sway) * 0.012) * W, y = it.y * H;
        if (it.kind === "fish") drawFishShape(g, x, y, 21, "#ffb84d", "#ff8a3d");
        else if (it.kind === "golden") drawStarShape(g, x, y, 22);
        else drawChilliShape(g, x, y, 18);
      });
    }
    /* basket */
    var bx2 = (catchGame ? catchGame.basketX : catchTargetX) * W;
    var by2 = Games.BASKET_Y * H;
    var half = (catchGame ? catchGame.preset.basketHalf : 0.115) * W;
    g.fillStyle = "#a9744f";
    g.beginPath();
    g.moveTo(bx2 - half, by2); g.lineTo(bx2 + half, by2);
    g.lineTo(bx2 + half * 0.78, by2 + 52); g.lineTo(bx2 - half * 0.78, by2 + 52);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(84,56,31,.65)"; g.lineWidth = 3;
    [-0.55, -0.2, 0.2, 0.55].forEach(function (f) {
      g.beginPath(); g.moveTo(bx2 + half * f, by2 + 3);
      g.lineTo(bx2 + half * f * 0.82, by2 + 50); g.stroke();
    });
    g.fillStyle = "#c98d5f";
    if (g.roundRect) { g.beginPath(); g.roundRect(bx2 - half - 5, by2 - 9, half * 2 + 10, 15, 7); g.fill(); }
    else g.fillRect(bx2 - half - 5, by2 - 9, half * 2 + 10, 15);
    /* paw on the basket */
    g.fillStyle = "rgba(58,28,0,.55)";
    [[-14, 26, 6], [0, 20, 7], [14, 26, 6], [0, 36, 9]].forEach(function (p) {
      g.beginPath(); g.ellipse(bx2 + p[0], by2 + p[1], p[2], p[2] * 0.85, 0, 0, Math.PI * 2); g.fill();
    });
    /* score popups */
    catchPopups = catchPopups.filter(function (p) { return p.life > 0; });
    catchPopups.forEach(function (p) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life));
      g.fillStyle = p.color; g.font = "800 24px system-ui, sans-serif"; g.textAlign = "center";
      g.fillText(p.text, p.x * W, p.y * H);
      g.globalAlpha = 1;
    });
  }
  function initCatch() {
    catchGame = null; catchTargetX = 0.5; catchPopups = [];
    $("btnCatchStart").hidden = false;
    setHud([{ icon: "target", text: "Score 0" }, { icon: "timer", text: "30s" },
            { icon: "flame", text: "Combo x0" }, { icon: "basket", text: "0 caught" }]);
    drawCatch();
  }
  function startCatch() {
    clearGameTimers(); gameFinished = false;
    catchGame = Games.createCatch(state.games.difficulty);
    catchTargetX = 0.5; catchPopups = [];
    $("gameResult").hidden = true;
    $("btnCatchStart").hidden = true;
    pet.setExpression("playful", 3);
    say(state.pidgin ? "Treats dey fall! Catch dem!" : "Treats are falling. Catch them.", false);
    catchLastTs = performance.now();
    var tick = function (ts) {
      if (!catchGame || currentGame !== "catch") return;
      var dt = (ts - catchLastTs) / 1000; catchLastTs = ts;
      Games.stepCatch(catchGame, dt, catchTargetX);
      catchPopups.forEach(function (p) { p.life -= dt * 1.1; p.y -= dt * 0.07; });
      catchGame.events.forEach(function (ev) {
        if (ev.type === "catch") {
          SFX.pop();
          catchPopups.push({ x: ev.x, y: Games.BASKET_Y - 0.05, life: 1,
            text: "+" + ev.points, color: ev.kind === "golden" ? "#ffd23d" : "#4fe0c0" });
          if (ev.combo === 4 || ev.combo === 8) {
            pet.setExpression("joyful", 2.4); SFX.chime();
            catchPopups.push({ x: 0.5, y: 0.3, life: 1.2,
              text: "Combo x" + ev.combo, color: "#ffb84d" });
          }
        } else if (ev.type === "chilli") {
          SFX.thud(); pet.setExpression("surprised", 1.8);
          catchPopups.push({ x: ev.x, y: Games.BASKET_Y - 0.05, life: 1,
            text: ev.points + " chilli", color: "#ff7b7b" });
        }
      });
      drawCatch(); catchHud();
      if (catchGame.over) {
        var threshold = { easy: 12, normal: 16, hard: 20 }[state.games.difficulty];
        finishGame("catch", catchGame.score, catchGame.score >= threshold,
          catchGame.score >= threshold ? "Basket full, champion." : "Time up.",
          "You caught " + catchGame.caught + " treats, best combo x" +
          catchGame.bestCombo + ", and dodged all but " + catchGame.chillies +
          " chillies. Score " + catchGame.score + ".");
        return;
      }
      catchRaf = requestAnimationFrame(tick);
    };
    catchRaf = requestAnimationFrame(tick);
    catchHud();
  }
  $("btnCatchStart").addEventListener("click", startCatch);
  (function bindCatchPointer() {
    var c = $("catchCanvas"), dragging = false;
    function moveTo(clientX) {
      var r = c.getBoundingClientRect();
      catchTargetX = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      if (!catchGame) drawCatch();
    }
    c.addEventListener("pointerdown", function (e) {
      dragging = true; c.setPointerCapture(e.pointerId); moveTo(e.clientX);
    });
    c.addEventListener("pointermove", function (e) { if (dragging) moveTo(e.clientX); });
    c.addEventListener("pointerup", function () { dragging = false; });
    c.addEventListener("pointercancel", function () { dragging = false; });
    c.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { catchTargetX = Math.max(0, catchTargetX - 0.09); e.preventDefault(); }
      if (e.key === "ArrowRight") { catchTargetX = Math.min(1, catchTargetX + 0.09); e.preventDefault(); }
      if (!catchGame) drawCatch();
    });
  })();

  /* ----- Memory Match ----- */
  var memGame = null, memStartMs = 0;
  function memoryHud() {
    if (!memGame) return;
    var secs = memGame.over ? Math.round(memGame.elapsedMs / 1000)
      : Math.floor((Date.now() - memStartMs) / 1000);
    setHud([
      { icon: "cards", text: memGame.matchedPairs + "/" + memGame.preset.pairs + " pairs" },
      { icon: "target", text: memGame.moves + " moves" },
      { icon: "timer", text: secs + "s" }
    ]);
  }
  function renderMemory() {
    var grid = $("memoryGrid");
    grid.style.gridTemplateColumns = "repeat(" + memGame.preset.cols + ", 1fr)";
    grid.innerHTML = "";
    memGame.cards.forEach(function (card) {
      var b = document.createElement("button");
      b.className = "mem-card" + (card.faceUp || card.matched ? " up" : "") +
        (card.matched ? " matched" : "");
      b.type = "button";
      b.setAttribute("data-card", card.index);
      b.setAttribute("aria-label", card.matched ? "Matched " + card.face :
        card.faceUp ? card.face : "Hidden card " + (card.index + 1));
      b.innerHTML = '<span class="mem-inner">' +
        '<span class="mem-face mem-back">' + Icons.icon("paw", 30) + "</span>" +
        '<span class="mem-face mem-front">' + Icons.icon(card.face, 32) + "</span></span>";
      b.addEventListener("click", function () { flipCard(card.index); });
      grid.appendChild(b);
    });
    memoryHud();
  }
  function startMemory() {
    clearGameTimers(); gameFinished = false;
    memGame = Games.createMemory(state.games.difficulty);
    memStartMs = Date.now();
    $("gameResult").hidden = true;
    renderMemory();
    memoryClock = setInterval(memoryHud, 500);
  }
  function flipCard(index) {
    if (!memGame || gameFinished) return;
    var res = Games.flipMemory(memGame, index, Date.now());
    if (res.result === "ignored") return;
    SFX.pop();
    renderMemory();
    if (res.result === "match") {
      SFX.chime(); pet.setExpression("joyful", 2);
    } else if (res.result === "miss") {
      pet.setExpression("curious", 1.6);
      later(function () { Games.resolveMemory(memGame); renderMemory(); }, 780);
    } else if (res.result === "won") {
      if (memoryClock) clearInterval(memoryClock); memoryClock = null;
      var score = Games.memoryScore(memGame);
      finishGame("memory", score, true, "Every pair found.",
        "You matched " + memGame.preset.pairs + " pairs in " + memGame.moves +
        " moves and " + Math.round(memGame.elapsedMs / 1000) + " seconds. Score " + score + ".");
    }
    memoryHud();
  }
  $("btnMemoryRestart").addEventListener("click", startMemory);

  /* ----- Padi Says ----- */
  var saysGame = null;
  function saysHud(text) {
    setHud([
      { icon: "gamepad", text: saysGame && saysGame.round ? "Round " + saysGame.round : "Ready" },
      { icon: "target", text: text || "Watch Padi" }
    ]);
  }
  function flashPad(i, ms) {
    var pad = document.querySelector('[data-pad="' + i + '"]');
    if (!pad) return;
    pad.classList.add("lit");
    tone(Games.SAYS_PADS[i].tone, Games.SAYS_PADS[i].tone, 0.32, "triangle", 0.13);
    later(function () { pad.classList.remove("lit"); }, ms || 300);
  }
  function setPadsEnabled(on) {
    document.querySelectorAll(".says-pad").forEach(function (p) { p.disabled = !on; });
  }
  function initSays() {
    saysGame = null;
    var grid = $("saysGrid"); grid.innerHTML = "";
    Games.SAYS_PADS.forEach(function (pad, i) {
      var b = document.createElement("button");
      b.className = "says-pad"; b.type = "button"; b.disabled = true;
      b.setAttribute("data-pad", i);
      b.innerHTML = Icons.icon(pad.icon, 34) + "<span></span>";
      b.children[1].textContent = pad.name;
      b.addEventListener("click", function () { tapPad(i); });
      grid.appendChild(b);
    });
    $("btnSaysStart").hidden = false;
    saysHud("Press start when ready");
  }
  function showSequence() {
    saysGame.phase = "showing";
    setPadsEnabled(false);
    saysHud("Watch Padi...");
    pet.setExpression("curious", 3);
    var step = saysGame.preset.flashMs + saysGame.preset.gapMs;
    saysGame.sequence.forEach(function (padIdx, i) {
      later(function () { flashPad(padIdx, saysGame.preset.flashMs); }, 450 + i * step);
    });
    later(function () {
      if (!saysGame || saysGame.over) return;
      saysGame.phase = "input";
      setPadsEnabled(true);
      saysHud("Your turn — " + saysGame.sequence.length + " taps");
      pet.setExpression("playful", 2.4);
    }, 450 + saysGame.sequence.length * step + 120);
  }
  function startSays() {
    clearGameTimers(); gameFinished = false;
    initSays();
    saysGame = Games.createSays(state.games.difficulty);
    $("gameResult").hidden = true;
    $("btnSaysStart").hidden = true;
    Games.saysNextRound(saysGame);
    say(state.pidgin ? "Watch me well well, then repeat am." :
      "Watch me carefully, then repeat it.", false);
    showSequence();
  }
  function tapPad(i) {
    if (!saysGame || saysGame.phase !== "input" || gameFinished) return;
    flashPad(i, 280);
    var res = Games.saysTap(saysGame, i);
    if (res.result === "correct") {
      saysHud(res.remaining + " more to go");
    } else if (res.result === "round-complete") {
      setPadsEnabled(false);
      SFX.chime(); pet.play("jump"); pet.setExpression("proud", 2.6);
      saysHud("Round " + res.round + " complete");
      later(function () {
        if (!saysGame || currentGame !== "says") return;
        Games.saysNextRound(saysGame);
        showSequence();
      }, 1050);
    } else if (res.result === "wrong") {
      setPadsEnabled(false);
      SFX.thud(); pet.setExpression("surprised", 3);
      later(function () { flashPad(res.expected, 520); }, 350);
      var score = res.score;
      later(function () {
        finishGame("says", score, score >= 5,
          score >= 5 ? "Sharp memory, champion." : "Sequence broken.",
          "You completed " + score + (score === 1 ? " round" : " rounds") +
          " before the sequence caught you. Padi highlighted the pad you missed.");
      }, 1100);
    }
  }
  $("btnSaysStart").addEventListener("click", startSays);
  renderGamesHub();

  /* ---------- style ---------- */
  var FUR_COLOURS = {
    orange: "#f59e4c", grey: "#9aa7b8", cream: "#f3ddba", black: "#3a3f4a",
    pink: "#f7a8c4", mint: "#7fd8be", lilac: "#b79ced", cocoa: "#a9744f"
  };
  Object.keys(FUR_COLOURS).forEach(function (name) {
    var b = document.createElement("button");
    b.className = "swatch" + (state.fur === name ? " selected" : "");
    b.type = "button"; b.style.background = FUR_COLOURS[name];
    b.setAttribute("aria-label", name + " fur");
    b.addEventListener("click", function () {
      state.fur = name;
      pet.setFur(name, state.pattern);
      document.querySelectorAll("#furRow .swatch").forEach(function (s) { s.classList.toggle("selected", s === b); });
      pet.play("spin"); SFX.squeak(); save();
    });
    $("furRow").appendChild(b);
  });
  $("patternToggle").checked = state.pattern;
  $("patternToggle").addEventListener("change", function () {
    state.pattern = this.checked; pet.setFur(state.fur, state.pattern); save();
  });
  /* ---------- shop: outfits, rooms, looks (Day 6) ---------- */
  var shopCat = "all";
  var preview = null; /* {id, equipped, room} while trying an unowned piece */

  function todayStr() { return new Date().toDateString(); }
  function syncLegacyStyle() {
    state.room = state.shop.room;
    var worn = Shop.equippedItems(state.shop);
    state.outfit = worn.length ? worn[0].id : "none";
  }
  function applyShopToPet() {
    pet.setEquipped(state.shop.equipped);
    pet.setTint(Shop.tintById(state.shop.tint).hex);
    pet.setRoom(state.shop.room);
    syncLegacyStyle();
  }
  function wearingText() {
    var worn = Shop.equippedItems(state.shop);
    var room = Shop.itemById(state.shop.room);
    if (!worn.length) return "Wearing: nothing yet · " + room.name;
    return "Wearing: " + worn.map(function (it) { return it.name; }).join(", ") +
      " · " + room.name;
  }
  function clearPreview(restore) {
    if (!preview) return;
    preview = null;
    $("previewBanner").hidden = true;
    if (restore) applyShopToPet();
  }
  function previewItem(id) {
    var item = Shop.itemById(id);
    if (!item) return;
    clearPreview(true);
    preview = { id: id };
    if (item.slot === "room") {
      pet.setRoom(id);
    } else {
      var eq = Object.assign({}, state.shop.equipped);
      eq[item.slot] = id;
      pet.setEquipped(eq);
    }
    var price = Shop.priceFor(item, todayStr());
    var locked = state.level < item.level;
    $("previewText").textContent = "Trying on: " + item.name + " — " +
      (locked ? "unlocks at level " + item.level : price + " coins") +
      (Shop.isDeal(item, todayStr()) ? " (today's deal)" : "");
    $("btnPreviewBuy").textContent = locked ? "Level " + item.level + " needed"
      : "Buy for " + price;
    $("previewBanner").hidden = false;
    pet.play("happy"); SFX.pop();
    renderShop();
  }
  function buyItem(id) {
    var item = Shop.itemById(id);
    var r = Shop.buy(state.shop, id, state.coins, state.level, todayStr());
    if (!r.ok) {
      if (r.reason === "level")
        toast(item.name + " unlocks at level " + r.needLevel + ". Keep playing and chatting.");
      else if (r.reason === "coins")
        toast("Not enough coins — " + item.name + " is " + r.cost + ", you need " +
          r.short + " more. Games and daily coins will get you there.");
      else if (r.reason === "owned") toast("You already own " + item.name + ".");
      SFX.pop();
      return false;
    }
    state.shop = r.shop;
    state.coins = r.coins;
    clearPreview(false);
    var eq = Shop.equip(state.shop, id);
    if (eq.ok) state.shop = eq.shop;
    applyShopToPet();
    pet.play(item.slot === "room" ? "jump" : "happy");
    pet.setExpression("proud", 4);
    SFX.chime();
    say(state.pidgin ? "Na my " + item.name + " be this! I fine die."
      : "My " + item.name + "! How do I look?", false);
    gainXp(6, 3);
    renderMeters(); renderShop(); save();
    return true;
  }
  function equipItem(id) {
    var item = Shop.itemById(id);
    clearPreview(true);
    var r = Shop.equip(state.shop, id);
    if (!r.ok) return false;
    state.shop = r.shop;
    applyShopToPet();
    if (item.slot === "room") {
      pet.play("jump");
      say(state.pidgin ? "Na " + item.name + " we dey now. Correct place."
        : "The " + item.name + ". Lovely spot.", false);
    } else if (r.wearing) {
      pet.play("happy"); SFX.chime();
      say(state.pidgin ? item.name + " don enter. I dey shine."
        : item.name + " on. Looking sharp, if I say so myself.", false);
      gainXp(3, 2);
    } else {
      pet.play("wave"); SFX.pop();
      say(state.pidgin ? item.name + " don comot." : item.name + " off.", false);
    }
    renderMeters(); renderShop(); save();
    return true;
  }
  function shopCard(item) {
    var owned = Shop.isOwned(state.shop, item.id);
    var wearing = item.slot === "room"
      ? state.shop.room === item.id && !preview
      : state.shop.equipped[item.slot] === item.id && !preview;
    var trying = preview && preview.id === item.id;
    var price = Shop.priceFor(item, todayStr());
    var deal = Shop.isDeal(item, todayStr());
    var locked = state.level < item.level;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "shop-item" + (wearing ? " wearing" : "") + (locked && !owned ? " locked" : "");
    b.setAttribute("data-shop-item", item.id);
    b.setAttribute("aria-pressed", String(!!wearing));
    var stateHtml;
    if (trying) stateHtml = '<span class="state">' + Icons.icon("eye", 15) + "Trying on</span>";
    else if (wearing) stateHtml = '<span class="state">' + Icons.icon("check", 15) +
      (item.slot === "room" ? "You are here" : "Wearing") + "</span>";
    else if (owned) stateHtml = '<span class="state">' + Icons.icon("check", 15) +
      (item.slot === "room" ? "Owned — tap to go" : "Owned — tap to wear") + "</span>";
    else if (locked) stateHtml = '<span class="state">' + Icons.icon("lock", 15) +
      "Level " + item.level + " · " + price + " coins</span>" +
      '<span class="try">Tap to try on</span>';
    else stateHtml = '<span class="price">' + Icons.icon("coin", 15) +
      (deal ? "<s>" + item.price + "</s> " : "") + price + " coins</span>" +
      '<span class="try">Tap to try on</span>';
    b.innerHTML = (deal && !owned ? '<span class="deal-tag">Deal today</span>' : "") +
      '<span class="shop-ico">' + Icons.icon(item.icon, 24) + "</span><b></b>" +
      '<span class="desc"></span>' + stateHtml;
    b.querySelector("b").textContent = item.name;
    b.querySelector(".desc").textContent = item.desc;
    b.addEventListener("click", function () {
      if (owned) equipItem(item.id);
      else previewItem(item.id);
    });
    return b;
  }
  function renderLooks() {
    var grid = $("lookGrid");
    grid.innerHTML = "";
    Shop.LOOKS.forEach(function (look) {
      var st = Shop.lookStatus(state.shop, look, state.level, todayStr());
      var card = document.createElement("div");
      card.className = "look-card";
      card.setAttribute("data-look", look.id);
      card.innerHTML = '<span class="shop-ico">' + Icons.icon(look.icon, 24) + "</span><b></b>" +
        '<span class="desc"></span><span class="pieces"></span>' +
        '<span class="look-actions"></span>';
      card.querySelector("b").textContent = look.name;
      card.querySelector(".desc").textContent = look.desc;
      card.querySelector(".pieces").textContent = st.pieces.map(function (it) {
        return it.name + (Shop.isOwned(state.shop, it.id) ? "" : " (" +
          Shop.priceFor(it, todayStr()) + ")");
      }).join(" · ");
      var actions = card.querySelector(".look-actions");
      var wear = document.createElement("button");
      wear.type = "button"; wear.className = "btn-secondary";
      wear.innerHTML = Icons.icon("shirt", 15) + (st.complete ? " Wear look" : " Wear what I own");
      wear.addEventListener("click", function () {
        clearPreview(true);
        state.shop = Shop.applyLook(state.shop, look);
        applyShopToPet();
        pet.play("dance"); SFX.chime();
        say(state.pidgin ? look.name + "! See as I fine."
          : look.name + ". Rate the fit.", false);
        if (!st.complete) toast("Still missing: " +
          st.missing.map(function (it) { return it.name; }).join(", ") +
          " (" + st.cost + " coins for the rest).");
        gainXp(4, 2);
        renderMeters(); renderShop(); save();
      });
      actions.appendChild(wear);
      if (!st.complete) {
        var buyAll = document.createElement("button");
        buyAll.type = "button"; buyAll.className = "btn-primary";
        buyAll.innerHTML = Icons.icon("coin", 15) + " Buy rest · " + st.cost;
        buyAll.addEventListener("click", function () {
          if (st.locked.length) {
            toast(st.locked[0].name + " unlocks at level " + st.locked[0].level + ".");
            return;
          }
          if (state.coins < st.cost) {
            toast("The rest of " + look.name + " is " + st.cost + " coins — you need " +
              (st.cost - state.coins) + " more.");
            return;
          }
          st.missing.forEach(function (it) {
            var r = Shop.buy(state.shop, it.id, state.coins, state.level, todayStr());
            if (r.ok) { state.shop = r.shop; state.coins = r.coins; }
          });
          clearPreview(false);
          state.shop = Shop.applyLook(state.shop, look);
          applyShopToPet();
          pet.play("dance"); pet.setExpression("proud", 4.5); SFX.chime();
          say(state.pidgin ? "Full " + look.name + "! Money well spent."
            : "The full " + look.name + " look. Money well spent.", false);
          gainXp(10, 4);
          renderMeters(); renderShop(); save();
        });
        actions.appendChild(buyAll);
      }
      grid.appendChild(card);
    });
  }
  function renderTintRow() {
    var row = $("tintRow");
    row.innerHTML = "";
    Shop.TINTS.forEach(function (tint) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "swatch" + (state.shop.tint === tint.id ? " selected" : "");
      b.style.background = tint.hex;
      b.setAttribute("data-tint", tint.id);
      b.setAttribute("aria-label", tint.name + " accessory colour");
      b.setAttribute("aria-checked", String(state.shop.tint === tint.id));
      b.addEventListener("click", function () {
        state.shop.tint = tint.id;
        pet.setTint(tint.hex);
        SFX.squeak();
        renderTintRow(); save();
      });
      row.appendChild(b);
    });
  }
  function renderShop() {
    var cats = [{ id: "all", name: "All" }].concat(Shop.SLOTS);
    var catRow = $("shopCats");
    catRow.innerHTML = "";
    cats.forEach(function (cat) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip" + (shopCat === cat.id ? " selected" : "");
      chip.textContent = cat.name;
      chip.setAttribute("data-shop-cat", cat.id);
      chip.addEventListener("click", function () { shopCat = cat.id; renderShop(); });
      catRow.appendChild(chip);
    });
    var deal = Shop.dailyDeal(todayStr());
    var banner = $("dealBanner");
    if (Shop.isOwned(state.shop, deal.id)) {
      banner.hidden = true;
    } else {
      banner.hidden = false;
      banner.innerHTML = Icons.icon("tag", 17) +
        "<span>Today's deal: <b></b> for <b>" + Shop.priceFor(deal, todayStr()) +
        " coins</b> instead of " + deal.price + ". New deal tomorrow.</span>";
      banner.querySelector("b").textContent = deal.name;
    }
    var grid = $("shopGrid");
    grid.innerHTML = "";
    Shop.ITEMS.filter(function (it) { return shopCat === "all" || it.slot === shopCat; })
      .forEach(function (item) { grid.appendChild(shopCard(item)); });
    $("wearingLabel").textContent = wearingText();
    if ($("shopCoins")) $("shopCoins").textContent = state.coins;
    renderLooks();
    renderTintRow();
  }
  $("btnPreviewBuy").addEventListener("click", function () {
    if (preview) buyItem(preview.id);
  });
  $("btnPreviewOff").addEventListener("click", function () {
    clearPreview(true); renderShop(); SFX.pop();
  });
  $("btnUndress").addEventListener("click", function () {
    clearPreview(true);
    state.shop = Shop.unequipAll(state.shop);
    applyShopToPet();
    pet.play("wave"); SFX.pop();
    say(state.pidgin ? "All don comot. Natural Padi." : "All off. Natural Padi.", false);
    renderShop(); save();
  });
  $("btnSurprise").addEventListener("click", function () {
    clearPreview(true);
    state.shop = Shop.randomEquipped(state.shop);
    applyShopToPet();
    pet.play("spin"); SFX.chime();
    say(state.pidgin ? "Surprise look! How I be?" : "Surprise look. How do I look?", false);
    gainXp(3, 2);
    renderMeters(); renderShop(); save();
  });

  /* Chat shop requests, answered with real dressing / moving. */
  function handleShopRequest(req) {
    var pidgin = state.pidgin;
    if (req.type === "shop") {
      switchPanel("style");
      return pidgin ? "Na my shop be this. Tap anything, try am on first before you buy."
        : "Welcome to my shop. Tap anything to try it on before you buy.";
    }
    if (req.type === "wearing") {
      var worn = Shop.equippedItems(state.shop);
      var room = Shop.itemById(state.shop.room);
      if (!worn.length) return pidgin
        ? "I no wear anything now, I dey for " + room.name + ". Open my shop make we fix am."
        : "Nothing right now, just my fur, here in the " + room.name + ". Open the shop and fix that.";
      return pidgin
        ? "I wear " + worn.map(function (it) { return it.name; }).join(", ") +
          ", and I dey for " + room.name + "."
        : "I am wearing " + worn.map(function (it) { return it.name; }).join(", ") +
          ", here in the " + room.name + ".";
    }
    if (req.type === "undress") {
      clearPreview(true);
      state.shop = Shop.unequipAll(state.shop);
      applyShopToPet(); pet.play("wave"); renderShop(); save();
      return pidgin ? "All don comot. Natural Padi." : "All off. Natural Padi.";
    }
    var item = Shop.itemById(req.id);
    if (!item) return pidgin ? "I no get that one for shop." : "I do not have that in the shop.";
    if (req.type === "remove") {
      if (state.shop.equipped[item.slot] === item.id) {
        equipItem(item.id);
        return pidgin ? item.name + " don comot." : item.name + " off.";
      }
      return pidgin ? "I no even wear " + item.name + " now."
        : "I am not even wearing the " + item.name + " right now.";
    }
    /* wear / room */
    if (Shop.isOwned(state.shop, item.id)) {
      if (item.slot !== "room" && state.shop.equipped[item.slot] === item.id)
        return pidgin ? "I don wear " + item.name + " already. See am."
          : "Already wearing the " + item.name + ". Look at me.";
      if (item.slot === "room" && state.shop.room === item.id)
        return pidgin ? "Na " + item.name + " we dey already."
          : "We are already in the " + item.name + ".";
      equipItem(item.id);
      return pidgin ? item.name + " don enter. I dey shine."
        : item.name + (item.slot === "room" ? ". Lovely spot." : " on. How do I look?");
    }
    switchPanel("style");
    previewItem(item.id);
    var price = Shop.priceFor(item, todayStr());
    if (state.level < item.level)
      return pidgin
        ? "I dey try " + item.name + " for you, but e go unlock for level " + item.level + "."
        : "Trying the " + item.name + " on for you — it unlocks at level " + item.level + ".";
    return pidgin
      ? "I dey try " + item.name + " — na " + price + " coins. You get " + state.coins +
        ". Tap Buy if you like am."
      : "Trying on the " + item.name + " — " + price + " coins, and you have " +
        state.coins + ". Tap Buy if you like it.";
  }
  renderShop();

  document.querySelectorAll("#movementRow .chip").forEach(function (chip) {
    chip.classList.toggle("selected", chip.getAttribute("data-movement") === state.movement);
    chip.addEventListener("click", function () {
      state.movement = pet.setMovement(chip.getAttribute("data-movement"));
      document.querySelectorAll("#movementRow .chip").forEach(function (c) {
        c.classList.toggle("selected", c === chip);
        c.setAttribute("aria-checked", String(c === chip));
      });
      if (state.movement === "zoomies") { pet.play("walk"); SFX.boing();
        say(state.pidgin ? "Zoomies! Catch me if you fit!" : "Zoomies! Catch me if you can.", false); }
      else if (state.movement === "wander") { pet.play("walk"); SFX.pop(); }
      else { pet.play("wave"); }
      gainXp(2, 1); save();
    });
  });
  /* ---------- movement feel (Day 12) ---------- */
  function renderFeel() {
    var row = $("feelRow");
    if (!row) return;
    if (!row.children.length) {
      Anim.FEEL_ORDER.forEach(function (id) {
        var feel = Anim.feelById(id);
        var chip = document.createElement("button");
        chip.className = "chip";
        chip.type = "button";
        chip.setAttribute("data-feel", id);
        chip.setAttribute("role", "radio");
        chip.innerHTML = Icons.icon(feel.icon, 15) + " " + feel.label;
        chip.addEventListener("click", function () { setFeel(id, true); });
        row.appendChild(chip);
      });
    }
    row.querySelectorAll(".chip").forEach(function (chip) {
      var on = chip.getAttribute("data-feel") === state.motionFeel;
      chip.classList.toggle("selected", on);
      chip.setAttribute("aria-checked", String(on));
    });
    $("feelHint").textContent = Anim.feelById(state.motionFeel).blurb +
      ". Watch his steps, breathing and ears change.";
  }
  function feelReply() {
    if (state.pidgin) {
      if (state.motionFeel === "calm") return "Calm steps don enter. I go waka gentle-gentle, breathe slow.";
      if (state.motionFeel === "bouncy") return "Bouncy mode! Springy steps, ears dey dance. Watch me!";
      return "Natural movement. Balanced steps, as e suppose be.";
    }
    if (state.motionFeel === "calm") return "Calm steps on. Long slow strides, deep quiet breathing.";
    if (state.motionFeel === "bouncy") return "Bouncy mode! Springy steps and lively ears — watch me go.";
    return "Natural movement. Balanced steps, breathing and weight shifts.";
  }
  function setFeel(id, announce) {
    state.motionFeel = pet.setFeel(id);
    renderFeel();
    if (announce) {
      pet.play(state.motionFeel === "bouncy" ? "jump" :
        state.motionFeel === "calm" ? "wave" : "walk");
      SFX.pop();
      say(feelReply(), false);
      gainXp(2, 1); save();
    }
    return state.motionFeel;
  }
  function handleMotionRequest(req) {
    if (req.type === "feel") { setFeel(req.feel, false); return feelReply(); }
    var feel = Anim.feelById(state.motionFeel);
    return state.pidgin
      ? "Na " + feel.label.toLowerCase() + " movement I dey use. " + feel.blurb + "."
      : "I am moving in " + feel.label.toLowerCase() + " style. " + feel.blurb + ".";
  }
  renderFeel();

  /* ---------- spontaneous behaviour (Day 13) ----------
     He starts small moments on his own — needs first, then time-of-day
     and fun — but never while the owner is busy, never right after a
     touch, and never out loud. Bubble only, on a real cooldown. */
  var lastInteractionAt = Date.now();
  var nextMomentAt = Date.now() + 75000; /* first moment ~75s in, if idle */
  var hiddenAt = 0, lastReturnGreetAt = 0;
  ["pointerdown", "keydown"].forEach(function (ev) {
    document.addEventListener(ev, function () {
      lastInteractionAt = Date.now();
    }, true);
  });
  function lifeBusy() {
    return !!perf || !!currentPanel || recording ||
      (currentGame && !gameFinished) ||
      !$("alarmCard").hidden || !$("voiceCard").hidden || document.hidden;
  }
  function routineMissingIds() {
    return Routine.CARE.filter(function (item) {
      return !state.routine.care.done[item.id];
    }).map(function (item) { return item.id; });
  }
  function performMoment(behaviour) {
    if (!behaviour) return null;
    pet.play(behaviour.action);
    if (behaviour.expression) pet.setExpression(behaviour.expression, 4.5);
    say(behaviour.text, false); /* never surprise speech */
    state.life = Life.recordMoment(state.life, behaviour, Date.now(), todayStr());
    renderLife(); save();
    return behaviour;
  }
  function checkLife(force) {
    var now = Date.now();
    var behaviour = Life.decide({
      mode: state.life.mode, hour: new Date().getHours(),
      meters: state.meters, pidgin: state.pidgin,
      idleSec: (now - lastInteractionAt) / 1000,
      sinceLastSec: state.life.lastAt ? (now - state.life.lastAt) / 1000 : Infinity,
      busy: force ? false : lifeBusy(),
      lastId: state.life.lastId,
      routineMissing: routineMissingIds(),
      nudgedToday: state.life.nudged.date === todayStr()
        ? state.life.nudged.ids : [],
      force: !!force
    }, Math.random);
    if (behaviour) {
      performMoment(behaviour);
      var delay = Life.nextDelaySec(state.life.mode, Math.random);
      nextMomentAt = isFinite(delay) ? now + delay * 1000 : Infinity;
    } else if (!force) {
      nextMomentAt = now + 30000; /* busy or not idle yet: retry soon */
    }
    return behaviour;
  }
  setInterval(function () {
    if (Date.now() >= nextMomentAt) checkLife(false);
  }, 15000);
  /* Return greeting: tab hidden a while, then back — he notices. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!hiddenAt) return;
    var hiddenMin = (Date.now() - hiddenAt) / 60000;
    hiddenAt = 0;
    lastInteractionAt = Date.now();
    if (Date.now() - lastReturnGreetAt < 600000) return;
    var back = Life.returnGreeting({
      hiddenMin: hiddenMin, hour: new Date().getHours(), pidgin: state.pidgin
    });
    if (back && !lifeBusy()) {
      lastReturnGreetAt = Date.now();
      pet.play(back.action);
      pet.setExpression(back.expression, 4.5);
      say(back.text, false);
      nextMomentAt = Math.max(nextMomentAt, Date.now() + 120000);
    }
  });
  function renderLife() {
    var row = $("lifeRow");
    if (!row) return;
    if (!row.children.length) {
      Life.MODES.forEach(function (mode) {
        var chip = document.createElement("button");
        chip.className = "chip";
        chip.type = "button";
        chip.setAttribute("data-life-mode", mode.id);
        chip.setAttribute("role", "radio");
        chip.innerHTML = Icons.icon(mode.icon, 15) + " " + mode.label;
        chip.addEventListener("click", function () { setLifeMode(mode.id, true); });
        row.appendChild(chip);
      });
    }
    row.querySelectorAll(".chip").forEach(function (chip) {
      var on = chip.getAttribute("data-life-mode") === state.life.mode;
      chip.classList.toggle("selected", on);
      chip.setAttribute("aria-checked", String(on));
    });
    $("lifeHint").textContent = Life.modeById(state.life.mode).blurb +
      ". He never interrupts games, music, photos or alarms, and never " +
      "speaks out loud unprompted. Moments so far: " + state.life.count + ".";
  }
  function lifeReply() {
    var mode = Life.modeById(state.life.mode);
    if (state.pidgin) {
      if (mode.id === "lively") return "Lively mode! I go dey start small-small moments, no wait for invitation.";
      if (mode.id === "quiet") return "Quiet mode set. Na only real need go make me talk on my own.";
      if (mode.id === "off") return "Spontaneous moments don off. I go still greet you when you return sha.";
      return "Gentle mode. Small moment once in a while, no disturbance.";
    }
    if (mode.id === "lively") return "Lively mode. I will start little moments on my own, no invitation needed.";
    if (mode.id === "quiet") return "Quiet mode set. Only real needs will make me speak up on my own.";
    if (mode.id === "off") return "Spontaneous moments off. I will still greet you when you return.";
    return "Gentle mode. A small moment now and then, never a disturbance.";
  }
  function setLifeMode(id, announce) {
    state.life.mode = Life.normaliseMode(id);
    nextMomentAt = state.life.mode === "off"
      ? Infinity : Date.now() + 60000;
    renderLife(); save();
    if (announce) {
      pet.play(state.life.mode === "lively" ? "jump" :
        state.life.mode === "quiet" || state.life.mode === "off" ? "sleep" : "wave");
      SFX.pop();
      say(lifeReply(), false);
    }
    return state.life.mode;
  }
  function handleLifeRequest(req) {
    if (req.type === "surprise") {
      var behaviour = checkLife(true);
      if (behaviour) return { text: behaviour.text, alreadySaid: true };
      return { text: state.pidgin ? "My mind blank small. Ask me again!"
                                  : "My mind went blank. Ask me again." };
    }
    if (req.type === "mode") {
      setLifeMode(req.mode, false);
      return { text: lifeReply() };
    }
    var mode = Life.modeById(state.life.mode);
    return { text: state.pidgin
      ? "Na " + mode.label.toLowerCase() + " mode I dey. " + mode.blurb +
        ". Moments so far: " + state.life.count + "."
      : "I am in " + mode.label.toLowerCase() + " mode. " + mode.blurb +
        ". Moments so far: " + state.life.count + "." };
  }
  $("btnLifeSurprise").addEventListener("click", function () {
    switchPanel(null); /* close the sheet so the moment is on stage */
    setTimeout(function () { checkLife(true); }, 380);
  });
  renderLife();

  /* ---------- performance + backup (Day 10) ---------- */
  function renderQuality() {
    var row = $("qualityRow");
    if (!row) return;
    if (!row.children.length) {
      Perf.MODES.forEach(function (mode) {
        var chip = document.createElement("button");
        chip.className = "chip";
        chip.type = "button";
        chip.setAttribute("data-quality", mode.id);
        chip.setAttribute("role", "radio");
        chip.innerHTML = Icons.icon(mode.icon, 15) + " " + mode.name;
        chip.addEventListener("click", function () { setQualityMode(mode.id, true); });
        row.appendChild(chip);
      });
    }
    row.querySelectorAll(".chip").forEach(function (chip) {
      var on = chip.getAttribute("data-quality") === state.quality;
      chip.classList.toggle("selected", on);
      chip.setAttribute("aria-checked", String(on));
    });
    var tier = Perf.tierByIndex(governor.tier);
    var mode = Perf.modeById(state.quality);
    $("qualityHint").textContent = mode.blurb + ". Right now: " +
      tier.name.toLowerCase() + " quality — " + tier.blurb.toLowerCase() + "." +
      (state.quality === "auto" && governor.floor > 0
        ? " Battery is low, so Auto is being extra gentle." : "");
    renderPerfReadout();
  }
  function renderPerfReadout() {
    var box = $("perfReadout");
    if (!box) return;
    var snap = governor.snapshot();
    var saveBytes = 0;
    try { saveBytes = (localStorage.getItem(SAVE_KEY) || "").length; } catch (e) {}
    var stats = [
      [snap.fps || "—", "frames / sec"],
      [Perf.tierByIndex(snap.tier).name, "quality"],
      [pet ? pet.qualityState().pixelRatio.toFixed(2).replace(/0$/, "") + "x" : "—", "sharpness"],
      [Perf.formatBytes(saveBytes), "save size"]
    ];
    box.innerHTML = stats.map(function (s) {
      return '<div class="perf-stat"><b>' + s[0] + "</b><span>" + s[1] + "</span></div>";
    }).join("");
  }
  setInterval(renderPerfReadout, 1000);
  function setQualityMode(modeId, announce) {
    state.quality = Perf.modeById(modeId).id;
    governor.setMode(state.quality, perfHints());
    applyTier();
    save();
    if (announce) {
      pet.play(state.quality === "saver" ? "sleep" : "wave");
      SFX.pop();
      say(qualityReply(), false);
    }
    return state.quality;
  }
  function qualityReply() {
    var tier = Perf.tierByIndex(governor.tier);
    if (state.pidgin) {
      if (state.quality === "saver") return "Battery saver don enter. I go move gentle-gentle so your battery go last.";
      if (state.quality === "smooth") return "Smoothest mode! Full shine, no manage-manage.";
      if (state.quality === "balanced") return "Balanced mode set. Steady as she goes.";
      return "Auto mode: I go adjust myself as your phone need am. Now na " + tier.name.toLowerCase() + " quality.";
    }
    if (state.quality === "saver") return "Battery saver on. I will move gently so your battery lasts.";
    if (state.quality === "smooth") return "Smoothest mode. Full shine, no compromises.";
    if (state.quality === "balanced") return "Balanced mode set. Steady and easy.";
    return "Auto mode: I adjust myself to your phone. Right now that is " + tier.name.toLowerCase() + " quality.";
  }
  function handlePerfRequest(req) {
    if (req.type === "mode") { setQualityMode(req.mode, false); return qualityReply(); }
    if (req.type === "backup") {
      switchPanel("style");
      return state.pidgin
        ? "Your backup dey for Style, under Backup and safety. Tap Download backup make you keep am safe."
        : "Your backup lives in Style, under Backup and safety. Tap Download backup to keep a copy safe.";
    }
    var snap = governor.snapshot();
    return state.pidgin
      ? "I dey run about " + snap.fps + " frames per second for " +
        Perf.tierByIndex(snap.tier).name.toLowerCase() + " quality (" +
        Perf.modeById(state.quality).name + " mode)."
      : "I am running at about " + snap.fps + " frames a second on " +
        Perf.tierByIndex(snap.tier).name.toLowerCase() + " quality (" +
        Perf.modeById(state.quality).name + " mode).";
  }
  renderQuality();

  function downloadBackup() {
    save();
    var backup = Perf.makeBackup(state, Date.now());
    var blob = new Blob([JSON.stringify(backup, null, 2)],
      { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var day = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = "padi-backup-" + day + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    $("backupStatus").textContent = "Backup downloaded (" +
      Perf.formatBytes(blob.size) + "). Keep it somewhere safe.";
    pet.play("happy"); SFX.chime();
  }
  $("btnBackup").addEventListener("click", downloadBackup);
  $("btnRestore").addEventListener("click", function () { $("restoreFile").click(); });
  $("restoreFile").addEventListener("change", function () {
    var file = $("restoreFile").files && $("restoreFile").files[0];
    $("restoreFile").value = "";
    if (!file) return;
    if (file.size > Perf.MAX_BACKUP_BYTES * 2) {
      $("backupStatus").textContent = "That file is too large to be a Padi backup.";
      return;
    }
    file.text().then(function (text) {
      var parsed;
      try { parsed = JSON.parse(text); } catch (e) {
        $("backupStatus").textContent = "That file is not a Padi backup.";
        return;
      }
      var check = Perf.validateBackup(parsed);
      if (!check.ok) { $("backupStatus").textContent = check.reason; return; }
      var who = check.core.petName +
        (check.core.userName ? ", cared for by " + check.core.userName : "") +
        ", level " + check.core.level + ", " + check.core.coins + " coins";
      if (!window.confirm("Restore this backup (" + who + ")? " +
          "It replaces the Padi on this phone. The current Padi is kept " +
          "as the safety copy first.")) {
        $("backupStatus").textContent = "Restore cancelled. Nothing changed.";
        return;
      }
      try {
        var current = localStorage.getItem(SAVE_KEY);
        if (current) localStorage.setItem(SAVE_BACKUP_KEY, current);
        localStorage.setItem(SAVE_KEY, JSON.stringify(check.state));
      } catch (e) {
        $("backupStatus").textContent = "Restore failed: storage is full or blocked.";
        return;
      }
      saveSuspended = true;
      $("backupStatus").textContent = "Backup restored. Waking " + check.core.petName + " up...";
      setTimeout(function () { location.reload(); }, 600);
    }).catch(function () {
      $("backupStatus").textContent = "That file could not be read.";
    });
  });
  $("btnReset").addEventListener("click", function () {
    if (!window.confirm("Start over with a brand-new Padi? Coins, outfits, " +
        "memories and reminders on this phone will be cleared. " +
        "Download a backup first if you might want them back.")) return;
    if (!window.confirm("Really start over? This cannot be undone.")) return;
    saveSuspended = true;
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SAVE_BACKUP_KEY);
    } catch (e) {}
    location.reload();
  });
  $("btnContextRestore").addEventListener("click", function () {
    /* If the browser has not restored the context itself, a reload is
       the honest way back — the save is already on the device. */
    save();
    if (pet.contextLost) location.reload();
    else $("contextCard").hidden = true;
  });

  $("petNameInput").value = state.petName;
  $("userNameInput").value = state.userName;
  $("btnSaveNames").addEventListener("click", function () {
    var pn = $("petNameInput").value.trim();
    var un = $("userNameInput").value.trim();
    if (pn) state.petName = pn.slice(0, 16);
    state.userName = un.slice(0, 24);
    renderMeters(); renderMemoryCard(); save(); pet.play("wave");
    say(state.pidgin ? "Correct! Na " + state.petName + " be my name" +
      (state.userName ? ", and you be " + state.userName : "") + "." :
      "Saved. I am " + state.petName + (state.userName ? ", and you are " + state.userName : "") + ".");
  });

  /* ---------- photo studio (Day 8) ----------
     AR-ish: live camera / uploaded picture / gradient backdrop / his
     room behind the transparent 3D pet. The pet canvas moves into the
     viewfinder while the studio is open and moves home on exit; the
     camera stream stops the moment you leave or hide the page. */
  var photoOpen = false, camStream = null, camFacing = "user", torchOn = false;
  var uploadImg = null, uploadUrl = null;
  var gallery = [], selectedShot = -1, shooting = false, photoTimers = [];
  var pendingCamStart = false;

  function photoStatus(text) { $("vfStatus").textContent = text; }
  function photoLater(fn, ms) {
    var id = setTimeout(fn, ms); photoTimers.push(id); return id;
  }
  function clearPhotoTimers() {
    photoTimers.forEach(clearTimeout); photoTimers = [];
  }

  function openPhotoStudio(opts) {
    opts = opts || {};
    if (opts.pose) state.photo.pose = Photo.poseById(opts.pose).id;
    pendingCamStart = !!opts.camera && state.photo.backdrop === "camera";
    switchPanel("photo");
    applyPose(state.photo.pose, true);
  }
  function handlePhotoRequest(req) {
    var pidgin = state.pidgin;
    if (req.type === "pose") {
      openPhotoStudio({ pose: req.id, camera: state.photo.backdrop === "camera" });
      var pose = Photo.poseById(req.id);
      return pidgin
        ? "Oya, " + pose.name.toLowerCase() + " pose don ready. Drag me where you want, then press the big button!"
        : pose.name + " pose, ready. Drag me into place, then press the big button.";
    }
    openPhotoStudio({ camera: state.photo.backdrop === "camera" });
    return pidgin
      ? "Cheese! Photo studio don open. Drag me, pick pose, then snap am."
      : "Cheese! Photo studio open. Drag me into place, pick a pose, then shoot.";
  }

  function enterPhotoStudio() {
    photoOpen = true;
    if (typeof perf !== "undefined" && perf) stopPerformance({ silent: true });
    $("vfPet").appendChild($("petCanvas"));
    pet.setPhotoMode(true, state.photo.backdrop === "room" ? "room" : "clear");
    pet.setPhotoPlacement(state.photo.placement);
    renderPhoto();
    requestAnimationFrame(function () { pet.resize(); });
    if (pendingCamStart) { pendingCamStart = false; startCamera(); }
    else if (state.photo.backdrop === "camera" && !camStream)
      photoStatus("Tap Start camera and Padi jumps into your world. Or pick a backdrop below.");
  }
  function exitPhotoStudio() {
    photoOpen = false;
    clearPhotoTimers(); shooting = false;
    $("vfCount").hidden = true;
    stopCamera(true);
    var stage = $("stage");
    stage.insertBefore($("petCanvas"), $("bubble"));
    pet.setPhotoMode(false);
    requestAnimationFrame(function () { pet.resize(); });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && camStream) {
      stopCamera(true);
      if (photoOpen) photoStatus("Camera paused while you were away. Tap Start camera to resume.");
    }
  });

  /* ----- camera ----- */
  function camTrack() {
    return camStream ? camStream.getVideoTracks()[0] : null;
  }
  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      photoStatus("This browser has no camera access. His room, your photo and the backdrop scenes still work.");
      toast("No camera access in this browser.");
      return Promise.resolve(false);
    }
    stopCamera(true);
    photoStatus("Starting camera...");
    return navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: camFacing },
        width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false
    }).then(function (stream) {
      camStream = stream; torchOn = false;
      var video = $("photoVideo");
      video.srcObject = stream;
      return video.play().then(function () { return true; }).catch(function () { return true; });
    }).then(function () {
      state.photo.backdrop = "camera"; save();
      photoStatus(camFacing === "user"
        ? "Selfie mode. Drag Padi next to you, pick a pose, shoot."
        : "Back camera. Drag Padi into the scene and shoot.");
      renderPhoto();
      return true;
    }).catch(function (err) {
      camStream = null;
      var name = err && err.name;
      photoStatus(name === "NotAllowedError" || name === "SecurityError"
        ? "Camera permission was blocked. Allow it in your browser settings, or use his room, your photo or a backdrop scene."
        : name === "NotFoundError" || name === "OverconstrainedError"
        ? "No camera found on this device. His room, your photo and the backdrop scenes still work."
        : "Camera could not start. His room, your photo and the backdrop scenes still work.");
      renderPhoto();
      return false;
    });
  }
  function stopCamera(silent) {
    if (camStream) camStream.getTracks().forEach(function (t) { t.stop(); });
    camStream = null; torchOn = false;
    var video = $("photoVideo");
    if (video) video.srcObject = null;
    if (!silent && photoOpen) {
      photoStatus("Camera off. Start it again, or pick another backdrop.");
      renderPhoto();
    }
  }

  /* ----- rendering the studio controls ----- */
  function chipRow(el, items, selectedId, attr, onPick, pressed) {
    el.innerHTML = "";
    items.forEach(function (item) {
      var b = document.createElement("button");
      var on = pressed ? pressed(item) : item.id === selectedId;
      b.className = "chip" + (on && !pressed ? " selected" : "");
      b.type = "button";
      if (pressed) b.setAttribute("aria-pressed", String(on));
      else { b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(on)); }
      b.setAttribute(attr, item.id);
      b.innerHTML = (item.icon ? Icons.icon(item.icon, 15) : "") + "<span></span>";
      b.lastChild.textContent = item.name;
      b.addEventListener("click", function () { onPick(item); });
      el.appendChild(b);
    });
  }
  function renderPhoto() {
    var ph = state.photo;
    var stats = $("photoStats"); stats.innerHTML = "";
    [[ "camera", ph.photos + (ph.photos === 1 ? " photo" : " photos") ],
     [ "coin", ph.coinsEarned + " coins won" ]].forEach(function (pair) {
      var wrap = document.createElement("span");
      wrap.innerHTML = hudPill(pair[0], pair[1], false);
      wrap.firstChild.children[1].textContent = pair[1];
      stats.appendChild(wrap.firstChild);
    });
    chipRow($("backdropRow"), Photo.BACKDROPS, ph.backdrop, "data-backdrop",
      function (item) { setBackdrop(item.id); });
    $("backdropHint").textContent = Photo.backdropById(ph.backdrop).desc;
    chipRow($("poseRow"), Photo.POSES, ph.pose, "data-pose",
      function (item) { applyPose(item.id); });
    chipRow($("frameRow"), Photo.FRAMES, ph.frame, "data-frame",
      function (item) { ph.frame = item.id; save(); SFX.pop(); renderPhoto(); });
    chipRow($("filterRow"), Photo.FILTERS, ph.filter, "data-filter",
      function (item) { ph.filter = item.id; save(); SFX.pop(); renderPhoto(); });
    chipRow($("stickerRow"), Photo.STICKERS, null, "data-sticker",
      function (item) {
        var i = ph.stickers.indexOf(item.id);
        if (i >= 0) ph.stickers.splice(i, 1); else ph.stickers.push(item.id);
        save(); SFX.pop(); renderPhoto();
      },
      function (item) { return ph.stickers.indexOf(item.id) >= 0; });
    chipRow($("aspectRow"), Photo.ASPECTS, ph.aspect, "data-aspect",
      function (item) {
        ph.aspect = item.id; save(); SFX.pop(); renderPhoto();
        requestAnimationFrame(function () { pet.resize(); });
      });
    chipRow($("timerRow"), Photo.TIMERS, ph.timer, "data-timer",
      function (item) { ph.timer = item.id; save(); SFX.pop(); renderPhoto(); });
    $("photoSize").value = Math.round(ph.placement.scale * 100);
    $("photoSizeOut").textContent = Math.round(ph.placement.scale * 100) + "%";
    if (document.activeElement !== $("photoCaption"))
      $("photoCaption").value = ph.caption;
    $("photoDateStamp").checked = ph.dateStamp;
    $("photoBurst").checked = ph.burst;
    $("btnPhotoFlip").setAttribute("aria-pressed", String(ph.flipPadi));
    $("btnPhotoGrid").setAttribute("aria-pressed", String(ph.grid));
    $("btnPhotoMirror").setAttribute("aria-pressed", String(ph.mirror));
    $("btnCamStart").hidden = !!camStream;
    $("btnCamStop").hidden = !camStream;
    $("btnCamFlip").hidden = !camStream;
    var track = camTrack();
    var caps = track && track.getCapabilities ? track.getCapabilities() : {};
    $("btnTorch").hidden = !(camStream && caps.torch);
    $("btnTorch").setAttribute("aria-pressed", String(torchOn));
    applyViewfinder();
    renderGallery();
  }
  function gradientCss(bd) {
    var layers = [];
    if (bd.stars) {
      var seed = 7;
      for (var i = 0; i < 26; i++) {
        seed = (seed * 37 + 11) % 997;
        var x = seed % 100, y = (seed * 13) % 62;
        layers.push("radial-gradient(circle at " + x + "% " + y +
          "%, rgba(255,255,255,.95) 0 1.6px, transparent 2.6px)");
      }
    }
    if (bd.sun) layers.push("radial-gradient(circle at 72% 30%, " + bd.sun +
      " 0 9%, rgba(255,209,102,.35) 16%, transparent 30%)");
    if (bd.spotlight) layers.push(
      "radial-gradient(ellipse at 50% 34%, rgba(255,244,214,.5), transparent 58%)");
    layers.push("linear-gradient(180deg," + bd.stops.join(",") + ")");
    return layers.join(",");
  }
  function applyViewfinder() {
    var ph = state.photo;
    var vf = $("viewfinder");
    vf.setAttribute("data-aspect", ph.aspect);
    vf.setAttribute("data-frame", ph.frame);
    $("vfFrame").setAttribute("data-frame", ph.frame);
    var filter = Photo.filterById(ph.filter).css;
    var video = $("photoVideo"), img = $("photoUploadImg"), bd = $("vfBackdrop");
    video.hidden = !(ph.backdrop === "camera" && camStream);
    video.classList.toggle("mirrored", ph.mirror);
    video.style.filter = filter;
    img.hidden = !(ph.backdrop === "upload" && uploadImg);
    img.style.filter = filter;
    var grad = Photo.isGradientBackdrop(ph.backdrop) ||
      (ph.backdrop === "camera" && !camStream) ||
      (ph.backdrop === "upload" && !uploadImg);
    bd.hidden = !grad;
    if (grad) {
      var scene = Photo.isGradientBackdrop(ph.backdrop)
        ? Photo.backdropById(ph.backdrop) : Photo.backdropById("studio");
      bd.style.background = gradientCss(scene);
      bd.style.filter = filter;
    }
    $("vfPet").style.filter = filter;
    $("vfPet").classList.toggle("flipped", ph.flipPadi);
    if (photoOpen)
      pet.setPhotoMode(true, ph.backdrop === "room" ? "room" : "clear");
    /* stickers overlay */
    var wrap = $("vfStickers"); wrap.innerHTML = "";
    ph.stickers.forEach(function (id) {
      var st = Photo.stickerById(id);
      if (!st) return;
      st.spots.forEach(function (spot) {
        var span = document.createElement("span");
        span.innerHTML = Icons.icon(st.icon, 48);
        span.style.cssText = "position:absolute;left:" + spot[0] * 100 +
          "%;top:" + spot[1] * 100 + "%;width:" + spot[2] * 100 +
          "%;color:" + st.colour + ";transform:translate(-50%,-50%)";
        var svg = span.firstChild;
        svg.setAttribute("width", "100%"); svg.setAttribute("height", "auto");
        svg.style.display = "block";
        wrap.appendChild(span);
      });
    });
    var cap = $("vfCaption");
    cap.hidden = !ph.caption;
    cap.textContent = ph.caption;
    $("vfGrid").hidden = !ph.grid;
    /* soft ground shadow (not in his room: real shadows live there) */
    var feet = Photo.feetFraction(ph.placement);
    var shadow = $("vfShadow");
    shadow.hidden = ph.backdrop === "room";
    shadow.style.left = feet.x * 100 + "%";
    shadow.style.top = feet.y * 100 + "%";
    shadow.style.width = feet.w * 100 + "%";
  }
  function setBackdrop(id) {
    state.photo.backdrop = id; save(); SFX.pop();
    if (id === "camera" && !camStream) { renderPhoto(); startCamera(); return; }
    if (id !== "camera" && camStream) stopCamera(true);
    if (id === "upload" && !uploadImg)
      photoStatus("Choose a photo below and Padi jumps into it.");
    else if (id === "room")
      photoStatus("His room, his rules. Pose him and shoot.");
    else if (Photo.isGradientBackdrop(id))
      photoStatus(Photo.backdropById(id).name + " backdrop. Drag Padi into the light.");
    renderPhoto();
    requestAnimationFrame(function () { pet.resize(); });
  }
  function applyPose(id, quiet) {
    var pose = Photo.poseById(id);
    state.photo.pose = pose.id; save();
    if (!photoOpen) return;
    pet.play(pose.action);
    pet.setExpression(pose.expression, 6);
    if (!quiet) SFX.pop();
    renderPhoto();
  }

  /* ----- drag + pinch placement ----- */
  (function bindDrag() {
    var el = $("vfDrag"), pointers = {}, start = null;
    function dist() {
      var pts = Object.values(pointers);
      return pts.length === 2
        ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    }
    el.addEventListener("pointerdown", function (e) {
      el.setPointerCapture(e.pointerId);
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      start = { placement: Object.assign({}, state.photo.placement),
        x: e.clientX, y: e.clientY, d: dist() };
    });
    el.addEventListener("pointermove", function (e) {
      if (!pointers[e.pointerId] || !start) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var rect = $("viewfinder").getBoundingClientRect();
      var aspect = Photo.aspectById(state.photo.aspect);
      var visH = aspect.h > aspect.w ? 8.1 : 6.5;
      var visW = visH * aspect.w / aspect.h;
      var next = Object.assign({}, start.placement);
      if (Object.keys(pointers).length === 2 && start.d > 0) {
        next.scale = start.placement.scale * dist() / start.d;
      } else {
        next.x = start.placement.x + (e.clientX - start.x) / rect.width * visW;
        next.y = start.placement.y - (e.clientY - start.y) / rect.height * visH;
      }
      state.photo.placement = Photo.clampPlacement(next);
      pet.setPhotoPlacement(state.photo.placement);
      $("photoSize").value = Math.round(state.photo.placement.scale * 100);
      $("photoSizeOut").textContent = Math.round(state.photo.placement.scale * 100) + "%";
      applyViewfinder();
    });
    function end(e) {
      delete pointers[e.pointerId];
      if (!Object.keys(pointers).length) { start = null; save(); }
      else start = { placement: Object.assign({}, state.photo.placement),
        x: e.clientX, y: e.clientY, d: dist() };
    }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("dblclick", function () { centrePadi(); });
  })();
  function centrePadi() {
    state.photo.placement = Photo.clampPlacement(
      { x: 0, y: 0, scale: state.photo.placement.scale });
    pet.setPhotoPlacement(state.photo.placement);
    save(); SFX.pop(); applyViewfinder();
  }

  /* ----- capture: composite backdrop + pet + stickers + frame ----- */
  function drawBackdrop(ctx, W, H) {
    var ph = state.photo, filter = Photo.filterById(ph.filter).css;
    ctx.save();
    ctx.fillStyle = "#141b33"; ctx.fillRect(0, 0, W, H);
    var drawn = false;
    try { ctx.filter = filter; } catch (e) {}
    if (ph.backdrop === "camera" && camStream && $("photoVideo").videoWidth) {
      var v = $("photoVideo");
      var crop = Photo.coverCrop(v.videoWidth, v.videoHeight, W, H);
      if (ph.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.drawImage(v, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);
      drawn = true;
    } else if (ph.backdrop === "upload" && uploadImg) {
      var c2 = Photo.coverCrop(uploadImg.naturalWidth, uploadImg.naturalHeight, W, H);
      ctx.drawImage(uploadImg, c2.sx, c2.sy, c2.sw, c2.sh, 0, 0, W, H);
      drawn = true;
    }
    ctx.restore();
    if (drawn || ph.backdrop === "room") return drawn;
    /* gradient scene (also the honest fallback when camera/upload is
       picked but not ready: the shot still works, on a studio backdrop) */
    var bd = Photo.isGradientBackdrop(ph.backdrop)
      ? Photo.backdropById(ph.backdrop) : Photo.backdropById("studio");
    ctx.save();
    try { ctx.filter = filter; } catch (e) {}
    var g = ctx.createLinearGradient(0, 0, 0, H);
    bd.stops.forEach(function (stop, i) {
      g.addColorStop(i / (bd.stops.length - 1), stop);
    });
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (bd.sun) {
      var sun = ctx.createRadialGradient(W * .72, H * .3, 0, W * .72, H * .3, W * .34);
      sun.addColorStop(0, bd.sun); sun.addColorStop(.35, "rgba(255,209,102,.35)");
      sun.addColorStop(1, "rgba(255,209,102,0)");
      ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
      ctx.beginPath(); ctx.arc(W * .72, H * .3, W * .085, 0, Math.PI * 2);
      ctx.fillStyle = bd.sun; ctx.fill();
    }
    if (bd.stars) {
      var seed = 7; ctx.fillStyle = "rgba(255,255,255,.95)";
      for (var i = 0; i < 90; i++) {
        seed = (seed * 37 + 11) % 9973;
        var x = seed / 9973 * W, y = (seed * 13 % 9973) / 9973 * H * .72;
        ctx.beginPath(); ctx.arc(x, y, 1 + (seed % 3), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (bd.spotlight) {
      var spot = ctx.createRadialGradient(W / 2, H * .34, 0, W / 2, H * .34, W * .72);
      spot.addColorStop(0, "rgba(255,244,214,.5)");
      spot.addColorStop(1, "rgba(255,244,214,0)");
      ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    return true;
  }
  function drawStickerShape(ctx, id, x, y, size, colour) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = colour;
    ctx.strokeStyle = colour; ctx.lineWidth = size * .09;
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    var s = size / 2;
    if (id === "hearts") {
      ctx.beginPath();
      ctx.moveTo(0, s * .85);
      ctx.bezierCurveTo(-s * 1.25, -s * .1, -s * .62, -s * 1.05, 0, -s * .42);
      ctx.bezierCurveTo(s * .62, -s * 1.05, s * 1.25, -s * .1, 0, s * .85);
      ctx.fill();
    } else if (id === "stars" || id === "sparkles") {
      ctx.beginPath();
      var points = id === "stars" ? 5 : 4;
      for (var i = 0; i < points * 2; i++) {
        var r = i % 2 ? s * .45 : s;
        var a = -Math.PI / 2 + i * Math.PI / points;
        var px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    } else if (id === "paws") {
      [[-.62, -.42, .3], [0, -.72, .34], [.62, -.42, .3]].forEach(function (t) {
        ctx.beginPath();
        ctx.ellipse(t[0] * s, t[1] * s, t[2] * s, t[2] * s * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.beginPath();
      ctx.ellipse(0, s * .42, s * .78, s * .62, 0, 0, Math.PI * 2); ctx.fill();
    } else if (id === "notes") {
      ctx.beginPath(); ctx.ellipse(-s * .42, s * .62, s * .42, s * .3, -.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * .58, s * .38, s * .42, s * .3, -.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * .62); ctx.lineTo(0, -s * .78);
      ctx.lineTo(s, -s * .98); ctx.lineTo(s, s * .38);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * .78); ctx.lineTo(s, -s * .98); ctx.stroke();
    } else if (id === "fish") {
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(-s * .2, -s * .85, s * .62, -s * .5);
      ctx.quadraticCurveTo(s * 1.05, 0, s * .62, s * .5);
      ctx.quadraticCurveTo(-s * .2, s * .85, -s, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * .92, 0); ctx.lineTo(-s * 1.35, -s * .55);
      ctx.lineTo(-s * 1.35, s * .55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(s * .48, -s * .16, s * .11, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawFrameAndText(ctx, W, H) {
    var ph = state.photo, frame = ph.frame;
    var edge = Math.round(W * .035);
    if (frame === "classic" || frame === "confetti") {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = edge * 2;
      ctx.strokeRect(0, 0, W, H);
      if (frame === "confetti") {
        var cols = ["#ff5c8f", "#ffd166", "#4fe0c0", "#5cc8ff", "#c39bff"];
        var seed = 13;
        for (var i = 0; i < 70; i++) {
          seed = (seed * 41 + 17) % 9973;
          var t = seed / 9973, side = i % 4, x, y;
          if (side === 0) { x = t * W; y = edge * (0.3 + (seed % 40) / 100); }
          else if (side === 1) { x = t * W; y = H - edge * (0.3 + (seed % 40) / 100); }
          else if (side === 2) { x = edge * (0.3 + (seed % 40) / 100); y = t * H; }
          else { x = W - edge * (0.3 + (seed % 40) / 100); y = t * H; }
          ctx.save(); ctx.translate(x, y); ctx.rotate(seed % 3);
          ctx.fillStyle = cols[i % cols.length];
          ctx.fillRect(-edge * .22, -edge * .09, edge * .44, edge * .18);
          ctx.restore();
        }
      }
    } else if (frame === "polaroid") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, edge); ctx.fillRect(0, H - H * .16, W, H * .16);
      ctx.fillRect(0, 0, edge, H); ctx.fillRect(W - edge, 0, edge, H);
    } else if (frame === "sunset") {
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#ffb84d"); g.addColorStop(.55, "#e2607a");
      g.addColorStop(1, "#8e2a63");
      ctx.strokeStyle = g; ctx.lineWidth = edge * 2; ctx.strokeRect(0, 0, W, H);
    } else if (frame === "night") {
      ctx.strokeStyle = "#141b33"; ctx.lineWidth = edge * 2; ctx.strokeRect(0, 0, W, H);
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = Math.max(3, W * .006);
      ctx.strokeRect(edge * 1.15, edge * 1.15, W - edge * 2.3, H - edge * 2.3);
    } else if (frame === "film") {
      var bar = W * .085;
      ctx.fillStyle = "#101010";
      ctx.fillRect(0, 0, bar, H); ctx.fillRect(W - bar, 0, bar, H);
      ctx.fillStyle = "#f4f6ff";
      var holes = 9, hh = H / holes;
      for (var hI = 0; hI < holes; hI++) {
        var hy = hI * hh + hh * .28;
        ctx.fillRect(bar * .24, hy, bar * .52, hh * .44);
        ctx.fillRect(W - bar * .76, hy, bar * .52, hh * .44);
      }
    }
    /* caption */
    if (ph.caption) {
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var size = Math.round(W * .058);
      ctx.font = "800 " + size + "px system-ui, sans-serif";
      while (ctx.measureText(ph.caption).width > W * .84 && size > 18) {
        size -= 3; ctx.font = "800 " + size + "px system-ui, sans-serif";
      }
      if (frame === "polaroid") {
        ctx.fillStyle = "#333a4a";
        ctx.font = "600 " + size + "px 'Segoe Print','Bradley Hand',cursive";
        ctx.fillText(ph.caption, W / 2, H - H * .08);
      } else {
        ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 3; ctx.fillStyle = "#ffffff";
        ctx.fillText(ph.caption, W / 2, H - H * .055);
      }
      ctx.restore();
    }
    /* date stamp + tiny signature */
    var now = new Date();
    if (ph.dateStamp) {
      ctx.save(); ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
      ctx.font = "700 " + Math.round(W * .032) + "px ui-monospace, monospace";
      ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 8;
      ctx.fillStyle = frame === "polaroid" ? "#8a7a5c" : "#ffd9a0";
      var label = now.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
      ctx.fillText(label, W - W * .045,
        frame === "polaroid" ? H - H * .025 : H - H * .028);
      ctx.restore();
    }
    ctx.save(); ctx.textAlign = "left";
    ctx.font = "700 " + Math.round(W * .03) + "px system-ui, sans-serif";
    ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 8;
    ctx.fillStyle = frame === "polaroid" ? "#8a93ad" : "rgba(255,255,255,.88)";
    ctx.fillText(state.petName, W * .045,
      frame === "polaroid" ? H - H * .025 : H - H * .028);
    ctx.restore();
  }
  function captureOnce() {
    var ph = state.photo;
    var size = Photo.outputSize(ph.aspect, 1280);
    var canvas = document.createElement("canvas");
    canvas.width = size.w; canvas.height = size.h;
    var ctx = canvas.getContext("2d");
    drawBackdrop(ctx, size.w, size.h);
    if (ph.backdrop !== "room") {
      var feet = Photo.feetFraction(ph.placement);
      ctx.save();
      var sg = ctx.createRadialGradient(feet.x * size.w, feet.y * size.h, 0,
        feet.x * size.w, feet.y * size.h, feet.w * size.w * .5);
      sg.addColorStop(0, "rgba(0,0,0,.42)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.translate(feet.x * size.w, feet.y * size.h);
      ctx.scale(1, .16); ctx.translate(-feet.x * size.w, -feet.y * size.h);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(feet.x * size.w, feet.y * size.h, feet.w * size.w * .5, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
    }
    pet.renderer.render(pet.scene, pet.camera);
    ctx.save();
    try { ctx.filter = Photo.filterById(ph.filter).css; } catch (e) {}
    if (ph.flipPadi) { ctx.translate(size.w, 0); ctx.scale(-1, 1); }
    ctx.drawImage($("petCanvas"), 0, 0, size.w, size.h);
    ctx.restore();
    ph.stickers.forEach(function (id) {
      var st = Photo.stickerById(id);
      if (!st) return;
      st.spots.forEach(function (spot) {
        drawStickerShape(ctx, id, spot[0] * size.w, spot[1] * size.h,
          spot[2] * size.w, st.colour);
      });
    });
    drawFrameAndText(ctx, size.w, size.h);
    return canvas.toDataURL("image/png");
  }
  function shutterFx() {
    var flash = $("vfFlash");
    flash.classList.remove("go"); void flash.offsetWidth;
    flash.classList.add("go");
    tone(1400, 900, .06, "square", .08);
    tone(700, 420, .09, "square", .1, .07);
  }
  function takeShot() {
    var url = captureOnce();
    shutterFx();
    gallery.unshift({ url: url, name: Photo.fileName(state.petName, new Date()) });
    if (gallery.length > 12) gallery.pop();
    selectedShot = 0;
    var recorded = Photo.recordPhoto(state.photo, new Date().toDateString());
    state.photo = recorded.state;
    careDone("photo");
    state.coins += recorded.reward.coins;
    pet.setExpression("joyful", 3.5);
    renderPhoto(); renderMeters();
    gainXp(recorded.reward.xp, recorded.reward.happy);
    save();
    return recorded.reward;
  }
  function shoot(opts) {
    opts = opts || {};
    if (!photoOpen || shooting) return Promise.resolve(false);
    shooting = true;
    $("btnShutter").disabled = true;
    var wait = opts.instant ? 0 : state.photo.timer * 1000;
    return new Promise(function (resolve) {
      function fire(remaining) {
        if (remaining > 0) {
          var count = $("vfCount");
          count.hidden = false;
          count.textContent = Math.ceil(remaining / 1000);
          count.style.animation = "none"; void count.offsetWidth;
          count.style.animation = "";
          tone(880, 880, .12, "sine", .1);
          photoTimers.push(setTimeout(function () { fire(remaining - 1000); }, 1000));
          return;
        }
        $("vfCount").hidden = true;
        var shots = state.photo.burst && !opts.single ? 3 : 1;
        var faces = ["joyful", "love", "playful"];
        var reward = null, done = 0;
        (function burst() {
          if (shots > 1) {
            pet.setExpression(faces[done % faces.length], 2.5);
            if (done > 0) pet.play(done === 1 ? "happy" : "jump");
          }
          photoTimers.push(setTimeout(function () {
            reward = takeShot();
            done++;
            if (done < shots) { photoTimers.push(setTimeout(burst, 620)); return; }
            shooting = false;
            $("btnShutter").disabled = false;
            toast(shots > 1
              ? "Burst done. Three shots in your session below."
              : reward && reward.coins
                ? "Cheese! Photo saved to your session. +" + reward.coins + " coins."
                : "Cheese! Photo saved to your session below.");
            resolve(true);
          }, shots > 1 && done === 0 ? 60 : 240));
        })();
      }
      fire(wait);
    });
  }

  /* ----- gallery / save / share ----- */
  function renderGallery() {
    var row = $("galleryRow"); row.innerHTML = "";
    $("galleryEmpty").hidden = gallery.length > 0;
    gallery.forEach(function (shot, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = i === selectedShot ? "selected" : "";
      b.setAttribute("aria-label", "Photo " + (i + 1) + " from this session");
      var img = document.createElement("img");
      img.src = shot.url; img.alt = "";
      b.appendChild(img);
      b.addEventListener("click", function () {
        selectedShot = i; SFX.pop(); renderGallery();
      });
      row.appendChild(b);
    });
    var result = $("photoResult");
    if (selectedShot >= 0 && gallery[selectedShot]) {
      result.hidden = false;
      $("photoResultImg").src = gallery[selectedShot].url;
    } else result.hidden = true;
  }
  function saveShot() {
    var shot = gallery[selectedShot];
    if (!shot) return;
    var a = document.createElement("a");
    a.href = shot.url; a.download = shot.name;
    document.body.appendChild(a); a.click(); a.remove();
    SFX.pop(); toast("Photo saved. Looking cute, " + state.petName + ".");
  }
  function shareShot() {
    var shot = gallery[selectedShot];
    if (!shot) return;
    fetch(shot.url).then(function (r) { return r.blob(); }).then(function (blob) {
      var file = new File([blob], shot.name, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file],
          title: state.petName + " photo",
          text: "Me and " + state.petName + ", my phone pet." });
      }
      saveShot();
      toast("Sharing files is not supported here, so the photo was saved instead.");
    }).catch(function () { /* user closed the share sheet */ });
  }

  /* ----- studio controls wiring ----- */
  $("btnShutter").addEventListener("click", function () { shoot(); });
  $("btnCamStart").addEventListener("click", function () {
    state.photo.backdrop = "camera"; save(); renderPhoto(); startCamera();
  });
  $("btnCamStop").addEventListener("click", function () { stopCamera(false); });
  $("btnCamFlip").addEventListener("click", function () {
    camFacing = camFacing === "user" ? "environment" : "user";
    SFX.pop(); startCamera();
  });
  $("btnTorch").addEventListener("click", function () {
    var track = camTrack();
    if (!track) return;
    torchOn = !torchOn;
    track.applyConstraints({ advanced: [{ torch: torchOn }] })
      .then(function () { renderPhoto(); })
      .catch(function () {
        torchOn = false;
        toast("Torch is not available on this camera.");
        renderPhoto();
      });
  });
  $("photoUpload").addEventListener("change", function () {
    var file = this.files && this.files[0];
    this.value = "";
    if (!file) return;
    if (uploadUrl) URL.revokeObjectURL(uploadUrl);
    uploadUrl = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      uploadImg = img;
      $("photoUploadImg").src = uploadUrl;
      state.photo.backdrop = "upload"; save();
      if (camStream) stopCamera(true);
      photoStatus("Your photo is the backdrop. Drag Padi into it and shoot.");
      renderPhoto();
    };
    img.onerror = function () {
      toast("That picture could not be opened. Try another one.");
    };
    img.src = uploadUrl;
  });
  $("photoSize").addEventListener("input", function () {
    state.photo.placement = Photo.clampPlacement({
      x: state.photo.placement.x, y: state.photo.placement.y,
      scale: parseInt(this.value, 10) / 100 });
    pet.setPhotoPlacement(state.photo.placement);
    $("photoSizeOut").textContent = this.value + "%";
    applyViewfinder();
  });
  $("photoSize").addEventListener("change", save);
  $("btnPhotoCentre").addEventListener("click", centrePadi);
  $("btnPhotoFlip").addEventListener("click", function () {
    state.photo.flipPadi = !state.photo.flipPadi;
    save(); SFX.pop(); renderPhoto();
  });
  $("btnPhotoGrid").addEventListener("click", function () {
    state.photo.grid = !state.photo.grid;
    save(); SFX.pop(); renderPhoto();
  });
  $("btnPhotoMirror").addEventListener("click", function () {
    state.photo.mirror = !state.photo.mirror;
    save(); SFX.pop(); renderPhoto();
  });
  $("photoCaption").addEventListener("input", function () {
    state.photo.caption = this.value.slice(0, 60);
    applyViewfinder();
  });
  $("photoCaption").addEventListener("change", save);
  $("photoDateStamp").addEventListener("change", function () {
    state.photo.dateStamp = this.checked; save(); SFX.pop();
  });
  $("photoBurst").addEventListener("change", function () {
    state.photo.burst = this.checked; save(); SFX.pop();
  });
  $("btnPhotoSave").addEventListener("click", saveShot);
  $("btnPhotoShare").addEventListener("click", shareShot);
  $("btnPhotoDelete").addEventListener("click", function () {
    if (selectedShot < 0) return;
    var removedAt = selectedShot, removed = gallery[removedAt];
    gallery.splice(selectedShot, 1);
    selectedShot = gallery.length ? 0 : -1;
    SFX.pop(); renderGallery();
    undoToast("Photo deleted from this session.", function () {
      gallery.splice(Math.min(removedAt, gallery.length), 0, removed);
      selectedShot = Math.min(removedAt, gallery.length - 1);
      renderGallery(); toast("Photo is back.");
    });
  });

  /* ---------- routines + reminders (Day 9) ----------
     Daily care routine ticked by actually doing things with Padi, plus
     reminders he rings with an alarm card. Missed reminders (app fully
     closed at the time) greet the owner on return — never dropped. */
  var remRepeatSel = "once", remIconSel = "bell";
  var alarmQueue = [], alarmCurrent = null, alarmRingTimer = null, alarmRingCount = 0;

  function careDone(kind) {
    var r = Routine.markCare(state.routine, kind, new Date());
    state.routine = r.state;
    if (!r.newly) return r;
    var item = Routine.careById(kind);
    if (r.reward && r.reward.label === "full") {
      state.coins += r.reward.coins;
      gainXp(r.reward.xp, 6);
      pet.play("dance"); SFX.chime();
      say(state.pidgin
        ? "Full routine today! We do everything together. Na " + r.reward.coins + " coins be your reward."
        : "Full routine today. We did everything together. " + r.reward.coins + " coins for us.", false);
      toast("Daily routine complete: +" + r.reward.coins + " coins, +" + r.reward.xp + " XP");
    } else if (r.reward) {
      state.coins += r.reward.coins;
      gainXp(r.reward.xp, 3);
      toast("Half the routine done: +" + r.reward.coins + " coins. " +
        (r.total - r.count) + " to go for the big reward.");
    } else {
      toast("Routine: " + item.name + " done (" + r.count + "/" + r.total + ")");
    }
    renderMeters(); renderDay(); save();
    return r;
  }

  function nextReminderText(now) {
    var next = Routine.nextReminder(state.routine, now);
    if (!next) return null;
    var when = next.at;
    var dayLabel = Routine.dateKey(when) === Routine.dateKey(now) ? "today"
      : Routine.dateKey(when) === Routine.dateKey(new Date(now.getTime() + 86400000))
        ? "tomorrow" : when.toLocaleDateString([], { weekday: "long" });
    return { next: next, dayLabel: dayLabel,
      label: next.reminder.label,
      time: Routine.formatTime(Routine.timeOf(when)),
      countdown: Routine.countdownLabel(when.getTime() - now.getTime()) };
  }
  function renderNextReminder() {
    var el = $("nextReminder");
    var info = nextReminderText(new Date());
    if (!info) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = Icons.icon("bell", 20) + "<span></span>";
    el.lastChild.innerHTML = "Next reminder: <b></b> " + info.dayLabel +
      " at " + info.time + " (" + info.countdown + ")";
    el.querySelector("b").textContent = info.label;
  }

  function careGo(kind) {
    if (kind === "feed") switchPanel("feed");
    else if (kind === "drink") {
      state.meters.hunger = Brain.clamp(state.meters.hunger + 6);
      doAction("drink"); say("Refreshing. Thank you.", false);
      switchPanel("day");
    } else if (kind === "chat") {
      switchPanel("chat");
      setTimeout(function () { $("chatInput").focus(); }, 80);
    } else if (kind === "play") openGames();
    else if (kind === "trick") switchPanel("tricks");
    else if (kind === "music") switchPanel("music");
    else if (kind === "photo") openPhotoStudio({ camera: state.photo.backdrop === "camera" });
    else if (kind === "bath") {
      doAction("bath");
      say(state.pidgin ? "Baf time! Mind the bubbles o." : "Bath time. Mind the bubbles.", false);
    }
  }

  function renderDay() {
    var now = new Date();
    var sum = Routine.summary(state.routine, now);
    var stats = $("dayStats"); stats.innerHTML = "";
    [["flame", sum.streak + (sum.streak === 1 ? " day streak" : " day streak")],
     ["bell", sum.enabled + " reminders on"],
     ["check", sum.totalDone + " done"]].forEach(function (pair) {
      var wrap = document.createElement("span");
      wrap.innerHTML = hudPill(pair[0], pair[1], false);
      wrap.firstChild.children[1].textContent = pair[1];
      stats.appendChild(wrap.firstChild);
    });
    renderNextReminder();
    $("careBar").style.width = (sum.careCount / sum.careTotal * 100) + "%";
    $("careLabel").textContent = sum.careCount + " of " + sum.careTotal + " done" +
      (sum.careCount >= sum.careTotal ? " — full routine!" :
       sum.careCount >= Routine.CARE_HALF ? " — half reward claimed" : "");
    var dots = $("weekDots"); dots.innerHTML = "";
    Routine.weekDots(state.routine, now).forEach(function (d) {
      var el = document.createElement("span");
      el.className = "week-dot " + d.state + (d.today ? " today" : "");
      el.title = d.key + ": " + d.count + "/" + d.total;
      el.innerHTML = "<i></i><span></span>";
      if (d.state === "full") el.firstChild.innerHTML = Icons.icon("check", 14);
      else el.firstChild.textContent = d.count || "";
      el.lastChild.textContent = d.today ? "Today" : d.label;
      dots.appendChild(el);
    });
    var grid = $("careGrid"); grid.innerHTML = "";
    Routine.CARE.forEach(function (item) {
      var done = !!state.routine.care.done[item.id];
      var b = document.createElement("button");
      b.className = "care-item" + (done ? " done" : ""); b.type = "button";
      b.setAttribute("data-care", item.id);
      b.setAttribute("aria-pressed", String(done));
      b.innerHTML = Icons.icon(item.icon, 24) + "<b></b><span></span>" +
        (done ? '<span class="care-check">' + Icons.icon("check", 14) + "</span>" : "");
      b.children[1].textContent = item.name;
      b.children[2].textContent = done ? "Done today. Well done, us." : item.hint;
      b.addEventListener("click", function () {
        if (done) { toast(item.name + " is already done today."); pet.play("wave"); return; }
        careGo(item.id);
      });
      grid.appendChild(b);
    });

    var list = $("reminderList"); list.innerHTML = "";
    var sorted = Routine.sortedReminders(state.routine, now);
    $("reminderEmpty").hidden = sorted.length > 0;
    sorted.forEach(function (rem) {
      var nextAt = Routine.nextOccurrence(rem, now);
      var row = document.createElement("div");
      row.className = "reminder-row" + (rem.enabled ? "" : " off");
      row.setAttribute("data-reminder", rem.id);
      row.innerHTML = '<span class="reminder-icon">' + Icons.icon(rem.icon, 21) + "</span>" +
        '<span class="reminder-main"><b></b><span></span></span>' +
        '<span class="reminder-tools">' +
        '<button class="icon-btn" type="button" data-tool="snooze" aria-label="Snooze 10 minutes">' +
          Icons.icon("moon", 17) + "</button>" +
        '<button class="switch" type="button" role="switch" data-tool="toggle" aria-label="Reminder on or off"><i></i></button>' +
        '<button class="icon-btn" type="button" data-tool="delete" aria-label="Delete reminder">' +
          Icons.icon("trash", 17) + "</button></span>";
      row.querySelector(".reminder-main b").textContent = rem.label;
      var sub = row.querySelector(".reminder-main span");
      sub.innerHTML = "<b>" + Routine.formatTime(rem.time) + "</b> · " +
        Routine.repeatById(rem.repeat).name +
        (rem.enabled && nextAt
          ? " · next " + Routine.countdownLabel(nextAt.getTime() - now.getTime())
          : rem.enabled ? "" : " · off") +
        (rem.doneCount ? " · done " + rem.doneCount + "x" : "");
      var toggle = row.querySelector('[data-tool="toggle"]');
      toggle.setAttribute("aria-checked", String(rem.enabled));
      toggle.addEventListener("click", function () {
        state.routine = Routine.toggleReminder(state.routine, rem.id).state;
        SFX.pop(); renderDay(); save();
        toast(rem.label + (rem.enabled ? " off." : " on. Padi will ring."));
      });
      row.querySelector('[data-tool="snooze"]').addEventListener("click", function () {
        state.routine = Routine.snoozeReminder(state.routine, rem.id, 10, new Date()).state;
        renderDay(); save();
        toast(rem.label + " snoozed 10 minutes.");
      });
      row.querySelector('[data-tool="delete"]').addEventListener("click", function () {
        var idx = state.routine.reminders.findIndex(function (r) { return r.id === rem.id; });
        var removed = state.routine.reminders[idx];
        state.routine = Routine.removeReminder(state.routine, rem.id).state;
        SFX.pop(); renderDay(); save();
        undoToast("Reminder deleted: " + rem.label, function () {
          if (removed && !state.routine.reminders.some(function (r) { return r.id === removed.id; }))
            state.routine.reminders.splice(Math.min(Math.max(idx, 0),
              state.routine.reminders.length), 0, removed);
          renderDay(); save(); toast("Reminder is back: " + rem.label);
        });
      });
      list.appendChild(row);
    });

    chipRow($("remRepeatRow"), Routine.REPEATS, remRepeatSel, "data-repeat",
      function (item) { remRepeatSel = item.id; SFX.pop(); renderDay(); });
    chipRow($("remIconRow"), Routine.REMINDER_ICONS, remIconSel, "data-remicon",
      function (item) { remIconSel = item.id; SFX.pop(); renderDay(); });
    if (!$("remTime").value)
      $("remTime").value = Routine.timeOf(new Date(now.getTime() + 3600000));

    var tpl = $("templateRow"); tpl.innerHTML = "";
    Routine.TEMPLATES.forEach(function (t) {
      var b = document.createElement("button");
      b.className = "chip"; b.type = "button";
      b.innerHTML = Icons.icon(t.icon, 15) + "<span></span>";
      b.lastChild.textContent = t.label + " · " + Routine.formatTime(t.time);
      b.addEventListener("click", function () {
        $("remLabel").value = t.label;
        $("remTime").value = t.time;
        remRepeatSel = t.repeat; remIconSel = t.icon;
        SFX.pop(); renderDay();
        toast("Filled in. Tap Add reminder when ready.");
      });
      tpl.appendChild(b);
    });

    var presets = $("presetGrid"); presets.innerHTML = "";
    Routine.PRESETS.forEach(function (preset) {
      var b = document.createElement("button");
      b.className = "preset-card"; b.type = "button";
      b.setAttribute("data-preset", preset.id);
      b.innerHTML = Icons.icon(preset.icon, 24) + "<b></b><span></span><span class='preset-times'></span>";
      b.children[1].textContent = preset.name;
      b.children[2].textContent = preset.desc;
      b.children[3].textContent = preset.items.map(function (i) {
        return Routine.formatTime(i.time);
      }).join(" · ");
      b.addEventListener("click", function () {
        var r = Routine.applyPreset(state.routine, preset.id, new Date());
        state.routine = r.state;
        renderDay(); save();
        if (r.added) {
          SFX.chime(); pet.play("happy");
          say(state.pidgin
            ? preset.name + " don enter: " + r.added + " reminders. I go ring you, no worry."
            : preset.name + " is on: " + r.added + " reminders added. I will ring you.", false);
        } else {
          toast(preset.name + " is already fully set up.");
        }
      });
      presets.appendChild(b);
    });

    chipRow($("alarmSoundRow"), Routine.SOUNDS, state.routine.alarmSound,
      "data-sound", function (item) {
        state.routine.alarmSound = item.id;
        save(); renderDay(); playAlarmSound();
      });
    var notifyLabel = $("notifyLabel");
    if (!("Notification" in window)) notifyLabel.textContent = "Notifications not supported here";
    else if (Notification.permission === "granted") notifyLabel.textContent = "Notifications allowed";
    else if (Notification.permission === "denied") notifyLabel.textContent = "Notifications blocked in browser";
    else notifyLabel.textContent = "Allow notifications";
  }

  function addReminderFromForm() {
    var label = $("remLabel").value.trim();
    var time = $("remTime").value;
    if (!label) { toast("Write what Padi should remind you about."); $("remLabel").focus(); return; }
    if (!Routine.validTime(time)) { toast("Pick a time for the reminder."); $("remTime").focus(); return; }
    var r = Routine.addReminder(state.routine,
      { label: label, time: time, repeat: remRepeatSel, icon: remIconSel }, new Date());
    if (!r.reminder) {
      toast(r.error === "duplicate" ? "That exact reminder already exists."
        : r.error === "full" ? "Reminder list is full (30). Delete one first."
        : "Could not add that reminder.");
      return;
    }
    state.routine = r.state;
    $("remLabel").value = "";
    SFX.chime(); renderDay(); save();
    var info = nextReminderText(new Date());
    say(state.pidgin
      ? "Done. I go remind you: " + r.reminder.label + " for " +
        Routine.formatTime(r.reminder.time) + " (" +
        Routine.repeatById(r.reminder.repeat).name.toLowerCase() + ")."
      : "Done. I will remind you: " + r.reminder.label + " at " +
        Routine.formatTime(r.reminder.time) + " (" +
        Routine.repeatById(r.reminder.repeat).name.toLowerCase() + ")" +
        (info ? ", next one " + info.countdown : "") + ".", false);
    pet.play("wave");
  }
  $("btnAddReminder").addEventListener("click", addReminderFromForm);
  $("remLabel").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); addReminderFromForm(); }
  });
  $("btnDay").addEventListener("click", function () { switchPanel("day"); });
  $("btnNotify").addEventListener("click", function () {
    if (!("Notification" in window)) {
      toast("This browser has no notifications. Padi still rings while open.");
      return;
    }
    if (Notification.permission === "granted") {
      toast("Notifications already allowed. Padi can pop up while minimised.");
      return;
    }
    Notification.requestPermission().then(function (perm) {
      renderDay();
      toast(perm === "granted"
        ? "Notifications allowed. Padi can pop up while minimised."
        : "No wahala. Padi still rings while open and catches up missed ones.");
    }).catch(function () { renderDay(); });
  });

  /* ----- the alarm itself ----- */
  function playAlarmSound() {
    if (!state.sound) return;
    Routine.soundById(state.routine.alarmSound).notes.forEach(function (n) {
      tone(n[0], n[0], 0.34, "sine", 0.14, n[1]);
      tone(n[0] * 2, n[0] * 2, 0.18, "sine", 0.035, n[1]);
    });
  }
  function stopAlarmRinging() {
    clearInterval(alarmRingTimer); alarmRingTimer = null; alarmRingCount = 0;
    if (navigator.vibrate) navigator.vibrate(0);
  }
  function showAlarm(rem, at, missed, isTest) {
    alarmCurrent = { reminder: rem, at: at, missed: !!missed, test: !!isTest };
    $("alarmIcon").innerHTML = Icons.icon(rem.icon || "bell", 34);
    $("alarmKicker").textContent = isTest ? "Test alarm"
      : missed ? "Missed reminder" : "Reminder";
    $("alarmLabel").textContent = rem.label;
    $("alarmWhen").textContent = isTest
      ? "That is how Padi rings. Pick a sound you like in the Day tab."
      : missed
        ? "This was for " + Routine.formatTime(Routine.timeOf(at)) +
          ". Padi was closed, so he kept it safe for you."
        : "It is " + Routine.formatTime(Routine.timeOf(at)) + ". Time to do it.";
    $("alarmCard").hidden = false;
    pet.setExpression("surprised", 4);
    pet.play("wave");
    stopAlarmRinging();
    playAlarmSound();
    if (navigator.vibrate) navigator.vibrate([180, 90, 180, 90, 260]);
    alarmRingTimer = setInterval(function () {
      alarmRingCount++;
      if (alarmRingCount > 10) { stopAlarmRinging(); return; }
      playAlarmSound();
      if (navigator.vibrate) navigator.vibrate([160, 90, 160]);
    }, 2600);
    if (!isTest) {
      say(state.pidgin
        ? (missed ? "Sorry o, we miss this one: " : "Na time be this: ") + rem.label + "!"
        : (missed ? "We missed this one while I was closed: " : "It is time: ") + rem.label + "!",
        true);
      notifyReminder(rem, missed);
    }
  }
  function notifyReminder(rem, missed) {
    if (!document.hidden || !("Notification" in window) ||
        Notification.permission !== "granted") return;
    var title = state.petName + (missed ? " kept a missed reminder" : " reminder");
    var opts = { body: rem.label, icon: "icon-192.png", tag: "padi-" + rem.id };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification(title, opts).catch(function () {});
        }).catch(function () {});
      } else {
        new Notification(title, opts);
      }
    } catch (e) {}
  }
  function closeAlarm() {
    stopAlarmRinging();
    $("alarmCard").hidden = true;
    alarmCurrent = null;
    if (alarmQueue.length) {
      var next = alarmQueue.shift();
      setTimeout(function () { showAlarm(next.reminder, next.at, next.missed, false); }, 450);
    }
  }
  function ringDue(due) {
    due.forEach(function (d) {
      var already = (alarmCurrent && alarmCurrent.reminder.id === d.reminder.id) ||
        alarmQueue.some(function (q) { return q.reminder.id === d.reminder.id; });
      if (already) return;
      var fired = Routine.fireReminder(state.routine, d.reminder.id, d.at, new Date());
      state.routine = fired.state;
      var entry = { reminder: fired.reminder || d.reminder, at: d.at, missed: d.missed };
      if (alarmCurrent) alarmQueue.push(entry);
      else showAlarm(entry.reminder, entry.at, entry.missed, false);
    });
    if (due.length) { renderDay(); save(); }
  }
  function checkReminders() {
    ringDue(Routine.dueReminders(state.routine, new Date()));
    renderNextReminder();
  }
  $("btnAlarmDone").addEventListener("click", function () {
    if (!alarmCurrent) return;
    var rem = alarmCurrent.reminder, isTest = alarmCurrent.test;
    closeAlarm();
    if (isTest) { toast("Test done. That is the ring."); return; }
    state.routine = Routine.completeReminder(state.routine, rem.id).state;
    state.coins += 3;
    gainXp(4, 3); SFX.chime(); pet.play("happy");
    say(state.pidgin
      ? "Correct person! " + rem.label + " done. 3 coins for you."
      : "Well done. " + rem.label + " complete. 3 coins for you.", false);
    renderMeters(); renderDay(); save();
  });
  function snoozeCurrent(minutes) {
    if (!alarmCurrent) return;
    var rem = alarmCurrent.reminder, isTest = alarmCurrent.test;
    closeAlarm();
    if (isTest) { toast("Test snoozed. Real ones ring again in " + minutes + " minutes."); return; }
    state.routine = Routine.snoozeReminder(state.routine, rem.id, minutes, new Date()).state;
    renderDay(); save();
    toast(rem.label + " snoozed " + minutes + " minutes. Padi will ring again.");
    say(state.pidgin ? "No wahala, I go ring again soon." : "No problem, I will ring again soon.", false);
  }
  $("btnAlarmSnooze5").addEventListener("click", function () { snoozeCurrent(5); });
  $("btnAlarmSnooze10").addEventListener("click", function () { snoozeCurrent(10); });
  $("btnTestAlarm").addEventListener("click", function () {
    showAlarm({ id: "test", label: "Test alarm", icon: "alarm" }, new Date(), false, true);
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) checkReminders();
  });
  setInterval(checkReminders, 15000);

  /* Chat: "remind me to drink water at 6pm", "my reminders", Pidgin too. */
  function handleRoutineRequest(req) {
    var pidgin = state.pidgin;
    if (req.type === "open") {
      switchPanel("day");
      var sum = Routine.summary(state.routine, new Date());
      return pidgin
        ? "Na our day be this: routine " + sum.careCount + "/" + sum.careTotal +
          " done, " + sum.enabled + " reminders dey on. Tap anything make we do am."
        : "Here is our day: routine " + sum.careCount + "/" + sum.careTotal +
          " done, " + sum.enabled + " reminders on. Tap anything and we do it.";
    }
    if (req.type === "list") {
      var sorted = Routine.sortedReminders(state.routine, new Date())
        .filter(function (r) { return r.enabled; });
      if (!sorted.length)
        return pidgin
          ? "You no get reminder yet. Tell me: remind me to drink water at 6pm."
          : "No reminders yet. Try: remind me to drink water at 6pm.";
      var lines = sorted.slice(0, 4).map(function (r) {
        return r.label + " at " + Routine.formatTime(r.time) +
          " (" + Routine.repeatById(r.repeat).name.toLowerCase() + ")";
      });
      return (pidgin ? "Na your reminders be this: " : "Your reminders: ") +
        lines.join("; ") +
        (sorted.length > 4 ? "; and " + (sorted.length - 4) + " more in the Day tab." : ".");
    }
    if (req.type === "need-time") {
      switchPanel("day");
      $("remLabel").value = req.label;
      return pidgin
        ? "I fit remind you to " + req.label.toLowerCase() +
          ". Which time? Tell me like: remind me to " + req.label.toLowerCase() +
          " at 6pm, or pick the time here."
        : "I can remind you to " + req.label.toLowerCase() +
          ". What time? Say it like: remind me to " + req.label.toLowerCase() +
          " at 6pm, or pick the time here.";
    }
    if (req.type === "delete") {
      var found = Routine.findByQuery(state.routine, req.query);
      if (!found)
        return pidgin
          ? "I no see reminder wey match that one. Say my reminders make I list them."
          : "I cannot find a reminder matching that. Say my reminders and I will list them.";
      state.routine = Routine.removeReminder(state.routine, found.id).state;
      renderDay(); save();
      return pidgin ? "Done, I don delete: " + found.label + "."
        : "Done, deleted: " + found.label + ".";
    }
    if (req.type === "snooze") {
      if (alarmCurrent && !alarmCurrent.test) {
        snoozeCurrent(req.minutes);
        return pidgin ? "Snoozed. I go ring again in " + req.minutes + " minutes."
          : "Snoozed. I will ring again in " + req.minutes + " minutes.";
      }
      var next = Routine.nextReminder(state.routine, new Date());
      if (!next)
        return pidgin ? "Nothing dey ring now, and no reminder dey next."
          : "Nothing is ringing, and no reminder is coming up.";
      state.routine = Routine.snoozeReminder(state.routine, next.reminder.id,
        req.minutes, new Date()).state;
      renderDay(); save();
      return pidgin
        ? "Okay, " + next.reminder.label + " don shift by " + req.minutes + " minutes."
        : "Okay, " + next.reminder.label + " pushed by " + req.minutes + " minutes.";
    }
    /* add */
    var r = Routine.addReminder(state.routine,
      { label: req.label, time: req.time, repeat: req.repeat, icon: req.icon },
      new Date());
    if (!r.reminder) {
      if (r.error === "duplicate")
        return pidgin ? "That reminder don already dey: " + req.label + " for " +
            Routine.formatTime(req.time) + "."
          : "That reminder already exists: " + req.label + " at " +
            Routine.formatTime(req.time) + ".";
      return pidgin ? "Reminder list don full. Delete one for Day tab first."
        : "Your reminder list is full. Delete one in the Day tab first.";
    }
    state.routine = r.state;
    renderDay(); save(); pet.play("wave"); SFX.chime();
    var whenLabel = req.when
      ? Routine.countdownLabel(req.when.getTime() - Date.now()) : "";
    return pidgin
      ? "Done! I go remind you: " + req.label + " for " +
        Routine.formatTime(req.time) + " (" +
        Routine.repeatById(req.repeat).name.toLowerCase() + ")" +
        (whenLabel ? ", " + whenLabel : "") + "."
      : "Done. I will remind you: " + req.label + " at " +
        Routine.formatTime(req.time) + " (" +
        Routine.repeatById(req.repeat).name.toLowerCase() + ")" +
        (whenLabel ? ", " + whenLabel : "") + ".";
  }

  /* ---------- gentle decay while open ---------- */
  setInterval(function () {
    state.meters = Brain.decayMeters(state.meters, 1 / 60);
    renderMeters(); save();
  }, 60000);

  /* ---------- first hello ---------- */
  renderMeters(); renderTricks(); renderMusic(); renderPhoto(); renderDay(); save();
  setTimeout(checkReminders, 1500); /* missed reminders greet you */
  var greetInfo = Life.greeting({
    hour: new Date().getHours(), absenceMin: hoursAway * 60,
    isNew: !loadedSave, pidgin: state.pidgin, userName: state.userName,
    meters: state.meters, seed: Math.floor(Math.random() * 1000000)
  });
  var greet = greetInfo.text;
  if (recoveredSave) greet += state.pidgin
    ? " My main save spoil small, but I recover from my safety copy. Nothing loss!"
    : " My main save was damaged, but I recovered from my safety copy. Nothing lost.";
  if (dailyCoins) greet += state.pidgin ? " I find 20 coins for you today." : " I found 20 daily coins for you.";
  var callback = Brain.memoryCallback(state.memory, state.pidgin,
    Math.floor(Math.random() * 1000000));
  if (callback) greet += " " + callback;
  var greetNext = nextReminderText(new Date());
  if (greetNext && greetNext.next.at.getTime() - Date.now() < 12 * 3600000)
    greet += state.pidgin
      ? " I go remind you: " + greetNext.label + " " + greetNext.countdown + "."
      : " I will remind you: " + greetNext.label + " " + greetNext.countdown + ".";
  setTimeout(function () {
    say(greet, false);
    if (!perf) {
      pet.play(greetInfo.action);
      pet.setExpression(greetInfo.expression, 4.5);
    }
  }, 450);
  window.__padi.handleChat = handleChat;
  window.__padi.routine = { api: Routine, renderDay: renderDay,
    checkReminders: checkReminders, careDone: careDone,
    handleRoutineRequest: handleRoutineRequest,
    snapshot: function () {
      return { state: state.routine,
        summary: Routine.summary(state.routine, new Date()),
        alarm: alarmCurrent && { label: alarmCurrent.reminder.label,
          missed: alarmCurrent.missed, test: alarmCurrent.test },
        queued: alarmQueue.length };
    } };
  window.__padi.voice = Voice;
  window.__padi.face = Face;
  window.__padi.perf = { api: Perf, governor: governor,
    setQualityMode: setQualityMode, downloadBackup: downloadBackup,
    suspendSave: function () { saveSuspended = true; },
    recoveredSave: recoveredSave,
    snapshot: function () {
      return { governor: governor.snapshot(), quality: state.quality,
        pet: pet.qualityState(), recoveredSave: recoveredSave };
    } };
  window.__padi.playRepeatWithBuffer = function (buf) { lastBuffer = buf; $("btnReplay").hidden = false; playRepeat(); };
  window.__padi.doAction = doAction;
  window.__padi.music = { api: Music, start: startPerformance,
    stop: stopPerformance, tapBeat: tapBeat, renderMusic: renderMusic,
    snapshot: function () {
      return perf ? { mode: perf.mode, song: perf.song.id,
        dance: perf.dance.id, beat: perfBeatNow(),
        totalBeats: perf.totalBeats, hits: perf.hits, taps: perf.taps,
        combo: perf.combo, bestCombo: perf.bestCombo, score: perf.score,
        paused: perf.paused } : null;
    } };
  window.__padi.photo = { api: Photo, open: openPhotoStudio,
    enter: enterPhotoStudio, exit: exitPhotoStudio, shoot: shoot,
    capture: captureOnce, setBackdrop: setBackdrop, applyPose: applyPose,
    startCamera: startCamera, stopCamera: stopCamera,
    snapshot: function () {
      return { open: photoOpen, camera: !!camStream, facing: camFacing,
        gallery: gallery.length, selected: selectedShot,
        settings: state.photo, pet: pet.photoState() };
    } };
  window.__padi.shop = { api: Shop, renderShop: renderShop, buyItem: buyItem,
    equipItem: equipItem, previewItem: previewItem,
    previewId: function () { return preview && preview.id; } };
  window.__padi.games = {
    openGames: openGames, openGame: openGame, startCatch: startCatch,
    startMemory: startMemory, startSays: startSays, tapPad: tapPad,
    setCatchTarget: function (x) { catchTargetX = x; },
    debugCatchClock: function (secondsLeft) {
      if (catchGame) catchGame.elapsed = catchGame.preset.duration - secondsLeft;
    },
    snapshot: function () {
      return { current: currentGame, finished: gameFinished,
        records: state.games,
        catch: catchGame && { score: catchGame.score, combo: catchGame.combo,
          caught: catchGame.caught, over: catchGame.over,
          timeLeft: catchGame.timeLeft, items: catchGame.items.length,
          itemsList: catchGame.items.map(function (it) {
            return { kind: it.kind, x: it.x, y: it.y }; }),
          basketX: catchGame.basketX },
        memory: memGame && { moves: memGame.moves,
          matchedPairs: memGame.matchedPairs, over: memGame.over,
          cards: memGame.cards.map(function (c) {
            return { face: c.face, faceUp: c.faceUp, matched: c.matched }; }) },
        says: saysGame && { round: saysGame.round, phase: saysGame.phase,
          sequence: saysGame.sequence.slice(), score: saysGame.score,
          over: saysGame.over } };
    }
  };

  window.__padi.life = { api: Life, check: checkLife,
    setMode: setLifeMode, greeting: greetInfo,
    snapshot: function () {
      return { life: state.life, busy: lifeBusy(),
        idleSec: (Date.now() - lastInteractionAt) / 1000,
        nextInSec: isFinite(nextMomentAt)
          ? Math.max(0, (nextMomentAt - Date.now()) / 1000) : Infinity };
    } };
  window.__padi.polish = { api: Polish, toast: toast, hintDone: hintDone,
    snapshot: function () {
      return { hintStep: state.hintStep,
        hint: Polish.hintAt(state.hintStep),
        bootGone: !document.getElementById("bootScreen") ||
          document.getElementById("bootScreen").classList.contains("done"),
        offline: navigator.onLine === false };
    } };
  /* Day 11: first frame is up — retire the boot screen. */
  if (window.__padiBootReady) window.__padiBootReady();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (r) { r.update().catch(function () {}); }).catch(function () {});
  }
})();

/* SW update: reload once when a new version takes over. */
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  var __hadSW = !!navigator.serviceWorker.controller, __relSW = false;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (__hadSW && !__relSW) { __relSW = true; location.reload(); }
  });
}
