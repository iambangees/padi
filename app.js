/* Padi app — state, voice, chat, care systems, customise. */
(function () {
  "use strict";
  var Brain = window.PadiBrain, Icons = window.PadiIcons, Voice = window.PadiVoice, Face = window.PadiFace;
  Icons.hydrate(document);
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULTS = {
    petName: "Padi", userName: "", pidgin: false, tts: true, sound: true,
    voiceStyle: "chipmunk", voicePitch: 100, fur: "orange", pattern: true, outfit: "none", room: "living", movement: "wander",
    meters: { hunger: 72, happiness: 78, energy: 80 },
    coins: 40, xp: 0, level: 1, lastSeen: Date.now(), lastDay: "", greetedDay: ""
  };
  var state;
  try {
    state = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem("padi-v1") || "{}"));
    state.meters = Object.assign({}, DEFAULTS.meters, state.meters || {});
  } catch (e) { state = Object.assign({}, DEFAULTS); }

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
  pet.setOutfit(state.outfit);
  pet.setRoom(state.room);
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
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (t) {
        t.classList.toggle("selected", t === tab);
        t.setAttribute("aria-selected", String(t === tab));
      });
      ["chat", "feed", "tricks", "style"].forEach(function (p) {
        $("panel-" + p).hidden = p !== tab.getAttribute("data-panel");
      });
    });
  });

  /* ---------- chat ---------- */
  var QUICK = ["Do a backflip", "Sing for me", "How far?", "Tell me a joke",
    "How are you?", "Walk around", "Make a face", "I am bored", "Dance", "What can you do?"];
  QUICK.forEach(function (q) {
    var b = document.createElement("button");
    b.className = "quick"; b.type = "button"; b.textContent = q;
    b.addEventListener("click", function () { handleChat(q); });
    $("quickRow").appendChild(b);
  });
  function handleChat(text, silentUser) {
    if (!silentUser) addMsg(text, "me");
    var reply = Brain.chatReply(text, {
      petName: state.petName, userName: state.userName, pidgin: state.pidgin,
      meters: state.meters, hour: new Date().getHours()
    });
    if (reply.setUserName) { state.userName = reply.setUserName; $("userNameInput").value = reply.setUserName; }
    if (reply.setPetName) { state.petName = reply.setPetName; $("petNameInput").value = reply.setPetName; }
    if (reply.action) doAction(reply.action);
    if (reply.expression) pet.setExpression(reply.expression, 4.5);
    say(reply.text);
    gainXp(5, 2);
    renderMeters(); save();
    return reply;
  }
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
    state.meters.energy = Brain.clamp(state.meters.energy - 8);
    state.coins += 5;
    doAction("dance");
    say(state.pidgin ? "Play time! I even find 5 coins for ground." : "Play time. I even found 5 coins.", false);
    toast("+5 coins from playing");
    renderMeters(); save();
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
      document.querySelectorAll(".swatch").forEach(function (s) { s.classList.toggle("selected", s === b); });
      pet.play("spin"); SFX.squeak(); save();
    });
    $("furRow").appendChild(b);
  });
  $("patternToggle").checked = state.pattern;
  $("patternToggle").addEventListener("change", function () {
    state.pattern = this.checked; pet.setFur(state.fur, state.pattern); save();
  });
  document.querySelectorAll("#outfitRow .chip").forEach(function (chip) {
    chip.classList.toggle("selected", chip.getAttribute("data-outfit") === state.outfit);
    chip.addEventListener("click", function () {
      state.outfit = chip.getAttribute("data-outfit");
      pet.setOutfit(state.outfit);
      document.querySelectorAll("#outfitRow .chip").forEach(function (c) { c.classList.toggle("selected", c === chip); });
      pet.play("happy"); SFX.chime(); gainXp(3, 2); save();
    });
  });
  document.querySelectorAll("#roomRow .chip").forEach(function (chip) {
    chip.classList.toggle("selected", chip.getAttribute("data-room") === state.room);
    chip.addEventListener("click", function () {
      state.room = chip.getAttribute("data-room");
      pet.setRoom(state.room);
      document.querySelectorAll("#roomRow .chip").forEach(function (c) { c.classList.toggle("selected", c === chip); });
      pet.play("jump"); save();
    });
  });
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
    renderMeters(); save(); pet.play("wave");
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
  setTimeout(function () {
    say(greet, false);
    pet.play("wave");
  }, 450);
  window.__padi.handleChat = handleChat;
  window.__padi.voice = Voice;
  window.__padi.face = Face;
  window.__padi.playRepeatWithBuffer = function (buf) { lastBuffer = buf; $("btnReplay").hidden = false; playRepeat(); };
  window.__padi.doAction = doAction;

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
