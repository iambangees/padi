# Padi — my phone pet

A personal phone pet: a real 3D character built entirely in code (Three.js,
vendored locally — no external models, works offline after first load).

## What he does
- **Talk**: record your voice, he repeats it back in 10 voices (Chipmunk,
  Baby Padi, Deep, Giant, Robot, Alien, Echo Hall, Cave, Old Phone, Normal)
  with formant shaping, silence trim, loudness cleanup, a pitch-tweak slider,
  waveform, live level meter and real amplitude lip-sync. Save the voice
  note to share.
- **Voice commands** (Chrome-style speech recognition): "do a backflip",
  "sing", "dance", "how far"... Typing always works everywhere.
- **Chat**: personality brain in English or Pidgin — yarn Pidgin and he
  answers in Pidgin even with the toggle off. He **remembers** what you teach
  him (favourite food/colour/game/song, city, hobby, birthday, best friend,
  dream, free notes via "remember that..."), recalls it in greetings and
  replies, shows it on a memory card in the Chat tab, and forgets single
  facts or everything on request — all on-device. He teaches Pidgin phrases,
  runs a Pidgin quiz, looks words up in his dictionary, tells proverbs,
  two-step riddles with hints, jokes/facts/stories that never repeat back to
  back ("another one" keeps them coming), and answers by mood, time and
  Naija life (NEPA, rain, football...). Replies can be spoken aloud.
- **Animations**: backflip, sing (mic + floating notes), dance, wave, jump,
  spin, sleep, laugh, eat, drink, bath, dizzy fall, sad/happy, and different
  poke reactions for head / body / belly. Spring squash-and-stretch, ear-flop
  / tail-whip / belly-jiggle secondary motion, blended trick transitions,
  blinking, look-at-touch plus autonomous glances, mouth moves when speaking.
- **Faces**: 12 blended facial expressions (joyful, in love, surprised,
  curious, playful wink, shy, proud, content, sleepy, sad, worried, grumpy)
  on a parameter rig — brows, eyelids, pupil shapes (heart/star), mouth
  shapes (grin/O/flat/frown, tongue, teeth), blush, ear droop, gaze, tears,
  sweat drop, anger vein, sparkles, ? / ! marks. Emotions melt into each
  other, never snap. Mood picks the resting face; tricks, pokes and chat
  ("be grumpy", "wink", "make a face") change it. Faces picker in Tricks,
  live emotion pill on stage.
- **Walking**: Padi strolls around the room on his own (Wander), does fast
  laps and hops (Zoomies), or stays put — Style panel, remembered. Tap the
  floor and he walks there; Walk button, trick and chat command included.
- **Mini-games** (Games tab, or say "play a game"): Treat Catch (slide the
  basket, catch fish and golden stars, dodge chillies, combo bonuses),
  Memory Match (flip-card pairs) and Padi Says (repeat his trick sequence).
  Three difficulties, best scores, wins/played record, coin + XP rewards
  paid into his care systems; Padi reacts while you play.
- **Care systems**: belly/happy/energy meters decaying over real time,
  feeding menu (free fish, suya, jollof, cake...), coins, XP, levels,
  trick unlocks, daily coins, time-aware greetings.
- **Shop + customise** (Style tab): 22 wearable pieces in combinable slots
  (hat / eyes / neck / body — crown, wizard hat, halo, star shades, hero
  mask, medal, cape, wings, hoodie and more) plus 7 rooms (living, bedroom,
  garden, night, beach, snow day, space). Starter pieces are free forever;
  new pieces cost coins earned from games/chat/levels, fancier ones ask for
  a level, one piece is 30% off each day, and everything can be tried on
  before buying. Six one-tap Looks, 8 accessory colours, 8 fur colours,
  stripes on/off, names. Chat works too: "wear the crown", "go to the
  beach", "what are you wearing", "open the shop".
- **Photo mode**: snapshot PNG download.
- Custom SVG icons, zero emoji UI, PWA, state stays on the device.

## Honest limits
- Voice commands need a browser with speech recognition (Chrome) and usually
  data; repeat-back recording works in most modern browsers; typed chat and
  buttons work everywhere.
- The character is stylised low-poly 3D built from code — alive and
  expressive, not a Pixar model.
- Chat brain is rule-based personality, not a cloud AI. It never sends your
  words anywhere.

## Tests
- `node test-unit.js` — 192 tests (command parser, chat/Pidgin/memory, meters, XP, voice + animation + face + games engines)
- `node test-browser.js` — 73 tests (real 3D render pixel check, animations,
  chat, feeding, customise, poke, voice cards + amplitude lip-sync, walking /
  squash springs / movement modes / floor tap, face picker + blended
  expressions / wink / chat faces / mood baseline, mini-games hub + all three
  games played to completion with rewards/records, memory card
  teach/recall/forget + Pidgin auto-detect/lesson + two-step riddle,
  zero emoji, overflow, screenshots)

## Publish steps (owner)
1. Create empty public repo **`padi`** on GitHub (no README).
2. Say "done" — Muse pushes `main` + `gh-pages`, verifies
   https://iambangees.github.io/padi/ live, adds hub entry (38 → 39)
   and updates the services count.
3. Phone test: Talk repeat-back, voice command, backflip, feed, dress him.
