/* Padi 3D character — built entirely in code with Three.js.
   Rigged groups: root > body > head/ears/eyes/muzzle/arms, legs, tail.
   Coded animation timelines with easing. No external models. */
(function () {
  "use strict";
  var T = window.THREE;
  var Anim = window.PadiAnim;
  var Face = window.PadiFace;
  var Music = window.PadiMusic;

  function mat(color, opts) {
    return new T.MeshStandardMaterial(Object.assign(
      { color: color, roughness: 0.85, metalness: 0.02 }, opts || {}));
  }
  function mesh(geo, material, x, y, z) {
    var m = new T.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = false;
    return m;
  }
  function sphere(r, material, x, y, z, sx, sy, sz) {
    var m = mesh(new T.SphereGeometry(r, 28, 22), material, x, y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1);
    return m;
  }
  var ease = {
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    bounce: function (t) {
      var n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    },
    elastic: function (t) {
      return t === 0 || t === 1 ? t :
        Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
    }
  };

  var FURS = {
    orange: { fur: 0xe67e22, belly: 0xfff1dd, stripe: 0xd97c26, ear: 0xffc4b8 },
    grey:   { fur: 0x9aa7b8, belly: 0xf2f5f9, stripe: 0x71808f, ear: 0xffc4b8 },
    cream:  { fur: 0xf3ddba, belly: 0xfffaf0, stripe: 0xd9b47c, ear: 0xffc9bd },
    black:  { fur: 0x3a3f4a, belly: 0x6b7280, stripe: 0x22262e, ear: 0x8a6d72 },
    pink:   { fur: 0xf28bb4, belly: 0xfff0f5, stripe: 0xe97ba5, ear: 0xffd3e2 },
    mint:   { fur: 0x7fd8be, belly: 0xeafff6, stripe: 0x4cb894, ear: 0xffc4b8 },
    lilac:  { fur: 0xb79ced, belly: 0xf4efff, stripe: 0x8f6fd8, ear: 0xffc9de },
    cocoa:  { fur: 0xa9744f, belly: 0xf7e8d8, stripe: 0x7d4f30, ear: 0xe8a798 }
  };

  var ROOMS = {
    living: { bg: 0x2b3a67, wall: 0x46589c, floor: 0x8a6a4f, rug: 0xe2607a, fog: 0x2b3a67 },
    bedroom:{ bg: 0x3b2d5c, wall: 0x5b4a8a, floor: 0x7a5c48, rug: 0x7fd8be, fog: 0x3b2d5c },
    garden: { bg: 0x7ec8e8, wall: 0x7ec8e8, floor: 0x57a85e, rug: 0x77c47e, fog: 0x7ec8e8 },
    night:  { bg: 0x10162e, wall: 0x1d2748, floor: 0x4a3f55, rug: 0x35507a, fog: 0x10162e },
    beach:  { bg: 0x8fd8f2, wall: 0x8fd8f2, floor: 0xf2d492, rug: 0x5ec8d8, fog: 0x8fd8f2 },
    snow:   { bg: 0xcfe4f5, wall: 0xcfe4f5, floor: 0xf4f8fc, rug: 0xbcd9ee, fog: 0xcfe4f5 },
    space:  { bg: 0x070b1e, wall: 0x0d1330, floor: 0x3d4460, rug: 0x5a4a8a, fog: 0x070b1e }
  };

  function textSprite(text, color, size) {
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var g = c.getContext("2d");
    g.font = "bold 84px system-ui, sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = color; g.fillText(text, 64, 68);
    var tex = new T.CanvasTexture(c);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(size, size, 1);
    return sp;
  }

  /* Drawn-shape sprites (hearts, sparkles) — no emoji, no font glyphs. */
  function shapeTexture(draw) {
    var c = document.createElement("canvas"); c.width = c.height = 128;
    draw(c.getContext("2d"));
    return new T.CanvasTexture(c);
  }
  function heartTexture() {
    return shapeTexture(function (g) {
      g.fillStyle = "#ff7ba5";
      g.beginPath();
      g.moveTo(64, 112);
      g.bezierCurveTo(10, 74, 14, 26, 40, 20);
      g.bezierCurveTo(56, 16, 64, 28, 64, 40);
      g.bezierCurveTo(64, 28, 72, 16, 88, 20);
      g.bezierCurveTo(114, 26, 118, 74, 64, 112);
      g.fill();
    });
  }
  function sparkleTexture() {
    return shapeTexture(function (g) {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(64, 4); g.quadraticCurveTo(72, 52, 124, 64);
      g.quadraticCurveTo(72, 76, 64, 124);
      g.quadraticCurveTo(56, 76, 4, 64);
      g.quadraticCurveTo(56, 52, 64, 4);
      g.fill();
    });
  }
  function heartMesh(size, color) {
    var sh = new T.Shape();
    sh.moveTo(0, -0.5);
    sh.bezierCurveTo(-0.62, -0.08, -0.5, 0.42, -0.24, 0.46);
    sh.bezierCurveTo(-0.08, 0.48, 0, 0.36, 0, 0.24);
    sh.bezierCurveTo(0, 0.36, 0.08, 0.48, 0.24, 0.46);
    sh.bezierCurveTo(0.5, 0.42, 0.62, -0.08, 0, -0.5);
    var m = mesh(new T.ShapeGeometry(sh, 12),
      mat(color, { roughness: 0.35, side: T.DoubleSide }));
    m.scale.set(size, size, 1); m.castShadow = false;
    return m;
  }
  function starMesh(size, color) {
    var sh = new T.Shape();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? 0.22 : 0.5, a = Math.PI / 2 + i * Math.PI / 5;
      var x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    sh.closePath();
    var m = mesh(new T.ShapeGeometry(sh),
      mat(color, { roughness: 0.3, emissive: 0x8a5a00, emissiveIntensity: 0.35, side: T.DoubleSide }));
    m.scale.set(size, size, 1); m.castShadow = false;
    return m;
  }

  function PadiPet(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.onPoke = opts.onPoke || function () {};
    this.onExpression = opts.onExpression || function () {};
    /* Day 10 hardening/perf: frame feed for the quality governor,
       context-loss callbacks, current render tier. */
    this.onFrame = opts.onFrame || function () {};
    this.onContextLost = opts.onContextLost || function () {};
    this.onContextRestored = opts.onContextRestored || function () {};
    this.quality = { pixelRatio: 2, shadow: 1024, fpsCap: 0 };
    this.contextLost = false;
    this._capAccum = 0;
    this.mood = "good";
    /* Day 3 facial expression state: blended parameter rig. */
    this.expressionName = "content";
    this.expressionTimer = 0;
    this.faceCurrent = Face.paramsFor("content", 0.8);
    this.faceTarget = Face.paramsFor("content", 0.8);
    this.heartsAction = false;
    this.speaking = false;
    this.mouthLevel = null; this._mouthSmooth = 0;
    this.action = null;
    /* Day 7 performance state: sing-along + choreographed dance,
       driven beat-by-beat from the app's audio clock. */
    this.performance = null; this.perfActive = false;
    this.perfWeight = 0; this.perfBeat = 0; this._perfLastBeat = -1;
    this.lookX = 0; this.lookY = 0;
    this.blinkT = 2 + Math.random() * 2;
    this.blinking = 0;
    this.notes = [];
    this.bubbles = [];
    /* Day 2 animation state: locomotion, springs, smoothing. */
    this.reducedMotion = !!(window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.movement = this.reducedMotion ? "stay" : "wander";
    this.pos = { x: 0, z: 0.2 };
    this.target = null; this.commandedWalk = false;
    this.heading = 0; this.walkPhase = 0; this.walkSpeed = 0;
    this.idleTimer = 7; this.pauseTimer = 0; this.hopT = 0;
    this.squash = { x: 1, v: 0 };            /* body squash-stretch spring */
    this.earSprings = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
    this.tailSpring = { x: 0, v: 0 };
    this.bellySpring = { x: 0, v: 0 };
    this.headLag = { x: 0, v: 0 };
    this.lookSmooth = { x: 0, y: 0 };
    /* Day 12 natural movement: feel preset, breath phase/exertion,
       two-stage gaze (eyes saccade, head follows), ear twitches,
       tail-tip lag, footfall tracking. */
    this.feel = "natural";
    this.breathPhase = 0.2; this.exertion = 0; this.breathAmount = 0;
    this.gaze = { eyeX: 0, eyeY: 0, headX: 0, headY: 0 };
    this.earTwitchAt = [3 + Math.random() * 5, 5 + Math.random() * 6];
    this.tailTipSpring = { x: 0, v: 0 };
    this.wagPhase = 0; this.weightShift = 0;
    this._prevGaitSin = 0; this._blinkDoubleAt = -1; this._turnAnticipation = 0;
    this.glance = { x: 0, y: 0 }; this.glanceTimer = 2.5; this.lastPointerAt = -99;
    this.eyeScaleSmooth = 1;
    this.prevRootY = 0; this.velY = 0; this.wasAirborne = false;
    this.actionWeight = 0; this.puffs = [];
    /* Day 8 photo studio: transparent overlay placement. photoBg is
       "room" (his 3D room shows) or "clear" (camera / picture /
       gradient behind him). Placement moves/scales the whole pet. */
    this.photoMode = false; this.photoBg = "room";
    this.photoPlacement = { x: 0, y: 0, scale: 1 };
    this._prePhoto = null;
    this.running = false;
    this.clock = new T.Clock();
    this.elapsed = 0;
    this._build();
    this._bindPointer();
    this.resize();
    var self = this;
    if (window.ResizeObserver) new ResizeObserver(function () { self.resize(); }).observe(canvas.parentElement || canvas);
    window.addEventListener("resize", function () { self.resize(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) self.stop(); else self.start();
    });
    /* GPU context loss (driver reset, too many tabs, heat): stop the
       loop honestly, let the app show a restore card, and resume the
       moment the browser hands the context back. preventDefault is
       what allows restoration at all. */
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      self.contextLost = true;
      self.stop();
      self.onContextLost();
    });
    canvas.addEventListener("webglcontextrestored", function () {
      self.contextLost = false;
      self.resize();
      self.start();
      self.onContextRestored();
    });
  }

  /* Apply a render-quality tier (Day 10): pixel ratio, shadow map
     size (0 = shadows off) and an optional frame cap. Shadow size
     changes need the old map disposed or Three keeps the old size. */
  PadiPet.prototype.setQuality = function (tier) {
    tier = tier || {};
    var pr = Math.min(window.devicePixelRatio || 1,
      typeof tier.pixelRatio === "number" ? tier.pixelRatio : 2);
    var shadow = typeof tier.shadow === "number" ? tier.shadow : 1024;
    this.quality = { pixelRatio: pr, shadow: shadow,
      fpsCap: typeof tier.fpsCap === "number" ? tier.fpsCap : 0 };
    if (this.renderer) {
      this.renderer.setPixelRatio(pr);
      if (this.sun) {
        this.sun.castShadow = shadow > 0;
        if (shadow > 0 && this.sun.shadow.mapSize.x !== shadow) {
          this.sun.shadow.mapSize.set(shadow, shadow);
          if (this.sun.shadow.map) {
            this.sun.shadow.map.dispose();
            this.sun.shadow.map = null;
          }
        }
      }
      this.resize();
    }
    return this.qualityState();
  };
  PadiPet.prototype.qualityState = function () {
    return { pixelRatio: this.quality.pixelRatio,
      shadow: this.quality.shadow, fpsCap: this.quality.fpsCap,
      contextLost: this.contextLost,
      canvasWidth: this.canvas.width, canvasHeight: this.canvas.height };
  };

  PadiPet.prototype._build = function () {
    var renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    this.renderer = renderer;

    var scene = new T.Scene();
    scene.background = new T.Color(ROOMS.living.bg);
    scene.fog = new T.Fog(ROOMS.living.fog, 14, 26);
    this.scene = scene;
    this.camera = new T.PerspectiveCamera(38, 1, 0.1, 60);
    this.camera.position.set(0, 2.7, 9.2);
    this.camera.lookAt(0, 1.9, 0);

    scene.add(new T.HemisphereLight(0xfff4e0, 0x44507a, 0.62));
    var sun = new T.DirectionalLight(0xffffff, 0.82);
    sun.position.set(4, 8, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -6; sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -3;
    scene.add(sun);
    var fill = new T.PointLight(0xffd9a0, 0.5, 20);
    fill.position.set(-5, 4, 5); scene.add(fill);
    this.sun = sun;

    this._buildRoom();
    this._buildCharacter();
    this._buildProps();
    this.setFur("orange", true);
    this.setRoom("living");
  };

  PadiPet.prototype._buildRoom = function () {
    var room = new T.Group(); this.roomGroup = room;
    this.floorMat = mat(ROOMS.living.floor, { roughness: 1 });
    var floor = mesh(new T.CircleGeometry(9, 40), this.floorMat, 0, 0, 0);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.castShadow = false;
    room.add(floor);
    this.wallMat = mat(ROOMS.living.wall, { roughness: 1 });
    var wall = mesh(new T.PlaneGeometry(22, 12), this.wallMat, 0, 5, -4.6);
    wall.receiveShadow = true; wall.castShadow = false; room.add(wall); this.wall = wall;
    this.rugMat = mat(ROOMS.living.rug, { roughness: 1 });
    var rug = mesh(new T.CircleGeometry(2.6, 36), this.rugMat, 0, 0.02, 0.4);
    rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true; rug.castShadow = false;
    rug.scale.set(1, 0.72, 1); room.add(rug);
    var rugRing = mesh(new T.RingGeometry(2.25, 2.6, 36), mat(0xffffff, { roughness: 1 }), 0, 0.03, 0.4);
    rugRing.rotation.x = -Math.PI / 2; rugRing.scale.set(1, 0.72, 1); rugRing.castShadow = false;
    room.add(rugRing);

    // window with moon/sun disc
    var win = new T.Group(); win.position.set(-2.85, 4.5, -4.5); win.scale.set(0.85,0.85,1);
    var frame = mat(0xffffff);
    var glass = mesh(new T.PlaneGeometry(2.4, 2.8), mat(0xbfe3ff, { emissive: 0x6fa8d8, emissiveIntensity: 0.35 }), 0, 0, 0.01);
    glass.castShadow = false; win.add(glass);
    [[0, 1.45, 2.6, 0.14], [0, -1.45, 2.6, 0.14], [-1.27, 0, 0.14, 3], [1.27, 0, 0.14, 3], [0, 0, 0.09, 2.8], [0, 0, 2.4, 0.09]]
      .forEach(function (b) { win.add(mesh(new T.BoxGeometry(b[2], b[3], 0.1), frame, b[0], b[1], 0.06)); });
    this.skyDisc = sphere(0.42, mat(0xffd94d, { emissive: 0xffc21f, emissiveIntensity: 0.8 }), 0.55, 0.7, 0.05);
    this.skyDisc.castShadow = false; win.add(this.skyDisc);
    room.add(win); this.windowGroup = win;

    // sofa / bed block, lamp, plant, picture
    var sofa = new T.Group(); sofa.position.set(3.05, 0, -3.4); sofa.scale.set(0.9,0.9,1);
    var sofaMat = mat(0x7c5cd6);
    sofa.add(mesh(new T.BoxGeometry(3, 0.9, 1.4), sofaMat, 0, 0.65, 0));
    sofa.add(mesh(new T.BoxGeometry(3, 1.3, 0.4), sofaMat, 0, 1.5, -0.55));
    sofa.add(mesh(new T.BoxGeometry(0.45, 1.1, 1.4), sofaMat, -1.55, 1, 0));
    sofa.add(mesh(new T.BoxGeometry(0.45, 1.1, 1.4), sofaMat, 1.55, 1, 0));
    sofa.add(sphere(0.42, mat(0xffd166), -0.7, 1.25, 0.25, 1, 0.8, 0.5));
    room.add(sofa); this.sofa = sofa;

    var lamp = new T.Group(); lamp.position.set(-4.3, 0, -2.6);
    lamp.add(mesh(new T.CylinderGeometry(0.07, 0.07, 2.6, 10), mat(0x333a4a), 0, 1.3, 0));
    var shade = mesh(new T.CylinderGeometry(0.42, 0.62, 0.8, 20, 1, true),
      mat(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 0.55, side: T.DoubleSide }), 0, 2.9, 0);
    lamp.add(shade); room.add(lamp); this.lamp = lamp;

    var plant = new T.Group(); plant.position.set(4.4, 0, -1.4);
    plant.add(mesh(new T.CylinderGeometry(0.42, 0.32, 0.7, 14), mat(0xc96f4a), 0, 0.35, 0));
    for (var i = 0; i < 7; i++) {
      var leaf = sphere(0.34, mat(0x3fae6a), Math.sin(i * 2.4) * 0.4, 1 + (i % 3) * 0.35, Math.cos(i * 2.4) * 0.4, 0.55, 1.25, 0.55);
      leaf.rotation.z = Math.sin(i * 2.4) * 0.6; plant.add(leaf);
    }
    room.add(plant); this.plant = plant;

    // garden extras + night stars (toggled by room)
    var garden = new T.Group();
    for (var f = 0; f < 26; f++) {
      var fx = (Math.random() - 0.5) * 11, fz = -1 - Math.random() * 3;
      if (Math.abs(fx) < 2.6) continue;
      var cols = [0xff6b9d, 0xffd166, 0xffffff, 0xc39bff];
      garden.add(sphere(0.13, mat(cols[f % 4]), fx, 0.32, fz));
      garden.add(mesh(new T.CylinderGeometry(0.03, 0.03, 0.34, 6), mat(0x2e8b57), fx, 0.15, fz));
    }
    var tree = new T.Group(); tree.position.set(-4.6, 0, -3);
    tree.add(mesh(new T.CylinderGeometry(0.28, 0.4, 2.6, 10), mat(0x8a5a3b), 0, 1.3, 0));
    tree.add(sphere(1.35, mat(0x3fae6a), 0, 3.6, 0));
    tree.add(sphere(0.95, mat(0x54c47e), 0.9, 3, 0.2));
    garden.add(tree);
    garden.visible = false; room.add(garden); this.garden = garden;

    var starGeo = new T.BufferGeometry(), pts = [];
    for (var s = 0; s < 220; s++) pts.push((Math.random() - 0.5) * 20, 2 + Math.random() * 7, -4.4);
    starGeo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    this.stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.9 }));
    this.stars.visible = false; room.add(this.stars);

    /* Day 6 shop rooms: beach, snow day, space. */
    var beach = new T.Group();
    var sea = mesh(new T.PlaneGeometry(22, 3.4), mat(0x2fa8c8, { roughness: 0.35 }), 0, 1.7, -4.55);
    sea.castShadow = false; beach.add(sea);
    var umb = new T.Group(); umb.position.set(3.4, 0, -2.6); umb.rotation.z = 0.16;
    umb.add(mesh(new T.CylinderGeometry(0.05, 0.05, 3.2, 8), mat(0xffffff), 0, 1.6, 0));
    var canopy = mesh(new T.ConeGeometry(1.9, 0.75, 10), mat(0xe2607a), 0, 3.35, 0);
    umb.add(canopy);
    var canopy2 = mesh(new T.ConeGeometry(1.25, 0.6, 10), mat(0xffffff), 0, 3.5, 0);
    umb.add(canopy2);
    beach.add(umb);
    var ball = sphere(0.55, mat(0xffd166), -3.6, 0.55, -1.6);
    beach.add(ball);
    beach.add(sphere(0.56, mat(0xe2607a), -3.6, 0.55, -1.6, 0.45, 1, 1));
    var bucket = mesh(new T.CylinderGeometry(0.42, 0.3, 0.6, 14, 1, true),
      mat(0x3a9bd5, { side: T.DoubleSide }), -2.7, 0.3, -0.9);
    beach.add(bucket);
    beach.visible = false; room.add(beach); this.beach = beach;

    var snow = new T.Group();
    var man = new T.Group(); man.position.set(3.6, 0, -2.7);
    man.add(sphere(0.85, mat(0xffffff), 0, 0.8, 0, 1, 0.9, 1));
    man.add(sphere(0.58, mat(0xffffff), 0, 1.95, 0));
    man.add(sphere(0.42, mat(0xffffff), 0, 2.85, 0));
    var carrot = mesh(new T.ConeGeometry(0.11, 0.55, 8), mat(0xe67e22), 0, 2.82, 0.55);
    carrot.rotation.x = Math.PI / 2; man.add(carrot);
    man.add(sphere(0.06, mat(0x2b2430), -0.15, 3, 0.38));
    man.add(sphere(0.06, mat(0x2b2430), 0.15, 3, 0.38));
    var manScarf = mesh(new T.TorusGeometry(0.4, 0.13, 10, 24), mat(0xe2607a), 0, 2.45, 0);
    manScarf.rotation.x = Math.PI / 2; man.add(manScarf);
    snow.add(man);
    [-4.4, -3.4].forEach(function (px, i) {
      var pine = new T.Group(); pine.position.set(px, 0, -3.1 + i * 0.5);
      pine.add(mesh(new T.CylinderGeometry(0.16, 0.24, 1, 8), mat(0x8a5a3b), 0, 0.5, 0));
      pine.add(mesh(new T.ConeGeometry(1.05, 1.9, 12), mat(0x2e7d5b), 0, 1.8, 0));
      pine.add(mesh(new T.ConeGeometry(0.78, 1.5, 12), mat(0x35936a), 0, 2.9, 0));
      pine.add(mesh(new T.ConeGeometry(0.5, 1.1, 12), mat(0xffffff), 0, 3.9, 0));
      snow.add(pine);
    });
    snow.visible = false; room.add(snow); this.snow = snow;

    var space = new T.Group();
    var planet = sphere(1.5, mat(0x8f6fd8, { roughness: 0.6 }), -3.5, 5.2, -4.3);
    planet.castShadow = false; space.add(planet);
    var ring = mesh(new T.TorusGeometry(2.15, 0.16, 8, 40),
      mat(0xffd166, { roughness: 0.4 }), -3.5, 5.2, -4.3);
    ring.rotation.x = Math.PI / 2.4; ring.castShadow = false; space.add(ring);
    space.add(sphere(0.5, mat(0xbcd6ff), 4.6, 5.8, -4.3));
    var rocket = new T.Group(); rocket.position.set(3.35, 0, -2.9); rocket.rotation.z = -0.12;
    rocket.add(mesh(new T.CylinderGeometry(0.55, 0.65, 2.2, 16), mat(0xf2f5f9), 0, 1.5, 0));
    rocket.add(mesh(new T.ConeGeometry(0.55, 1, 16), mat(0xe2607a), 0, 3.1, 0));
    rocket.add(sphere(0.26, mat(0x9fd8ef, { roughness: 0.15 }), 0, 2, 0.52, 1, 1, 0.5));
    [-1, 1].forEach(function (side) {
      var fin = mesh(new T.BoxGeometry(0.12, 0.9, 0.55), mat(0xe2607a), 0.68 * side, 0.75, 0);
      fin.rotation.z = 0.35 * side; rocket.add(fin);
    });
    space.add(rocket);
    space.visible = false; room.add(space); this.space = space;

    this.scene.add(room);
  };

  PadiPet.prototype._buildCharacter = function () {
    this.mats = {
      fur: mat(0xf59e4c), belly: mat(0xfff1dd), stripe: mat(0xd97c26),
      ear: mat(0xffc4b8), nose: mat(0xe2607a), dark: mat(0x2b2430, { roughness: 0.4 }),
      white: mat(0xffffff, { roughness: 0.35 }),
      cheek: mat(0xff9db0, { transparent: true, opacity: 0.75 })
    };
    var root = new T.Group(); this.root = root;
    var body = new T.Group(); body.position.y = 0; this.body = body; root.add(body);

    // torso
    var torso = sphere(1.05, this.mats.fur, 0, 1.25, 0, 0.92, 1.05, 0.85);
    torso.name = "body"; body.add(torso); this.torso = torso;
    var belly = sphere(0.78, this.mats.belly, 0, 1.12, 0.52, 0.78, 1, 0.62);
    belly.name = "belly"; body.add(belly); this.bellyMesh = belly;

    // stripes (pattern toggle)
    this.stripes = new T.Group();
    for (var i = 0; i < 3; i++) {
      var st = mesh(new T.TorusGeometry(0.94 - i * 0.1, 0.055, 8, 32, Math.PI * 0.9), this.mats.stripe, 0, 1.75 - i * 0.42, 0.06);
      st.rotation.set(0.5, 0, Math.PI * 1.05); st.scale.set(1, 1, 0.8);
      this.stripes.add(st);
    }
    body.add(this.stripes);

    // legs / feet
    this.legs = [];
    [-1, 1].forEach(function (side) {
      var leg = new T.Group(); leg.position.set(0.48 * side, 0.55, 0.1);
      var foot = sphere(0.34, this.mats.fur, 0, -0.38, 0.22, 0.9, 0.55, 1.35);
      foot.name = "body"; leg.add(foot);
      [-0.14, 0, 0.14].forEach(function (dx) {
        leg.add(sphere(0.09, this.mats.ear, dx, -0.5, 0.62, 1, 0.6, 0.6));
      }, this);
      body.add(leg); this.legs.push(leg);
    }, this);

    // arms (shoulder pivots)
    this.arms = [];
    [-1, 1].forEach(function (side) {
      var arm = new T.Group(); arm.position.set(0.88 * side, 1.72, 0.05);
      var upper = mesh(new T.CylinderGeometry(0.21, 0.17, 0.95, 14), this.mats.fur, 0.12 * side, -0.42, 0);
      upper.rotation.z = 0.28 * side; upper.name = "body"; arm.add(upper);
      var paw = sphere(0.27, this.mats.belly, 0.28 * side, -0.92, 0.05, 1, 0.9, 1);
      paw.name = "body"; arm.add(paw);
      arm.rotation.z = 0.35 * side;
      body.add(arm); this.arms.push(arm);
    }, this);

    // tail (curved tube, wagged from base)
    var tailGroup = new T.Group(); tailGroup.position.set(0.55, 0.75, -0.75);
    var curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0), new T.Vector3(0.75, 0.1, -0.5),
      new T.Vector3(1.15, 0.75, -0.55), new T.Vector3(1.05, 1.45, -0.3)
    ]);
    var tail = mesh(new T.TubeGeometry(curve, 20, 0.17, 10), this.mats.fur);
    tailGroup.add(tail);
    var tailTip = sphere(0.21, this.mats.belly, 1.05, 1.5, -0.3);
    tailGroup.add(tailTip); this.tailTip = tailTip;
    body.add(tailGroup); this.tail = tailGroup;

    // head
    var head = new T.Group(); head.position.set(0, 2.85, 0); this.head = head; body.add(head);
    var skull = sphere(1.12, this.mats.fur, 0, 0, 0, 1, 0.94, 0.92);
    skull.name = "head"; head.add(skull);
    // forehead stripes
    this.headStripes = new T.Group();
    [-0.34, 0, 0.34].forEach(function (dx) {
      var hs = mesh(new T.BoxGeometry(0.13, 0.42, 0.08), this.mats.stripe, dx, 0.82, 0.78);
      hs.rotation.x = -0.5; this.headStripes.add(hs);
    }, this);
    head.add(this.headStripes);
    // muzzle + nose + mouth
    var muzzle = sphere(0.52, this.mats.belly, 0, -0.42, 0.78, 1.15, 0.72, 0.8);
    muzzle.name = "head"; head.add(muzzle);
    var nose = sphere(0.15, this.mats.nose, 0, -0.22, 1.18, 1.25, 0.75, 0.7);
    head.add(nose);
    this.mouth = mesh(new T.TorusGeometry(0.17, 0.045, 8, 20, Math.PI), this.mats.dark, 0, -0.52, 1.12);
    this.mouth.rotation.z = Math.PI; this.mouth.castShadow = false;
    head.add(this.mouth);
    this.mouthOpen = sphere(0.16, mat(0x8a3b4d), 0, -0.58, 1.15, 1, 0.4, 0.45);
    this.mouthOpen.visible = false; head.add(this.mouthOpen);
    /* Day 3 mouth shapes: flat line, O mouth, tongue, teeth. */
    this.mouthLine = mesh(new T.CylinderGeometry(0.035, 0.035, 0.38, 10),
      this.mats.dark, 0, -0.58, 1.14);
    this.mouthLine.rotation.z = Math.PI / 2;
    this.mouthLine.castShadow = false; this.mouthLine.visible = false;
    head.add(this.mouthLine);
    this.mouthO = mesh(new T.TorusGeometry(0.115, 0.042, 10, 22),
      this.mats.dark, 0, -0.6, 1.14);
    this.mouthO.castShadow = false; this.mouthO.visible = false;
    head.add(this.mouthO);
    this.tongue = sphere(0.15, mat(0xff8fab, { roughness: 0.45 }), 0, -0.74, 1.1, 1, 0.45, 0.5);
    this.tongue.rotation.x = 0.35; this.tongue.castShadow = false;
    this.tongue.visible = false; head.add(this.tongue);
    this.teeth = mesh(new T.BoxGeometry(0.3, 0.11, 0.05), this.mats.white, 0, -0.5, 1.16);
    this.teeth.castShadow = false; this.teeth.visible = false;
    head.add(this.teeth);
    // cheeks (blush strength is an expression channel)
    this.cheeks = [];
    [-1, 1].forEach(function (side) {
      var ch = sphere(0.2, this.mats.cheek, 0.72 * side, -0.38, 0.82, 1, 0.7, 0.4);
      ch.castShadow = false; head.add(ch); this.cheeks.push(ch);
    }, this);
    // whiskers
    var whiskerMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
    [-1, 1].forEach(function (side) {
      for (var w = 0; w < 3; w++) {
        var pts = [new T.Vector3(0.45 * side, -0.35 + w * 0.09, 1.05),
                   new T.Vector3(1.25 * side, -0.45 + w * 0.16, 0.85)];
        head.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), whiskerMat));
      }
    });
    // eyes: white + gaze group (iris/pupil/glint or heart/star pupils),
    // happy-arc closed eyes and fur eyelids are expression channels.
    this.eyes = []; this.pupils = []; this.irises = [];
    this.gazeGroups = []; this.heartPupils = []; this.starPupils = [];
    this.happyArcs = []; this.lids = [];
    [-1, 1].forEach(function (side) {
      var eye = new T.Group(); eye.position.set(0.42 * side, 0.18, 0.94);
      var white = sphere(0.27, this.mats.white, 0, 0, 0, 0.9, 1.15, 0.55);
      white.name = "head"; eye.add(white);
      var gaze = new T.Group(); eye.add(gaze); this.gazeGroups.push(gaze);
      var iris = sphere(0.16, mat(0x3a7bd5, { roughness: 0.25 }), 0, 0, 0.1, 0.9, 1.15, 0.5);
      gaze.add(iris); this.irises.push(iris);
      var pupil = sphere(0.085, this.mats.dark, 0, 0, 0.17, 0.8, 1.3, 0.5);
      gaze.add(pupil); this.pupils.push(pupil);
      var glint = sphere(0.045, this.mats.white, 0.06, 0.09, 0.22);
      glint.castShadow = false; gaze.add(glint);
      var heart = heartMesh(0.34, 0xff5c8f);
      heart.position.set(0, 0.02, 0.24); heart.visible = false;
      gaze.add(heart); this.heartPupils.push(heart);
      var star = starMesh(0.36, 0xff9f1c);
      star.position.set(0, 0, 0.24); star.visible = false;
      gaze.add(star); this.starPupils.push(star);
      head.add(eye); this.eyes.push(eye);
      var arc = mesh(new T.TorusGeometry(0.19, 0.045, 8, 20, Math.PI),
        this.mats.dark, 0.42 * side, 0.13, 1.13);
      arc.castShadow = false; arc.visible = false;
      head.add(arc); this.happyArcs.push(arc);
      var lid = sphere(0.27, this.mats.fur, 0.42 * side, 0.55, 0.96, 0.95, 0.3, 0.5);
      lid.castShadow = false; head.add(lid); this.lids.push(lid);
    }, this);
    // brows
    this.brows = [];
    [-1, 1].forEach(function (side) {
      var brow = mesh(new T.BoxGeometry(0.34, 0.055, 0.06), this.mats.stripe, 0.42 * side, 0.58, 0.98);
      brow.rotation.z = -0.12 * side; head.add(brow); this.brows.push(brow);
    }, this);
    /* Day 3 face props: tears, sweat drop, anger vein, sparkles, ? / ! */
    function droplet(color, size) {
      var g = new T.Group();
      var m = mat(color, { transparent: true, opacity: 0, roughness: 0.15 });
      var bodyD = sphere(size, m, 0, 0, 0, 0.8, 1.15, 0.6);
      bodyD.castShadow = false; g.add(bodyD);
      var tip = mesh(new T.ConeGeometry(size * 0.72, size * 1.7, 12), m, 0, size * 1.25, 0);
      tip.castShadow = false; g.add(tip);
      g.userData.mat = m;
      return g;
    }
    this.tears = [];
    [-1, 1].forEach(function (side) {
      var tear = droplet(0x7fc8f8, 0.085);
      tear.position.set(0.5 * side, -0.16, 1.06);
      tear.visible = false; head.add(tear); this.tears.push(tear);
    }, this);
    this.sweat = droplet(0x9fd8ef, 0.11);
    this.sweat.position.set(0.94, 0.66, 0.8);
    this.sweat.rotation.z = -0.35; this.sweat.visible = false;
    head.add(this.sweat);
    this.vein = new T.Group();
    var veinMat = mat(0xe2607a, { transparent: true, opacity: 0, roughness: 0.4 });
    [0.7, -0.7].forEach(function (rz) {
      var bar = mesh(new T.CylinderGeometry(0.045, 0.045, 0.36, 10), veinMat, 0, 0, 0);
      bar.rotation.z = rz; bar.castShadow = false;
      var capA = sphere(0.055, veinMat, Math.sin(rz) * -0.18, Math.cos(rz) * 0.18, 0);
      var capB = sphere(0.055, veinMat, Math.sin(rz) * 0.18, Math.cos(rz) * -0.18, 0);
      capA.castShadow = capB.castShadow = false;
      this.vein.add(bar); this.vein.add(capA); this.vein.add(capB);
    }, this);
    this.vein.position.set(-0.66, 0.8, 1.0);
    this.vein.visible = false; this.veinMat = veinMat;
    head.add(this.vein);
    this.sparkles = [];
    var sparkTex = sparkleTexture();
    [[-1.08, 0.78, 0.5], [1.08, 0.78, 0.5], [-0.92, -0.08, 0.72], [0.92, -0.08, 0.72]]
      .forEach(function (pos, i) {
        var sp = new T.Sprite(new T.SpriteMaterial({
          map: sparkTex, color: i % 2 ? 0xffd166 : 0xfff3b0,
          transparent: true, opacity: 0, depthWrite: false }));
        sp.position.set(pos[0], pos[1], pos[2]);
        sp.scale.set(0.36, 0.36, 1); sp.visible = false;
        sp.userData.seed = i * 1.7;
        head.add(sp); this.sparkles.push(sp);
      }, this);
    this.markQ = textSprite("?", "#ffd166", 0.62);
    this.markQ.position.set(1.04, 1.06, 0.55); this.markQ.visible = false;
    head.add(this.markQ);
    this.markBang = textSprite("!", "#ff7b7b", 0.62);
    this.markBang.position.set(1.04, 1.06, 0.55); this.markBang.visible = false;
    head.add(this.markBang);
    // ears
    this.ears = [];
    [-1, 1].forEach(function (side) {
      var ear = new T.Group(); ear.position.set(0.68 * side, 0.82, 0);
      var outer = mesh(new T.ConeGeometry(0.42, 0.85, 18), this.mats.fur, 0, 0.34, 0);
      outer.scale.z = 0.55; outer.name = "head"; ear.add(outer);
      var inner = mesh(new T.ConeGeometry(0.24, 0.52, 14), this.mats.ear, 0, 0.28, 0.13);
      inner.scale.z = 0.4; ear.add(inner);
      ear.rotation.z = -0.28 * side;
      head.add(ear); this.ears.push(ear);
    }, this);
    // tuft
    for (var tu = -1; tu <= 1; tu++) {
      var tuft = mesh(new T.ConeGeometry(0.11, 0.42, 8), this.mats.stripe, tu * 0.16, 1.12, 0);
      tuft.rotation.z = -tu * 0.35; head.add(tuft);
    }

    this._buildOutfits(head, body);
    /* Day 8: placement group lets the photo studio drag/scale Padi
       without fighting the animation rig, which owns root. */
    this.placement = new T.Group();
    this.placement.add(root);
    this.scene.add(this.placement);
  };

  /* Day 6 shop wardrobe: combinable slots (hat / eyes / neck / body).
     Tintable pieces register their materials so one colour choice
     recolours everything worn (shade < 1 = darker companion tone). */
  PadiPet.prototype._buildOutfits = function (head, body) {
    this.outfits = {};
    this.tintMats = [];
    var self = this;
    function tintMat(shade, opts) {
      var m = mat(0xe2607a, opts || {});
      self.tintMats.push({ mat: m, shade: shade == null ? 1 : shade });
      return m;
    }
    var gold = mat(0xffc93c, { metalness: 0.85, roughness: 0.25 });
    var dark = mat(0x2b2430, { roughness: 0.3 });
    function add(name, group, parent) {
      group.visible = false; (parent || head).add(group); self.outfits[name] = group;
      return group;
    }

    /* ---- hats ---- */
    var cap = new T.Group();
    var dome = mesh(new T.SphereGeometry(0.98, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), tintMat(1), 0, 0.34, -0.05);
    dome.scale.set(1, 0.85, 0.95); cap.add(dome);
    var brim = mesh(new T.CylinderGeometry(0.62, 0.68, 0.08, 20), tintMat(0.78), 0, 0.52, 0.95);
    brim.scale.set(1.15, 1, 0.9); cap.add(brim);
    cap.add(sphere(0.13, mat(0xffd166), 0, 1.14, -0.05));
    add("cap", cap);

    var bow = new T.Group(); bow.position.set(0.78, 1.05, 0.45);
    [-1, 1].forEach(function (side) {
      var wing = sphere(0.26, tintMat(1), 0.24 * side, 0, 0, 1.25, 0.75, 0.45);
      wing.rotation.z = 0.4 * side; bow.add(wing);
    });
    bow.add(sphere(0.14, tintMat(0.78), 0, 0, 0.08));
    add("bow", bow);

    var flower = new T.Group(); flower.position.set(-0.85, 0.92, 0.42);
    flower.rotation.set(-0.3, -0.5, 0.2);
    for (var fp = 0; fp < 5; fp++) {
      var a = fp / 5 * Math.PI * 2;
      flower.add(sphere(0.17, tintMat(1), Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0, 1, 1, 0.45));
    }
    flower.add(sphere(0.15, mat(0xffd166), 0, 0, 0.07, 1, 1, 0.6));
    add("flower", flower);

    var beanie = new T.Group();
    var knit = mesh(new T.SphereGeometry(1.02, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), tintMat(1), 0, 0.3, -0.04);
    knit.scale.set(1, 0.92, 0.96); beanie.add(knit);
    var band = mesh(new T.CylinderGeometry(1.04, 1.06, 0.34, 24, 1, true),
      tintMat(0.78, { side: T.DoubleSide }), 0, 0.48, -0.02);
    band.scale.set(1, 1, 0.94); beanie.add(band);
    beanie.add(sphere(0.24, mat(0xffffff), 0, 1.32, -0.04));
    add("beanie", beanie);

    var party = new T.Group(); party.position.set(0.25, 0.95, 0); party.rotation.z = -0.14;
    party.add(mesh(new T.ConeGeometry(0.62, 1.35, 20), mat(0x8f6fd8), 0, 0.6, 0));
    [0.18, 0.55, 0.9].forEach(function (hy, i) {
      var stripe = mesh(new T.TorusGeometry(0.55 - i * 0.17, 0.07, 8, 24),
        mat(i % 2 ? 0xffd166 : 0x5ec8d8), 0, hy, 0);
      stripe.rotation.x = Math.PI / 2; party.add(stripe);
    });
    party.add(sphere(0.19, mat(0xffd166), 0, 1.36, 0));
    add("party", party);

    var phones = new T.Group();
    var headBand = mesh(new T.TorusGeometry(1.08, 0.09, 10, 32, Math.PI), tintMat(0.85), 0, 0.18, 0);
    headBand.rotation.z = 0; phones.add(headBand);
    [-1, 1].forEach(function (side) {
      var cup = mesh(new T.CylinderGeometry(0.42, 0.42, 0.3, 20), tintMat(1), 1.08 * side, 0.12, 0);
      cup.rotation.z = Math.PI / 2; phones.add(cup);
      var pad = mesh(new T.CylinderGeometry(0.3, 0.3, 0.34, 20), dark, 1.08 * side, 0.12, 0);
      pad.rotation.z = Math.PI / 2; phones.add(pad);
    });
    add("headphones", phones);

    var wizard = new T.Group(); wizard.position.set(0, 0.72, -0.05); wizard.rotation.z = 0.07;
    var wBrim = mesh(new T.CylinderGeometry(1.25, 1.32, 0.1, 26), mat(0x4a3a8a), 0, 0, 0);
    wBrim.scale.set(1, 1, 0.94); wizard.add(wBrim);
    var wCone = mesh(new T.ConeGeometry(0.82, 1.9, 22), mat(0x5b4a9e), 0, 0.95, 0);
    wCone.rotation.z = -0.1; wizard.add(wCone);
    var wTip = mesh(new T.ConeGeometry(0.3, 0.7, 14), mat(0x5b4a9e), 0.32, 1.95, 0);
    wTip.rotation.z = -0.85; wizard.add(wTip);
    [[-0.3, 0.7, 0.62], [0.28, 1.15, 0.45], [-0.12, 1.45, 0.3]].forEach(function (pos) {
      var st = starMesh(0.3, 0xffd166); st.position.set(pos[0], pos[1], pos[2]); wizard.add(st);
    });
    add("wizard", wizard);

    var crown = new T.Group(); crown.position.set(0, 1.02, 0); crown.rotation.z = 0.06;
    crown.add(mesh(new T.CylinderGeometry(0.72, 0.78, 0.42, 20, 1, true),
      mat(0xffc93c, { metalness: 0.85, roughness: 0.25, side: T.DoubleSide }), 0, 0, 0));
    for (var cp = 0; cp < 6; cp++) {
      var ca = cp / 6 * Math.PI * 2;
      var point = mesh(new T.ConeGeometry(0.17, 0.48, 8), gold,
        Math.cos(ca) * 0.7, 0.42, Math.sin(ca) * 0.7);
      crown.add(point);
      crown.add(sphere(0.09, gold, Math.cos(ca) * 0.7, 0.7, Math.sin(ca) * 0.7));
    }
    [[0, 0.78, 0xe2607a], [-0.55, 0.55, 0x3a9bd5], [0.55, 0.55, 0x2fbf9a]].forEach(function (g) {
      crown.add(sphere(0.13, mat(g[2], { roughness: 0.2 }), g[0], 0, g[1], 1, 1.25, 0.5));
    });
    add("crown", crown);

    var halo = new T.Group(); halo.position.set(0, 1.62, 0);
    var haloRing = mesh(new T.TorusGeometry(0.55, 0.07, 10, 36),
      mat(0xffe27a, { emissive: 0xffc93c, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 }), 0, 0, 0);
    haloRing.rotation.x = Math.PI / 2 - 0.22; haloRing.castShadow = false;
    halo.add(haloRing);
    add("halo", halo);

    /* ---- eyes ---- */
    var glasses = new T.Group();
    [-1, 1].forEach(function (side) {
      glasses.add(mesh(new T.TorusGeometry(0.34, 0.05, 10, 28), dark, 0.42 * side, 0.18, 1.08));
      var lens = mesh(new T.CircleGeometry(0.32, 24),
        mat(0x9fd8ef, { transparent: true, opacity: 0.28, roughness: 0.1 }), 0.42 * side, 0.18, 1.07);
      lens.castShadow = false; glasses.add(lens);
    });
    glasses.add(mesh(new T.BoxGeometry(0.24, 0.06, 0.06), dark, 0, 0.26, 1.08));
    add("glasses", glasses);

    var shades = new T.Group();
    [-1, 1].forEach(function (side) {
      var lensS = sphere(0.36, mat(0x1c2233, { roughness: 0.15, metalness: 0.4 }),
        0.44 * side, 0.18, 1.02, 1.1, 0.95, 0.42);
      shades.add(lensS);
      var armS = mesh(new T.BoxGeometry(0.07, 0.07, 0.95), dark, 0.86 * side, 0.34, 0.55);
      shades.add(armS);
    });
    shades.add(mesh(new T.BoxGeometry(0.3, 0.08, 0.08), dark, 0, 0.32, 1.1));
    add("sunglasses", shades);

    var starShades = new T.Group();
    [-1, 1].forEach(function (side) {
      var star = starMesh(0.95, 0xffc93c);
      star.position.set(0.44 * side, 0.2, 1.1); starShades.add(star);
      var dot = sphere(0.11, dark, 0.44 * side, 0.2, 1.16, 1, 1, 0.5);
      starShades.add(dot);
    });
    starShades.add(mesh(new T.BoxGeometry(0.26, 0.07, 0.07), gold, 0, 0.3, 1.1));
    add("starshades", starShades);

    var mask = new T.Group();
    var maskBand = sphere(1.13, tintMat(1), 0, 0.2, 0.06, 1, 0.42, 0.94);
    mask.add(maskBand);
    [-1, 1].forEach(function (side) {
      var hole = sphere(0.3, mat(0xffffff, { roughness: 0.35 }), 0.42 * side, 0.2, 1.0, 0.95, 1.1, 0.4);
      mask.add(hole);
      mask.add(sphere(0.13, dark, 0.42 * side, 0.2, 1.12, 0.85, 1.25, 0.4));
    });
    add("mask", mask);

    /* ---- neck (on body) ---- */
    var chain = new T.Group();
    var loop = mesh(new T.TorusGeometry(0.72, 0.07, 10, 36), gold, 0, 2.05, 0.28);
    loop.rotation.x = 1.15; chain.add(loop);
    chain.add(sphere(0.19, gold, 0, 1.52, 0.92, 1, 1.15, 0.45));
    add("chain", chain, body);

    var scarf = new T.Group();
    var wrap = mesh(new T.TorusGeometry(0.78, 0.24, 12, 30), tintMat(1), 0, 2.12, 0.05);
    wrap.rotation.x = Math.PI / 2 - 0.25; scarf.add(wrap);
    var tailScarf = mesh(new T.BoxGeometry(0.42, 1.05, 0.14), tintMat(0.82), 0.62, 1.55, 0.72);
    tailScarf.rotation.z = 0.14; scarf.add(tailScarf);
    add("scarf", scarf, body);

    var collar = new T.Group();
    var collarBand = mesh(new T.TorusGeometry(0.76, 0.13, 12, 32), tintMat(1), 0, 2.18, 0.1);
    collarBand.rotation.x = Math.PI / 2 - 0.3; collar.add(collarBand);
    collar.add(sphere(0.21, gold, 0, 1.82, 0.85));
    collar.add(mesh(new T.BoxGeometry(0.3, 0.05, 0.05), dark, 0, 1.74, 1.02));
    add("collar", collar, body);

    var bowtie = new T.Group(); bowtie.position.set(0, 2.02, 0.88);
    [-1, 1].forEach(function (side) {
      var wingB = sphere(0.27, tintMat(1), 0.3 * side, 0, 0, 1.3, 0.8, 0.45);
      wingB.rotation.z = 0.35 * side; bowtie.add(wingB);
    });
    bowtie.add(sphere(0.15, tintMat(0.78), 0, 0, 0.06));
    add("bowtie", bowtie, body);

    var medal = new T.Group();
    [-1, 1].forEach(function (side) {
      var ribbon = mesh(new T.BoxGeometry(0.3, 1.05, 0.06),
        mat(side < 0 ? 0xe2607a : 0x3a9bd5), 0.3 * side, 1.95, 0.72);
      ribbon.rotation.z = -0.42 * side; medal.add(ribbon);
    });
    var disc = mesh(new T.CylinderGeometry(0.42, 0.42, 0.1, 26), gold, 0, 1.38, 0.95);
    disc.rotation.x = Math.PI / 2 - 0.18; medal.add(disc);
    var mStar = starMesh(0.55, 0xffe27a); mStar.position.set(0, 1.38, 1.02); medal.add(mStar);
    add("medal", medal, body);

    /* ---- body ---- */
    var hoodie = new T.Group();
    var vest = sphere(1.08, tintMat(1), 0, 1.28, -0.06, 0.97, 1.02, 0.9);
    hoodie.add(vest);
    var pocket = mesh(new T.BoxGeometry(0.85, 0.42, 0.16), tintMat(0.82), 0, 0.82, 0.86);
    pocket.rotation.x = 0.15; hoodie.add(pocket);
    var hood = mesh(new T.TorusGeometry(0.62, 0.2, 12, 26, Math.PI), tintMat(0.9), 0, 2.28, -0.3);
    hood.rotation.set(0.5, 0, 0); hoodie.add(hood);
    [-1, 1].forEach(function (side) {
      var string = mesh(new T.CylinderGeometry(0.035, 0.035, 0.5, 6), mat(0xffffff),
        0.22 * side, 1.95, 0.88);
      string.rotation.z = 0.12 * side; hoodie.add(string);
    });
    add("hoodie", hoodie, body);

    var backpack = new T.Group(); backpack.position.set(0, 1.5, -0.98);
    var packBody = sphere(0.72, tintMat(1), 0, 0, 0, 0.95, 1.15, 0.62);
    backpack.add(packBody);
    backpack.add(sphere(0.42, tintMat(0.8), 0, -0.32, -0.42, 1, 0.85, 0.5));
    var flap = sphere(0.6, tintMat(0.88), 0, 0.52, -0.1, 1, 0.55, 0.7);
    backpack.add(flap);
    backpack.add(sphere(0.16, mat(0xffd166), 0, 0.18, -0.52, 1, 1, 0.5));
    add("backpack", backpack, body);

    var cape = new T.Group();
    var capeCloth = mesh(new T.CylinderGeometry(0.85, 1.55, 2.5, 22, 1, true,
      Math.PI - Math.PI * 0.58, Math.PI * 1.16),
      tintMat(1, { side: T.DoubleSide }), 0, 1.25, -0.12);
    cape.add(capeCloth);
    [-1, 1].forEach(function (side) {
      cape.add(sphere(0.14, gold, 0.62 * side, 2.2, 0.62));
    });
    add("cape", cape, body);

    var wings = new T.Group(); wings.position.set(0, 2.15, -0.72); wings.scale.set(1.3, 1.3, 1);
    [-1, 1].forEach(function (side) {
      var wingG = new T.Group(); wingG.rotation.z = 0.5 * side; wingG.rotation.y = -0.45 * side;
      [[0.85, 0.35, 0.62], [0.7, 0.05, 0.5], [0.52, -0.28, 0.4]].forEach(function (f, i) {
        var feather = sphere(f[2], mat(i % 2 ? 0xe8f2ff : 0xffffff, { roughness: 0.6 }),
          f[0] * side, f[1], -0.05 * i, 1.5, 0.55, 0.22);
        feather.rotation.z = (0.35 - i * 0.3) * side;
        wingG.add(feather);
      });
      wings.add(wingG);
    });
    add("wings", wings, body);
  };

  PadiPet.prototype._buildProps = function () {
    // microphone (sing)
    var mic = new T.Group();
    mic.add(mesh(new T.CylinderGeometry(0.09, 0.11, 0.85, 12), mat(0x333a4a), 0, -0.3, 0));
    mic.add(sphere(0.3, mat(0x9aa7b8, { metalness: 0.5, roughness: 0.35 }), 0, 0.32, 0));
    mic.add(mesh(new T.TorusGeometry(0.3, 0.045, 8, 24), mat(0xffc93c, { metalness: 0.7, roughness: 0.3 }), 0, 0.32, 0));
    mic.position.set(1.15, 1.9, 0.75); mic.rotation.z = -0.5;
    mic.visible = false; this.body.add(mic); this.mic = mic;
    // food bowl + fish
    var food = new T.Group(); food.position.set(0, 0.32, 1.55);
    var bowl = mesh(new T.CylinderGeometry(0.62, 0.42, 0.4, 20, 1, true),
      mat(0xe2607a, { side: T.DoubleSide }), 0, 0, 0);
    food.add(bowl);
    food.add(sphere(0.5, mat(0xf3ddba), 0, 0.14, 0, 1, 0.45, 1));
    var fishBody = sphere(0.3, mat(0x7fb8d8), 0.1, 0.34, 0, 1.5, 0.7, 0.5);
    fishBody.rotation.z = 0.4; food.add(fishBody);
    var fishTail = mesh(new T.ConeGeometry(0.2, 0.4, 4), mat(0x5a9bc4), -0.42, 0.42, 0);
    fishTail.rotation.z = 1.2; food.add(fishTail);
    food.visible = false; this.scene.add(food); this.foodProp = food;
    // cup (drink)
    var cup = new T.Group();
    cup.add(mesh(new T.CylinderGeometry(0.3, 0.24, 0.55, 16, 1, true), mat(0x3a9bd5, { side: T.DoubleSide }), 0, 0, 0));
    cup.add(sphere(0.27, mat(0xffffff), 0, 0.24, 0, 1, 0.3, 1));
    cup.position.set(0.85, 1.55, 0.8); cup.visible = false;
    this.body.add(cup); this.cup = cup;
    // bubbles (bath)
    this.bubbleGroup = new T.Group();
    for (var i = 0; i < 22; i++) {
      var b = sphere(0.12 + Math.random() * 0.2,
        mat(0xcfefff, { transparent: true, opacity: 0.55, roughness: 0.1 }),
        (Math.random() - 0.5) * 2.6, 0.4 + Math.random() * 2.6, 0.5 + Math.random() * 0.9);
      b.castShadow = false; this.bubbleGroup.add(b); this.bubbles.push(b);
    }
    this.bubbleGroup.visible = false; this.scene.add(this.bubbleGroup);
    // zzz + dizzy stars
    this.zzz = textSprite("Z z z", "#bcd6ff", 1.1);
    this.zzz.position.set(1.2, 4.3, 0.5); this.zzz.visible = false;
    this.scene.add(this.zzz);
    this.dizzy = new T.Group();
    for (var d = 0; d < 3; d++) {
      var star = new T.Sprite(new T.SpriteMaterial({
        map: sparkleTexture(), color: 0xffd166, transparent: true, depthWrite: false }));
      star.scale.set(0.5, 0.5, 1);
      star.userData.angle = d * (Math.PI * 2 / 3);
      this.dizzy.add(star);
    }
    this.dizzy.position.set(0, 4.35, 0.4); this.dizzy.visible = false;
    this.scene.add(this.dizzy);
    // hearts (love / poke belly)
    this.hearts = new T.Group();
    var heartTex = heartTexture();
    for (var h = 0; h < 5; h++) {
      var heart = new T.Sprite(new T.SpriteMaterial({
        map: heartTex, transparent: true, depthWrite: false }));
      heart.scale.set(0.45, 0.45, 1);
      heart.position.set((Math.random() - 0.5) * 2, 3 + Math.random(), 0.8);
      heart.userData.speed = 0.5 + Math.random() * 0.6;
      this.hearts.add(heart);
    }
    this.hearts.visible = false; this.scene.add(this.hearts);
    // soft dust puffs (walk steps, landings, zoomies)
    var pc = document.createElement("canvas"); pc.width = pc.height = 64;
    var pg = pc.getContext("2d");
    var grad = pg.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    pg.fillStyle = grad; pg.fillRect(0, 0, 64, 64);
    this.puffTexture = new T.CanvasTexture(pc);
  };

  PadiPet.prototype._spawnPuff = function (x, y, z, scale) {
    if (this.reducedMotion || this.puffs.length > 26) return;
    var sp = new T.Sprite(new T.SpriteMaterial({
      map: this.puffTexture, transparent: true, opacity: 0.5, depthWrite: false }));
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale * 0.7, 1);
    sp.userData.life = 0; sp.userData.grow = scale * 1.7;
    this.scene.add(sp); this.puffs.push(sp);
  };

  /* ---------- public API ---------- */
  PadiPet.prototype.setFur = function (name, pattern) {
    var f = FURS[name] || FURS.orange;
    this.mats.fur.color.setHex(f.fur);
    this.mats.belly.color.setHex(f.belly);
    this.mats.stripe.color.setHex(f.stripe);
    this.mats.ear.color.setHex(f.ear);
    this.stripes.visible = !!pattern;
    this.headStripes.visible = !!pattern;
    this.furName = name;
  };
  var OUTFIT_SLOTS = {
    cap: "hat", bow: "hat", flower: "hat", beanie: "hat", party: "hat",
    headphones: "hat", wizard: "hat", crown: "hat", halo: "hat",
    glasses: "eyes", sunglasses: "eyes", starshades: "eyes", mask: "eyes",
    chain: "neck", scarf: "neck", collar: "neck", bowtie: "neck", medal: "neck",
    hoodie: "body", backpack: "body", cape: "body", wings: "body"
  };
  /* Day 6: wear one piece per slot, all at once. */
  PadiPet.prototype.setEquipped = function (equipped) {
    equipped = equipped || {};
    this.equipped = { hat: null, eyes: null, neck: null, body: null };
    var self = this;
    Object.keys(this.outfits).forEach(function (k) { self.outfits[k].visible = false; });
    Object.keys(this.equipped).forEach(function (slot) {
      var id = equipped[slot];
      if (id && self.outfits[id] && OUTFIT_SLOTS[id] === slot) {
        self.outfits[id].visible = true;
        self.equipped[slot] = id;
      }
    });
    this.outfitName = this.equipped.hat || this.equipped.eyes ||
      this.equipped.neck || this.equipped.body || "none";
    return this.equipped;
  };
  PadiPet.prototype.wearing = function () {
    return Object.assign({}, this.equipped || {});
  };
  /* Legacy single-outfit call: wears that piece in its slot. */
  PadiPet.prototype.setOutfit = function (name) {
    var next = Object.assign({}, this.equipped || {});
    if (!name || name === "none") next = {};
    else if (OUTFIT_SLOTS[name]) next[OUTFIT_SLOTS[name]] = name;
    return this.setEquipped(next);
  };
  PadiPet.prototype.setTint = function (hex) {
    var base = new T.Color(hex || "#e2607a");
    (this.tintMats || []).forEach(function (entry) {
      entry.mat.color.copy(base).multiplyScalar(entry.shade);
    });
    this.tintHex = hex;
  };
  PadiPet.prototype.setRoom = function (name) {
    var r = ROOMS[name] || ROOMS.living;
    if (!this.scene.background) this.scene.background = new T.Color(r.bg);
    else this.scene.background.setHex(r.bg);
    if (this.scene.fog) this.scene.fog.color.setHex(r.fog);
    if (this.photoMode && this.photoBg === "clear") {
      this.scene.background = null; this.scene.fog = null;
    }
    this.wallMat.color.setHex(r.wall);
    this.floorMat.color.setHex(r.floor);
    this.rugMat.color.setHex(r.rug);
    var outdoor = name === "garden" || name === "beach" || name === "snow";
    this.garden.visible = name === "garden";
    if (this.beach) this.beach.visible = name === "beach";
    if (this.snow) this.snow.visible = name === "snow";
    if (this.space) this.space.visible = name === "space";
    this.wall.visible = !outdoor;
    this.stars.visible = name === "night" || name === "space";
    this.sofa.visible = !outdoor && name !== "space";
    if (this.lamp) this.lamp.visible = !outdoor && name !== "space";
    if (this.plant) this.plant.visible = name !== "beach" && name !== "snow" && name !== "space";
    this.windowGroup.visible = !outdoor && name !== "space";
    this.skyDisc.material.color.setHex(name === "night" ? 0xf4f0d8 : 0xffd94d);
    this.skyDisc.material.emissive.setHex(name === "night" ? 0xbfc8e8 : 0xffc21f);
    this.sun.intensity = name === "night" ? 0.4 : name === "space" ? 0.55 : 0.82;
    this.roomName = name;
  };
  /* Day 3: facial expressions. A transient expression (seconds > 0)
     melts back to the mood baseline when its timer runs out. */
  PadiPet.prototype._setBaselineFace = function () {
    var base = Face.expressionForMood(this.mood);
    this.expressionName = base.id;
    this.expressionTimer = 0;
    this.faceTarget = Face.paramsFor(base.id, base.intensity);
    this.onExpression(base.id);
  };
  PadiPet.prototype.setExpression = function (name, seconds, intensity) {
    if (!Face.isExpression(name)) return null;
    this.expressionName = name;
    this.expressionTimer = seconds == null ? 4 : seconds;
    this.faceTarget = Face.paramsFor(name, intensity == null ? 1 : intensity);
    this.onExpression(name);
    return name;
  };
  PadiPet.prototype.expression = function () { return this.expressionName; };
  PadiPet.prototype.faceParams = function () {
    return Object.assign({}, this.faceCurrent);
  };
  PadiPet.prototype.setMood = function (mood) {
    this.mood = mood;
    if (!(this.expressionTimer > 0)) this._setBaselineFace();
  };
  PadiPet.prototype.setSpeaking = function (on) {
    this.speaking = !!on;
    if (!on) this.mouthLevel = null;
  };
  /* Real lip-sync: 0..1.35 from live audio amplitude (null = fake flap). */
  PadiPet.prototype.setMouthLevel = function (v) {
    this.mouthLevel = (v == null ? null : Math.max(0, Math.min(1.35, v)));
    if (v != null) this.speaking = true;
  };
  PadiPet.prototype.mouthAmount = function () { return this._mouthSmooth; };

  var DURATIONS = {
    backflip: 1.5, sing: 4.2, dance: 4.4, wave: 1.8, jump: 0.9, spin: 1.3,
    sleep: 4.5, laugh: 2, eat: 3, drink: 2.4, bath: 3.2, fall: 2.6,
    sad: 2.4, happy: 2, pokeHead: 0.9, pokeBody: 0.9, pokeBelly: 1.3, hello: 1.8
  };
  PadiPet.prototype.play = function (action) {
    if (action === "walk") {
      var far = Anim.pickTarget(Math.random, this.pos, 2.1);
      this.walkTo(far.x, far.z);
      this.setExpression("curious", 2.6);
      return "walk";
    }
    if (!DURATIONS[action]) action = "wave";
    if (this.perfActive) this.stopPerformance();
    /* anticipation / reaction impulses feed the squash + ear springs */
    if (action === "pokeHead" || action === "pokeBody") this.squash.v -= 1.5;
    if (action === "pokeBelly") { this.squash.v -= 2; this.bellySpring.v += 3.2; }
    if (action === "jump" || action === "backflip") this.squash.v -= 1.7;
    if (action === "happy") this.squash.v -= 1.1;
    this.action = { name: action, t: 0, dur: DURATIONS[action] };
    this.mic.visible = action === "sing";
    this.foodProp.visible = action === "eat";
    this.cup.visible = action === "drink";
    this.bubbleGroup.visible = action === "bath";
    this.zzz.visible = action === "sleep";
    this.dizzy.visible = action === "fall";
    this.heartsAction = action === "happy" || action === "pokeBelly";
    var faceForAction = Face.expressionForAction(action);
    if (faceForAction) this.setExpression(faceForAction, DURATIONS[action] + 0.7);
    return action;
  };
  PadiPet.prototype.currentAction = function () {
    if (this.perfActive && this.performance)
      return this.performance.sing ? "sing" : "dance";
    if (this.action) return this.action.name;
    return this.walkSpeed > 0.12 ? "walk" : "idle";
  };
  /* Day 7: start a sing-along / dance performance. opts: {sing: bool,
     danceId: id|null, expression: face id}. The app feeds the beat with
     setPerformanceBeat() from its audio clock so body, lyrics and music
     stay locked together. */
  PadiPet.prototype.startPerformance = function (opts) {
    opts = opts || {};
    this.action = null;
    this.target = null; this.commandedWalk = false;
    this.performance = {
      sing: !!opts.sing,
      dance: opts.danceId && Music ? Music.danceById(opts.danceId) : null
    };
    this.perfActive = true;
    this.perfBeat = 0; this._perfLastBeat = -1;
    this.mic.visible = this.performance.sing;
    this.foodProp.visible = this.cup.visible = false;
    this.bubbleGroup.visible = this.zzz.visible = this.dizzy.visible = false;
    this.heartsAction = false;
    this.setExpression(opts.expression ||
      (this.performance.sing ? "joyful" : "playful"), 9999);
    return this.currentAction();
  };
  PadiPet.prototype.setPerformanceBeat = function (beat) {
    this.perfBeat = beat;
  };
  PadiPet.prototype.stopPerformance = function () {
    this.perfActive = false;
    this.mic.visible = false;
    this.speaking = false; this.mouthLevel = null;
    this._clearNotes();
    if (this.expressionTimer > 9000) this.expressionTimer = 0.4;
    this.pauseTimer = Math.max(this.pauseTimer, 1.2);
  };
  PadiPet.prototype.isPerforming = function () { return this.perfActive; };
  PadiPet.prototype.performanceMove = function () {
    if (!this.performance || !this.performance.dance || !Music) return null;
    return Music.dancePoseAt(this.performance.dance,
      Math.max(0, this.perfBeat)).move;
  };
  /* Day 2: movement modes + walking. */
  PadiPet.prototype.setMovement = function (mode) {
    this.movement = Anim.MOVEMENT[mode] ? mode : "wander";
    if (this.movement === "stay") { this.target = null; this.commandedWalk = false; }
    else this.pauseTimer = Math.min(this.pauseTimer, 0.6);
    return this.movement;
  };
  PadiPet.prototype.walkTo = function (x, z) {
    var c = Anim.clampToRoom(x, z);
    /* anticipation: a big turn starts with a crouch + ear flick,
       like he gathers himself before setting off */
    var want = Anim.headingFor(c.x - this.pos.x, c.z - this.pos.z);
    if (Math.abs(Anim.angleDelta(this.heading, want)) > 0.45 &&
        !this.reducedMotion) {
      this._turnAnticipation = 0.32;
      this.squash.v -= 0.9;
      this.earSprings[0].v += 1.8; this.earSprings[1].v += 1.8;
    }
    this.target = c; this.commandedWalk = true; this.pauseTimer = 0;
    return c;
  };
  /* Day 12: movement feel (calm / natural / bouncy). Switching gives
     a little ear-flick + settle so the change is visible at once. */
  PadiPet.prototype.setFeel = function (feel) {
    this.feel = Anim.normaliseFeel(feel);
    this.earSprings[0].v += 1.6; this.earSprings[1].v += 1.6;
    this.squash.v -= 0.7;
    return this.feel;
  };
  PadiPet.prototype.twitchEar = function (side) {
    var i = side === 1 ? 1 : 0;
    this.earSprings[i].v += 4.2;
    return i;
  };
  PadiPet.prototype.motionState = function () {
    return {
      feel: this.feel, breath: this.breathAmount,
      breathPhase: this.breathPhase, exertion: this.exertion,
      weightShift: this.weightShift, walkSpeed: this.walkSpeed,
      heading: this.heading, turnRate: this.turnRate || 0,
      gazeEye: { x: this.gaze.eyeX, y: this.gaze.eyeY },
      gazeHead: { x: this.gaze.headX, y: this.gaze.headY },
      earFlop: this.earFlop(), tailTipLag: this.tailTipSpring.x
    };
  };
  PadiPet.prototype.isWalking = function () { return this.walkSpeed > 0.12; };
  PadiPet.prototype.position = function () { return { x: this.pos.x, z: this.pos.z }; };
  PadiPet.prototype.squashAmount = function () { return this.squash.x; };
  PadiPet.prototype.earFlop = function () {
    return Math.max(Math.abs(this.earSprings[0].x), Math.abs(this.earSprings[1].x));
  };

  PadiPet.prototype.snapshot = function () {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  };
  /* Day 8 photo studio. setPhotoMode(true, "clear") hides the room and
     makes the canvas transparent so the camera / picture / gradient
     behind him shows through; "room" keeps his 3D room as backdrop.
     Leaving photo mode restores room, fog, position and placement. */
  PadiPet.prototype.setPhotoMode = function (on, bg) {
    if (on && !this.photoMode) {
      this._prePhoto = { x: this.pos.x, z: this.pos.z };
      this.pos = { x: 0, z: 0.2 };
      this.target = null; this.commandedWalk = false;
      if (this.perfActive) this.stopPerformance();
    }
    this.photoMode = !!on;
    if (on) this.photoBg = bg === "room" ? "room" : "clear";
    var clear = this.photoMode && this.photoBg === "clear";
    this.roomGroup.visible = !clear;
    if (clear) { this.scene.background = null; this.scene.fog = null; }
    else {
      var r = ROOMS[this.roomName] || ROOMS.living;
      this.scene.background = new T.Color(r.bg);
      this.scene.fog = new T.Fog(r.fog, 14, 26);
    }
    if (!on) {
      this.setPhotoPlacement({ x: 0, y: 0, scale: 1 });
      if (this._prePhoto) { this.pos = this._prePhoto; this._prePhoto = null; }
      this.pauseTimer = Math.max(this.pauseTimer, 1.2);
    }
    this.resize();
    return this.photoState();
  };
  PadiPet.prototype.setPhotoPlacement = function (p) {
    p = p || {};
    var c = {
      x: Math.max(-2.4, Math.min(2.4, isFinite(p.x) ? p.x : 0)),
      y: Math.max(-1.5, Math.min(1.9, isFinite(p.y) ? p.y : 0)),
      scale: Math.max(0.45, Math.min(1.8, isFinite(p.scale) ? p.scale : 1))
    };
    this.photoPlacement = c;
    if (this.placement) {
      this.placement.position.set(c.x, c.y, 0);
      this.placement.scale.set(c.scale, c.scale, c.scale);
    }
    return c;
  };
  PadiPet.prototype.photoState = function () {
    return { on: this.photoMode, bg: this.photoBg,
      placement: Object.assign({}, this.photoPlacement),
      roomVisible: this.roomGroup.visible,
      transparent: this.scene.background === null };
  };
  PadiPet.prototype.resize = function () {
    var parent = this.canvas.parentElement;
    var w = parent ? parent.clientWidth : this.canvas.clientWidth;
    var h = parent ? parent.clientHeight : this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = w < h ? (w / h < 0.62 ? 14.2 : 11.8) : 9.4; /* full-screen tall stage: pull back so he fits */
    this.camera.updateProjectionMatrix();
  };
  PadiPet.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    this.clock.getDelta();
    var self = this;
    (function loop() {
      if (!self.running) return;
      requestAnimationFrame(loop);
      var rawDt = self.clock.getDelta();
      /* Battery-saver frame cap: bank the time and update+render at
         the capped rate, so motion stays correct, just less often. */
      if (self.quality.fpsCap > 0) {
        self._capAccum += rawDt;
        if (self._capAccum < 1 / self.quality.fpsCap) return;
        rawDt = self._capAccum;
        self._capAccum = 0;
      }
      /* report the rendered-frame interval, cap included */
      self.onFrame(rawDt * 1000);
      var dt = Math.min(rawDt, 0.085);
      self.elapsed += dt;
      self._update(dt);
      self.renderer.render(self.scene, self.camera);
    })();
  };
  PadiPet.prototype.stop = function () { this.running = false; };

  PadiPet.prototype._bindPointer = function () {
    var self = this, ray = new T.Raycaster(), ndc = new T.Vector2();
    function toNdc(e) {
      var r = self.canvas.getBoundingClientRect();
      var cx = e.touches ? e.touches[0].clientX : e.clientX;
      var cy = e.touches ? e.touches[0].clientY : e.clientY;
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      return { x: ndc.x, y: ndc.y };
    }
    this.canvas.addEventListener("pointermove", function (e) {
      var p = toNdc(e); self.lookX = p.x; self.lookY = p.y;
      self.lastPointerAt = self.elapsed;
    });
    this.canvas.addEventListener("pointerdown", function (e) {
      var p = toNdc(e); self.lookX = p.x; self.lookY = p.y;
      self.lastPointerAt = self.elapsed;
      ray.setFromCamera(ndc, self.camera);
      var hits = ray.intersectObjects(self.root.children, true);
      for (var i = 0; i < hits.length; i++) {
        var name = hits[i].object.name;
        if (name === "head" || name === "body" || name === "belly") {
          self.onPoke(name);
          return;
        }
      }
      /* tapped the floor: walk there (tap high / far away still jumps) */
      var floorHit = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
      if (floorHit && Math.abs(floorHit.x) <= 3.4 &&
          floorHit.z >= -1.6 && floorHit.z <= 2.6) {
        self.walkTo(floorHit.x, floorHit.z);
        self.onPoke("floor");
        return;
      }
      self.onPoke("air");
    });
  };

  PadiPet.prototype._resetPose = function () {
    this.root.position.set(this.pos.x, 0, this.pos.z);
    this.root.rotation.set(0, this.heading, 0);
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
    this.head.rotation.set(0, 0, 0);
    this.head.position.set(0, 2.85, 0);
    this.arms[0].rotation.set(0, 0, -0.35);
    this.arms[1].rotation.set(0, 0, 0.35);
    this.arms[0].position.set(-0.88, 1.72, 0.05);
    this.arms[1].position.set(0.88, 1.72, 0.05);
    this.legs[0].rotation.set(0, 0, 0);
    this.legs[1].rotation.set(0, 0, 0);
    this.legs[0].position.set(-0.48, 0.55, 0.1);
    this.legs[1].position.set(0.48, 0.55, 0.1);
    if (this.tailTip) this.tailTip.position.set(1.05, 1.5, -0.3);
    this.ears[0].rotation.z = 0.28;
    this.ears[1].rotation.z = -0.28;
    this.brows[0].rotation.z = 0.12;
    this.brows[1].rotation.z = -0.12;
    this.brows[0].position.set(-0.42, 0.58, 0.98);
    this.brows[1].position.set(0.42, 0.58, 0.98);
    this.torso.scale.set(0.92, 1.05, 0.85);
  };

  /* Pose channels snapshot/blend: action poses fade in and out over the
     idle/walk pose instead of snapping (Day 2 smoother transitions). */
  PadiPet.prototype._snapshotPose = function () {
    var o = { rootP: this.root.position.clone(), rootR: this.root.rotation.clone(),
      bodyP: this.body.position.clone(), bodyR: this.body.rotation.clone(),
      bodyS: this.body.scale.clone(), headR: this.head.rotation.clone(),
      headY: this.head.position.y, headX: this.head.position.x,
      tailR: this.tail.rotation.clone(),
      arms: [], legs: [], armP: [], legP: [], ears: [], brows: [] };
    var i;
    for (i = 0; i < 2; i++) {
      o.arms.push(this.arms[i].rotation.clone());
      o.legs.push(this.legs[i].rotation.clone());
      o.armP.push(this.arms[i].position.clone());
      o.legP.push(this.legs[i].position.clone());
      o.ears.push(this.ears[i].rotation.z);
      o.brows.push(this.brows[i].rotation.z);
    }
    return o;
  };
  PadiPet.prototype._blendPose = function (from, w) {
    if (w >= 0.999) return;
    var L = Anim.lerp, i;
    this.root.position.set(L(from.rootP.x, this.root.position.x, w),
      L(from.rootP.y, this.root.position.y, w), L(from.rootP.z, this.root.position.z, w));
    this.root.rotation.set(L(from.rootR.x, this.root.rotation.x, w),
      L(from.rootR.y, this.root.rotation.y, w), L(from.rootR.z, this.root.rotation.z, w));
    this.body.position.set(L(from.bodyP.x, this.body.position.x, w),
      L(from.bodyP.y, this.body.position.y, w), L(from.bodyP.z, this.body.position.z, w));
    this.body.rotation.set(L(from.bodyR.x, this.body.rotation.x, w),
      L(from.bodyR.y, this.body.rotation.y, w), L(from.bodyR.z, this.body.rotation.z, w));
    this.body.scale.set(L(from.bodyS.x, this.body.scale.x, w),
      L(from.bodyS.y, this.body.scale.y, w), L(from.bodyS.z, this.body.scale.z, w));
    this.head.rotation.set(L(from.headR.x, this.head.rotation.x, w),
      L(from.headR.y, this.head.rotation.y, w), L(from.headR.z, this.head.rotation.z, w));
    this.head.position.y = L(from.headY, this.head.position.y, w);
    this.head.position.x = L(from.headX || 0, this.head.position.x, w);
    this.tail.rotation.set(L(from.tailR.x, this.tail.rotation.x, w),
      L(from.tailR.y, this.tail.rotation.y, w), L(from.tailR.z, this.tail.rotation.z, w));
    for (i = 0; i < 2; i++) {
      this.arms[i].rotation.set(L(from.arms[i].x, this.arms[i].x, w),
        L(from.arms[i].y, this.arms[i].y, w), L(from.arms[i].z, this.arms[i].z, w));
      this.legs[i].rotation.set(L(from.legs[i].x, this.legs[i].x, w),
        L(from.legs[i].y, this.legs[i].y, w), L(from.legs[i].z, this.legs[i].z, w));
      if (from.armP) this.arms[i].position.set(
        L(from.armP[i].x, this.arms[i].position.x, w),
        L(from.armP[i].y, this.arms[i].position.y, w),
        L(from.armP[i].z, this.arms[i].position.z, w));
      if (from.legP) this.legs[i].position.set(
        L(from.legP[i].x, this.legs[i].position.x, w),
        L(from.legP[i].y, this.legs[i].position.y, w),
        L(from.legP[i].z, this.legs[i].position.z, w));
      this.ears[i].rotation.z = L(from.ears[i], this.ears[i].z, w);
      this.brows[i].rotation.z = L(from.brows[i], this.brows[i].z, w);
    }
  };

  /* Apply the blended expression channels to the face rig. Called
     after look/blink/mouth amounts are known, before the action pose
     blends over the top. */
  PadiPet.prototype._applyFace = function (t, blinkFactor, speakingAmt) {
    var f = this.faceCurrent, i, side;
    for (i = 0; i < 2; i++) {
      side = i === 0 ? -1 : 1;
      var open = f.eyeOpen * blinkFactor;
      if (i === 1) open *= 1 - f.wink * 0.94;
      this.eyes[i].scale.set(f.eyeWide, Math.max(0.06, open), 1);
      this.eyes[i].visible = f.happyEyes < 0.65;
      this.happyArcs[i].visible = f.happyEyes > 0.25;
      this.happyArcs[i].scale.set(1, Math.max(0.1, f.happyEyes), 1);
      this.lids[i].position.y = 0.55 - f.lid * 0.27 -
        (1 - Math.min(open, 1)) * 0.1;
      this.lids[i].visible = f.happyEyes < 0.65;
      this.gazeGroups[i].position.x = this.gaze.eyeX * 0.055 + f.gazeX * 0.07;
      this.gazeGroups[i].position.y = this.gaze.eyeY * 0.055 + f.gazeY * 0.06;
      this.pupils[i].scale.set(0.8 * f.pupil, 1.3 * f.pupil, 0.5);
      var special = Math.max(f.heartEyes, f.starEyes);
      this.pupils[i].visible = special < 0.5;
      this.irises[i].visible = special < 0.5;
      this.heartPupils[i].visible = f.heartEyes > 0.08;
      this.heartPupils[i].scale.set(0.34 * f.heartEyes, 0.34 * f.heartEyes, 1);
      this.starPupils[i].visible = f.starEyes > 0.08;
      var starPulse = 1 + Math.sin(t * 5 + i) * 0.08;
      this.starPupils[i].scale.set(0.36 * f.starEyes * starPulse,
        0.36 * f.starEyes * starPulse, 1);
      this.starPupils[i].rotation.z = Math.sin(t * 2.2) * 0.18 * f.starEyes;
      /* brows: height, inner-end tilt (sad up / grumpy down), pinch */
      this.brows[i].position.set(side * (0.42 - f.browIn * 0.09),
        0.58 + f.browY * 0.17, 0.98);
      this.brows[i].rotation.z = -side * (0.1 + f.browTilt * 0.52);
      /* blush */
      var blush = 0.65 + f.cheek * 0.75;
      this.cheeks[i].scale.set(blush, 0.7 * blush, 0.4);
      /* ear droop / perk (secondary-motion springs add on top later) */
      this.ears[i].rotation.z += -side * f.earDroop * 0.42;
    }
    this.mats.cheek.opacity = 0.18 + f.cheek * 0.68;

    /* head: tilt, pitch, sleepy nod, grumpy tremble */
    this.head.rotation.z += f.headTilt +
      (this.reducedMotion ? 0 : Math.sin(t * 28) * 0.018 * f.shake);
    this.head.rotation.x += f.headPitch +
      (this.reducedMotion ? 0 : Math.max(0, Math.sin(t * 1.5)) * 0.09 * f.nod);

    /* mouth shape: speech wins, then O mouth, open grin, flat, arc */
    var totalOpen = Math.max(f.mouthOpen, speakingAmt);
    var showO = f.mouthRound > 0.35 && speakingAmt < 0.2;
    var showOpen = !showO && totalOpen > 0.18;
    this.mouthO.visible = showO;
    if (showO) {
      var oScale = f.mouthRound * (0.85 + totalOpen * 0.45);
      this.mouthO.scale.set(oScale, oScale * 1.15, 1);
    }
    this.mouthOpen.visible = showOpen;
    if (showOpen) {
      this.mouthOpen.scale.y = 0.3 + totalOpen * 0.75;
      this.mouthOpen.scale.x = f.mouthWidth * (1 + totalOpen * 0.18);
    }
    var flat = !showO && !showOpen && Math.abs(f.mouthCurve) < 0.18;
    this.mouthLine.visible = flat;
    if (flat) this.mouthLine.scale.set(1, f.mouthWidth, 1);
    this.mouth.visible = !showO && !showOpen && !flat;
    if (this.mouth.visible) {
      this.mouth.rotation.z = f.mouthCurve >= 0 ? Math.PI : 0;
      this.mouth.scale.set(f.mouthWidth, 0.35 + Math.abs(f.mouthCurve) * 0.85, 1);
      this.mouth.position.y = f.mouthCurve >= 0 ? -0.52 : -0.66;
    }
    this.teeth.visible = showOpen && f.teeth > 0.3;
    if (this.teeth.visible) this.teeth.scale.set(f.mouthWidth * f.teeth, 1, 1);
    this.tongue.visible = f.tongue > 0.1 && (showOpen || speakingAmt > 0.1);
    if (this.tongue.visible) {
      this.tongue.scale.set(1, 0.45 * f.tongue + 0.1, 0.5);
      this.tongue.position.y = -0.68 - f.tongue * 0.1;
    }

    /* face props */
    for (i = 0; i < 2; i++) {
      var frac = (t * 0.55 + i * 0.5) % 1;
      this.tears[i].visible = f.tear > 0.15;
      this.tears[i].position.y = -0.16 - frac * 0.6;
      this.tears[i].userData.mat.opacity = f.tear * (1 - frac) * 0.95;
    }
    var sweatFrac = (t * 0.4) % 1;
    this.sweat.visible = f.sweat > 0.15;
    this.sweat.position.y = 0.66 - sweatFrac * 0.42;
    this.sweat.userData.mat.opacity = f.sweat * (1 - sweatFrac * 0.7) * 0.95;
    this.vein.visible = f.vein > 0.12;
    var veinPulse = 1 + (this.reducedMotion ? 0 : Math.sin(t * 9) * 0.13 * f.vein);
    this.vein.scale.set(veinPulse, veinPulse, 1);
    this.veinMat.opacity = f.vein;
    for (i = 0; i < this.sparkles.length; i++) {
      var sp = this.sparkles[i];
      sp.visible = f.sparkle > 0.15;
      var tw = 0.75 + Math.sin(t * 6 + sp.userData.seed) * 0.35;
      sp.scale.set(0.36 * tw, 0.36 * tw, 1);
      sp.material.opacity = f.sparkle * (0.55 + tw * 0.45);
      sp.material.rotation = t * 1.4 + sp.userData.seed;
    }
    var mark = Face.expressionById(this.expressionName).mark;
    var markOn = this.expressionTimer > 0;
    this.markQ.visible = markOn && mark === "?";
    this.markBang.visible = markOn && mark === "!";
    var bobY = 1.06 + (this.reducedMotion ? 0 : Math.sin(t * 5) * 0.07);
    this.markQ.position.y = bobY; this.markBang.position.y = bobY;
    this.hearts.visible = f.heartEyes > 0.4 || this.heartsAction;
  };

  /* Locomotion: wander / zoomies / commanded walks around the room.
     Pauses while a trick plays; turns with limited yaw so the face
     stays mostly to camera; arrival -> idle pause -> next stroll. */
  PadiPet.prototype._updateLocomotion = function (dt) {
    if (this.photoMode) {
      /* posed for the camera: no wandering off mid-shot */
      this.target = null; this.commandedWalk = false;
      this.walkSpeed = Anim.damp(this.walkSpeed, 0, 6, dt);
      if (this.walkSpeed < 0.01) this.walkSpeed = 0;
      this.heading = Anim.damp(this.heading, 0, 4, dt);
      this.turnRate = 0;
      if (this.hopT > 0) this.hopT = Math.max(0, this.hopT - dt);
      return;
    }
    var preset = Anim.movementPreset(this.movement);
    var busy = !!this.action || !!this.performance;
    if (!this.target && !busy && this.movement !== "stay") {
      if (this.idleTimer > 0) this.idleTimer -= dt;
      else if (this.pauseTimer > 0) this.pauseTimer -= dt;
      else {
        var t = Anim.pickTarget(Math.random, this.pos,
          this.movement === "zoomies" ? 2 : 1.25);
        this.target = t; this.commandedWalk = false;
      }
    }
    var desiredSpeed = 0, desiredHeading = this.heading;
    if (this.target && !busy) {
      var dx = this.target.x - this.pos.x, dz = this.target.z - this.pos.z;
      var dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        /* arrival settle: weight lands with a soft squash + ear flop
           scaled by how fast he was travelling */
        if (this.walkSpeed > 0.35 && !this.reducedMotion) {
          this.squash.v -= Math.min(1.6, this.walkSpeed * 0.85);
          this.earSprings[0].v += this.walkSpeed * 1.1;
          this.earSprings[1].v += this.walkSpeed * 1.1;
          this.bellySpring.v += this.walkSpeed * 0.9;
        }
        this.target = null;
        var wasCommanded = this.commandedWalk;
        this.commandedWalk = false;
        this.pauseTimer = wasCommanded ? 2.2 :
          preset.pauseMin + Math.random() * Math.max(0.1, preset.pauseMax - preset.pauseMin);
        if (!wasCommanded && Math.random() < preset.hop && !this.reducedMotion) {
          this.hopT = 0.42; this.squash.v -= 1.2;
        }
      } else {
        desiredHeading = Anim.headingFor(dx, dz);
        var top = this.commandedWalk ? Math.max(preset.speed, 1.15) : preset.speed;
        /* slow for sharp turns so he pivots instead of skidding round */
        var turnGap = Math.abs(Anim.angleDelta(this.heading, desiredHeading));
        var turnFactor = 1 - Math.min(0.55, turnGap * 0.45);
        desiredSpeed = Math.min(top, 0.35 + dist * 1.5) * turnFactor;
      }
    }
    /* smooth acceleration + turning (lean comes from turn rate below) */
    var prevSpeed = this.walkSpeed, prevHeading = this.heading;
    var feelAccel = Anim.feelById(this.feel).accel;
    this.walkSpeed = Anim.damp(this.walkSpeed, desiredSpeed,
      (desiredSpeed > this.walkSpeed ? 2.6 : 4.6) * feelAccel, dt);
    if (this.walkSpeed < 0.01 && desiredSpeed === 0) this.walkSpeed = 0;
    var turn = Anim.angleDelta(this.heading, desiredHeading);
    /* turn rate eases with speed: quick pivot standing, wider arc fast */
    var maxTurn = (3.6 - Math.min(1.5, this.walkSpeed * 0.55)) * feelAccel;
    this.heading += Anim.clamp(turn, -maxTurn * dt, maxTurn * dt) *
      (this.target ? 1 : Anim.damp(0, 1, 4, dt));
    if (!this.target && !busy) /* settle back to facing camera */
      this.heading = Anim.damp(this.heading, 0, 2.2, dt);
    this.turnRate = dt > 0 ? Anim.angleDelta(prevHeading, this.heading) / dt : 0;
    this.speedDelta = dt > 0 ? (this.walkSpeed - prevSpeed) / dt : 0;

    if (this.walkSpeed > 0.01 && this.target && !busy) {
      var ddx = this.target.x - this.pos.x, ddz = this.target.z - this.pos.z;
      var dd = Math.hypot(ddx, ddz) || 1;
      var step = Math.min(this.walkSpeed * dt, dd);
      this.pos.x += ddx / dd * step;
      this.pos.z += ddz / dd * step;
      var c = Anim.clampToRoom(this.pos.x, this.pos.z);
      this.pos.x = c.x; this.pos.z = c.z;
      this.walkPhase += dt * Anim.strideRate(this.walkSpeed, this.feel);
      /* footfalls: each step lands with a tiny belly/ear response */
      var gaitSin = Math.sin(this.walkPhase);
      if ((this._prevGaitSin <= 0 && gaitSin > 0) ||
          (this._prevGaitSin >= 0 && gaitSin < 0)) {
        if (this.walkSpeed > 0.5 && !this.reducedMotion) {
          this.bellySpring.v += 0.55;
          this.earSprings[gaitSin > 0 ? 0 : 1].v += 0.8;
        }
      }
      this._prevGaitSin = gaitSin;
      /* dust puffs on steps, more in zoomies */
      if (this.walkSpeed > 1.4 && Math.random() < dt * 9)
        this._spawnPuff(this.pos.x + (Math.random() - 0.5) * 0.7, 0.14,
          this.pos.z - 0.2, 0.34);
    }
    if (this.hopT > 0) this.hopT = Math.max(0, this.hopT - dt);
  };

  PadiPet.prototype._update = function (dt) {
    var t = this.elapsed;
    this._updateLocomotion(dt);
    this._resetPose();
    var walking = this.walkSpeed > 0.08;
    var feel = Anim.feelById(this.feel);
    var motionScale = this.reducedMotion ? 0.35 : 1;
    /* ---- Day 12 natural movement ----
       Exertion chases activity (walking, tricks, performances) so
       breathing deepens after effort and settles back down. */
    var exertionTarget = Anim.clamp(
      this.walkSpeed / 2.4 + (this.action ? 0.35 : 0) +
      (this.perfActive ? 0.45 : 0), 0, 1);
    this.exertion = Anim.damp(this.exertion, exertionTarget,
      exertionTarget > this.exertion ? 1.6 : 0.45, dt);
    var sleepy = this.mood === "sleepy" ||
      (this.action && this.action.name === "sleep");
    var breath = Anim.breathPose(this.breathPhase, this.feel, this.exertion);
    this.breathPhase = (this.breathPhase +
      breath.rate * (sleepy ? 0.62 : 1) * dt) % 1;
    breath = Anim.breathPose(this.breathPhase, this.feel, this.exertion);
    if (sleepy) { breath.chest *= 1.35; breath.belly *= 1.35; }
    this.breathAmount = breath.amount;
    this._breathBelly = breath.belly;

    var gait = Anim.gaitPose(this.walkPhase, this.walkSpeed, this.feel);
    var pose = gait; /* ear springs below read pose.earBounce */
    var turn = Anim.turnPose(this.turnRate || 0, this.walkSpeed, this.feel);
    var accel = Anim.accelPose(this.speedDelta || 0, this.feel);
    var idle = Anim.idlePose(t, this.feel);
    var idleWeight = Anim.clamp(1 - this.walkSpeed / 0.55, 0, 1) *
      (this.action || this.perfActive ? 0.35 : 1);
    this.weightShift = idle.weightShift * idleWeight;
    if (this._turnAnticipation > 0)
      this._turnAnticipation = Math.max(0, this._turnAnticipation - dt);
    var anticipation = this._turnAnticipation > 0 ?
      Math.sin((0.32 - this._turnAnticipation) / 0.32 * Math.PI) : 0;

    /* breathing chest/belly/shoulders + gait bob + idle weight shift */
    this.torso.scale.set(0.92 + breath.chest * motionScale,
      1.05 + breath.chest * 0.7 * motionScale,
      0.85 + breath.chest * motionScale);
    this.body.position.y = breath.rise * motionScale +
      gait.bob * motionScale - turn.crouch * motionScale +
      accel.dip * motionScale - anticipation * 0.07 +
      idle.shoulderY * idleWeight * motionScale;
    this.body.position.x = (gait.hipShift + idle.hipX * idleWeight) *
      motionScale;
    if (this.hopT > 0) this.body.position.y += Math.sin((0.42 - this.hopT) / 0.42 * Math.PI) * 0.34;

    /* tail wag phase integrates so speed changes never jump the tail;
       mood, feel and exertion set the tempo, gait counter-swings it */
    var wagSpeed = (this.mood === "great" ? 6.2 : sleepy ? 1.1 : 2.7) *
      feel.tailWag * (1 + this.exertion * 0.9);
    this.wagPhase += dt * wagSpeed;
    this.tail.rotation.y = Math.sin(this.wagPhase) *
        (walking ? 0.32 : 0.36) * motionScale +
      gait.tailCounter * motionScale;
    this.tail.rotation.z = Math.sin(t * 1.7) * 0.1 * motionScale +
      (walking ? 0.22 : 0) + this.exertion * 0.12;
    this.tail.rotation.x = -this.exertion * 0.18 +
      Math.sin(this.wagPhase * 0.5) * 0.06 * motionScale;

    this.arms[0].rotation.x = idle.armSwayL * idleWeight * motionScale + gait.armL;
    this.arms[1].rotation.x = idle.armSwayR * idleWeight * motionScale + gait.armR;
    this.arms[0].rotation.z = -0.35 - gait.armSplay -
      breath.shoulder * motionScale - idleWeight * 0.03;
    this.arms[1].rotation.z = 0.35 + gait.armSplay +
      breath.shoulder * motionScale + idleWeight * 0.03;
    this.arms[0].position.y = 1.72 + breath.shoulder * motionScale;
    this.arms[1].position.y = 1.72 + breath.shoulder * motionScale;
    this.legs[0].rotation.x = gait.legL;
    this.legs[1].rotation.x = gait.legR;
    this.legs[0].rotation.z = gait.legSplayL * motionScale;
    this.legs[1].rotation.z = -gait.legSplayR * motionScale;
    this.legs[0].position.y = 0.55 + gait.footLiftL * motionScale;
    this.legs[1].position.y = 0.55 + gait.footLiftR * motionScale;
    /* weight shift loads one leg: stance foot presses, free foot eases */
    this.legs[0].position.x = -0.48 - Math.max(0, -this.weightShift) * 0.03;
    this.legs[1].position.x = 0.48 + Math.max(0, this.weightShift) * 0.03;

    this.body.rotation.x = gait.lean + accel.pitch * motionScale +
      anticipation * 0.08;
    this.body.rotation.y = gait.shoulderYaw * motionScale;
    this.body.rotation.z = (gait.hipRoll + gait.shoulderRoll +
      idle.roll * idleWeight) * motionScale + turn.lean * motionScale;
    this.head.position.y = 2.85 + gait.headBob * motionScale +
      breath.head * motionScale;
    this.head.position.x = -this.body.position.x * 0.45;
    this.head.rotation.z += (gait.headRoll + idle.headTilt * idleWeight +
      idle.headDrift * idleWeight) * motionScale;

    /* independent ear twitches: one ear flicks at a sound only he heard */
    for (var tw = 0; tw < 2; tw++) {
      this.earTwitchAt[tw] -= dt;
      if (this.earTwitchAt[tw] <= 0) {
        this.earTwitchAt[tw] = 4 + Math.random() * 8;
        if (!this.action && !sleepy && !this.reducedMotion)
          this.earSprings[tw].v += 3.6 + Math.random() * 1.6;
      }
    }

    /* look: pointer when recent, autonomous glances otherwise.
       Eyes saccade first, head follows (Anim.gazeStep); while walking
       he looks where he is going, head leading into turns. */
    var lookTargetX, lookTargetY;
    if (t - this.lastPointerAt < 6) { lookTargetX = this.lookX; lookTargetY = this.lookY; }
    else {
      this.glanceTimer -= dt;
      if (this.glanceTimer <= 0) {
        this.glanceTimer = 1.6 + Math.random() * 3;
        if (Math.random() < 0.3) { this.glance.x = 0; this.glance.y = 0; }
        else {
          this.glance.x = (Math.random() * 2 - 1) * 0.85;
          this.glance.y = (Math.random() * 2 - 1) * 0.5;
        }
      }
      lookTargetX = walking ? Anim.clamp(this.heading, -1, 1) : this.glance.x;
      lookTargetY = walking ? -0.08 : this.glance.y;
    }
    Anim.gazeStep(this.gaze, { x: lookTargetX, y: lookTargetY }, dt);
    this.lookSmooth.x = this.gaze.headX;
    this.lookSmooth.y = this.gaze.headY;
    this.head.rotation.y += this.gaze.headX * 0.32 +
      turn.headLead * motionScale;
    this.head.rotation.x += -this.gaze.headY * 0.16 -
      breath.head * 0.6 * motionScale;
    /* ---- Day 3 facial expression rig ----
       Transient faces melt back to the mood baseline; every channel
       damps toward its target so emotions blend, never snap. */
    if (this.expressionTimer > 0) {
      this.expressionTimer -= dt;
      if (this.expressionTimer <= 0) this._setBaselineFace();
    }
    var faceRate = this.expressionName === "surprised" ? 11 : 6.5;
    var fc = this.faceCurrent, ft = this.faceTarget;
    Object.keys(fc).forEach(function (key) {
      fc[key] = Anim.damp(fc[key], ft[key], faceRate, dt);
    });

    // blink (frequency is an expression channel: shy/worried flutter,
    // surprised/proud barely blink)
    this.blinkT -= dt;
    if (this._blinkDoubleAt > 0) {
      this._blinkDoubleAt -= dt;
      if (this._blinkDoubleAt <= 0) this.blinking = 0.2;
    }
    if (this.blinkT <= 0) {
      this.blinking = 0.22;
      var plan = Anim.blinkPlan(Math.random, fc.blinkRate);
      this.blinkT = plan.delay;
      if (plan.double) this._blinkDoubleAt = 0.34;
    }
    var blinkTarget = 1;
    if (this.blinking > 0) { this.blinking -= dt; blinkTarget = 0.1; }
    this.eyeScaleSmooth = Anim.damp(this.eyeScaleSmooth, blinkTarget,
      blinkTarget < this.eyeScaleSmooth ? 26 : 14, dt);
    var blinkFactor = this.eyeScaleSmooth;
    var act = this.action;

    // mouth amount: real lip-sync / speech / singing on top of the face
    var mouthOpenAmt = 0;
    if (this.speaking && this.mouthLevel != null) {
      var mk = this.mouthLevel > this._mouthSmooth ? 0.7 : 0.3;
      this._mouthSmooth += (this.mouthLevel - this._mouthSmooth) * mk;
      mouthOpenAmt = this._mouthSmooth;
      this.head.rotation.x += this._mouthSmooth * 0.045;
    } else if (this.speaking) {
      mouthOpenAmt = 0.5 + Math.abs(Math.sin(t * 11)) * 0.9;
      this._mouthSmooth = mouthOpenAmt;
    } else {
      this._mouthSmooth *= 0.7;
    }
    if (act && act.name === "sing") mouthOpenAmt = 0.7 + Math.abs(Math.sin(t * 6.5)) * 1;
    if (this.perfActive && this.performance && this.performance.sing &&
        this.mouthLevel == null)
      mouthOpenAmt = Math.max(mouthOpenAmt,
        0.55 + Math.abs(Math.sin(Math.max(0, this.perfBeat) * Math.PI)) * 0.75);
    if (act && act.name === "laugh") mouthOpenAmt = 1.1;
    if (act && act.name === "eat") mouthOpenAmt = Math.abs(Math.sin(t * 7)) * 0.8;

    this._applyFace(t, blinkFactor, mouthOpenAmt);

    /* action pose, blended over idle/walk with attack/release envelope */
    this.actionWeight = 0;
    if (act) {
      act.t += dt;
      var p = Math.min(act.t / act.dur, 1);
      var basePose = this._snapshotPose();
      this._animate(act.name, p, act.t);
      this.actionWeight = Anim.envelope(act.t, act.dur, 0.16, 0.26);
      this._blendPose(basePose, this.actionWeight);
      if (p >= 1) {
        this.action = null;
        this.mic.visible = this.foodProp.visible = this.cup.visible = false;
        this.bubbleGroup.visible = this.zzz.visible = this.dizzy.visible = false;
        this.heartsAction = false;
        this._clearNotes();
        this.pauseTimer = Math.max(this.pauseTimer, 0.8);
      }
    }

    /* ---- Day 7 performance pose: choreography on the beat ---- */
    this.perfWeight = Anim.damp(this.perfWeight,
      this.perfActive ? 1 : 0, 5.5, dt);
    if (this.performance && this.perfWeight > 0.015 && Music) {
      var perf = this.performance;
      var beatNow = Math.max(0, this.perfBeat);
      var dpose = perf.dance ? Music.dancePoseAt(perf.dance, beatNow)
                             : Music.singPoseAt(beatNow);
      var amp = this.reducedMotion ? 0.45 : 1;
      var basePerf = this._snapshotPose();
      this.body.rotation.z = dpose.roll * amp;
      this.body.rotation.x = dpose.lean * amp;
      this.body.position.y += (dpose.bounce + dpose.hop) * amp;
      var spinAngle = ((dpose.spinTurns % 1) + 1) % 1 * Math.PI * 2;
      if (spinAngle > Math.PI) spinAngle -= Math.PI * 2;
      this.root.rotation.y = this.heading +
        (this.reducedMotion ? 0 : spinAngle);
      this.arms[0].rotation.z = dpose.armL;
      this.arms[1].rotation.z = dpose.armR;
      this.arms[0].rotation.x = dpose.armLX;
      this.arms[1].rotation.x = dpose.armRX;
      if (dpose.wave) { /* waving paw wiggles inside its beat */
        var wig = Math.sin(beatNow * Math.PI * 4) * 0.4;
        if (dpose.wave > 0) this.arms[1].rotation.z += wig;
        else this.arms[0].rotation.z -= wig;
      }
      if (dpose.shimmy && !this.reducedMotion) {
        this.body.rotation.z += Math.sin(t * 26) * 0.07;
        this.head.rotation.z += Math.sin(t * 26 + 1) * 0.06;
      }
      this.legs[0].rotation.x = dpose.legL * amp;
      this.legs[1].rotation.x = dpose.legR * amp;
      this.head.rotation.z += dpose.headTilt * amp;
      this.head.rotation.x += dpose.headPitch * amp;
      this.tail.rotation.y = Math.sin(beatNow * Math.PI * 2) * 0.65;
      if (perf.sing && !perf.dance) {
        /* mic paw stays up while singing without dancing */
        this.arms[1].rotation.z = 1.15; this.arms[1].rotation.x = -0.85;
      }
      this._blendPose(basePerf, this.perfWeight);
      /* a note floats up on every beat of the song */
      var beatInt = Math.floor(beatNow);
      if (this.perfActive && perf.sing && beatInt !== this._perfLastBeat) {
        this._perfLastBeat = beatInt;
        this._spawnNote();
      }
    } else if (this.performance && !this.perfActive) {
      this.performance = null; /* pose fully melted back to idle */
    }

    /* ---- squash & stretch + secondary motion springs ---- */
    var rootY = this.root.position.y;
    var vy = dt > 0 ? (rootY - this.prevRootY) / dt : 0;
    this.velY = Anim.damp(this.velY, vy, 18, dt);
    var airborne = rootY > 0.06;
    if (this.wasAirborne && !airborne && this.velY < -0.7) {
      /* landing: squash, ear flop, belly jiggle, dust */
      this.squash.v += Anim.landingImpulse(this.velY, this.reducedMotion ? 0.35 : 1);
      this.earSprings[0].v += 3.4; this.earSprings[1].v += 3.4;
      this.bellySpring.v += 3.8;
      this._spawnPuff(this.pos.x - 0.55, 0.13, this.pos.z + 0.25, 0.5);
      this._spawnPuff(this.pos.x + 0.55, 0.13, this.pos.z + 0.25, 0.5);
    }
    this.wasAirborne = airborne;
    this.prevRootY = rootY;
    var squashTarget = airborne ?
      Anim.stretchFromVelocity(this.velY, this.reducedMotion ? 0.3 : 1) : 1;
    if (act && act.name === "dance")
      squashTarget += Math.abs(Math.sin(act.t * 6.2)) * -0.045; /* beat squash */
    if (this.perfActive && this.performance && this.performance.dance)
      squashTarget += Math.pow(1 - (Math.max(0, this.perfBeat) % 1), 2) * -0.05;
    Anim.springStep(this.squash, squashTarget, 150, 9.2, dt);
    this.squash.x = Anim.clamp(this.squash.x, 0.68, 1.32);
    var sy = this.squash.x, sxz = Anim.squashXZ(sy);
    this.body.scale.y *= sy;
    this.body.scale.x *= sxz;
    this.body.scale.z *= sxz;

    /* ears lag behind body motion (each with its own phase), tail
       whips after turns with a lagging tip, belly jiggles + breathes */
    var feelNow = Anim.feelById(this.feel);
    var earDrive = Anim.clamp(-this.velY * 0.16, -0.5, 0.5) +
      pose.earBounce + accel.earDrive + turn.earLag;
    for (var ei = 0; ei < 2; ei++) {
      var drive = earDrive + (ei === 0 ? pose.earPhase : -pose.earPhase);
      Anim.springStep(this.earSprings[ei], drive,
        95, 6.2 / Math.max(0.6, feelNow.earFlop), dt);
      this.ears[ei].rotation.z += this.earSprings[ei].x * (ei === 0 ? 1 : -1);
      this.ears[ei].rotation.x = -this.earSprings[ei].x * 0.55;
    }
    Anim.springStep(this.tailSpring, turn.tailLag, 60, 5.4, dt);
    this.tail.rotation.y += this.tailSpring.x;
    /* tail tip trails the base wag like a real tail, not a rigid prop */
    Anim.springStep(this.tailTipSpring,
      Math.sin(this.wagPhase - 0.9) * 0.16 * feelNow.tailWag +
      this.tailSpring.x * 0.5, 42, 4.6, dt);
    if (this.tailTip) {
      this.tailTip.position.x = 1.05 + this.tailTipSpring.x;
      this.tailTip.position.y = 1.5 + Math.abs(this.tailTipSpring.x) * 0.35;
    }
    Anim.springStep(this.bellySpring, 0, 120, 7.5, dt);
    var jiggle = 1 + Anim.clamp(this.bellySpring.x, -0.5, 0.5) * 0.07 +
      (this._breathBelly || 0);
    this.bellyMesh.scale.set(0.78 * jiggle, 1 / Math.sqrt(jiggle), 0.62 * jiggle);
    Anim.springStep(this.headLag, pose.hipRoll * 1.4, 70, 8, dt);
    this.head.rotation.z += this.headLag.x;

    /* gentle camera follow so walks stay framed with parallax */
    var camX = this.photoMode ? 0 : this.pos.x;
    this.camera.position.x = Anim.damp(this.camera.position.x, camX * 0.34, 2.4, dt);
    this.camera.lookAt(camX * 0.52, 1.9, 0);

    // floating notes / hearts / bubbles / puffs drift
    var self = this;
    this.notes = this.notes.filter(function (n) {
      n.position.y += dt * 0.85; n.position.x += Math.sin(t * 3 + n.userData.seed) * dt * 0.4;
      n.material.opacity -= dt * 0.32;
      if (n.material.opacity <= 0) { self.scene.remove(n); return false; }
      return true;
    });
    this.puffs = this.puffs.filter(function (sp) {
      sp.userData.life += dt;
      var life = sp.userData.life / 0.65;
      if (life >= 1) { self.scene.remove(sp); sp.material.dispose(); return false; }
      var sc = sp.scale.x + sp.userData.grow * dt;
      sp.scale.set(sc, sc * 0.7, 1);
      sp.position.y += dt * 0.22;
      sp.material.opacity = 0.5 * (1 - life);
      return true;
    });
    if (this.hearts.visible) this.hearts.children.forEach(function (h) {
      h.position.y += dt * h.userData.speed;
      if (h.position.y > 4.6) h.position.y = 2.9;
    });
    if (this.bubbleGroup.visible) this.bubbles.forEach(function (b, i) {
      b.position.y += dt * (0.25 + (i % 5) * 0.08);
      if (b.position.y > 3.8) b.position.y = 0.35;
    });
    if (this.dizzy.visible) this.dizzy.children.forEach(function (s) {
      s.userData.angle += dt * 3.2;
      s.position.set(this.pos.x + Math.cos(s.userData.angle) * 0.95,
        Math.sin(t * 5 + s.userData.angle) * 0.12, this.pos.z + Math.sin(s.userData.angle) * 0.4);
    }, this);
    if (this.zzz.visible) {
      this.zzz.position.set(this.pos.x + 1.2 + (this.photoMode ? this.photoPlacement.x : 0), 4.3 + (this.photoMode ? this.photoPlacement.y : 0) + Math.sin(t * 1.6) * 0.14, this.pos.z + 0.5);
      var zs = 1 + Math.sin(t * 1.6) * 0.12;
      this.zzz.scale.set(1.1 * zs, 1.1 * zs, 1);
    }
    /* props that live in scene space follow Padi */
    var po = this.photoMode ? this.photoPlacement : { x: 0, y: 0 };
    this.foodProp.position.set(this.pos.x + po.x, 0.32 + po.y, this.pos.z + 1.55);
    this.bubbleGroup.position.set(this.pos.x + po.x, po.y, this.pos.z);
    this.hearts.position.set(this.pos.x + po.x, po.y, this.pos.z);
    this.dizzy.position.x = po.x;
    this.dizzy.position.y = 4.35 + po.y;
  };

  PadiPet.prototype._spawnNote = function () {
    var cols = ["#ffd166", "#ff7ba5", "#7fd8be", "#9fd8ef"];
    var n = textSprite(Math.random() > 0.5 ? "♪" : "♫", cols[Math.floor(Math.random() * 4)], 0.55);
    n.position.set(1.15 + (Math.random() - 0.5) * 0.5, 2.6, 0.9);
    n.material.opacity = 1; n.userData.seed = Math.random() * 9;
    this.scene.add(n); this.notes.push(n);
  };
  PadiPet.prototype._clearNotes = function () {
    var self = this;
    this.notes.forEach(function (n) { self.scene.remove(n); });
    this.notes = [];
  };

  PadiPet.prototype._animate = function (name, p, at) {
    var body = this.body, head = this.head, arms = this.arms, legs = this.legs;
    switch (name) {
      case "backflip": {
        var jump = Math.sin(p * Math.PI);
        this.root.position.y = jump * 2.1;
        this.root.rotation.x = -ease.inOut(p) * Math.PI * 2;
        arms[0].rotation.z = -2.6 * jump; arms[1].rotation.z = 2.6 * jump;
        legs[0].rotation.x = -0.9 * jump; legs[1].rotation.x = -0.9 * jump;
        if (p > 0.92) body.scale.y = 1 - (p - 0.92) * 1.6; else body.scale.y = 1;
        break;
      }
      case "jump": {
        var j = Math.sin(p * Math.PI);
        this.root.position.y = j * 1.15;
        arms[0].rotation.z = -0.35 - j * 2.2; arms[1].rotation.z = 0.35 + j * 2.2;
        legs[0].rotation.x = j * 0.5; legs[1].rotation.x = -j * 0.5;
        body.scale.y = p < 0.15 ? 1 - p * 1.2 : 1;
        break;
      }
      case "spin":
        this.root.rotation.y = this.heading + ease.inOut(p) * Math.PI * 2;
        arms[0].rotation.z = -1.5; arms[1].rotation.z = 1.5;
        this.root.position.y = Math.sin(p * Math.PI) * 0.35;
        break;
      case "wave": case "hello":
        arms[1].rotation.z = 2.7 + Math.sin(at * 11) * 0.45;
        head.rotation.z = Math.sin(at * 3) * 0.1;
        body.position.y += Math.abs(Math.sin(at * 5)) * 0.07;
        break;
      case "dance": {
        var beat = at * 6.2;
        body.rotation.z = Math.sin(beat) * 0.16;
        body.position.y += Math.abs(Math.sin(beat)) * 0.22;
        this.root.rotation.y = this.heading + Math.sin(at * 1.55) * 0.55;
        arms[0].rotation.z = -0.6 + Math.sin(beat) * 1.5;
        arms[1].rotation.z = 0.6 - Math.sin(beat) * 1.5;
        arms[0].rotation.x = Math.cos(beat) * 0.7;
        arms[1].rotation.x = -Math.cos(beat) * 0.7;
        legs[0].rotation.x = Math.sin(beat) * 0.55;
        legs[1].rotation.x = -Math.sin(beat) * 0.55;
        head.rotation.z = Math.sin(beat * 0.5) * 0.18;
        this.tail.rotation.y = Math.sin(beat * 1.4) * 0.7;
        break;
      }
      case "sing": {
        body.rotation.z = Math.sin(at * 2.6) * 0.1;
        head.rotation.z = Math.sin(at * 2.6) * 0.14;
        head.rotation.x += -0.12 + Math.sin(at * 5.2) * 0.06;
        arms[1].rotation.z = 1.15; arms[1].rotation.x = -0.85;
        arms[0].rotation.z = -0.9 + Math.sin(at * 2.6) * 0.5;
        body.position.y += Math.abs(Math.sin(at * 2.6)) * 0.09;
        if (Math.random() < 0.09) this._spawnNote();
        break;
      }
      case "sleep": {
        var settle = ease.out(Math.min(p * 3, 1));
        body.rotation.z = settle * 0.32;
        body.position.y -= settle * 0.35;
        head.rotation.z = settle * 0.4;
        arms[0].rotation.z = -0.15; arms[1].rotation.z = 0.15;
        body.scale.y = 1 + Math.sin(at * 1.8) * 0.025;
        this.tail.rotation.y = Math.sin(at * 1.2) * 0.15;
        break;
      }
      case "laugh":
        body.position.y += Math.abs(Math.sin(at * 9)) * 0.16;
        head.rotation.x += -0.28 + Math.sin(at * 9) * 0.1;
        arms[0].rotation.z = -1.1; arms[1].rotation.z = 1.1;
        arms[0].rotation.x = -0.8; arms[1].rotation.x = -0.8;
        break;
      case "eat": {
        head.rotation.x += 0.42 + Math.sin(at * 4.4) * 0.16;
        body.rotation.x = 0.14;
        arms[0].rotation.x = -1 + Math.sin(at * 4.4) * 0.35;
        arms[1].rotation.x = -1 - Math.sin(at * 4.4) * 0.35;
        arms[0].rotation.z = -0.5; arms[1].rotation.z = 0.5;
        break;
      }
      case "drink":
        this.cup.rotation.z = -0.7 * Math.sin(Math.min(p * 1.4, 1) * Math.PI);
        arms[1].rotation.x = -1.5; arms[1].rotation.z = 0.7;
        head.rotation.x += -0.3 * Math.sin(Math.min(p * 1.4, 1) * Math.PI);
        break;
      case "bath":
        body.rotation.z = Math.sin(at * 16) * 0.09;
        head.rotation.z = Math.sin(at * 16 + 1) * 0.12;
        arms[0].rotation.z = -1.8 + Math.sin(at * 10) * 0.6;
        arms[1].rotation.z = 1.8 - Math.sin(at * 10) * 0.6;
        body.position.y += Math.abs(Math.sin(at * 8)) * 0.08;
        break;
      case "fall": {
        var fallP = p < 0.3 ? ease.out(p / 0.3) : 1;
        var upP = p > 0.78 ? ease.out((p - 0.78) / 0.22) : 0;
        var lie = fallP * (1 - upP);
        this.root.rotation.x = -lie * Math.PI / 2.15;
        this.root.position.y = lie * 0.55;
        this.root.position.z = this.pos.z - lie * 0.7;
        arms[0].rotation.z = -2.4 * lie; arms[1].rotation.z = 2.4 * lie;
        legs[0].rotation.x = -0.7 * lie; legs[1].rotation.x = 0.4 * lie;
        break;
      }
      case "sad": /* face rig carries brows/ears/head; body slumps */
        body.scale.y = 0.96;
        this.tail.rotation.y = Math.sin(at * 1.4) * 0.1;
        break;
      case "happy": case "pokeBelly":
        body.position.y += Math.abs(Math.sin(at * 7)) * 0.2;
        arms[0].rotation.z = -2.3; arms[1].rotation.z = 2.3;
        head.rotation.z = Math.sin(at * 7) * 0.12;
        break;
      case "pokeHead":
        head.rotation.z = Math.sin(p * Math.PI * 3) * 0.22 * (1 - p);
        this.ears[0].rotation.z += Math.sin(p * Math.PI) * 0.4;
        this.ears[1].rotation.z -= Math.sin(p * Math.PI) * 0.4;
        body.scale.y = 1 - Math.sin(p * Math.PI) * 0.06;
        break;
      case "pokeBody":
        body.rotation.z = Math.sin(p * Math.PI * 2) * 0.14 * (1 - p);
        arms[0].rotation.z = -1.4 * Math.sin(p * Math.PI);
        arms[1].rotation.z = 1.4 * Math.sin(p * Math.PI);
        break;
    }
    if (name !== "backflip" && name !== "jump") body.scale.y = body.scale.y || 1;
  };

  window.PadiPet = PadiPet;
  window.PadiFurs = Object.keys(FURS);
  window.PadiRooms = Object.keys(ROOMS);
})();
