/* Padi music (Day 7) — pure logic, no DOM.
   Works in browser (window.PadiMusic) and Node (module.exports) for tests.
   Six original sing-along songs (melody + lyric syllables + chords, all
   composed for Padi — nothing copied), six beat-synced dance
   choreographies, singing voices, backing styles, tap-the-beat judging
   and performance rewards. The app turns schedules into WebAudio; the 3D
   pet turns dance poses into movement. Everything is generated on-device:
   no audio files, no downloads. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiMusic = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* ---------- pitch helpers ---------- */
  var SCALE = [0, 2, 4, 5, 7, 9, 11]; /* major scale semitones */
  function degreeToSemitone(deg) {
    var oct = Math.floor(deg / 7);
    return oct * 12 + SCALE[deg - oct * 7];
  }
  function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* ---------- songs ----------
     Each line is 4 beats. Notes are [scaleDegree, beats, lyricSyllable];
     syllables join into the karaoke line ("sun-" + "shine" = one word,
     a trailing space or punctuation ends a word). Chords are one per
     line: [rootDegree, "maj"|"min"]. */
  var SONGS = [
    { id: "sunshine", name: "Sunshine Parade", icon: "sun", level: 1,
      desc: "A bouncy wake-up song. Paws up, hooray!",
      bpm: 112, root: 60, style: "pop", expression: "joyful",
      chords: [[0, "maj"], [3, "maj"], [0, "maj"], [4, "maj"], [3, "maj"], [0, "maj"]],
      lines: [
        [[4, .5, "Wake "], [4, .5, "up, "], [7, 1, "sunshine, "], [6, .5, "time "], [4, .5, "to "], [2, 1, "play!"]],
        [[2, .5, "Paws "], [4, .5, "up "], [5, 1, "high, "], [4, .5, "shout "], [2, .5, "hoo-"], [0, 1, "ray!"]],
        [[4, .5, "Spin "], [5, .5, "around "], [7, 1, "in "], [6, .5, "the "], [5, .5, "golden "], [4, 1, "light,"]],
        [[5, .5, "Ev-"], [4, .5, "ery "], [2, 1, "day "], [2, .5, "is "], [4, .5, "shining "], [2, 1, "bright."]],
        [[7, .5, "Sing "], [6, .5, "it "], [5, 1, "loud, "], [4, .5, "sing "], [5, .5, "it "], [7, 1, "true,"]],
        [[6, .5, "Sun-"], [5, .5, "shine "], [4, 1, "day, "], [2, .5, "me "], [4, .5, "and "], [0, 1, "you!"]]
      ] },
    { id: "moonlight", name: "Moonlight Lullaby", icon: "moon", level: 1,
      desc: "Slow and sleepy, for winding down.",
      bpm: 76, root: 62, style: "soft", expression: "content",
      chords: [[0, "maj"], [3, "maj"], [0, "maj"], [4, "maj"], [3, "maj"], [0, "maj"]],
      lines: [
        [[4, 1, "Moonlight "], [2, 1, "falls "], [1, 1, "so "], [0, 1, "soft,"]],
        [[2, 1, "Stars "], [1, 1, "are "], [0, 1, "winking "], [1, 1, "low,"]],
        [[4, 1, "Close "], [2, 1, "your "], [0, 1, "eyes "], [2, 1, "and "]],
        [[3, 1, "drift "], [2, 1, "to "], [0, 2, "sleep,"]],
        [[4, 1, "Dream "], [5, 1, "of "], [4, 1, "fish "], [2, 1, "and "]],
        [[1, 1, "warm "], [0, 1, "soft "], [0, 2, "blankets."]]
      ] },
    { id: "bounce", name: "Bounce Bounce", icon: "bolt", level: 1,
      desc: "Fast, silly and impossible to sit still to.",
      bpm: 132, root: 57, style: "bounce", expression: "playful",
      chords: [[0, "maj"], [3, "maj"], [0, "maj"], [4, "maj"], [3, "maj"], [0, "maj"]],
      lines: [
        [[0, .5, "Bounce "], [0, .5, "bounce, "], [4, .5, "jump "], [4, .5, "jump, "],
         [5, .5, "spin "], [4, .5, "a-"], [2, .5, "round, "], [0, .5, "yeah!"]],
        [[0, .5, "Paws "], [2, .5, "up, "], [4, .5, "paws "], [5, .5, "down, "],
         [7, .5, "touch "], [5, .5, "the "], [4, 1, "sky!"]],
        [[5, .5, "Wig-"], [5, .5, "gle "], [4, .5, "wig-"], [4, .5, "gle, "],
         [2, .5, "shake "], [2, .5, "your "], [0, 1, "tail!"]],
        [[2, .5, "Hop "], [4, .5, "left, "], [5, .5, "hop "], [4, .5, "right, "],
         [2, .5, "nev-"], [2, .5, "er "], [0, 1, "fail!"]],
        [[7, .5, "Bounce "], [7, .5, "bounce, "], [5, .5, "higher "], [5, .5, "higher, "],
         [4, .5, "feel "], [2, .5, "the "], [4, 1, "beat!"]],
        [[5, .5, "Dance "], [4, .5, "with "], [2, .5, "me, "], [2, .5, "move "],
         [0, .5, "your "], [0, .5, "feet, "], [0, 1, "yeah!"]]
      ] },
    { id: "rain", name: "Rainy Day Shuffle", icon: "cloudRain", level: 1,
      desc: "Tip-tap puddle music for grey days.",
      bpm: 96, root: 65, style: "pop", expression: "curious",
      chords: [[0, "maj"], [5, "min"], [3, "maj"], [4, "maj"], [3, "maj"], [0, "maj"]],
      lines: [
        [[4, .5, "Tip-"], [4, .5, "tap, "], [5, 1, "rain "], [4, .5, "on "], [2, .5, "the "], [0, 1, "roof,"]],
        [[2, .5, "Pud-"], [2, .5, "dles "], [4, 1, "dancing "], [2, .5, "by "], [1, .5, "the "], [0, 1, "door,"]],
        [[4, .5, "Shake "], [5, .5, "your "], [7, .5, "um-"], [6, .5, "brel-"],
         [5, 1, "la, "], [4, .5, "and "], [2, .5, "smile,"]],
        [[5, .5, "Rain-"], [4, .5, "drops "], [2, 1, "race "], [2, .5, "a-"],
         [4, .5, "long "], [2, .5, "the "], [0, .5, "glass,"]],
        [[7, .5, "Splash "], [6, .5, "splash, "], [5, 1, "spin "], [4, .5, "in "], [5, .5, "the "], [7, 1, "rain,"]],
        [[6, .5, "Sun "], [5, .5, "will "], [4, 1, "come "], [2, .5, "back "], [4, .5, "a-"], [0, 1, "gain!"]]
      ] },
    { id: "starlight", name: "Starlight Serenade", icon: "star", level: 2,
      desc: "A gentle wish-upon-a-star song.",
      bpm: 88, root: 64, style: "soft", expression: "love",
      chords: [[0, "maj"], [5, "min"], [3, "maj"], [4, "maj"], [3, "maj"], [0, "maj"]],
      lines: [
        [[4, 1, "Star-"], [5, 1, "light "], [7, 1, "sparkles "], [6, 1, "bright,"]],
        [[5, 1, "Wish "], [4, 1, "upon "], [2, 1, "a "], [4, 1, "star,"]],
        [[5, 1, "Hold "], [7, 1, "my "], [6, 1, "paw "], [5, 1, "and "]],
        [[4, 1, "dream "], [2, 1, "big "], [0, 2, "dreams,"]],
        [[7, 1, "Ev-"], [6, 1, "ery "], [5, 1, "wish "], [4, 1, "you "]],
        [[2, 1, "make "], [4, 1, "comes "], [0, 2, "true."]]
      ] },
    { id: "champion", name: "Champion Anthem", icon: "trophy", level: 3,
      desc: "Big stadium energy. Stand tall, champion!",
      bpm: 120, root: 60, style: "bounce", expression: "proud",
      chords: [[0, "maj"], [4, "maj"], [5, "min"], [3, "maj"], [4, "maj"], [0, "maj"]],
      lines: [
        [[0, .5, "Stand "], [2, .5, "tall, "], [4, 1, "cham-"], [5, .5, "pi-"], [4, .5, "on, "], [2, 1, "go!"]],
        [[4, .5, "Heart "], [4, .5, "strong, "], [5, 1, "paws "], [4, .5, "fast, "],
         [2, .5, "nev-"], [2, .5, "er "], [0, .5, "slow,"]],
        [[7, 1, "Raise "], [6, .5, "your "], [5, .5, "flag "], [4, 1, "up "], [5, 1, "high,"]],
        [[5, .5, "You "], [4, .5, "can "], [2, 1, "fly, "], [2, .5, "you "], [4, .5, "can "], [7, 1, "fly!"]],
        [[7, .5, "Cham-"], [6, .5, "pi-"], [5, .5, "on, "], [5, .5, "cham-"],
         [4, .5, "pi-"], [2, .5, "on, "], [4, 1, "shine!"]],
        [[5, .5, "This "], [4, .5, "is "], [2, 1, "your "], [4, .5, "mo-"], [2, .5, "ment, "], [0, 1, "shine!"]]
      ] }
  ];
  function songById(id) {
    for (var i = 0; i < SONGS.length; i++) if (SONGS[i].id === id) return SONGS[i];
    return null;
  }
  var BEATS_PER_LINE = 4;
  function totalBeats(song) { return song.lines.length * BEATS_PER_LINE; }
  function lineText(song, lineIdx) {
    return song.lines[lineIdx].map(function (n) { return n[2]; }).join("").trim();
  }
  function lineAtBeat(song, beat) {
    return clamp(Math.floor(beat / BEATS_PER_LINE), 0, song.lines.length - 1);
  }

  /* ---------- dance moves + choreographies ----------
     A move is one beat of pose targets. dancePoseAt interpolates between
     consecutive moves so the body flows beat to beat; spin moves turn a
     full circle across their beat. Pose fields are plain numbers the 3D
     pet applies to its rig (radians / scene units). */
  var NEUTRAL = { roll: 0, bounce: 0, hop: 0, lean: 0,
    armL: -0.35, armR: 0.35, armLX: 0, armRX: 0,
    legL: 0, legR: 0, headTilt: 0, headPitch: 0, spin: 0, shimmy: 0, wave: 0 };
  function move(patch) {
    var m = {}, k;
    for (k in NEUTRAL) m[k] = NEUTRAL[k];
    for (k in patch) m[k] = patch[k];
    return m;
  }
  var MOVES = {
    bounce:  move({ bounce: 0.2, armL: -0.9, armR: 0.9, headTilt: 0.08 }),
    swayL:   move({ roll: 0.17, bounce: 0.08, armL: -2.2, armR: 0.5, headTilt: 0.16, legR: 0.3 }),
    swayR:   move({ roll: -0.17, bounce: 0.08, armL: -0.5, armR: 2.2, headTilt: -0.16, legL: 0.3 }),
    clap:    move({ bounce: 0.1, armL: -0.25, armR: 0.25, armLX: -1.25, armRX: -1.25, headPitch: 0.1 }),
    waveL:   move({ bounce: 0.1, armL: -2.7, armR: 0.6, headTilt: 0.14, wave: -1 }),
    waveR:   move({ bounce: 0.1, armL: -0.6, armR: 2.7, headTilt: -0.14, wave: 1 }),
    spin:    move({ bounce: 0.12, armL: -1.6, armR: 1.6, spin: 1, headTilt: 0.1 }),
    hop:     move({ hop: 0.42, armL: -2.4, armR: 2.4, legL: 0.5, legR: -0.5, headPitch: -0.12 }),
    stepL:   move({ roll: 0.12, bounce: 0.12, legL: 0.65, legR: -0.2, armL: -0.4, armR: 1.1 }),
    stepR:   move({ roll: -0.12, bounce: 0.12, legL: -0.2, legR: 0.65, armL: -1.1, armR: 0.4 }),
    point:   move({ bounce: 0.06, armL: -0.4, armR: 0.15, armRX: -1.5, headTilt: -0.1, lean: 0.08 }),
    bow:     move({ lean: 0.34, headPitch: 0.42, armL: 0.5, armR: -0.5, armLX: 0.5, armRX: 0.5 }),
    robotL:  move({ roll: 0.06, armL: -1.57, armLX: -1.57, armR: 0.2, headTilt: 0.24 }),
    robotR:  move({ roll: -0.06, armL: -0.2, armR: 1.57, armRX: -1.57, headTilt: -0.24 }),
    shimmy:  move({ bounce: 0.08, armL: -1.2, armR: 1.2, shimmy: 1, headTilt: 0.06 }),
    glideL:  move({ roll: 0.14, lean: -0.1, bounce: 0.04, legL: 0.45, legR: -0.45, armL: -1.0, armR: 0.9 }),
    glideR:  move({ roll: -0.14, lean: -0.1, bounce: 0.04, legL: -0.45, legR: 0.45, armL: -0.9, armR: 1.0 })
  };
  var DANCES = [
    { id: "shuffle", name: "Side Step Shuffle", icon: "dance", level: 1,
      desc: "Step, clap, step, clap. Easy to copy.",
      bpm: 112, root: 57, chords: [[0, "maj"], [3, "maj"], [0, "maj"], [4, "maj"]],
      moves: ["stepL", "clap", "stepR", "clap", "swayL", "swayR", "bounce", "bounce"] },
    { id: "pawwave", name: "Paw Wave Party", icon: "wave", level: 1,
      desc: "Wave those paws like you mean it.",
      bpm: 104, root: 60, chords: [[0, "maj"], [3, "maj"], [4, "maj"], [0, "maj"]],
      moves: ["waveR", "waveL", "bounce", "clap", "waveR", "waveL", "hop", "clap"] },
    { id: "spincycle", name: "Spin Cycle", icon: "spin", level: 1,
      desc: "Twirls on the beat. Hold on to your hat.",
      bpm: 120, root: 62, chords: [[0, "maj"], [5, "min"], [3, "maj"], [4, "maj"]],
      moves: ["bounce", "bounce", "spin", "clap", "stepL", "stepR", "spin", "hop"] },
    { id: "hopscotch", name: "Hopscotch Hop", icon: "jump", level: 1,
      desc: "Big hops, quick feet, one proud bow.",
      bpm: 126, root: 59, chords: [[0, "maj"], [3, "maj"], [0, "maj"], [4, "maj"]],
      moves: ["hop", "stepL", "hop", "stepR", "hop", "clap", "hop", "bow"] },
    { id: "robot", name: "Robot Paws", icon: "robot", level: 2,
      desc: "Stiff arms, sharp angles, beep boop.",
      bpm: 100, root: 55, chords: [[0, "min"], [5, "maj"], [3, "maj"], [4, "maj"]],
      moves: ["robotL", "robotR", "robotL", "robotR", "point", "point", "shimmy", "bow"] },
    { id: "glide", name: "Glide Walk", icon: "footprints", level: 3,
      desc: "Smooth slides and a slow spin finish.",
      bpm: 96, root: 57, chords: [[0, "min"], [3, "maj"], [5, "maj"], [4, "maj"]],
      moves: ["glideL", "glideR", "glideL", "spin", "glideR", "glideL", "point", "bow"] }
  ];
  function danceById(id) {
    for (var i = 0; i < DANCES.length; i++) if (DANCES[i].id === id) return DANCES[i];
    return null;
  }
  function smooth(x) { return x * x * (3 - 2 * x); }
  /* Pose at a fractional beat. Spin turns accumulate so the pet never
     snaps back: spinTurns grows by 1 across each spin move. */
  function dancePoseAt(dance, beat) {
    var len = dance.moves.length;
    var b = Math.max(0, beat);
    var idx = Math.floor(b), frac = b - idx;
    var cur = MOVES[dance.moves[idx % len]];
    var nxt = MOVES[dance.moves[(idx + 1) % len]];
    var w = smooth(clamp(frac, 0, 1));
    var pose = {}, k;
    for (k in NEUTRAL) {
      if (k === "spin" || k === "wave" || k === "shimmy") continue;
      pose[k] = cur[k] + (nxt[k] - cur[k]) * w;
    }
    /* bounce/hop peak mid-beat instead of easing flat */
    var arc = Math.sin(clamp(frac, 0, 1) * Math.PI);
    pose.bounce = Math.max(cur.bounce, nxt.bounce) * arc;
    pose.hop = Math.max(cur.hop, nxt.hop) * arc;
    pose.wave = cur.wave;
    pose.shimmy = cur.shimmy;
    var spinsPerLoop = dance.moves.filter(function (m) { return MOVES[m].spin; }).length;
    var turns = Math.floor(idx / len) * spinsPerLoop;
    for (var i = 0; i < idx % len; i++) if (MOVES[dance.moves[i]].spin) turns += 1;
    if (cur.spin) turns += smooth(clamp(frac, 0, 1));
    pose.spinTurns = turns;
    pose.move = dance.moves[idx % len];
    return pose;
  }
  /* Gentle sway for singing without dancing: mic paw up, body rocking
     on the beat, free paw conducting. */
  function singPoseAt(beat) {
    var sway = Math.sin(beat * Math.PI);
    return { roll: sway * 0.09, bounce: Math.abs(Math.sin(beat * Math.PI)) * 0.07,
      hop: 0, lean: -0.04, armL: -0.9 + sway * 0.55, armR: 1.15,
      armLX: Math.cos(beat * Math.PI) * 0.4, armRX: -0.85,
      legL: 0, legR: 0, headTilt: sway * 0.13, headPitch: -0.1,
      spinTurns: 0, wave: 0, shimmy: 0, move: "sing" };
  }

  /* ---------- voices + backings ---------- */
  var VOICES = [
    { id: "sweet", name: "Sweet", icon: "heart", desc: "Warm and clear, his natural singing voice",
      wave: "triangle", octave: 0, vibrato: 0.006, echo: false, robot: false },
    { id: "chipmunk", name: "Chipmunk", icon: "sparkle", desc: "Tiny, squeaky, very serious",
      wave: "triangle", octave: 12, vibrato: 0.01, echo: false, robot: false },
    { id: "deep", name: "Deep", icon: "moon", desc: "Low crooner with big feelings",
      wave: "sawtooth", octave: -12, vibrato: 0.005, echo: false, robot: false },
    { id: "robot", name: "Robot", icon: "robot", desc: "Beep-boop backing singer",
      wave: "square", octave: 0, vibrato: 0, echo: false, robot: true },
    { id: "echo", name: "Echo Hall", icon: "echo", desc: "Singing in a big empty hall",
      wave: "triangle", octave: 0, vibrato: 0.007, echo: true, robot: false }
  ];
  function voiceById(id) {
    for (var i = 0; i < VOICES.length; i++) if (VOICES[i].id === id) return VOICES[i];
    return VOICES[0];
  }
  var BACKINGS = [
    { id: "full", name: "Full band", icon: "disc", desc: "Drums, bass and chords",
      drums: true, bass: true, chords: true },
    { id: "soft", name: "Soft keys", icon: "piano", desc: "Gentle chords and bass, no drums",
      drums: false, bass: true, chords: true },
    { id: "beat", name: "Beat only", icon: "drum", desc: "Drums and bass, room to shine",
      drums: true, bass: true, chords: false },
    { id: "acapella", name: "A cappella", icon: "mic", desc: "Just Padi and the microphone",
      drums: false, bass: false, chords: false }
  ];
  function backingById(id) {
    for (var i = 0; i < BACKINGS.length; i++) if (BACKINGS[i].id === id) return BACKINGS[i];
    return BACKINGS[0];
  }
  var MODES = [
    { id: "both", name: "Sing + dance", icon: "sparkle" },
    { id: "sing", name: "Sing only", icon: "mic" },
    { id: "dance", name: "Dance only", icon: "dance" }
  ];

  /* ---------- schedules ----------
     Events in beats: {beat, type, midi|midis, dur, line, lyric}.
     The app schedules them against the audio clock. */
  function chordMidis(root, chord) {
    var base = root - 12 + degreeToSemitone(chord[0]);
    return [base, base + (chord[1] === "min" ? 3 : 4), base + 7];
  }
  function backingEvents(root, chords, bars, style) {
    var events = [];
    for (var bar = 0; bar < bars; bar++) {
      var chord = chords[bar % chords.length];
      var at = bar * BEATS_PER_LINE;
      var midis = chordMidis(root, chord);
      events.push({ beat: at, type: "chord", midis: midis, dur: 2 });
      events.push({ beat: at + 2, type: "chord", midis: midis, dur: 2 });
      events.push({ beat: at, type: "bass", midi: midis[0] - 0, dur: 0.9 });
      events.push({ beat: at + 2, type: "bass", midi: midis[0] + 7, dur: 0.9 });
      if (style === "soft") {
        events.push({ beat: at + 1, type: "bass", midi: midis[0] + 4, dur: 0.7 });
        events.push({ beat: at + 3, type: "bass", midi: midis[0] + 7, dur: 0.7 });
      } else {
        events.push({ beat: at, type: "kick", dur: 0.25 });
        events.push({ beat: at + 2, type: "kick", dur: 0.25 });
        if (style === "bounce") events.push({ beat: at + 3.5, type: "kick", dur: 0.25 });
        events.push({ beat: at + 1, type: "clap", dur: 0.18 });
        events.push({ beat: at + 3, type: "clap", dur: 0.18 });
        for (var h = 0; h < 8; h++)
          events.push({ beat: at + h * 0.5, type: "hat", dur: 0.06, accent: h % 2 === 1 });
      }
    }
    return events;
  }
  function sortEvents(events) {
    var order = { kick: 0, bass: 1, chord: 2, clap: 3, hat: 4, note: 5 };
    return events.sort(function (a, b) {
      return a.beat - b.beat || (order[a.type] - order[b.type]);
    });
  }
  function buildSongSchedule(song, mode) {
    var events = backingEvents(song.root, song.chords, song.lines.length, song.style);
    if (mode !== "dance") {
      song.lines.forEach(function (line, lineIdx) {
        var at = lineIdx * BEATS_PER_LINE;
        line.forEach(function (n) {
          events.push({ beat: at, type: "note",
            midi: song.root + degreeToSemitone(n[0]),
            dur: n[1], line: lineIdx, lyric: n[2] });
          at += n[1];
        });
      });
    }
    return sortEvents(events);
  }
  var DANCE_BARS = 8; /* 32 beats of groove for a dance-only routine */
  function buildDanceSchedule(dance) {
    return sortEvents(backingEvents(dance.root, dance.chords, DANCE_BARS, "bounce"));
  }
  function danceTotalBeats() { return DANCE_BARS * BEATS_PER_LINE; }

  /* ---------- tap-the-beat ---------- */
  function judgeTap(offsetSec) {
    var a = Math.abs(offsetSec);
    if (a <= 0.06) return { label: "Perfect", points: 100, hit: true };
    if (a <= 0.12) return { label: "Great", points: 60, hit: true };
    if (a <= 0.2) return { label: "Good", points: 30, hit: true };
    return { label: "Miss", points: 0, hit: false };
  }

  /* ---------- rewards + records ---------- */
  function rewardFor(perf) {
    var frac = clamp(perf.frac == null ? (perf.completed ? 1 : 0) : perf.frac, 0, 1);
    if (frac < 0.4) return { coins: 0, xp: 2 };
    var base = perf.mode === "both" ? { coins: 10, xp: 16 }
      : perf.mode === "sing" ? { coins: 8, xp: 14 }
      : { coins: 6, xp: 10 };
    var tapBonus = Math.min(10, Math.floor((perf.hits || 0) / 4));
    var comboBonus = (perf.bestCombo || 0) >= 12 ? 5 : (perf.bestCombo || 0) >= 8 ? 3 : 0;
    return {
      coins: Math.round(base.coins * frac) + (perf.completed ? tapBonus + comboBonus : 0),
      xp: Math.round(base.xp * frac)
    };
  }
  function emptyMusic() {
    return { song: "sunshine", dance: "shuffle", mode: "both",
      voice: "sweet", backing: "full", tempo: 100,
      performances: 0, songsSung: 0, dancesDone: 0,
      tapHits: 0, bestCombo: 0, coinsEarned: 0, plays: {} };
  }
  function normaliseMusic(raw) {
    var m = emptyMusic();
    if (!raw || typeof raw !== "object") return m;
    if (songById(raw.song)) m.song = raw.song;
    if (danceById(raw.dance)) m.dance = raw.dance;
    if (MODES.some(function (x) { return x.id === raw.mode; })) m.mode = raw.mode;
    m.voice = voiceById(raw.voice).id;
    m.backing = backingById(raw.backing).id;
    if (typeof raw.tempo === "number") m.tempo = clamp(Math.round(raw.tempo), 75, 125);
    ["performances", "songsSung", "dancesDone", "tapHits", "bestCombo", "coinsEarned"]
      .forEach(function (k) {
        if (typeof raw[k] === "number" && raw[k] >= 0) m[k] = Math.floor(raw[k]);
      });
    if (raw.plays && typeof raw.plays === "object") {
      Object.keys(raw.plays).forEach(function (k) {
        if ((songById(k) || danceById(k)) && typeof raw.plays[k] === "number")
          m.plays[k] = Math.max(0, Math.floor(raw.plays[k]));
      });
    }
    return m;
  }
  function recordPerformance(music, perf, reward) {
    var m = normaliseMusic(music);
    m.performances += 1;
    if (perf.mode !== "dance") m.songsSung += 1;
    if (perf.mode !== "sing") m.dancesDone += 1;
    m.tapHits += perf.hits || 0;
    m.bestCombo = Math.max(m.bestCombo, perf.bestCombo || 0);
    m.coinsEarned += reward ? reward.coins : 0;
    if (perf.songId) m.plays[perf.songId] = (m.plays[perf.songId] || 0) + 1;
    if (perf.danceId) m.plays[perf.danceId] = (m.plays[perf.danceId] || 0) + 1;
    return m;
  }

  /* ---------- chat requests ----------
     "sing sunshine parade", "dance the spin cycle", "stop the music",
     "what songs do you know". Memory phrases ("my favourite song is…")
     are left for the brain. */
  var SONG_WORDS = [
    ["sunshine", ["sunshine parade", "sunshine song"]],
    ["moonlight", ["moonlight lullaby", "lullaby", "moonlight song"]],
    ["bounce", ["bounce bounce", "bounce song"]],
    ["rain", ["rainy day shuffle", "rain song", "rainy day song"]],
    ["starlight", ["starlight serenade", "starlight song"]],
    ["champion", ["champion anthem", "anthem", "champion song"]]
  ];
  var DANCE_WORDS = [
    ["shuffle", ["side step shuffle", "shuffle"]],
    ["pawwave", ["paw wave party", "paw wave"]],
    ["spincycle", ["spin cycle"]],
    ["hopscotch", ["hopscotch hop", "hopscotch"]],
    ["robot", ["robot paws", "robot dance"]],
    ["glide", ["glide walk", "glide dance"]]
  ];
  function parseMusicRequest(text) {
    var t = " " + String(text || "").toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim() + " ";
    if (/\b(favourite|favorite|remember)\b/.test(t)) return null;
    if (/\b(stop|pause)\b/.test(t) && /\b(music|singing|dancing|song|dance)\b/.test(t))
      return { type: "stop" };
    if (/\b(what|which|list|show)\b/.test(t) && /\b(songs|dances|music)\b/.test(t) &&
        /\b(know|have|can|do)\b/.test(t))
      return { type: "list" };
    if (/\b(open|show)\b/.test(t) && /\b(music|songs|dances)\b/.test(t))
      return { type: "open" };
    var i, j;
    for (i = 0; i < SONG_WORDS.length; i++)
      for (j = 0; j < SONG_WORDS[i][1].length; j++)
        if (t.indexOf(" " + SONG_WORDS[i][1][j] + " ") !== -1)
          return { type: "song", id: SONG_WORDS[i][0] };
    for (i = 0; i < DANCE_WORDS.length; i++)
      for (j = 0; j < DANCE_WORDS[i][1].length; j++)
        if (t.indexOf(" " + DANCE_WORDS[i][1][j] + " ") !== -1)
          return { type: "dance", id: DANCE_WORDS[i][0] };
    var sing = /\b(sing|song|sing along|karaoke|concert)\b/.test(t);
    var dance = /\b(dance|gbese|shaku|dance party)\b/.test(t);
    if (sing && dance) return { type: "both" };
    if (sing) return { type: "song", id: null };
    if (dance) return { type: "dance", id: null };
    return null;
  }

  return {
    SONGS: SONGS, songById: songById, lineText: lineText, lineAtBeat: lineAtBeat,
    totalBeats: totalBeats, BEATS_PER_LINE: BEATS_PER_LINE,
    DANCES: DANCES, danceById: danceById, MOVES: MOVES,
    dancePoseAt: dancePoseAt, singPoseAt: singPoseAt,
    VOICES: VOICES, voiceById: voiceById,
    BACKINGS: BACKINGS, backingById: backingById, MODES: MODES,
    degreeToSemitone: degreeToSemitone, midiToFreq: midiToFreq,
    buildSongSchedule: buildSongSchedule, buildDanceSchedule: buildDanceSchedule,
    danceTotalBeats: danceTotalBeats, judgeTap: judgeTap,
    rewardFor: rewardFor, emptyMusic: emptyMusic,
    normaliseMusic: normaliseMusic, recordPerformance: recordPerformance,
    parseMusicRequest: parseMusicRequest
  };
});
