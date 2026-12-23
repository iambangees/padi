# Padi daily improvement roadmap

Owner directive 2026-12-19: improve daily like CutLab — voice, character
animation/movements, more features. One tested live improvement per day.
Quality bar (AGENTS.md): custom SVG icons, zero emoji UI, options depth,
polish pass before done.

- [x] **Day 1 — Voice quality** (2026-12-20): 10 repeat voices (Chipmunk,
  Baby Padi, Deep, Giant, Robot, Alien, Echo Hall, Cave, Old Phone, Normal)
  with formant EQ + ring/drive/echo shaping instead of plain speed change;
  silence trim + loudness normalise + compressor; real amplitude lip-sync
  (analyser → mouth, attack/release smoothing, talk bob) for repeat-back and
  live mic meter while recording; waveform of last take, pitch-tweak slider,
  hear-it-again. Tests 59 unit + 26 browser. SW padi-v2.
  Honest limit: no true pitch-shifter in browsers — pitch moves with rate,
  formant/EQ sells the character. Phone mic proof still pending (his test).
- [x] **Day 2 — Animation polish** (2026-12-21): spring squash-and-stretch
  (volume-preserving, velocity stretch in air, landing squash + dust puffs,
  anticipation on jump/poke, dance beat squash); secondary motion — ear flop
  springs, tail whip after turns, belly jiggle, head lag; smoother
  transitions — every trick pose blends in/out over idle/walk with an
  attack/release envelope, damped look/blink, autonomous glances; walk
  around room — wander/zoomies/stay-put modes (Style panel, persisted),
  leg/arm counter-swing walk cycle, turn lean, camera follow, tap-the-floor
  to call him over, Walk button + trick + chat command ("walk around",
  "come here", "waka"). Reduced-motion respected. Tests 80 unit + 38 browser.
  SW padi-v4.
- [x] **Day 3 — Facial expressions / emotions system** (2026-12-22):
  12 picker faces (joyful, love, surprised, curious, playful, shy, proud,
  content, sleepy, sad, worried, grumpy) on a 30-channel blended parameter
  rig (site/face.js) — brows height/tilt/pinch, eyelids, happy-arc eyes,
  heart/star pupils, pupil dilation, wink, mouth curve/width/O/flat/tongue/
  teeth, blush, ear droop/perk, head tilt/pitch, gaze, blink rate, tears,
  sweat, anger vein, sparkles, ? / ! marks, sleepy nod, grumpy tremble.
  Emotions melt (damped channels), transient faces return to the mood
  baseline (great=joyful … low=sad); every trick/poke/walk carries a face;
  chat asks ("be grumpy", "wink", "make a face") + emotion replies; Faces
  grid in Tricks + live emotion pill; drawn-shape hearts/sparkles (no glyph
  emoji). Tests 104 unit + 48 browser. SW padi-v5.
- [x] **Day 4 — Mini-games** (2026-12-23): three full games in a new
  Games tab (site/games.js pure logic + canvas/DOM UI) — Treat Catch
  (30s arcade: drag/tap/arrow-key basket, fish + golden stars + chilli
  hazards, combo bonuses, score popups), Memory Match (flip-card pairs
  with 3D flip, moves/timer scoring) and Padi Says (trick-pad sequence
  memory with tones, grows a round at a time). Easy/Normal/Hard
  difficulty across all three, best scores + wins/played/coins record
  persisted, coin + XP rewards paid into the care systems, Padi reacts
  live (faces, dance on a win). Chat opens games ("play a game", "treat
  catch", "memory match", "padi says"); Games button in the action bar;
  Feed "Play together" now opens the hub. Tests 137 unit + 62 browser.
  SW padi-v6.
- [ ] **Day 5 — Chat brain depth**: memory, Pidgin expansion.
- [ ] **Day 6 — Outfits / rooms / shop depth**
- [ ] **Day 7 — Sing-along songs + dance choreography**
- [ ] **Day 8 — Camera AR-ish photo mode**
- [ ] **Day 9 — Routines / reminders**
- [ ] **Day 10 — Hardening / perf**
