/* Padi mini-games (Day 4) — pure game logic, no DOM.
   Works in browser (window.PadiGames) and Node (module.exports) for tests.
   Three games: Treat Catch (arcade), Memory Match (pairs), Padi Says
   (sequence). Every game has three difficulties, a score, and a reward
   (coins + XP) the app pays into Padi's care systems. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiGames = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Deterministic RNG (mulberry32) so tests and daily seeds are stable. */
  function makeRng(seed) {
    var a = (typeof seed === "number" ? seed : Math.floor(Math.random() * 1e9)) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  var DIFFICULTIES = {
    easy:   { id: "easy",   name: "Easy",   desc: "Relaxed pace, gentle rewards" },
    normal: { id: "normal", name: "Normal", desc: "The proper Padi challenge" },
    hard:   { id: "hard",   name: "Hard",   desc: "Fast paws, bigger rewards" }
  };
  function difficulty(id) { return DIFFICULTIES[id] || DIFFICULTIES.normal; }

  var GAMES = [
    { id: "catch", name: "Treat Catch", icon: "basket",
      desc: "Slide the basket and catch falling treats. Golden stars are worth five. Mind the chillies.",
      how: "Drag, tap a side, or use arrow keys. 30 seconds on the clock." },
    { id: "memory", name: "Memory Match", icon: "cards",
      desc: "Flip the cards and find every matching pair in as few moves as you can.",
      how: "Tap two cards. Match them all to win." },
    { id: "says", name: "Padi Says", icon: "gamepad",
      desc: "Padi shows a sequence of tricks. Repeat it back — it grows by one every round.",
      how: "Watch the pads light up, then tap them in the same order." }
  ];
  function gameById(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  /* ---------------- Treat Catch ----------------
     Coordinates are normalised: x in [0,1], y in [0,1] top to bottom.
     The basket sits at y = BASKET_Y and catches within BASKET_HALF. */
  var CATCH_PRESETS = {
    easy:   { duration: 30, spawnEvery: 0.85, fallSpeed: 0.34, chilliChance: 0.10, goldenChance: 0.08, basketHalf: 0.13 },
    normal: { duration: 30, spawnEvery: 0.62, fallSpeed: 0.48, chilliChance: 0.16, goldenChance: 0.08, basketHalf: 0.115 },
    hard:   { duration: 30, spawnEvery: 0.45, fallSpeed: 0.64, chilliChance: 0.22, goldenChance: 0.10, basketHalf: 0.10 }
  };
  var BASKET_Y = 0.90;
  var TREAT_POINTS = { fish: 1, golden: 5, chilli: -3 };

  function createCatch(diffId, seed) {
    var preset = CATCH_PRESETS[difficulty(diffId).id];
    return {
      game: "catch", difficulty: difficulty(diffId).id, preset: preset,
      rng: makeRng(seed), timeLeft: preset.duration, elapsed: 0,
      basketX: 0.5, items: [], spawnIn: 0.25, nextId: 1,
      score: 0, combo: 0, bestCombo: 0, caught: 0, missed: 0, chillies: 0,
      over: false, events: []
    };
  }
  function spawnTreat(st) {
    var roll = st.rng();
    var kind = roll < st.preset.chilliChance ? "chilli"
      : roll < st.preset.chilliChance + st.preset.goldenChance ? "golden" : "fish";
    st.items.push({
      id: st.nextId++, kind: kind,
      x: 0.07 + st.rng() * 0.86, y: -0.04,
      speed: st.preset.fallSpeed * (0.85 + st.rng() * 0.4),
      sway: st.rng() * Math.PI * 2, spin: (st.rng() - 0.5) * 2.4
    });
  }
  /* Advance the simulation. basketX is where the player wants the basket;
     the basket glides toward it so keyboard/tap control stays smooth. */
  function stepCatch(st, dt, basketX) {
    st.events = [];
    if (st.over || !(dt > 0)) return st;
    dt = Math.min(dt, 0.1); /* slow devices: no slow-motion */
    st.elapsed += dt;
    st.timeLeft = Math.max(0, st.preset.duration - st.elapsed);
    if (typeof basketX === "number") {
      var target = clamp(basketX, st.preset.basketHalf, 1 - st.preset.basketHalf);
      st.basketX += (target - st.basketX) * Math.min(1, dt * 14);
    }
    st.spawnIn -= dt;
    while (st.spawnIn <= 0 && st.timeLeft > 0) {
      spawnTreat(st);
      st.spawnIn += st.preset.spawnEvery * (0.75 + st.rng() * 0.5);
    }
    var kept = [];
    st.items.forEach(function (it) {
      var prevY = it.y;
      it.y += it.speed * dt;
      it.sway += dt * 3;
      var x = it.x + Math.sin(it.sway) * 0.012;
      var crossed = prevY < BASKET_Y && it.y >= BASKET_Y;
      if (crossed && Math.abs(x - st.basketX) <= st.preset.basketHalf) {
        if (it.kind === "chilli") {
          st.score = Math.max(0, st.score + TREAT_POINTS.chilli);
          st.combo = 0; st.chillies++;
          st.events.push({ type: "chilli", x: x, points: TREAT_POINTS.chilli });
        } else {
          st.combo++;
          st.bestCombo = Math.max(st.bestCombo, st.combo);
          var bonus = st.combo >= 8 ? 2 : st.combo >= 4 ? 1 : 0;
          var pts = TREAT_POINTS[it.kind] + bonus;
          st.score += pts; st.caught++;
          st.events.push({ type: "catch", kind: it.kind, x: x, points: pts, combo: st.combo });
        }
      } else if (it.y > 1.05) {
        if (it.kind !== "chilli") { st.missed++; st.combo = 0; }
        st.events.push({ type: "miss", kind: it.kind, x: x });
      } else kept.push(it);
    });
    st.items = kept;
    if (st.timeLeft <= 0) { st.over = true; st.events.push({ type: "over", score: st.score }); }
    return st;
  }

  /* ---------------- Memory Match ---------------- */
  var MEMORY_PRESETS = {
    easy:   { pairs: 6,  cols: 4 },
    normal: { pairs: 8,  cols: 4 },
    hard:   { pairs: 12, cols: 6 }
  };
  var MEMORY_FACES = ["fish", "paw", "star", "heart", "music", "moon",
                      "leaf", "drop", "coin", "bolt", "cap", "sparkle"];
  function createMemory(diffId, seed) {
    var preset = MEMORY_PRESETS[difficulty(diffId).id];
    var faces = MEMORY_FACES.slice(0, preset.pairs);
    var deck = shuffle(faces.concat(faces), makeRng(seed));
    return {
      game: "memory", difficulty: difficulty(diffId).id, preset: preset,
      cards: deck.map(function (face, i) {
        return { index: i, face: face, faceUp: false, matched: false };
      }),
      open: [], moves: 0, matchedPairs: 0, startedAt: null, elapsedMs: 0,
      locked: false, over: false
    };
  }
  /* Flip one card. Returns {result: "first"|"match"|"miss"|"ignored"|"won"}.
     On a miss the pair stays visible until resolveMemory() flips it back,
     so the UI can show both cards briefly. */
  function flipMemory(st, index, nowMs) {
    var card = st.cards[index];
    if (st.over || st.locked || !card || card.faceUp || card.matched)
      return { result: "ignored" };
    if (st.startedAt === null && typeof nowMs === "number") st.startedAt = nowMs;
    card.faceUp = true;
    st.open.push(index);
    if (st.open.length === 1) return { result: "first", face: card.face };
    st.moves++;
    var a = st.cards[st.open[0]], b = st.cards[st.open[1]];
    if (a.face === b.face) {
      a.matched = b.matched = true;
      st.matchedPairs++;
      st.open = [];
      if (st.matchedPairs === st.preset.pairs) {
        st.over = true;
        if (st.startedAt !== null && typeof nowMs === "number")
          st.elapsedMs = Math.max(0, nowMs - st.startedAt);
        return { result: "won", face: card.face, moves: st.moves };
      }
      return { result: "match", face: card.face };
    }
    st.locked = true;
    return { result: "miss" };
  }
  function resolveMemory(st) {
    st.open.forEach(function (i) { if (!st.cards[i].matched) st.cards[i].faceUp = false; });
    st.open = []; st.locked = false;
    return st;
  }
  /* Score: perfect memory is `pairs` moves; every extra move costs points,
     and a slow finish trims a little more. Never below a small floor. */
  function memoryScore(st) {
    var base = st.preset.pairs * 10;
    var movePenalty = Math.max(0, st.moves - st.preset.pairs) * 2;
    var seconds = Math.round((st.elapsedMs || 0) / 1000);
    var timePenalty = Math.max(0, seconds - st.preset.pairs * 6);
    return Math.max(10, base - movePenalty - Math.floor(timePenalty / 2));
  }

  /* ---------------- Padi Says ---------------- */
  var SAYS_PADS = [
    { id: "wave",  name: "Wave",  icon: "wave",  tone: 523.25 },
    { id: "jump",  name: "Jump",  icon: "jump",  tone: 659.25 },
    { id: "dance", name: "Dance", icon: "dance", tone: 783.99 },
    { id: "sing",  name: "Sing",  icon: "music", tone: 1046.5 }
  ];
  var SAYS_PRESETS = {
    easy:   { flashMs: 620, gapMs: 260 },
    normal: { flashMs: 480, gapMs: 200 },
    hard:   { flashMs: 340, gapMs: 140 }
  };
  function createSays(diffId, seed) {
    var st = {
      game: "says", difficulty: difficulty(diffId).id,
      preset: SAYS_PRESETS[difficulty(diffId).id],
      rng: makeRng(seed), sequence: [], round: 0, inputIndex: 0,
      phase: "idle", /* idle | showing | input | over */
      score: 0, over: false
    };
    return st;
  }
  function saysNextRound(st) {
    st.sequence.push(Math.floor(st.rng() * SAYS_PADS.length));
    st.round = st.sequence.length;
    st.inputIndex = 0;
    st.phase = "showing";
    return st;
  }
  /* Feed one pad tap during the input phase. */
  function saysTap(st, padIndex) {
    if (st.phase !== "input" || st.over) return { result: "ignored" };
    if (padIndex !== st.sequence[st.inputIndex]) {
      st.phase = "over"; st.over = true;
      st.score = Math.max(0, st.round - 1);
      return { result: "wrong", expected: st.sequence[st.inputIndex], score: st.score };
    }
    st.inputIndex++;
    if (st.inputIndex >= st.sequence.length) {
      st.score = st.round;
      st.phase = "idle";
      return { result: "round-complete", round: st.round, score: st.score };
    }
    return { result: "correct", remaining: st.sequence.length - st.inputIndex };
  }

  /* ---------------- rewards + records ----------------
     Coins buy food/outfits, XP levels Padi up. Rewards scale with
     difficulty and performance but stay modest: games are a treat,
     not a money printer. */
  function rewardFor(gameId, diffId, score, won) {
    var mult = { easy: 0.7, normal: 1, hard: 1.5 }[difficulty(diffId).id];
    var coins, xp;
    if (gameId === "catch") {
      coins = Math.round(clamp(score, 0, 60) * 0.8 * mult);
      xp = Math.round(6 + clamp(score, 0, 60) * 0.35 * mult);
    } else if (gameId === "memory") {
      coins = won ? Math.round(clamp(score, 0, 140) * 0.22 * mult) : 0;
      xp = won ? Math.round(10 + clamp(score, 0, 140) * 0.08 * mult) : 3;
    } else { /* says: score = rounds completed */
      coins = Math.round(clamp(score, 0, 20) * 2.2 * mult);
      xp = Math.round(4 + clamp(score, 0, 20) * 1.6 * mult);
    }
    return { coins: Math.max(0, coins), xp: Math.max(1, xp) };
  }
  function emptyRecords() {
    return {
      best: { catch: 0, memory: 0, says: 0 },
      played: 0, wins: 0, coinsEarned: 0, difficulty: "normal"
    };
  }
  function normaliseRecords(raw) {
    var out = emptyRecords();
    if (!raw || typeof raw !== "object") return out;
    ["catch", "memory", "says"].forEach(function (id) {
      if (raw.best && typeof raw.best[id] === "number")
        out.best[id] = Math.max(0, Math.floor(raw.best[id]));
    });
    ["played", "wins", "coinsEarned"].forEach(function (k) {
      if (typeof raw[k] === "number") out[k] = Math.max(0, Math.floor(raw[k]));
    });
    if (DIFFICULTIES[raw.difficulty]) out.difficulty = raw.difficulty;
    return out;
  }
  /* Record a finished game; returns {records, isBest}. Pure: input untouched. */
  function recordResult(records, gameId, score, won, coins) {
    var next = normaliseRecords(JSON.parse(JSON.stringify(records || {})));
    var isBest = score > (next.best[gameId] || 0);
    if (isBest) next.best[gameId] = score;
    next.played++;
    if (won) next.wins++;
    next.coinsEarned += Math.max(0, coins || 0);
    return { records: next, isBest: isBest };
  }
  /* Chat phrases that open a game. Longest phrase wins. */
  var GAME_WORDS = [
    ["catch", ["treat catch", "catch treats", "catch game"]],
    ["memory", ["memory match", "memory game", "card game", "matching game"]],
    ["says", ["padi says", "simon says", "sequence game"]],
    ["any", ["play a game", "play game", "mini game", "mini games", "minigame", "lets play", "let us play", "play with me", "play together", "play games", "games"]]
  ];
  function parseGameRequest(text) {
    var t = " " + String(text || "").toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim() + " ";
    var best = null;
    GAME_WORDS.forEach(function (pair) {
      pair[1].forEach(function (w) {
        if (t.indexOf(" " + w + " ") !== -1 || t.indexOf(" " + w) !== -1) {
          if (!best || w.length > best.len) best = { id: pair[0], len: w.length };
        }
      });
    });
    return best ? best.id : null;
  }

  return {
    GAMES: GAMES, gameById: gameById,
    DIFFICULTIES: DIFFICULTIES, difficulty: difficulty,
    makeRng: makeRng, shuffle: shuffle,
    CATCH_PRESETS: CATCH_PRESETS, BASKET_Y: BASKET_Y, TREAT_POINTS: TREAT_POINTS,
    createCatch: createCatch, stepCatch: stepCatch,
    MEMORY_PRESETS: MEMORY_PRESETS, MEMORY_FACES: MEMORY_FACES,
    createMemory: createMemory, flipMemory: flipMemory,
    resolveMemory: resolveMemory, memoryScore: memoryScore,
    SAYS_PADS: SAYS_PADS, SAYS_PRESETS: SAYS_PRESETS,
    createSays: createSays, saysNextRound: saysNextRound, saysTap: saysTap,
    rewardFor: rewardFor, emptyRecords: emptyRecords,
    normaliseRecords: normaliseRecords, recordResult: recordResult,
    parseGameRequest: parseGameRequest
  };
});
