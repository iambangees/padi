/* Padi brain — pure logic: command parsing, chat personality, pet systems.
   Works in browser (window.PadiBrain) and Node (module.exports) for tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(root);
  else root.PadiBrain = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  var Games = (root && root.PadiGames) || null;
  if (!Games && typeof module === "object" && module.exports) {
    try { Games = require("./games.js"); } catch (e) { Games = null; }
  }
  "use strict";

  var COMMANDS = [
    { action: "backflip", words: ["backflip", "back flip", "flip"] },
    { action: "sing", words: ["sing", "song", "sing for me"] },
    { action: "dance", words: ["dance", "dancing", "shaku", "gbese"] },
    { action: "wave", words: ["wave", "say hi", "greet"] },
    { action: "jump", words: ["jump", "hop"] },
    { action: "spin", words: ["spin", "twirl", "turn around"] },
    { action: "sleep", words: ["sleep", "go to bed", "nap", "rest"] },
    { action: "laugh", words: ["laugh", "giggle"] },
    { action: "eat", words: ["eat", "hungry", "food", "chop"] },
    { action: "drink", words: ["drink", "thirsty", "water"] },
    { action: "bath", words: ["bath", "shower", "wash", "baf"] },
    { action: "joke", words: ["joke", "make me laugh", "funny"] },
    { action: "hello", words: ["hello", "hi", "hey", "how far", "howfar", "good morning", "good afternoon", "good evening"] },
    { action: "fall", words: ["fall", "fall down", "faint"] },
    { action: "sad", words: ["be sad", "cry"] },
    { action: "happy", words: ["be happy", "cheer up", "smile"] },
    { action: "walk", words: ["walk around", "come here", "walk", "waka", "zoomies", "run around"] }
  ];

  function normalize(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim();
  }

  function parseCommand(text) {
    var t = " " + normalize(text) + " ";
    if (!t.trim()) return null;
    // longest phrase wins so "make me laugh" beats "laugh"
    var best = null;
    COMMANDS.forEach(function (c) {
      c.words.forEach(function (w) {
        if (t.indexOf(" " + w + " ") !== -1 || t.indexOf(" " + w) !== -1) {
          if (!best || w.length > best.len) best = { action: c.action, len: w.length, matched: w };
        }
      });
    });
    return best ? best.action : null;
  }

  var JOKES = [
    "Why did the cat sit on the computer? To keep an eye on the mouse.",
    "What do you call a fish with no eyes? A fsh.",
    "Why did the bicycle fall over? It was two-tired.",
    "What did one wall say to the other? I will meet you at the corner.",
    "Why do cows have hooves instead of feet? Because they lactose.",
    "What do you call cheese that is not yours? Nacho cheese.",
    "Why did the scarecrow win an award? He was outstanding in his field.",
    "What do you call a cat who loves bowling? An alley cat.",
    "Why did the maths book look sad? It had too many problems.",
    "What did the ocean say to the beach? Nothing, it just waved."
  ];
  var JOKES_PIDGIN = [
    "Why cat siddon for computer? Na to watch the mouse, no be so?",
    "Wetin you call fish wey no get eye? Fsh. No laugh too much o.",
    "Why bicycle fall? E don tire, two-tired sef.",
    "Wetin one wall tell another wall? We go meet for corner.",
    "Why cow no get leg like human? Because e lactose. I try abi?",
    "Why maths book dey sad? Problem too plenty for inside am.",
    "Wetin ocean tell beach? E no talk, e just wave hand.",
    "Why scarecrow collect award? Na because e stand out for field.",
    "Wetin you call cat wey sabi bowl? Alley cat. No vex, na joke."
  ];
  var RIDDLES = [
    { q: "I have keys but open no locks. What am I?", a: "A piano.",
      keys: ["piano", "keyboard"], hint: "You play music on me." },
    { q: "The more of me you take, the more you leave behind. What am I?", a: "Footsteps.",
      keys: ["footstep", "steps"], hint: "Look behind you when you walk." },
    { q: "I speak without a mouth and hear without ears. What am I?", a: "An echo.",
      keys: ["echo"], hint: "Shout in a big empty hall and I answer." },
    { q: "I am tall when I am young and short when I am old. What am I?", a: "A candle.",
      keys: ["candle"], hint: "I melt while I give you light." },
    { q: "What has a face and two hands but no arms or legs?", a: "A clock.",
      keys: ["clock", "watch"], hint: "I tell you when it is snack time." },
    { q: "The wetter I get, the more I dry. What am I?", a: "A towel.",
      keys: ["towel"], hint: "You use me after a bath." }
  ];
  var RIDDLES_PIDGIN = [
    { q: "I get key but I no fit open lock. Wetin I be?", a: "Na piano.",
      keys: ["piano"], hint: "Na music dem dey play for my body." },
    { q: "The more you take me, the more I remain for back. Wetin I be?", a: "Na footsteps.",
      keys: ["footstep", "steps", "step"], hint: "Look back when you dey waka." },
    { q: "I dey talk but I no get mouth, I dey hear but I no get ear. Wetin I be?", a: "Na echo.",
      keys: ["echo"], hint: "Shout for empty hall, I go answer you." },
    { q: "When I young I tall, when I old I short. Wetin I be?", a: "Na candle.",
      keys: ["candle"], hint: "I dey melt as I dey give light." },
    { q: "I get face and two hands, but I no get leg. Wetin I be?", a: "Na clock.",
      keys: ["clock", "watch"], hint: "Na me dey tell you snack time." }
  ];
  var FACTS = [
    "Cats sleep about 70 percent of their lives. I am trying to beat that record.",
    "A group of cats is called a clowder. A group of padis is called a party.",
    "Your nose can remember 50,000 scents. Mine mostly remembers snacks.",
    "Honey never spoils. Archaeologists found 3,000-year-old honey that was still good.",
    "Octopuses have three hearts. I have one, and it is full of snacks.",
    "Sea otters hold hands when they sleep so they do not drift apart.",
    "Bananas are berries, but strawberries are not. Science is funny like that.",
    "A day on Venus is longer than a year on Venus."
  ];
  var FACTS_PIDGIN = [
    "Cat dey sleep reach 70 percent of e life. I dey try break that record.",
    "Group of cats na clowder dem dey call am. Group of padis na party.",
    "Your nose fit remember 50,000 smell. My own mostly na snack e remember.",
    "Honey no dey spoil. Dem find 3,000-year-old honey, e still good.",
    "Octopus get three hearts. I get one, and na snack full am.",
    "Sea otter dey hold hand when dem sleep make water no carry dem go.",
    "Banana na berry, but strawberry no be berry. Science get wahala small.",
    "One day for Venus long pass one year for Venus. Imagine am."
  ];
  var STORIES = [
    "Once there was a small cat who met a big dog. The cat did not run. It did a backflip. The dog was so shocked it started clapping. From that day, the cat was the champion of the street. The end.",
    "One rainy evening, a small cat found a lost chick under a leaf. He carried it home on his head like a tiny hat. The chick grew up thinking cats were umbrellas. The end.",
    "A cat once challenged the moon to a staring contest. The moon blinked first behind a cloud. The cat still tells everybody he won. The end."
  ];
  var STORIES_PIDGIN = [
    "One day, one small cat see big dog for street. Cat no run — e do backflip. Dog shock, begin clap. From that day, na cat be area champion. The end.",
    "One evening wey rain dey fall, small cat see lost chick under leaf. E carry am for head like small cap reach house. Till today chick think say cat na umbrella. The end.",
    "Cat once challenge moon for staring contest. Moon blink first hide for cloud back. Cat still dey tell everybody say na e win. The end."
  ];
  var PROVERBS = [
    { en: "Small small, the bird builds its nest.", pidgin: "Small small, na so bird dey build e nest.",
      meaning: "Little steps every day still finish big work." },
    { en: "The person who asks questions does not lose the road.", pidgin: "Who ask question no dey miss road.",
      meaning: "Asking is how you find your way, not a shame." },
    { en: "When the root is deep, there is no reason to fear the wind.", pidgin: "If root deep well well, wind no fit fear you.",
      meaning: "Strong foundations carry you through hard days." },
    { en: "A single bracelet does not jingle.", pidgin: "One bangle no dey make sound alone.",
      meaning: "We shine better together than alone." },
    { en: "The river that forgets its source will dry up.", pidgin: "River wey forget where e come from go dry.",
      meaning: "Remember where you started and who helped you." },
    { en: "Patience is a tree with bitter roots but sweet fruit.", pidgin: "Patience na tree: root bitter, but fruit sweet.",
      meaning: "Waiting is hard, but what it brings is sweet." },
    { en: "Even the lion protects itself from flies.", pidgin: "Even lion dey protect e self from fly.",
      meaning: "Strong people still take small problems seriously." },
    { en: "What an old person sees sitting, a young person may not see standing.", pidgin: "Wetin elder see siddon, young person fit no see am stand.",
      meaning: "Experience sees far. Listen small." }
  ];
  /* Pidgin phrase teacher + dictionary (Day 5). */
  var PIDGIN_PHRASES = [
    { phrase: "How far?", meaning: "How are you? / What is happening?",
      example: "How far, my person? Longest time." },
    { phrase: "No wahala", meaning: "No problem, it is fine.",
      example: "You late small? No wahala, I dey here." },
    { phrase: "Abeg", meaning: "Please.",
      example: "Abeg, feed me small fish." },
    { phrase: "I dey kampe", meaning: "I am doing very well, solid.",
      example: "How body? I dey kampe!" },
    { phrase: "Make we go", meaning: "Let us go.",
      example: "Game don ready, make we go." },
    { phrase: "Wetin dey happen?", meaning: "What is happening?",
      example: "Wetin dey happen for area today?" },
    { phrase: "You too sabi", meaning: "You really know your stuff.",
      example: "You finish the game quick, you too sabi." },
    { phrase: "Belle dey talk", meaning: "I am hungry (my belly is talking).",
      example: "Belle dey talk o, chop time don reach." },
    { phrase: "Na so e be", meaning: "That is how it is.",
      example: "Rain fall, match cancel. Na so e be." },
    { phrase: "Oya now", meaning: "Okay then, let us start.",
      example: "Oya now, show me your best dance." },
    { phrase: "I no fit shout", meaning: "I cannot complain / I am content.",
      example: "Belly full, energy full. I no fit shout." },
    { phrase: "Sharp sharp", meaning: "Quickly, right away.",
      example: "Bring the fish sharp sharp, abeg." }
  ];
  var PIDGIN_WORDS = {
    sabi: "to know, or to know how to do something well",
    vex: "to be angry, or to annoy someone",
    chop: "to eat, or food itself",
    waka: "to walk, or to go out and about",
    abeg: "please",
    wetin: "what",
    dey: "is, are, or am — it shows something is happening",
    na: "it is / that is the one",
    fit: "can, to be able to",
    oya: "okay then, let us go",
    sha: "anyway, sha adds a small shrug",
    sef: "even, or self — it adds emphasis",
    abi: "right? is it not so?",
    jare: "a friendly please / come on",
    yarn: "to talk, to chat",
    belle: "belly, stomach",
    commot: "to leave, or to take something out",
    siddon: "to sit down",
    kampe: "solid, doing very well",
    gbese: "a dance move — and a call to dance",
    oshe: "thank you",
    wahala: "trouble, problem",
    padi: "friend, buddy — like me",
    sharp: "quick, or smart",
    gist: "news, story, the latest talk",
    area: "the neighbourhood, your side of town"
  };

  function pick(arr, seed) {
    var i = typeof seed === "number" ? Math.abs(Math.floor(seed)) % arr.length
      : Math.floor(Math.random() * arr.length);
    return arr[i];
  }
  /* Pick, but never the same text twice in a row when there is a choice. */
  function pickDifferent(arr, seed, avoidText) {
    var first = pick(arr, seed);
    if (!avoidText || arr.length < 2) return first;
    var textOf = function (x) { return typeof x === "string" ? x : (x.q || x.phrase || x.en || ""); };
    if (textOf(first) !== avoidText) return first;
    var i = arr.indexOf(first);
    return arr[(i + 1) % arr.length];
  }

  /* ---- Pidgin detection (Day 5): yarn Pidgin, Padi answers Pidgin,
     even when the toggle is off. Weighted lexicon, threshold 2. ---- */
  var PIDGIN_SIGNALS = [
    ["how far", 2], ["wetin", 2], ["abeg", 2], ["no wahala", 2],
    ["make we", 2], ["i dey", 2], ["you dey", 2], ["e dey", 2],
    ["na so", 2], ["how body", 2], ["no be", 2], ["i wan", 2],
    ["belle", 2], ["kampe", 2], ["siddon", 2], ["commot", 2],
    ["gbese", 2], ["oshe", 2], ["jare", 2], ["wahala", 2],
    ["chop", 1], ["waka", 1], ["vex", 1], ["sabi", 1], ["oya", 1],
    ["sha", 1], ["sef", 1], ["abi", 1], ["yarn", 1], ["gist", 1],
    ["dey", 1], ["na", 1], ["fit", 1], ["padi", 1], ["nepa", 1],
    ["don", 1], ["wan", 1], ["no light", 1]
  ];
  function detectPidgin(text) {
    var t = " " + normalize(text) + " ";
    var score = 0, hits = [];
    PIDGIN_SIGNALS.forEach(function (pair) {
      if (t.indexOf(" " + pair[0] + " ") !== -1) { score += pair[1]; hits.push(pair[0]); }
    });
    return { score: score, isPidgin: score >= 2, hits: hits };
  }

  /* ---- Memory (Day 5): facts Padi learns, recalls and can forget.
     Pure data — app.js persists it in localStorage, nothing leaves
     the device. Slots + free notes ("remember that ..."). ---- */
  var MEMORY_SLOTS = [
    { key: "favouriteFood", label: "Favourite food", icon: "fish" },
    { key: "favouriteColour", label: "Favourite colour", icon: "palette" },
    { key: "favouriteGame", label: "Favourite game", icon: "gamepad" },
    { key: "favouriteSong", label: "Favourite song", icon: "music" },
    { key: "city", label: "Lives in", icon: "pin" },
    { key: "hobby", label: "Likes", icon: "sparkle" },
    { key: "birthday", label: "Birthday", icon: "cake" },
    { key: "bestFriend", label: "Best friend", icon: "users" },
    { key: "dream", label: "Dream", icon: "star" }
  ];
  function cleanValue(v, max) {
    var s = String(v || "").replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();
    s = s.split(/\s+(?:and then|because|please|abeg|sha)\b/i)[0].trim();
    if (s.length > (max || 48)) s = s.slice(0, max || 48).trim();
    return s;
  }
  function titleCase(s) {
    return s.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }
  function normaliseMemory(raw) {
    var out = { notes: [] };
    if (raw && typeof raw === "object") {
      MEMORY_SLOTS.forEach(function (slot) {
        var v = cleanValue(raw[slot.key]);
        if (v) out[slot.key] = v;
      });
      if (Array.isArray(raw.notes)) {
        raw.notes.forEach(function (n) {
          var v = cleanValue(n, 90);
          if (v && out.notes.length < 8 && out.notes.indexOf(v) === -1) out.notes.push(v);
        });
      }
    }
    return out;
  }
  function memoryList(memory) {
    var mem = normaliseMemory(memory), out = [];
    MEMORY_SLOTS.forEach(function (slot) {
      if (mem[slot.key]) out.push({ key: slot.key, label: slot.label,
        icon: slot.icon, value: mem[slot.key] });
    });
    mem.notes.forEach(function (n, i) {
      out.push({ key: "note:" + i, label: "Note", icon: "book", value: n });
    });
    return out;
  }
  /* update: {remember:{key,value}} | {note:"..."} | {forget:key|"notes"|"all"|"note:N"} */
  function applyMemory(memory, update) {
    var mem = normaliseMemory(memory);
    if (!update) return mem;
    if (update.forget === "all") return { notes: [] };
    if (update.forget === "notes") mem.notes = [];
    else if (typeof update.forget === "string" && update.forget.indexOf("note:") === 0) {
      var idx = parseInt(update.forget.slice(5), 10);
      if (idx >= 0 && idx < mem.notes.length) mem.notes.splice(idx, 1);
    } else if (update.forget) delete mem[update.forget];
    if (update.remember && update.remember.key) {
      var v = cleanValue(update.remember.value);
      if (v) mem[update.remember.key] = v;
    }
    if (update.note) {
      var n = cleanValue(update.note, 90);
      if (n && mem.notes.indexOf(n) === -1) {
        mem.notes.push(n);
        while (mem.notes.length > 8) mem.notes.shift();
      }
    }
    return mem;
  }
  /* One remembered fact as a greeting callback, or "". */
  function memoryCallback(memory, pidgin, seed) {
    var mem = normaliseMemory(memory), bits = [];
    if (mem.favouriteFood) bits.push(pidgin
      ? "I still remember say na " + mem.favouriteFood + " be your favourite food."
      : "I still remember your favourite food is " + mem.favouriteFood + ".");
    if (mem.hobby) bits.push(pidgin
      ? "You still dey enjoy " + mem.hobby + "? Tell me how e dey go."
      : "Still enjoying " + mem.hobby + "? Tell me how it is going.");
    if (mem.city) bits.push(pidgin
      ? "How " + mem.city + " dey today?"
      : "How is " + mem.city + " today?");
    if (mem.favouriteGame) bits.push(pidgin
      ? "We fit play " + mem.favouriteGame + " later, your favourite."
      : "We could play " + mem.favouriteGame + " later, your favourite.");
    return bits.length ? pick(bits, seed) : "";
  }

  function greetingForHour(hour, pidgin, userName) {
    var name = userName ? " " + userName : "";
    if (pidgin) {
      if (hour < 12) return "Good morning" + name + "! How body? I don wake, I ready play.";
      if (hour < 17) return "Good afternoon" + name + "! How far na? Wetin we dey do today?";
      if (hour < 21) return "Good evening" + name + "! Day don almost finish, make we chill small.";
      return "Night don reach" + name + ". I dey sleepy small, but I still dey here for you.";
    }
    if (hour < 12) return "Good morning" + name + "! I slept like a champion. What are we doing today?";
    if (hour < 17) return "Good afternoon" + name + "! Perfect time for a trick, or a snack. Or both.";
    if (hour < 21) return "Good evening" + name + "! Tell me about your day.";
    return "It is getting late" + name + ". I am a little sleepy, but I am still here for you.";
  }

  function moodOf(meters) {
    var avg = (meters.hunger + meters.happiness + meters.energy) / 3;
    if (meters.energy < 25) return "sleepy";
    if (meters.hunger < 25) return "hungry";
    if (avg >= 75) return "great";
    if (avg >= 50) return "good";
    if (avg >= 30) return "okay";
    return "low";
  }

  /* Facial expressions (Day 3): chat can ask for a face directly. */
  var FACE_WORDS = [
    ["joyful", ["joyful", "very happy", "big smile"]],
    ["love", ["in love", "love face", "heart eyes"]],
    ["surprised", ["surprised", "surprise me", "shock face", "shocked"]],
    ["curious", ["curious", "curious face"]],
    ["playful", ["playful", "wink", "tongue out", "silly face"]],
    ["shy", ["shy", "blush"]],
    ["proud", ["proud", "champion face"]],
    ["content", ["content", "calm face", "relaxed face"]],
    ["sleepy", ["sleepy face", "look sleepy"]],
    ["sad", ["sad face", "look sad"]],
    ["worried", ["worried", "worry face"]],
    ["grumpy", ["grumpy", "vex face", "angry face", "look angry"]]
  ];
  var FACE_IDS = ["joyful", "love", "surprised", "curious", "playful",
    "shy", "proud", "content", "sleepy", "sad", "worried", "grumpy"];
  function parseExpression(text) {
    var t = " " + normalize(text) + " ";
    if (/make a face|show me a face|funny face|any face/.test(t)) return "any";
    var best = null;
    FACE_WORDS.forEach(function (pair) {
      pair[1].forEach(function (w) {
        if (t.indexOf(" " + w + " ") !== -1 || t.indexOf(" " + w) !== -1) {
          if (!best || w.length > best.len) best = { id: pair[0], len: w.length };
        }
      });
    });
    return best ? best.id : null;
  }

  /* ctx: {petName,userName,pidgin,meters,hour,seed,memory,pending,
           lastIntent,lastAction,lastPickText,level,room,timeLabel,dateLabel}
     returns {text, action?, expression?, intent?, pickText?, pending?,
              remember?, note?, forget?, setUserName?, setPetName?,
              setPidgin?, game?} */
  function chatReply(input, ctx) {
    ctx = ctx || {};
    var raw = String(input || "");
    var t = normalize(raw);
    var seed = ctx.seed;
    var memory = normaliseMemory(ctx.memory);
    /* Yarn Pidgin and Padi answers in Pidgin, toggle or no toggle. */
    var pidgin = !!ctx.pidgin || detectPidgin(raw).isPidgin;
    var pet = ctx.petName || "Padi";
    var user = ctx.userName || "";
    var mood = moodOf(ctx.meters || { hunger: 70, happiness: 70, energy: 70 });

    function jokeReply() {
      var j = pickDifferent(pidgin ? JOKES_PIDGIN : JOKES, seed, ctx.lastPickText);
      return { text: j, action: "laugh", expression: "joyful", intent: "joke", pickText: j };
    }
    function factReply() {
      var f = pickDifferent(pidgin ? FACTS_PIDGIN : FACTS, seed, ctx.lastPickText);
      return { text: f, action: "wave", expression: "curious", intent: "fact", pickText: f };
    }
    function storyReply() {
      var s = pickDifferent(pidgin ? STORIES_PIDGIN : STORIES, seed, ctx.lastPickText);
      return { text: s, action: "backflip", expression: "playful", intent: "story", pickText: s };
    }
    function proverbReply() {
      var p = pickDifferent(PROVERBS, seed, ctx.lastPickText);
      return { text: (pidgin ? p.pidgin : p.en) + " " +
                (pidgin ? "Meaning be say: " : "It means: ") + p.meaning,
               action: "wave", expression: "content", intent: "proverb", pickText: p.en };
    }
    function riddleReply() {
      var list = pidgin ? RIDDLES_PIDGIN : RIDDLES;
      var r = pickDifferent(list, seed, ctx.lastPickText);
      return { text: r.q + (pidgin ? " Guess am! If e hard, ask me for hint."
                                    : " Take a guess. Ask for a hint if you need one."),
               action: "spin", expression: "curious", intent: "riddle", pickText: r.q,
               pending: { type: "riddle", q: r.q, a: r.a, keys: r.keys, hint: r.hint, tries: 0 } };
    }
    function pidginLessonReply() {
      var p = pickDifferent(PIDGIN_PHRASES, seed, ctx.lastPickText);
      return { text: (pidgin ? "Pidgin lesson: " : "Pidgin lesson: ") +
                "\"" + p.phrase + "\" — " + p.meaning +
                " Example: \"" + p.example + "\"" +
                (pidgin ? " Say another one make I teach you more."
                        : " Say \"another one\" and I will teach you more."),
               action: "wave", expression: "proud", intent: "pidgin", pickText: p.phrase };
    }
    function quizReply() {
      var p = pickDifferent(PIDGIN_PHRASES, seed, ctx.lastPickText);
      return { text: "Pidgin quiz! Wetin \"" + p.phrase + "\" mean for English? Guess am.",
               action: "jump", expression: "playful", intent: "quiz", pickText: p.phrase,
               pending: { type: "quiz", phrase: p.phrase, meaning: p.meaning,
                          keys: normalize(p.meaning).split(" ").filter(function (w) {
                            return w.length > 3 && ["what", "your", "with", "that", "this"].indexOf(w) === -1;
                          }), tries: 0 } };
    }
    function memorySummary() {
      var list = memoryList(memory), bits = [];
      if (user) bits.push(pidgin ? "your name na " + user : "your name is " + user);
      list.forEach(function (item) {
        if (item.key.indexOf("note:") === 0) bits.push("\"" + item.value + "\"");
        else if (item.key === "city")
          bits.push(pidgin ? "na " + item.value + " you dey live"
                           : "you live in " + item.value);
        else if (item.key === "hobby")
          bits.push(pidgin ? "you like " + item.value : "you like " + item.value);
        else bits.push(item.label.toLowerCase() + (pidgin ? " na " : " is ") + item.value);
      });
      if (!bits.length)
        return { text: pidgin
          ? "I never learn anything about you yet o. Teach me: tell me your name, your favourite food, or where you dey live. I go remember am."
          : "I have not learned anything about you yet. Teach me: tell me your name, your favourite food, or where you live, and I will remember it.",
          action: "wave", expression: "curious", intent: "memory" };
      return { text: (pidgin ? "Na wetin I remember be this: " : "Here is what I remember: ") +
                bits.join("; ") + "." +
                (pidgin ? " You fit tell me make I forget anything, anytime."
                        : " You can tell me to forget anything, any time."),
               action: "wave", expression: "proud", intent: "memory" };
    }
    function rememberSlot(key, label, value, title) {
      var v = cleanValue(value);
      if (!v || /^(you|padi|me|it|that)$/i.test(v)) return null;
      if (title) v = titleCase(v.toLowerCase());
      var before = memory[key];
      var update = {}; update[key] = v;
      var line;
      if (before && before.toLowerCase() !== v.toLowerCase())
        line = pidgin ? "Updated! Before na " + before + ", now na " + v + " be your " + label + ". I don save am."
                      : "Updated. Your " + label + " was " + before + ", now it is " + v + ". Saved.";
      else
        line = pidgin ? "Correct, I don save am: your " + label + " na " + v + ". Ask me anytime, I go remember."
                      : "Saved. Your " + label + " is " + v + ". Ask me any time and I will remember.";
      return { text: line, remember: { key: key, value: v },
               action: "jump", expression: "joyful", intent: "memory" };
    }

    /* ---- pending riddle / quiz answer ---- */
    if (ctx.pending && t) {
      var p = ctx.pending;
      var isNewAsk = /^(tell|show|give|play|do|sing|dance|teach|quiz|another|what can|help)\b/.test(t) ||
                     /joke|riddle|proverb|backflip|game/.test(t);
      if (/i don'?t know|i no know|no idea|tell me the answer|give up|wetin be the answer/.test(t)) {
        return { text: p.type === "quiz"
            ? "\"" + p.phrase + "\" mean: " + p.meaning + " No wahala, next one go easy."
            : (pidgin ? "The answer na: " : "The answer is: ") + p.a +
              (pidgin ? " You try well well." : " Good try though."),
          action: "wave", expression: "content", intent: p.type, pending: null };
      }
      if (/hint|clue|help me guess/.test(t) && p.hint) {
        return { text: (pidgin ? "Hint: " : "Hint: ") + p.hint,
                 action: null, expression: "curious", intent: p.type, pending: p };
      }
      if (!isNewAsk && t.split(" ").length <= 8) {
        var hit = (p.keys || []).some(function (k) {
          return (" " + t + " ").indexOf(" " + k) !== -1 || t.indexOf(k) !== -1;
        });
        if (hit) {
          return { text: p.type === "quiz"
              ? "Correct! \"" + p.phrase + "\" mean: " + p.meaning + " You too sabi!"
              : (pidgin ? "Correct! Na " + p.a.replace(/^Na /, "") + " You too sabi!"
                        : "Correct. " + p.a + " You are sharp."),
            action: "jump", expression: "proud", intent: p.type, pending: null };
        }
        var tries = (p.tries || 0) + 1;
        if (tries >= 2) {
          return { text: p.type === "quiz"
              ? "No be that one. \"" + p.phrase + "\" mean: " + p.meaning + " We go try another one later."
              : (pidgin ? "No be that one. The answer na: " : "Not quite. The answer is: ") + p.a,
            action: "wave", expression: "content", intent: p.type, pending: null };
        }
        var next = {}; for (var k2 in p) next[k2] = p[k2]; next.tries = tries;
        return { text: pidgin ? "No be that one o. Try again, or ask me for hint."
                              : "Not that one. Try again, or ask for a hint.",
                 action: null, expression: "playful", intent: p.type, pending: next };
      }
      /* a fresh ask abandons the pending question */
    }

    /* ---- language switch, Pidgin teacher + dictionary ---- */
    if (/speak english|talk english|english mode|stop pidgin|no more pidgin/.test(t))
      return { text: "English mode, then. Hello again, " + (user || "my person") + ".",
               setPidgin: false, action: "wave", expression: "content", intent: "language" };
    if (/speak pidgin|talk pidgin|pidgin mode|switch to pidgin|yarn pidgin/.test(t))
      return { text: "Na Pidgin mode be this. How far na! Yarn give me, I dey hear you.",
               setPidgin: true, action: "dance", expression: "joyful", intent: "language" };
    if (/teach me pidgin|pidgin lesson|learn pidgin|pidgin phrase/.test(t)) return pidginLessonReply();
    if (/quiz me|pidgin quiz|test my pidgin/.test(t)) return quizReply();
    var dictM = t.match(/(?:wetin|what) (?:does |be )?([a-z]+) mean/) ||
                t.match(/meaning of ([a-z]+)/) || t.match(/wetin mean ([a-z]+)/);
    if (dictM) {
      var word = dictM[1];
      if (PIDGIN_WORDS[word])
        return { text: "\"" + word + "\" for Pidgin mean: " + PIDGIN_WORDS[word] + ".",
                 action: "wave", expression: "curious", intent: "pidgin", pickText: word };
      return { text: pidgin
          ? "That word no dey my small dictionary yet o. Ask me make I teach you Pidgin instead."
          : "That word is not in my small dictionary yet. Ask me to teach you Pidgin instead.",
        action: null, expression: "curious", intent: "pidgin" };
    }
    if (/proverb|wise saying|wisdom/.test(t)) return proverbReply();

    /* ---- forget ---- */
    if (/forget everything|forget all|clear (your )?memory|wipe (your )?memory/.test(t))
      return { text: pidgin ? "Done. I don forget everything wey I learn about you. Fresh start, my person."
                            : "Done. I have forgotten everything I learned about you. Fresh start.",
               forget: "all", action: "wave", expression: "content", intent: "memory" };
    var forgetM = t.match(/forget (?:my )?(favourite|favorite)? ?(food|colour|color|game|song|city|town|hobby|birthday|best friend|dream|notes?|name)/);
    if (forgetM) {
      var slotByWord = { food: "favouriteFood", colour: "favouriteColour", color: "favouriteColour",
        game: "favouriteGame", song: "favouriteSong", city: "city", town: "city",
        hobby: "hobby", birthday: "birthday", "best friend": "bestFriend",
        dream: "dream", note: "notes", notes: "notes" };
      if (forgetM[2] === "name")
        return { text: pidgin ? "Your name? Okay o, I don forget am. Wetin I go call you now?"
                              : "Your name? Okay, forgotten. What should I call you now?",
                 setUserName: "", action: "wave", expression: "shy", intent: "memory" };
      return { text: pidgin ? "Done, I don forget am. E no dey my memory again."
                            : "Done, forgotten. It is out of my memory.",
               forget: slotByWord[forgetM[2]], action: "wave",
               expression: "content", intent: "memory" };
    }

    /* ---- recall ---- */
    if (/what do you remember|wetin you remember|show (me )?your memory|your memory|do you remember me|you remember me/.test(t))
      return memorySummary();
    var recallM = t.match(/(?:what is|what'?s|wetin be|do you remember) my (?:favourite|favorite) (food|colour|color|game|song)/) ||
                  t.match(/my (?:favourite|favorite) (food|colour|color|game|song)\?*$/);
    if (recallM) {
      var rKey = { food: "favouriteFood", colour: "favouriteColour", color: "favouriteColour",
                   game: "favouriteGame", song: "favouriteSong" }[recallM[1]];
      var rLabel = "favourite " + (recallM[1] === "color" ? "colour" : recallM[1]);
      if (memory[rKey])
        return { text: pidgin ? "Na " + memory[rKey] + " be your " + rLabel + ". I no forget o."
                              : "Your " + rLabel + " is " + memory[rKey] + ". I remember.",
                 action: "wave", expression: "proud", intent: "memory" };
      return { text: pidgin ? "You never tell me your " + rLabel + " yet. Tell me, I go save am."
                            : "You have not told me your " + rLabel + " yet. Tell me and I will save it.",
               action: null, expression: "curious", intent: "memory" };
    }
    if (/where do i live|where i dey live|where am i from|which (city|town) i dey/.test(t)) {
      if (memory.city)
        return { text: pidgin ? "Na " + memory.city + " you dey live. I remember well well."
                              : "You live in " + memory.city + ". I remember.",
                 action: "wave", expression: "proud", intent: "memory" };
      return { text: pidgin ? "You never tell me where you dey live. Tell me your city, I go remember."
                            : "You have not told me where you live. Tell me your city and I will remember.",
               action: null, expression: "curious", intent: "memory" };
    }
    if (/when is my birthday|wetin be my birthday|my birthday\?*$/.test(t)) {
      if (memory.birthday)
        return { text: pidgin ? "Your birthday na " + memory.birthday + ". I go dey ready celebrate you."
                              : "Your birthday is " + memory.birthday + ". I will be ready to celebrate you.",
                 action: "jump", expression: "joyful", intent: "memory" };
      return { text: pidgin ? "You never tell me your birthday. Tell me, make I no miss am."
                            : "You have not told me your birthday yet. Tell me so I do not miss it.",
               action: null, expression: "curious", intent: "memory" };
    }
    if (/who is my best friend|wetin be my best friend/.test(t)) {
      if (memory.bestFriend)
        return { text: pidgin ? "Na " + memory.bestFriend + " be your best friend. After me sha."
                              : "Your best friend is " + memory.bestFriend + ". After me, of course.",
                 action: "wave", expression: "love", intent: "memory" };
      return { text: pidgin ? "Apart from me? You never tell me. Who be your best friend?"
                            : "Apart from me? You have not told me yet. Who is your best friend?",
               action: null, expression: "curious", intent: "memory" };
    }
    if (/what is my name|wetin be my name|do you know my name/.test(t)) {
      if (user)
        return { text: pidgin ? "Na " + user + " be your name. How I go forget my person?"
                              : "Your name is " + user + ". How could I forget my person?",
                 action: "wave", expression: "love", intent: "memory" };
      return { text: pidgin ? "You never tell me your name yet o. Wetin be your name?"
                            : "You have not told me your name yet. What is it?",
               action: null, expression: "curious", intent: "memory" };
    }

    /* ---- learn: free note ---- */
    var noteM = raw.match(/remember (?:that|say)\s+(.+)/i) ||
                raw.match(/remember:\s*(.+)/i) ||
                raw.match(/no forget say\s+(.+)/i) ||
                raw.match(/don'?t forget (?:that\s+)?(.+)/i);
    if (noteM) {
      var note = cleanValue(noteM[1], 90);
      if (note)
        return { text: pidgin ? "Saved for my memory: \"" + note + "\". Ask me wetin I remember, I go show you."
                              : "Saved to my memory: \"" + note + "\". Ask what I remember and I will show you.",
                 note: note, action: "wave", expression: "proud", intent: "memory" };
    }

    /* ---- learn: slots (English + Pidgin phrasings) ---- */
    var favM = raw.match(/my (?:favourite|favorite) (food|colour|color|game|song|drink) (?:is|na)\s+(.+)/i) ||
               raw.match(/(?:favourite|favorite) (food|colour|color|game|song) na\s+(.+)/i);
    if (favM) {
      var fKey = { food: "favouriteFood", colour: "favouriteColour", color: "favouriteColour",
                   game: "favouriteGame", song: "favouriteSong", drink: "favouriteFood" }[favM[1].toLowerCase()];
      var fLabel = "favourite " + favM[1].toLowerCase().replace("color", "colour");
      var fr = rememberSlot(fKey, fLabel, favM[2], favM[1].toLowerCase() === "song");
      if (fr) return fr;
    }
    var cityM = raw.match(/i (?:live|stay) in\s+(.+)/i) ||
                raw.match(/i dey (?:live|stay) (?:for|in)\s+(.+)/i) ||
                raw.match(/i am from\s+(.+)/i) || raw.match(/na\s+(.+?)\s+i dey(?: live)?$/i);
    if (cityM && cityM[1].trim().split(/\s+/).length <= 4) {
      var cr = rememberSlot("city", "city", cityM[1], true);
      if (cr) return cr;
    }
    var birthM = raw.match(/my birthday (?:is|na)\s+(.+)/i) ||
                 raw.match(/na\s+(.+?)\s+be my birthday/i);
    if (birthM) {
      var br = rememberSlot("birthday", "birthday", birthM[1], true);
      if (br) return br;
    }
    var friendM = raw.match(/my best friend (?:is|na)\s+(.+)/i) ||
                  raw.match(/my friend'?s name (?:is|na)\s+(.+)/i);
    if (friendM) {
      var frr = rememberSlot("bestFriend", "best friend", friendM[1], true);
      if (frr) return frr;
    }
    var dreamM = raw.match(/my dream (?:is|na)(?: to)?\s+(.+)/i) ||
                 raw.match(/i (?:want|wan) (?:to )?become\s+(?:a |an )?(.+)/i);
    if (dreamM) {
      var dr = rememberSlot("dream", "dream", dreamM[1], false);
      if (dr) return dr;
    }
    var hobbyM = raw.match(/my hobby (?:is|na)\s+(.+)/i) ||
                 raw.match(/i (?:really )?(?:like|love|enjoy)\s+(.+)/i);
    if (hobbyM) {
      var hobbyVal = cleanValue(hobbyM[1]);
      if (hobbyVal && !/^(you|padi|it|that|this|dancing|singing)$/i.test(hobbyVal) &&
          hobbyVal.split(/\s+/).length <= 5) {
        var hr = rememberSlot("hobby", "hobby", hobbyVal, false);
        if (hr) return hr;
      }
    }

    /* ---- names ---- */
    var m = t.match(/my name is ([a-z]+)/) || t.match(/call me ([a-z]+)/) ||
            t.match(/na ([a-z]+) be my name/) || t.match(/i am ([a-z]+)$/);
    if (m && ["happy","sad","hungry","tired","fine","good","okay","bored","sorry","here"].indexOf(m[1]) === -1) {
      var nm = m[1].charAt(0).toUpperCase() + m[1].slice(1);
      return { text: pidgin ? "Na " + nm + " be your name? Correct, I don save am. Nice to meet you, " + nm + "!"
                             : "Your name is " + nm + "? Saved. Nice to properly meet you, " + nm + "!",
               setUserName: nm, action: "wave", expression: "shy", intent: "memory" };
    }
    m = t.match(/your name is ([a-z]+)/) || t.match(/call you ([a-z]+)/);
    if (m) {
      var pn = m[1].charAt(0).toUpperCase() + m[1].slice(1);
      return { text: pidgin ? pn + "? I like am! From today na " + pn + " be my name."
                             : pn + "? I love it. From today, my name is " + pn + ".",
               setPetName: pn, action: "jump", expression: "joyful", intent: "memory" };
    }
    if (/what is your name|who are you|wetin be your name|who be you/.test(t))
      return { text: pidgin ? "Na " + pet + " be my name, your personal phone padi. I fit talk, sing, dance, even do backflip."
                             : "I am " + pet + ", your personal phone pet. I can talk, sing, dance and even backflip.",
               action: "wave", intent: "identity" };
    if (/are you (real|a robot|a cat|human|ai|alive)|you be (real|robot|cat)/.test(t))
      return { text: pidgin
          ? "I be small 3D cat wey dey live inside this app for your phone. No be cloud AI, na rule-based brain I get — but my love for you real well well."
          : "I am a little 3D cat who lives in this app on your phone. Not a cloud AI — my brain is rules and personality — but my affection is very real.",
        action: "wave", expression: "shy", intent: "identity" };
    if (/how old are you|wetin be your age|your age/.test(t))
      return { text: pidgin
          ? "I dey level " + (ctx.level || 1) + " now. For cat years, that one mean say I don dey grow well well. Feed me, make I level up."
          : "I am level " + (ctx.level || 1) + " now. In cat years that means I am growing up nicely. Feed me and I will level up.",
        action: "jump", expression: "proud", intent: "identity" };
    if (/where are you|where you dey/.test(t))
      return { text: pidgin
          ? "I dey my room for your phone, dey wait you. " + (ctx.room ? "Na the " + ctx.room + " room be this." : "Come play with me small.")
          : "Right here in my room on your phone, waiting for you." + (ctx.room ? " This is the " + ctx.room + " room." : ""),
        action: "wave", expression: "content", intent: "identity" };
    if (/your favourite (food|colour|color|game|song)|wetin be your favourite/.test(t)) {
      var mine = { food: pidgin ? "grilled fish, with suya close second" : "grilled fish, with suya a close second",
                   colour: pidgin ? "orange, like my fur" : "orange, like my fur",
                   color: pidgin ? "orange, like my fur" : "orange, like my fur",
                   game: pidgin ? "Treat Catch, because fish dey fall from sky" : "Treat Catch, because fish falls from the sky",
                   song: pidgin ? "any song wey get dance inside" : "any song with a dance in it" };
      var which = (t.match(/favourite (food|colour|color|game|song)/) || [])[1] || "food";
      return { text: (pidgin ? "My favourite " + which + " na " : "My favourite " + which + " is ") +
                mine[which] + "." +
                (memory.favouriteFood && which === "food"
                  ? (pidgin ? " Your own na " + memory.favouriteFood + ", I remember."
                            : " Yours is " + memory.favouriteFood + ", I remember.") : ""),
               action: "wave", expression: "joyful", intent: "identity" };
    }
    if (/what time|wetin be the time|the time/.test(t) && ctx.timeLabel)
      return { text: pidgin ? "Na " + ctx.timeLabel + " be the time. " + greetingForHour(typeof ctx.hour === "number" ? ctx.hour : 12, true, user)
                            : "It is " + ctx.timeLabel + ". " + greetingForHour(typeof ctx.hour === "number" ? ctx.hour : 12, false, user),
               action: "wave", intent: "time" };
    if (/what day|which day|today'?s date|wetin be today/.test(t) && ctx.dateLabel)
      return { text: pidgin ? "Today na " + ctx.dateLabel + ". Correct day to play with me."
                            : "Today is " + ctx.dateLabel + ". A fine day to play with me.",
               action: "wave", intent: "time" };

    /* ---- how are you / how is the user ---- */
    if (/how are you|how body|how you dey|how far|wetin dey happen|how market|how work|how school/.test(t)) {
      var moodText = {
        great: pidgin ? "I dey kampe! Belly full, energy full, happiness full." : "I feel great. Full belly, full energy, full happiness.",
        good: pidgin ? "I dey alright o. Small play go make am perfect." : "I am doing well. A little play would make it perfect.",
        okay: pidgin ? "I dey manage. Snack or small dance go help." : "I am okay. A snack or a little dance would help.",
        hungry: pidgin ? "My belle dey talk o. Abeg, feed me small." : "Honestly? Hungry. My belly is talking. Feed me, please.",
        sleepy: pidgin ? "Sleep dey catch me. Make I rest small, then we go play." : "Sleepy. Let me rest a little, then we play properly.",
        low: pidgin ? "I no too dey okay. Food, play and rest — I need all of dem." : "Not my best. I need food, play and rest."
      }[mood];
      var askBack = user ? (pidgin ? " And you, " + user + ", how body?" : " And you, " + user + ", how are you?")
                         : (pidgin ? " And you, how body?" : " And you, how are you?");
      return { text: moodText + askBack, action: mood === "great" ? "jump" : null,
        expression: { great: "joyful", good: "content", okay: "curious", hungry: "worried", sleepy: "sleepy", low: "sad" }[mood],
        intent: "mood" };
    }
    if (/i am (so )?(happy|excited|great|fine|good|okay)|i dey happy|i happy|good news/.test(t))
      return { text: pidgin ? "Yes o! Your happiness dey sweet me. Make we celebrate with small dance."
                            : "Yes. Your happiness makes me happy. Let us celebrate with a little dance.",
               action: "dance", expression: "joyful", intent: "feeling" };
    if (/i (am|'m) (so )?(sad|down|depressed|lonely)|i dey sad|bad day|i feel (sad|low|lonely)|stress|i dey stress/.test(t))
      return { text: pidgin
          ? "Sorry o, " + (user || "my person") + ". Come, make I dance small for you, e go better. I dey here." +
            (memory.hobby ? " Later we fit talk about " + memory.hobby + ", your favourite thing." : "")
          : "I am sorry, " + (user || "my person") + ". Come here. Let me dance a little for you. I am right here." +
            (memory.hobby ? " Later we can talk about " + memory.hobby + ", your favourite thing." : ""),
        action: "dance", expression: "worried", intent: "feeling" };
    if (/i (am|'m) (so )?(tired|sleepy)|i dey tired|sleep dey catch me/.test(t))
      return { text: pidgin ? "Rest small, abeg. I go keep quiet for here. When you wake, we go play."
                            : "Rest a little, please. I will keep quiet here. When you wake, we play.",
               action: "sleep", expression: "sleepy", intent: "feeling" };
    if (/i (am|'m) (so )?hungry|i wan chop|belle dey (pain|talk)|i never chop/.test(t))
      return { text: pidgin
          ? "Belle dey talk? Chop something sharp sharp. " +
            (memory.favouriteFood ? "Your favourite na " + memory.favouriteFood + " abi? Start with that one."
                                  : "Jollof or suya go settle am.")
          : "Hungry? Eat something soon. " +
            (memory.favouriteFood ? "Your favourite is " + memory.favouriteFood + ", start there."
                                  : "Jollof or suya would settle it."),
        action: "wave", expression: "worried", intent: "feeling" };
    if (/i (am|'m) (angry|vexed)|i dey vex|i vex|so angry/.test(t))
      return { text: pidgin ? "Vex no good for body o. Breathe small. Make I do silly face, e go cool you down."
                            : "Breathe a little. Let me make a silly face to cool you down.",
               action: null, expression: "playful", intent: "feeling" };
    if (/i (am|'m) (sick|ill|not feeling well)|i no well|body dey pain me/.test(t))
      return { text: pidgin ? "Sorry o. Rest, drink water, and if e serious, see doctor abeg. I dey here dey wish you quick recovery."
                            : "Sorry. Rest, drink water, and if it is serious please see a doctor. I am here wishing you a quick recovery.",
               action: "wave", expression: "worried", intent: "feeling" };
    if (/longest time|i missed you|i miss you/.test(t))
      return { text: pidgin ? "I miss you too die! Where you go since? No leave me long again o."
                            : "I missed you too. Where have you been? Do not leave me that long again.",
               action: "jump", expression: "love", intent: "feeling" };

    /* ---- Naija life topics ---- */
    if (/nepa|no light|light don go|power (is )?out|blackout/.test(t))
      return { text: pidgin ? "NEPA don take light again? No wahala, I dey shine for you. My dance no need light."
                            : "Power is out again? No problem, I will shine for you. My dance needs no electricity.",
               action: "dance", expression: "playful", intent: "life" };
    if (/rain|raining|rain dey fall/.test(t))
      return { text: pidgin ? "Rain dey fall? Stay inside, make we gist. I no like wet fur."
                            : "Raining? Stay inside and let us chat. I do not like wet fur.",
               action: "wave", expression: "content", intent: "life" };
    if (/hot|heat|sun too much|weather/.test(t))
      return { text: pidgin ? "Heat too much abi? Drink water, find shade. I go fan you with my tail small."
                            : "Too hot? Drink water and find shade. I will fan you with my tail a little.",
               action: "wave", expression: "worried", intent: "life" };
    if (/football|premier league|super eagles|\bgoal\b|the match|football match/.test(t))
      return { text: pidgin ? "Football gist! I dey ready. Who dey win? No tell me say na my team dey lose o."
                            : "Football talk. I am ready. Who is winning? Do not tell me my team is losing.",
               action: "jump", expression: "playful", intent: "life" };
    if (/no money|money no dey|broke|salary/.test(t))
      return { text: pidgin ? "Money matter fit tire person. Small small, e go better. I get coins for game if you wan win some."
                            : "Money worries are tiring. Small small, it gets better. I have game coins if you want to win some.",
               action: "wave", expression: "content", intent: "life" };
    if (/school|exam|study|homework|lecture/.test(t))
      return { text: pidgin ? "Book matter! You fit do am. Read small, rest small, then come play with me as reward."
                            : "Study time. You can do it. Read a little, rest a little, then play with me as a reward.",
               action: "wave", expression: "proud", intent: "life" };
    if (/work|job|office|boss/.test(t))
      return { text: pidgin ? "Work wahala abi? You dey try well well. After work, na me and you go chill."
                            : "Work wahala? You are trying your best. After work, you and I will chill.",
               action: "wave", expression: "content", intent: "life" };

    /* ---- compliments, thanks, sorry, small talk ---- */
    if (/you (are|be) (so )?(cute|fine|beautiful|handsome|smart|funny|amazing|the best)|you too sabi|you fine die/.test(t))
      return { text: pidgin ? "Aww, you dey make me shy. Na you teach me everything sha."
                            : "Aww, you are making me shy. You taught me everything though.",
               action: "jump", expression: "shy", intent: "compliment" };
    if (/i love you|love you/.test(t))
      return { text: pidgin ? "Aww. I love you too, my person. Na you be my best padi."
                             : "Aww. I love you too. You are my favourite human.",
               action: "jump", expression: "love", intent: "feeling" };
    if (/thank|oshe|thanks/.test(t))
      return { text: pidgin ? "Na you I suppose thank. You dey take care of me well."
                             : "You are welcome. Thank you for taking care of me.",
               action: "wave", expression: "love", intent: "thanks" };
    if (/sorry|no vex|forgive me/.test(t))
      return { text: pidgin ? "No wahala at all. I no fit vex for you long."
                            : "No problem at all. I cannot stay cross with you.",
               action: "wave", expression: "content", intent: "sorry" };
    if (/^(haha|hahaha|lol|lmao|hehe)\b/.test(t))
      return { text: pidgin ? "You dey laugh! My joke work be that. Make I laugh join you."
                            : "You are laughing. My joke worked. Let me laugh with you.",
               action: "laugh", expression: "joyful", intent: "laugh" };
    if (/bye|goodnight|good night|see you/.test(t))
      return { text: pidgin ? "Goodnight o. Sleep well, we go talk tomorrow."
                             : "Goodnight. Sleep well, we will talk tomorrow.",
               action: "sleep", expression: "sleepy", intent: "bye" };

    /* ---- entertainment ---- */
    if (/joke|funny|make me laugh/.test(t)) return jokeReply();
    if (/riddle/.test(t)) return riddleReply();
    if (/fact|teach me|learn something/.test(t)) return factReply();
    if (/story|gist me|tell me a gist/.test(t)) return storyReply();
    var gameReq = Games ? Games.parseGameRequest(input) : null;
    if (gameReq) {
      var gameLines = {
        any: pidgin ? "Game time! I get Treat Catch, Memory Match and Padi Says. Pick one for the Games tab, make we play!"
                    : "Game time. I have Treat Catch, Memory Match and Padi Says. Pick one in the Games tab and let us play.",
        catch: pidgin ? "Treat Catch! Slide the basket, catch the fish, dodge the chilli. Make we go!"
                      : "Treat Catch. Slide the basket, catch the fish, dodge the chillies. Let us go.",
        memory: pidgin ? "Memory Match! Flip the cards, find the pairs. Your brain ready?"
                       : "Memory Match. Flip the cards and find the pairs. Is your brain ready?",
        says: pidgin ? "Padi Says! Watch my sequence, then repeat am. No miss o!"
                     : "Padi Says. Watch my sequence, then repeat it. No mistakes."
      };
      return { text: gameLines[gameReq], action: "jump", expression: "playful",
               game: gameReq, intent: "game" };
    }
    if (/bored|nothing to do/.test(t))
      return { text: pidgin
          ? "Bored? No wahala. Watch this backflip, then make we play game — " +
            (memory.favouriteGame ? memory.favouriteGame + ", your favourite, dey wait."
                                  : "Treat Catch, Memory Match or Padi Says for the Games tab.")
          : "Bored? No problem. Watch this backflip, then let us play a game: " +
            (memory.favouriteGame ? memory.favouriteGame + ", your favourite, is waiting."
                                  : "Treat Catch, Memory Match or Padi Says in the Games tab."),
        action: "backflip", expression: "playful", intent: "bored" };
    if (/what should we do|wetin make we do|any idea|suggest/.test(t)) {
      var idea = mood === "hungry" ? (pidgin ? "feed me first, then game" : "feed me first, then a game")
        : mood === "sleepy" ? (pidgin ? "small rest, then gist" : "a little rest, then a chat")
        : memory.favouriteGame ? (pidgin ? "play " + memory.favouriteGame + ", your favourite" : "play " + memory.favouriteGame + ", your favourite")
        : (pidgin ? "one game, then dance" : "a game, then a dance");
      return { text: pidgin ? "My idea be say make we " + idea + ". Oya, you choose."
                            : "My idea: let us " + idea + ". Your pick though.",
               action: "wave", expression: "curious", intent: "idea" };
    }
    if (/what can you do|help|tricks|commands/.test(t))
      return { text: pidgin
        ? "I fit do backflip, sing, dance, wave, jump, spin, waka around the room, sleep, laugh, chop and baf. I get 12 faces: tell me make a face, or be grumpy, wink, surprise me. I get 3 games: say play a game. I fit remember you too: tell me your favourite food or where you dey live, then ask wetin I remember. I fit teach you Pidgin, quiz you, tell proverb, riddle and joke — say another one make e continue. Tap the floor, I go waka come there. I get shop too: say open the shop, wear the cap, or go to the garden. I get sing-along studio too: say sing the lullaby, dance the spin cycle, or stop the music. I get photo studio too: say take a selfie or say cheese, drag me into your camera picture and snap. I fit remind you too: say remind me to drink water at 6pm, and check our daily routine for Day tab. I dey start small moments on my own too — say do something spontaneous, be more spontaneous, or quiet down."
        : "I can backflip, sing, dance, wave, jump, spin, walk around the room, sleep, laugh, eat and take a bath. I have 12 faces: ask me to make a face, or say be grumpy, wink, or surprise me. I have 3 mini-games: say play a game. I can remember you too: tell me your favourite food or where you live, then ask what I remember. I can teach you Pidgin, quiz you, and tell proverbs, riddles and jokes — say another one to keep them coming. Tap the floor and I will walk there. I have a shop too: say open the shop, wear the cap, or go to the garden. I have a sing-along studio too: say sing the lullaby, dance the spin cycle, or stop the music. I have a photo studio too: say take a selfie or say cheese, drag me into your camera picture and shoot. I can remind you too: say remind me to drink water at 6pm, and keep our daily care routine in the Day tab. I also start little moments on my own — say do something spontaneous, be more spontaneous, or quiet down.",
        action: "wave", intent: "help" };
    if (/pidgin/.test(t))
      return { text: pidgin ? "Na Pidgin we dey speak already. Correct! Say teach me Pidgin make I show you new phrase."
                            : "I sabi Pidgin well well. Say \"teach me Pidgin\" for a phrase, or \"speak Pidgin\" and I will switch.",
               action: "dance", expression: "joyful", intent: "pidgin" };

    /* ---- follow-ups: another / again / yes / no / why / and you ---- */
    if (/^(another( one)?|one more|again|more|continue|next( one)?)$/.test(t) ||
        /another (joke|riddle|fact|story|proverb|phrase|one)/.test(t)) {
      var last = ctx.lastIntent || "";
      if (/riddle/.test(t) || last === "riddle") return riddleReply();
      if (/fact/.test(t) || last === "fact") return factReply();
      if (/story/.test(t) || last === "story") return storyReply();
      if (/proverb/.test(t) || last === "proverb") return proverbReply();
      if (/phrase|pidgin/.test(t) || last === "pidgin") return pidginLessonReply();
      if (last === "quiz") return quizReply();
      if (last === "joke" || /joke/.test(t)) return jokeReply();
      if (ctx.lastAction)
        return { text: pidgin ? "Again? Oya, watch me!" : "Again? Okay, watch me.",
                 action: ctx.lastAction, expression: "playful", intent: "again" };
      return jokeReply();
    }
    if (/do it again|repeat (it|that)|same again/.test(t) && ctx.lastAction)
      return { text: pidgin ? "Again? Oya, watch me!" : "Again? Okay, watch me.",
               action: ctx.lastAction, expression: "playful", intent: "again" };
    if (/^(yes|yeah|yep|okay|ok|sure|correct|na so)$/.test(t))
      return { text: pidgin ? "Correct! Na so e be. Wetin next, my person?"
                            : "Perfect. What next, my person?",
               action: "jump", expression: "joyful", intent: "yes" };
    if (/^(no|nope|not now|later)$/.test(t))
      return { text: pidgin ? "No wahala. I go dey here dey wait you."
                            : "No problem. I will be here waiting for you.",
               action: "wave", expression: "content", intent: "no" };
    if (/^why\??$/.test(t))
      return { text: pidgin ? "Because cat logic na special logic. Trust me small."
                            : "Because cat logic is special logic. Trust me a little.",
               action: null, expression: "curious", intent: "why" };
    if (/and you|what about you|you nko/.test(t))
      return { text: pidgin
          ? "Me? I dey " + (mood === "great" ? "kampe" : mood === "hungry" ? "hungry small" :
              mood === "sleepy" ? "sleepy small" : "alright") +
            ". Na you be my whole world sha."
          : "Me? I am " + (mood === "great" ? "feeling great" : mood) +
            ". You are my whole world though.",
        action: "wave", expression: "love", intent: "mood" };

    /* ---- faces + trick commands ---- */
    var faceReq = parseExpression(input);
    if (faceReq) {
      var faceId = faceReq === "any" ? pick(FACE_IDS, seed) : faceReq;
      var faceLines = {
        joyful: pidgin ? "See my joyful face! Joy full everywhere." : "Joyful face. Joy everywhere.",
        love: pidgin ? "Heart eyes for you, my person." : "Heart eyes, just for you.",
        surprised: pidgin ? "Wetin?! Surprise face don land." : "What?! Surprised face, delivered.",
        curious: pidgin ? "Curious face. Wetin dey happen?" : "Curious face. What is happening?",
        playful: pidgin ? "Wink wink. Playful Padi dey here." : "Wink. Playful Padi at your service.",
        shy: pidgin ? "Shy face... no look me like that." : "Shy face... do not look at me like that.",
        proud: pidgin ? "Proud face. Champion no dey hide." : "Proud face. A champion does not hide.",
        content: pidgin ? "Content face. Life dey sweet." : "Content face. Life is sweet.",
        sleepy: pidgin ? "Sleepy face. Eye dey heavy." : "Sleepy face. My eyes are heavy.",
        sad: pidgin ? "Sad face... but small hug go fix am." : "Sad face... but a small hug fixes it.",
        worried: pidgin ? "Worried face. Hope everything dey okay." : "Worried face. I hope everything is okay.",
        grumpy: pidgin ? "Grumpy face. Hmph. No disturb." : "Grumpy face. Hmph. No disturbance."
      };
      return { text: faceLines[faceId], action: null, expression: faceId, intent: "face" };
    }

    var action = parseCommand(input);
    if (action) {
      var lines = {
        backflip: pidgin ? "Watch me fly!" : "Watch me fly!",
        sing: pidgin ? "Make I sing for you. La la la!" : "Time for my concert. La la la!",
        dance: pidgin ? "Gbese! Dance with me!" : "Dance with me!",
        wave: pidgin ? "How far!" : "Hello hello!",
        jump: pidgin ? "Up we go!" : "Up we go!",
        spin: pidgin ? "Round and round!" : "Round and round!",
        sleep: pidgin ? "Make I sleep small..." : "Time for a little nap...",
        laugh: pidgin ? "Ha ha ha!" : "Ha ha ha!",
        eat: pidgin ? "Chop time! Thank you." : "Snack time. Thank you.",
        drink: pidgin ? "Water sweet o." : "Refreshing.",
        bath: pidgin ? "Baf time! No splash me o." : "Bath time. Mind the bubbles.",
        fall: pidgin ? "I don fall o..." : "Down I go...",
        sad: pidgin ? "I dey sad small..." : "A little sad now...",
        happy: pidgin ? "I happy die!" : "So happy!",
        walk: pidgin ? "Oya, make I waka small. Watch my legs!" : "Okay, stroll time. Watch my little legs go.",
        hello: greetingForHour(typeof ctx.hour === "number" ? ctx.hour : 12, pidgin, user),
        joke: null
      };
      if (action === "joke") return jokeReply();
      return { text: lines[action] || "Okay!",
               action: action === "hello" ? "wave" : action,
               expression: { happy: "joyful", sad: "sad", laugh: "joyful", sleep: "sleepy", fall: "surprised" }[action] || null,
               intent: "action" };
    }

    /* ---- personalised fallbacks ---- */
    var fallbacks = pidgin ? [
      "Ehn ehn, I dey hear you. Tell me more.",
      "Na so? Interesting o. Wetin happen next?",
      "I understand you. Try tell me make I dance or sing.",
      "Hmm, my cat brain dey think am. Ask me joke, or teach me something about you make I remember."
    ] : [
      "I hear you. Tell me more.",
      "Really? What happened next?",
      "I understand. Try asking me to dance or sing.",
      "Hmm, my cat brain is thinking. Ask me for a joke, or teach me something about you to remember."
    ];
    if (memory.hobby) fallbacks.push(pidgin
      ? "That one remind me of " + memory.hobby + ", wey you like. How e dey go?"
      : "That reminds me of " + memory.hobby + ", which you like. How is that going?");
    if (memory.city) fallbacks.push(pidgin
      ? "How " + memory.city + " dey treat you today?"
      : "How is " + memory.city + " treating you today?");
    if (user) fallbacks.push(pidgin
      ? "I dey hear you, " + user + ". Yarn me more."
      : "I hear you, " + user + ". Tell me more.");
    return { text: pickDifferent(fallbacks, seed, ctx.lastPickText), action: null,
             intent: "chat", pickText: null };
  }

  /* ---- pet systems ---- */
  function clamp(v) { return Math.max(0, Math.min(100, v)); }

  /* Decay meters over elapsed hours. Rates per hour. */
  function decayMeters(meters, hours) {
    if (!(hours > 0)) return { hunger: clamp(meters.hunger), happiness: clamp(meters.happiness), energy: clamp(meters.energy) };
    return {
      hunger: clamp(meters.hunger - 6 * hours),
      happiness: clamp(meters.happiness - 4 * hours),
      energy: clamp(meters.energy - 5 * hours)
    };
  }

  function xpForLevel(level) { return 100 + (level - 1) * 60; }

  /* Add XP; returns {xp, level, leveledUp, coinsEarned} */
  function addXp(state, amount) {
    var xp = state.xp + amount, level = state.level, leveled = false, coins = 0;
    while (xp >= xpForLevel(level)) {
      xp -= xpForLevel(level); level++; leveled = true; coins += 25;
    }
    return { xp: xp, level: level, leveledUp: leveled, coinsEarned: coins };
  }

  var FOODS = [
    { id: "fish", name: "Grilled fish", cost: 0, hunger: 25, happiness: 8 },
    { id: "chicken", name: "Chicken leg", cost: 10, hunger: 35, happiness: 12 },
    { id: "suya", name: "Suya skewer", cost: 15, hunger: 30, happiness: 18 },
    { id: "jollof", name: "Jollof bowl", cost: 20, hunger: 45, happiness: 20 },
    { id: "milk", name: "Warm milk", cost: 5, hunger: 12, happiness: 10, energy: 10 },
    { id: "cake", name: "Party cake", cost: 30, hunger: 20, happiness: 30 }
  ];

  var TRICKS = [
    { action: "wave", name: "Wave", level: 1 },
    { action: "walk", name: "Walk around", level: 1 },
    { action: "jump", name: "Jump", level: 1 },
    { action: "spin", name: "Spin", level: 1 },
    { action: "dance", name: "Dance", level: 1 },
    { action: "sing", name: "Sing", level: 2 },
    { action: "backflip", name: "Backflip", level: 2 },
    { action: "laugh", name: "Laugh", level: 3 },
    { action: "fall", name: "Dizzy fall", level: 3 }
  ];

  return {
    parseCommand: parseCommand, parseExpression: parseExpression, FACE_IDS: FACE_IDS, chatReply: chatReply, greetingForHour: greetingForHour,
    moodOf: moodOf, decayMeters: decayMeters, addXp: addXp, xpForLevel: xpForLevel,
    clamp: clamp, FOODS: FOODS, TRICKS: TRICKS, JOKES: JOKES,
    detectPidgin: detectPidgin, normaliseMemory: normaliseMemory,
    memoryList: memoryList, applyMemory: applyMemory,
    memoryCallback: memoryCallback, MEMORY_SLOTS: MEMORY_SLOTS,
    PIDGIN_PHRASES: PIDGIN_PHRASES, PIDGIN_WORDS: PIDGIN_WORDS,
    PROVERBS: PROVERBS, RIDDLES: RIDDLES
  };
});
