# Padi — my phone pet

A personal phone pet: a real 3D character built entirely in code (Three.js,
vendored locally — no external models, works offline after first load).

Live: https://iambangees.github.io/padi/

## What he does
- **Full-screen stage**: Padi fills the whole screen and every tool floats
  inside it — meters and wallet over the room, action buttons and the tab
  dock at the bottom, and Chat / Feed / Tricks / Music / Photo / Games /
  Style / Day opening as sheets over the stage (a side panel on desktop) that
  scroll internally only. The page never scrolls, and he stays visible
  while you dress him, feed him or change his face, so every change shows
  in real time. Tap the open tab, the close button or Escape for the full
  stage back.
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
- **Natural movement**: he breathes (chest, belly and shoulders, deeper
  after zoomies, slower when sleepy), shifts his weight from foot to foot
  while idle, and walks with a real gait — foot lift, hips rolling over the
  stance foot, shoulders counter-rotating, head staying level, tail
  counter-swinging with a lagging tip. Turns lean in with the head looking
  where he is going, starts gather with a crouch, arrivals settle with
  weight, ears twitch independently, eyes dart before the head follows, and
  blinks occasionally double. Pick a movement feel in Style — Calm, Natural
  or Bouncy (or say "move calmly" / "bounce more") — remembered on device.
- **Spontaneous moments**: Padi starts little things on his own — a hungry
  or sleepy nudge, a morning stretch, a night wind-down, a celebration
  dance, an idea for a game, song or photo, one gentle routine reminder a
  day. He never interrupts a game, song, photo or alarm, never speaks out
  loud unprompted, and waits for a quiet moment after you last touched
  him. Pick Quiet, Gentle, Lively or Off in Style (or say "be more
  spontaneous" / "quiet down"), tap Surprise me now for one immediately,
  and he greets you by time of day and how long you were away — including
  when you come back to the tab.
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
- **Sing-along studio** (Music tab, or say "sing the lullaby" / "dance the
  spin cycle"): six original songs with karaoke lyrics and six dances
  choreographed on the beat — sing, dance, or both at once. Five singing
  voices (Sweet, Chipmunk, Deep, Robot, Echo Hall), four backing styles,
  tempo control, count-in, beat dots, and a tap-the-beat pad with combos
  that pay coins and XP. Every note is generated live on the device —
  melody, chords, bass and drums, no audio files.
- **Photo studio** (Photo tab, or say "take a selfie" / "say cheese"):
  AR-ish photos with Padi in your world — live camera (front/back, torch
  where supported), your own uploaded picture, his room, or five backdrop
  scenes behind the transparent 3D pet. Drag and pinch to place him, 12
  poses, 7 frames, 7 filters, sticker sets, captions, date stamp, four
  shapes, self-timer, burst of three, session gallery, save and share.
  First three photos a day earn coins.
- **Routines + reminders** (Day tab, or say "remind me to drink water
  at 6pm"): an 8-item daily care routine ticked by actually doing things
  with Padi (feed, water, chat, game, trick, music, photo, bath) with
  half/full-day coin rewards, a 7-day view and a streak; plus reminders
  with repeat rules (once, daily, weekdays, weekends), 8 quick ideas,
  4 one-tap routine packs (Morning Glow, Study Sprint, Healthy Day,
  Wind Down), 4 alarm sounds, snooze and done rewards. Chat creates,
  lists and deletes them in English or Pidgin ("remind me make I call
  mama for 7:30pm"). Missed reminders greet you on return.
- **Performance + backup** (Style tab, or say "battery saver" / "how
  fast are you"): Auto quality watches the frame rate and steps
  sharpness and shadows down on weaker phones (and up again when
  there's headroom), with Smoothest, Balanced and Battery saver
  modes, a live frames-per-second readout, and a low-battery guard.
  Saves are validated on load, a safety copy is kept on the device,
  and you can download a backup file, restore it on another phone,
  or start over. A graphics hiccup shows a restore card instead of a
  frozen pet.
- **Polished first taps**: a friendly boot screen that says so if the
  connection is slow (with a reload path if it truly stalls), panels you
  can drag down to close, Undo on deleted reminders, photos and memories,
  an offline pill that tells the truth while Padi keeps working, scroll
  fades where more actions hide, and a short first-visit hint tour that
  retires itself as you learn.
- Custom SVG icons, zero emoji UI, PWA, state stays on the device.

## Honest limits
- Voice commands need a browser with speech recognition (Chrome) and usually
  data; repeat-back recording works in most modern browsers; typed chat and
  buttons work everywhere.
- The character is stylised low-poly 3D built from code — alive and
  expressive, not a Pixar model.
- Chat brain is rule-based personality, not a cloud AI. It never sends your
  words anywhere.
- Reminders ring while Padi is open (notifications can pop up while he
  is minimised if you allow them). A web page cannot ring while fully
  closed and there is no push server, so missed reminders are shown on
  your next visit instead of being lost.
- Photo mode is AR-ish, not true AR: Padi is a 3D overlay you drag and
  scale by hand — he does not track faces or surfaces. Camera pictures
  stay on the device unless you save or share them; session shots are
  gone when the tab closes unless saved.

## Run locally

```bash
python3 -m http.server -d site 8080
# open http://localhost:8080
```

## Tests

```bash
node test-unit.js
node test-browser.js
```

## Attribution

Built with [Three.js](https://threejs.org/) (vendored in `site/`;
see `site/LICENSE-three.txt`).
