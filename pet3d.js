/* Padi 3D character — built entirely in code with Three.js.
   Rigged groups: root > body > head/ears/eyes/muzzle/arms, legs, tail.
   Coded animation timelines with easing. No external models. */
(function () {
  "use strict";
  var T = window.THREE;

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
    night:  { bg: 0x10162e, wall: 0x1d2748, floor: 0x4a3f55, rug: 0x35507a, fog: 0x10162e }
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

  function PadiPet(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.onPoke = opts.onPoke || function () {};
    this.mood = "good";
    this.speaking = false;
    this.mouthLevel = null; this._mouthSmooth = 0;
    this.action = null;
    this.lookX = 0; this.lookY = 0;
    this.blinkT = 2 + Math.random() * 2;
    this.blinking = 0;
    this.notes = [];
    this.bubbles = [];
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
  }

  PadiPet.prototype._build = function () {
    var renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true });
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
    lamp.add(shade); room.add(lamp);

    var plant = new T.Group(); plant.position.set(4.4, 0, -1.4);
    plant.add(mesh(new T.CylinderGeometry(0.42, 0.32, 0.7, 14), mat(0xc96f4a), 0, 0.35, 0));
    for (var i = 0; i < 7; i++) {
      var leaf = sphere(0.34, mat(0x3fae6a), Math.sin(i * 2.4) * 0.4, 1 + (i % 3) * 0.35, Math.cos(i * 2.4) * 0.4, 0.55, 1.25, 0.55);
      leaf.rotation.z = Math.sin(i * 2.4) * 0.6; plant.add(leaf);
    }
    room.add(plant);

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
    tailGroup.add(tailTip);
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
    this.mouthOpen = sphere(0.16, mat(0x8a3b4d), 0, -0.62, 1.08, 1, 0.4, 0.5);
    this.mouthOpen.visible = false; head.add(this.mouthOpen);
    // cheeks
    [-1, 1].forEach(function (side) {
      var ch = sphere(0.2, this.mats.cheek, 0.72 * side, -0.38, 0.82, 1, 0.7, 0.4);
      ch.castShadow = false; head.add(ch);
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
    // eyes
    this.eyes = []; this.pupils = [];
    [-1, 1].forEach(function (side) {
      var eye = new T.Group(); eye.position.set(0.42 * side, 0.18, 0.94);
      var white = sphere(0.27, this.mats.white, 0, 0, 0, 0.9, 1.15, 0.55);
      white.name = "head"; eye.add(white);
      var iris = sphere(0.16, mat(0x3a7bd5, { roughness: 0.25 }), 0, 0, 0.1, 0.9, 1.15, 0.5);
      eye.add(iris);
      var pupil = sphere(0.085, this.mats.dark, 0, 0, 0.17, 0.8, 1.3, 0.5);
      eye.add(pupil); this.pupils.push(pupil);
      var glint = sphere(0.045, this.mats.white, 0.06, 0.09, 0.22);
      glint.castShadow = false; eye.add(glint);
      head.add(eye); this.eyes.push(eye);
    }, this);
    // brows
    this.brows = [];
    [-1, 1].forEach(function (side) {
      var brow = mesh(new T.BoxGeometry(0.34, 0.07, 0.06), this.mats.stripe, 0.42 * side, 0.58, 0.98);
      brow.rotation.z = -0.12 * side; head.add(brow); this.brows.push(brow);
    }, this);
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
    this.scene.add(root);
  };

  PadiPet.prototype._buildOutfits = function (head, body) {
    this.outfits = {};
    // cap
    var cap = new T.Group();
    var dome = mesh(new T.SphereGeometry(0.98, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(0xe2607a), 0, 0.34, -0.05);
    dome.scale.set(1, 0.85, 0.95); cap.add(dome);
    var brim = mesh(new T.CylinderGeometry(0.62, 0.68, 0.08, 20), mat(0xc94a63), 0, 0.52, 0.95);
    brim.scale.set(1.15, 1, 0.9); cap.add(brim);
    cap.add(sphere(0.13, mat(0xffd166), 0, 1.14, -0.05));
    cap.visible = false; head.add(cap); this.outfits.cap = cap;
    // glasses
    var glasses = new T.Group();
    [-1, 1].forEach(function (side) {
      var ring = mesh(new T.TorusGeometry(0.34, 0.05, 10, 28), mat(0x2b2430, { roughness: 0.3 }), 0.42 * side, 0.18, 1.08);
      glasses.add(ring);
      var lens = mesh(new T.CircleGeometry(0.32, 24),
        mat(0x9fd8ef, { transparent: true, opacity: 0.28, roughness: 0.1 }), 0.42 * side, 0.18, 1.07);
      lens.castShadow = false; glasses.add(lens);
    });
    glasses.add(mesh(new T.BoxGeometry(0.24, 0.06, 0.06), mat(0x2b2430), 0, 0.26, 1.08));
    glasses.visible = false; head.add(glasses); this.outfits.glasses = glasses;
    // gold chain
    var chain = new T.Group();
    var loop = mesh(new T.TorusGeometry(0.72, 0.07, 10, 36),
      mat(0xffc93c, { metalness: 0.85, roughness: 0.25 }), 0, 2.05, 0.28);
    loop.rotation.x = 1.15; chain.add(loop);
    chain.add(sphere(0.19, mat(0xffc93c, { metalness: 0.85, roughness: 0.2 }), 0, 1.52, 0.92, 1, 1.15, 0.45));
    chain.visible = false; body.add(chain); this.outfits.chain = chain;
    // scarf
    var scarf = new T.Group();
    var wrap = mesh(new T.TorusGeometry(0.78, 0.24, 12, 30), mat(0x3a9bd5), 0, 2.12, 0.05);
    wrap.rotation.x = Math.PI / 2 - 0.25; scarf.add(wrap);
    var tailScarf = mesh(new T.BoxGeometry(0.42, 1.05, 0.14), mat(0x2f83b8), 0.62, 1.55, 0.72);
    tailScarf.rotation.z = 0.14; scarf.add(tailScarf);
    scarf.visible = false; body.add(scarf); this.outfits.scarf = scarf;
    // bow
    var bow = new T.Group(); bow.position.set(0.78, 1.05, 0.45);
    [-1, 1].forEach(function (side) {
      var wing = sphere(0.26, mat(0xe2607a), 0.24 * side, 0, 0, 1.25, 0.75, 0.45);
      wing.rotation.z = 0.4 * side; bow.add(wing);
    });
    bow.add(sphere(0.14, mat(0xc94a63), 0, 0, 0.08));
    bow.visible = false; head.add(bow); this.outfits.bow = bow;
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
      var star = textSprite("★", "#ffd166", 0.5);
      star.userData.angle = d * (Math.PI * 2 / 3);
      this.dizzy.add(star);
    }
    this.dizzy.position.set(0, 4.35, 0.4); this.dizzy.visible = false;
    this.scene.add(this.dizzy);
    // hearts (love / poke belly)
    this.hearts = new T.Group();
    for (var h = 0; h < 5; h++) {
      var heart = textSprite("♥", "#ff7ba5", 0.45);
      heart.position.set((Math.random() - 0.5) * 2, 3 + Math.random(), 0.8);
      heart.userData.speed = 0.5 + Math.random() * 0.6;
      this.hearts.add(heart);
    }
    this.hearts.visible = false; this.scene.add(this.hearts);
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
  PadiPet.prototype.setOutfit = function (name) {
    var self = this;
    Object.keys(this.outfits).forEach(function (k) { self.outfits[k].visible = k === name; });
    this.outfitName = name;
  };
  PadiPet.prototype.setRoom = function (name) {
    var r = ROOMS[name] || ROOMS.living;
    this.scene.background.setHex(r.bg);
    this.scene.fog.color.setHex(r.fog);
    this.wallMat.color.setHex(r.wall);
    this.floorMat.color.setHex(r.floor);
    this.rugMat.color.setHex(r.rug);
    this.garden.visible = name === "garden";
    this.wall.visible = name !== "garden";
    this.stars.visible = name === "night";
    this.sofa.visible = name !== "garden";
    this.windowGroup.visible = name !== "garden";
    this.skyDisc.material.color.setHex(name === "night" ? 0xf4f0d8 : 0xffd94d);
    this.skyDisc.material.emissive.setHex(name === "night" ? 0xbfc8e8 : 0xffc21f);
    this.sun.intensity = name === "night" ? 0.4 : 0.82;
    this.roomName = name;
  };
  PadiPet.prototype.setMood = function (mood) { this.mood = mood; };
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
    if (!DURATIONS[action]) action = "wave";
    this.action = { name: action, t: 0, dur: DURATIONS[action] };
    this.mic.visible = action === "sing";
    this.foodProp.visible = action === "eat";
    this.cup.visible = action === "drink";
    this.bubbleGroup.visible = action === "bath";
    this.zzz.visible = action === "sleep";
    this.dizzy.visible = action === "fall";
    this.hearts.visible = action === "happy" || action === "pokeBelly";
    return action;
  };
  PadiPet.prototype.currentAction = function () { return this.action ? this.action.name : "idle"; };

  PadiPet.prototype.snapshot = function () {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  };
  PadiPet.prototype.resize = function () {
    var parent = this.canvas.parentElement;
    var w = parent ? parent.clientWidth : this.canvas.clientWidth;
    var h = parent ? parent.clientHeight : this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = w < h ? 11.8 : 9.4;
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
      var dt = Math.min(self.clock.getDelta(), 0.05);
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
    });
    this.canvas.addEventListener("pointerdown", function (e) {
      var p = toNdc(e); self.lookX = p.x; self.lookY = p.y;
      ray.setFromCamera(ndc, self.camera);
      var hits = ray.intersectObjects(self.root.children, true);
      for (var i = 0; i < hits.length; i++) {
        var name = hits[i].object.name;
        if (name === "head" || name === "body" || name === "belly") {
          self.onPoke(name);
          return;
        }
      }
      self.onPoke("air");
    });
  };

  PadiPet.prototype._resetPose = function () {
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.body.position.y = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
    this.head.rotation.set(0, 0, 0);
    this.head.position.y = 2.85;
    this.arms[0].rotation.set(0, 0, -0.35);
    this.arms[1].rotation.set(0, 0, 0.35);
    this.legs[0].rotation.set(0, 0, 0);
    this.legs[1].rotation.set(0, 0, 0);
    this.ears[0].rotation.z = 0.28;
    this.ears[1].rotation.z = -0.28;
    this.brows[0].rotation.z = 0.12;
    this.brows[1].rotation.z = -0.12;
    this.torso.scale.set(0.92, 1.05, 0.85);
  };

  PadiPet.prototype._update = function (dt) {
    var t = this.elapsed;
    this._resetPose();

    // idle life: breathing, bob, tail wag, ear twitches
    var breathe = Math.sin(t * 2.1) * 0.02;
    this.torso.scale.y = 1.05 + breathe;
    this.body.position.y = Math.sin(t * 2.1) * 0.035;
    this.tail.rotation.y = Math.sin(t * (this.mood === "great" ? 6 : 2.6)) * 0.35;
    this.tail.rotation.z = Math.sin(t * 1.7) * 0.1;
    this.arms[0].rotation.x = Math.sin(t * 2.1) * 0.08;
    this.arms[1].rotation.x = -Math.sin(t * 2.1) * 0.08;
    if (Math.sin(t * 0.7) > 0.985) this.ears[0].rotation.z += 0.25;

    // look at pointer
    this.head.rotation.y += this.lookX * 0.32;
    this.head.rotation.x += -this.lookY * 0.16;
    this.pupils.forEach(function (p) {
      p.position.x = this.lookX * 0.05;
      p.position.y = this.lookY * 0.05;
    }, this);

    // blink + mood eyes
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinking = 0.22; this.blinkT = 1.8 + Math.random() * 3; }
    var eyeScale = 1;
    if (this.blinking > 0) { this.blinking -= dt; eyeScale = 0.12; }
    if (this.mood === "sleepy") eyeScale = Math.min(eyeScale, 0.45);
    if (this.mood === "low" || this.mood === "hungry") {
      this.brows[0].rotation.z = -0.35; this.brows[1].rotation.z = 0.35;
      this.ears[0].rotation.z += 0.35; this.ears[1].rotation.z -= 0.35;
    }
    var act = this.action;
    if (act && (act.name === "sleep" || act.name === "laugh" || act.name === "happy")) eyeScale = 0.15;
    this.eyes.forEach(function (e) { e.scale.y = eyeScale; });

    // mouth: speaking / singing
    var mouthOpenAmt = 0;
    if (this.speaking && this.mouthLevel != null) {
      // amplitude lip-sync, smoothed here too so any caller stays fluid
      var mk = this.mouthLevel > this._mouthSmooth ? 0.7 : 0.3;
      this._mouthSmooth += (this.mouthLevel - this._mouthSmooth) * mk;
      mouthOpenAmt = this._mouthSmooth;
      this.head.rotation.x += this._mouthSmooth * 0.045; // tiny talk bob
    } else if (this.speaking) {
      mouthOpenAmt = 0.5 + Math.abs(Math.sin(t * 11)) * 0.9;
      this._mouthSmooth = mouthOpenAmt;
    } else {
      this._mouthSmooth *= 0.7;
    }
    if (act && act.name === "sing") mouthOpenAmt = 0.7 + Math.abs(Math.sin(t * 6.5)) * 1;
    if (act && act.name === "laugh") mouthOpenAmt = 1.1;
    if (act && act.name === "eat") mouthOpenAmt = Math.abs(Math.sin(t * 7)) * 0.8;
    this.mouthOpen.visible = mouthOpenAmt > 0.15;
    this.mouthOpen.scale.y = 0.3 + mouthOpenAmt * 0.75;
    this.mouthOpen.scale.x = 1 + mouthOpenAmt * 0.18;
    this.mouth.visible = mouthOpenAmt <= 0.15;
    if (act && act.name === "sad") this.mouth.rotation.z = 0; else this.mouth.rotation.z = Math.PI;

    if (act) {
      act.t += dt;
      var p = Math.min(act.t / act.dur, 1);
      this._animate(act.name, p, act.t);
      if (p >= 1) {
        this.action = null;
        this.mic.visible = this.foodProp.visible = this.cup.visible = false;
        this.bubbleGroup.visible = this.zzz.visible = this.dizzy.visible = this.hearts.visible = false;
        this._clearNotes();
      }
    }
    // floating notes / hearts / bubbles drift
    var self = this;
    this.notes = this.notes.filter(function (n) {
      n.position.y += dt * 0.85; n.position.x += Math.sin(t * 3 + n.userData.seed) * dt * 0.4;
      n.material.opacity -= dt * 0.32;
      if (n.material.opacity <= 0) { self.scene.remove(n); return false; }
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
      s.position.set(Math.cos(s.userData.angle) * 0.95, Math.sin(t * 5 + s.userData.angle) * 0.12, Math.sin(s.userData.angle) * 0.4);
    });
    if (this.zzz.visible) {
      this.zzz.position.y = 4.3 + Math.sin(t * 1.6) * 0.14;
      var zs = 1 + Math.sin(t * 1.6) * 0.12;
      this.zzz.scale.set(1.1 * zs, 1.1 * zs, 1);
    }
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
        this.root.rotation.y = ease.inOut(p) * Math.PI * 2;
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
        this.root.rotation.y = Math.sin(at * 1.55) * 0.55;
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
        this.root.position.z = -lie * 0.7;
        arms[0].rotation.z = -2.4 * lie; arms[1].rotation.z = 2.4 * lie;
        legs[0].rotation.x = -0.7 * lie; legs[1].rotation.x = 0.4 * lie;
        break;
      }
      case "sad":
        head.rotation.x += 0.38;
        this.ears[0].rotation.z += 0.55; this.ears[1].rotation.z -= 0.55;
        this.brows[0].rotation.z = -0.45; this.brows[1].rotation.z = 0.45;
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
