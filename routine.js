/* Padi routines + reminders (Day 9) — pure logic, no DOM.
   Works in browser (window.PadiRoutine) and Node (module.exports).
   Two systems share one state:
   1. Reminders the owner sets (label, time, repeat, icon) that Padi
      rings with an alarm card, snooze and done. Chat can create them:
      "remind me to drink water at 6pm", "remind me in 10 minutes to
      stretch", Pidgin too. Missed ones (app closed at the time) are
      caught up honestly on the next open, never silently dropped.
   2. A daily care routine: 8 small things to do with Padi each day,
      ticked automatically by actually doing them (feed, chat, play...),
      with half-day and full-day coin rewards and a streak.
   Honest limit: a web page cannot ring while it is fully closed and
   there is no push server, so alarms ring while Padi is open (or
   minimised with notifications allowed) and missed ones greet you on
   return. Everything stays on the device. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiRoutine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* ---------- catalogues ---------- */
  var REPEATS = [
    { id: "once", name: "Once", icon: "bell" },
    { id: "daily", name: "Every day", icon: "repeat" },
    { id: "weekdays", name: "Weekdays", icon: "bag" },
    { id: "weekends", name: "Weekends", icon: "sun" }
  ];
  var REMINDER_ICONS = [
    { id: "bell", name: "General" }, { id: "drop", name: "Water" },
    { id: "book", name: "Study" }, { id: "heart", name: "Health" },
    { id: "bolt", name: "Energy" }, { id: "users", name: "People" },
    { id: "bag", name: "Work" }, { id: "moon", name: "Sleep" },
    { id: "sun", name: "Morning" }, { id: "music", name: "Music" }
  ];
  var SOUNDS = [
    { id: "chime", name: "Chime", icon: "sparkle",
      notes: [[880, 0], [1175, 0.16], [1568, 0.32]] },
    { id: "bell", name: "Bell", icon: "bell",
      notes: [[1047, 0], [1047, 0.45], [1319, 0.9]] },
    { id: "soft", name: "Soft", icon: "moon",
      notes: [[523, 0], [659, 0.3], [784, 0.6]] },
    { id: "party", name: "Party", icon: "party",
      notes: [[659, 0], [784, 0.14], [988, 0.28], [1319, 0.42], [988, 0.62], [1319, 0.76]] }
  ];
  var TEMPLATES = [
    { label: "Drink water", icon: "drop", time: "09:00", repeat: "daily" },
    { label: "Stretch and move", icon: "bolt", time: "11:00", repeat: "daily" },
    { label: "Study time", icon: "book", time: "16:00", repeat: "weekdays" },
    { label: "Take medicine", icon: "heart", time: "08:00", repeat: "daily" },
    { label: "Call family", icon: "users", time: "19:00", repeat: "weekends" },
    { label: "Plan tomorrow", icon: "list", time: "21:00", repeat: "daily" },
    { label: "Wind down for sleep", icon: "moon", time: "22:30", repeat: "daily" },
    { label: "Wake up", icon: "sun", time: "06:30", repeat: "weekdays" }
  ];
  /* One-tap routine packs: sets of daily reminders, duplicates skipped. */
  var PRESETS = [
    { id: "morning", name: "Morning Glow", icon: "sun",
      desc: "Wake, water and plan the day before it runs you.",
      items: [
        { label: "Wake up and stretch", icon: "sun", time: "06:30", repeat: "daily" },
        { label: "Drink a glass of water", icon: "drop", time: "07:00", repeat: "daily" },
        { label: "Plan your top 3 for today", icon: "list", time: "07:30", repeat: "daily" }
      ] },
    { id: "study", name: "Study Sprint", icon: "book",
      desc: "Focus, break, revise. Weekday afternoons.",
      items: [
        { label: "Study sprint starts", icon: "book", time: "16:00", repeat: "weekdays" },
        { label: "Break: stretch and water", icon: "bolt", time: "16:50", repeat: "weekdays" },
        { label: "Revise what you learned", icon: "brain", time: "17:10", repeat: "weekdays" }
      ] },
    { id: "healthy", name: "Healthy Day", icon: "heart",
      desc: "Water, a walk and an evening stretch.",
      items: [
        { label: "Drink water", icon: "drop", time: "09:00", repeat: "daily" },
        { label: "Walk for 10 minutes", icon: "footprints", time: "13:00", repeat: "daily" },
        { label: "Evening stretch", icon: "bolt", time: "20:00", repeat: "daily" }
      ] },
    { id: "winddown", name: "Wind Down", icon: "moon",
      desc: "Screens down, tomorrow ready, sleep on time.",
      items: [
        { label: "Screens down soon", icon: "moon", time: "21:30", repeat: "daily" },
        { label: "Lay out tomorrow", icon: "list", time: "22:00", repeat: "daily" },
        { label: "Sleep time", icon: "bed", time: "22:30", repeat: "daily" }
      ] }
  ];
  /* The daily care routine: ticked by doing, not by tapping a box. */
  var CARE = [
    { id: "feed", name: "Feed him", icon: "fish", hint: "Any meal counts, fish is free" },
    { id: "drink", name: "Give water", icon: "drop", hint: "One tap, he is refreshed" },
    { id: "chat", name: "Chat together", icon: "chat", hint: "Say anything, he answers" },
    { id: "play", name: "Play a game", icon: "gamepad", hint: "Any of the three games" },
    { id: "trick", name: "Do a trick", icon: "sparkle", hint: "Backflip, wave, spin..." },
    { id: "music", name: "Sing or dance", icon: "disc", hint: "One song or one dance" },
    { id: "photo", name: "Take a photo", icon: "camera", hint: "Pose him and shoot" },
    { id: "bath", name: "Bath time", icon: "bath", hint: "Bubbles make him shine" }
  ];
  var CARE_HALF = 4, CARE_HALF_COINS = 10, CARE_FULL_COINS = 25, CARE_FULL_XP = 15;
  var MAX_REMINDERS = 30;

  function repeatById(id) {
    for (var i = 0; i < REPEATS.length; i++) if (REPEATS[i].id === id) return REPEATS[i];
    return REPEATS[0];
  }
  function soundById(id) {
    for (var i = 0; i < SOUNDS.length; i++) if (SOUNDS[i].id === id) return SOUNDS[i];
    return SOUNDS[0];
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function careById(id) {
    for (var i = 0; i < CARE.length; i++) if (CARE[i].id === id) return CARE[i];
    return null;
  }

  /* ---------- time helpers (all local time) ---------- */
  function dateKey(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function keyToDate(key) {
    var p = String(key || "").split("-");
    if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d.getTime()) ? null : d;
  }
  function addDays(d, n) {
    var c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n,
      d.getHours(), d.getMinutes(), d.getSeconds());
    return c;
  }
  function validTime(t) {
    return typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  }
  function timeOf(date) { return pad(date.getHours()) + ":" + pad(date.getMinutes()); }
  function atTime(day, time) {
    var p = time.split(":");
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), +p[0], +p[1], 0, 0);
  }
  function formatTime(time) {
    if (!validTime(time)) return time || "";
    var h = +time.slice(0, 2), m = time.slice(3);
    var suffix = h >= 12 ? "PM" : "AM";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + m + " " + suffix;
  }
  function countdownLabel(ms) {
    if (ms <= 0) return "now";
    var mins = Math.round(ms / 60000);
    if (mins < 1) return "in under a minute";
    if (mins < 60) return "in " + mins + (mins === 1 ? " minute" : " minutes");
    var h = Math.floor(mins / 60), m = mins % 60;
    if (h < 24) return "in " + h + "h" + (m ? " " + m + "m" : "");
    var d = Math.floor(h / 24);
    return "in " + d + (d === 1 ? " day" : " days");
  }
  function dayMatches(repeat, date) {
    var dow = date.getDay();
    if (repeat === "weekdays") return dow >= 1 && dow <= 5;
    if (repeat === "weekends") return dow === 0 || dow === 6;
    return true; /* once + daily */
  }

  /* ---------- state ---------- */
  function blankCare(today) {
    return { date: today, done: {}, rewarded: {} };
  }
  function normaliseReminder(r, i) {
    if (!r || typeof r !== "object") return null;
    var label = String(r.label || "").trim().slice(0, 60);
    if (!label || !validTime(r.time)) return null;
    var iconOk = REMINDER_ICONS.some(function (x) { return x.id === r.icon; }) ||
      ["list", "brain", "footprints", "bed"].indexOf(r.icon) >= 0;
    return {
      id: String(r.id || ("r" + i + "-" + label.length)),
      label: label,
      time: r.time,
      repeat: repeatById(r.repeat).id,
      icon: iconOk ? r.icon : "bell",
      enabled: r.enabled !== false,
      createdAt: +r.createdAt || 0,
      lastFiredKey: String(r.lastFiredKey || ""),
      snoozeUntil: +r.snoozeUntil || 0,
      doneCount: Math.max(0, +r.doneCount || 0)
    };
  }
  function normaliseRoutine(raw, now) {
    now = now || new Date();
    var today = dateKey(now);
    var s = (raw && typeof raw === "object") ? raw : {};
    var reminders = [];
    (Array.isArray(s.reminders) ? s.reminders : []).forEach(function (r, i) {
      var n = normaliseReminder(r, i);
      if (n && reminders.length < MAX_REMINDERS &&
          !reminders.some(function (x) { return x.id === n.id; })) reminders.push(n);
    });
    var care = blankCare(today);
    if (s.care && s.care.date === today && s.care.done) {
      CARE.forEach(function (c) { if (s.care.done[c.id]) care.done[c.id] = true; });
      if (s.care.rewarded) {
        if (s.care.rewarded.half) care.rewarded.half = true;
        if (s.care.rewarded.full) care.rewarded.full = true;
      }
    }
    var history = {};
    if (s.history && typeof s.history === "object") {
      Object.keys(s.history).sort().slice(-60).forEach(function (k) {
        if (keyToDate(k)) history[k] = clamp(+s.history[k] || 0, 0, CARE.length);
      });
    }
    /* yesterday's unfinished care still counts toward history */
    if (s.care && s.care.date && s.care.date !== today && s.care.done &&
        history[s.care.date] === undefined) {
      var n = CARE.filter(function (c) { return s.care.done[c.id]; }).length;
      if (n > 0) history[s.care.date] = n;
    }
    history[today] = CARE.filter(function (c) { return care.done[c.id]; }).length;
    return {
      reminders: reminders,
      care: care,
      history: history,
      alarmSound: soundById(s.alarmSound).id,
      totalDone: Math.max(0, +s.totalDone || 0),
      totalRung: Math.max(0, +s.totalRung || 0),
      preset: presetById(s.preset) ? s.preset : ""
    };
  }
  function clone(state) { return JSON.parse(JSON.stringify(state)); }

  /* ---------- reminder CRUD ---------- */
  var idCounter = 0;
  function addReminder(state, input, now) {
    now = now || new Date();
    var next = clone(state);
    var label = String((input && input.label) || "").trim().slice(0, 60);
    if (!label || !validTime(input && input.time))
      return { state: next, reminder: null, error: "label-time" };
    if (next.reminders.length >= MAX_REMINDERS)
      return { state: next, reminder: null, error: "full" };
    var dup = next.reminders.some(function (r) {
      return r.label.toLowerCase() === label.toLowerCase() &&
        r.time === input.time && r.repeat === repeatById(input.repeat).id;
    });
    if (dup) return { state: next, reminder: null, error: "duplicate" };
    idCounter++;
    var rem = normaliseReminder({
      id: "r" + now.getTime().toString(36) + "-" + idCounter,
      label: label, time: input.time, repeat: input.repeat,
      icon: input.icon || guessIcon(label), enabled: true,
      createdAt: now.getTime()
    }, next.reminders.length);
    next.reminders.push(rem);
    return { state: next, reminder: rem, error: null };
  }
  function guessIcon(label) {
    var t = String(label || "").toLowerCase();
    if (/water|drink/.test(t)) return "drop";
    if (/study|read|revise|exam|homework|class|lecture/.test(t)) return "book";
    if (/medicine|drug|pill|health|doctor/.test(t)) return "heart";
    if (/sleep|bed|rest/.test(t)) return "moon";
    if (/wake|morning/.test(t)) return "sun";
    if (/call|mum|mom|dad|family|friend|message|text/.test(t)) return "users";
    if (/work|meeting|office|job|shop|market/.test(t)) return "bag";
    if (/exercise|stretch|walk|run|gym/.test(t)) return "bolt";
    if (/sing|music|dance/.test(t)) return "music";
    return "bell";
  }
  function findReminder(state, id) {
    for (var i = 0; i < state.reminders.length; i++)
      if (state.reminders[i].id === id) return state.reminders[i];
    return null;
  }
  function removeReminder(state, id) {
    var next = clone(state);
    var before = next.reminders.length;
    next.reminders = next.reminders.filter(function (r) { return r.id !== id; });
    return { state: next, removed: next.reminders.length < before };
  }
  function toggleReminder(state, id) {
    var next = clone(state);
    var rem = findReminder(next, id);
    if (rem) { rem.enabled = !rem.enabled; if (rem.enabled) rem.snoozeUntil = 0; }
    return { state: next, reminder: rem };
  }
  function snoozeReminder(state, id, minutes, now) {
    now = now || new Date();
    var next = clone(state);
    var rem = findReminder(next, id);
    if (rem) {
      rem.enabled = true;
      rem.snoozeUntil = now.getTime() + clamp(+minutes || 5, 1, 240) * 60000;
    }
    return { state: next, reminder: rem };
  }
  /* The alarm rang: record it so it never rings twice for one slot.
     Once-reminders switch themselves off. */
  function fireReminder(state, id, occurrence, now) {
    now = now || new Date();
    var next = clone(state);
    var rem = findReminder(next, id);
    if (rem) {
      rem.lastFiredKey = dateKey(occurrence || now) + " " + rem.time +
        (rem.snoozeUntil ? " snooze" : "");
      rem.snoozeUntil = 0;
      if (rem.repeat === "once") rem.enabled = false;
      next.totalRung++;
    }
    return { state: next, reminder: rem };
  }
  function completeReminder(state, id) {
    var next = clone(state);
    var rem = findReminder(next, id);
    if (rem) { rem.doneCount++; next.totalDone++; }
    return { state: next, reminder: rem };
  }
  function applyPreset(state, presetId, now) {
    var preset = presetById(presetId);
    if (!preset) return { state: clone(state), added: 0, skipped: 0 };
    var cur = state, added = 0, skipped = 0;
    preset.items.forEach(function (item) {
      var r = addReminder(cur, item, now);
      cur = r.state;
      if (r.reminder) added++; else skipped++;
    });
    cur.preset = presetId;
    return { state: cur, added: added, skipped: skipped, preset: preset };
  }

  /* ---------- scheduling ---------- */
  function nextOccurrence(rem, now) {
    now = now || new Date();
    if (!rem || !rem.enabled) return null;
    if (rem.snoozeUntil > now.getTime()) return new Date(rem.snoozeUntil);
    for (var i = 0; i < 9; i++) {
      var day = addDays(now, i);
      if (!dayMatches(rem.repeat, day)) continue;
      var cand = atTime(day, rem.time);
      if (cand.getTime() > now.getTime()) return cand;
    }
    return null;
  }
  /* The most recent slot at or before now that has not rung yet.
     Only counts if the reminder already existed at that slot, so
     creating a 7am daily at 9am does not instantly "miss" 7am. */
  function dueOccurrence(rem, now) {
    now = now || new Date();
    if (!rem || !rem.enabled) return null;
    if (rem.snoozeUntil && rem.snoozeUntil <= now.getTime())
      return new Date(rem.snoozeUntil);
    for (var i = 0; i > -3; i--) {
      var day = addDays(now, i);
      if (!dayMatches(rem.repeat, day)) continue;
      var cand = atTime(day, rem.time);
      if (cand.getTime() > now.getTime()) continue;
      if (rem.createdAt && cand.getTime() < rem.createdAt - 60000) return null;
      if (now.getTime() - cand.getTime() > 48 * 3600000) return null;
      var key = dateKey(cand) + " " + rem.time;
      if (rem.lastFiredKey === key || rem.lastFiredKey === key + " snooze")
        return null;
      return cand;
    }
    return null;
  }
  function dueReminders(state, now) {
    now = now || new Date();
    var out = [];
    state.reminders.forEach(function (rem) {
      var at = dueOccurrence(rem, now);
      if (at) out.push({ reminder: rem, at: at,
        missed: now.getTime() - at.getTime() > 2 * 60000 });
    });
    return out.sort(function (a, b) { return a.at - b.at; });
  }
  function sortedReminders(state, now) {
    now = now || new Date();
    return state.reminders.slice().sort(function (a, b) {
      var na = nextOccurrence(a, now), nb = nextOccurrence(b, now);
      if (na && nb) return na - nb;
      if (na) return -1;
      if (nb) return 1;
      return a.time < b.time ? -1 : 1;
    });
  }
  function nextReminder(state, now) {
    now = now || new Date();
    var best = null;
    state.reminders.forEach(function (rem) {
      var at = nextOccurrence(rem, now);
      if (at && (!best || at < best.at)) best = { reminder: rem, at: at };
    });
    return best;
  }

  /* ---------- daily care routine ---------- */
  function careCount(state) {
    return CARE.filter(function (c) { return state.care.done[c.id]; }).length;
  }
  function markCare(state, kind, now) {
    now = now || new Date();
    var next = normaliseRoutine(state, now);
    if (!careById(kind) || next.care.done[kind])
      return { state: next, newly: false, count: careCount(next),
        total: CARE.length, reward: null };
    next.care.done[kind] = true;
    var count = careCount(next);
    next.history[dateKey(now)] = count;
    var reward = null;
    if (count >= CARE.length && !next.care.rewarded.full) {
      next.care.rewarded.full = true;
      reward = { coins: CARE_FULL_COINS, xp: CARE_FULL_XP, label: "full" };
    } else if (count >= CARE_HALF && !next.care.rewarded.half) {
      next.care.rewarded.half = true;
      reward = { coins: CARE_HALF_COINS, xp: 5, label: "half" };
    }
    return { state: next, newly: true, count: count, total: CARE.length,
      reward: reward };
  }
  /* A streak day = at least half the routine done. Today not yet
     qualifying does not break yesterday's streak. */
  function streak(state, now) {
    now = now || new Date();
    var count = 0;
    var day = now;
    if ((state.history[dateKey(day)] || 0) < CARE_HALF) day = addDays(day, -1);
    while ((state.history[dateKey(day)] || 0) >= CARE_HALF) {
      count++;
      day = addDays(day, -1);
      if (count > 365) break;
    }
    return count;
  }
  function weekDots(state, now) {
    now = now || new Date();
    var out = [];
    for (var i = 6; i >= 0; i--) {
      var day = addDays(now, -i);
      var n = state.history[dateKey(day)] || 0;
      out.push({ key: dateKey(day),
        label: ["S", "M", "T", "W", "T", "F", "S"][day.getDay()],
        count: n, total: CARE.length,
        state: n >= CARE.length ? "full" : n >= CARE_HALF ? "half" : n > 0 ? "some" : "none",
        today: i === 0 });
    }
    return out;
  }
  function summary(state, now) {
    now = now || new Date();
    return {
      careCount: careCount(state), careTotal: CARE.length,
      streak: streak(state, now),
      enabled: state.reminders.filter(function (r) { return r.enabled; }).length,
      total: state.reminders.length,
      next: nextReminder(state, now),
      totalDone: state.totalDone
    };
  }

  /* ---------- chat parsing ---------- */
  function parseClock(text) {
    var m = String(text).match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
    if (!m) return null;
    var h = +m[1], min = m[2] ? +m[2] : 0;
    if (min > 59) return null;
    if (m[3] === "pm" && h < 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    if (h > 23) return null;
    /* bare numbers without am/pm or colon are not times ("in 10") */
    if (!m[2] && !m[3]) return null;
    return pad(h) + ":" + pad(min);
  }
  function cleanLabel(s) {
    return String(s || "")
      .replace(/\b(every day|daily|every morning|every night|every evening|every weekdays?|every weekends?|weekdays|weekends|tomorrow|today)\b/gi, " ")
      .replace(/\b(at|by|for|around)\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi, " ")
      .replace(/\bin\s+\d+\s*(minutes?|mins?|hours?|hrs?)\b/gi, " ")
      .replace(/\s+/g, " ").replace(/^[\s,.-]+|[\s,.-]+$/g, "").trim();
  }
  function capitalise(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }
  function parseRoutineRequest(text, now) {
    now = now || new Date();
    var raw = String(text || "").trim();
    var t = raw.toLowerCase();
    if (!t) return null;
    if (/^(remember that|remember my|my favourite|i live|i like)\b/.test(t)) return null;

    if (/\b(snooze)\b/.test(t)) {
      var sm = t.match(/(\d+)\s*(minutes?|mins?)/);
      return { type: "snooze", minutes: sm ? clamp(+sm[1], 1, 240) : 5 };
    }
    var del = t.match(/\b(?:delete|remove|cancel|clear)\s+(?:the\s+|my\s+)?(.+?)\s+reminder\b/) ||
      t.match(/\b(?:delete|remove|cancel)\s+(?:the\s+|my\s+)?reminder\s+(?:to\s+|for\s+)?(.+)$/);
    if (del) return { type: "delete", query: cleanLabel(del[1]) };
    if (/\b(my reminders|list (my )?reminders|what reminders|show reminders|wetin you go remind|reminders i (have|get))\b/.test(t))
      return { type: "list" };
    if (/\b(open|show)\b.*\b(routine|reminders?|my day)\b/.test(t) ||
        /^(routine|reminders?|my day)$/.test(t) ||
        /\bdaily routine\b/.test(t))
      return { type: "open" };

    var label = null, m;
    if ((m = raw.match(/\bremind me\s+(?:make i|say make i|to|about|for)\s+(.+)$/i)))
      label = m[1];
    else if ((m = raw.match(/\b(?:set|create|add)\s+(?:a\s+|an\s+)?(?:reminder|alarm)\s+(?:to|for)\s+(.+)$/i)))
      label = m[1];
    else if ((m = raw.match(/\bwake me(?: up)?\b(.*)$/i)))
      label = "wake up" + (m[1] || "");
    else if ((m = raw.match(/\b(?:set\s+)?(?:an?\s+)?alarm\s+(?:for|at)\s+(.+)$/i)))
      label = "alarm " + m[1];
    else if ((m = raw.match(/\bremind me\s+in\s+\d+\s*(?:minutes?|mins?|hours?|hrs?)\s+(?:to\s+)?(.+)$/i)))
      label = m[1];
    if (label === null) return null;

    var repeat = "once";
    if (/\b(every day|daily|every morning|every night|every evening)\b/.test(t)) repeat = "daily";
    else if (/\bweekdays?\b/.test(t)) repeat = "weekdays";
    else if (/\bweekends?\b/.test(t)) repeat = "weekends";

    var time = null, when = null;
    var rel = t.match(/\bin\s+(\d+)\s*(minutes?|mins?|hours?|hrs?)\b/);
    if (rel) {
      var mins = +rel[1] * (/hour|hr/.test(rel[2]) ? 60 : 1);
      when = new Date(now.getTime() + clamp(mins, 1, 10080) * 60000);
      time = timeOf(when);
      if (repeat === "once" && when.getDate() !== now.getDate()) {
        /* tomorrow-ish once: keep clock time, createdAt guard handles due */
      }
    } else {
      time = parseClock(t);
      if (!time) return { type: "need-time", label: capitalise(cleanLabel(label)) };
      when = atTime(now, time);
      if (/\btomorrow\b/.test(t)) when = addDays(when, 1);
      else if (repeat === "once" && when.getTime() <= now.getTime())
        when = addDays(when, 1);
    }
    var clean = capitalise(cleanLabel(label));
    if (!clean || /^(alarm)$/i.test(clean)) clean = "Alarm";
    return { type: "add", label: clean, time: time, repeat: repeat,
      icon: guessIcon(clean), when: when };
  }
  function findByQuery(state, query) {
    var q = String(query || "").toLowerCase().trim();
    if (!q) return null;
    var exact = state.reminders.filter(function (r) {
      return r.label.toLowerCase() === q;
    })[0];
    if (exact) return exact;
    return state.reminders.filter(function (r) {
      return r.label.toLowerCase().indexOf(q) >= 0 ||
        q.indexOf(r.label.toLowerCase()) >= 0;
    })[0] || null;
  }

  return {
    REPEATS: REPEATS, REMINDER_ICONS: REMINDER_ICONS, SOUNDS: SOUNDS,
    TEMPLATES: TEMPLATES, PRESETS: PRESETS, CARE: CARE,
    CARE_HALF: CARE_HALF, MAX_REMINDERS: MAX_REMINDERS,
    repeatById: repeatById, soundById: soundById, presetById: presetById,
    careById: careById, dateKey: dateKey, formatTime: formatTime,
    countdownLabel: countdownLabel, validTime: validTime, timeOf: timeOf,
    normaliseRoutine: normaliseRoutine, addReminder: addReminder,
    removeReminder: removeReminder, toggleReminder: toggleReminder,
    snoozeReminder: snoozeReminder, fireReminder: fireReminder,
    completeReminder: completeReminder, applyPreset: applyPreset,
    nextOccurrence: nextOccurrence, dueOccurrence: dueOccurrence,
    dueReminders: dueReminders, sortedReminders: sortedReminders,
    nextReminder: nextReminder, careCount: careCount, markCare: markCare,
    streak: streak, weekDots: weekDots, summary: summary,
    parseRoutineRequest: parseRoutineRequest, parseClock: parseClock,
    guessIcon: guessIcon, findByQuery: findByQuery
  };
});
