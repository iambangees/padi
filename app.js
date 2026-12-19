/* Padi app — state, voice, chat, care systems, customise. */
(function () {
  "use strict";
  var Brain = window.PadiBrain, Icons = window.PadiIcons;
  Icons.hydrate(document);
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULTS = {
    petName: "Padi", userName: "", pidgin: false, tts: true, sound: true,
    voiceStyle: "chipmunk", fur: "orange", pattern: true, outfit: "none", room: "living",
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
  var pet = new window.PadiPet($("petCanvas"), { onPoke: onPoke });
  pet.setFur(state.fur, state.pattern);
  pet.setOutfit(state.outfit);
  pet.setRoom(state.room);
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
    bath: "splash", fall: "thud", happy: "chime", pokeBelly: "purr",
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
      var styles = { chipmunk: [1.9, 1.08], deep: [0.55, 0.92], robot: [0.9, 0.95], echo: [1.2, 1], normal: [1.15, 1] };
      var s = styles[state.voiceStyle] || styles.normal;
      u.pitch = s[0]; u.rate = s[1];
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
    "How are you?", "I am bored", "Dance", "What can you do?"];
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

  /* ---------- voice: repeat-back + commands ---------- */
  var recorder = null, recChunks = [], lastVoiceBlob = null, recording = false;
  $("btnTalk").addEventListener("click", function () {
    $("voiceCard").hidden = false;
    $("voiceCard").scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (recording) { stopRecording(); return; }
    startRecording();
  });
  document.querySelectorAll("#voiceStyles .chip").forEach(function (chip) {
    chip.classList.toggle("selected", chip.getAttribute("data-voice") === state.voiceStyle);
    chip.addEventListener("click", function () {
      state.voiceStyle = chip.getAttribute("data-voice");
      document.querySelectorAll("#voiceStyles .chip").forEach(function (c) {
        c.classList.toggle("selected", c === chip);
      });
      save();
      if (lastVoiceBlob) playRepeat(lastVoiceBlob);
    });
  });
  function setVoiceStatus(t) { $("voiceStatus").textContent = t; }
  function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setVoiceStatus("This browser cannot record audio. Typing and buttons still work fully.");
      say(state.pidgin ? "My ear no fit record for this browser. Type give me instead." :
        "I cannot record in this browser. Type to me instead.", false);
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recChunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = function (e) { if (e.data.size) recChunks.push(e.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        recording = false;
        $("btnTalk").classList.remove("recording");
        $("recDot").hidden = true;
        lastVoiceBlob = new Blob(recChunks, { type: recorder.mimeType || "audio/webm" });
        $("btnDownloadVoice").hidden = false;
        playRepeat(lastVoiceBlob);
      };
      recorder.start();
      recording = true;
      $("btnTalk").classList.add("recording");
      $("recDot").hidden = false;
      setVoiceStatus("Listening... tap Talk again to stop. Max 8 seconds.");
      pet.play("wave");
      setTimeout(function () { if (recording) stopRecording(); }, 8000);
    }).catch(function () {
      setVoiceStatus("Microphone permission was not given. Allow it to use Talk, or type instead.");
    });
  }
  function stopRecording() { if (recorder && recording) recorder.stop(); }
  function playRepeat(blob) {
    blob.arrayBuffer().then(function (buf) { return ac().decodeAudioData(buf); }).then(function (audioBuf) {
      var ctx = ac();
      var src = ctx.createBufferSource(); src.buffer = audioBuf;
      var out = ctx.createGain(); out.gain.value = 1;
      var rates = { chipmunk: 1.55, deep: 0.62, robot: 0.92, echo: 1.12, normal: 1 };
      src.playbackRate.value = rates[state.voiceStyle] || 1;
      if (state.voiceStyle === "robot") {
        var shaper = ctx.createWaveShaper();
        var curve = new Float32Array(256);
        for (var i = 0; i < 256; i++) { var x = i / 128 - 1; curve[i] = Math.tanh(3.2 * x); }
        shaper.curve = curve;
        var ring = ctx.createOscillator(); ring.frequency.value = 38;
        var ringGain = ctx.createGain(); ringGain.gain.value = 0.55;
        ring.connect(ringGain); ringGain.connect(out.gain);
        src.connect(shaper).connect(out);
        ring.start(); ring.stop(ctx.currentTime + audioBuf.duration / src.playbackRate.value + 0.2);
      } else if (state.voiceStyle === "echo") {
        var delay = ctx.createDelay(1); delay.delayTime.value = 0.24;
        var fb = ctx.createGain(); fb.gain.value = 0.42;
        var wet = ctx.createGain(); wet.gain.value = 0.5;
        src.connect(out);
        src.connect(delay); delay.connect(fb); fb.connect(delay);
        delay.connect(wet); wet.connect(out);
      } else {
        src.connect(out);
      }
      out.connect(ctx.destination);
      pet.setSpeaking(true);
      pet.play("happy");
      setVoiceStatus("That is you, " + state.petName + " style. Tap a voice to hear it another way.");
      src.onended = function () { pet.setSpeaking(false); };
      src.start();
      gainXp(6, 3);
    }).catch(function () {
      setVoiceStatus("Could not play that recording back. Try again, a little longer.");
    });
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
    var icons = { wave: "wave", jump: "jump", spin: "spin", dance: "dance",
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
  window.__padi.doAction = doAction;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
