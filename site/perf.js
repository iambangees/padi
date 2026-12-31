/* Padi performance + hardening (Day 10) — pure logic, no DOM.
   Works in browser (window.PadiPerf) and Node (module.exports).
   Three jobs:
   1. Adaptive render quality: four tiers (pixel ratio, shadow size,
      frame cap) and a governor that steps down fast when frames run
      slow and climbs back only after sustained headroom, so a weak
      phone stays smooth and a strong one stays pretty. Manual modes
      pin a tier; Auto also respects a low, unplugged battery.
   2. Save hardening: every loaded field is type-checked and clamped,
      so a corrupt or hand-edited save can never poison the app with
      NaN coins or a 10,000-character pet name.
   3. Backups: a wrapped, validated export the owner can keep and
      restore on another phone. Nothing ever leaves the device unless
      the owner downloads the file themselves. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiPerf = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function isNum(v) { return typeof v === "number" && isFinite(v); }

  /* ---------- quality tiers ---------- */
  var TIERS = [
    { id: "high", name: "High", pixelRatio: 2, shadow: 1024, fpsCap: 0,
      blurb: "Sharpest picture, full shadows" },
    { id: "balanced", name: "Balanced", pixelRatio: 1.5, shadow: 512, fpsCap: 0,
      blurb: "Softer edges, lighter shadows" },
    { id: "light", name: "Light", pixelRatio: 1.25, shadow: 512, fpsCap: 0,
      blurb: "Easier on older phones" },
    { id: "saver", name: "Battery saver", pixelRatio: 1, shadow: 0, fpsCap: 30,
      blurb: "No shadows, 30 frames a second" }
  ];
  var MODES = [
    { id: "auto", name: "Auto", icon: "gauge",
      blurb: "Watches the frame rate and adjusts itself" },
    { id: "smooth", name: "Smoothest", icon: "bolt",
      blurb: "Always full quality, whatever it costs" },
    { id: "balanced", name: "Balanced", icon: "sliders",
      blurb: "A steady middle setting" },
    { id: "saver", name: "Battery saver", icon: "leaf",
      blurb: "Gentlest on battery and heat" }
  ];
  var MODE_TIER = { smooth: 0, balanced: 1, saver: 3 };

  function modeById(id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[0];
  }
  function tierByIndex(i) { return TIERS[clamp(Math.round(i) || 0, 0, TIERS.length - 1)]; }

  /* Where Auto starts, from what the phone tells us. Unknown hints
     mean "assume fine" — the governor will correct within seconds. */
  function initialTier(hints) {
    hints = hints || {};
    var score = 0;
    if (isNum(hints.deviceMemory)) {
      if (hints.deviceMemory <= 1) score += 3;
      else if (hints.deviceMemory <= 2) score += 2;
      else if (hints.deviceMemory <= 4) score += 1;
    }
    if (isNum(hints.hardwareConcurrency)) {
      if (hints.hardwareConcurrency <= 2) score += 2;
      else if (hints.hardwareConcurrency <= 4) score += 1;
    }
    if (isNum(hints.pixelRatio) && isNum(hints.screenPixels)) {
      /* a huge, dense screen is the most expensive thing we draw */
      if (hints.pixelRatio >= 3 && hints.screenPixels > 2400000) score += 1;
    }
    if (hints.saveData) score += 1;
    return clamp(score, 0, TIERS.length - 1);
  }

  /* A low, unplugged battery caps Auto at Light or deeper. Charging
     or unknown battery means no cap. */
  function batteryFloor(level, charging) {
    if (!isNum(level) || charging) return 0;
    if (level <= 0.12) return 3;
    if (level <= 0.25) return 2;
    return 0;
  }

  /* The governor: feed it every frame's milliseconds. It judges in
     windows so one hitch (a photo snap, a GC pause) never flips the
     tier, steps down after a single bad window, and steps up only
     after three good ones in a row, with a cooldown after any change
     so it cannot oscillate. Returns the new tier index on a change,
     or null. */
  var WINDOW = 60;          /* frames per judgement */
  var SLOW_MS = 26;         /* window average above this: step down */
  var FAST_MS = 12.5;       /* window average below this: headroom */
  var GOOD_WINDOWS = 3;     /* good windows needed to step up */
  var COOLDOWN = 240;       /* frames to sit still after a change */

  function createGovernor(mode, hints) {
    var gov = {
      mode: modeById(mode).id,
      tier: 0,
      floor: 0,             /* battery floor, Auto only */
      emaMs: 16.7,
      frames: 0,
      changes: 0,
      _sum: 0, _count: 0, _good: 0, _cool: 0
    };
    gov.tier = gov.mode === "auto" ? initialTier(hints) : MODE_TIER[gov.mode];

    gov.setMode = function (nextMode, nextHints) {
      gov.mode = modeById(nextMode).id;
      gov._sum = 0; gov._count = 0; gov._good = 0; gov._cool = 0;
      var t = gov.mode === "auto" ? initialTier(nextHints) : MODE_TIER[gov.mode];
      if (gov.mode === "auto") t = Math.max(t, gov.floor);
      if (t !== gov.tier) { gov.tier = t; gov.changes++; return t; }
      return null;
    };
    gov.setBattery = function (level, charging) {
      gov.floor = batteryFloor(level, charging);
      if (gov.mode === "auto" && gov.tier < gov.floor) {
        gov.tier = gov.floor; gov.changes++; gov._cool = COOLDOWN;
        return gov.tier;
      }
      return null;
    };
    gov.feed = function (ms) {
      if (!isNum(ms) || ms <= 0) return null;
      /* ignore tab-switch-sized gaps; they say nothing about the GPU */
      if (ms > 250) return null;
      gov.frames++;
      gov.emaMs += (ms - gov.emaMs) * 0.05;
      if (gov.mode !== "auto") return null;
      if (gov._cool > 0) { gov._cool--; return null; }
      gov._sum += ms; gov._count++;
      if (gov._count < WINDOW) return null;
      var avg = gov._sum / gov._count;
      gov._sum = 0; gov._count = 0;
      if (avg > SLOW_MS && gov.tier < TIERS.length - 1) {
        gov.tier++; gov.changes++; gov._good = 0; gov._cool = COOLDOWN;
        return gov.tier;
      }
      if (avg < FAST_MS && gov.tier > Math.max(0, gov.floor)) {
        gov._good++;
        if (gov._good >= GOOD_WINDOWS) {
          gov.tier--; gov.changes++; gov._good = 0; gov._cool = COOLDOWN;
          return gov.tier;
        }
      } else {
        gov._good = 0;
      }
      return null;
    };
    gov.fps = function () { return gov.emaMs > 0 ? 1000 / gov.emaMs : 0; };
    gov.snapshot = function () {
      return { mode: gov.mode, tier: gov.tier, tierId: TIERS[gov.tier].id,
        fps: Math.round(gov.fps()), frameMs: Math.round(gov.emaMs * 10) / 10,
        frames: gov.frames, changes: gov.changes, floor: gov.floor };
    };
    return gov;
  }

  /* ---------- save hardening ---------- */
  function cleanString(v, max, fallback) {
    if (typeof v !== "string") return fallback;
    var s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
    return s || fallback;
  }
  function cleanBool(v, fallback) { return typeof v === "boolean" ? v : fallback; }
  function cleanInt(v, lo, hi, fallback) {
    return isNum(v) ? clamp(Math.round(v), lo, hi) : fallback;
  }
  function cleanMeter(v, fallback) {
    return isNum(v) ? clamp(v, 0, 100) : fallback;
  }

  /* Validate the core fields of a loaded save in place-ish: returns a
     fresh object with only known-good values. Subsystem states
     (games, shop, music...) keep their own normalisers. */
  function sanitiseCore(raw) {
    raw = (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {};
    var meters = (raw.meters && typeof raw.meters === "object") ? raw.meters : {};
    return {
      petName: cleanString(raw.petName, 16, "Padi"),
      userName: cleanString(raw.userName, 24, ""),
      pidgin: cleanBool(raw.pidgin, false),
      tts: cleanBool(raw.tts, true),
      sound: cleanBool(raw.sound, true),
      pattern: cleanBool(raw.pattern, true),
      voiceStyle: cleanString(raw.voiceStyle, 24, "chipmunk"),
      voicePitch: cleanInt(raw.voicePitch, 50, 160, 100),
      fur: cleanString(raw.fur, 24, "orange"),
      outfit: cleanString(raw.outfit, 24, "none"),
      room: cleanString(raw.room, 24, "living"),
      movement: ["wander", "stay", "zoomies"].indexOf(raw.movement) >= 0
        ? raw.movement : "wander",
      quality: modeById(raw.quality).id,
      motionFeel: ["calm", "natural", "bouncy"].indexOf(raw.motionFeel) >= 0
        ? raw.motionFeel : "natural",
      meters: {
        hunger: cleanMeter(meters.hunger, 72),
        happiness: cleanMeter(meters.happiness, 78),
        energy: cleanMeter(meters.energy, 80)
      },
      coins: cleanInt(raw.coins, 0, 1000000, 40),
      xp: cleanInt(raw.xp, 0, 10000000, 0),
      level: cleanInt(raw.level, 1, 999, 1),
      lastSeen: isNum(raw.lastSeen) && raw.lastSeen > 0 ? raw.lastSeen : 0,
      lastDay: cleanString(raw.lastDay, 40, ""),
      greetedDay: cleanString(raw.greetedDay, 40, ""),
      lastChatIntent: cleanString(raw.lastChatIntent, 40, ""),
      lastChatAction: cleanString(raw.lastChatAction, 40, ""),
      lastPickText: cleanString(raw.lastPickText, 200, "")
    };
  }

  /* ---------- backups ---------- */
  var BACKUP_KIND = "padi-backup";
  var MAX_BACKUP_BYTES = 512 * 1024;

  function makeBackup(state, now) {
    return {
      app: "padi", kind: BACKUP_KIND, version: 1,
      savedAt: new Date(isNum(now) ? now : Date.now()).toISOString(),
      state: state
    };
  }
  /* Accepts a wrapped backup or a bare state object (older exports).
     Never throws: a bad file is a friendly refusal, not a crash. */
  function validateBackup(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj))
      return { ok: false, reason: "That file is not a Padi backup." };
    var state = obj.kind === BACKUP_KIND ? obj.state : obj;
    if (!state || typeof state !== "object" || Array.isArray(state))
      return { ok: false, reason: "That backup has no Padi inside it." };
    if (obj.kind === BACKUP_KIND && obj.app !== "padi")
      return { ok: false, reason: "That backup belongs to another app." };
    var looksLikePadi = "petName" in state || "meters" in state ||
      "coins" in state || "shop" in state;
    if (!looksLikePadi)
      return { ok: false, reason: "That file does not look like a Padi save." };
    var bytes = 0;
    try { bytes = JSON.stringify(state).length; } catch (e) {
      return { ok: false, reason: "That backup could not be read." };
    }
    if (bytes > MAX_BACKUP_BYTES)
      return { ok: false, reason: "That backup is too large to be a Padi save." };
    return { ok: true, state: state, savedAt: obj.savedAt || "",
      core: sanitiseCore(state) };
  }
  function formatBytes(n) {
    if (!isNum(n) || n < 0) return "0 B";
    if (n < 1024) return Math.round(n) + " B";
    if (n < 1024 * 1024) return (Math.round(n / 102.4) / 10) + " KB";
    return (Math.round(n / 104857.6) / 10) + " MB";
  }

  /* ---------- chat requests ---------- */
  function parsePerfRequest(text) {
    if (typeof text !== "string") return null;
    var t = " " + text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\s+/g, " ").trim() + " ";
    if (/\b(battery saver|save battery|save my battery|low power|gentle mode)\b/.test(t))
      return { type: "mode", mode: "saver" };
    if (/\b(smoothest|full quality|best quality|max quality|high quality)\b/.test(t))
      return { type: "mode", mode: "smooth" };
    if (/\b(balanced mode|balance mode)\b/.test(t))
      return { type: "mode", mode: "balanced" };
    if (/\b(auto quality|auto mode|automatic quality)\b/.test(t))
      return { type: "mode", mode: "auto" };
    if (/\b(how fast are you|frame rate|fps|performance mode|quality mode)\b/.test(t))
      return { type: "status" };
    if (/\b(back ?up|download backup|save my progress)\b/.test(t))
      return { type: "backup" };
    return null;
  }

  return {
    TIERS: TIERS, MODES: MODES,
    parsePerfRequest: parsePerfRequest,
    modeById: modeById, tierByIndex: tierByIndex,
    initialTier: initialTier, batteryFloor: batteryFloor,
    createGovernor: createGovernor,
    sanitiseCore: sanitiseCore,
    makeBackup: makeBackup, validateBackup: validateBackup,
    formatBytes: formatBytes, MAX_BACKUP_BYTES: MAX_BACKUP_BYTES
  };
});
