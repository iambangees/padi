/* Padi unit tests — brain logic. Run: node test-unit.js */
const Brain = require("./site/brain.js");
const Voice = require("./site/voice.js");
const Anim = require("./site/anim.js");
const Face = require("./site/face.js");
const Games = require("./site/games.js");
const Shop = require("./site/shop.js");
const Music = require("./site/music.js");
const Photo = require("./site/photo.js");
const Routine = require("./site/routine.js");
const Polish = require("./site/polish.js");
const Life = require("./site/life.js");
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

// chat brain depth (Day 5): memory, Pidgin expansion, follow-ups
ok("pidgin detection: strong phrases", Brain.detectPidgin("wetin dey happen").isPidgin &&
   Brain.detectPidgin("how far na").isPidgin && Brain.detectPidgin("abeg dance").isPidgin);
ok("pidgin detection: plain english stays english",
   !Brain.detectPidgin("please dance for me").isPidgin &&
   !Brain.detectPidgin("what is your name").isPidgin);
r = Brain.chatReply("wetin dey happen", ctx); // toggle OFF, still Pidgin reply
ok("yarn pidgin, answer pidgin (toggle off)", /dey|body/.test(r.text), r.text);
r = Brain.chatReply("speak pidgin", ctx);
ok("speak pidgin switches mode", r.setPidgin === true);
r = Brain.chatReply("speak english", pidginCtx);
ok("speak english switches back", r.setPidgin === false && /English/.test(r.text));
ok("12 pidgin phrases + dictionary depth",
   Brain.PIDGIN_PHRASES.length === 12 &&
   Brain.PIDGIN_PHRASES.every(p => p.phrase && p.meaning && p.example) &&
   Object.keys(Brain.PIDGIN_WORDS).length >= 20);
r = Brain.chatReply("teach me pidgin", ctx);
ok("pidgin lesson has phrase+meaning+example",
   /Pidgin lesson/.test(r.text) && /Example/.test(r.text) && r.intent === "pidgin", r.text);
r = Brain.chatReply("wetin mean sabi", ctx);
ok("dictionary lookup sabi", /know/.test(r.text), r.text);
r = Brain.chatReply("what does vex mean", ctx);
ok("dictionary lookup vex", /angry/.test(r.text), r.text);
ok("8 proverbs with meanings", Brain.PROVERBS.length === 8 &&
   Brain.PROVERBS.every(p => p.en && p.pidgin && p.meaning));
r = Brain.chatReply("tell me a proverb", ctx);
ok("proverb reply explains meaning", /means/.test(r.text) && r.intent === "proverb", r.text);
r = Brain.chatReply("tell me a proverb", pidginCtx);
ok("pidgin proverb", /Meaning be say/.test(r.text), r.text);

// memory learn / recall / forget
let mem = Brain.normaliseMemory(null);
function chatMem(text, extra) {
  const reply = Brain.chatReply(text, Object.assign({}, ctx, { memory: mem }, extra || {}));
  if (reply.remember || reply.note || reply.forget) mem = Brain.applyMemory(mem, reply);
  return reply;
}
r = chatMem("my favourite food is jollof rice");
ok("learns favourite food", mem.favouriteFood === "jollof rice" && /Saved/.test(r.text), r.text);
r = chatMem("what is my favourite food?");
ok("recalls favourite food", /jollof rice/.test(r.text), r.text);
r = chatMem("my favourite food is suya");
ok("overwrite notes the change", mem.favouriteFood === "suya" && /Updated/.test(r.text) &&
   /jollof/.test(r.text), r.text);
r = chatMem("I live in Lagos");
ok("learns city title-cased", mem.city === "Lagos", JSON.stringify(mem));
r = chatMem("where do I live");
ok("recalls city", /Lagos/.test(r.text), r.text);
r = chatMem("my favourite colour is teal");
ok("learns favourite colour", mem.favouriteColour === "teal");
r = chatMem("I like football");
ok("learns hobby from I like", mem.hobby === "football", JSON.stringify(mem));
r = chatMem("my birthday is 3 May");
ok("learns birthday", mem.birthday === "3 May", JSON.stringify(mem));
r = chatMem("when is my birthday");
ok("recalls birthday", /3 May/.test(r.text), r.text);
r = chatMem("remember that my exam is on Friday");
ok("learns free note", mem.notes.length === 1 && /Friday/.test(mem.notes[0]), JSON.stringify(mem));
r = chatMem("what do you remember about me");
ok("memory summary lists facts", /suya/.test(r.text) && /Lagos/.test(r.text) &&
   /Friday/.test(r.text) && !/lives in is/.test(r.text), r.text);
ok("memoryList labels+icons for UI", (() => {
  const list = Brain.memoryList(mem);
  return list.length === 6 && list.every(i => i.key && i.label && i.icon && i.value);
})());
r = chatMem("forget my favourite food");
ok("forgets one slot", !mem.favouriteFood && mem.city === "Lagos");
r = chatMem("what is my favourite food");
ok("forgotten slot asks to be taught", /not told me/.test(r.text), r.text);
mem = Brain.applyMemory(mem, { forget: "note:0" });
ok("forget single note by index", mem.notes.length === 0);
r = chatMem("forget everything");
ok("forget everything clears", Object.keys(mem).length === 1 && mem.notes.length === 0);
r = chatMem("what do you remember");
ok("empty memory invites teaching", /not learned|never learn/.test(r.text), r.text);
ok("normaliseMemory junk-safe + caps notes", (() => {
  const m = Brain.normaliseMemory({ favouriteFood: 42, notes: "x",
    hobby: "a".repeat(200) });
  const many = Brain.normaliseMemory({ notes: Array.from({length: 20}, (_, i) => "note " + i) });
  return m.notes.length === 0 && m.hobby.length <= 48 && many.notes.length === 8 &&
    Brain.normaliseMemory(null).notes.length === 0;
})());
ok("applyMemory does not mutate input", (() => {
  const before = { favouriteFood: "suya", notes: [] };
  const after = Brain.applyMemory(before, { forget: "favouriteFood" });
  return before.favouriteFood === "suya" && !after.favouriteFood;
})());
ok("memoryCallback uses a fact, empty when none",
   /suya/.test(Brain.memoryCallback({ favouriteFood: "suya", notes: [] }, false, 0)) &&
   Brain.memoryCallback(null, false, 0) === "");
r = Brain.chatReply("my favourite game is Treat Catch", ctx);
ok("learns favourite game", r.remember && r.remember.value === "Treat Catch");
r = Brain.chatReply("na Abuja i dey live", ctx);
ok("pidgin city phrasing", r.remember && r.remember.key === "city" &&
   r.remember.value === "Abuja", JSON.stringify(r));
r = Brain.chatReply("wetin be my name", Object.assign({}, ctx, { userName: "Bangees" }));
ok("pidgin name recall", /Bangees/.test(r.text), r.text);

// riddles + quiz are two-step now
r = Brain.chatReply("tell me a riddle", ctx);
ok("riddle asks, holds pending answer", !!r.pending && r.pending.type === "riddle" &&
   !new RegExp(r.pending.a.replace(".", "")).test(r.text), r.text);
let riddlePending = r.pending;
r = Brain.chatReply("hint", Object.assign({}, ctx, { pending: riddlePending }));
ok("riddle hint keeps pending", /Hint/.test(r.text) && !!r.pending, r.text);
r = Brain.chatReply(riddlePending.keys[0], Object.assign({}, ctx, { pending: riddlePending }));
ok("riddle correct guess celebrates + clears", /Correct/.test(r.text) && r.pending === null, r.text);
r = Brain.chatReply("tell me a riddle", ctx);
riddlePending = r.pending;
r = Brain.chatReply("banana", Object.assign({}, ctx, { pending: riddlePending }));
ok("riddle wrong guess retries once", /Not that one/.test(r.text) && r.pending.tries === 1, r.text);
r = Brain.chatReply("i don't know", Object.assign({}, ctx, { pending: r.pending }));
ok("riddle give-up reveals answer", r.pending === null && r.text.length > 10, r.text);
r = Brain.chatReply("quiz me", ctx);
ok("pidgin quiz asks with pending", r.pending && r.pending.type === "quiz" &&
   /quiz/i.test(r.text), r.text);
const quizPending = r.pending;
r = Brain.chatReply(quizPending.meaning, Object.assign({}, ctx, { pending: quizPending }));
ok("quiz correct answer", /Correct/.test(r.text) && r.pending === null, r.text);

// follow-ups + no-repeat picks
r = Brain.chatReply("tell me a joke", ctx);
const firstJoke = r.text;
r = Brain.chatReply("another one", Object.assign({}, ctx,
  { lastIntent: "joke", lastPickText: firstJoke }));
ok("another one = new joke, never same twice",
   r.intent === "joke" && r.text !== firstJoke, r.text);
r = Brain.chatReply("another one", Object.assign({}, ctx, { lastIntent: "proverb", lastPickText: Brain.PROVERBS[1].en }));
ok("another one follows proverb context", r.intent === "proverb", r.text);
r = Brain.chatReply("do it again", Object.assign({}, ctx, { lastAction: "backflip" }));
ok("do it again repeats last trick", r.action === "backflip");
r = Brain.chatReply("yes", ctx);
ok("yes small talk", r.intent === "yes" && r.action === "jump");
r = Brain.chatReply("and you?", ctx);
ok("and you answers with mood", /whole world/.test(r.text), r.text);

// wider intents
r = Brain.chatReply("I am hungry", Object.assign({}, ctx,
  { memory: { favouriteFood: "suya", notes: [] } }));
ok("user hungry uses remembered favourite", /suya/.test(r.text), r.text);
r = Brain.chatReply("NEPA don take light", ctx);
ok("nepa reply in pidgin", /NEPA|light/.test(r.text) && /wahala|shine/.test(r.text), r.text);
r = Brain.chatReply("are you real", ctx);
ok("honest identity answer", /3D cat/.test(r.text) && /phone/.test(r.text), r.text);
r = Brain.chatReply("how old are you", Object.assign({}, ctx, { level: 4 }));
ok("age answers with level", /level 4/.test(r.text), r.text);
r = Brain.chatReply("what is your favourite food", ctx);
ok("padi favourite food", /fish/.test(r.text), r.text);
r = Brain.chatReply("you too sabi", ctx);
ok("compliment shy reply", r.expression === "shy", r.text);
r = Brain.chatReply("what can you do", ctx);
ok("help mentions memory + pidgin teacher",
   /remember you/.test(r.text) && /teach you Pidgin/.test(r.text), r.text);
r = Brain.chatReply("i am bored", Object.assign({}, ctx,
  { memory: { favouriteGame: "Memory Match", notes: [] } }));
ok("bored suggests remembered favourite game", /Memory Match/.test(r.text), r.text);

// ---- Day 6 shop ----
ok("catalogue 29 pieces", Shop.ITEMS.length === 29, String(Shop.ITEMS.length));
ok("catalogue ids unique", new Set(Shop.ITEMS.map(i => i.id)).size === 29);
ok("every slot stocked", Shop.SLOTS.every(sl => Shop.itemsBySlot(sl.id).length >= 4));
ok("22 wearables + 7 rooms",
   Shop.ITEMS.filter(i => i.slot !== "room").length === 22 &&
   Shop.itemsBySlot("room").length === 7);
ok("prices sane", Shop.ITEMS.every(i => i.price >= 0 && i.price <= 250 && i.level >= 1 && i.level <= 5));
ok("looks reference real pieces", Shop.LOOKS.every(l =>
   Shop.lookPieces(l).length === l.items.length + (l.room ? 1 : 0)));
ok("8 tints", Shop.TINTS.length === 8 && Shop.tintById("nope").id === "rose");

// grandfathering + migration
let shop0 = Shop.normaliseShop(null, "chain", "garden");
ok("legacy outfit migrates to its slot", shop0.equipped.neck === "chain");
ok("legacy room migrates", shop0.room === "garden");
ok("pre-Day-6 free pieces all owned",
   ["cap","bow","glasses","chain","scarf","living","bedroom","garden","night"]
     .every(id => Shop.isOwned(shop0, id)));
ok("new pieces not owned by default", !Shop.isOwned(shop0, "crown") && !Shop.isOwned(shop0, "beach"));
let shopBad = Shop.normaliseShop({ owned: ["crown", "bogus"], equipped: { hat: "crown", eyes: "cap" }, room: "beach", tint: "sky" });
ok("normalise drops bogus + wrong-slot + unowned room",
   Shop.isOwned(shopBad, "crown") && shopBad.equipped.hat === "crown" &&
   shopBad.equipped.eyes === null && shopBad.room === "living" && shopBad.tint === "sky");

// daily deal
const dealA = Shop.dailyDeal("Fri Dec 25 2026");
ok("deal is a paid piece", dealA.price > 0);
ok("deal deterministic", Shop.dailyDeal("Fri Dec 25 2026").id === dealA.id);
ok("deal price 30% off rounded to 5",
   Shop.priceFor(dealA, "Fri Dec 25 2026") === Math.round(dealA.price * 0.7 / 5) * 5 &&
   Shop.isDeal(dealA, "Fri Dec 25 2026"));
ok("non-deal full price", Shop.ITEMS.filter(i => i.id !== dealA.id && i.price > 0)
   .every(i => Shop.priceFor(i, "Fri Dec 25 2026") === i.price));
ok("free stays free on deal day", Shop.priceFor(Shop.itemById("cap"), "Fri Dec 25 2026") === 0);
ok("deal rotates across a month", new Set(
   Array.from({length: 30}, (_, d) => Shop.dailyDeal("2026-12-" + (d + 1)).id)).size >= 8);

// buying gates
let b1 = Shop.buy(shop0, "flower", 100, 1, null);
ok("buy flower pays exact price", b1.ok && b1.cost === 60 && b1.coins === 40 &&
   Shop.isOwned(b1.shop, "flower"));
ok("buy does not mutate original", !Shop.isOwned(shop0, "flower"));
let b2 = Shop.buy(b1.shop, "flower", 100, 1, null);
ok("double buy refused", !b2.ok && b2.reason === "owned" && b2.coins === 100);
let b3 = Shop.buy(shop0, "crown", 999, 1, null);
ok("level gate refuses crown at lv1", !b3.ok && b3.reason === "level" && b3.needLevel === 3);
let b4 = Shop.buy(shop0, "beanie", 50, 1, null);
ok("coins gate reports shortfall", !b4.ok && b4.reason === "coins" && b4.short === 20);
let b5 = Shop.buy(shop0, dealA.id, 999, 9, "Fri Dec 25 2026");
ok("buying the deal charges deal price", b5.ok && b5.cost === Shop.priceFor(dealA, "Fri Dec 25 2026"));

// equip combos
let shop1 = Shop.normaliseShop({ owned: ["sunglasses", "cape", "beach"] });
let e1 = Shop.equip(shop1, "cap").shop;
e1 = Shop.equip(e1, "sunglasses").shop;
e1 = Shop.equip(e1, "chain").shop;
e1 = Shop.equip(e1, "cape").shop;
ok("four slots worn together", Shop.equippedItems(e1).length === 4 &&
   e1.equipped.hat === "cap" && e1.equipped.body === "cape");
let e2 = Shop.equip(e1, "cap");
ok("tap worn piece takes it off", e2.ok && e2.wearing === false && e2.shop.equipped.hat === null);
let e3 = Shop.equip(e2.shop, "bow");
ok("same slot replaces", e3.shop.equipped.hat === "bow");
ok("cannot equip unowned", !Shop.equip(shop1, "crown").ok);
let e4 = Shop.equip(e1, "beach");
ok("room equip switches room, keeps outfit", e4.shop.room === "beach" &&
   Shop.equippedItems(e4.shop).length === 4);
ok("unequipAll keeps room + owned", (() => {
  const u = Shop.unequipAll(e4.shop);
  return Shop.equippedItems(u).length === 0 && u.room === "beach" && Shop.isOwned(u, "cape");
})());
let rnd = Shop.randomEquipped(shop1, () => 0.99);
ok("surprise picks owned only", Shop.equippedItems(rnd)
   .every(it => Shop.isOwned(shop1, it.id)));

// looks
const royal = Shop.lookById("royal");
let ls = Shop.lookStatus(shop0, royal, 1, null);
ok("royal look missing all + locked", !ls.complete && ls.missing.length === 3 &&
   ls.cost === 180 + 160 + 170 && ls.locked.length === 3);
let shopRich = Shop.normaliseShop({ owned: ["crown", "medal", "cape"] });
let ls2 = Shop.lookStatus(shopRich, royal, 5, null);
ok("royal complete when owned", ls2.complete && ls2.cost === 0);
let applied = Shop.applyLook(shopRich, royal);
ok("apply look dresses + tints", applied.equipped.hat === "crown" &&
   applied.equipped.neck === "medal" && applied.equipped.body === "cape" &&
   applied.tint === "berry");
const beachLook = Shop.lookById("beach");
let appliedBeach = Shop.applyLook(Shop.normaliseShop({ owned: ["flower", "sunglasses", "beach"] }), beachLook);
ok("beach look moves room too", appliedBeach.room === "beach" &&
   appliedBeach.equipped.hat === "flower");

// chat parser
ok("parse wear crown", JSON.stringify(Shop.parseShopRequest("wear the crown")) ===
   JSON.stringify({ type: "wear", id: "crown" }));
ok("parse put on sunglasses", Shop.parseShopRequest("put on your sunglasses").id === "sunglasses");
ok("parse longest alias wins (star shades)", Shop.parseShopRequest("wear the star shades").id === "starshades");
ok("parse bow tie not bow", Shop.parseShopRequest("wear the bow tie").id === "bowtie");
ok("parse take off cap", JSON.stringify(Shop.parseShopRequest("take off the cap")) ===
   JSON.stringify({ type: "remove", id: "cap" }));
ok("parse go to beach", JSON.stringify(Shop.parseShopRequest("go to the beach")) ===
   JSON.stringify({ type: "room", id: "beach" }));
ok("parse open shop", Shop.parseShopRequest("open the shop").type === "shop");
ok("parse wearing question", Shop.parseShopRequest("what are you wearing?").type === "wearing");
ok("parse undress", Shop.parseShopRequest("take everything off").type === "undress");
ok("parse ignores normal chat", Shop.parseShopRequest("tell me a joke") === null &&
   Shop.parseShopRequest("how are you") === null);
ok("help mentions shop", /shop/.test(Brain.chatReply("what can you do", ctx).text));


// Day 7 music: songs, dances, schedules, judging, records, chat parsing
ok("six songs, six dances", Music.SONGS.length === 6 && Music.DANCES.length === 6);
ok("song ids unique", new Set(Music.SONGS.map(s2 => s2.id)).size === 6);
ok("dance ids unique", new Set(Music.DANCES.map(d2 => d2.id)).size === 6);
let songsValid = Music.SONGS.every(song =>
  song.lines.length === 6 && song.chords.length === 6 &&
  song.bpm >= 60 && song.bpm <= 140 &&
  song.lines.every(line =>
    Math.abs(line.reduce((a, n) => a + n[1], 0) - 4) < 1e-9 &&
    line.every(n => n[2].trim().length > 0 && n[0] >= -2 && n[0] <= 9)));
ok("every song line is 4 beats with lyrics", songsValid);
ok("lyric line joins syllables",
  Music.lineText(Music.songById("sunshine"), 0) === "Wake up, sunshine, time to play!",
  Music.lineText(Music.songById("sunshine"), 0));
ok("total beats 24", Music.totalBeats(Music.songById("bounce")) === 24);
ok("line at beat", Music.lineAtBeat(Music.songById("rain"), 9) === 2 &&
  Music.lineAtBeat(Music.songById("rain"), 99) === 5);
ok("degree to semitone", Music.degreeToSemitone(0) === 0 &&
  Music.degreeToSemitone(7) === 12 && Music.degreeToSemitone(4) === 7 &&
  Music.degreeToSemitone(-1) === -1);
ok("midi freq A4", Math.abs(Music.midiToFreq(69) - 440) < 0.01);
let sched = Music.buildSongSchedule(Music.songById("sunshine"), "both");
ok("schedule sorted by beat", sched.every((e, i) => i === 0 || sched[i - 1].beat <= e.beat));
ok("schedule has notes chords bass drums",
  ["note", "chord", "bass", "kick", "clap", "hat"].every(t =>
    sched.some(e => e.type === t)));
let noteCount = Music.songById("sunshine").lines.flat().length;
ok("every lyric syllable is a note",
  sched.filter(e => e.type === "note").length === noteCount);
ok("dance mode drops melody",
  Music.buildSongSchedule(Music.songById("sunshine"), "dance")
    .every(e => e.type !== "note"));
ok("soft song has no drums",
  Music.buildSongSchedule(Music.songById("moonlight"), "sing")
    .every(e => !["kick", "clap", "hat"].includes(e.type)));
let groove = Music.buildDanceSchedule(Music.danceById("shuffle"));
ok("dance groove is 32 beats of backing",
  Music.danceTotalBeats() === 32 &&
  groove.every(e => e.beat < 32 && e.type !== "note") &&
  groove.some(e => e.type === "kick"));
ok("all dance moves exist", Music.DANCES.every(d2 =>
  d2.moves.length === 8 && d2.moves.every(m => Music.MOVES[m])));
let pose0 = Music.dancePoseAt(Music.danceById("spincycle"), 2.5);
ok("spin pose mid-turn", pose0.move === "spin" &&
  pose0.spinTurns > 0.4 && pose0.spinTurns < 0.6, JSON.stringify(pose0));
let poseLoop = Music.dancePoseAt(Music.danceById("spincycle"), 10.5);
ok("spin turns accumulate across loops", poseLoop.spinTurns > 2.4,
  String(poseLoop.spinTurns));
let poseBounds = true;
for (const d2 of Music.DANCES)
  for (let b = 0; b < 32; b += 0.13) {
    const pz = Music.dancePoseAt(d2, b);
    if (Math.abs(pz.roll) > 0.25 || pz.bounce < 0 || pz.bounce > 0.25 ||
        pz.hop < 0 || pz.hop > 0.45 || Math.abs(pz.armL) > 2.8 ||
        Math.abs(pz.armR) > 2.8) poseBounds = false;
  }
ok("dance poses stay in rig bounds", poseBounds);
let poseCont = true, prevPose = Music.dancePoseAt(Music.danceById("shuffle"), 0);
for (let b = 0.05; b < 16; b += 0.05) {
  const pz = Music.dancePoseAt(Music.danceById("shuffle"), b);
  if (Math.abs(pz.armL - prevPose.armL) > 0.35 ||
      Math.abs(pz.roll - prevPose.roll) > 0.1) poseCont = false;
  prevPose = pz;
}
ok("dance poses flow without snapping", poseCont);
ok("sing pose keeps mic paw up", Music.singPoseAt(1.5).armR === 1.15);
ok("five voices, four backings", Music.VOICES.length === 5 &&
  Music.BACKINGS.length === 4 && Music.MODES.length === 3);
ok("judge tap windows",
  Music.judgeTap(0.02).label === "Perfect" &&
  Music.judgeTap(-0.1).label === "Great" &&
  Music.judgeTap(0.18).label === "Good" &&
  Music.judgeTap(0.4).hit === false);
let rewFull = Music.rewardFor({ mode: "both", completed: true, frac: 1, hits: 20, bestCombo: 12 });
ok("full show reward with combo", rewFull.coins === 20 && rewFull.xp === 16,
  JSON.stringify(rewFull));
ok("early quit pays almost nothing",
  Music.rewardFor({ mode: "sing", completed: false, frac: 0.2 }).coins === 0);
ok("half show pays half",
  Music.rewardFor({ mode: "dance", completed: false, frac: 0.5 }).coins === 3);
let mus = Music.normaliseMusic({ song: "nope", dance: "robot", tempo: 999,
  voice: "echo", plays: { sunshine: 3, bogus: 9 }, performances: -2 });
ok("normalise music repairs junk", mus.song === "sunshine" &&
  mus.dance === "robot" && mus.tempo === 125 && mus.voice === "echo" &&
  mus.plays.sunshine === 3 && mus.plays.bogus === undefined &&
  mus.performances === 0);
let mus2 = Music.recordPerformance(mus,
  { mode: "both", songId: "sunshine", danceId: "shuffle", hits: 14, bestCombo: 9 },
  { coins: 15, xp: 16 });
ok("record performance", mus2.performances === 1 && mus2.songsSung === 1 &&
  mus2.dancesDone === 1 && mus2.bestCombo === 9 &&
  mus2.plays.sunshine === 4 && mus2.plays.shuffle === 1 &&
  mus2.coinsEarned === 15);
ok("parse sing lullaby", JSON.stringify(Music.parseMusicRequest("sing the lullaby")) ===
  JSON.stringify({ type: "song", id: "moonlight" }));
ok("parse dance spin cycle",
  Music.parseMusicRequest("dance the spin cycle").id === "spincycle");
ok("parse stop music", Music.parseMusicRequest("stop the music").type === "stop");
ok("parse generic sing", Music.parseMusicRequest("sing for me").type === "song");
ok("parse dance party is both",
  Music.parseMusicRequest("sing and dance").type === "both");
ok("parse list songs", Music.parseMusicRequest("what songs do you know").type === "list");
ok("parse leaves favourite song to memory",
  Music.parseMusicRequest("my favourite song is sunshine") === null &&
  Music.parseMusicRequest("what is my favourite song") === null);
ok("parse ignores normal chat", Music.parseMusicRequest("tell me a joke") === null &&
  Music.parseMusicRequest("i like singing") === null);
ok("level gates exist", Music.songById("champion").level === 3 &&
  Music.danceById("glide").level === 3 &&
  Music.songById("sunshine").level === 1);
ok("help mentions studio", /sing-along studio/.test(
  Brain.chatReply("what can you do", ctx).text));



// Day 8 photo studio: catalogue, crop maths, placement, rewards, chat
ok("eight backdrops seven frames seven filters",
  Photo.BACKDROPS.length === 8 && Photo.FRAMES.length === 7 &&
  Photo.FILTERS.length === 7);
ok("twelve poses six sticker sets four shapes",
  Photo.POSES.length === 12 && Photo.STICKERS.length === 6 &&
  Photo.ASPECTS.length === 4 && Photo.TIMERS.length === 4);
ok("backdrop ids unique", new Set(Photo.BACKDROPS.map(b => b.id)).size === 8);
ok("pose ids unique", new Set(Photo.POSES.map(p2 => p2.id)).size === 12);
ok("every pose has action+face+icon",
  Photo.POSES.every(p2 => p2.action && p2.expression && p2.icon));
ok("gradient backdrops carry stops",
  Photo.BACKDROPS.filter(b => Photo.isGradientBackdrop(b.id))
    .every(b => b.stops.length >= 4));
ok("camera room upload are not gradients",
  !Photo.isGradientBackdrop("camera") && !Photo.isGradientBackdrop("room") &&
  !Photo.isGradientBackdrop("upload"));
ok("unknown ids fall back",
  Photo.backdropById("nope").id === "camera" &&
  Photo.frameById("nope").id === "none" &&
  Photo.filterById("nope").id === "none" &&
  Photo.poseById("nope").id === "wave" &&
  Photo.stickerById("nope") === null);
ok("output size portrait", (() => { const o = Photo.outputSize("portrait");
  return o.w === 1024 && o.h === 1280; })());
ok("output size wide", (() => { const o = Photo.outputSize("wide");
  return o.w === 1280 && o.h === 720; })());
ok("output size story", (() => { const o = Photo.outputSize("story");
  return o.w === 720 && o.h === 1280; })());
let crop = Photo.coverCrop(1280, 720, 1024, 1280);
ok("cover crop landscape into portrait",
  Math.abs(crop.sh - 720) < 0.01 && Math.abs(crop.sw - 576) < 0.01 &&
  Math.abs(crop.sx - 352) < 0.01 && crop.sy === 0, JSON.stringify(crop));
crop = Photo.coverCrop(600, 1200, 1280, 720);
ok("cover crop portrait into wide",
  Math.abs(crop.sw - 600) < 0.01 && Math.abs(crop.sh - 337.5) < 0.01 &&
  crop.sx === 0 && Math.abs(crop.sy - 431.25) < 0.01, JSON.stringify(crop));
ok("cover crop same aspect keeps all", (() => {
  const c = Photo.coverCrop(800, 1000, 1024, 1280);
  return c.sx === 0 && c.sy === 0 && c.sw === 800 && c.sh === 1000; })());
ok("cover crop junk safe", Photo.coverCrop(0, 0, 100, 100).sw === 0);
let placed = Photo.clampPlacement({ x: 99, y: -99, scale: 9 });
ok("placement clamped", placed.x === 2.4 && placed.y === -1.5 && placed.scale === 1.8);
ok("placement junk defaults",
  JSON.stringify(Photo.clampPlacement(null)) === JSON.stringify({ x: 0, y: 0, scale: 1 }));
let feet = Photo.feetFraction({ x: 0, y: 0, scale: 1 });
ok("feet centred low", feet.x === 0.5 && feet.y > 0.8 && feet.w === 0.34);
ok("feet follow placement",
  Photo.feetFraction({ x: 1, y: 1, scale: 1 }).x > feet.x &&
  Photo.feetFraction({ x: 1, y: 1, scale: 1 }).y < feet.y);
let ph = Photo.normalisePhoto({ backdrop: "nope", frame: "polaroid",
  filter: "vivid", aspect: "story", pose: "jump",
  stickers: ["stars", "bogus", "hearts"], timer: 7, caption: "x".repeat(90),
  placement: { x: 9, y: 0, scale: 1 }, photos: -3 });
ok("normalise photo repairs junk",
  ph.backdrop === "camera" && ph.frame === "polaroid" && ph.filter === "vivid" &&
  ph.aspect === "story" && ph.pose === "jump" &&
  JSON.stringify(ph.stickers) === JSON.stringify(["stars", "hearts"]) &&
  ph.timer === 0 && ph.caption.length === 60 && ph.placement.x === 2.4 &&
  ph.photos === 0 && ph.grid === true && ph.mirror === true);
ok("first three photos pay coins",
  Photo.rewardFor(0).coins === 5 && Photo.rewardFor(2).coins === 5 &&
  Photo.rewardFor(3).coins === 0 && Photo.rewardFor(9).xp === 4);
let rec1 = Photo.recordPhoto(Photo.normalisePhoto(null), "Mon Jan 01 2027");
ok("record first photo", rec1.state.photos === 1 &&
  rec1.state.photosToday === 1 && rec1.reward.coins === 5 &&
  rec1.state.coinsEarned === 5);
let recDay = Photo.recordPhoto(
  Object.assign({}, rec1.state, { photosToday: 3 }), "Tue Jan 02 2027");
ok("new day resets daily count", recDay.state.photosToday === 1 &&
  recDay.reward.coins === 5 && recDay.state.photos === 2);
ok("photo file name", Photo.fileName("Padi", new Date(2026, 11, 27, 9, 5, 3)) ===
  "padi-photo-20261227-090503.png");
ok("parse take a selfie", Photo.parsePhotoRequest("take a selfie").type === "open");
ok("parse say cheese", Photo.parsePhotoRequest("say cheese").type === "open");
ok("parse pidgin snap", Photo.parsePhotoRequest("make we snap").type === "open");
ok("parse pose photo", (() => { const r = Photo.parsePhotoRequest("jump photo");
  return r.type === "pose" && r.id === "jump"; })());
ok("parse photo dance pose", (() => {
  const r = Photo.parsePhotoRequest("take a dance photo");
  return r.type === "pose" && r.id === "dance"; })());
ok("parse leaves memory talk alone",
  Photo.parsePhotoRequest("my favourite picture is the beach") === null &&
  Photo.parsePhotoRequest("remember that picture") === null);
ok("parse ignores normal chat",
  Photo.parsePhotoRequest("tell me a joke") === null &&
  Photo.parsePhotoRequest("i like pictures of cats") === null &&
  Photo.parsePhotoRequest("") === null);
ok("help mentions photo studio",
  /photo studio/.test(Brain.chatReply("what can you do", ctx).text));



/* ---------- Day 9: routines + reminders ---------- */
const rNow = new Date(2026, 11, 28, 16, 0); /* Monday */
let rt = Routine.normaliseRoutine(null, rNow);
ok("routine blank state", rt.reminders.length === 0 && rt.care.date === "2026-12-28" &&
  Routine.careCount(rt) === 0 && rt.alarmSound === "chime");
ok("routine catalogues depth", Routine.CARE.length === 8 && Routine.PRESETS.length === 4 &&
  Routine.TEMPLATES.length === 8 && Routine.SOUNDS.length === 4 && Routine.REPEATS.length === 4);
let add1 = Routine.addReminder(rt, { label: "Drink water", time: "18:00", repeat: "daily" },
  new Date(2026, 11, 28, 9, 0));
ok("add reminder guesses icon", !!add1.reminder && add1.reminder.icon === "drop" &&
  add1.state.reminders.length === 1);
rt = add1.state;
ok("duplicate reminder rejected",
  Routine.addReminder(rt, { label: "drink water", time: "18:00", repeat: "daily" }, rNow).error === "duplicate");
ok("junk reminder rejected",
  Routine.addReminder(rt, { label: "", time: "18:00" }, rNow).error === "label-time" &&
  Routine.addReminder(rt, { label: "x", time: "25:99" }, rNow).error === "label-time");
ok("next occurrence today", Routine.nextOccurrence(rt.reminders[0], rNow).getHours() === 18 &&
  Routine.nextOccurrence(rt.reminders[0], rNow).getDate() === 28);
ok("next occurrence rolls to tomorrow",
  Routine.nextOccurrence(rt.reminders[0], new Date(2026, 11, 28, 19, 0)).getDate() === 29);
ok("not due before time", Routine.dueReminders(rt, rNow).length === 0);
let due1 = Routine.dueReminders(rt, new Date(2026, 11, 28, 18, 5));
ok("due after time, marked missed", due1.length === 1 && due1[0].missed === true);
let fired = Routine.fireReminder(rt, rt.reminders[0].id, due1[0].at, new Date(2026, 11, 28, 18, 5));
rt = fired.state;
ok("fired once per slot", Routine.dueReminders(rt, new Date(2026, 11, 28, 18, 6)).length === 0 &&
  rt.totalRung === 1);
ok("daily fires again next day",
  Routine.dueReminders(rt, new Date(2026, 11, 29, 18, 1)).length === 1);
let onceAdd = Routine.addReminder(rt, { label: "Call mama", time: "19:30", repeat: "once" }, rNow);
rt = onceAdd.state;
let onceFired = Routine.fireReminder(rt, onceAdd.reminder.id,
  new Date(2026, 11, 28, 19, 30), new Date(2026, 11, 28, 19, 30));
ok("once reminder switches off after ringing",
  onceFired.reminder.enabled === false &&
  Routine.nextOccurrence(onceFired.reminder, rNow) === null);
rt = onceFired.state;
let snoozed = Routine.snoozeReminder(rt, rt.reminders[0].id, 10, new Date(2026, 11, 28, 18, 5));
ok("snooze sets near occurrence",
  Routine.nextOccurrence(snoozed.state.reminders[0], new Date(2026, 11, 28, 18, 6)).getMinutes() === 15 &&
  Routine.dueReminders(snoozed.state, new Date(2026, 11, 28, 18, 16)).length === 1);
let toggled = Routine.toggleReminder(rt, rt.reminders[0].id);
ok("toggle off hides from next", toggled.reminder.enabled === false &&
  Routine.nextReminder(toggled.state, rNow) === null);
let removed = Routine.removeReminder(rt, rt.reminders[0].id);
ok("remove reminder", removed.removed && removed.state.reminders.length === 1);
let wk = Routine.addReminder(Routine.normaliseRoutine(null, rNow),
  { label: "Study", time: "16:00", repeat: "weekdays" }, new Date(2026, 11, 25, 9, 0));
/* Fri 25 Dec 2026 17:00 -> next is Mon 28 */
ok("weekdays skip weekend",
  Routine.nextOccurrence(wk.reminder, new Date(2026, 11, 25, 17, 0)).getDate() === 28);
let lateCreate = Routine.addReminder(Routine.normaliseRoutine(null, rNow),
  { label: "Wake up", time: "07:00", repeat: "daily" }, new Date(2026, 11, 28, 9, 0));
ok("creating past-time daily does not instantly miss",
  Routine.dueReminders(lateCreate.state, new Date(2026, 11, 28, 9, 5)).length === 0 &&
  Routine.nextOccurrence(lateCreate.reminder, new Date(2026, 11, 28, 9, 5)).getDate() === 29);
let preset = Routine.applyPreset(Routine.normaliseRoutine(null, rNow), "morning", rNow);
ok("preset adds its set", preset.added === 3 && preset.state.reminders.length === 3);
let preset2 = Routine.applyPreset(preset.state, "morning", rNow);
ok("preset re-apply skips duplicates", preset2.added === 0 && preset2.skipped === 3);
ok("format + countdown labels", Routine.formatTime("18:05") === "6:05 PM" &&
  Routine.formatTime("00:30") === "12:30 AM" &&
  Routine.countdownLabel(10 * 60000) === "in 10 minutes" &&
  Routine.countdownLabel(125 * 60000) === "in 2h 5m");
let junkRt = Routine.normaliseRoutine({ reminders: [
  { label: "Ok", time: "08:00", repeat: "bogus", icon: "bogus" },
  { label: "", time: "08:00" }, { label: "Bad", time: "99:99" }, null],
  alarmSound: "bogus", care: { date: "2026-12-28", done: { feed: true, bogus: true } } }, rNow);
ok("normalise routine repairs junk", junkRt.reminders.length === 1 &&
  junkRt.reminders[0].repeat === "once" && junkRt.reminders[0].icon === "bell" &&
  junkRt.alarmSound === "chime" && Routine.careCount(junkRt) === 1);

/* care routine */
let care = Routine.normaliseRoutine(null, rNow);
let c1 = Routine.markCare(care, "feed", rNow); care = c1.state;
ok("mark care ticks once", c1.newly && c1.count === 1 &&
  Routine.markCare(care, "feed", rNow).newly === false);
ok("unknown care ignored", Routine.markCare(care, "bogus", rNow).newly === false);
["drink", "chat"].forEach(k => { care = Routine.markCare(care, k, rNow).state; });
let cHalf = Routine.markCare(care, "play", rNow); care = cHalf.state;
ok("half routine pays 10 coins", cHalf.count === 4 && cHalf.reward.coins === 10 &&
  cHalf.reward.label === "half");
["trick", "music", "photo"].forEach(k => { care = Routine.markCare(care, k, rNow).state; });
let cFull = Routine.markCare(care, "bath", rNow); care = cFull.state;
ok("full routine pays 25 coins + xp", cFull.count === 8 && cFull.reward.coins === 25 &&
  cFull.reward.xp === 15 && cFull.reward.label === "full");
let nextDay = Routine.normaliseRoutine(care, new Date(2026, 11, 29, 9, 0));
ok("new day resets care, keeps history", Routine.careCount(nextDay) === 0 &&
  nextDay.history["2026-12-28"] === 8);
let streakState = Routine.normaliseRoutine({ history: {
  "2026-12-26": 8, "2026-12-27": 5, "2026-12-28": 2 } }, rNow);
ok("streak survives unfinished today", Routine.streak(streakState, rNow) === 2);
let dots = Routine.weekDots(streakState, rNow);
ok("week dots shape", dots.length === 7 && dots[6].today && dots[5].state === "half" &&
  dots[4].state === "full");

/* chat parsing */
let p1 = Routine.parseRoutineRequest("remind me to drink water at 6pm", rNow);
ok("parse remind at 6pm", p1.type === "add" && p1.label === "Drink water" &&
  p1.time === "18:00" && p1.repeat === "once" && p1.icon === "drop");
let p2 = Routine.parseRoutineRequest("remind me in 10 minutes to stretch", rNow);
ok("parse remind in 10 minutes", p2.type === "add" && p2.time === "16:10" &&
  p2.label === "Stretch");
let p3 = Routine.parseRoutineRequest("remind me make I call mama for 7:30pm", rNow);
ok("parse pidgin reminder", p3.type === "add" && p3.label === "Call mama" && p3.time === "19:30");
let p4 = Routine.parseRoutineRequest("wake me at 6am every weekday", rNow);
ok("parse wake weekdays", p4.type === "add" && p4.label === "Wake up" &&
  p4.time === "06:00" && p4.repeat === "weekdays");
let p5 = Routine.parseRoutineRequest("set a reminder to study every day at 16:00", rNow);
ok("parse daily study", p5.type === "add" && p5.repeat === "daily" && p5.icon === "book");
ok("parse list/open/delete/snooze",
  Routine.parseRoutineRequest("my reminders", rNow).type === "list" &&
  Routine.parseRoutineRequest("open my routine", rNow).type === "open" &&
  Routine.parseRoutineRequest("delete the drink water reminder", rNow).query === "drink water" &&
  Routine.parseRoutineRequest("snooze 10 minutes", rNow).minutes === 10);
ok("parse need-time asks", Routine.parseRoutineRequest("remind me to pray", rNow).type === "need-time");
ok("parse leaves memory + chat alone",
  Routine.parseRoutineRequest("remember that I like rice", rNow) === null &&
  Routine.parseRoutineRequest("tell me a joke", rNow) === null &&
  Routine.parseRoutineRequest("what do you remember", rNow) === null &&
  Routine.parseRoutineRequest("", rNow) === null);
let pPast = Routine.parseRoutineRequest("remind me to sleep at 7am", rNow);
ok("past once time rolls to tomorrow", pPast.when.getDate() === 29);
ok("help mentions reminders",
  /remind me to drink water/.test(Brain.chatReply("what can you do", ctx).text));


// Day 10 — performance governor + save hardening
const Perf = require("./site/perf.js");
ok("perf tiers + modes catalogued", Perf.TIERS.length === 4 && Perf.MODES.length === 4 &&
  Perf.TIERS[3].fpsCap === 30 && Perf.TIERS[3].shadow === 0);
ok("initial tier: strong phone starts high",
  Perf.initialTier({ deviceMemory: 8, hardwareConcurrency: 8, pixelRatio: 2, screenPixels: 1000000 }) === 0);
ok("initial tier: weak phone starts light",
  Perf.initialTier({ deviceMemory: 1, hardwareConcurrency: 2 }) === 3);
ok("initial tier: unknown hints assume fine", Perf.initialTier({}) === 0);
ok("battery floor caps only when low + unplugged",
  Perf.batteryFloor(0.1, false) === 3 && Perf.batteryFloor(0.2, false) === 2 &&
  Perf.batteryFloor(0.1, true) === 0 && Perf.batteryFloor(0.8, false) === 0 &&
  Perf.batteryFloor(undefined, false) === 0);
let gov = Perf.createGovernor("auto", {});
ok("governor starts at hinted tier", gov.tier === 0 && gov.mode === "auto");
let changed = null;
for (let i = 0; i < 59; i++) changed = gov.feed(40);
ok("one bad window not judged early", changed === null && gov.tier === 0);
changed = gov.feed(40);
ok("slow window steps down", changed === 1 && gov.tier === 1);
for (let i = 0; i < 240; i++) gov.feed(40);
ok("cooldown holds tier still", gov.tier === 1);
for (let i = 0; i < 60; i++) changed = gov.feed(40);
ok("still slow steps down again", gov.tier === 2);
for (let i = 0; i < 240; i++) gov.feed(8); /* burn the cooldown */
for (let i = 0; i < 120; i++) gov.feed(8); /* two good windows */
ok("two good windows do not step up yet", gov.tier === 2);
for (let i = 0; i < 60; i++) changed = gov.feed(8);
ok("three good windows step up", gov.tier === 1);
ok("tab-switch gaps ignored", gov.feed(5000) === null && gov.feed(0) === null && gov.feed(NaN) === null);
let govSaver = Perf.createGovernor("saver", {});
ok("manual saver pins tier 3", govSaver.tier === 3);
for (let i = 0; i < 300; i++) govSaver.feed(8);
ok("manual mode never adapts", govSaver.tier === 3 && govSaver.changes === 0);
ok("setMode smooth pins high", govSaver.setMode("smooth", {}) === 0 && govSaver.tier === 0);
let govBatt = Perf.createGovernor("auto", {});
ok("low battery forces floor in auto", govBatt.setBattery(0.1, false) === 3 && govBatt.tier === 3);
for (let w = 0; w < 4; w++) {
  for (let i = 0; i < 240; i++) govBatt.feed(8);
  for (let i = 0; i < 60; i++) govBatt.feed(8);
}
ok("battery floor blocks step-up", govBatt.tier === 3);
ok("fps estimate sane", govBatt.fps() > 60);
let core = Perf.sanitiseCore({ petName: "  Bobo\u0007  ", userName: 42, coins: NaN,
  xp: -50, level: 0, meters: { hunger: 250, happiness: "lots", energy: -3 },
  quality: "turbo", movement: "fly", voicePitch: 9999, pidgin: "yes" });
ok("sanitise repairs corrupt core", core.petName === "Bobo" && core.userName === "" &&
  core.coins === 40 && core.xp === 0 && core.level === 1 &&
  core.meters.hunger === 100 && core.meters.happiness === 78 && core.meters.energy === 0 &&
  core.quality === "auto" && core.movement === "wander" && core.voicePitch === 160 &&
  core.pidgin === false, JSON.stringify(core));
ok("sanitise survives junk input", Perf.sanitiseCore(null).petName === "Padi" &&
  Perf.sanitiseCore("nope").coins === 40 && Perf.sanitiseCore([1, 2]).level === 1);
ok("sanitise keeps good values", (() => {
  const c = Perf.sanitiseCore({ petName: "Zuri", coins: 321, level: 7, quality: "saver",
    movement: "zoomies", meters: { hunger: 55, happiness: 66, energy: 77 } });
  return c.petName === "Zuri" && c.coins === 321 && c.level === 7 &&
    c.quality === "saver" && c.movement === "zoomies" && c.meters.energy === 77;
})());
let backup = Perf.makeBackup({ petName: "Bobo", coins: 99, level: 4, meters: {} }, 1700000000000);
ok("backup wraps state with marker", backup.kind === "padi-backup" && backup.app === "padi" &&
  backup.state.coins === 99 && /2023/.test(backup.savedAt));
let vOk = Perf.validateBackup(backup);
ok("validate accepts own backup", vOk.ok && vOk.core.petName === "Bobo" && vOk.core.coins === 99);
ok("validate accepts bare old save", Perf.validateBackup({ petName: "Old", coins: 5 }).ok);
ok("validate rejects junk kindly", !Perf.validateBackup(null).ok &&
  !Perf.validateBackup({ hello: "world" }).ok &&
  !Perf.validateBackup({ kind: "padi-backup", app: "other", state: { petName: "X" } }).ok &&
  typeof Perf.validateBackup(42).reason === "string");
ok("formatBytes readable", Perf.formatBytes(500) === "500 B" &&
  Perf.formatBytes(2048) === "2 KB" && Perf.formatBytes(1572864) === "1.5 MB");
ok("perf chat parse modes", Perf.parsePerfRequest("battery saver please").mode === "saver" &&
  Perf.parsePerfRequest("save my battery").mode === "saver" &&
  Perf.parsePerfRequest("full quality!").mode === "smooth" &&
  Perf.parsePerfRequest("balanced mode").mode === "balanced" &&
  Perf.parsePerfRequest("auto quality").mode === "auto");
ok("perf chat parse status + backup", Perf.parsePerfRequest("how fast are you").type === "status" &&
  Perf.parsePerfRequest("download backup").type === "backup");
ok("perf chat leaves normal chat alone", Perf.parsePerfRequest("tell me a joke") === null &&
  Perf.parsePerfRequest("save me a seat") === null && Perf.parsePerfRequest("") === null);


// ---- Day 11 polish audit ----
ok("boot stages loading/slow/stuck/ready",
  Polish.bootStage(0, false) === "loading" &&
  Polish.bootStage(5999, false) === "loading" &&
  Polish.bootStage(6000, false) === "slow" &&
  Polish.bootStage(14000, false) === "stuck" &&
  Polish.bootStage(99999, true) === "ready" &&
  Polish.bootStage(-5, false) === "loading");
ok("boot messages honest + named",
  /Waking Bobo/.test(Polish.bootMessage("loading", "Bobo")) &&
  /slow connection/.test(Polish.bootMessage("slow", "Bobo")) &&
  /reload/.test(Polish.bootMessage("stuck", "Bobo")));
ok("sheet drag follows close direction 1:1",
  Polish.sheetDragOffset(0) === 0 && Polish.sheetDragOffset(80) === 80);
ok("sheet drag rubber-bands the wrong way",
  Polish.sheetDragOffset(-50) === -11 && Polish.sheetDragOffset(-500) === -28);
ok("sheet closes past distance, snaps back short",
  Polish.sheetDragDecision(120, 0, 400) === "close" &&
  Polish.sheetDragDecision(40, 0, 400) === "snap" &&
  Polish.sheetDragDecision(0, 0, 400) === "snap" &&
  Polish.sheetDragDecision(-80, 0, 400) === "snap");
ok("sheet flick closes, slow short pull does not",
  Polish.sheetDragDecision(35, 0.8, 400) === "close" &&
  Polish.sheetDragDecision(35, 0.1, 400) === "snap" &&
  Polish.sheetDragDecision(10, 2, 400) === "snap");
ok("sheet threshold scales down on short sheets",
  Polish.sheetDragDecision(70, 0, 200) === "close" &&
  Polish.sheetDragDecision(70, 0, 600) === "snap");
ok("hint tour order + retirement",
  Polish.HINTS.length === 4 && Polish.hintAt(0).id === "poke" &&
  Polish.hintAt(3).id === "explore" && Polish.hintAt(4) === null);
ok("hint advances only on the asked action",
  Polish.advanceHint(0, "poke") === 1 && Polish.advanceHint(0, "talk") === 0 &&
  Polish.advanceHint(4, "poke") === 4 && Polish.advanceHint("junk", "poke") === 1);
ok("hint step normalises junk", Polish.normaliseHintStep(-3) === 0 &&
  Polish.normaliseHintStep(99) === 4 && Polish.normaliseHintStep(undefined) === 0);
ok("toast time grows with length, undo gets longer",
  Polish.toastMs("Hi", false) >= 3000 &&
  Polish.toastMs("x".repeat(120), false) > Polish.toastMs("Hi", false) &&
  Polish.toastMs("Deleted", true) >= 6500);
ok("scroll fades only where content hides",
  Polish.scrollFades(0, 1000, 400).right === true &&
  Polish.scrollFades(0, 1000, 400).left === false &&
  Polish.scrollFades(600, 1000, 400).right === false &&
  Polish.scrollFades(600, 1000, 400).left === true &&
  Polish.scrollFades(300, 1000, 400).left === true &&
  Polish.scrollFades(0, 380, 400).scrollable === false);
ok("meter values clamp for screen readers",
  Polish.meterValue(55.6) === 56 && Polish.meterValue(250) === 100 &&
  Polish.meterValue(-4) === 0 && Polish.meterValue("lots") === 0);

// natural movement (Day 12)
ok("3 movement feels ordered calm<natural<bouncy bounce",
  Anim.FEEL_ORDER.length===3 &&
  Anim.feelById("calm").bob<Anim.feelById("natural").bob &&
  Anim.feelById("bouncy").bob>Anim.feelById("natural").bob &&
  Anim.normaliseFeel("junk")==="natural");
ok("breath cycle asymmetric inhale/exhale/rest",
  Anim.breathCycle(0)===-1 && Anim.breathCycle(0.38)===1 &&
  Anim.breathCycle(0.85)===-1 && Anim.breathCycle(0.95)===-1 &&
  Anim.breathCycle(0.19)>-0.2 && Anim.breathCycle(0.19)<0.2);
ok("breath deepens + quickens with exertion, calm slower",
  Anim.breathPose(0.38,"natural",1).belly>Anim.breathPose(0.38,"natural",0).belly &&
  Anim.breathPose(0.38,"natural",1).rate>Anim.breathPose(0.38,"natural",0).rate &&
  Anim.breathPose(0.38,"calm",0).rate<Anim.breathPose(0.38,"bouncy",0).rate &&
  Anim.breathPose(0.38,"calm",0).belly>Anim.breathPose(0.38,"bouncy",0).belly);
ok("stride length grows with speed, calm longer than bouncy",
  Anim.strideLength(2.35,"natural")>Anim.strideLength(0.5,"natural") &&
  Anim.strideLength(0.92,"calm")>Anim.strideLength(0.92,"bouncy") &&
  Anim.strideRate(0,"natural")===0);
ok("gait counter-rotation: hips vs shoulders/head/tail",
  (()=>{const g=Anim.gaitPose(Math.PI/2,0.92,"natural");
    return g.hipRoll>0&&g.shoulderYaw<0&&g.headRoll<0&&g.tailCounter<0&&
      g.legL>0.6&&g.armL<0;})());
ok("gait foot lift only on swing leg, zero speed still",
  Anim.gaitPose(2.2,0.92,"natural").footLiftL>0.05 &&
  Anim.gaitPose(2.2,0,"natural").footLiftL===0 &&
  Anim.gaitPose(2.2,0,"natural").bob===0);
ok("bouncy gait bobs + swings more than calm",
  Math.abs(Anim.gaitPose(0,0.92,"bouncy").bob)>
    Math.abs(Anim.gaitPose(0,0.92,"calm").bob) &&
  Math.abs(Anim.gaitPose(Math.PI/2,0.92,"bouncy").armL)>
    Math.abs(Anim.gaitPose(Math.PI/2,0.92,"calm").armL));
ok("turn pose leans in, head leads, tail lags opposite",
  (()=>{const t=Anim.turnPose(2,0.5,"natural");
    return t.lean<0&&t.headLead>0.2&&t.tailLag<0&&t.crouch>0&&
      Anim.turnPose(0,0,"natural").crouch===0;})());
ok("accel pose pitches forward speeding up, back stopping",
  Anim.accelPose(2,"natural").pitch>0 && Anim.accelPose(-2,"natural").pitch<0 &&
  Anim.accelPose(2,"natural").dip<0 && Anim.accelPose(0,"natural").pitch===0);
ok("idle weight shift moves both ways, calm smaller",
  (()=>{let lo=9,hi=-9;for(let t=0;t<40;t+=0.25){
      const w=Anim.idlePose(t,"natural").weightShift;lo=Math.min(lo,w);hi=Math.max(hi,w);}
    return lo<-0.5&&hi>0.5&&
      Math.abs(Anim.idlePose(3,"calm").hipX)<Math.abs(Anim.idlePose(3,"bouncy").hipX);})());
ok("gaze eyes saccade ahead of head",
  (()=>{const g={eyeX:0,eyeY:0,headX:0,headY:0};
    Anim.gazeStep(g,{x:1,y:0.5},1/60);
    return g.eyeX>g.headX*3&&g.headX>0&&g.eyeY>g.headY;})());
ok("blink plan delay scales with rate, double sometimes",
  Anim.blinkPlan(()=>0.5,2).delay<Anim.blinkPlan(()=>0.5,0.5).delay &&
  Anim.blinkPlan(()=>0.01,1).double===true &&
  Anim.blinkPlan(()=>0.99,1).double===false);
ok("motion chat requests parse feels + status, junk null",
  Anim.parseMotionRequest("move calmly").feel==="calm" &&
  Anim.parseMotionRequest("bounce more please").feel==="bouncy" &&
  Anim.parseMotionRequest("natural movement").feel==="natural" &&
  Anim.parseMotionRequest("how are you moving").type==="status" &&
  Anim.parseMotionRequest("tell me a joke")===null);
ok("motion feel survives save sanitise, junk defaults",
  Perf.sanitiseCore({motionFeel:"bouncy"}).motionFeel==="bouncy" &&
  Perf.sanitiseCore({motionFeel:"wild"}).motionFeel==="natural");


// spontaneous behaviour (Day 13)
ok("4 life modes, gentle default, cooldowns ordered",
  Life.MODES.length===4 && Life.normaliseMode("junk")==="gentle" &&
  Life.modeById("lively").cooldownSec<Life.modeById("gentle").cooldownSec &&
  Life.modeById("gentle").cooldownSec<Life.modeById("quiet").cooldownSec &&
  Life.modeById("off").cooldownSec===Infinity &&
  Life.MODES.every(m=>m.icon&&m.blurb));
ok("life state normalises junk + clamps",
  (()=>{const l=Life.normaliseLife({mode:"wild",count:-3,lastAt:"x",nudged:{date:5,ids:["play",7]}});
    return l.mode==="gentle"&&l.count===0&&l.lastAt===0&&
      l.nudged.ids.length===1&&l.nudged.ids[0]==="play";})());
ok("recordMoment counts + nudges once per day",
  (()=>{let l=Life.normaliseLife(null);
    l=Life.recordMoment(l,{id:"routine-nudge",careId:"play"},1000,"Fri");
    l=Life.recordMoment(l,{id:"routine-nudge",careId:"play"},2000,"Fri");
    const sameDay=l.count===2&&l.nudged.ids.length===1&&l.lastAt===2000;
    l=Life.recordMoment(l,{id:"routine-nudge",careId:"play"},3000,"Sat");
    return sameDay&&l.nudged.date==="Sat"&&l.nudged.ids.length===1;})());
ok("next delay jittered around cooldown, off is infinity",
  Life.nextDelaySec("gentle",()=>0)===180 &&
  Life.nextDelaySec("gentle",()=>1)===300 &&
  Life.nextDelaySec("off",()=>0.5)===Infinity);
ok("dayparts + absence tiers",
  Life.daypart(6)==="early"&&Life.daypart(10)==="morning"&&
  Life.daypart(14)==="afternoon"&&Life.daypart(19)==="evening"&&
  Life.daypart(23)==="night"&&Life.daypart(3)==="night" &&
  Life.absenceTier(5,false)==="brief"&&Life.absenceTier(60,false)==="short"&&
  Life.absenceTier(300,false)==="halfday"&&Life.absenceTier(1500,false)==="day"&&
  Life.absenceTier(5000,false)==="long"&&Life.absenceTier(5,true)==="new");
ok("greeting knows absence + time + name + need",
  (()=>{const g=Life.greeting({hour:19,absenceMin:3000,userName:"Bangees",
      meters:{hunger:15,energy:80},seed:1});
    return g.tier==="long"&&g.daypart==="evening"&&g.action==="jump"&&
      /Bangees/.test(g.text)&&/Evening/.test(g.text)&&/belly/.test(g.text);})());
ok("brief return greeting stays short, new owner introduced",
  Life.greeting({hour:10,absenceMin:5,seed:0}).tier==="brief" &&
  /I am Padi/.test(Life.greeting({hour:10,absenceMin:0,isNew:true,seed:0}).text) &&
  /miss you/i.test(Life.greeting({hour:10,absenceMin:3000,pidgin:true,seed:0}).text));
ok("return greeting only after real absence",
  Life.returnGreeting({hiddenMin:2,hour:14})===null &&
  /Welcome back/.test(Life.returnGreeting({hiddenMin:20,hour:14}).text) &&
  Life.returnGreeting({hiddenMin:300,hour:23}).expression==="sleepy");
const lifeCtx={mode:"gentle",hour:14,meters:{hunger:80,happiness:80,energy:80},
  idleSec:300,sinceLastSec:9999,routineMissing:[],nudgedToday:[]};
ok("decide gated by busy / idle / cooldown / off",
  Life.decide(Object.assign({},lifeCtx,{busy:true}),()=>0)===null &&
  Life.decide(Object.assign({},lifeCtx,{idleSec:10}),()=>0)===null &&
  Life.decide(Object.assign({},lifeCtx,{sinceLastSec:60}),()=>0)===null &&
  Life.decide(Object.assign({},lifeCtx,{mode:"off"}),()=>0)===null);
ok("hungry need outranks fun + pidgin line",
  (()=>{const b=Life.decide(Object.assign({},lifeCtx,
      {meters:{hunger:10,happiness:90,energy:90},pidgin:true}),()=>0);
    return b.id==="hungry-ask"&&b.kind==="need"&&/belle|hungry/.test(b.text);})());
ok("quiet mode only needs, force bypasses gates not busy",
  Life.decide(Object.assign({},lifeCtx,{mode:"quiet"}),()=>0)===null &&
  Life.decide(Object.assign({},lifeCtx,{mode:"off",idleSec:0,sinceLastSec:0,force:true}),()=>0)!==null &&
  Life.decide(Object.assign({},lifeCtx,{force:true,busy:true}),()=>0)===null);
ok("routine nudge once per item, afternoon only",
  (()=>{const at=(hour,nudged)=>Life.candidates(Object.assign({},lifeCtx,
      {hour,routineMissing:["play","photo"],nudgedToday:nudged}))
      .find(c=>c.id==="routine-nudge");
    return at(16,[]).careId==="play"&&at(16,["play"]).careId==="photo"&&
      at(16,["play","photo"])===undefined&&at(10,[])===undefined;})());
ok("night wind-down + morning stretch by hour",
  Life.candidates(Object.assign({},lifeCtx,{hour:23})).some(c=>c.id==="night-winddown") &&
  Life.candidates(Object.assign({},lifeCtx,{hour:7})).some(c=>c.id==="morning-stretch") &&
  !Life.candidates(Object.assign({},lifeCtx,{hour:23})).some(c=>c.id==="suggest-game"));
ok("no back-to-back repeat of last moment",
  (()=>{const first=Life.decide(lifeCtx,()=>0);
    const second=Life.decide(Object.assign({},lifeCtx,{lastId:first.id}),()=>0);
    return first.id!==second.id;})());
ok("life chat requests parse modes + surprise, junk null",
  Life.parseLifeRequest("do something spontaneous").type==="surprise" &&
  Life.parseLifeRequest("be more spontaneous").mode==="lively" &&
  Life.parseLifeRequest("quiet down please").mode==="quiet" &&
  Life.parseLifeRequest("stop interrupting me").mode==="off" &&
  Life.parseLifeRequest("how spontaneous are you").type==="status" &&
  Life.parseLifeRequest("tell me a joke")===null);


console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
