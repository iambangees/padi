/* Padi facial expressions — pure parameter rig for the 3D face.
   Every expression is a set of blendable channels (brows, eyelids,
   pupils, mouth shape, blush, ears, head, gaze, face props) so the
   pet can melt smoothly from one emotion to the next instead of
   snapping between poses. Works in browser + Node for tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiFace = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* Channel ranges: [min, max]. Neutral is the resting face. */
  var RANGES = {
    eyeOpen: [0.05, 1.35],   /* eyelid openness (1 = normal) */
    eyeWide: [0.7, 1.35],    /* eye width scale */
    pupil: [0.45, 1.7],      /* pupil dilation */
    lid: [0, 1],             /* heavy upper lids */
    happyEyes: [0, 1],       /* closed ∩ arc eyes */
    heartEyes: [0, 1],       /* heart pupils */
    starEyes: [0, 1],        /* star pupils */
    wink: [0, 1],            /* right eye wink */
    browY: [-1, 1],          /* brow height */
    browTilt: [-1, 1],       /* + inner ends up (sad), - inner down (grumpy) */
    browIn: [0, 1],          /* brows pulled together */
    mouthCurve: [-1, 1],     /* + smile, - frown */
    mouthWidth: [0.55, 1.6],
    mouthOpen: [0, 1.2],     /* resting open amount (speech adds on top) */
    mouthRound: [0, 1],      /* O-shaped mouth */
    tongue: [0, 1],
    teeth: [0, 1],
    cheek: [0, 1],           /* blush strength */
    earDroop: [-1, 1],       /* + droop, - perked up */
    headTilt: [-0.45, 0.45], /* radians, sideways */
    headPitch: [-0.4, 0.5],  /* + bowed down, - chin up */
    gazeX: [-1, 1], gazeY: [-1, 1],
    blinkRate: [0.25, 3],    /* blink frequency multiplier */
    tear: [0, 1], sweat: [0, 1], sparkle: [0, 1], vein: [0, 1],
    nod: [0, 1],             /* sleepy head nodding */
    shake: [0, 1]            /* grumpy tremble */
  };

  var NEUTRAL = {
    eyeOpen: 1, eyeWide: 1, pupil: 1, lid: 0.12, happyEyes: 0,
    heartEyes: 0, starEyes: 0, wink: 0, browY: 0, browTilt: 0, browIn: 0,
    mouthCurve: 0.45, mouthWidth: 1, mouthOpen: 0, mouthRound: 0,
    tongue: 0, teeth: 0, cheek: 0.35, earDroop: 0, headTilt: 0,
    headPitch: 0, gazeX: 0, gazeY: 0, blinkRate: 1,
    tear: 0, sweat: 0, sparkle: 0, vein: 0, nod: 0, shake: 0
  };

  function expr(id, name, desc, icon, line, pidgin, params, mark) {
    return { id: id, name: name, desc: desc, icon: icon, line: line,
             pidgin: pidgin, params: params, mark: mark || "" };
  }

  /* The 12 faces in the picker, in display order. */
  var EXPRESSIONS = [
    expr("joyful", "Joyful", "Big grin, happy arc eyes", "faceJoy",
      "Joy don full my body!", "Joy don full my body!",
      { eyeOpen: 0.55, happyEyes: 0.9, browY: 0.45, mouthCurve: 1,
        mouthWidth: 1.45, mouthOpen: 0.55, teeth: 0.8, cheek: 0.85,
        earDroop: -0.5, headTilt: 0.08, blinkRate: 0.4, sparkle: 0.7 }),
    expr("love", "In love", "Heart eyes, deep blush", "faceLove",
      "My heart is doing gbim gbim for you.", "My heart dey do gbim gbim for you.",
      { eyeOpen: 0.9, heartEyes: 1, pupil: 1.3, browY: 0.35, browTilt: 0.35,
        mouthCurve: 0.9, mouthWidth: 1.15, mouthOpen: 0.22, cheek: 1,
        earDroop: 0.15, headTilt: 0.16, gazeY: 0.35, blinkRate: 0.55 }),
    expr("surprised", "Surprised", "Wide eyes, O mouth", "faceSurprise",
      "Wetin be that?! You surprise me!", "Wetin be that?! You don surprise me!",
      { eyeOpen: 1.32, eyeWide: 1.22, pupil: 0.6, browY: 1, mouthCurve: 0,
        mouthWidth: 0.7, mouthOpen: 0.5, mouthRound: 1, cheek: 0.2,
        earDroop: -0.9, headPitch: -0.16, blinkRate: 0.25 }, "!"),
    expr("curious", "Curious", "Head tilt, one brow up", "faceCurious",
      "Hmm... tell me more. I am listening with both ears.",
      "Hmm... yarn me more. I dey listen with two ears.",
      { eyeOpen: 1.12, pupil: 1.25, browY: 0.55, browTilt: -0.15,
        mouthCurve: 0.15, mouthWidth: 0.75, mouthRound: 0.45, cheek: 0.3,
        earDroop: -0.65, headTilt: 0.34, gazeX: 0.45, gazeY: 0.2,
        blinkRate: 0.6 }, "?"),
    expr("playful", "Playful", "Wink and tongue out", "faceWink",
      "Catch me if you can. I am too fast for you.",
      "Catch me if you fit. I too fast for you.",
      { eyeOpen: 0.95, wink: 1, browY: 0.3, mouthCurve: 0.95,
        mouthWidth: 1.3, mouthOpen: 0.4, tongue: 1, teeth: 0.4, cheek: 0.8,
        earDroop: -0.4, headTilt: -0.14, gazeX: -0.3, blinkRate: 0.7 }),
    expr("shy", "Shy", "Blush, eyes down", "faceShy",
      "Stop it... you are making me shy.", "Abeg stop... you dey make me shy.",
      { eyeOpen: 0.72, lid: 0.45, pupil: 1.35, browY: 0.3, browTilt: 0.55,
        mouthCurve: 0.55, mouthWidth: 0.7, cheek: 1, earDroop: 0.55,
        headTilt: 0.2, headPitch: 0.24, gazeX: 0.55, gazeY: -0.65,
        blinkRate: 2.2 }),
    expr("proud", "Proud", "Chin up, star eyes", "faceProud",
      "Yes. I am that good. Champion behaviour.",
      "Na so. I too good. Champion behaviour.",
      { eyeOpen: 0.82, lid: 0.3, starEyes: 0.9, browY: 0.25, browTilt: -0.2,
        mouthCurve: 0.8, mouthWidth: 1.2, mouthOpen: 0.3, teeth: 0.9,
        cheek: 0.55, earDroop: -0.7, headPitch: -0.24, gazeY: 0.3,
        blinkRate: 0.5, sparkle: 1 }),
    expr("content", "Content", "Soft smile, calm eyes", "faceContent",
      "Life is sweet. Belly full, heart full.", "Life sweet o. Belle full, heart full.",
      { eyeOpen: 0.85, lid: 0.25, pupil: 1.15, browY: 0.1, mouthCurve: 0.7,
        mouthWidth: 1.1, cheek: 0.6, earDroop: 0.1, headTilt: 0.06,
        blinkRate: 0.8 }),
    expr("sleepy", "Sleepy", "Heavy lids, slow nod", "faceSleepy",
      "My eyes are closing by themselves...", "My eye dey close by itself...",
      { eyeOpen: 0.32, lid: 0.9, pupil: 0.8, browY: -0.25, browTilt: 0.3,
        mouthCurve: 0.1, mouthWidth: 0.7, mouthOpen: 0.3, mouthRound: 0.5,
        cheek: 0.4, earDroop: 0.65, headPitch: 0.3, gazeY: -0.5,
        blinkRate: 0.35, nod: 1 }),
    expr("sad", "Sad", "Droopy ears, tears", "faceSad",
      "I am sad small. Hold me, abeg.", "I dey sad small. Hold me abeg.",
      { eyeOpen: 0.68, lid: 0.4, pupil: 1.3, browY: 0.35, browTilt: 1,
        browIn: 0.5, mouthCurve: -0.95, mouthWidth: 0.85, cheek: 0.15,
        earDroop: 1, headPitch: 0.38, gazeY: -0.7, blinkRate: 0.7, tear: 1 }),
    expr("worried", "Worried", "Knitted brows, sweat drop", "faceWorried",
      "Hmm, something is worrying me. Is everything okay?",
      "Hmm, something dey worry me. Everything dey okay?",
      { eyeOpen: 1.08, pupil: 0.7, browY: 0.5, browTilt: 0.85, browIn: 0.85,
        mouthCurve: -0.35, mouthWidth: 0.75, mouthOpen: 0.18, cheek: 0.25,
        earDroop: 0.6, headTilt: -0.12, headPitch: 0.12, gazeX: -0.5,
        blinkRate: 2.6, sweat: 1 }),
    expr("grumpy", "Grumpy", "Flat mouth, anger vein", "faceGrumpy",
      "Hmph. No disturbance. I am grumpy today.",
      "Hmph. No disturb me. I dey vex today.",
      { eyeOpen: 0.6, lid: 0.65, pupil: 0.75, browY: -0.7, browTilt: -1,
        browIn: 0.9, mouthCurve: -0.55, mouthWidth: 0.8, cheek: 0.45,
        earDroop: 0.35, headPitch: 0.14, gazeY: -0.2, blinkRate: 0.45,
        vein: 1, shake: 0.7 })
  ];

  /* Internal faces (mood baselines + action reactions), not in picker. */
  var INTERNAL = [
    expr("neutral", "Neutral", "", "faceContent", "", "", {}),
    expr("dizzy", "Dizzy", "", "faceSurprise", "", "",
      { eyeOpen: 0.5, lid: 0.5, pupil: 0.6, browY: 0.6, browTilt: 0.6,
        mouthCurve: -0.2, mouthWidth: 0.8, mouthOpen: 0.45, mouthRound: 0.7,
        cheek: 0.3, earDroop: 0.7, headTilt: 0.3, blinkRate: 2.4, sparkle: 0.5 }),
    expr("hungry", "Hungry", "", "faceWorried", "", "",
      { eyeOpen: 1.05, pupil: 1.45, browY: 0.45, browTilt: 0.8, browIn: 0.4,
        mouthCurve: -0.3, mouthWidth: 0.8, mouthOpen: 0.25, cheek: 0.3,
        earDroop: 0.5, headPitch: 0.18, gazeY: -0.45, blinkRate: 1.4 })
  ];

  var BY_ID = {};
  EXPRESSIONS.concat(INTERNAL).forEach(function (e) { BY_ID[e.id] = e; });

  function isExpression(id) { return !!BY_ID[id]; }
  function expressionById(id) { return BY_ID[id] || BY_ID.neutral; }

  /* Full parameter set for an expression at an intensity (0..1.25):
     neutral melted toward the expression, every channel clamped. */
  function paramsFor(id, intensity) {
    var e = expressionById(id);
    var k = clamp(intensity == null ? 1 : intensity, 0, 1.25);
    var out = {};
    Object.keys(NEUTRAL).forEach(function (key) {
      var target = e.params[key] == null ? NEUTRAL[key] : e.params[key];
      var v = lerp(NEUTRAL[key], target, k);
      out[key] = clamp(v, RANGES[key][0], RANGES[key][1]);
    });
    return out;
  }

  /* Blend two full parameter sets (the melt between emotions). */
  function blendParams(a, b, t) {
    var k = clamp(t, 0, 1), out = {};
    Object.keys(NEUTRAL).forEach(function (key) {
      out[key] = clamp(lerp(a[key], b[key], k), RANGES[key][0], RANGES[key][1]);
    });
    return out;
  }

  /* Baseline face from the care meters mood (Brain.moodOf values). */
  function expressionForMood(mood) {
    return {
      great: { id: "joyful", intensity: 0.55 },
      good: { id: "content", intensity: 0.8 },
      okay: { id: "neutral", intensity: 1 },
      hungry: { id: "hungry", intensity: 0.9 },
      sleepy: { id: "sleepy", intensity: 0.85 },
      low: { id: "sad", intensity: 0.75 }
    }[mood] || { id: "content", intensity: 0.8 };
  }

  /* Transient face while a trick/action plays. */
  function expressionForAction(action) {
    return {
      backflip: "proud", jump: "surprised", spin: "dizzy", sing: "joyful",
      dance: "joyful", laugh: "joyful", happy: "joyful", wave: "playful",
      hello: "playful", sleep: "sleepy", sad: "sad", fall: "dizzy",
      eat: "content", drink: "content", bath: "surprised",
      pokeHead: "shy", pokeBelly: "love", pokeBody: "playful", walk: "curious"
    }[action] || null;
  }

  return {
    EXPRESSIONS: EXPRESSIONS, NEUTRAL: NEUTRAL, RANGES: RANGES,
    isExpression: isExpression, expressionById: expressionById,
    paramsFor: paramsFor, blendParams: blendParams,
    expressionForMood: expressionForMood,
    expressionForAction: expressionForAction
  };
});
