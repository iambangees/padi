/* Padi Day 11 — existing-feature polish audit, pure logic.
   Boot watchdog stages, sheet drag-to-close decisions, first-tap hint
   sequence, toast timing and scroll-fade affordances. No DOM here so
   every rule is unit-testable; app.js wires it to the real UI. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.PadiPolish = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Boot: a friendly loading face, a slow-connection note, then an
     honest stuck state with a reload path — never a silent blank. */
  var BOOT_SLOW_MS = 6000, BOOT_STUCK_MS = 14000;
  function bootStage(elapsedMs, ready) {
    if (ready) return "ready";
    var t = Math.max(0, Number(elapsedMs) || 0);
    if (t >= BOOT_STUCK_MS) return "stuck";
    if (t >= BOOT_SLOW_MS) return "slow";
    return "loading";
  }
  function bootMessage(stage, petName) {
    var name = petName || "Padi";
    if (stage === "slow")
      return "Still waking " + name + " up — slow connection? Hang on a little.";
    if (stage === "stuck")
      return name + " is taking too long to wake. Check your connection, then reload.";
    if (stage === "ready") return name + " is awake.";
    return "Waking " + name + " up...";
  }

  /* Sheet drag: follow the finger, resist the wrong way, close past a
     distance OR a flick, otherwise snap back. */
  var SHEET_CLOSE_PX = 92, SHEET_FLICK_PX_PER_MS = 0.55;
  function sheetDragOffset(delta) {
    var d = Number(delta) || 0;
    if (d >= 0) return d;                 /* towards close: 1:1 */
    return Math.max(-28, d * 0.22);       /* away: rubber-band */
  }
  function sheetDragDecision(delta, velocityPxPerMs, sheetSize) {
    var d = Number(delta) || 0, v = Number(velocityPxPerMs) || 0;
    var size = Math.max(0, Number(sheetSize) || 0);
    var threshold = size ? Math.min(SHEET_CLOSE_PX, size * 0.32) : SHEET_CLOSE_PX;
    if (d >= threshold) return "close";
    if (d > 24 && v >= SHEET_FLICK_PX_PER_MS) return "close";
    return "snap";
  }

  /* First-tap path: one gentle hint at a time, each retired by doing
     the thing, gone forever after the tour. Returning owners who
     already know Padi never see it (hintStep starts past the end when
     a save already has history — app.js decides). */
  var HINTS = [
    { id: "poke", text: "Tap Padi — head, body or belly. Or tap the floor, he walks there" },
    { id: "talk", text: "Now tap Talk and say something — he repeats it back" },
    { id: "tabs", text: "The tabs below open Chat, Feed, Tricks, Music, Photo, Games, Style and Day" },
    { id: "explore", text: "Games and Music hide in the tabs too — coins live there. Drag a panel handle down to close it" }
  ];
  function normaliseHintStep(v) {
    var n = Math.floor(Number(v));
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, HINTS.length);
  }
  function hintAt(step) {
    var s = normaliseHintStep(step);
    return s < HINTS.length ? HINTS[s] : null;
  }
  /* Advance only when the owner did the thing the current hint asks. */
  function advanceHint(step, doneId) {
    var s = normaliseHintStep(step), h = hintAt(s);
    if (h && h.id === doneId) return s + 1;
    return s;
  }

  /* Toasts: long messages and undo actions get time to be read/tapped. */
  function toastMs(text, hasAction) {
    var len = String(text || "").length;
    var ms = 3000 + Math.min(2600, len * 28);
    if (hasAction) ms = Math.max(ms, 6500);
    return ms;
  }

  /* Scroll affordance: fade an edge only while more content hides
     beyond it, so the action bar / tab dock never look finished when
     they are not. */
  function scrollFades(scrollLeft, scrollWidth, clientWidth) {
    var sl = Math.max(0, Number(scrollLeft) || 0);
    var sw = Number(scrollWidth) || 0, cw = Number(clientWidth) || 0;
    if (sw <= cw + 2) return { left: false, right: false, scrollable: false };
    return {
      left: sl > 6,
      right: sl < sw - cw - 6,
      scrollable: true
    };
  }

  /* Meters announced to screen readers as real values, clamped. */
  function meterValue(v) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(100, n));
  }

  return {
    BOOT_SLOW_MS: BOOT_SLOW_MS, BOOT_STUCK_MS: BOOT_STUCK_MS,
    bootStage: bootStage, bootMessage: bootMessage,
    SHEET_CLOSE_PX: SHEET_CLOSE_PX, SHEET_FLICK_PX_PER_MS: SHEET_FLICK_PX_PER_MS,
    sheetDragOffset: sheetDragOffset, sheetDragDecision: sheetDragDecision,
    HINTS: HINTS, normaliseHintStep: normaliseHintStep,
    hintAt: hintAt, advanceHint: advanceHint,
    toastMs: toastMs, scrollFades: scrollFades, meterValue: meterValue
  };
});
