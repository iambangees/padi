/* Padi unit tests — brain logic. Run: node test-unit.js */
const Brain = require("./site/brain.js");
const Voice = require("./site/voice.js");
const Anim = require("./site/anim.js");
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

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
