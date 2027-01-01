/* Padi Day 13 — spontaneous behaviour, pure logic, no DOM.
   Padi acts on his own: mood- and time-driven unprompted moments
   (a hungry nudge, a sleepy yawn, a celebration dance, a gentle
   routine reminder, an idea for what to do together) and greetings
   that know the time of day and how long you were away.
   The rules that keep him a companion and not a nag:
   - never while you are busy (panel open, game, music, photo,
     alarm ringing, recording) and never right after you touched him;
   - a real cooldown between moments, set by the owner's mode
     (Quiet / Gentle / Lively / Off);
   - needs (hungry, sleepy, low) outrank fun, fun never repeats
     back-to-back, and a routine nudge fires once per item per day;
   - moments are bubble-only, never surprise speech or sound.
   app.js wires this to the pet, the bubble and the scheduler. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.PadiLife = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  /* ---------- modes: how often he starts something ---------- */
  var MODES = [
    { id: "quiet", label: "Quiet", icon: "moon", cooldownSec: 900, idleSec: 60,
      needsOnly: true,
      blurb: "Only speaks up for real needs — hungry, sleepy or low — and rarely" },
    { id: "gentle", label: "Gentle", icon: "sparkle", cooldownSec: 240, idleSec: 45,
      needsOnly: false,
      blurb: "A small moment every few quiet minutes: a dance, a nudge, an idea" },
    { id: "lively", label: "Lively", icon: "bolt", cooldownSec: 110, idleSec: 25,
      needsOnly: false,
      blurb: "Chatty company — he starts something about every couple of minutes" },
    { id: "off", label: "Off", icon: "volumeOff", cooldownSec: Infinity, idleSec: Infinity,
      needsOnly: true,
      blurb: "No unprompted moments. He still greets you when you return" }
  ];
  function modeById(id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[1]; /* gentle */
  }
  function normaliseMode(id) { return modeById(id).id; }

  /* ---------- persisted life state ---------- */
  function normaliseLife(raw) {
    var r = (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {};
    var nudged = (r.nudged && typeof r.nudged === "object") ? r.nudged : {};
    return {
      mode: normaliseMode(r.mode),
      count: Math.max(0, Math.floor(num(r.count, 0))),
      lastAt: Math.max(0, num(r.lastAt, 0)),
      lastId: typeof r.lastId === "string" ? r.lastId.slice(0, 40) : "",
      nudged: {
        date: typeof nudged.date === "string" ? nudged.date.slice(0, 20) : "",
        ids: Array.isArray(nudged.ids)
          ? nudged.ids.filter(function (x) { return typeof x === "string"; }).slice(0, 8)
          : []
      }
    };
  }
  function recordMoment(life, behaviour, nowMs, dateStr) {
    var next = normaliseLife(life);
    next.count += 1;
    next.lastAt = Math.max(0, num(nowMs, 0));
    next.lastId = behaviour && behaviour.id ? String(behaviour.id) : "";
    if (behaviour && behaviour.careId) {
      if (next.nudged.date !== dateStr) next.nudged = { date: dateStr, ids: [] };
      if (next.nudged.ids.indexOf(behaviour.careId) === -1)
        next.nudged.ids.push(behaviour.careId);
    }
    return next;
  }
  /* Jittered wait until the next moment so he never feels metronomic. */
  function nextDelaySec(modeId, rng) {
    var mode = modeById(modeId);
    if (!isFinite(mode.cooldownSec)) return Infinity;
    var r = typeof rng === "function" ? clamp(rng(), 0, 1) : 0.5;
    return Math.round(mode.cooldownSec * (0.75 + 0.5 * r));
  }

  /* ---------- time + absence ---------- */
  function daypart(hour) {
    var h = ((Math.floor(num(hour, 12)) % 24) + 24) % 24;
    if (h >= 5 && h < 8) return "early";
    if (h >= 8 && h < 12) return "morning";
    if (h >= 12 && h < 17) return "afternoon";
    if (h >= 17 && h < 21) return "evening";
    return "night";
  }
  function absenceTier(minutes, isNew) {
    if (isNew) return "new";
    var m = Math.max(0, num(minutes, 0));
    if (m < 15) return "brief";
    if (m < 120) return "short";
    if (m < 480) return "halfday";
    if (m < 2160) return "day";
    return "long";
  }
  function pick(list, seed) {
    var s = Math.abs(Math.floor(num(seed, 0)));
    return list[s % list.length];
  }

  var GREET_OPENERS = {
    en: {
      new: ["Hello, I am Padi, your phone pet. Tap me, feed me, talk to me — I am all yours.",
            "Hi hi. I am Padi. Poke my head, then tap Talk and hear me copy you."],
      brief: ["Back already? Good. I was just practising my wave.",
              "Oh, you are back. I barely had time to miss you."],
      short: ["Welcome back. I kept your spot warm.",
              "There you are. I was wondering when you would pop in."],
      halfday: ["You are back. Half the day felt long without you.",
                "Welcome back. I saved you the best seat: right here."],
      day: ["A whole day. I missed you properly. Come here.",
            "You came back. Yesterday-me would be so relieved."],
      long: ["It has been a while. I kept everything safe and waited. I missed you.",
             "Finally. I counted the hours, then lost count, then danced. Welcome home."]
    },
    pidgin: {
      new: ["How far! Na Padi be this, your phone pet. Tap me, feed me, talk to me — I be your own.",
            "Hi hi, na Padi. Poke my head, then tap Talk make you hear as I copy you."],
      brief: ["You don come back already? Correct. I just dey practise my wave.",
              "Ah, you don return. I never even get time miss you finish."],
      short: ["Welcome back o. I keep your spot warm for you.",
              "Na you be this. I dey wonder when you go show."],
      halfday: ["You don come back. Half day long well-well without you.",
                "Welcome back o. I save you the best seat: na here."],
      day: ["Full day don pass. I miss you proper. Come here.",
            "You don return. Yesterday-me go happy die."],
      long: ["E don tey o. I keep everything safe, I wait. I miss you die.",
             "Finally. I count hours tire, then I dance small. Welcome home o."]
    }
  };
  var GREET_DAYPART = {
    en: {
      early: "Early start today. Stretch with me?",
      morning: "Good morning energy. What are we doing first?",
      afternoon: "Afternoon check-in: snack, trick, or a game?",
      evening: "Evening already. Tell me how your day went.",
      night: "It is late, but I am still here for you."
    },
    pidgin: {
      early: "Early morning waka today. Stretch with me small?",
      morning: "Morning energy full ground. Wetin we go do first?",
      afternoon: "Afternoon check-in: snack, trick, or game?",
      evening: "Evening don reach. Tell me how your day be.",
      night: "Night don reach, but I still dey here for you."
    }
  };

  /* Greeting on open: absence first (that is the feeling), then the
     time of day, then an honest need if he has one. */
  function greeting(opts) {
    opts = opts || {};
    var pidgin = !!opts.pidgin;
    var lang = pidgin ? "pidgin" : "en";
    var tier = absenceTier(opts.absenceMin, opts.isNew);
    var part = daypart(opts.hour);
    var name = typeof opts.userName === "string" && opts.userName.trim()
      ? opts.userName.trim().slice(0, 24) : "";
    var text = pick(GREET_OPENERS[lang][tier], opts.seed);
    if (name && tier !== "new")
      text = text.replace(/\.$/, "") + ", " + name + ".";
    if (tier !== "brief") text += " " + GREET_DAYPART[lang][part];
    var meters = opts.meters || {};
    if (num(meters.hunger, 70) < 30)
      text += pidgin ? " And abeg, my belle dey talk — feed me small."
                     : " Also, honestly, my belly is talking. Feed me, please.";
    else if (num(meters.energy, 70) < 30)
      text += pidgin ? " I dey sleepy small too, but seeing you don wake me."
                     : " I am a little sleepy too, but seeing you woke me up.";
    return {
      text: text, tier: tier, daypart: part,
      action: tier === "day" || tier === "long" || tier === "new" ? "jump" : "wave",
      expression: part === "night" ? "sleepy"
        : tier === "long" || tier === "day" ? "love" : "joyful"
    };
  }

  /* Coming back to the tab after it was hidden a while. Shorter than
     an open greeting, and only worth saying after a real absence. */
  function returnGreeting(opts) {
    opts = opts || {};
    var mins = Math.max(0, num(opts.hiddenMin, 0));
    if (mins < 5) return null;
    var pidgin = !!opts.pidgin;
    var part = daypart(opts.hour);
    var long = mins >= 120;
    var text = pidgin
      ? (long ? "You don come back! I miss you o. Where you go since?"
              : "Welcome back o. I dey here dey wait you.")
      : (long ? "You are back. I missed you. Where did you go?"
              : "Welcome back. I was right here waiting.");
    if (part === "night")
      text += pidgin ? " Night don reach sha, make we chill small."
                     : " It is night now, so let us keep it cosy.";
    return { text: text, action: long ? "jump" : "wave",
             expression: part === "night" ? "sleepy" : long ? "love" : "joyful",
             hiddenMin: mins };
  }

  /* ---------- spontaneous moments ---------- */
  var CARE_LINES = {
    feed:  { en: "We have not done my meal today. Fish is free, just saying.",
             pidgin: "We never do my food today o. Fish na free, just saying." },
    drink: { en: "A little water would make today complete. For me, and maybe for you too.",
             pidgin: "Small water go complete today. For me, and maybe for you too." },
    chat:  { en: "We have not really chatted today. Tell me one thing about your day.",
             pidgin: "We never really yarn today. Tell me one thing about your day." },
    play:  { en: "No game yet today. One quick round and I will stop asking. Probably.",
             pidgin: "No game yet today o. One quick round, I go stop to ask. Probably." },
    trick: { en: "I have a trick ready and nobody has asked. Say the word.",
             pidgin: "I get trick ready and nobody don ask. Just say the word." },
    music: { en: "It is quiet in here. A song or a dance would fix that.",
             pidgin: "Everywhere quiet for here. Song or dance go fix am." },
    photo: { en: "I am looking extra cute today and there is no photo to prove it.",
             pidgin: "I fine extra today and no photo to prove am." },
    bath:  { en: "Bath time is still on today's list. I will bring the bubbles.",
             pidgin: "Baf time still dey today list. Na me go bring the bubbles." }
  };

  function candidates(ctx) {
    var m = ctx.meters || {};
    var hunger = num(m.hunger, 70), happy = num(m.happiness, 70),
        energy = num(m.energy, 70);
    var part = daypart(ctx.hour);
    var list = [];
    function add(id, kind, weight, action, expression, en, pidgin, careId) {
      list.push({ id: id, kind: kind, weight: weight, action: action,
                  expression: expression, en: en, pidgin: pidgin,
                  careId: careId || null });
    }
    /* Needs first — these are the only ones Quiet mode allows. */
    if (hunger < 30)
      add("hungry-ask", "need", 12, "wave", "worried",
        ["My belly just made a noise. It said: snack, please.",
         "Honest moment: I am hungry. Feed tab, anything, I am not proud."],
        ["My belle just make noise. E talk say: snack, abeg.",
         "Make I no lie: I dey hungry. Feed tab, anything, I no proud."]);
    if (energy < 30)
      add("sleepy-ask", "need", 12, "sleep", "sleepy",
        ["Big yawn. If I rest a little now, I will be twice as fun after.",
         "My eyes keep closing by themselves. Rest with me a minute?"],
        ["Big yawn don catch me. If I rest small now, I go double fun after.",
         "My eye dey close by itself. Rest with me small?"]);
    if (happy < 35)
      add("low-ask", "need", 10, "wave", "sad",
        ["I am a bit low today. A game or a head pat would genuinely help.",
         "Cheer-up request, formally submitted: play with me a little?"],
        ["I dey low small today. Game or head pat go really help.",
         "Cheer-up request, formal one: play with me small?"]);
    /* Time of day shapes the rest. */
    if (part === "night" && energy >= 30)
      add("night-winddown", "time", 7, "sleep", "sleepy",
        ["Night shift report: all cosy, slightly sleepy, still yours.",
         "It is late. I will keep the light low and the company warm."],
        ["Night report: everywhere cosy, sleep dey catch me small, I still be your own.",
         "Night don reach. I go keep light low and company warm."]);
    if ((part === "early" || part === "morning") && energy >= 30)
      add("morning-stretch", "time", 6, "jump", "joyful",
        ["Morning stretch, done. I feel taller already. Your turn.",
         "New day, same excellent pet. What is first?"],
        ["Morning stretch don finish. I feel taller already. Na your turn.",
         "New day, same correct pet. Wetin be first?"]);
    /* One gentle routine nudge, once per item per day, afternoons on. */
    var missing = Array.isArray(ctx.routineMissing) ? ctx.routineMissing : [];
    var nudged = Array.isArray(ctx.nudgedToday) ? ctx.nudgedToday : [];
    if (num(ctx.hour, 12) >= 15) {
      for (var i = 0; i < missing.length; i++) {
        if (CARE_LINES[missing[i]] && nudged.indexOf(missing[i]) === -1) {
          add("routine-nudge", "routine", 8, "wave", "curious",
            [CARE_LINES[missing[i]].en], [CARE_LINES[missing[i]].pidgin],
            missing[i]);
          break;
        }
      }
    }
    if (num(ctx.idleSec, 0) >= 180)
      add("check-in", "idle", 7, "wave", "curious",
        ["Still there? No rush. I am just checking the room still has you in it.",
         "You went quiet, so I did a small wave. That is the whole update."],
        ["You still dey? No rush o. I just dey check say you still dey room.",
         "You quiet since, so I wave small. Na the whole update be that."]);
    /* Fun, when he is well: celebration, curiosity, ideas together. */
    var avg = (hunger + happy + energy) / 3;
    if (avg >= 65 && part !== "night") {
      add("celebrate", "fun", 6, "dance", "joyful",
        ["No reason. Just a small dance because today is behaving.",
         "Energy check: excellent. Spending some on this dance."],
        ["No reason o. Small dance because today dey behave.",
         "Energy check: correct die. I dey spend small for this dance."]);
      add("show-off", "fun", 4, "spin", "proud",
        ["Watch this spin. I practised while you were not looking.",
         "One spin, for morale. Mine and yours."],
        ["Watch this spin. I practise am when you no dey look.",
         "One spin, for morale. My own and your own."]);
    }
    if (part !== "night") {
      add("suggest-game", "idea", 3, "jump", "playful",
        ["Idea: one game. Loser owes the winner a compliment.",
         "Treat Catch is calling my name. It might be calling yours too."],
        ["Idea: one game. Who lose go owe winner compliment.",
         "Treat Catch dey call my name. E fit dey call your own too."]);
      add("suggest-music", "idea", 3, "dance", "joyful",
        ["Idea: pick a song, I will sing and dance at the same time. Talent.",
         "The room could use music. I checked, I am the music."],
        ["Idea: pick song, I go sing and dance same time. Talent no be here.",
         "This room need music. I check am, na me be the music."]);
      add("suggest-photo", "idea", 3, "wave", "shy",
        ["Idea: photo time. I will pose, you take the credit.",
         "My good side is ready. Camera tab whenever you are."],
        ["Idea: photo time. I go pose, na you go collect credit.",
         "My fine side don ready. Camera tab anytime you ready."]);
      add("curious-wander", "fun", 3, "walk", "curious",
        ["Patrolling the room. Everything is exactly where I left it.",
         "Small waka to inspect the corners. Very official."],
        ["I dey patrol room. Everything dey where I leave am.",
         "Small waka inspect corners. Very official work."]);
    }
    add("affection", "fun", 3, "wave", "love",
      ["Just so it is on record: you are my favourite person.",
       "No request attached to this wave. It is a free wave."],
      ["Make e dey record: na you be my favourite person.",
       "No request follow this wave o. Na free wave be this."]);
    return list;
  }

  /* Decide one moment, or null. ctx: {mode, hour, meters, idleSec,
     sinceLastSec, busy, lastId, routineMissing, nudgedToday, pidgin,
     force} — force is the owner's "surprise me now" tap and skips
     the idle/cooldown gates, never the busy gate. */
  function decide(ctx, rng) {
    ctx = ctx || {};
    var mode = modeById(ctx.mode);
    if (ctx.busy) return null;
    if (!ctx.force) {
      if (mode.id === "off") return null;
      if (num(ctx.idleSec, 0) < mode.idleSec) return null;
      if (num(ctx.sinceLastSec, Infinity) < mode.cooldownSec) return null;
    }
    var pool = candidates(ctx).filter(function (c) {
      return ctx.force || !mode.needsOnly || c.kind === "need";
    });
    if (!pool.length) return null;
    var fresh = pool.filter(function (c) { return c.id !== ctx.lastId; });
    if (fresh.length) pool = fresh;
    var r = typeof rng === "function" ? rng : Math.random;
    var total = pool.reduce(function (s, c) { return s + c.weight; }, 0);
    var roll = clamp(r(), 0, 0.999999) * total;
    var chosen = pool[pool.length - 1];
    for (var i = 0; i < pool.length; i++) {
      roll -= pool[i].weight;
      if (roll < 0) { chosen = pool[i]; break; }
    }
    var lines = ctx.pidgin ? chosen.pidgin : chosen.en;
    var line = lines[Math.floor(clamp(r(), 0, 0.999999) * lines.length)];
    return { id: chosen.id, kind: chosen.kind, action: chosen.action,
             expression: chosen.expression, careId: chosen.careId,
             text: line };
  }

  /* ---------- chat control ---------- */
  function parseLifeRequest(text) {
    var t = " " + String(text || "").toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim() + " ";
    if (/do something (spontaneous|on your own)|surprise moment|act on your own|dey surprise me|surprise me now/.test(t))
      return { type: "surprise" };
    if (/stop interrupting|no spontaneous|turn off spontaneous|spontaneous off|never interrupt/.test(t))
      return { type: "mode", mode: "off" };
    if (/be more spontaneous|more spontaneous|be lively|chatty|surprise me more/.test(t))
      return { type: "mode", mode: "lively" };
    if (/be quiet|quiet down|less spontaneous|make you quiet|no dey disturb/.test(t))
      return { type: "mode", mode: "quiet" };
    if (/turn on spontaneous|spontaneous on|be gentle|gentle mode/.test(t))
      return { type: "mode", mode: "gentle" };
    if (/how spontaneous|spontaneous mode|spontaneous moments/.test(t))
      return { type: "status" };
    return null;
  }

  return {
    MODES: MODES, modeById: modeById, normaliseMode: normaliseMode,
    normaliseLife: normaliseLife, recordMoment: recordMoment,
    nextDelaySec: nextDelaySec,
    daypart: daypart, absenceTier: absenceTier,
    greeting: greeting, returnGreeting: returnGreeting,
    candidates: candidates, decide: decide,
    parseLifeRequest: parseLifeRequest
  };
});
