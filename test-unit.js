/* Padi unit tests — brain logic. Run: node test-unit.js */
const Brain = require("./site/brain.js");
const Voice = require("./site/voice.js");
const Anim = require("./site/anim.js");
const Face = require("./site/face.js");
const Games = require("./site/games.js");
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS —", name); }
  else { fail++; console.log("FAIL —", name, extra || ""); }
}
const ctx = { petName: "Padi", userName: "", pidgin: false, meters: { hunger: 70, happiness: 70, energy: 70 }, hour: 10, seed: 1 };
const pidginCtx = Object.assign({}, ctx, { pidgin: true });

// command parser
ok("backflip command", Brain.parseCommand("do a backflip") === "backflip");
ok("back flip spaced", Brain.parseCommand("please back flip now") === "backflip");
ok("sing command", Brain.parseCommand("sing for me") === "sing");
ok("dance pidgin gbese", Brain.parseCommand("gbese") === "dance");
ok("how far greeting", Brain.parseCommand("how far") === "hello");
ok("longest phrase wins", Brain.parseCommand("make me laugh") === "joke");
ok("sleep command", Brain.parseCommand("go to bed") === "sleep");
ok("unknown is null", Brain.parseCommand("quantum physics") === null);
ok("empty is null", Brain.parseCommand("") === null);
ok("punctuation ignored", Brain.parseCommand("Dance!!!") === "dance");

// chat brain
let r = Brain.chatReply("my name is Bangees", ctx);
ok("learns user name", r.setUserName === "Bangees" && /Bangees/.test(r.text), JSON.stringify(r));
r = Brain.chatReply("your name is Bobo", ctx);
ok("learns pet name", r.setPetName === "Bobo");
r = Brain.chatReply("what is your name", ctx);
ok("says own name", /Padi/.test(r.text));
r = Brain.chatReply("tell me a joke", ctx);
ok("joke + laugh action", r.text.length > 10 && r.action === "laugh");
r = Brain.chatReply("do a backflip", ctx);
ok("chat command action", r.action === "backflip");
r = Brain.chatReply("how are you", Object.assign({}, ctx, { meters: { hunger: 10, happiness: 60, energy: 60 } }));
ok("hungry mood reply", /[Hh]ungry/.test(r.text), r.text);
r = Brain.chatReply("how body", pidginCtx);
ok("pidgin how body", /dey|kampe|alright/.test(r.text), r.text);
r = Brain.chatReply("tell me a joke", pidginCtx);
ok("pidgin joke differs", Brain.JOKES.indexOf(r.text) === -1 && r.text.length > 10, r.text);
r = Brain.chatReply("i am sad", ctx);
ok("comforts + dances", r.action === "dance");
r = Brain.chatReply("what can you do", ctx);
ok("help lists tricks", /backflip/.test(r.text));
r = Brain.chatReply("flibberty gibbet", ctx);
ok("fallback reply", r.text.length > 5 && !r.action);
ok("morning greeting", /morning/i.test(Brain.greetingForHour(8, false, "Bangees")));
ok("pidgin greeting", /How body|How far/.test(Brain.greetingForHour(9, true, "")));
ok("night greeting", /late|sleepy/i.test(Brain.greetingForHour(23, false, "")));

// meters
let d = Brain.decayMeters({ hunger: 100, happiness: 100, energy: 100 }, 10);
ok("decay 10h hunger", d.hunger === 40, JSON.stringify(d));
ok("decay clamps at 0", Brain.decayMeters({ hunger: 5, happiness: 5, energy: 5 }, 100).hunger === 0);
ok("no decay zero hours", Brain.decayMeters({ hunger: 50, happiness: 50, energy: 50 }, 0).hunger === 50);
ok("mood sleepy first", Brain.moodOf({ hunger: 90, happiness: 90, energy: 10 }) === "sleepy");
ok("mood great", Brain.moodOf({ hunger: 90, happiness: 90, energy: 90 }) === "great");

// XP / levels
let x = Brain.addXp({ xp: 0, level: 1 }, 50);
ok("xp accumulates", x.xp === 50 && x.level === 1 && !x.leveledUp);
x = Brain.addXp({ xp: 90, level: 1 }, 30);
ok("level up + coins", x.level === 2 && x.xp === 20 && x.leveledUp && x.coinsEarned === 25, JSON.stringify(x));
x = Brain.addXp({ xp: 0, level: 1 }, 500);
ok("multi level up", x.level >= 3 && x.coinsEarned >= 50, JSON.stringify(x));
ok("xp curve grows", Brain.xpForLevel(3) > Brain.xpForLevel(1));

// catalogue sanity
ok("free food exists", Brain.FOODS.some(f => f.cost === 0));
ok("suya on menu", Brain.FOODS.some(f => f.id === "suya"));
ok("tricks unlock levels", Brain.TRICKS.every(t => t.level >= 1) && Brain.TRICKS.some(t => t.level > 1));
ok("backflip trick present", Brain.TRICKS.some(t => t.action === "backflip"));


// voice engine (Day 1)
ok("10 voice styles", Voice.STYLES.length === 10, String(Voice.STYLES.length));
ok("styles unique ids", new Set(Voice.STYLES.map(s=>s.id)).size === 10);
ok("every style has desc+icon+tts", Voice.STYLES.every(s=>s.desc && s.icon && s.tts.length===2));
ok("chipmunk faster+higher formant than deep",
   Voice.styleById("chipmunk").rate > Voice.styleById("deep").rate &&
   Voice.styleById("chipmunk").formant > Voice.styleById("deep").formant);
ok("unknown style falls back", Voice.styleById("nope").id === "chipmunk");
ok("pitch slider multiplies rate", Math.abs(Voice.effectiveRate(Voice.styleById("normal"),1.4)-1.4)<1e-9);
ok("pitch slider clamped", Voice.effectiveRate(Voice.styleById("normal"),9) <= 1.4+1e-9);
ok("semitones octave", Math.abs(Voice.semitones(2)-12)<1e-9);
ok("rms silence zero", Voice.rms(new Float32Array(100)) === 0);
ok("rms sine ~0.707", Math.abs(Voice.rms(Float32Array.from({length:1000},(_,i)=>Math.sin(i/1000*2*Math.PI*10)))-0.707)<0.01);
ok("mouth gated on noise", Voice.mouthFromRms(0.005) === 0);
ok("mouth opens on speech", Voice.mouthFromRms(0.2) > 0.8);
ok("mouth capped", Voice.mouthFromRms(2) <= 1.35);
ok("mouth attack faster than release",
   (Voice.smoothMouth(0,1)-0) > (1-Voice.smoothMouth(1,0)));
ok("meter quiet<loud", Voice.meterFromRms(0.02) < Voice.meterFromRms(0.3));
let sig = new Float32Array(1000); sig.fill(0.5, 300, 700);
let tr = Voice.findTrim(sig, 0.02, 50);
ok("trim finds speech", tr.start===250 && tr.end===750, JSON.stringify(tr));
ok("trim all-quiet keeps all", (()=>{const t=Voice.findTrim(new Float32Array(50));return t.start===0&&t.end===50;})());
ok("normalise quiet boosts capped", Voice.normaliseGain(0.1)===3.2);
ok("normalise loud cuts", Voice.normaliseGain(1.5) < 1);
ok("normalise silence safe", Voice.normaliseGain(0)===1);
let peaks = Voice.computePeaks(sig, 10);
ok("peaks buckets", peaks.length===10 && peaks[5]===0.5 && peaks[0]===0, JSON.stringify(peaks));
ok("robot/alien ring, echo/cave echo, phone bandpass",
   Voice.styleById("robot").ring>0 && Voice.styleById("alien").ring>0 &&
   Voice.styleById("echo").echo.wet>0 && Voice.styleById("cave").echo.time>Voice.styleById("echo").echo.time &&
   Voice.styleById("phone").highpass>=400 && Voice.styleById("phone").lowpass<=3400);

// animation engine (Day 2)
ok("walk command", Brain.parseCommand("walk around") === "walk");
ok("come here command", Brain.parseCommand("come here") === "walk");
ok("waka pidgin command", Brain.parseCommand("waka") === "walk");
ok("walk chat action", Brain.chatReply("walk around", ctx).action === "walk");
ok("walk trick level 1", Brain.TRICKS.some(t => t.action === "walk" && t.level === 1));
ok("damp approaches without overshoot", (()=>{let x=0;for(let i=0;i<200;i++)x=Anim.damp(x,1,5,1/60);return x>0.99&&x<=1;})());
ok("damp frame-rate independent", Math.abs(
  Anim.damp(Anim.damp(0,1,4,1/30),1,4,1/30) -
  (()=>{let x=0;for(let i=0;i<4;i++)x=Anim.damp(x,1,4,1/60);return x;})()) < 1e-9);
ok("envelope zero at ends, full middle",
  Anim.envelope(0,2)===0 && Anim.envelope(2,2)===0 && Anim.envelope(1,2)===1);
ok("envelope smooth ramp", Anim.envelope(0.08,2)>0.2 && Anim.envelope(0.08,2)<0.8);
ok("spring settles on target", (()=>{const s={x:0.7,v:0};for(let i=0;i<300;i++)Anim.springStep(s,1,150,9.2,1/60);return Math.abs(s.x-1)<0.005;})());
ok("squash spring overshoots (jelly)", (()=>{const s={x:1,v:-2.6};let min=1,max=1;for(let i=0;i<120;i++){Anim.springStep(s,1,150,9.2,1/60);min=Math.min(min,s.x);max=Math.max(max,s.x);}return min<0.88&&max>1.02;})());
ok("squash volume preserved", Math.abs(0.8*Math.pow(Anim.squashXZ(0.8),2)-1)<1e-9 &&
  Anim.squashXZ(0.8)>1 && Anim.squashXZ(1.2)<1);
ok("stretch rises with upward velocity",
  Anim.stretchFromVelocity(3)>1.1 && Anim.stretchFromVelocity(0)===1 &&
  Anim.stretchFromVelocity(99)<=1.22);
ok("landing impulse scales + caps",
  Anim.landingImpulse(-1)<0 && Anim.landingImpulse(-3)<Anim.landingImpulse(-1) &&
  Anim.landingImpulse(-99)>=-3.4 && Anim.landingImpulse(2)===0);
ok("walk legs oppose, arms counter", (()=>{const p=Anim.walkPose(Math.PI/2,1);
  return p.legL>0.6&&p.legR<-0.6&&p.armL<0&&p.armR>0;})());
ok("walk bob twice per cycle, zero amp still",
  Anim.walkPose(0,1).bob>0.09 && Anim.walkPose(Math.PI,1).bob>0.09 &&
  Anim.walkPose(1,0).legL===0 && Anim.walkPose(1,0).bob===0);
ok("room clamp", (()=>{const c=Anim.clampToRoom(99,-99);
  return c.x===Anim.BOUNDS.x&&c.z===Anim.BOUNDS.zMin;})());
ok("wander target in room + far enough", (()=>{let seed=7;const rng=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<40;i++){const t=Anim.pickTarget(rng,{x:0,z:0.2});
    if(Math.abs(t.x)>Anim.BOUNDS.x||t.z<Anim.BOUNDS.zMin||t.z>Anim.BOUNDS.zMax)return false;
    if(Math.hypot(t.x,t.z-0.2)<1.2)return false;}return true;})());
ok("heading faces travel, clamped to camera",
  Anim.headingFor(1,0.5)>0.5 && Anim.headingFor(-1,0.5)<-0.5 &&
  Math.abs(Anim.headingFor(0,-5))<=0.78 && Anim.headingFor(0,0)===0);
ok("angle delta wraps", Math.abs(Anim.angleDelta(3.1,-3.1))<0.1);
ok("movement presets ordered", Anim.movementPreset("zoomies").speed>
  Anim.movementPreset("wander").speed && Anim.movementPreset("stay").speed===0 &&
  Anim.movementPreset("nope").label==="Wander");


// facial expressions (Day 3)
ok("12 picker faces", Face.EXPRESSIONS.length === 12, String(Face.EXPRESSIONS.length));
ok("face ids unique + brain agrees", new Set(Face.EXPRESSIONS.map(e=>e.id)).size === 12 &&
   Brain.FACE_IDS.every(id => Face.isExpression(id)));
ok("every face has name/desc/icon/lines", Face.EXPRESSIONS.every(e =>
   e.name && e.desc && e.icon && e.line && e.pidgin));
ok("all params within ranges", Face.EXPRESSIONS.concat([{id:"dizzy"},{id:"hungry"},{id:"neutral"}])
   .every(e => { const pr = Face.paramsFor(e.id, 1.25);
     return Object.keys(Face.RANGES).every(k =>
       pr[k] >= Face.RANGES[k][0] && pr[k] <= Face.RANGES[k][1]); }));
ok("neutral params are resting face", (()=>{const n=Face.paramsFor("neutral");
  return n.mouthCurve===Face.NEUTRAL.mouthCurve && n.heartEyes===0 && n.tear===0;})());
ok("intensity melts from neutral", (()=>{const half=Face.paramsFor("sad",0.5),
  full=Face.paramsFor("sad",1);
  return half.mouthCurve > full.mouthCurve && half.mouthCurve < Face.NEUTRAL.mouthCurve;})());
ok("blend midpoint between faces", (()=>{const m=Face.blendParams(
  Face.paramsFor("joyful"), Face.paramsFor("sad"), 0.5);
  return Math.abs(m.mouthCurve - 0.025) < 0.01 && m.happyEyes > 0.4 && m.tear > 0.4;})());
ok("joyful grin + happy eyes", (()=>{const f=Face.paramsFor("joyful");
  return f.mouthCurve===1 && f.happyEyes>0.8 && f.teeth>0.5;})());
ok("love heart eyes + max blush", (()=>{const f=Face.paramsFor("love");
  return f.heartEyes===1 && f.cheek===1;})());
ok("surprised wide eyes O mouth raised brows", (()=>{const f=Face.paramsFor("surprised");
  return f.eyeOpen>1.25 && f.mouthRound===1 && f.browY===1 && f.pupil<0.8;})());
ok("sad inner brows up, droop, tears, frown", (()=>{const f=Face.paramsFor("sad");
  return f.browTilt===1 && f.earDroop===1 && f.tear===1 && f.mouthCurve<-0.9;})());
ok("grumpy inner brows down, vein, heavy lids", (()=>{const f=Face.paramsFor("grumpy");
  return f.browTilt===-1 && f.vein===1 && f.lid>0.5 && f.browY<0;})());
ok("playful wink + tongue, shy gaze down + flutter", (()=>{const a=Face.paramsFor("playful"),
  b=Face.paramsFor("shy");
  return a.wink===1 && a.tongue===1 && b.gazeY<-0.5 && b.blinkRate>2 && b.cheek===1;})());
ok("sleepy heavy lids + nod, proud star eyes chin up", (()=>{const a=Face.paramsFor("sleepy"),
  b=Face.paramsFor("proud");
  return a.eyeOpen<0.4 && a.nod===1 && b.starEyes>0.8 && b.headPitch<0;})());
ok("curious tilt + question mark, surprised bang", 
   Face.expressionById("curious").mark === "?" &&
   Face.expressionById("surprised").mark === "!" &&
   Face.paramsFor("curious").headTilt > 0.3);
ok("mood baselines", Face.expressionForMood("great").id === "joyful" &&
   Face.expressionForMood("hungry").id === "hungry" &&
   Face.expressionForMood("low").id === "sad" &&
   Face.expressionForMood("sleepy").id === "sleepy" &&
   Face.expressionForMood("nope").id === "content");
ok("action faces", Face.expressionForAction("pokeBelly") === "love" &&
   Face.expressionForAction("fall") === "dizzy" &&
   Face.expressionForAction("backflip") === "proud" &&
   Face.expressionForAction("nope") === null);
ok("unknown face falls back neutral", Face.expressionById("nope").id === "neutral" &&
   !Face.isExpression("nope"));
ok("parse grumpy/wink/surprise faces", Brain.parseExpression("be grumpy") === "grumpy" &&
   Brain.parseExpression("wink at me") === "playful" &&
   Brain.parseExpression("surprise me") === "surprised" &&
   Brain.parseExpression("make a face") === "any" &&
   Brain.parseExpression("quantum physics") === null);
r = Brain.chatReply("be grumpy", ctx);
ok("chat grumpy face", r.expression === "grumpy" && /[Gg]rumpy/.test(r.text), JSON.stringify(r));
r = Brain.chatReply("make a face", ctx);
ok("chat any face picks real face", Brain.FACE_IDS.includes(r.expression), JSON.stringify(r));
r = Brain.chatReply("i love you", ctx);
ok("love reply heart eyes", r.expression === "love");
r = Brain.chatReply("how are you", Object.assign({}, ctx, { meters: { hunger: 10, happiness: 60, energy: 60 } }));
ok("hungry reply worried face", r.expression === "worried");
r = Brain.chatReply("what can you do", ctx);
ok("help mentions faces", /12 faces/.test(r.text), r.text);


// mini-games (Day 4)
ok("3 games with icons/descs/how", Games.GAMES.length === 3 &&
   Games.GAMES.every(g => g.name && g.icon && g.desc && g.how) &&
   new Set(Games.GAMES.map(g => g.id)).size === 3);
ok("3 difficulties, unknown falls back normal",
   Object.keys(Games.DIFFICULTIES).length === 3 &&
   Games.difficulty("nope").id === "normal");
ok("seeded rng deterministic", (() => {
  const a = Games.makeRng(42), b = Games.makeRng(42);
  return [a(), a(), a()].join() === [b(), b(), b()].join(); })());
ok("shuffle keeps all cards", (() => {
  const out = Games.shuffle([1,2,3,4,5,6], Games.makeRng(7));
  return out.length === 6 && new Set(out).size === 6; })());

// Treat Catch simulation
ok("catch presets harder = faster + more chilli + narrower basket",
   Games.CATCH_PRESETS.hard.fallSpeed > Games.CATCH_PRESETS.easy.fallSpeed &&
   Games.CATCH_PRESETS.hard.chilliChance > Games.CATCH_PRESETS.easy.chilliChance &&
   Games.CATCH_PRESETS.hard.basketHalf < Games.CATCH_PRESETS.easy.basketHalf &&
   Games.CATCH_PRESETS.hard.spawnEvery < Games.CATCH_PRESETS.easy.spawnEvery);
ok("catch spawns treats over time", (() => {
  const st = Games.createCatch("normal", 11);
  for (let i = 0; i < 120; i++) Games.stepCatch(st, 1/60, 0.5);
  return st.items.length > 0 && st.timeLeft < 30; })());
ok("catch: basket under fish scores + combo", (() => {
  const st = Games.createCatch("normal", 3);
  st.items.push({ id: 99, kind: "fish", x: 0.5, y: Games.BASKET_Y - 0.005,
                  speed: 0.5, sway: 0, spin: 0 });
  Games.stepCatch(st, 1/30, 0.5);
  return st.score === 1 && st.combo === 1 && st.caught === 1 &&
    st.events.some(e => e.type === "catch"); })());
ok("catch: golden worth 5, combo bonus at 4", (() => {
  const st = Games.createCatch("normal", 3); st.combo = 3;
  st.items.push({ id: 99, kind: "golden", x: 0.5, y: Games.BASKET_Y - 0.005,
                  speed: 0.5, sway: 0, spin: 0 });
  Games.stepCatch(st, 1/30, 0.5);
  return st.score === 6 && st.combo === 4; })());
ok("catch: chilli costs points and breaks combo, floor 0", (() => {
  const st = Games.createCatch("normal", 3); st.score = 2; st.combo = 5;
  st.items.push({ id: 99, kind: "chilli", x: 0.5, y: Games.BASKET_Y - 0.005,
                  speed: 0.5, sway: 0, spin: 0 });
  Games.stepCatch(st, 1/30, 0.5);
  return st.score === 0 && st.combo === 0 && st.chillies === 1; })());
ok("catch: missed fish breaks combo, dodged chilli does not", (() => {
  const st = Games.createCatch("normal", 3); st.combo = 4;
  st.items.push({ id: 98, kind: "chilli", x: 0.1, y: 1.04, speed: 0.5, sway: 0, spin: 0 });
  Games.stepCatch(st, 1/30, 0.9);
  const afterChilli = st.combo;
  st.items.push({ id: 99, kind: "fish", x: 0.1, y: 1.04, speed: 0.5, sway: 0, spin: 0 });
  Games.stepCatch(st, 1/30, 0.9);
  return afterChilli === 4 && st.combo === 0 && st.missed === 1; })());
ok("catch: basket clamps inside room + glides", (() => {
  const st = Games.createCatch("normal", 3);
  for (let i = 0; i < 240; i++) Games.stepCatch(st, 1/60, 5);
  return st.basketX <= 1 - st.preset.basketHalf + 1e-9 && st.basketX > 0.8; })());
ok("catch: game ends at 30s", (() => {
  const st = Games.createCatch("easy", 5);
  for (let i = 0; i < 60 * 32 && !st.over; i++) Games.stepCatch(st, 1/60, 0.5);
  return st.over && st.timeLeft === 0; })());
ok("catch: tracking basket beats idle basket (seeded)", (() => {
  function play(track) {
    const st = Games.createCatch("normal", 1234);
    for (let i = 0; i < 60 * 30 && !st.over; i++) {
      let target = 0.5;
      if (track && st.items.length) {
        const lowest = st.items.reduce((a, b) => b.y > a.y ? b : a);
        target = lowest.kind === "chilli" ? (lowest.x < 0.5 ? 0.9 : 0.1) : lowest.x;
      }
      Games.stepCatch(st, 1/60, target);
    }
    return st.score;
  }
  return play(true) > play(false) + 5; })());

// Memory Match
ok("memory presets 6/8/12 pairs", Games.MEMORY_PRESETS.easy.pairs === 6 &&
   Games.MEMORY_PRESETS.normal.pairs === 8 && Games.MEMORY_PRESETS.hard.pairs === 12);
ok("memory deck: every face exactly twice", (() => {
  const st = Games.createMemory("hard", 9);
  const counts = {};
  st.cards.forEach(c => counts[c.face] = (counts[c.face] || 0) + 1);
  return st.cards.length === 24 && Object.values(counts).every(n => n === 2); })());
ok("memory seeded deck stable", (() => {
  const a = Games.createMemory("normal", 77).cards.map(c => c.face).join();
  const b = Games.createMemory("normal", 77).cards.map(c => c.face).join();
  return a === b; })());
ok("memory flip match + miss + resolve + ignore rules", (() => {
  const st = Games.createMemory("easy", 4);
  const first = 0;
  const mate = st.cards.findIndex((c, i) => i !== first && c.face === st.cards[first].face);
  const other = st.cards.findIndex(c => c.face !== st.cards[first].face);
  if (Games.flipMemory(st, first, 1000).result !== "first") return false;
  if (Games.flipMemory(st, first, 1000).result !== "ignored") return false;
  if (Games.flipMemory(st, other, 1100).result !== "miss") return false;
  if (!st.locked || Games.flipMemory(st, mate, 1200).result !== "ignored") return false;
  Games.resolveMemory(st);
  if (st.cards[first].faceUp || st.locked) return false;
  Games.flipMemory(st, first, 2000);
  const m = Games.flipMemory(st, mate, 2100);
  return m.result === "match" && st.matchedPairs === 1 && st.moves === 2 &&
    st.cards[first].matched; })());
ok("memory perfect game wins + score", (() => {
  const st = Games.createMemory("easy", 21);
  const byFace = {};
  st.cards.forEach(c => (byFace[c.face] = byFace[c.face] || []).push(c.index));
  let last = null, t = 1000;
  Object.values(byFace).forEach(pair => {
    Games.flipMemory(st, pair[0], t += 400);
    last = Games.flipMemory(st, pair[1], t += 400);
  });
  return last.result === "won" && st.over && st.moves === 6 &&
    Games.memoryScore(st) >= 55; })());
ok("memory score punishes extra moves", (() => {
  const a = Games.createMemory("normal", 1); a.moves = 8; a.elapsedMs = 30000;
  const b = Games.createMemory("normal", 1); b.moves = 20; b.elapsedMs = 30000;
  return Games.memoryScore(a) > Games.memoryScore(b) && Games.memoryScore(b) >= 10; })());

// Padi Says
ok("says pads + speed presets", Games.SAYS_PADS.length === 4 &&
   Games.SAYS_PRESETS.hard.flashMs < Games.SAYS_PRESETS.easy.flashMs &&
   Games.SAYS_PADS.every(p => p.icon && p.tone > 400));
ok("says sequence grows one per round, seeded", (() => {
  const a = Games.createSays("normal", 55), b = Games.createSays("normal", 55);
  Games.saysNextRound(a); Games.saysNextRound(b);
  const sameFirst = a.sequence.join() === b.sequence.join();
  a.phase = "input";
  const done = Games.saysTap(a, a.sequence[0]);
  Games.saysNextRound(a);
  return sameFirst && done.result === "round-complete" &&
    a.sequence.length === 2 && a.round === 2 && a.phase === "showing"; })());
ok("says wrong tap ends game with completed rounds as score", (() => {
  const st = Games.createSays("normal", 8);
  Games.saysNextRound(st); st.phase = "input";
  Games.saysTap(st, st.sequence[0]);
  Games.saysNextRound(st); st.phase = "input";
  const wrong = (st.sequence[0] + 1) % 4;
  const res = Games.saysTap(st, wrong);
  return res.result === "wrong" && st.over && res.score === 1 &&
    res.expected === st.sequence[0]; })());
ok("says taps ignored while showing", (() => {
  const st = Games.createSays("easy", 8);
  Games.saysNextRound(st);
  return Games.saysTap(st, st.sequence[0]).result === "ignored" && !st.over; })());

// rewards + records
ok("rewards scale with difficulty + score, capped", (() => {
  const easy = Games.rewardFor("catch", "easy", 20, true);
  const hard = Games.rewardFor("catch", "hard", 20, true);
  const huge = Games.rewardFor("catch", "hard", 9999, true);
  return hard.coins > easy.coins && hard.xp > easy.xp && huge.coins <= 72; })());
ok("memory loss pays no coins, win pays", Games.rewardFor("memory", "normal", 80, false).coins === 0 &&
   Games.rewardFor("memory", "normal", 80, true).coins > 0);
ok("says reward grows with rounds", Games.rewardFor("says", "normal", 8, true).coins >
   Games.rewardFor("says", "normal", 2, false).coins);
ok("records normalise junk", (() => {
  const r = Games.normaliseRecords({ best: { catch: -5, memory: 40.9 },
    played: "x", difficulty: "nope" });
  return r.best.catch === 0 && r.best.memory === 40 && r.played === 0 &&
    r.difficulty === "normal" && Games.normaliseRecords(null).best.says === 0; })());
ok("recordResult tracks best/played/wins/coins, input untouched", (() => {
  const before = Games.emptyRecords();
  const a = Games.recordResult(before, "catch", 18, true, 14);
  const b = Games.recordResult(a.records, "catch", 9, false, 7);
  return before.played === 0 && a.isBest && !b.isBest &&
    b.records.best.catch === 18 && b.records.played === 2 &&
    b.records.wins === 1 && b.records.coinsEarned === 21; })());

// chat game requests
ok("parse game requests", Games.parseGameRequest("play a game") === "any" &&
   Games.parseGameRequest("treat catch please") === "catch" &&
   Games.parseGameRequest("memory game") === "memory" &&
   Games.parseGameRequest("padi says") === "says" &&
   Games.parseGameRequest("do a backflip") === null);
r = Brain.chatReply("play a game", ctx);
ok("chat play a game opens hub", r.game === "any" && r.expression === "playful", JSON.stringify(r));
r = Brain.chatReply("memory match", ctx);
ok("chat memory match opens game", r.game === "memory", JSON.stringify(r));
r = Brain.chatReply("i am bored", ctx);
ok("bored reply suggests games", /Treat Catch/.test(r.text), r.text);
r = Brain.chatReply("what can you do", ctx);
ok("help mentions mini-games", /mini-games/.test(r.text), r.text);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
