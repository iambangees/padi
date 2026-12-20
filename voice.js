/* Padi voice engine — repeat-back styles, formant shaping, lip-sync maths.
   Pure logic works in browser (window.PadiVoice) and Node for tests.
   Honest note: browsers have no true pitch-shifter built in, so pitch moves
   with playback rate; formant filters + EQ + effects sell the character
   (chipmunk brightness, deep chest, robot ring, telephone band, cave echo)
   instead of a plain speed change. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiVoice = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* rate: playback rate (pitch+speed). formant: peaking-filter centre Hz that
     fakes the vocal-tract size. lowpass/highpass: body. ring: ring-mod Hz.
     drive: waveshaper amount. echo: {time, feedback, wet}. tts: [pitch, rate]
     for spoken replies. icon: PadiIcons name. */
  var STYLES = [
    { id: "chipmunk", name: "Chipmunk", desc: "High, bright, squeaky-cute", icon: "sparkle",
      rate: 1.55, formant: 2400, formantGain: 7, highpass: 320, lowpass: 9500, tts: [1.9, 1.08] },
    { id: "baby", name: "Baby Padi", desc: "Soft, small and sweet", icon: "heart",
      rate: 1.28, formant: 1750, formantGain: 5, highpass: 220, lowpass: 7800, tts: [1.65, 1.0] },
    { id: "deep", name: "Deep", desc: "Low chest voice, big-man energy", icon: "bolt",
      rate: 0.66, formant: 320, formantGain: 8, highpass: 55, lowpass: 4200, tts: [0.5, 0.92] },
    { id: "giant", name: "Giant", desc: "Slow, huge, room-shaking", icon: "star",
      rate: 0.5, formant: 210, formantGain: 9, highpass: 40, lowpass: 3000,
      echo: { time: 0.16, feedback: 0.25, wet: 0.22 }, tts: [0.32, 0.82] },
    { id: "robot", name: "Robot", desc: "Metal Padi from the future", icon: "check",
      rate: 0.94, formant: 1100, formantGain: 6, highpass: 180, lowpass: 5200,
      ring: 42, drive: 2.6, tts: [0.85, 0.94] },
    { id: "alien", name: "Alien", desc: "Wobbly visitor from space", icon: "moon",
      rate: 1.18, formant: 1500, formantGain: 6, highpass: 200, lowpass: 7000,
      ring: 96, echo: { time: 0.11, feedback: 0.38, wet: 0.3 }, tts: [1.45, 0.98] },
    { id: "echo", name: "Echo Hall", desc: "Big hall, long tail", icon: "volume",
      rate: 1.08, formant: 900, formantGain: 3, highpass: 120, lowpass: 8200,
      echo: { time: 0.26, feedback: 0.46, wet: 0.52 }, tts: [1.2, 1.0] },
    { id: "cave", name: "Cave", desc: "Dark, distant, mysterious", icon: "leaf",
      rate: 0.84, formant: 520, formantGain: 6, highpass: 70, lowpass: 2600,
      echo: { time: 0.38, feedback: 0.55, wet: 0.6 }, tts: [0.7, 0.9] },
    { id: "phone", name: "Old Phone", desc: "Thin telephone line", icon: "chat",
      rate: 1.02, formant: 1400, formantGain: 8, highpass: 420, lowpass: 3200,
      drive: 1.4, tts: [1.1, 1.02] },
    { id: "normal", name: "Normal", desc: "Your voice, cleaned up", icon: "mic",
      rate: 1.0, formant: 900, formantGain: 2, highpass: 90, lowpass: 11000, tts: [1.15, 1.0] }
  ];

  function styleById(id) {
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i];
    return STYLES[0];
  }

  /* Pitch slider is a multiplier on the style rate, 0.7–1.4. */
  function effectiveRate(style, pitchMul) {
    return clamp(style.rate * clamp(pitchMul || 1, 0.7, 1.4), 0.32, 2.4);
  }
  function semitones(rate) { return 12 * Math.log2(rate); }

  /* ---- amplitude / lip-sync ---- */
  function rms(samples) {
    if (!samples || !samples.length) return 0;
    var sum = 0;
    for (var i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / samples.length);
  }
  function peak(samples) {
    var p = 0;
    if (!samples) return 0;
    for (var i = 0; i < samples.length; i++) p = Math.max(p, Math.abs(samples[i]));
    return p;
  }
  /* RMS (typical speech 0.02–0.35) -> mouth opening 0–1.35.
     Gate kills room noise; curve keeps quiet syllables visible. */
  function mouthFromRms(level) {
    var gated = Math.max(0, level - 0.012);
    return clamp(Math.pow(gated / 0.22, 0.65) * 1.25, 0, 1.35);
  }
  /* Attack fast, release slower — mouths open quicker than they close. */
  function smoothMouth(prev, target) {
    var k = target > prev ? 0.65 : 0.28;
    return prev + (target - prev) * k;
  }
  /* Level meter 0–1 for the UI bars (log-ish so quiet speech still shows). */
  function meterFromRms(level) {
    return clamp(Math.pow(clamp(level / 0.4, 0, 1), 0.55), 0, 1);
  }

  /* ---- recording cleanup: trim silence + normalise ---- */
  /* Find [start, end) sample range above threshold, keeping pad samples.
     Returns whole range if everything is quiet (never eat the take). */
  function findTrim(samples, threshold, pad) {
    threshold = threshold == null ? 0.02 : threshold;
    pad = pad == null ? 0 : pad;
    var first = -1, last = -1;
    for (var i = 0; i < samples.length; i++) {
      if (Math.abs(samples[i]) > threshold) { if (first < 0) first = i; last = i; }
    }
    if (first < 0) return { start: 0, end: samples.length };
    return {
      start: Math.max(0, first - pad),
      end: Math.min(samples.length, last + 1 + pad)
    };
  }
  /* Gain that brings peak to target (default 0.92), capped so a whisper
     does not become a wall of hiss. */
  function normaliseGain(peakVal, target) {
    if (!peakVal || peakVal <= 0) return 1;
    return clamp((target || 0.92) / peakVal, 0.4, 3.2);
  }

  /* Waveform peaks for display: n buckets of max-abs, 0–1. */
  function computePeaks(samples, buckets) {
    buckets = buckets || 48;
    var out = [], size = Math.max(1, Math.floor(samples.length / buckets));
    for (var b = 0; b < buckets; b++) {
      var p = 0, from = b * size;
      for (var i = from; i < Math.min(samples.length, from + size); i++) {
        p = Math.max(p, Math.abs(samples[i]));
      }
      out.push(clamp(p, 0, 1));
    }
    return out;
  }

  /* ---- Web Audio chain (browser only; guarded so Node tests pass) ---- */
  /* Builds source -> cleanup -> formant EQ -> drive/ring/echo -> analyser
     -> compressor -> destination. Returns {source, analyser, stopAt}. */
  function buildChain(ctx, buffer, style, pitchMul, gainVal) {
    var rate = effectiveRate(style, pitchMul);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    var hp = ctx.createBiquadFilter(); hp.type = "highpass";
    hp.frequency.value = style.highpass || 90; hp.Q.value = 0.7;
    var formant = ctx.createBiquadFilter(); formant.type = "peaking";
    formant.frequency.value = style.formant; formant.Q.value = 1.1;
    formant.gain.value = style.formantGain || 0;
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.value = style.lowpass || 11000; lp.Q.value = 0.6;

    var pre = ctx.createGain(); pre.gain.value = gainVal || 1;
    var analyser = ctx.createAnalyser();
    analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.55;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 6;
    comp.attack.value = 0.004; comp.release.value = 0.18;
    var out = ctx.createGain(); out.gain.value = 0.95;

    src.connect(hp); hp.connect(formant); formant.connect(lp); lp.connect(pre);

    var tail = pre, extras = [];
    if (style.drive) {
      var shaper = ctx.createWaveShaper();
      var curve = new Float32Array(512), k = style.drive;
      for (var i = 0; i < 512; i++) {
        var x = i / 256 - 1;
        curve[i] = Math.tanh(k * x) / Math.tanh(k);
      }
      shaper.curve = curve;
      tail.connect(shaper); tail = shaper; extras.push(shaper);
    }
    var ringOsc = null;
    if (style.ring) {
      var ringGain = ctx.createGain(); ringGain.gain.value = 0;
      ringOsc = ctx.createOscillator(); ringOsc.type = "sine";
      ringOsc.frequency.value = style.ring;
      var ringDepth = ctx.createGain(); ringDepth.gain.value = 0.85;
      ringOsc.connect(ringDepth); ringDepth.connect(ringGain.gain);
      var dry = ctx.createGain(); dry.gain.value = 0.35;
      tail.connect(ringGain); tail.connect(dry);
      var mix = ctx.createGain();
      ringGain.connect(mix); dry.connect(mix);
      tail = mix; extras.push(ringGain, dry, mix);
    }
    tail.connect(analyser);
    if (style.echo) {
      var delay = ctx.createDelay(1.2); delay.delayTime.value = style.echo.time;
      var fb = ctx.createGain(); fb.gain.value = style.echo.feedback;
      var wet = ctx.createGain(); wet.gain.value = style.echo.wet;
      var damp = ctx.createBiquadFilter(); damp.type = "lowpass";
      damp.frequency.value = 3200;
      tail.connect(delay); delay.connect(damp); damp.connect(fb);
      fb.connect(delay); delay.connect(wet); wet.connect(analyser);
      extras.push(delay, fb, wet, damp);
    }
    analyser.connect(comp); comp.connect(out); out.connect(ctx.destination);

    var duration = buffer.duration / rate + (style.echo ? 1.1 : 0.15);
    return {
      source: src, analyser: analyser, rate: rate, duration: duration,
      start: function () {
        if (ringOsc) { ringOsc.start(); ringOsc.stop(ctx.currentTime + duration); }
        src.start();
      }
    };
  }

  return {
    STYLES: STYLES, styleById: styleById, effectiveRate: effectiveRate,
    semitones: semitones, clamp: clamp, rms: rms, peak: peak,
    mouthFromRms: mouthFromRms, smoothMouth: smoothMouth,
    meterFromRms: meterFromRms, findTrim: findTrim,
    normaliseGain: normaliseGain, computePeaks: computePeaks,
    buildChain: buildChain
  };
});
