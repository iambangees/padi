/* Padi app — state, voice, chat, care systems, customise. */
(function () {
  "use strict";
  var Brain = window.PadiBrain, Icons = window.PadiIcons, Voice = window.PadiVoice, Face = window.PadiFace, Games = window.PadiGames, Shop = window.PadiShop;
  Icons.hydrate(document);
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULTS = {
    petName: "Padi", userName: "", pidgin: false, tts: true, sound: true,
    voiceStyle: "chipmunk", voicePitch: 100, fur: "orange", pattern: true, outfit: "none", room: "living", movement: "wander",
    meters: { hunger: 72, happiness: 78, energy: 80 },
    coins: 40, xp: 0, level: 1, games: null, memory: null, shop: null,
    chatPending: null, lastChatIntent: "", lastChatAction: "", lastPickText: "",
    lastSeen: Date.now(), lastDay: "", greetedDay: ""
  };
  var state;
  try {
    state = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem("padi-v1") || "{}"));
    state.meters = Object.assign({}, DEFAULTS.meters, state.meters || {});
    state.games = Games.normaliseRecords(state.games);
    state.memory = Brain.normaliseMemory(state.memory);
    state.shop = Shop.normaliseShop(state.shop, state.outfit, state.room);
  } catch (e) {
    state = Object.assign({}, DEFAULTS);
    state.games = Games.normaliseRecords(null);
    state.memory = Brain.normaliseMemory(null);
    state.shop = Shop.normaliseShop(null, state.outfit, state.room);
  }
  state.room = state.shop.room;

  // decay over real elapsed time (cap at 48h so a holiday is not a tragedy)
  var hoursAway = Math.min((Date.now() - (state.lastSeen || Date.now())) / 3600000, 48);
  state.meters = Brain.decayMeters(state.meters, hoursAway);
  var today = new Date().toDateString();
  var dailyCoins = 0;
  if (state.lastDay !== today) { dailyCoins = 20; state.coins += 20; state.lastDay = today; }

  function save() {
    state.lastSeen = Date.now();
    try { localStorage.setItem("padi-v1", JSON.stringify(state)); } catch (e) {}
  }

  /* ---------- 3D pet ---------- */
  var pet = new window.PadiPet($("petCanvas"), { onPoke: onPoke, onExpression: renderEmotion });
  pet.setFur(state.fur, state.pattern);
  pet.setEquipped(state.shop.equipped);
  pet.setTint(Shop.tintById(state.shop.tint).hex);
  pet.setRoom(state.shop.room);
  state.movement = pet.setMovement(state.movement || "wander");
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
  function toast(text) {
    var el = $("toast");
    el.textContent = text; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3400);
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
    $("coinCount").textContent = state.coins;
    if ($("shopCoins")) $("shopCoins").textContent = state.coins;
    $("levelCount").textContent = state.level;
    $("xpLabel").textContent = "Level " + state.level + " · " + state.xp + "/" + Brain.xpForLevel(state.level) + " XP";
    $("meterXp").style.width = Math.min(100, state.xp / Brain.xpForLevel(state.level) * 100) + "%";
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
    pet.play(action);
    if (ACTION_SFX[action]) SFX[ACTION_SFX[action]]();
    if (action === "sleep" || action === "rest") {
      state.meters.energy = Brain.clamp(state.meters.energy + 30);
    }
    if (!opts.noXp) gainXp(6, 2);
    renderMeters(); save();
  }

  function onPoke(part) {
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
      if (lines[action]) say(lines[action], action === "sing" ? false : true);
    });
  });
  $("btnJoke").addEventListener("click", function () { handleChat("tell me a joke", true); });
  $("btnPhoto").addEventListener("click", function () {
    var url = pet.snapshot();
    var a = document.createElement("a");
    a.href = url; a.download = state.petName.toLowerCase() + "-photo.png";
    document.body.appendChild(a); a.click(); a.remove();
    SFX.pop(); toast("Photo saved. Looking cute, " + state.petName + ".");
    gainXp(4, 2);
  });
  $("btnSound").innerHTML = Icons.icon(state.sound ? "volume" : "volumeOff", 20);
  $("btnSound").addEventListener("click", function () {
    state.sound = !state.sound;
    this.innerHTML = Icons.icon(state.sound ? "volume" : "volumeOff", 20);
    this.setAttribute("aria-pressed", String(state.sound));
    if (!state.sound && "speechSynthesis" in window) speechSynthesis.cancel();
    save();
  });

  /* ---------- tabs ---------- */
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () { switchPanel(tab.getAttribute("data-panel")); });
  });

  /* ---------- chat ---------- */
  var QUICK = ["Do a backflip", "Sing for me", "How far?", "Tell me a joke",
    "How are you?", "What do you remember?", "Teach me Pidgin", "Tell me a proverb",
    "Quiz me", "Walk around", "Make a face", "Play a game", "I am bored",
    "Dance", "Open the shop", "What can you do?"];
  QUICK.forEach(function (q) {
    var b = document.createElement("button");
    b.className = "quick"; b.type = "button"; b.textContent = q;
    b.addEventListener("click", function () { handleChat(q); });
    $("quickRow").appendChild(b);
  });
  function handleChat(text, silentUser) {
    if (!silentUser) addMsg(text, "me");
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
        state.memory = Brain.applyMemory(state.memory, { forget: item.key });
        renderMemoryCard(); save();
        say(state.pidgin ? "Done, I don forget am." : "Done, forgotten.", false);
      });
      el.appendChild(del);
      wrap.appendChild(el);
    });
  }
  $("btnMemoryAsk").addEventListener("click", function () {
    handleChat(state.pidgin ? "Wetin you remember?" : "What do you remember?");
  });
  $("btnMemoryClear").addEventListener("click", function () {
    state.memory = Brain.applyMemory(state.memory, { forget: "all" });
    state.userName = ""; $("userNameInput").value = "";
    renderMemoryCard(); save();
    say(state.pidgin ? "Done. I don forget everything. Fresh start, my person."
                     : "Done. I have forgotten everything. Fresh start.", false);
    pet.play("wave");
  });
  renderMemoryCard();
  $("chatForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("chatInput").value.trim();
    if (!v) return;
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
    $("voiceCard").hidden = false;
    $("voiceCard").scrollIntoView({ behavior: "smooth", block: "nearest" });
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
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("faceGrid").appendChild(b);
  });
  renderEmotion(pet.expression());


  /* ---------- mini-games (Day 4) ---------- */
  var currentGame = null, gameFinished = false;
  var gameTimers = [], catchRaf = null, memoryClock = null;
  function later(fn, ms) { var id = setTimeout(fn, ms); gameTimers.push(id); return id; }
  function clearGameTimers() {
    gameTimers.forEach(clearTimeout); gameTimers = [];
    if (catchRaf) cancelAnimationFrame(catchRaf); catchRaf = null;
    if (memoryClock) clearInterval(memoryClock); memoryClock = null;
  }
  function switchPanel(name) {
    document.querySelectorAll(".tab").forEach(function (t) {
      var on = t.getAttribute("data-panel") === name;
      t.classList.toggle("selected", on);
      t.setAttribute("aria-selected", String(on));
    });
    ["chat", "feed", "tricks", "games", "style"].forEach(function (p) {
      $("panel-" + p).hidden = p !== name;
    });
  }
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
    $("panel-games").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function closeGameToHub() {
    clearGameTimers();
    currentGame = null;
    $("gameStage").hidden = true;
    $("gamesHub").hidden = false;
    renderGamesHub();
  }
  function openGame(id) {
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

  /* ---------- gentle decay while open ---------- */
  setInterval(function () {
    state.meters = Brain.decayMeters(state.meters, 1 / 60);
    renderMeters(); save();
  }, 60000);

  /* ---------- first hello ---------- */
  renderMeters(); renderTricks(); save();
  var greet = Brain.greetingForHour(new Date().getHours(), state.pidgin, state.userName);
  if (dailyCoins) greet += state.pidgin ? " I find 20 coins for you today." : " I found 20 daily coins for you.";
  if (hoursAway > 20) greet += state.pidgin ? " I miss you o!" : " I missed you.";
  var callback = Brain.memoryCallback(state.memory, state.pidgin,
    Math.floor(Math.random() * 1000000));
  if (callback) greet += " " + callback;
  setTimeout(function () {
    say(greet, false);
    pet.play("wave");
  }, 450);
  window.__padi.handleChat = handleChat;
  window.__padi.voice = Voice;
  window.__padi.face = Face;
  window.__padi.playRepeatWithBuffer = function (buf) { lastBuffer = buf; $("btnReplay").hidden = false; playRepeat(); };
  window.__padi.doAction = doAction;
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
