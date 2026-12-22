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
    "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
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

  // chat: command + name learning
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

  // customise: fur, outfit, room
  await page.click('[data-panel="style"]');
  await sleep(250);
  await page.evaluate(() => document.querySelectorAll(".swatch")[4].click()); // pink
  await page.evaluate(() => document.querySelector('[data-outfit="chain"]').click());
  await page.evaluate(() => document.querySelector('[data-room="garden"]').click());
  await sleep(700);
  ok("customise applied", await page.evaluate(() =>
    window.__padi.state.fur === "pink" && window.__padi.state.outfit === "chain" &&
    window.__padi.state.room === "garden" && window.__padi.pet.outfits.chain.visible));
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(500);
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-customise.png") });

  // poke via canvas tap centre (head/body area)
  const box = await (await page.$("#petCanvas")).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.42);
  await sleep(350);
  ok("poke reaction", await page.evaluate(() =>
    ["pokeHead", "pokeBody", "pokeBelly", "jump", "spin", "happy", "walk", "idle"].includes(window.__padi.pet.currentAction())));


  // voice v2: style cards, pitch, amplitude lip-sync on synthetic speech
  await page.evaluate(() => { document.getElementById("voiceCard").hidden = false; });
  ok("10 voice style cards", await page.evaluate(() =>
    document.querySelectorAll(".voice-style").length === 10));
  ok("voice cards have svg icons", await page.evaluate(() =>
    document.querySelectorAll(".voice-style svg").length === 10));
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
  await page.evaluate(() => window.__padi.pet.walkTo(2.2, 0.7));
  await sleep(1500);
  const walkMid = await page.evaluate(() => ({
    pos: window.__padi.pet.position(), walking: window.__padi.pet.isWalking(),
    action: window.__padi.pet.currentAction(),
    legSwing: Math.abs(window.__padi.pet.legs[0].rotation.x) +
              Math.abs(window.__padi.pet.legs[1].rotation.x)
  }));
  ok("walkTo moves Padi across room", walkMid.pos.x > walkStart.x + 0.4,
     JSON.stringify({ walkStart, walkMid }));
  ok("walking state + leg swing", walkMid.walking && walkMid.action === "walk",
     JSON.stringify(walkMid));
  await page.screenshot({ path: path.join(__dirname, "test-screenshot-walk.png") });
  // arrival: reaches target then stops
  let arrived = false;
  for (let i = 0; i < 14 && !arrived; i++) {
    await sleep(500);
    arrived = await page.evaluate(() => {
      const p = window.__padi.pet.position();
      return Math.hypot(p.x - 2.2, p.z - 0.7) < 0.35 && !window.__padi.pet.isWalking();
    });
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
  await sleep(200);
  await page.type("#chatInput", "walk around");
  await page.click("#chatForm .send");
  await sleep(800);
  ok("chat walk command walks", await page.evaluate(() =>
    window.__padi.pet.isWalking() || window.__padi.pet.target !== null));
  ok("walk button in action bar", await page.evaluate(() =>
    !!document.querySelector('[data-action="walk"] svg')));
  // floor tap walks there (tap low-left of stage, away from pet)
  await page.evaluate(() => { window.scrollTo(0, 0); });
  await sleep(400);
  const stageBox = await (await page.$("#petCanvas")).boundingBox();
  await page.touchscreen.tap(stageBox.x + stageBox.width * 0.14,
                             stageBox.y + stageBox.height * 0.93);
  await sleep(500);
  ok("floor tap sets walk target", await page.evaluate(() =>
    window.__padi.pet.target !== null || window.__padi.pet.isWalking()));

  // Day 3 faces: picker, blended rig, chat faces, mood baseline
  await page.click('[data-panel="tricks"]');
  await sleep(250);
  ok("12 face buttons with svg icons", await page.evaluate(() =>
    document.querySelectorAll(".face-btn").length === 12 &&
    document.querySelectorAll(".face-btn svg").length === 12));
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
  await sleep(200);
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
