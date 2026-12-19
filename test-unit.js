/* Padi unit tests — brain logic. Run: node test-unit.js */
const Brain = require("./site/brain.js");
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

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
