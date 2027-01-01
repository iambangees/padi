/* Padi browser test — real Three.js render, actions, chat, customise.
   Run: node test-browser.js */
const http = require("http"), fs = require("fs"), path = require("path");
const puppeteer = require("/home/hatch/workspace/demo-video/node_modules/puppeteer");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const siteDir = path.join(__dirname, "site");
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p === "/") p = "/index.html";
  fs.readFile(path.join(siteDir, p), (err, data) => {
    if (err) { res.writeHead(404); res.end("nf"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
    res.end(data);
  });
});
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS —", name); }
  else { fail++; console.log("FAIL —", name, extra || ""); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const browser = await puppeteer.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage",
    "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required",
    "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(1600);

  ok("pet object live", await page.evaluate(() => !!(window.__padi && window.__padi.pet)));
  ok("greeting bubble/chat", await page.evaluate(() =>
    document.querySelectorAll("#chatLog .msg.pet").length >= 1));

  // canvas actually renders varied pixels (not blank)
  const pixels = await page.evaluate(() => {
    const c = document.getElementById("petCanvas");
    const t = document.createElement("canvas"); t.width = 80; t.height = 80;
    const g = t.getContext("2d");
    g.drawImage(c, 0, 0, 80, 80);
    const d = g.getImageData(0, 0, 80, 80).data;
    const colours = new Set();
    for (let i = 0; i < d.length; i += 16) colours.add(d[i] + "," + d[i + 1] + "," + d[i + 2]);
    return colours.size;
  });
  ok("3D canvas renders rich scene (" + pixels + " colours)", pixels > 40, "colours=" + pixels);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-home.png") });

  // action triggers animation state
  await page.click('[data-action="backflip"]');
  await sleep(350);
  ok("backflip animating", await page.evaluate(() => window.__padi.pet.currentAction() === "backflip"));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-action.png") });
  await sleep(1500);
  await page.click('[data-action="sing"]');
  await sleep(600);
  ok("sing + mic visible", await page.evaluate(() =>
    window.__padi.pet.currentAction() === "sing" && window.__padi.pet.mic.visible));
  await sleep(4200);

  // chat: command + name learning (sheet starts closed on the full stage)
  await page.click('[data-panel="chat"]');
  await sleep(300);
  await page.type("#chatInput", "my name is Bangees");
  await page.click("#chatForm .send");
  await sleep(400);
  ok("chat learns name", await page.evaluate(() => window.__padi.state.userName === "Bangees"));
  await page.type("#chatInput", "do a backflip");
  await page.click("#chatForm .send");
  await sleep(300);
  ok("chat triggers backflip", await page.evaluate(() => window.__padi.pet.currentAction() === "backflip"));
  await page.evaluate(() => document.getElementById("panel-chat").scrollIntoView());
  await sleep(400);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-chat.png") });
  await sleep(1400);

  // pidgin toggle
  await page.click("#pidginToggle");
  await sleep(300);
  ok("pidgin mode on", await page.evaluate(() => window.__padi.state.pidgin === true));
  await page.click("#pidginToggle");

  // feed: free fish raises hunger
  const before = await page.evaluate(() => { window.__padi.state.meters.hunger = 40; return 40; });
  await page.click('[data-panel="feed"]');
  await sleep(250);
  await page.evaluate(() => document.querySelector(".food").click());
  await sleep(350);
  const after = await page.evaluate(() => window.__padi.state.meters.hunger);
  ok("feeding raises belly", after > before, before + " -> " + after);
  ok("eat animation", await page.evaluate(() => window.__padi.pet.currentAction() === "eat"));

  // tricks: locked at level 1
  await page.click('[data-panel="tricks"]');
  await sleep(250);
  ok("locked tricks shown", await page.evaluate(() =>
    document.querySelectorAll(".trick.locked").length >= 2));

  // customise: fur, outfit, room (Day 6 shop cards)
  await page.click('[data-panel="style"]');
  await sleep(250);
  await page.evaluate(() => document.querySelectorAll("#furRow .swatch")[4].click()); // pink
  await page.evaluate(() => document.querySelector('[data-shop-item="chain"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-cat="room"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-item="garden"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-cat="all"]').click());
  await sleep(700);
  ok("customise applied", await page.evaluate(() =>
    window.__padi.state.fur === "pink" && window.__padi.state.shop.equipped.neck === "chain" &&
    window.__padi.state.room === "garden" && window.__padi.pet.outfits.chain.visible));
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(500);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-customise.png") });

  // poke via canvas tap centre (head/body area) — close the sheet first
  await page.click('[data-panel="style"]');
  await sleep(350);
  const box = await (await page.$("#petCanvas")).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.38);
  await sleep(350);
  ok("poke reaction", await page.evaluate(() =>
    ["pokeHead", "pokeBody", "pokeBelly", "jump", "spin", "happy", "walk", "idle"].includes(window.__padi.pet.currentAction())));


  // voice v2: style cards, pitch, amplitude lip-sync on synthetic speech
  await page.evaluate(() => { document.getElementById("voiceCard").hidden = false; });
  ok("10 voice style cards", await page.evaluate(() =>
    document.querySelectorAll("#voiceStyles .voice-style").length === 10));
  ok("voice cards have svg icons", await page.evaluate(() =>
    document.querySelectorAll("#voiceStyles .voice-style svg").length === 10));
  await page.evaluate(() => document.querySelector('[data-voice="robot"]').click());
  await sleep(250);
  ok("robot style selected+persisted", await page.evaluate(() =>
    window.__padi.state.voiceStyle === "robot" &&
    JSON.parse(localStorage.getItem("padi-v1")).voiceStyle === "robot"));
  await page.evaluate(() => {
    const sl = document.getElementById("pitchSlider");
    sl.value = "120"; sl.dispatchEvent(new Event("input", { bubbles: true }));
  });
  ok("pitch slider saved", await page.evaluate(() => window.__padi.state.voicePitch === 120));
  // synthetic "speech": loud bursts with gaps -> mouth must follow amplitude
  const mouthSamples = await page.evaluate(async () => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    const sr = ctx.sampleRate, buf = ctx.createBuffer(1, sr * 2, sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const t = i / sr, burst = (t % 0.5) < 0.28;
      ch[i] = burst ? Math.sin(2 * Math.PI * 180 * t) * 0.55 : 0;
    }
    window.__padi.playRepeatWithBuffer(buf);
    const samples = [];
    for (let k = 0; k < 22; k++) {
      await new Promise(r => setTimeout(r, 90));
      samples.push(window.__padi.pet.mouthAmount());
    }
    return samples;
  });
  const mouthMax = Math.max(...mouthSamples), mouthMin = Math.min(...mouthSamples.slice(4));
  ok("lip-sync mouth opens on loud bursts (max " + mouthMax.toFixed(2) + ")", mouthMax > 0.35,
     JSON.stringify(mouthSamples.map(x=>x.toFixed(2))));
  ok("lip-sync mouth varies with amplitude", mouthMax - mouthMin > 0.25,
     "max=" + mouthMax.toFixed(2) + " min=" + mouthMin.toFixed(2));
  ok("replay button shown after take", await page.evaluate(() =>
    !document.getElementById("btnReplay").hidden));
  await page.evaluate(() => document.getElementById("voiceCard").scrollIntoView());
  await sleep(350);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-voice.png") });
  await sleep(1600);

  // Day 2 animation: walking, squash springs, movement modes, floor tap
  await page.evaluate(() => { window.scrollTo(0, 0); window.__padi.pet.setMovement("wander"); });
  const walkStart = await page.evaluate(() => window.__padi.pet.position());
  const walkTargetX = walkStart.x > 0 ? -2.2 : 2.2;
  await page.evaluate((tx) => window.__padi.pet.walkTo(tx, 0.7), walkTargetX);
  await sleep(1500);
  const walkMid = await page.evaluate(() => ({
    pos: window.__padi.pet.position(), walking: window.__padi.pet.isWalking(),
    action: window.__padi.pet.currentAction(),
    legSwing: Math.abs(window.__padi.pet.legs[0].rotation.x) +
              Math.abs(window.__padi.pet.legs[1].rotation.x)
  }));
  ok("walkTo moves Padi across room",
     Math.abs(walkMid.pos.x - walkTargetX) < Math.abs(walkStart.x - walkTargetX) - 0.4,
     JSON.stringify({ walkStart, walkMid }));
  ok("walking state + leg swing", walkMid.walking && walkMid.action === "walk",
     JSON.stringify(walkMid));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-walk.png") });
  // arrival: reaches target then stops
  let arrived = false;
  for (let i = 0; i < 14 && !arrived; i++) {
    await sleep(500);
    arrived = await page.evaluate((tx) => {
      const p = window.__padi.pet.position();
      return Math.hypot(p.x - tx, p.z - 0.7) < 0.35 && !window.__padi.pet.isWalking();
    }, walkTargetX);
  }
  ok("walk arrives and settles", arrived);
  // squash spring: jump landing squashes below 1 then recovers; ears flop
  const squashSamples = await page.evaluate(async () => {
    window.__padi.pet.play("jump");
    const out = [];
    for (let k = 0; k < 26; k++) {
      await new Promise(r => setTimeout(r, 70));
      out.push({ s: window.__padi.pet.squashAmount(), e: window.__padi.pet.earFlop(),
                 w: window.__padi.pet.actionWeight });
    }
    return out;
  });
  const squashMin = Math.min(...squashSamples.map(x => x.s));
  const squashMax = Math.max(...squashSamples.map(x => x.s));
  ok("squash-stretch spring deforms (min " + squashMin.toFixed(2) +
     " max " + squashMax.toFixed(2) + ")",
     squashMin < 0.94 && squashMax > 1.03, JSON.stringify(squashSamples.map(x=>x.s.toFixed(2))));
  ok("ears flop with secondary motion",
     Math.max(...squashSamples.map(x => x.e)) > 0.08,
     JSON.stringify(squashSamples.map(x=>x.e.toFixed(2))));
  ok("action blend weight ramps (no snap)",
     squashSamples.some(x => x.w > 0.05 && x.w < 0.95),
     JSON.stringify(squashSamples.map(x=>x.w.toFixed(2))));
  // movement modes via Style chips + persistence
  await page.click('[data-panel="style"]');
  await sleep(250);
  ok("3 movement chips with svg icons", await page.evaluate(() =>
    document.querySelectorAll("#movementRow .chip").length === 3 &&
    document.querySelectorAll("#movementRow .chip svg").length === 3));
  await page.evaluate(() => document.querySelector('[data-movement="zoomies"]').click());
  await sleep(900);
  ok("zoomies selected, persisted, moving fast", await page.evaluate(() =>
    window.__padi.state.movement === "zoomies" &&
    JSON.parse(localStorage.getItem("padi-v1")).movement === "zoomies" &&
    window.__padi.pet.movement === "zoomies"));
  await page.evaluate(() => document.getElementById("panel-style").scrollIntoView());
  await sleep(350);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-movement.png") });
  await page.evaluate(() => document.querySelector('[data-movement="stay"]').click());
  await sleep(400);
  const stayPos = await page.evaluate(() => window.__padi.pet.position());
  await sleep(1600);
  ok("stay put holds position", await page.evaluate((p0) => {
    const p = window.__padi.pet.position();
    return Math.hypot(p.x - p0.x, p.z - p0.z) < 0.05 && !window.__padi.pet.isWalking();
  }, stayPos));
  // chat walk command + Walk button
  await page.evaluate(() => window.__padi.pet.setMovement("wander"));
  await page.click('[data-panel="chat"]');
  await sleep(500);
  await page.type("#chatInput", "walk around");
  await page.click("#chatForm .send");
  await sleep(800);
  ok("chat walk command walks", await page.evaluate(() =>
    window.__padi.pet.isWalking() || window.__padi.pet.target !== null));
  ok("walk button in action bar", await page.evaluate(() =>
    !!document.querySelector('[data-action="walk"] svg')));
  // floor tap walks there (tap low-left of stage, away from pet)
  await page.click('[data-panel="chat"]'); // close sheet, full stage back
  await sleep(800);
  const stageBox = await (await page.$("#petCanvas")).boundingBox();
  await page.touchscreen.tap(stageBox.x + stageBox.width * 0.14,
                             stageBox.y + stageBox.height * 0.74);
  await sleep(500);
  ok("floor tap sets walk target", await page.evaluate(() =>
    window.__padi.pet.target !== null || window.__padi.pet.isWalking()));

  // Day 3 faces: picker, blended rig, chat faces, mood baseline
  await page.click('[data-panel="tricks"]');
  await sleep(250);
  ok("12 face buttons with svg icons", await page.evaluate(() =>
    document.querySelectorAll(".face-btn").length === 12 &&
    document.querySelectorAll(".face-btn svg").length === 12));
  await page.evaluate(() => { window.__padi.state.xp = 0; }); // no level-up face override mid-test
  await page.evaluate(() => document.querySelector('[data-face="surprised"]').click());
  await sleep(850);
  const surprised = await page.evaluate(() => ({
    expr: window.__padi.pet.expression(),
    params: window.__padi.pet.faceParams(),
    pill: document.getElementById("emotionPill").innerText,
    mark: window.__padi.pet.markBang.visible,
    mouthO: window.__padi.pet.mouthO.visible,
    selected: document.querySelector('[data-face="surprised"]').classList.contains("selected")
  }));
  ok("surprised face: wide eyes, O mouth, brows up, bang mark",
     surprised.expr === "surprised" && surprised.params.browY > 0.8 &&
     surprised.params.mouthRound > 0.8 && surprised.params.eyeOpen > 1.2 &&
     surprised.mark && surprised.mouthO, JSON.stringify(surprised));
  ok("emotion pill + selected card update",
     /Surprised/.test(surprised.pill) && surprised.selected, surprised.pill);
  await page.evaluate(() => document.querySelector('[data-face="love"]').click());
  await sleep(1100);
  const love = await page.evaluate(() => ({
    expr: window.__padi.pet.expression(),
    params: window.__padi.pet.faceParams(),
    hearts: window.__padi.pet.hearts.visible,
    heartPupil: window.__padi.pet.heartPupils[0].visible
  }));
  ok("love face: heart eyes, blush, floating hearts",
     love.expr === "love" && love.params.heartEyes > 0.8 &&
     love.params.cheek > 0.9 && love.hearts && love.heartPupil,
     JSON.stringify(love));
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(400);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-faces.png") });
  // expressions melt, never snap: sad -> joyful passes through middle
  const melt = await page.evaluate(async () => {
    const pet = window.__padi.pet;
    pet.setExpression("sad", 5);
    await new Promise(r => setTimeout(r, 900));
    const sadCurve = pet.faceParams().mouthCurve;
    pet.setExpression("joyful", 5);
    await new Promise(r => setTimeout(r, 130));
    const midCurve = pet.faceParams().mouthCurve;
    await new Promise(r => setTimeout(r, 900));
    return { sadCurve, midCurve, joyCurve: pet.faceParams().mouthCurve,
             happyEyes: pet.faceParams().happyEyes };
  });
  ok("expressions blend through middle (no snap)",
     melt.sadCurve < -0.8 && melt.midCurve > melt.sadCurve &&
     melt.midCurve < 0.9 && melt.joyCurve > 0.9 && melt.happyEyes > 0.8,
     JSON.stringify(melt));
  // playful wink asymmetry + tongue
  await page.evaluate(() => window.__padi.pet.setExpression("playful", 5));
  await sleep(850);
  ok("playful wink + tongue out", await page.evaluate(() => {
    const pet = window.__padi.pet;
    return pet.eyes[1].scale.y < pet.eyes[0].scale.y * 0.45 &&
      pet.tongue.visible && pet.faceParams().wink > 0.85;
  }));
  // chat asks for a face
  await page.click('[data-panel="chat"]');
  await sleep(800);
  await page.type("#chatInput", "be grumpy");
  await page.click("#chatForm .send");
  await sleep(850);
  const grumpy = await page.evaluate(() => ({
    expr: window.__padi.pet.expression(),
    params: window.__padi.pet.faceParams(),
    vein: window.__padi.pet.vein.visible
  }));
  ok("chat grumpy face: brows down + anger vein",
     grumpy.expr === "grumpy" && grumpy.params.browTilt < -0.8 && grumpy.vein,
     JSON.stringify(grumpy));
  // action reaction face + melt back to mood baseline
  ok("belly poke = love face", await page.evaluate(() => {
    window.__padi.pet.play("pokeBelly");
    return window.__padi.pet.expression() === "love";
  }));
  await page.evaluate(() => {
    /* meters agree with the mood so the 60s decay tick cannot flip it */
    window.__padi.state.meters = { hunger: 30, happiness: 20, energy: 30 };
    window.__padi.pet.setMood("low");
    window.__padi.pet.setExpression("joyful", 0.3);
  });
  await sleep(1000);
  ok("transient face melts back to mood baseline (low = sad)",
     await page.evaluate(() => window.__padi.pet.expression() === "sad"));
  await page.evaluate(() => {
    window.__padi.state.meters = { hunger: 60, happiness: 60, energy: 60 };
    window.__padi.pet.setMood("good");
  });
  await sleep(300);
  ok("good mood baseline is content",
     await page.evaluate(() => window.__padi.pet.expression() === "content"));


  // Day 4 mini-games: hub, difficulty, all three games played for real
  // (chat sheet is still open from the grumpy-face ask)
  await sleep(200);
  await page.type("#chatInput", "play a game");
  await page.click("#chatForm .send");
  await sleep(900);
  ok("chat 'play a game' opens games hub", await page.evaluate(() =>
    !document.getElementById("panel-games").hidden &&
    !document.getElementById("gamesHub").hidden));
  ok("3 game cards + 3 difficulty chips, all svg", await page.evaluate(() =>
    document.querySelectorAll(".game-card").length === 3 &&
    document.querySelectorAll(".game-card .game-ico svg").length === 3 &&
    document.querySelectorAll("#difficultyRow .chip").length === 3 &&
    !!document.querySelector("#btnGames svg")));
  await page.evaluate(() => document.getElementById("panel-games").scrollIntoView());
  await sleep(350);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-games.png") });
  await page.evaluate(() => document.querySelector('[data-difficulty="hard"]').click());
  await sleep(200);
  ok("difficulty persists", await page.evaluate(() =>
    window.__padi.state.games.difficulty === "hard" &&
    JSON.parse(localStorage.getItem("padi-v1")).games.difficulty === "hard"));
  await page.evaluate(() => document.querySelector('[data-difficulty="normal"]').click());
  await sleep(200);

  // Memory Match: flip a real pair, then clear the board
  const coinsBeforeGames = await page.evaluate(() => window.__padi.state.coins);
  await page.evaluate(() => document.querySelector('[data-game="memory"]').click());
  await sleep(400);
  ok("memory board 16 cards (normal)", await page.evaluate(() =>
    document.querySelectorAll(".mem-card").length === 16 &&
    document.querySelectorAll(".mem-card svg").length === 32));
  const memPairs = await page.evaluate(() => {
    const cards = window.__padi.games.snapshot().memory.cards;
    const byFace = {};
    cards.forEach((c, i) => (byFace[c.face] = byFace[c.face] || []).push(i));
    return Object.values(byFace);
  });
  await page.evaluate((pair) => {
    document.querySelector('[data-card="' + pair[0] + '"]').click();
  }, memPairs[0]);
  await sleep(250);
  await page.evaluate((pair) => {
    document.querySelector('[data-card="' + pair[1] + '"]').click();
  }, memPairs[0]);
  await sleep(450);
  ok("memory pair matches", await page.evaluate(() =>
    window.__padi.games.snapshot().memory.matchedPairs === 1 &&
    document.querySelectorAll(".mem-card.matched").length === 2));
  await page.evaluate(() => document.getElementById("panel-games").scrollIntoView());
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-memory.png") });
  for (const pair of memPairs.slice(1)) {
    await page.evaluate((pr) => {
      document.querySelector('[data-card="' + pr[0] + '"]').click();
      document.querySelector('[data-card="' + pr[1] + '"]').click();
    }, pair);
    await sleep(160);
  }
  await sleep(600);
  const memDone = await page.evaluate(() => ({
    snap: window.__padi.games.snapshot(),
    resultShown: !document.getElementById("gameResult").hidden,
    resultText: document.getElementById("gameResult").innerText,
    coins: window.__padi.state.coins
  }));
  ok("memory win pays coins + records best", memDone.snap.memory.over &&
     memDone.resultShown && /coins/.test(memDone.resultText) &&
     memDone.coins > coinsBeforeGames && memDone.snap.records.best.memory > 0 &&
     memDone.snap.records.wins >= 1, JSON.stringify(memDone));

  // Padi Says: repeat round 1, fail round 2 on purpose
  await page.evaluate(() => document.getElementById("btnResultHub").click());
  await sleep(300);
  await page.evaluate(() => document.querySelector('[data-game="says"]').click());
  await sleep(300);
  ok("says pads render with icons", await page.evaluate(() =>
    document.querySelectorAll(".says-pad").length === 4 &&
    document.querySelectorAll(".says-pad svg").length === 4));
  await page.evaluate(() => document.getElementById("btnSaysStart").click());
  let saysPhase = "";
  for (let i = 0; i < 20 && saysPhase !== "input"; i++) {
    await sleep(300);
    saysPhase = await page.evaluate(() => window.__padi.games.snapshot().says.phase);
  }
  ok("says shows then accepts input", saysPhase === "input", saysPhase);
  const seq1 = await page.evaluate(() => window.__padi.games.snapshot().says.sequence);
  await page.evaluate((pad) => window.__padi.games.tapPad(pad), seq1[0]);
  let round2Input = false;
  for (let i = 0; i < 24 && !round2Input; i++) {
    await sleep(300);
    round2Input = await page.evaluate(() => {
      const s = window.__padi.games.snapshot().says;
      return s.round === 2 && s.phase === "input";
    });
  }
  ok("says round grows to 2", round2Input);
  const seq2 = await page.evaluate(() => window.__padi.games.snapshot().says.sequence);
  await page.evaluate((pad) => window.__padi.games.tapPad(pad), (seq2[0] + 1) % 4);
  await sleep(1900);
  const saysDone = await page.evaluate(() => ({
    snap: window.__padi.games.snapshot(),
    resultShown: !document.getElementById("gameResult").hidden,
    resultText: document.getElementById("gameResult").innerText
  }));
  ok("says wrong tap ends + records score 1", saysDone.snap.says.over &&
     saysDone.resultShown && /1 round/.test(saysDone.resultText) &&
     saysDone.snap.records.best.says >= 1, JSON.stringify(saysDone));

  // Treat Catch: real falling treats, basket tracking, finish + reward
  await page.evaluate(() => document.getElementById("btnResultHub").click());
  await sleep(300);
  await page.evaluate(() => document.querySelector('[data-game="catch"]').click());
  await sleep(300);
  await page.evaluate(() => document.getElementById("btnCatchStart").click());
  await page.evaluate(() => {
    window.__catchTracker = setInterval(() => {
      const snap = window.__padi.games.snapshot();
      if (snap.catch && snap.catch.itemsList.length) {
        const treats = snap.catch.itemsList.filter(i => i.kind !== "chilli");
        if (treats.length) {
          const lowest = treats.reduce((a, b) => b.y > a.y ? b : a);
          window.__padi.games.setCatchTarget(lowest.x);
        }
      }
    }, 80);
  });
  let catchMid = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    catchMid = await page.evaluate(() => window.__padi.games.snapshot().catch);
    if (catchMid && catchMid.caught >= 2) break;
  }
  ok("catch treats fall and basket catches some",
     catchMid && catchMid.caught > 0 && catchMid.score > 0,
     JSON.stringify(catchMid));
  const catchPixels = await page.evaluate(() => {
    const c = document.getElementById("catchCanvas");
    const t = document.createElement("canvas"); t.width = 80; t.height = 70;
    const g = t.getContext("2d"); g.drawImage(c, 0, 0, 80, 70);
    const d = g.getImageData(0, 0, 80, 70).data, colours = new Set();
    for (let i = 0; i < d.length; i += 16) colours.add(d[i] + "," + d[i+1] + "," + d[i+2]);
    return colours.size;
  });
  ok("catch canvas renders rich scene (" + catchPixels + " colours)", catchPixels > 25);
  await page.evaluate(() => document.getElementById("panel-games").scrollIntoView());
  await sleep(250);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-catch.png") });
  await page.evaluate(() => {
    clearInterval(window.__catchTracker);
    window.__padi.games.debugCatchClock(0.2);
  });
  await sleep(900);
  const catchDone = await page.evaluate(() => ({
    snap: window.__padi.games.snapshot(),
    resultShown: !document.getElementById("gameResult").hidden,
    resultText: document.getElementById("gameResult").innerText,
    persisted: JSON.parse(localStorage.getItem("padi-v1")).games
  }));
  ok("catch finish records + persists record", catchDone.snap.catch.over &&
     catchDone.resultShown && /coins/.test(catchDone.resultText) &&
     catchDone.snap.records.played >= 3 &&
     catchDone.persisted.played === catchDone.snap.records.played &&
     catchDone.persisted.best.catch >= catchDone.snap.catch.score,
     JSON.stringify(catchDone));
  await page.evaluate(() => document.getElementById("btnResultHub").click());
  await sleep(300);
  ok("hub shows updated record", await page.evaluate(() =>
    /wins/.test(document.getElementById("gamesStats").innerText) &&
    /Best:/.test(document.getElementById("gameGrid").innerText)));

  // Day 5 chat brain: memory card, Pidgin teacher, riddle, follow-ups
  await page.click('[data-panel="chat"]');
  await sleep(250);
  ok("memory card + teach starters + svg icons", await page.evaluate(() =>
    !!document.querySelector("#memoryCard") &&
    document.querySelectorAll("#teachRow .teach").length === 6 &&
    !!document.querySelector("#memoryCard h3 svg") &&
    !!document.querySelector("#btnMemoryAsk svg")));
  await page.type("#chatInput", "my favourite food is jollof rice");
  await page.click("#chatForm .send");
  await sleep(400);
  ok("chat teaches favourite food, persisted", await page.evaluate(() =>
    window.__padi.state.memory.favouriteFood === "jollof rice" &&
    JSON.parse(localStorage.getItem("padi-v1")).memory.favouriteFood === "jollof rice"));
  ok("memory card shows fact with forget button", await page.evaluate(() =>
    /jollof rice/.test(document.getElementById("memoryList").innerText) &&
    !!document.querySelector('[data-memory-key="favouriteFood"] .forget svg') &&
    /facts/.test(document.getElementById("memoryCount").innerText)));
  await page.type("#chatInput", "I live in Lagos");
  await page.click("#chatForm .send");
  await sleep(400);
  await page.type("#chatInput", "what do you remember about me");
  await page.click("#chatForm .send");
  await sleep(400);
  ok("recall summary in chat log", await page.evaluate(() => {
    const msgs = document.querySelectorAll("#chatLog .msg.pet");
    const last = msgs[msgs.length - 1].innerText;
    return /jollof rice/.test(last) && /Lagos/.test(last);
  }));
  await page.evaluate(() => document.getElementById("memoryCard").scrollIntoView());
  await sleep(350);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-memory-brain.png") });
  // teach starter prefills the input
  await page.evaluate(() => document.querySelectorAll("#teachRow .teach")[0].click());
  ok("teach starter prefills chat input", await page.evaluate(() =>
    document.getElementById("chatInput").value === "My favourite food is "));
  await page.evaluate(() => { document.getElementById("chatInput").value = ""; });
  // delete one fact from the card
  await page.evaluate(() =>
    document.querySelector('[data-memory-key="city"] .forget').click());
  await sleep(300);
  ok("forget button removes one fact", await page.evaluate(() =>
    !window.__padi.state.memory.city &&
    window.__padi.state.memory.favouriteFood === "jollof rice" &&
    !document.querySelector('[data-memory-key="city"]')));
  // Pidgin auto-detect: toggle is OFF, reply still Pidgin
  await page.evaluate(() => {
    window.__padi.state.pidgin = false;
    document.getElementById("pidginToggle").checked = false;
  });
  await page.type("#chatInput", "wetin dey happen");
  await page.click("#chatForm .send");
  await sleep(400);
  ok("yarn pidgin, answer pidgin (toggle off)", await page.evaluate(() => {
    const msgs = document.querySelectorAll("#chatLog .msg.pet");
    return /dey|body/.test(msgs[msgs.length - 1].innerText) &&
      window.__padi.state.pidgin === false;
  }));
  // Pidgin lesson + "another one" follow-up gives a different phrase
  await page.type("#chatInput", "teach me pidgin");
  await page.click("#chatForm .send");
  await sleep(400);
  const lesson1 = await page.evaluate(() => {
    const msgs = document.querySelectorAll("#chatLog .msg.pet");
    return msgs[msgs.length - 1].innerText;
  });
  await page.type("#chatInput", "another one");
  await page.click("#chatForm .send");
  await sleep(400);
  const lesson2 = await page.evaluate(() => {
    const msgs = document.querySelectorAll("#chatLog .msg.pet");
    return msgs[msgs.length - 1].innerText;
  });
  ok("pidgin lesson + another one differs",
     /Pidgin lesson/.test(lesson1) && /Pidgin lesson/.test(lesson2) &&
     lesson1 !== lesson2, lesson1 + " || " + lesson2);
  // two-step riddle solved through chat
  await page.type("#chatInput", "tell me a riddle");
  await page.click("#chatForm .send");
  await sleep(400);
  const riddleKey = await page.evaluate(() =>
    window.__padi.state.chatPending && window.__padi.state.chatPending.keys[0]);
  ok("riddle holds pending answer", !!riddleKey, String(riddleKey));
  await page.type("#chatInput", riddleKey);
  await page.click("#chatForm .send");
  await sleep(400);
  ok("riddle guess correct + pending cleared", await page.evaluate(() => {
    const msgs = document.querySelectorAll("#chatLog .msg.pet");
    return /Correct/.test(msgs[msgs.length - 1].innerText) &&
      window.__padi.state.chatPending === null;
  }));
  // forget everything from the card
  await page.evaluate(() => document.getElementById("btnMemoryClear").click());
  await sleep(300);
  ok("forget everything clears card + state", await page.evaluate(() =>
    Object.keys(window.__padi.state.memory).length === 1 &&
    document.querySelectorAll("#memoryList .memory-item").length === 0 &&
    !document.getElementById("memoryEmpty").hidden));


  // ---- Day 6 shop: preview, buy, combos, tint, looks, rooms, chat ----
  await page.evaluate(() => {
    window.__padi.state.coins = 900;
    window.__padi.state.level = 5;
    window.__padi.shop.renderShop();
  });
  await page.click('[data-panel="style"]');
  await sleep(300);
  ok("shop lists 29 pieces", await page.evaluate(() =>
    document.querySelectorAll(".shop-item").length === 29));
  ok("deal banner shows", await page.evaluate(() =>
    !document.getElementById("dealBanner").hidden &&
    /Today's deal/.test(document.getElementById("dealBanner").innerText)));
  await page.evaluate(() => document.querySelector('[data-shop-cat="hat"]').click());
  await sleep(200);
  ok("hat category filters to 9", await page.evaluate(() =>
    document.querySelectorAll(".shop-item").length === 9));
  await page.evaluate(() => document.querySelector('[data-shop-cat="all"]').click());
  await sleep(200);
  // try on the crown (unowned): visible on pet, not owned, banner up
  await page.evaluate(() => document.querySelector('[data-shop-item="crown"]').click());
  await sleep(400);
  ok("try-on previews without owning", await page.evaluate(() =>
    window.__padi.pet.outfits.crown.visible &&
    !window.__padi.shop.api.isOwned(window.__padi.state.shop, "crown") &&
    !document.getElementById("previewBanner").hidden &&
    window.__padi.shop.previewId() === "crown"));
  const coinsBefore = await page.evaluate(() => window.__padi.state.coins);
  const crownPrice = await page.evaluate(() =>
    window.__padi.shop.api.priceFor(window.__padi.shop.api.itemById("crown"),
      new Date().toDateString()));
  await page.evaluate(() => document.getElementById("btnPreviewBuy").click());
  await sleep(400);
  ok("buy crown: paid deal-aware price, owned + worn", await page.evaluate((before, price) =>
    window.__padi.state.coins === before - price &&
    window.__padi.shop.api.isOwned(window.__padi.state.shop, "crown") &&
    window.__padi.state.shop.equipped.hat === "crown" &&
    window.__padi.pet.outfits.crown.visible &&
    document.getElementById("previewBanner").hidden, coinsBefore, crownPrice));
  // combo: cap replaces crown in hat slot, glasses + chain stay on
  await page.evaluate(() => document.querySelector('[data-shop-item="cap"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-item="glasses"]').click());
  await sleep(400);
  ok("slots combine (cap+glasses+chain)", await page.evaluate(() =>
    window.__padi.pet.outfits.cap.visible && window.__padi.pet.outfits.glasses.visible &&
    window.__padi.pet.outfits.chain.visible && !window.__padi.pet.outfits.crown.visible));
  ok("wearing label lists pieces", await page.evaluate(() =>
    /Cap/.test(document.getElementById("wearingLabel").innerText)));
  // tint
  await page.evaluate(() => document.querySelector('[data-tint="sky"]').click());
  await sleep(200);
  ok("accessory tint applies", await page.evaluate(() =>
    window.__padi.state.shop.tint === "sky" && window.__padi.pet.tintHex === "#3a9bd5"));
  // royal look: buy the rest (medal + cape), crown already owned
  await page.evaluate(() => {
    const card = document.querySelector('[data-look="royal"]');
    card.querySelectorAll("button")[1].click();
  });
  await sleep(500);
  ok("royal look bought + worn", await page.evaluate(() =>
    window.__padi.state.shop.equipped.hat === "crown" &&
    window.__padi.state.shop.equipped.neck === "medal" &&
    window.__padi.state.shop.equipped.body === "cape" &&
    window.__padi.pet.outfits.cape.visible && window.__padi.pet.outfits.medal.visible &&
    window.__padi.state.shop.tint === "berry"));
  // beach room: preview then buy
  await page.evaluate(() => document.querySelector('[data-shop-cat="room"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-item="beach"]').click());
  await sleep(400);
  ok("room try-on previews beach", await page.evaluate(() =>
    window.__padi.pet.roomName === "beach" && window.__padi.pet.beach.visible &&
    window.__padi.state.shop.room !== "beach"));
  await page.evaluate(() => document.getElementById("btnPreviewBuy").click());
  await sleep(500);
  ok("beach bought + moved in", await page.evaluate(() =>
    window.__padi.state.shop.room === "beach" && window.__padi.pet.roomName === "beach"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(600);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-look.png") });
  await page.evaluate(() => document.getElementById("panel-style").scrollIntoView());
  await sleep(400);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-shop.png") });
  // gates: no coins, then level
  await page.evaluate(() => { window.__padi.state.coins = 0; window.__padi.shop.renderShop(); });
  await page.evaluate(() => document.querySelector('[data-shop-cat="body"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-item="wings"]').click());
  await page.evaluate(() => document.getElementById("btnPreviewBuy").click());
  await sleep(300);
  ok("no-coins buy refused with toast", await page.evaluate(() =>
    !window.__padi.shop.api.isOwned(window.__padi.state.shop, "wings") &&
    /Not enough coins/.test(document.getElementById("toast").innerText)));
  await page.evaluate(() => {
    window.__padi.state.coins = 900; window.__padi.state.level = 1;
    window.__padi.shop.renderShop();
  });
  await page.evaluate(() => document.querySelector('[data-shop-cat="hat"]').click());
  await page.evaluate(() => document.querySelector('[data-shop-item="halo"]').click());
  await page.evaluate(() => document.getElementById("btnPreviewBuy").click());
  await sleep(300);
  ok("level gate refused with toast", await page.evaluate(() =>
    !window.__padi.shop.api.isOwned(window.__padi.state.shop, "halo") &&
    /level 4/.test(document.getElementById("toast").innerText)));
  await page.evaluate(() => document.getElementById("btnPreviewOff").click());
  await sleep(300);
  ok("take-off preview restores outfit", await page.evaluate(() =>
    !window.__padi.pet.outfits.halo.visible && window.__padi.pet.outfits.crown.visible));
  // chat dressing
  await page.click('[data-panel="chat"]');
  await sleep(500);
  await page.type("#chatInput", "wear the scarf");
  await page.click("#chatForm .send");
  await sleep(400);
  ok("chat wear scarf (neck slot swap)", await page.evaluate(() =>
    window.__padi.state.shop.equipped.neck === "scarf" &&
    window.__padi.pet.outfits.scarf.visible));
  const wearingReply = await page.evaluate(() =>
    window.__padi.handleChat("what are you wearing", true).text);
  ok("chat wearing answer", /Crown/.test(wearingReply) && /Scarf/.test(wearingReply),
     wearingReply);
  await page.evaluate(() => window.__padi.handleChat("take everything off", true));
  await sleep(300);
  ok("chat undress clears slots", await page.evaluate(() =>
    window.__padi.shop.api.equippedItems(window.__padi.state.shop).length === 0 &&
    !window.__padi.pet.outfits.crown.visible));
  const shopReply = await page.evaluate(() =>
    window.__padi.handleChat("open the shop", true).text);
  ok("chat opens shop panel", await page.evaluate(() =>
    !document.getElementById("panel-style").hidden));
  ok("shop persisted to localStorage", await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("padi-v1"));
    return saved.shop && saved.shop.owned.includes("crown") &&
      saved.shop.owned.includes("beach") && saved.shop.room === "beach";
  }));

  // Day 7 sing-along studio
  await page.evaluate(() => { window.__padi.state.level = 3; });
  await page.click('[data-panel="music"]');
  await sleep(300);
  ok("music panel opens", await page.evaluate(() =>
    !document.getElementById("panel-music").hidden));
  ok("six songs six dances five voices four backings", await page.evaluate(() =>
    document.querySelectorAll("#songGrid .song-card").length === 6 &&
    document.querySelectorAll("#danceGrid .song-card").length === 6 &&
    document.querySelectorAll("#singVoiceGrid .voice-style").length === 5 &&
    document.querySelectorAll("#backingGrid .voice-style").length === 4 &&
    document.querySelectorAll("#modeRow .chip").length === 3));
  await page.evaluate(() => document.getElementById("panel-music").scrollIntoView());
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-music.png") });
  await page.evaluate(() => document.querySelector('[data-song="bounce"]').click());
  await page.evaluate(() => document.querySelector('[data-dance="spincycle"]').click());
  await page.evaluate(() => document.querySelector('[data-mode="sing"]').click());
  await page.evaluate(() => {
    const slider = document.getElementById("tempoSlider");
    slider.value = 125;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
  ok("song dance mode tempo selected", await page.evaluate(() => {
    const m = window.__padi.state.music;
    return m.song === "bounce" && m.dance === "spincycle" &&
      m.mode === "sing" && m.tempo === 125;
  }));
  const coinsBeforeShow = await page.evaluate(() => window.__padi.state.coins);
  await page.evaluate(() => document.getElementById("btnPerform").click());
  await sleep(600);
  ok("performance running with karaoke", await page.evaluate(() => {
    const snap = window.__padi.music.snapshot();
    return !!snap && snap.song === "bounce" && snap.mode === "sing" &&
      !document.getElementById("nowPlaying").hidden &&
      document.querySelectorAll("#karaoke .k-line").length === 6 &&
      window.__padi.pet.currentAction() === "sing" &&
      window.__padi.pet.mic.visible;
  }));
  // wait for the count-in to finish and a lyric line to light up
  await page.waitForFunction(() =>
    window.__padi.music.snapshot() &&
    window.__padi.music.snapshot().beat > 0.5, { timeout: 8000 });
  ok("karaoke line highlighted + lyric strip", await page.evaluate(() =>
    !!document.querySelector("#karaoke .k-line.current") &&
    !document.getElementById("lyricStrip").hidden &&
    document.getElementById("lyricStrip").textContent.length > 3));
  // tap on the beat: wait for a beat boundary, then tap
  for (let tries = 0; tries < 60; tries++) {
    const frac = await page.evaluate(() => {
      const b = window.__padi.music.snapshot().beat;
      return b - Math.floor(b);
    });
    if (frac < 0.09 || frac > 0.93) break;
    await sleep(25);
  }
  await page.evaluate(() => window.__padi.music.tapBeat());
  await sleep(120);
  ok("tap on beat registers a hit", await page.evaluate(() => {
    const snap = window.__padi.music.snapshot();
    return snap.taps >= 1 && snap.hits >= 1 && snap.combo >= 1;
  }));
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(250);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-performance.png") });
  // pause freezes the beat, resume continues
  await page.evaluate(() => document.getElementById("btnPerfPause").click());
  await sleep(250);
  const beatPaused1 = await page.evaluate(() => window.__padi.music.snapshot().beat);
  await sleep(500);
  const beatPaused2 = await page.evaluate(() => window.__padi.music.snapshot().beat);
  ok("pause freezes performance", Math.abs(beatPaused2 - beatPaused1) < 0.05,
    beatPaused1 + " -> " + beatPaused2);
  await page.evaluate(() => document.getElementById("btnPerfPause").click());
  // let the song finish for real: reward + record must land
  await page.waitForFunction(() => window.__padi.music.snapshot() === null,
    { timeout: 25000 });
  ok("song completes with coins + record", await page.evaluate((before) => {
    const st = window.__padi.state;
    return st.coins > before && st.music.performances >= 1 &&
      st.music.songsSung >= 1 && st.music.plays.bounce >= 1 &&
      document.getElementById("nowPlaying").hidden;
  }, coinsBeforeShow));
  // chat starts and stops a song
  const singReply = await page.evaluate(() =>
    window.__padi.handleChat("sing the lullaby", true).text);
  await sleep(400);
  ok("chat sing lullaby performs", await page.evaluate(() => {
    const snap = window.__padi.music.snapshot();
    return !!snap && snap.song === "moonlight" &&
      window.__padi.pet.currentAction() === "sing";
  }), singReply);
  await page.evaluate(() => window.__padi.handleChat("stop the music", true));
  await sleep(300);
  ok("chat stop music stops show", await page.evaluate(() =>
    window.__padi.music.snapshot() === null));
  // chat dance-only with move labels
  await page.evaluate(() => window.__padi.handleChat("dance the spin cycle", true));
  await page.waitForFunction(() =>
    window.__padi.music.snapshot() &&
    window.__padi.music.snapshot().beat > 0.3, { timeout: 9000 });
  ok("chat dance performs with move label", await page.evaluate(() => {
    const snap = window.__padi.music.snapshot();
    return !!snap && snap.mode === "dance" && snap.dance === "spincycle" &&
      window.__padi.pet.currentAction() === "dance" &&
      document.getElementById("danceMoveLine").textContent.length > 2;
  }));
  await page.evaluate(() => window.__padi.music.stop({ silent: true }));
  await sleep(300);
  // level gate on champion anthem
  await page.evaluate(() => {
    window.__padi.state.level = 1;
    window.__padi.music.renderMusic();
    document.querySelector('[data-song="champion"]').click();
  });
  await sleep(250);
  ok("locked song refused with toast", await page.evaluate(() =>
    window.__padi.state.music.song !== "champion" &&
    /level 3/.test(document.getElementById("toast").innerText)));
  ok("music persisted to localStorage", await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("padi-v1"));
    return saved.music && saved.music.performances >= 1 &&
      saved.music.song === "moonlight";
  }));



  // Day 8 photo studio
  await page.click('[data-panel="photo"]');
  await sleep(450);
  ok("photo panel opens, canvas in viewfinder, transparent pet", await page.evaluate(() => {
    const snap = window.__padi.photo.snapshot();
    return !document.getElementById("panel-photo").hidden &&
      document.getElementById("petCanvas").parentElement.id === "vfPet" &&
      snap.open && snap.pet.transparent && !snap.pet.roomVisible;
  }));
  ok("studio catalogue counts", await page.evaluate(() =>
    document.querySelectorAll("#backdropRow .chip").length === 8 &&
    document.querySelectorAll("#poseRow .chip").length === 12 &&
    document.querySelectorAll("#frameRow .chip").length === 7 &&
    document.querySelectorAll("#filterRow .chip").length === 7 &&
    document.querySelectorAll("#stickerRow .chip").length === 6 &&
    document.querySelectorAll("#aspectRow .chip").length === 4 &&
    document.querySelectorAll("#timerRow .chip").length === 4));
  await page.evaluate(() => document.querySelector('[data-backdrop="sunset"]').click());
  await page.evaluate(() => document.querySelector('[data-pose="wave"]').click());
  await sleep(500);
  ok("sunset backdrop + wave pose", await page.evaluate(() =>
    window.__padi.state.photo.backdrop === "sunset" &&
    !document.getElementById("vfBackdrop").hidden &&
    window.__padi.pet.currentAction() === "wave"));
  await page.evaluate(() => { document.getElementById("panel-photo").scrollTop = 0; });
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-photo.png") });
  // drag Padi sideways, then centre him (grab the visible part of the
  // viewfinder — the sheet clips its lower half until scrolled)
  const vfBox = await page.evaluate(() => {
    const r = document.getElementById("viewfinder").getBoundingClientRect();
    const p = document.getElementById("panel-photo").getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height,
      grabY: Math.min(r.y + r.height / 2, p.bottom - 50) };
  });
  await page.mouse.move(vfBox.x + vfBox.w / 2, vfBox.grabY);
  await page.mouse.down();
  await page.mouse.move(vfBox.x + vfBox.w / 2 + 70, vfBox.grabY - 40, { steps: 8 });
  await page.mouse.up();
  await sleep(200);
  ok("drag moves placement", await page.evaluate(() => {
    const pl = window.__padi.state.photo.placement;
    return pl.x > 0.4 && pl.y > 0.2;
  }));
  await page.evaluate(() => document.getElementById("btnPhotoCentre").click());
  ok("centre resets placement", await page.evaluate(() => {
    const pl = window.__padi.state.photo.placement;
    return pl.x === 0 && pl.y === 0;
  }));
  // size, frame, filter, stickers, caption
  await page.evaluate(() => {
    const slider = document.getElementById("photoSize");
    slider.value = 125;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector('[data-frame="polaroid"]').click();
    document.querySelector('[data-filter="vivid"]').click();
    document.querySelector('[data-sticker="stars"]').click();
    const cap = document.getElementById("photoCaption");
    cap.value = "Me and my padi";
    cap.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await sleep(250);
  ok("size frame filter stickers caption applied", await page.evaluate(() => {
    const ph = window.__padi.state.photo;
    return ph.placement.scale === 1.25 && ph.frame === "polaroid" &&
      ph.filter === "vivid" && ph.stickers.includes("stars") &&
      ph.stickers.includes("hearts") &&
      document.getElementById("vfCaption").textContent === "Me and my padi" &&
      document.querySelectorAll("#vfStickers span").length >= 7;
  }));
  const coinsBeforePhoto = await page.evaluate(() => window.__padi.state.coins);
  await page.evaluate(() => window.__padi.photo.shoot({ instant: true, single: true }));
  await sleep(300);
  ok("shot lands in gallery with reward", await page.evaluate((before) => {
    const snap = window.__padi.photo.snapshot();
    const img = document.getElementById("photoResultImg");
    return snap.gallery === 1 && snap.settings.photos >= 1 &&
      window.__padi.state.coins >= before + 5 &&
      snap.settings.coinsEarned === 5 &&
      !document.getElementById("photoResult").hidden &&
      img.src.indexOf("data:image/png") === 0 && img.src.length > 30000;
  }, coinsBeforePhoto));
  const shotPixels = await page.evaluate(() => new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 90; c.height = 112;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, 90, 112);
      const d = g.getImageData(0, 0, 90, 112).data;
      const colours = new Set();
      for (let i = 0; i < d.length; i += 16)
        colours.add(d[i] + "," + d[i + 1] + "," + d[i + 2]);
      const corner = g.getImageData(2, 2, 1, 1).data;
      resolve({ colours: colours.size, w: img.naturalWidth, h: img.naturalHeight,
        cornerWhite: corner[0] > 240 && corner[1] > 240 && corner[2] > 240 });
    };
    img.src = document.getElementById("photoResultImg").src;
  }));
  ok("composite is rich 1024x1280 with polaroid corner",
    shotPixels.colours > 40 && shotPixels.w === 1024 && shotPixels.h === 1280 &&
    shotPixels.cornerWhite, JSON.stringify(shotPixels));
  await page.evaluate(() => document.getElementById("photoResult").scrollIntoView());
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-photo-result.png") });
  // burst of three
  await page.evaluate(() => {
    document.getElementById("photoBurst").click();
    document.querySelector('[data-frame="confetti"]').click();
  });
  await page.evaluate(() => window.__padi.photo.shoot({ instant: true }));
  await sleep(250);
  ok("burst adds three shots", await page.evaluate(() =>
    window.__padi.photo.snapshot().gallery === 4));
  await page.evaluate(() => document.getElementById("photoBurst").click());
  // live camera (fake device in the test browser)
  await page.evaluate(() => document.querySelector('[data-backdrop="camera"]').click());
  await page.waitForFunction(() => window.__padi.photo.snapshot().camera,
    { timeout: 8000 });
  await sleep(600);
  ok("live camera behind Padi", await page.evaluate(() => {
    const v = document.getElementById("photoVideo");
    return !v.hidden && v.videoWidth > 0 && v.classList.contains("mirrored") &&
      window.__padi.photo.snapshot().pet.transparent;
  }));
  await page.evaluate(() => document.getElementById("viewfinder").scrollIntoView());
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-photo-camera.png") });
  await page.evaluate(() => document.getElementById("btnCamFlip").click());
  await page.waitForFunction(() =>
    window.__padi.photo.snapshot().camera &&
    window.__padi.photo.snapshot().facing === "environment", { timeout: 8000 });
  ok("camera flips to back", true);
  await page.evaluate(() => window.__padi.photo.shoot({ instant: true, single: true }));
  ok("camera shot captured", await page.evaluate(() =>
    window.__padi.photo.snapshot().gallery === 5));
  // upload backdrop
  const uploadInput = await page.$("#photoUpload");
  await uploadInput.uploadFile(path.join(__dirname, "test-screenshot-home.png"));
  await page.waitForFunction(() =>
    window.__padi.state.photo.backdrop === "upload" &&
    !document.getElementById("photoUploadImg").hidden, { timeout: 8000 });
  ok("uploaded photo becomes backdrop, camera stopped", await page.evaluate(() =>
    !window.__padi.photo.snapshot().camera));
  // room backdrop brings the 3D room back
  await page.evaluate(() => document.querySelector('[data-backdrop="room"]').click());
  await sleep(350);
  ok("room backdrop restores room", await page.evaluate(() => {
    const pet = window.__padi.photo.snapshot().pet;
    return pet.roomVisible && !pet.transparent;
  }));
  // self timer counts down then shoots
  await page.evaluate(() => document.querySelector('[data-timer="3"]').click());
  const galleryBeforeTimer = await page.evaluate(() =>
    window.__padi.photo.snapshot().gallery);
  const timerShoot = page.evaluate(() => window.__padi.photo.shoot());
  await sleep(500);
  ok("timer countdown shows", await page.evaluate(() =>
    !document.getElementById("vfCount").hidden &&
    /^[123]$/.test(document.getElementById("vfCount").textContent)));
  await timerShoot;
  ok("timer shot lands", await page.evaluate((before) =>
    window.__padi.photo.snapshot().gallery === before + 1, galleryBeforeTimer));
  await page.evaluate(() => document.querySelector('[data-timer="0"]').click());
  // leaving the studio puts the canvas and room back
  await page.click('[data-panel="chat"]');
  await sleep(400);
  ok("exit restores stage canvas", await page.evaluate(() =>
    document.getElementById("petCanvas").parentElement.id === "stage" &&
    !window.__padi.photo.snapshot().open &&
    window.__padi.photo.snapshot().pet.roomVisible));
  // chat opens the studio posed
  const selfieReply = await page.evaluate(() =>
    window.__padi.handleChat("take a selfie", true).text);
  await sleep(600);
  ok("chat selfie opens studio", await page.evaluate(() =>
    !document.getElementById("panel-photo").hidden &&
    document.getElementById("petCanvas").parentElement.id === "vfPet"), selfieReply);
  await page.click('[data-panel="chat"]');
  await sleep(300);
  ok("photo settings persisted", await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("padi-v1"));
    return saved.photo && saved.photo.photos >= 6 &&
      saved.photo.frame === "confetti" && saved.photo.caption === "Me and my padi";
  }));


  // Day 9: routines + reminders
  await page.evaluate(() => { document.querySelector('[data-panel="day"]').click(); });
  await sleep(500);
  const dayUi = await page.evaluate(() => ({
    panel: !document.getElementById("panel-day").hidden,
    care: document.querySelectorAll("#careGrid .care-item").length,
    dots: document.querySelectorAll("#weekDots .week-dot").length,
    presets: document.querySelectorAll("#presetGrid .preset-card").length,
    templates: document.querySelectorAll("#templateRow .chip").length,
    sounds: document.querySelectorAll("#alarmSoundRow .chip").length,
    repeats: document.querySelectorAll("#remRepeatRow .chip").length,
    tabs: document.querySelectorAll(".tab").length
  }));
  ok("day panel: care grid, week dots, packs, templates, sounds",
    dayUi.panel && dayUi.care === 8 && dayUi.dots === 7 && dayUi.presets === 4 &&
    dayUi.templates === 8 && dayUi.sounds === 4 && dayUi.repeats === 4 && dayUi.tabs === 8,
    JSON.stringify(dayUi));
  await page.evaluate(() => {
    document.getElementById("remLabel").value = "Drink water";
    document.getElementById("remTime").value = "18:00";
    document.querySelector('[data-repeat="daily"]').click();
  });
  await sleep(200);
  await page.evaluate(() => document.getElementById("btnAddReminder").click());
  await sleep(300);
  ok("add reminder via form", await page.evaluate(() => {
    const rows = document.querySelectorAll("#reminderList .reminder-row");
    const saved = JSON.parse(localStorage.getItem("padi-v1"));
    return rows.length === 1 && /Drink water/.test(rows[0].textContent) &&
      saved.routine.reminders.length === 1 &&
      saved.routine.reminders[0].repeat === "daily" &&
      !document.getElementById("nextReminder").hidden;
  }));
  await page.evaluate(() => document.querySelector('[data-preset="morning"]').click());
  await sleep(300);
  const presetCount = await page.evaluate(() =>
    window.__padi.state.routine.reminders.length);
  await page.evaluate(() => document.querySelector('[data-preset="morning"]').click());
  await sleep(300);
  ok("routine pack adds once, duplicates skipped", presetCount === 4 &&
    await page.evaluate(() => window.__padi.state.routine.reminders.length === 4));
  const chatAdd = await page.evaluate(() =>
    window.__padi.handleChat("remind me to stretch in 30 minutes", true));
  ok("chat creates reminder", /Stretch/.test(chatAdd.text) &&
    await page.evaluate(() => window.__padi.state.routine.reminders.length === 5),
    JSON.stringify(chatAdd));
  const chatList = await page.evaluate(() =>
    window.__padi.handleChat("my reminders", true));
  ok("chat lists reminders", /Drink water/.test(chatList.text), chatList.text);
  const chatDel = await page.evaluate(() =>
    window.__padi.handleChat("delete the stretch reminder", true));
  ok("chat deletes reminder", /deleted/i.test(chatDel.text) &&
    await page.evaluate(() => window.__padi.state.routine.reminders.length === 4),
    chatDel.text);
  const careBefore = await page.evaluate(() =>
    window.__padi.routine.snapshot().summary.careCount);
  await page.evaluate(() => { window.__padi.doAction("drink"); });
  await sleep(250);
  const careAfter = await page.evaluate(() => ({
    count: window.__padi.routine.snapshot().summary.careCount,
    drinkDone: document.querySelector('[data-care="drink"]').classList.contains("done"),
    label: document.getElementById("careLabel").textContent
  }));
  ok("care ticks by doing (drink)", careAfter.drinkDone &&
    careAfter.count >= careBefore && /of 8 done/.test(careAfter.label),
    JSON.stringify(careAfter));
  // alarm: a reminder whose time just passed rings, snoozes, rings, completes
  await page.evaluate(() => {
    const api = window.__padi.routine.api;
    const past = new Date(Date.now() - 60000);
    const r = api.addReminder(window.__padi.state.routine,
      { label: "Ring now test", time: api.timeOf(past), repeat: "once" },
      new Date(Date.now() - 3600000));
    window.__padi.state.routine = r.state;
    window.__padi.routine.checkReminders();
  });
  await sleep(400);
  ok("due reminder rings alarm card", await page.evaluate(() =>
    !document.getElementById("alarmCard").hidden &&
    document.getElementById("alarmLabel").textContent === "Ring now test"));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-alarm.png") });
  await page.evaluate(() => document.getElementById("btnAlarmSnooze5").click());
  await sleep(300);
  ok("snooze hides alarm, sets future ring", await page.evaluate(() => {
    const rem = window.__padi.state.routine.reminders
      .find(r => r.label === "Ring now test");
    return document.getElementById("alarmCard").hidden &&
      rem.enabled && rem.snoozeUntil > Date.now();
  }));
  const coinsBeforeDone = await page.evaluate(() => window.__padi.state.coins);
  await page.evaluate(() => {
    const rem = window.__padi.state.routine.reminders
      .find(r => r.label === "Ring now test");
    rem.snoozeUntil = Date.now() - 1000;
    window.__padi.routine.checkReminders();
  });
  await sleep(400);
  await page.evaluate(() => document.getElementById("btnAlarmDone").click());
  await sleep(300);
  ok("done completes, pays coins, once stays off", await page.evaluate((before) => {
    const rem = window.__padi.state.routine.reminders
      .find(r => r.label === "Ring now test");
    return document.getElementById("alarmCard").hidden && !rem.enabled &&
      rem.doneCount === 1 && window.__padi.state.routine.totalDone >= 1 &&
      window.__padi.state.coins > before;
  }, coinsBeforeDone));
  await page.evaluate(() => {
    document.getElementById("panel-day").scrollTop = 0;
    window.__padi.routine.renderDay();
  });
  await sleep(400);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-routine.png") });
  ok("routine state persisted", await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("padi-v1"));
    return saved.routine && saved.routine.reminders.length >= 4 &&
      saved.routine.care.done.drink === true;
  }));

  // full-screen stage: one screen, no page scroll, sheets overlay (360px)
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.evaluate(() => { document.querySelector('[data-panel="style"]').click(); });
  await sleep(600);
  const fs = await page.evaluate(() => {
    const stage = document.getElementById("stage").getBoundingClientRect();
    const dock = document.querySelector(".tabs").getBoundingClientRect();
    const acts = document.querySelector(".action-bar").getBoundingClientRect();
    const panel = document.getElementById("panel-style");
    const pr = panel.getBoundingClientRect();
    return {
      stageH: stage.height, innerH: window.innerHeight,
      pageScroll: document.documentElement.scrollHeight - window.innerHeight,
      bodyOverflow: getComputedStyle(document.body).overflow,
      dockIn: dock.bottom <= window.innerHeight + 1 && dock.top > 0,
      actsIn: acts.bottom <= dock.top + 2 && acts.top > 0,
      panelOpen: !panel.hidden, panelAboveDock: pr.bottom <= acts.top + 2,
      panelInternal: panel.scrollHeight > panel.clientHeight,
      canvasVisibleAbove: pr.top > 180,
      sheetClass: document.body.classList.contains("sheet-open")
    };
  });
  ok("full-screen stage fills viewport", Math.abs(fs.stageH - fs.innerH) <= 1, JSON.stringify(fs));
  ok("page never scrolls", fs.pageScroll <= 1 && fs.bodyOverflow === "hidden", JSON.stringify(fs));
  ok("dock + actions inside screen", fs.dockIn && fs.actsIn, JSON.stringify(fs));
  ok("sheet overlays above dock, scrolls internally, Padi visible above",
    fs.panelOpen && fs.panelAboveDock && fs.panelInternal && fs.canvasVisibleAbove && fs.sheetClass,
    JSON.stringify(fs));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-fullscreen.png") });
  // tapping the open tab closes the sheet; close button works too
  await page.click('[data-panel="style"]');
  await sleep(350);
  ok("tap open tab closes sheet", await page.evaluate(() =>
    document.getElementById("panel-style").hidden &&
    !document.body.classList.contains("sheet-open")));
  await page.click('[data-panel="style"]');
  await sleep(350);
  await page.evaluate(() => document.querySelector("#panel-style .sheet-close").click());
  await sleep(300);
  ok("sheet close button closes", await page.evaluate(() =>
    document.getElementById("panel-style").hidden));
  // desktop: side panel, still one screen
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.evaluate(() => { document.querySelector('[data-panel="style"]').click(); });
  await sleep(600);
  const desk = await page.evaluate(() => {
    const pr = document.getElementById("panel-style").getBoundingClientRect();
    return { right: window.innerWidth - pr.right, width: pr.width,
      pageScroll: document.documentElement.scrollHeight - window.innerHeight,
      stageW: document.getElementById("stage").getBoundingClientRect().width };
  });
  ok("desktop side panel, one screen", desk.right >= 8 && desk.right <= 24 &&
    desk.width > 380 && desk.pageScroll <= 1 && desk.stageW === 1280, JSON.stringify(desk));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-fullscreen-desktop.png") });
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await sleep(400);


  // Day 10 — performance modes, backup, context loss, save recovery
  await page.evaluate(() => document.querySelector('[data-panel="style"]').click());
  await sleep(500);
  ok("quality chips + readout render", await page.evaluate(() =>
    document.querySelectorAll("#qualityRow .chip").length === 4 &&
    document.querySelectorAll("#perfReadout .perf-stat").length === 4 &&
    /quality/.test(document.getElementById("qualityHint").textContent)));
  await page.evaluate(() => document.getElementById("qualityRow").scrollIntoView({ block: "center" }));
  await sleep(400);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-performance.png") });
  await page.click('[data-quality="saver"]');
  await sleep(400);
  const saver = await page.evaluate(() => window.__padi.perf.snapshot());
  ok("battery saver pins gentle tier", saver.quality === "saver" &&
    saver.governor.tier === 3 && saver.pet.fpsCap === 30 && saver.pet.shadow === 0,
    JSON.stringify(saver));
  const perfChat = await page.evaluate(() => {
    const r1 = window.__padi.handleChat("full quality", true);
    const afterSmooth = window.__padi.state.quality;
    const r2 = window.__padi.handleChat("how fast are you", true);
    window.__padi.handleChat("auto quality", true);
    return { afterSmooth, status: r2.text, final: window.__padi.state.quality,
      shadow: window.__padi.perf.snapshot().pet.shadow };
  });
  ok("chat switches quality modes", perfChat.afterSmooth === "smooth" &&
    perfChat.final === "auto" && /frames a second/.test(perfChat.status),
    JSON.stringify(perfChat));
  await page.evaluate(() => document.getElementById("btnBackup").scrollIntoView({ block: "center" }));
  await sleep(300);
  await page.click("#btnBackup");
  await sleep(400);
  ok("backup download prepared", await page.evaluate(() =>
    /Backup downloaded/.test(document.getElementById("backupStatus").textContent) &&
    !!localStorage.getItem("padi-v1-backup")));
  ok("backup validation in page", await page.evaluate(() => {
    const P = window.__padi.perf.api;
    return P.validateBackup(P.makeBackup(window.__padi.state, Date.now())).ok &&
      !P.validateBackup({ nope: true }).ok;
  }));
  // real GPU context loss + restore
  await page.evaluate(() => {
    window.__loseExt = window.__padi.pet.renderer.getContext()
      .getExtension("WEBGL_lose_context");
    window.__loseExt.loseContext();
  });
  await sleep(600);
  ok("context loss shows restore card", await page.evaluate(() =>
    !document.getElementById("contextCard").hidden &&
    window.__padi.pet.contextLost === true));
  await page.evaluate(() => window.__loseExt.restoreContext());
  await sleep(900);
  ok("context restore brings Padi back", await page.evaluate(() =>
    document.getElementById("contextCard").hidden &&
    window.__padi.pet.contextLost === false && window.__padi.pet.running));
  // corrupt main save recovers from the safety copy
  await page.evaluate(() => {
    window.__padi.perf.suspendSave();
    const good = JSON.parse(localStorage.getItem("padi-v1"));
    good.petName = "Recovered";
    localStorage.setItem("padi-v1-backup", JSON.stringify(good));
    localStorage.setItem("padi-v1", "{corrupt!!!");
  });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(1800);
  ok("corrupt save recovers from backup", await page.evaluate(() =>
    window.__padi.perf.recoveredSave === true &&
    window.__padi.state.petName === "Recovered" &&
    /safety copy/.test(document.body.innerText)));
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("padi-v1"));
    s.petName = "Padi";
    localStorage.setItem("padi-v1", JSON.stringify(s));
    localStorage.setItem("padi-v1-backup", JSON.stringify(s));
  });

  // ---- Day 11 polish audit ----
  ok("boot screen retired after load", await page.evaluate(() =>
    window.__padi.polish.snapshot().bootGone &&
    !document.getElementById("bootScreen")));
  ok("every sheet has a drag handle", await page.evaluate(() =>
    document.querySelectorAll(".sheet-handle").length === 9));
  ok("meter aria values live", await page.evaluate(() => {
    const v = document.getElementById("meterHunger").getAttribute("aria-valuenow");
    return v !== null && +v >= 0 && +v <= 100 &&
      document.getElementById("tab-chat").getAttribute("aria-controls") === "panel-chat";
  }));
  ok("action bar shows scroll fade", await page.evaluate(() => {
    const bar = document.querySelector(".action-bar");
    bar.scrollLeft = 0; bar.dispatchEvent(new Event("scroll"));
    return bar.classList.contains("fade-right");
  }));
  // drag the chat sheet handle down past the threshold: it closes
  await page.click('[data-panel="chat"]'); await sleep(350);
  await page.evaluate(() => {
    const h = document.querySelector("#panel-chat .sheet-handle");
    const r = h.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 6;
    const opts = dy => ({ pointerId: 7, clientX: x, clientY: y + dy, bubbles: true });
    h.dispatchEvent(new PointerEvent("pointerdown", opts(0)));
    h.dispatchEvent(new PointerEvent("pointermove", opts(60)));
    h.dispatchEvent(new PointerEvent("pointermove", opts(150)));
    h.dispatchEvent(new PointerEvent("pointerup", opts(150)));
  });
  await sleep(350);
  ok("sheet drag-down closes panel", await page.evaluate(() =>
    document.getElementById("panel-chat").hidden));
  // short pull snaps back, panel stays open
  await page.click('[data-panel="chat"]'); await sleep(350);
  await page.evaluate(async () => {
    const h = document.querySelector("#panel-chat .sheet-handle");
    const r = h.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 6;
    const opts = dy => ({ pointerId: 8, clientX: x, clientY: y + dy, bubbles: true });
    const wait = ms => new Promise(res => setTimeout(res, ms));
    h.dispatchEvent(new PointerEvent("pointerdown", opts(0)));
    await wait(160);
    h.dispatchEvent(new PointerEvent("pointermove", opts(30)));
    await wait(160);
    h.dispatchEvent(new PointerEvent("pointerup", opts(30)));
  });
  await sleep(350);
  ok("sheet short pull snaps back open", await page.evaluate(() =>
    !document.getElementById("panel-chat").hidden &&
    document.getElementById("panel-chat").style.transform === ""));
  await page.click('[data-panel="chat"]'); await sleep(300);
  // reminder delete offers Undo and Undo really restores
  await page.evaluate(() => window.__padi.handleChat("remind me to polish test in 45 minutes", true));
  await page.click('[data-panel="day"]'); await sleep(400);
  const remBefore = await page.evaluate(() =>
    window.__padi.state.routine.reminders.filter(r => /polish test/i.test(r.label)).length);
  await page.evaluate(() => {
    const row = [...document.querySelectorAll(".reminder-row")]
      .find(r => /polish test/i.test(r.textContent));
    row.querySelector('[data-tool="delete"]').click();
  });
  await sleep(300);
  ok("reminder delete shows Undo toast", await page.evaluate(() =>
    !document.getElementById("toast").hidden &&
    !document.getElementById("toastAction").hidden &&
    document.getElementById("toastAction").textContent === "Undo" &&
    window.__padi.state.routine.reminders.filter(r => /polish test/i.test(r.label)).length === 0));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-polish.png") });
  await page.click("#toastAction"); await sleep(300);
  ok("Undo restores the reminder", await page.evaluate((before) =>
    window.__padi.state.routine.reminders.filter(r => /polish test/i.test(r.label)).length === before,
    remBefore));
  // offline pill appears and clears honestly
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true });
    window.dispatchEvent(new Event("offline"));
  });
  await sleep(250);
  ok("offline pill shows", await page.evaluate(() =>
    !document.getElementById("netPill").hidden));
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { get: () => true, configurable: true });
    window.dispatchEvent(new Event("online"));
  });
  await sleep(250);
  ok("offline pill clears back online", await page.evaluate(() =>
    document.getElementById("netPill").hidden));
  ok("hint tour state sane", await page.evaluate(() => {
    const snap = window.__padi.polish.snapshot();
    return snap.hintStep >= 0 && snap.hintStep <= 4 &&
      (snap.hintStep === 4) === document.getElementById("stageHint").hidden;
  }));
  await page.evaluate(() => document.querySelector('[data-panel="day"]').click());
  await sleep(300);

  // Day 12 natural movement: feel chips, breathing, weight shift, gaze
  await page.evaluate(() => document.querySelector('[data-panel="style"]').click());
  await sleep(350);
  ok("3 movement feel chips with svg icons", await page.evaluate(() =>
    document.querySelectorAll("#feelRow .chip").length === 3 &&
    document.querySelectorAll("#feelRow .chip svg").length === 3 &&
    document.getElementById("feelHint").textContent.length > 10));
  await page.evaluate(() => document.querySelector('[data-feel="bouncy"]').click());
  await sleep(400);
  ok("bouncy feel applies + persists", await page.evaluate(() =>
    window.__padi.state.motionFeel === "bouncy" &&
    window.__padi.pet.motionState().feel === "bouncy" &&
    JSON.parse(localStorage.getItem("padi-v1")).motionFeel === "bouncy" &&
    document.querySelector('[data-feel="bouncy"]').classList.contains("selected")));
  await page.evaluate(() => {
    document.getElementById("feelRow").scrollIntoView({ block: "center" });
  });
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-natural.png") });
  const breathSamples = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 10; i++) {
      out.push(window.__padi.pet.motionState().breath);
      await new Promise(r => setTimeout(r, 350));
    }
    return out;
  });
  ok("breathing cycles while idle",
    Math.max(...breathSamples) - Math.min(...breathSamples) > 0.5,
    JSON.stringify(breathSamples.map(v => +v.toFixed(2))));
  const shiftSamples = await page.evaluate(async () => {
    window.__padi.pet.setMovement("stay");
    const out = [];
    for (let i = 0; i < 12; i++) {
      out.push(window.__padi.pet.motionState().weightShift);
      await new Promise(r => setTimeout(r, 400));
    }
    return out;
  });
  ok("idle weight shifts foot to foot",
    Math.max(...shiftSamples) - Math.min(...shiftSamples) > 0.25,
    JSON.stringify(shiftSamples.map(v => +v.toFixed(2))));
  ok("ear twitch fires spring", await page.evaluate(async () => {
    window.__padi.pet.twitchEar(0);
    await new Promise(r => setTimeout(r, 180));
    return window.__padi.pet.motionState().earFlop > 0.03;
  }));
  const gazeCheck = await page.evaluate(async () => {
    const pet = window.__padi.pet;
    pet.gaze = { eyeX: 0, eyeY: 0, headX: 0, headY: 0 };
    pet.lookX = 1; pet.lookY = 0; pet.lastPointerAt = pet.elapsed;
    await new Promise(r => setTimeout(r, 90));
    const m = pet.motionState();
    return { eye: m.gazeEye.x, head: m.gazeHead.x };
  });
  ok("eyes saccade ahead of head", gazeCheck.eye > gazeCheck.head + 0.1,
    JSON.stringify(gazeCheck));
  await page.evaluate(() => window.__padi.handleChat("move calmly"));
  await sleep(300);
  ok("chat move calmly sets calm feel", await page.evaluate(() =>
    window.__padi.state.motionFeel === "calm" &&
    window.__padi.pet.motionState().feel === "calm"));
  const walkCheck = await page.evaluate(async () => {
    const pet = window.__padi.pet;
    pet.setMovement("wander");
    const from = pet.position();
    pet.walkTo(from.x > 0 ? -2.2 : 2.2, 0.7);
    let maxExertion = 0, maxSpeed = 0;
    for (let i = 0; i < 16; i++) {
      const m = pet.motionState();
      maxExertion = Math.max(maxExertion, m.exertion);
      maxSpeed = Math.max(maxSpeed, m.walkSpeed);
      await new Promise(r => setTimeout(r, 250));
    }
    return { maxExertion, maxSpeed, tailTipLag: pet.motionState().tailTipLag };
  });
  ok("walking raises exertion for deeper breathing",
    walkCheck.maxSpeed > 0.5 && walkCheck.maxExertion > 0.12,
    JSON.stringify(walkCheck));
  await page.evaluate(() => document.querySelector('[data-panel="day"]').click());
  await sleep(300);


  // Day 13 spontaneous behaviour: modes, surprise moment, chat control
  await page.evaluate(() => document.querySelector('[data-panel="style"]').click());
  await sleep(350);
  ok("4 spontaneous mode chips with svg icons", await page.evaluate(() =>
    document.querySelectorAll("#lifeRow .chip").length === 4 &&
    document.querySelectorAll("#lifeRow .chip svg").length === 4 &&
    document.getElementById("lifeHint").textContent.length > 20 &&
    !!document.getElementById("btnLifeSurprise")));
  ok("greeting knew absence + daypart", await page.evaluate(() => {
    const g = window.__padi.life.greeting;
    return !!g && !!g.tier && !!g.daypart && g.text.length > 10;
  }));
  await page.evaluate(() => {
    document.getElementById("lifeRow").scrollIntoView({ block: "center" });
  });
  await sleep(300);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-spontaneous.png") });
  await page.evaluate(() => document.querySelector('[data-life-mode="lively"]').click());
  await sleep(350);
  ok("lively mode applies + persists", await page.evaluate(() =>
    window.__padi.state.life.mode === "lively" &&
    JSON.parse(localStorage.getItem("padi-v1")).life.mode === "lively" &&
    document.querySelector('[data-life-mode="lively"]').classList.contains("selected")));
  const countBefore = await page.evaluate(() => window.__padi.state.life.count);
  await page.evaluate(() => document.getElementById("btnLifeSurprise").click());
  await sleep(800);
  ok("surprise me now performs a moment on stage", await page.evaluate((before) =>
    window.__padi.state.life.count === before + 1 &&
    window.__padi.state.life.lastId.length > 0 &&
    document.getElementById("bubble").classList.contains("show") &&
    document.getElementById("panel-style").hidden, countBefore));
  ok("auto moment gated right after interaction", await page.evaluate(() => {
    document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    return window.__padi.life.check(false) === null;
  }));
  await page.evaluate(() => window.__padi.handleChat("quiet down please"));
  await sleep(300);
  ok("chat quiet down sets quiet mode", await page.evaluate(() =>
    window.__padi.state.life.mode === "quiet"));
  await page.evaluate(() => window.__padi.handleChat("be more spontaneous"));
  await sleep(300);
  ok("chat be more spontaneous sets lively", await page.evaluate(() =>
    window.__padi.state.life.mode === "lively" &&
    window.__padi.life.snapshot().nextInSec > 0));

  // meters render + no emoji + no overflow
  ok("meters rendered", await page.evaluate(() =>
    parseFloat(document.getElementById("meterHunger").style.width) > 0));
  const emoji = await page.evaluate(() => {
    const text = document.body.innerText;
    return (text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length;
  });
  ok("zero emoji in UI", emoji === 0, "found " + emoji);
  ok("no horizontal overflow", await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok("hub footer link", await page.evaluate(() =>
    !!document.querySelector('a[href*="bangees-hub"]')));
  ok("state persisted", await page.evaluate(() => !!localStorage.getItem("padi-v1")));
  ok("zero page errors", errors.length === 0, errors.join(" | "));

  await browser.close();
  server.close();
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
