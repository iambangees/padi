/* Padi animation maths — pure helpers for squash-stretch springs,
   secondary-motion lag, action blending and room wandering.
   Works in browser (window.PadiAnim) and Node (module.exports) for tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiAnim = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* Frame-rate independent smoothing: damp(current, target, rate, dt).
     rate ~ 2 is lazy, ~10 is snappy. Never overshoots. */
  function damp(current, target, rate, dt) {
    if (!(dt > 0)) return current;
    return lerp(current, target, 1 - Math.exp(-rate * dt));
  }

  function smoothstep(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  /* Action blend envelope: fades an action pose in over attackSec and
     back out over releaseSec so tricks never snap on or off. */
  function envelope(t, dur, attackSec, releaseSec) {
    if (dur <= 0) return 0;
    var attack = attackSec == null ? 0.16 : attackSec;
    var release = releaseSec == null ? 0.24 : releaseSec;
    var inW = attack > 0 ? smoothstep(t / attack) : 1;
    var outW = release > 0 ? smoothstep((dur - t) / release) : 1;
    return clamp(Math.min(inW, outW), 0, 1);
  }

  /* One spring step (semi-implicit Euler, sub-stepped for stability).
     state {x, v}; stiffness k, damping c. Under-damped c gives the
     jelly overshoot squash-and-stretch and ear flop need. */
  function springStep(state, target, stiffness, damping, dt) {
    if (!(dt > 0)) return state;
    var steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    var h = dt / steps;
    for (var i = 0; i < steps; i++) {
      var accel = stiffness * (target - state.x) - damping * state.v;
      state.v += accel * h;
      state.x += state.v * h;
    }
    return state;
  }

  /* Volume-preserving squash: given vertical scale sy, the horizontal
     scale that keeps volume constant (squashed = wider, stretched = thinner). */
  function squashXZ(sy) {
    return 1 / Math.sqrt(clamp(sy, 0.45, 1.9));
  }

  /* Stretch target from vertical velocity: rising fast stretches tall,
     falling fast stretches a little, still air is neutral. */
  function stretchFromVelocity(vy, amount) {
    var a = amount == null ? 1 : amount;
    return clamp(1 + vy * 0.045 * a, 0.86, 1.22);
  }

  /* Landing squash impulse magnitude from impact speed (downward vy < 0). */
  function landingImpulse(vy, amount) {
    var a = amount == null ? 1 : amount;
    return -clamp(Math.abs(Math.min(vy, 0)) * 1.15, 0, 3.4) * a;
  }

  /* Walk-cycle pose at a phase (radians). Legs/arms swing in opposition,
     body bobs twice per cycle, slight forward lean and side sway.
     amplitude 0..1 scales everything (fades in/out with speed). */
  function walkPose(phase, amplitude) {
    var amp = clamp(amplitude == null ? 1 : amplitude, 0, 1.4);
    var s = Math.sin(phase), c = Math.cos(phase);
    return {
      legL: s * 0.88 * amp,
      legR: -s * 0.88 * amp,
      armL: -s * 0.68 * amp,
      armR: s * 0.68 * amp,
      bob: Math.abs(c) * 0.1 * amp,
      sway: s * 0.055 * amp,
      lean: 0.09 * amp,
      headBob: Math.abs(c) * 0.05 * amp,
      earBounce: Math.abs(c) * 0.16 * amp
    };
  }

  /* Room bounds Padi may wander in (world units, camera-friendly). */
  var BOUNDS = { x: 2.45, zMin: -0.85, zMax: 1.25 };

  function clampToRoom(x, z) {
    return {
      x: clamp(x, -BOUNDS.x, BOUNDS.x),
      z: clamp(z, BOUNDS.zMin, BOUNDS.zMax)
    };
  }

  /* Pick a wander target at least minDist from `from`, inside the room.
     rng injectable for tests. Falls back to the far side if unlucky. */
  function pickTarget(rng, from, minDist) {
    var rand = rng || Math.random;
    var need = minDist == null ? 1.25 : minDist;
    var best = null, bestDist = -1;
    for (var i = 0; i < 14; i++) {
      var cand = {
        x: (rand() * 2 - 1) * BOUNDS.x,
        z: BOUNDS.zMin + rand() * (BOUNDS.zMax - BOUNDS.zMin)
      };
      var d = Math.hypot(cand.x - from.x, cand.z - from.z);
      if (d > bestDist) { bestDist = d; best = cand; }
      if (d >= need) return cand;
    }
    return best;
  }

  /* Desired facing yaw for walking toward (dx, dz), clamped so Padi's
     face stays mostly toward camera (cute strafe-walk, never back-turned). */
  function headingFor(dx, dz, maxYaw) {
    var limit = maxYaw == null ? 0.78 : maxYaw;
    if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return 0;
    return clamp(Math.atan2(dx, Math.max(dz, 0.18)), -limit, limit);
  }

  /* Shortest signed angle from a to b, wrapped to [-PI, PI]. */
  function angleDelta(a, b) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /* Movement mode presets: speed (units/s), idle pause range, hop chance. */
  var MOVEMENT = {
    stay:    { speed: 0,    pauseMin: 0,   pauseMax: 0,   hop: 0,    label: "Stay put" },
    wander:  { speed: 0.92, pauseMin: 3.2, pauseMax: 7.5, hop: 0.12, label: "Wander" },
    zoomies: { speed: 2.35, pauseMin: 0.5, pauseMax: 1.7, hop: 0.45, label: "Zoomies" }
  };
  function movementPreset(name) { return MOVEMENT[name] || MOVEMENT.wander; }

  return {
    clamp: clamp, lerp: lerp, damp: damp, smoothstep: smoothstep,
    envelope: envelope, springStep: springStep, squashXZ: squashXZ,
    stretchFromVelocity: stretchFromVelocity, landingImpulse: landingImpulse,
    walkPose: walkPose, BOUNDS: BOUNDS, clampToRoom: clampToRoom,
    pickTarget: pickTarget, headingFor: headingFor, angleDelta: angleDelta,
    MOVEMENT: MOVEMENT, movementPreset: movementPreset
  };
});
