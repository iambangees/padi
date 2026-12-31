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

  /* ---- Day 12 natural movement ----
     Movement *feel* is separate from movement *mode* (wander/stay/
     zoomies): it shapes how every step, breath and idle shift looks.
     Calm = long slow strides, deep slow breath, small sway.
     Bouncy = short quick strides, springier ears/tail, bigger bob. */
  var FEELS = {
    calm:    { id: "calm", label: "Calm", icon: "leaf",
      blurb: "Long, slow strides and deep, quiet breathing",
      stride: 1.22, bob: 0.62, armSwing: 0.72, earFlop: 0.65,
      tailWag: 0.65, breathRate: 0.72, breathDepth: 1.25,
      idleSway: 0.6, turnLean: 0.7, accel: 0.75 },
    natural: { id: "natural", label: "Natural", icon: "paw",
      blurb: "Balanced steps, breathing and weight shifts",
      stride: 1, bob: 1, armSwing: 1, earFlop: 1,
      tailWag: 1, breathRate: 1, breathDepth: 1,
      idleSway: 1, turnLean: 1, accel: 1 },
    bouncy:  { id: "bouncy", label: "Bouncy", icon: "jump",
      blurb: "Short, springy steps with lively ears and tail",
      stride: 0.78, bob: 1.45, armSwing: 1.25, earFlop: 1.4,
      tailWag: 1.35, breathRate: 1.22, breathDepth: 0.82,
      idleSway: 1.35, turnLean: 1.25, accel: 1.3 }
  };
  var FEEL_ORDER = ["calm", "natural", "bouncy"];
  function feelById(name) { return FEELS[name] || FEELS.natural; }
  function normaliseFeel(name) { return feelById(name).id; }

  /* One breath, phase 0..1 -> -1 (empty) .. 1 (full). Inhale takes
     38% of the cycle, exhale 47%, then a soft resting pause — the
     asymmetry is what stops breathing looking like a metronome. */
  function breathCycle(phase) {
    var p = ((phase % 1) + 1) % 1;
    if (p < 0.38) return -1 + 2 * smoothstep(p / 0.38);
    if (p < 0.85) return 1 - 2 * smoothstep((p - 0.38) / 0.47);
    return -1;
  }
  /* Breath pose channels from a phase. depth scales with feel and
     exertion (0 resting .. 1 panting after zoomies). */
  function breathPose(phase, feelName, exertion) {
    var feel = feelById(feelName);
    var ex = clamp(exertion || 0, 0, 1);
    var amount = breathCycle(phase);
    var depth = feel.breathDepth * (0.75 + ex * 0.9);
    return {
      amount: amount,
      chest: amount * 0.028 * depth,      /* torso x/z expansion */
      belly: amount * 0.045 * depth,      /* belly leads the chest */
      rise: amount * 0.022 * depth,       /* whole body lifts a touch */
      shoulder: amount * 0.035 * depth,   /* shoulders ride the breath */
      head: amount * 0.018 * depth,       /* head nods with it */
      rate: feel.breathRate * (0.32 + ex * 0.55) /* cycles per second */
    };
  }

  /* Stride length grows with speed (and feel), so the gait phase rate
     derived from it keeps feet planted instead of skating: fast walks
     take longer steps, not just faster tiny ones. */
  function strideLength(speed, feelName) {
    var feel = feelById(feelName);
    return clamp((0.42 + Math.sqrt(Math.max(0, speed)) * 0.42) * feel.stride,
      0.3, 1.25);
  }
  function strideRate(speed, feelName) {
    if (!(speed > 0.01)) return 0;
    return Math.PI * 2 * speed / (2 * strideLength(speed, feelName));
  }

  /* Full gait pose: legs/arms in opposition with foot lift on the
     swing leg, hips rolling and shifting over the stance foot,
     shoulders counter-rotating against hips, head counter-rolling to
     stay level, tail counter-swinging. amplitude fades with speed. */
  function gaitPose(phase, speed, feelName) {
    var feel = feelById(feelName);
    var amp = clamp((speed || 0) / 0.92, 0, 1.35);
    var s = Math.sin(phase), c = Math.cos(phase);
    var liftL = Math.max(0, Math.sin(phase - 0.6));
    var liftR = Math.max(0, Math.sin(phase + Math.PI - 0.6));
    return {
      legL: s * 0.82 * amp, legR: -s * 0.82 * amp,
      footLiftL: liftL * liftL * 0.16 * amp,
      footLiftR: liftR * liftR * 0.16 * amp,
      legSplayL: 0.05 * amp + Math.max(0, c) * 0.05 * amp,
      legSplayR: 0.05 * amp + Math.max(0, -c) * 0.05 * amp,
      armL: -s * 0.62 * amp * feel.armSwing,
      armR: s * 0.62 * amp * feel.armSwing,
      armSplay: Math.abs(c) * 0.09 * amp * feel.armSwing,
      bob: (Math.abs(c) - 0.35) * 0.11 * amp * feel.bob,
      hipShift: s * 0.075 * amp,
      hipRoll: s * 0.075 * amp,
      shoulderYaw: -s * 0.14 * amp,
      shoulderRoll: -s * 0.045 * amp,
      headRoll: -s * 0.05 * amp,
      headBob: Math.abs(c) * 0.04 * amp * feel.bob,
      lean: (0.05 + clamp(speed || 0, 0, 2.4) * 0.045) * amp,
      tailCounter: -s * 0.34 * amp,
      earBounce: Math.abs(c) * 0.15 * amp * feel.earFlop,
      earPhase: s * 0.05 * amp * feel.earFlop
    };
  }

  /* Turning with weight: lean into the turn, crouch a little while
     pivoting, head looks where he is going before the body follows,
     tail and ears lag behind. turnRate rad/s, signed. */
  function turnPose(turnRate, speed, feelName) {
    var feel = feelById(feelName);
    var tr = clamp(turnRate || 0, -3.5, 3.5);
    var pivot = clamp(Math.abs(tr) / 2.2, 0, 1) *
      (1 - clamp((speed || 0) / 2.4, 0, 0.55));
    return {
      lean: -tr * 0.055 * feel.turnLean,
      crouch: pivot * 0.055,
      headLead: clamp(tr * 0.16, -0.42, 0.42),
      tailLag: clamp(-tr * 0.2, -0.55, 0.55),
      earLag: clamp(-tr * 0.06, -0.2, 0.2) * feel.earFlop,
      shuffle: pivot
    };
  }

  /* Acceleration weight: speeding up pitches him forward and dips
     him, stopping rocks him back — mass you can see. */
  function accelPose(speedDelta, feelName) {
    var feel = feelById(feelName);
    var a = clamp(speedDelta || 0, -3, 3);
    return {
      pitch: a * 0.028 * feel.accel,
      dip: -Math.abs(a) * 0.012 * feel.accel,
      earDrive: clamp(-a * 0.05, -0.18, 0.18) * feel.earFlop
    };
  }

  /* Idle life: slow weight shifts from foot to foot (two incommensurate
     periods so it never loops obviously), shoulders and head countering,
     arms swaying asymmetrically. t in seconds. */
  function idlePose(t, feelName) {
    var feel = feelById(feelName);
    var shift = Math.sin(t * 0.42) * 0.62 + Math.sin(t * 0.173 + 1.7) * 0.38;
    var sway = Math.sin(t * 0.9 + 0.6) * 0.5 + Math.sin(t * 0.31) * 0.5;
    return {
      weightShift: shift * feel.idleSway,
      hipX: shift * 0.085 * feel.idleSway,
      roll: shift * 0.038 * feel.idleSway,
      headTilt: -shift * 0.045 * feel.idleSway,
      headDrift: sway * 0.03 * feel.idleSway,
      armSwayL: Math.sin(t * 1.05) * 0.045 * feel.idleSway,
      armSwayR: Math.sin(t * 1.05 + 2.4) * 0.045 * feel.idleSway,
      shoulderY: sway * 0.012 * feel.idleSway
    };
  }

  /* Gaze: eyes saccade to a new target fast, head follows slower —
     the two-stage look is most of what makes a character feel alive.
     state {eyeX, eyeY, headX, headY} mutated toward target {x, y}. */
  function gazeStep(state, target, dt) {
    state.eyeX = damp(state.eyeX, target.x, 16, dt);
    state.eyeY = damp(state.eyeY, target.y, 16, dt);
    state.headX = damp(state.headX, target.x, 4.2, dt);
    state.headY = damp(state.headY, target.y, 4.2, dt);
    return state;
  }

  /* Next blink delay: expression blinkRate scales it; occasionally a
     quick double-blink follows (reported so the caller can queue it). */
  function blinkPlan(rng, blinkRate) {
    var rand = rng || Math.random;
    var rate = Math.max(0.25, blinkRate || 1);
    return {
      delay: (1.7 + rand() * 3.1) / rate,
      double: rand() < 0.16
    };
  }

  /* Chat control of movement feel ("move calmly", "bounce more",
     "natural movement", "how are you moving"). */
  function parseMotionRequest(text) {
    if (typeof text !== "string") return null;
    var t = " " + text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\s+/g, " ").trim() + " ";
    if (/\b(move calmly|calm movement|gentle steps|walk calmly|slow and calm|calm steps)\b/.test(t))
      return { type: "feel", feel: "calm" };
    if (/\b(bouncy movement|bounce more|move bouncy|springy steps|bouncier|bounce around)\b/.test(t))
      return { type: "feel", feel: "bouncy" };
    if (/\b(natural movement|move naturally|normal movement|balanced steps)\b/.test(t))
      return { type: "feel", feel: "natural" };
    if (/\b(how are you moving|movement feel|movement style|how do you move)\b/.test(t))
      return { type: "status" };
    return null;
  }

  return {
    clamp: clamp, lerp: lerp, damp: damp, smoothstep: smoothstep,
    envelope: envelope, springStep: springStep, squashXZ: squashXZ,
    stretchFromVelocity: stretchFromVelocity, landingImpulse: landingImpulse,
    walkPose: walkPose, BOUNDS: BOUNDS, clampToRoom: clampToRoom,
    pickTarget: pickTarget, headingFor: headingFor, angleDelta: angleDelta,
    MOVEMENT: MOVEMENT, movementPreset: movementPreset,
    FEELS: FEELS, FEEL_ORDER: FEEL_ORDER, feelById: feelById,
    normaliseFeel: normaliseFeel, breathCycle: breathCycle,
    breathPose: breathPose, strideLength: strideLength,
    strideRate: strideRate, gaitPose: gaitPose, turnPose: turnPose,
    accelPose: accelPose, idlePose: idlePose, gazeStep: gazeStep,
    blinkPlan: blinkPlan, parseMotionRequest: parseMotionRequest
  };
});
