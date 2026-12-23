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
    "What do you call cheese that is not yours? Nacho cheese."
  ];
  var JOKES_PIDGIN = [
    "Why cat siddon for computer? Na to watch the mouse, no be so?",
    "Wetin you call fish wey no get eye? Fsh. No laugh too much o.",
    "Why bicycle fall? E don tire, two-tired sef.",
    "Wetin one wall tell another wall? We go meet for corner.",
    "Why cow no get leg like human? Because e lactose. I try abi?"
  ];
  var RIDDLES = [
    { q: "I have keys but open no locks. What am I?", a: "A piano." },
    { q: "The more of me you take, the more you leave behind. What am I?", a: "Footsteps." },
    { q: "I speak without a mouth and hear without ears. What am I?", a: "An echo." }
  ];
  var FACTS = [
    "Cats sleep about 70 percent of their lives. I am trying to beat that record.",
    "A group of cats is called a clowder. A group of padis is called a party.",
    "Your nose can remember 50,000 scents. Mine mostly remembers snacks.",
    "Honey never spoils. Archaeologists found 3,000-year-old honey that was still good.",
    "Octopuses have three hearts. I have one, and it is full of snacks."
  ];

  function pick(arr, seed) {
    var i = typeof seed === "number" ? Math.abs(Math.floor(seed)) % arr.length
      : Math.floor(Math.random() * arr.length);
    return arr[i];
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

  /* ctx: {petName,userName,pidgin,meters,hour,seed}
     returns {text, action?, setUserName?, setPetName?} */
  function chatReply(input, ctx) {
    ctx = ctx || {};
    var pidgin = !!ctx.pidgin;
    var pet = ctx.petName || "Padi";
    var user = ctx.userName || "";
    var t = normalize(input);
    var seed = ctx.seed;

    var m = t.match(/my name is ([a-z]+)/) || t.match(/call me ([a-z]+)/) || t.match(/i am ([a-z]+)$/);
    if (m && ["happy","sad","hungry","tired","fine","good","okay","bored"].indexOf(m[1]) === -1) {
      var nm = m[1].charAt(0).toUpperCase() + m[1].slice(1);
      return { text: pidgin ? "Na " + nm + " be your name? Correct, I don save am. Nice to meet you, " + nm + "!"
                             : "Your name is " + nm + "? Saved. Nice to properly meet you, " + nm + "!",
               setUserName: nm, action: "wave", expression: "shy" };
    }
    m = t.match(/your name is ([a-z]+)/) || t.match(/call you ([a-z]+)/);
    if (m) {
      var pn = m[1].charAt(0).toUpperCase() + m[1].slice(1);
      return { text: pidgin ? pn + "? I like am! From today na " + pn + " be my name."
                             : pn + "? I love it. From today, my name is " + pn + ".",
               setPetName: pn, action: "jump", expression: "joyful" };
    }
    if (/what is your name|who are you|wetin be your name/.test(t))
      return { text: pidgin ? "Na " + pet + " be my name, your personal phone padi. I fit talk, sing, dance, even do backflip."
                             : "I am " + pet + ", your personal phone pet. I can talk, sing, dance and even backflip.", action: "wave" };
    if (/how are you|how body|how you dey|how far/.test(t)) {
      var mood = moodOf(ctx.meters || { hunger: 70, happiness: 70, energy: 70 });
      var moodText = {
        great: pidgin ? "I dey kampe! Belly full, energy full, happiness full." : "I feel great. Full belly, full energy, full happiness.",
        good: pidgin ? "I dey alright o. Small play go make am perfect." : "I am doing well. A little play would make it perfect.",
        okay: pidgin ? "I dey manage. Snack or small dance go help." : "I am okay. A snack or a little dance would help.",
        hungry: pidgin ? "My belle dey talk o. Abeg, feed me small." : "Honestly? Hungry. My belly is talking. Feed me, please.",
        sleepy: pidgin ? "Sleep dey catch me. Make I rest small, then we go play." : "Sleepy. Let me rest a little, then we play properly.",
        low: pidgin ? "I no too dey okay. Food, play and rest — I need all of dem." : "Not my best. I need food, play and rest."
      }[mood];
      return { text: moodText, action: mood === "great" ? "jump" : null,
        expression: { great: "joyful", good: "content", okay: "curious", hungry: "worried", sleepy: "sleepy", low: "sad" }[mood] };
    }
    if (/joke|funny|make me laugh/.test(t))
      return { text: pick(pidgin ? JOKES_PIDGIN : JOKES, seed), action: "laugh", expression: "joyful" };
    if (/riddle/.test(t)) {
      var r = pick(RIDDLES, seed);
      return { text: r.q + " ... " + r.a, action: "spin" };
    }
    if (/fact|teach me|learn/.test(t))
      return { text: pick(FACTS, seed), action: "wave" };
    if (/story/.test(t))
      return { text: pidgin
        ? "One day, one small cat see big dog for street. Cat no run — e do backflip. Dog shock, begin clap. From that day, na cat be area champion. The end."
        : "Once there was a small cat who met a big dog. The cat did not run. It did a backflip. The dog was so shocked it started clapping. From that day, the cat was the champion of the street. The end.",
        action: "backflip" };
    if (/i love you|love you/.test(t))
      return { text: pidgin ? "Aww. I love you too, my person. Na you be my best padi."
                             : "Aww. I love you too. You are my favourite human.", action: "jump", expression: "love" };
    if (/sad|tired|stress|bad day|depressed|cry/.test(t))
      return { text: pidgin ? "Sorry o. Come, make I dance small for you, e go better. I dey here."
                             : "I am sorry. Come here. Let me dance a little for you. I am right here.", action: "dance", expression: "worried" };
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
      return { text: gameLines[gameReq], action: "jump", expression: "playful", game: gameReq };
    }
    if (/bored/.test(t))
      return { text: pidgin ? "Bored? No wahala. Watch this backflip, then make we play game — Treat Catch, Memory Match or Padi Says for the Games tab."
                             : "Bored? No problem. Watch this backflip, then let us play a game: Treat Catch, Memory Match or Padi Says in the Games tab.", action: "backflip", expression: "playful" };
    if (/thank/.test(t))
      return { text: pidgin ? "Na you I suppose thank. You dey take care of me well."
                             : "You are welcome. Thank you for taking care of me.", action: "wave", expression: "love" };
    if (/bye|goodnight|good night/.test(t))
      return { text: pidgin ? "Goodnight o. Sleep well, we go talk tomorrow."
                             : "Goodnight. Sleep well, we will talk tomorrow.", action: "sleep", expression: "sleepy" };
    if (/what can you do|help|tricks|commands/.test(t))
      return { text: pidgin
        ? "I fit do backflip, sing, dance, wave, jump, spin, waka around the room, sleep, laugh, chop and baf. I get 12 faces sef: tell me make a face, or be grumpy, wink, surprise me. I get 3 games too: say play a game. Tap the floor, I go waka come there. Talk to me, type give me, or tap the buttons. Feed me and play with me make I grow."
        : "I can backflip, sing, dance, wave, jump, spin, walk around the room, sleep, laugh, eat and take a bath. I have 12 faces too: ask me to make a face, or say be grumpy, wink, or surprise me. I have 3 mini-games as well: say play a game. Tap the floor and I will walk there. Talk to me, type to me, or tap the buttons. Feed me and play with me so I grow.",
        action: "wave" };
    if (/pidgin/.test(t))
      return { text: pidgin ? "Na Pidgin we dey speak already. Correct!" : "Switch Pidgin mode on in my settings and watch me shine.", action: "dance" };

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
      return { text: faceLines[faceId], action: null, expression: faceId };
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
        joke: pick(pidgin ? JOKES_PIDGIN : JOKES, seed)
      };
      return { text: lines[action] || "Okay!", action: action === "hello" ? "wave" : action,
               expression: { happy: "joyful", sad: "sad", laugh: "joyful", sleep: "sleepy", fall: "surprised" }[action] || null };
    }

    var fallbacks = pidgin ? [
      "Ehn ehn, I dey hear you. Tell me more.",
      "Na so? Interesting o. Wetin happen next?",
      "I understand you. Try tell me make I dance or sing.",
      "Hmm, my cat brain dey think am. Ask me joke, or tell me your name."
    ] : [
      "I hear you. Tell me more.",
      "Really? What happened next?",
      "I understand. Try asking me to dance or sing.",
      "Hmm, my cat brain is thinking. Ask me for a joke, or tell me your name."
    ];
    return { text: pick(fallbacks, seed), action: null };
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
    clamp: clamp, FOODS: FOODS, TRICKS: TRICKS, JOKES: JOKES
  };
});
