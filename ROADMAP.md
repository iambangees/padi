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
- [x] **Day 5 — Chat brain depth** (2026-12-24): persistent on-device
  memory — 9 slots (favourite food/colour/game/song, city, hobby,
  birthday, best friend, dream) + free "remember that..." notes, taught in
  English or Pidgin phrasings, recalled by question, woven into greetings,
  hungry/bored/sad replies and fallbacks; memory card in the Chat tab
  (fact chips with per-fact forget, teach-starter chips that prefill the
  input, ask/forget-everything actions). Pidgin expansion — auto-detection
  (yarn Pidgin, he answers Pidgin even with the toggle off), 12-phrase
  teacher, 26-word dictionary lookup, Pidgin quiz, speak-Pidgin/English
  switching, Pidgin jokes/facts/riddles/stories/proverbs. Chat depth —
  two-step riddles with hints/retries, "another one" follow-ups that never
  repeat the last joke/fact/story/proverb/phrase, "do it again", yes/no/
  why/and-you, feelings, compliments, NEPA/rain/heat/football/money/
  school/work topics, honest identity, level-as-age, time/date.
  Tests 192 unit + 73 browser. SW padi-v7.
  Honest limit: still a rule-based brain, not a cloud AI — it only knows
  what its patterns catch, and memory never leaves the device.
- [x] **Day 6 — Outfits / rooms / shop depth** (2026-12-25): real shop in
  the Style tab (site/shop.js pure economy logic) — 22 wearable pieces in
  combinable slots (hat / eyes / neck / body: crown, wizard hat, halo,
  party hat, beanie, headphones, flower, sunglasses, star shades, hero
  mask, bell collar, bow tie, gold medal, hoodie, backpack, cape, wings
  + the originals) worn together, plus 3 new rooms (beach with umbrella/
  sea, snow day with snowman/pines, space with ringed planet/rocket) for
  7 total. Starter pieces stay free and owned (grandfathered, legacy
  outfit/room migrate into slots); new pieces cost coins from
  games/chat/levels/daily coins, fancier ones ask for a level (wings
  lv5), one piece 30% off daily (rotating deal banner). Try-on preview
  before buying (pieces and rooms), 6 one-tap Looks with buy-the-rest
  totals (Cool Cat, Royal, Beach Day, Cosy, Super Padi, Party Time),
  8 accessory colours recolouring tintable pieces live, Surprise me,
  category filters, wearing summary. Chat dressing: "wear the crown",
  "take off the cap", "go to the beach", "what are you wearing",
  "open the shop", "take everything off" (Pidgin replies too).
  Tests 238 unit + 92 browser. SW padi-v8.
- [x] **Day 7 — Sing-along songs + dance choreography** (2026-12-26):
  sing-along studio in a new Music tab (site/music.js pure logic) — 6
  original songs (Sunshine Parade, Moonlight Lullaby, Bounce Bounce,
  Rainy Day Shuffle, Starlight Serenade lv2, Champion Anthem lv3) with
  karaoke syllable highlighting, lyric strip on stage, count-in, beat
  dots and progress; 6 beat-synced choreographies (Side Step Shuffle,
  Paw Wave Party, Spin Cycle, Hopscotch Hop, Robot Paws lv2, Glide Walk
  lv3) from 17 interpolated moves (clap/wave/spin/hop/step/robot/shimmy/
  glide/bow) applied to the 3D rig with beat squash and note sprites.
  Sing / dance / both modes, 5 singing voices (Sweet, Chipmunk, Deep,
  Robot, Echo Hall), 4 backings (full band, soft keys, beat only,
  a cappella), tempo 75–125%, pause/resume, surprise me, song/dance
  previews, tap-the-beat pad with Perfect/Great/Good judging, combos and
  coin+XP rewards, shows/songs/best-combo record persisted. All audio
  generated live with WebAudio (melody vibrato + formant, chords, bass,
  kick/clap/hat) — no audio files; lip-sync from the voice analyser with
  a note-envelope fallback when muted. Action-bar Sing/Dance, tricks and
  chat ("sing the lullaby", "dance the spin cycle", "stop the music",
  Pidgin replies too) all start real performances; other tricks
  interrupt the show. Tests 276 unit + 105 browser. SW padi-v9.
  Honest limit: synthesized singing voice, not a recorded singer; real
  speaker/mic feel on his phone still the live proof.
- [x] **Day 8 — Camera AR-ish photo mode** (2026-12-27): photo studio in
  a new Photo tab (site/photo.js pure logic) — 8 backdrops behind the
  transparent 3D pet (live camera front/back with torch where supported
  and mirror toggle, uploaded picture, his room, sunset/meadow/
  starlight/candy/studio scenes), drag + pinch placement with soft
  ground shadow, size slider, mirror Padi, rule-of-thirds grid, 12
  poses, 7 frames (polaroid with caption band, confetti, film strip...),
  7 filters, 6 drawn sticker sets, caption + date stamp + signature,
  4 shapes (4:5/1:1/9:16/16:9 at 1280px), self-timer 3/5/10s with
  countdown beeps, burst of 3 with changing faces, flash + shutter
  sound, session gallery with save/share/delete, first-3-photos-daily
  coin rewards, settings + record persisted. Camera starts only on an
  explicit tap/chat ask and stops on tab exit or page hide; denied/no
  camera falls back honestly to room/upload/scenes. Chat: "take a
  selfie", "say cheese", "make we snap", "jump photo" (Pidgin replies
  too); action-bar Photo opens the studio. Tests 308 unit + 124 browser
  (fake camera device covers the live path). SW padi-v10.
  Honest limit: AR-ish overlay, not true AR — he is dragged/scaled by
  hand, no face/surface tracking; real camera feel on his phone is the
  live proof, and session shots need saving before the tab closes.
- [x] **Full-screen stage redesign** (2026-12-27, owner request): one
  screen — 100dvh 3D stage, glass top bar + compact meters overlaying the
  room, action strip + 7-tab dock inside the screen at the bottom, panels
  as bottom sheets (side panel on desktop) scrolling internally only,
  page never scrolls, Padi shifts up/side and stays visible while tools
  change him in real time; tap open tab / close button / Escape closes a
  sheet; safe-area aware, 360px + desktop tested. SW padi-v11.
- [x] **Day 9 — Routines / reminders** (2026-12-28): new Day tab
  (site/routine.js pure logic) — 8-item daily care routine (feed, water,
  chat, game, trick, music, photo, bath) ticked automatically by doing
  each thing anywhere in the app, half-day 10-coin and full-day
  25-coin + XP rewards, 7-day dots and a streak; reminders with label,
  time, repeat (once/daily/weekdays/weekends) and 10 icons, 8 quick
  ideas, 4 one-tap routine packs (Morning Glow, Study Sprint, Healthy
  Day, Wind Down, duplicates skipped), 4 alarm sounds, next-reminder
  countdown, toggle/snooze/delete per reminder. Due reminders ring an
  alarm card over the stage (sound pattern, vibration, Done pays
  3 coins, Snooze 5/10 re-rings), optional browser notifications while
  minimised, and missed reminders (app closed at the time) greet the
  owner on return instead of vanishing. Chat creates/lists/deletes/
  snoozes in English and Pidgin ("remind me to drink water at 6pm",
  "remind me in 10 minutes to stretch", "remind me make I call mama
  for 7:30pm", "wake me at 6am every weekday"); greeting mentions the
  next reminder. Tests 346 unit + 142 browser. SW padi-v12.
  Honest limit: a web page cannot ring while fully closed and there is
  no push server — alarms ring while Padi is open, pop up while
  minimised only with notification permission, and missed ones are
  caught up on return.
- [x] **Day 10 — Hardening / perf** (2026-12-29): adaptive render
  quality (site/perf.js pure logic) — 4 tiers (pixel ratio, shadow
  size, 30fps cap at the bottom) and a governor that steps down after
  one slow 60-frame window, climbs back only after three fast ones,
  with a cooldown against oscillation; Auto starts from device hints
  (memory, cores, screen density, data saver) and a low unplugged
  battery floors it at Light/Battery saver. Manual Smoothest /
  Balanced / Battery saver modes, live FPS/quality/sharpness/save-size
  readout in Style, chat control ("battery saver", "full quality",
  "how fast are you", Pidgin replies). Save hardening — every core
  field type-checked and clamped on load, rotating on-device safety
  copy every 5 minutes, corrupt main save recovers from it with a
  greeting, save on pagehide/hide, downloadable backup file with
  validated restore (current Padi kept as safety copy first) and a
  double-confirmed start-over; restore/reset suspend the exit-save so
  they cannot be overwritten on reload. WebGL context loss shows a
  restore card and resumes on context return instead of freezing.
  Tests 376 unit + 150 browser (real context lose/restore and
  corrupt-save recovery covered). SW padi-v13.
  Honest limit: Auto judges by frame time, so a hot phone throttling
  mid-session steps down — that is the point; real-device feel is
  still his phone proof. Roadmap complete: Days 1–10 all shipped.

## Phase 2 — Living companion (January 2027, owner locked 2026-12-29)
Goal: fully interactive experience, personality/realism/UX/retention, daily return. Improve existing before adding more. Daily sprint continues ~16:55.

- [x] **Day 11 — Existing-feature polish audit** (2026-12-30):
  boot screen with a watchdog (friendly waking face, slow-connection
  note at 6s, honest stuck state + reload at 14s, noscript message —
  never a silent blank); every sheet gets a real drag handle (pull
  down / right on desktop, flick closes, short pull snaps back,
  rubber-band the wrong way, tap or keyboard closes); Undo toasts for
  deleted reminders, photos and memories (forget-one and forget-all),
  toasts sized to their message and touch-transparent except the Undo
  button; offline pill + back-online toast; action-bar scroll-edge
  fades; a 4-step first-tap hint tour that retires itself as each
  thing is done and never shows to returning owners; 16px inputs (no
  iOS focus zoom), empty chat send nudges instead of silently doing
  nothing, meter/tab ARIA values wired for screen readers. Pure logic
  in site/polish.js. Tests 389 unit + 161 browser (incl. no-emoji
  scan). SW padi-v14.
  Honest limit: boot watchdog can only offer reload if scripts fail;
  real-device feel of sheet drag is still his phone proof.
- [x] **Day 12 — Natural movement** (2026-12-31): movement-feel presets
  (Calm / Natural / Bouncy in Style, persisted, chat "move calmly" /
  "bounce more", Pidgin replies) shaping stride, bob, arm swing, ear
  flop, tail wag, breath rate/depth, idle sway, turn lean and
  acceleration. Real gait (site/anim.js gaitPose): foot lift on the
  swing leg, hip shift/roll over the stance foot, shoulder
  counter-rotation, head counter-roll, tail counter-swing, stride
  length growing with speed so feet plant instead of skating, footfall
  belly/ear responses. Weight: turn lean + pivot crouch + head-lead
  gaze, acceleration pitch/dip, crouch anticipation before big turns,
  arrival settle scaled by travel speed, turn-aware walk speed.
  Breathing: asymmetric inhale/exhale/rest cycle driving chest, belly,
  shoulders and head, deepening with exertion (walking/tricks/shows)
  and slowing/deepening when sleepy. Idle life: slow foot-to-foot
  weight shifts with countering head/arms, independent ear twitches,
  tail-tip lag spring, eyes saccading ahead of the head, occasional
  double-blinks, glances that sometimes return to centre. Reduced
  motion dampens everything. Tests 403 unit + 169 browser (incl.
  no-emoji scan). SW padi-v15.
  Honest limit: still a stylised code-built character — no knee/elbow
  joints, so foot lift and arm swing carry the gait; real-device feel
  is still his phone proof.
- [x] **Day 13 — Spontaneous behaviour** (2027-01-01): Padi starts
  moments on his own (site/life.js pure logic) — needs first (hungry /
  sleepy / low asks), time-of-day (morning stretch, night wind-down),
  one gentle routine nudge per missing item per day from mid-afternoon,
  idle check-ins, celebration dances/spins when he is well, and ideas
  for a game, song or photo; weighted pick, never the same moment
  back-to-back, English + Pidgin lines. Anti-nag rules: never while a
  panel/game/song/photo/alarm/recording is busy, never right after a
  touch (idle gate), real jittered cooldowns, bubble-only — never
  surprise speech or sound. Four modes in Style (Quiet needs-only /
  Gentle default / Lively / Off, persisted) plus a Surprise me now
  button; chat control ("do something spontaneous", "be more
  spontaneous", "quiet down", "stop interrupting", Pidgin too).
  Greetings now know absence (brief / short / half-day / day / long /
  new owner) and daypart (early / morning / afternoon / evening /
  night) with name + honest need woven in, and returning to the tab
  after 5+ minutes hidden gets a welcome-back. Tests 418 unit + 176
  browser (incl. no-emoji scan). SW padi-v16.
  Honest limit: moments only happen while Padi is open — a web page
  cannot act while fully closed, and there is no push server.
- [ ] Day 14 — Personality core: traits (playful/shy/curious/bold) develop from interaction history, visible personality card.
- [ ] Day 15 — Personality in chat/animation: trait-weighted replies, preferences, nicknames, inside jokes.
- [ ] Day 16 — Long-term memory depth: episodic memories (events/dates), recall in context, memory management UI.
- [ ] Day 17 — Contextual conversation: topic continuity, follow-ups, less robotic varied phrasing, honest rule-based limit.
- [ ] Day 18 — Voice improvement: recognition flow, confidence/fallback, response timing, voice styles depth.
- [ ] Day 19 — Day/night cycle: lighting, sleep/wake, routines tied to real time, manual override.
- [ ] Day 20 — Customizable home I: furniture placement, drag/scale, save layouts.
- [ ] Day 21 — Customizable home II: decorations shop/unlockables, themes, day/night home lighting.
- [ ] Day 22 — Evolution/leveling: life stages with visual change, level rewards, evolution moments.
- [ ] Day 23 — Achievements/rewards: badges, streak rewards, unlockable accessories tied to milestones.
- [ ] Day 24 — More mini-games I: new game + daily challenge.
- [ ] Day 25 — Interactive activities: drawing, storytelling, hide-and-seek in room.
- [ ] Day 26 — Multilingual Hausa: UI/chat basics, phrases, honest coverage labels.
- [ ] Day 27 — Multilingual Yoruba + Igbo: same depth, language picker, mixed-language replies.
- [ ] Day 28 — PWA install/offline: install prompt, offline verify, update flow, icon/splash polish.
- [ ] Day 29 — Mobile performance: weak-phone budget, battery, load time, adaptive quality tuning.
- [ ] Day 30 — Interaction-history response: bond meter, relationship milestones, behaviour adapts to care style.
- [ ] Day 31 — Onboarding/public-ready: first-minute experience, share cards, privacy/on-device explanation.
- [ ] Day 32 — Retention loop: daily surprise, weekly recap, gentle return hooks (no nagging).
- [ ] Day 33 — Hardening: save migration, corrupt recovery, cross-device backup proof.
- [ ] Day 34 — Public launch polish: landing copy, screenshots, promo assets, final audit.
