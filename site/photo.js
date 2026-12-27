/* Padi photo studio (Day 8) — pure logic, no DOM.
   Works in browser (window.PadiPhoto) and Node (module.exports) for tests.
   Camera AR-ish photo mode: the live camera (or an uploaded picture, a
   gradient backdrop, or Padi's own room) goes behind the transparent 3D
   pet, and the app composites the shot on a 2D canvas. This module owns
   the catalogue (backdrops, frames, filters, stickers, poses), the
   cover-crop maths, placement clamping, rewards and chat parsing.
   Honest limit: it is AR-ish, not true AR — Padi is a 3D overlay you
   drag and scale by hand; nothing tracks faces or surfaces, and photos
   never leave the device unless you save or share them yourself. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiPhoto = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* ---------- backdrops ----------
     camera: live video. upload: your own picture. room: Padi's 3D room
     stays visible. gradient ids paint a scene behind the transparent pet. */
  var BACKDROPS = [
    { id: "camera", name: "Camera", icon: "camera",
      desc: "Live camera behind Padi. Selfie time." },
    { id: "room", name: "His room", icon: "home",
      desc: "The room he is in, no camera needed." },
    { id: "upload", name: "Your photo", icon: "image",
      desc: "Pick a picture and Padi jumps into it." },
    { id: "sunset", name: "Sunset", icon: "sun",
      desc: "Warm evening gradient with a low sun.",
      stops: ["#2b1b4d", "#8e2a63", "#e2607a", "#ffb84d"], sun: "#ffd166" },
    { id: "meadow", name: "Meadow", icon: "leaf",
      desc: "Fresh green hills under a blue sky.",
      stops: ["#7fd0f2", "#b8ecff", "#8fe3a8", "#3fae6a"], sun: "#fff3b0" },
    { id: "night", name: "Starlight", icon: "moon",
      desc: "Deep night blue with stars.",
      stops: ["#0b1030", "#1d2748", "#33477e", "#5b4a8a"], stars: true },
    { id: "candy", name: "Candy", icon: "heart",
      desc: "Sweet pink studio glow.",
      stops: ["#ff9db0", "#ffc4d6", "#ffe3ec", "#fff6f9"] },
    { id: "studio", name: "Studio", icon: "sparkle",
      desc: "Clean spotlight, portrait style.",
      stops: ["#3a466e", "#232f57", "#141b33", "#0d1226"], spotlight: true }
  ];
  function backdropById(id) {
    for (var i = 0; i < BACKDROPS.length; i++)
      if (BACKDROPS[i].id === id) return BACKDROPS[i];
    return BACKDROPS[0];
  }
  function isGradientBackdrop(id) { return !!backdropById(id).stops; }

  /* ---------- frames (drawn on the finished photo) ---------- */
  var FRAMES = [
    { id: "none", name: "No frame", icon: "x" },
    { id: "classic", name: "Classic", icon: "frame" },
    { id: "polaroid", name: "Polaroid", icon: "image" },
    { id: "sunset", name: "Sunset edge", icon: "sun" },
    { id: "night", name: "Night edge", icon: "moon" },
    { id: "confetti", name: "Confetti", icon: "party" },
    { id: "film", name: "Film strip", icon: "film" }
  ];
  function frameById(id) {
    for (var i = 0; i < FRAMES.length; i++)
      if (FRAMES[i].id === id) return FRAMES[i];
    return FRAMES[0];
  }

  /* ---------- filters (CSS filter strings, preview + capture) ---------- */
  var FILTERS = [
    { id: "none", name: "Natural", css: "none" },
    { id: "warm", name: "Warm", css: "sepia(.28) saturate(1.25) hue-rotate(-8deg) brightness(1.04)" },
    { id: "vivid", name: "Vivid", css: "saturate(1.55) contrast(1.12) brightness(1.03)" },
    { id: "soft", name: "Soft glow", css: "brightness(1.09) contrast(.92) saturate(1.12)" },
    { id: "vintage", name: "Vintage", css: "sepia(.55) contrast(1.05) brightness(.96) saturate(.85)" },
    { id: "cool", name: "Cool", css: "hue-rotate(14deg) saturate(1.08) brightness(1.02) contrast(1.04)" },
    { id: "mono", name: "Mono", css: "grayscale(1) contrast(1.14) brightness(1.03)" }
  ];
  function filterById(id) {
    for (var i = 0; i < FILTERS.length; i++)
      if (FILTERS[i].id === id) return FILTERS[i];
    return FILTERS[0];
  }

  /* ---------- aspect ratios ---------- */
  var ASPECTS = [
    { id: "portrait", name: "4:5", w: 4, h: 5 },
    { id: "square", name: "1:1", w: 1, h: 1 },
    { id: "story", name: "9:16", w: 9, h: 16 },
    { id: "wide", name: "16:9", w: 16, h: 9 }
  ];
  function aspectById(id) {
    for (var i = 0; i < ASPECTS.length; i++)
      if (ASPECTS[i].id === id) return ASPECTS[i];
    return ASPECTS[0];
  }
  /* Output pixel size: long edge capped so files stay phone-friendly. */
  function outputSize(aspectId, longEdge) {
    var a = aspectById(aspectId), cap = longEdge || 1280;
    if (a.w >= a.h) return { w: cap, h: Math.round(cap * a.h / a.w) };
    return { w: Math.round(cap * a.w / a.h), h: cap };
  }

  /* ---------- poses (3D action + face) ---------- */
  var POSES = [
    { id: "wave", name: "Wave", icon: "wave", action: "wave", expression: "joyful" },
    { id: "happy", name: "Big smile", icon: "faceJoy", action: "happy", expression: "joyful" },
    { id: "love", name: "Love eyes", icon: "faceLove", action: "pokeBelly", expression: "love" },
    { id: "jump", name: "Jump", icon: "jump", action: "jump", expression: "playful" },
    { id: "backflip", name: "Backflip", icon: "flip", action: "backflip", expression: "surprised" },
    { id: "spin", name: "Spin", icon: "spin", action: "spin", expression: "playful" },
    { id: "dance", name: "Dance", icon: "dance", action: "dance", expression: "playful" },
    { id: "sing", name: "Sing", icon: "mic", action: "sing", expression: "joyful" },
    { id: "laugh", name: "Laugh", icon: "laugh", action: "laugh", expression: "joyful" },
    { id: "wink", name: "Wink", icon: "faceWink", action: "wave", expression: "playful" },
    { id: "proud", name: "Proud", icon: "faceProud", action: "happy", expression: "proud" },
    { id: "sleep", name: "Sleepy", icon: "moon", action: "sleep", expression: "sleepy" }
  ];
  function poseById(id) {
    for (var i = 0; i < POSES.length; i++)
      if (POSES[i].id === id) return POSES[i];
    return POSES[0];
  }

  /* ---------- stickers (drawn shapes, preset spots) ----------
     x/y are fractions of the photo; size is a fraction of the width. */
  var STICKERS = [
    { id: "hearts", name: "Hearts", icon: "heart", colour: "#ff5c8f",
      spots: [[.12, .14, .11], [.88, .2, .09], [.8, .1, .065]] },
    { id: "stars", name: "Stars", icon: "star", colour: "#ffd166",
      spots: [[.1, .12, .1], [.9, .14, .12], [.16, .3, .06], [.86, .34, .06]] },
    { id: "paws", name: "Paw prints", icon: "paw", colour: "#ffb84d",
      spots: [[.12, .86, .11], [.24, .78, .085], [.88, .88, .1]] },
    { id: "notes", name: "Music notes", icon: "music", colour: "#4fe0c0",
      spots: [[.86, .16, .11], [.74, .08, .08], [.12, .2, .085]] },
    { id: "sparkles", name: "Sparkles", icon: "sparkle", colour: "#c39bff",
      spots: [[.14, .16, .1], [.88, .3, .09], [.8, .12, .065], [.08, .38, .06]] },
    { id: "fish", name: "Fish", icon: "fish", colour: "#5cc8ff",
      spots: [[.13, .84, .13], [.87, .82, .11]] }
  ];
  function stickerById(id) {
    for (var i = 0; i < STICKERS.length; i++)
      if (STICKERS[i].id === id) return STICKERS[i];
    return null;
  }

  var TIMERS = [
    { id: 0, name: "Off" }, { id: 3, name: "3s" },
    { id: 5, name: "5s" }, { id: 10, name: "10s" }
  ];

  /* ---------- placement ----------
     x/y in 3D world units relative to centre stage; scale multiplies
     Padi's size. Drag and pinch in the app feed these. */
  var PLACEMENT = { x: 0, y: 0, scale: 1 };
  function clampPlacement(p) {
    p = p || {};
    return {
      x: clamp(isFinite(p.x) ? p.x : 0, -2.4, 2.4),
      y: clamp(isFinite(p.y) ? p.y : 0, -1.5, 1.9),
      scale: clamp(isFinite(p.scale) ? p.scale : 1, 0.45, 1.8)
    };
  }
  /* Screen-fraction of Padi's feet, for the soft ground shadow.
     Calibrated to the pet camera (lookAt y 1.9, fov 38): feet sit near
     84% of the height at placement y 0 (visible height ~6.5 world
     units, width ~5.2 at 4:5), and world +y moves him up. */
  function feetFraction(p) {
    var c = clampPlacement(p);
    return {
      x: clamp(0.5 + c.x * 0.19, 0.04, 0.96),
      y: clamp(0.845 - c.y * 0.155, 0.1, 0.98),
      w: 0.34 * c.scale
    };
  }

  /* ---------- cover-crop maths ----------
     Source rect that fills dstW x dstH without distortion (object-fit:
     cover). Used for camera frames and uploaded pictures alike. */
  function coverCrop(srcW, srcH, dstW, dstH) {
    if (!(srcW > 0) || !(srcH > 0) || !(dstW > 0) || !(dstH > 0))
      return { sx: 0, sy: 0, sw: Math.max(srcW, 0), sh: Math.max(srcH, 0) };
    var scale = Math.max(dstW / srcW, dstH / srcH);
    var sw = dstW / scale, sh = dstH / scale;
    return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw: sw, sh: sh };
  }

  /* ---------- persisted studio state ---------- */
  function normalisePhoto(raw) {
    raw = (raw && typeof raw === "object") ? raw : {};
    var stickers = Array.isArray(raw.stickers)
      ? raw.stickers.filter(function (id) { return !!stickerById(id); })
      : ["hearts"];
    var timer = [0, 3, 5, 10].indexOf(raw.timer) >= 0 ? raw.timer : 0;
    return {
      backdrop: backdropById(raw.backdrop).id,
      frame: frameById(raw.frame).id,
      filter: filterById(raw.filter).id,
      aspect: aspectById(raw.aspect).id,
      pose: poseById(raw.pose).id,
      stickers: stickers.slice(0, STICKERS.length),
      timer: timer,
      burst: !!raw.burst,
      grid: raw.grid !== false,
      mirror: raw.mirror !== false,
      flipPadi: !!raw.flipPadi,
      caption: typeof raw.caption === "string" ? raw.caption.slice(0, 60) : "",
      dateStamp: raw.dateStamp !== false,
      placement: clampPlacement(raw.placement),
      photos: Math.max(0, Math.floor(raw.photos) || 0),
      photosToday: Math.max(0, Math.floor(raw.photosToday) || 0),
      lastPhotoDay: typeof raw.lastPhotoDay === "string" ? raw.lastPhotoDay : "",
      coinsEarned: Math.max(0, Math.floor(raw.coinsEarned) || 0)
    };
  }

  /* First three photos of the day pay coins; every photo pays a little XP
     and happiness. Stops the shutter becoming a coin farm. */
  function rewardFor(photosToday) {
    var n = Math.max(0, Math.floor(photosToday) || 0);
    return { coins: n < 3 ? 5 : 0, xp: 4, happy: 2 };
  }
  function recordPhoto(state, dayLabel) {
    var s = normalisePhoto(state);
    if (s.lastPhotoDay !== dayLabel) { s.photosToday = 0; s.lastPhotoDay = dayLabel; }
    var reward = rewardFor(s.photosToday);
    s.photos += 1; s.photosToday += 1; s.coinsEarned += reward.coins;
    return { state: s, reward: reward };
  }

  function fileName(petName, date) {
    var base = String(petName || "padi").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "padi";
    var d = date || new Date();
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return base + "-photo-" + d.getFullYear() + pad(d.getMonth() + 1) +
      pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()) +
      pad(d.getSeconds()) + ".png";
  }

  /* ---------- chat parsing ----------
     "take a photo", "selfie", "say cheese", "make we snap"... Returns
     {type:"open"} or {type:"pose", id} or null. Deliberately leaves
     "my favourite picture is..." style memory talk alone. */
  function parsePhotoRequest(text) {
    var t = " " + String(text || "").toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
    if (/\b(favourite|favorite|remember|what is my|whats my)\b/.test(t)) return null;
    var poseMatch = t.match(/\b(?:pose|photo|picture|snap|selfie)\b.*\b(wave|jump|backflip|spin|dance|sing|laugh|wink|sleep|proud)\b/) ||
      t.match(/\b(wave|jump|backflip|spin|dance|sing|laugh|wink|sleep|proud)\b.*\b(?:photo|picture|snap|selfie|pose)\b/);
    if (poseMatch) {
      var id = poseMatch[1] === "sleep" ? "sleep" : poseMatch[1];
      return { type: "pose", id: poseById(id).id };
    }
    if (/\b(take|snap|shoot|make)\b.*\b(photo|picture|selfie|pic)\b/.test(t) ||
        /\b(photo|picture|selfie) (mode|time|studio)\b/.test(t) ||
        /\b(open|start|show)\b.*\b(camera|photo studio|photo mode)\b/.test(t) ||
        /\bsay cheese\b/.test(t) || /\bcheese\b/.test(t) && /\b(photo|picture|snap|camera)\b/.test(t) ||
        /\bmake we snap\b/.test(t) || /\bsnap (me|us|am)\b/.test(t) ||
        /^\s*(selfie|photo|picture|snap)\s*$/.test(t.trim()) ||
        /\bi wan (snap|take picture)\b/.test(t)) {
      return { type: "open" };
    }
    return null;
  }

  return {
    BACKDROPS: BACKDROPS, backdropById: backdropById,
    isGradientBackdrop: isGradientBackdrop,
    FRAMES: FRAMES, frameById: frameById,
    FILTERS: FILTERS, filterById: filterById,
    ASPECTS: ASPECTS, aspectById: aspectById, outputSize: outputSize,
    POSES: POSES, poseById: poseById,
    STICKERS: STICKERS, stickerById: stickerById,
    TIMERS: TIMERS, PLACEMENT: PLACEMENT,
    clampPlacement: clampPlacement, feetFraction: feetFraction,
    coverCrop: coverCrop, normalisePhoto: normalisePhoto,
    rewardFor: rewardFor, recordPhoto: recordPhoto,
    fileName: fileName, parsePhotoRequest: parsePhotoRequest,
    clamp: clamp
  };
});
