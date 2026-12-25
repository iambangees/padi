/* Padi shop (Day 6) — pure catalogue / economy logic, no DOM.
   Works in browser (window.PadiShop) and Node (module.exports) for tests.
   Outfits are combinable slots (hat / eyes / neck / body) plus rooms.
   Everything that was free before Day 6 stays free and owned forever;
   new pieces cost coins earned from games, chat, levels and daily coins,
   and the fanciest pieces also ask for a level. One item a day is on
   deal (30% off, rotating by date). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PadiShop = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SLOTS = [
    { id: "hat",  name: "Hats" },
    { id: "eyes", name: "Eyes" },
    { id: "neck", name: "Neck" },
    { id: "body", name: "Body" },
    { id: "room", name: "Rooms" }
  ];

  /* price 0 = starter piece, owned from the beginning (grandfathered). */
  var ITEMS = [
    /* hats */
    { id: "cap",       name: "Cap",        slot: "hat", icon: "cap",        price: 0,   level: 1, tintable: true,  desc: "The classic. Colour it your way.", aliases: ["cap", "hat"] },
    { id: "bow",       name: "Bow",        slot: "hat", icon: "bow",        price: 0,   level: 1, tintable: true,  desc: "Cute from every angle.", aliases: ["bow"] },
    { id: "flower",    name: "Flower",     slot: "hat", icon: "flower",     price: 60,  level: 1, tintable: true,  desc: "Fresh-picked, behind the ear.", aliases: ["flower"] },
    { id: "beanie",    name: "Beanie",     slot: "hat", icon: "beanie",     price: 70,  level: 1, tintable: true,  desc: "Cosy knit with a pom-pom.", aliases: ["beanie"] },
    { id: "party",     name: "Party hat",  slot: "hat", icon: "party",      price: 90,  level: 1, tintable: false, desc: "Every day is a party now.", aliases: ["party hat", "party"] },
    { id: "headphones",name: "Headphones", slot: "hat", icon: "headphones", price: 120, level: 2, tintable: true,  desc: "For a pet with taste in music.", aliases: ["headphones", "headphone"] },
    { id: "wizard",    name: "Wizard hat", slot: "hat", icon: "wizard",     price: 150, level: 2, tintable: false, desc: "Pointy, starry, slightly magical.", aliases: ["wizard hat", "wizard"] },
    { id: "crown",     name: "Crown",      slot: "hat", icon: "crown",      price: 180, level: 3, tintable: false, desc: "Royalty. Bow accordingly.", aliases: ["crown"] },
    { id: "halo",      name: "Halo",       slot: "hat", icon: "halo",       price: 220, level: 4, tintable: false, desc: "He has never done anything wrong.", aliases: ["halo"] },
    /* eyes */
    { id: "glasses",   name: "Glasses",    slot: "eyes", icon: "glasses",   price: 0,   level: 1, tintable: false, desc: "Smart-cat energy.", aliases: ["glasses", "spectacles"] },
    { id: "sunglasses",name: "Sunglasses", slot: "eyes", icon: "sunglasses",price: 80,  level: 1, tintable: false, desc: "Too cool for the living room.", aliases: ["sunglasses", "shades"] },
    { id: "starshades",name: "Star shades",slot: "eyes", icon: "starShades",price: 140, level: 2, tintable: false, desc: "Famous. At least at home.", aliases: ["star shades", "star glasses"] },
    { id: "mask",      name: "Hero mask",  slot: "eyes", icon: "mask",      price: 130, level: 2, tintable: true,  desc: "Secret identity: still Padi.", aliases: ["mask", "hero mask"] },
    /* neck */
    { id: "chain",     name: "Gold chain", slot: "neck", icon: "chain",     price: 0,   level: 1, tintable: false, desc: "Shiny. Very shiny.", aliases: ["gold chain", "chain"] },
    { id: "scarf",     name: "Scarf",      slot: "neck", icon: "scarf",     price: 0,   level: 1, tintable: true,  desc: "Warm neck, warm heart.", aliases: ["scarf"] },
    { id: "collar",    name: "Bell collar",slot: "neck", icon: "bell",      price: 65,  level: 1, tintable: true,  desc: "You will hear him coming.", aliases: ["bell collar", "collar", "bell"] },
    { id: "bowtie",    name: "Bow tie",    slot: "neck", icon: "bowtie",    price: 75,  level: 1, tintable: true,  desc: "Formal. For dinner.", aliases: ["bow tie", "bowtie"] },
    { id: "medal",     name: "Gold medal", slot: "neck", icon: "medal",     price: 160, level: 3, tintable: false, desc: "Champion of napping.", aliases: ["medal", "gold medal"] },
    /* body */
    { id: "hoodie",    name: "Hoodie",     slot: "body", icon: "hoodie",    price: 110, level: 1, tintable: true,  desc: "Streetwear, cat edition.", aliases: ["hoodie"] },
    { id: "backpack",  name: "Backpack",   slot: "body", icon: "backpack",  price: 130, level: 2, tintable: true,  desc: "Snacks go in here. Probably.", aliases: ["backpack", "bag"] },
    { id: "cape",      name: "Cape",       slot: "body", icon: "cape",      price: 170, level: 3, tintable: true,  desc: "It flutters. Heroically.", aliases: ["cape"] },
    { id: "wings",     name: "Wings",      slot: "body", icon: "wings",     price: 240, level: 5, tintable: false, desc: "Small wings. Big dreams.", aliases: ["wings", "wing"] },
    /* rooms */
    { id: "living",    name: "Living room",slot: "room", icon: "home",      price: 0,   level: 1, tintable: false, desc: "Home sweet home.", aliases: ["living room", "living"] },
    { id: "bedroom",   name: "Bedroom",    slot: "room", icon: "bed",       price: 0,   level: 1, tintable: false, desc: "Soft light, nap energy.", aliases: ["bedroom"] },
    { id: "garden",    name: "Garden",     slot: "room", icon: "leaf",      price: 0,   level: 1, tintable: false, desc: "Flowers and fresh air.", aliases: ["garden"] },
    { id: "night",     name: "Night",      slot: "room", icon: "moon",      price: 0,   level: 1, tintable: false, desc: "Stars out, lights low.", aliases: ["night"] },
    { id: "beach",     name: "Beach",      slot: "room", icon: "beach",     price: 150, level: 2, tintable: false, desc: "Sand, umbrella, sea breeze.", aliases: ["beach"] },
    { id: "snow",      name: "Snow day",   slot: "room", icon: "snowflake", price: 150, level: 2, tintable: false, desc: "A snowman friend included.", aliases: ["snow day", "snow"] },
    { id: "space",     name: "Space",      slot: "room", icon: "rocket",    price: 250, level: 4, tintable: false, desc: "One small step for Padi.", aliases: ["space", "moon base"] }
  ];

  var TINTS = [
    { id: "rose",  name: "Rose",  hex: "#e2607a" },
    { id: "sky",   name: "Sky",   hex: "#3a9bd5" },
    { id: "mint",  name: "Mint",  hex: "#2fbf9a" },
    { id: "grape", name: "Grape", hex: "#8f6fd8" },
    { id: "sunny", name: "Sunny", hex: "#f5a623" },
    { id: "berry", name: "Berry", hex: "#c23a6e" },
    { id: "teal",  name: "Teal",  hex: "#1f8a9e" },
    { id: "cocoa", name: "Cocoa", hex: "#8a5a3b" }
  ];

  var LOOKS = [
    { id: "cool",   name: "Cool Cat",  icon: "sunglasses", desc: "Cap, shades and the chain.",
      items: ["cap", "sunglasses", "chain"], room: null, tint: "sky" },
    { id: "royal",  name: "Royal",     icon: "crown",      desc: "Crown, medal and cape.",
      items: ["crown", "medal", "cape"], room: null, tint: "berry" },
    { id: "beach",  name: "Beach Day", icon: "beach",      desc: "Flower, shades, and the beach itself.",
      items: ["flower", "sunglasses"], room: "beach", tint: "sunny" },
    { id: "cozy",   name: "Cosy",      icon: "beanie",     desc: "Beanie, scarf and hoodie.",
      items: ["beanie", "scarf", "hoodie"], room: "bedroom", tint: "rose" },
    { id: "hero",   name: "Super Padi",icon: "cape",       desc: "Mask, cape and medal.",
      items: ["mask", "cape", "medal"], room: null, tint: "berry" },
    { id: "party",  name: "Party Time",icon: "party",      desc: "Party hat, star shades, bow tie.",
      items: ["party", "starshades", "bowtie"], room: null, tint: "grape" }
  ];

  function itemById(id) {
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i];
    return null;
  }
  function lookById(id) {
    for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i];
    return null;
  }
  function tintById(id) {
    for (var i = 0; i < TINTS.length; i++) if (TINTS[i].id === id) return TINTS[i];
    return TINTS[0];
  }
  function itemsBySlot(slot) {
    return ITEMS.filter(function (it) { return it.slot === slot; });
  }
  function freeIds() {
    return ITEMS.filter(function (it) { return it.price === 0; })
      .map(function (it) { return it.id; });
  }
  function emptyEquipped() { return { hat: null, eyes: null, neck: null, body: null }; }

  /* Migrate any older / partial save into a sane shop state.
     legacyOutfit / legacyRoom are the pre-Day-6 single-choice fields. */
  function normaliseShop(raw, legacyOutfit, legacyRoom) {
    raw = raw && typeof raw === "object" ? raw : {};
    var owned = {};
    freeIds().forEach(function (id) { owned[id] = true; });
    if (Array.isArray(raw.owned)) raw.owned.forEach(function (id) {
      if (itemById(id)) owned[id] = true;
    });
    var equipped = emptyEquipped();
    if (raw.equipped && typeof raw.equipped === "object") {
      Object.keys(equipped).forEach(function (slot) {
        var id = raw.equipped[slot];
        var it = id && itemById(id);
        if (it && it.slot === slot && owned[id]) equipped[slot] = id;
      });
    } else if (legacyOutfit && legacyOutfit !== "none") {
      var li = itemById(legacyOutfit);
      if (li && equipped.hasOwnProperty(li.slot)) equipped[li.slot] = li.id;
    }
    var room = raw.room || legacyRoom || "living";
    var ri = itemById(room);
    if (!ri || ri.slot !== "room" || !owned[room]) room = "living";
    return {
      owned: Object.keys(owned),
      equipped: equipped,
      room: room,
      tint: tintById(raw.tint).id
    };
  }

  function isOwned(shop, id) { return shop.owned.indexOf(id) !== -1; }

  /* Daily deal: one paid item at 30% off, rotating by calendar date. */
  function dailyDeal(dateStr) {
    var paid = ITEMS.filter(function (it) { return it.price > 0; });
    var h = 0, s = String(dateStr || "");
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return paid[h % paid.length];
  }
  function priceFor(item, dateStr) {
    if (!item || item.price === 0) return 0;
    if (dateStr && dailyDeal(dateStr).id === item.id)
      return Math.round(item.price * 0.7 / 5) * 5;
    return item.price;
  }
  function isDeal(item, dateStr) {
    return !!item && item.price > 0 && !!dateStr && dailyDeal(dateStr).id === item.id;
  }

  function canBuy(shop, item, coins, level) {
    if (!item) return { ok: false, reason: "unknown" };
    if (isOwned(shop, item.id)) return { ok: false, reason: "owned" };
    if ((level || 1) < item.level) return { ok: false, reason: "level", needLevel: item.level };
    return { ok: true };
  }
  /* Buy (does not check coins — caller shows the price; we verify here). */
  function buy(shop, id, coins, level, dateStr) {
    var item = itemById(id);
    var gate = canBuy(shop, item, coins, level);
    if (!gate.ok) return { ok: false, reason: gate.reason, needLevel: gate.needLevel, shop: shop, coins: coins, cost: 0 };
    var cost = priceFor(item, dateStr);
    if (coins < cost) return { ok: false, reason: "coins", shop: shop, coins: coins, cost: cost, short: cost - coins };
    var next = normaliseShop(shop);
    next.owned.push(id);
    return { ok: true, item: item, shop: next, coins: coins - cost, cost: cost };
  }

  /* Equip toggles: tapping the worn piece takes it off. Rooms just switch. */
  function equip(shop, id) {
    var item = itemById(id);
    if (!item || !isOwned(shop, id)) return { ok: false, shop: shop };
    var next = normaliseShop(shop);
    if (item.slot === "room") {
      next.room = id;
      return { ok: true, shop: next, wearing: true };
    }
    if (next.equipped[item.slot] === id) {
      next.equipped[item.slot] = null;
      return { ok: true, shop: next, wearing: false };
    }
    next.equipped[item.slot] = id;
    return { ok: true, shop: next, wearing: true };
  }
  function unequipAll(shop) {
    var next = normaliseShop(shop);
    next.equipped = emptyEquipped();
    return next;
  }
  function equippedItems(shop) {
    return Object.keys(shop.equipped).map(function (slot) {
      return shop.equipped[slot] ? itemById(shop.equipped[slot]) : null;
    }).filter(Boolean);
  }

  function lookPieces(look) {
    var ids = look.items.slice();
    if (look.room) ids.push(look.room);
    return ids.map(itemById).filter(Boolean);
  }
  function lookStatus(shop, look, level, dateStr) {
    var pieces = lookPieces(look);
    var missing = pieces.filter(function (it) { return !isOwned(shop, it.id); });
    var cost = missing.reduce(function (sum, it) { return sum + priceFor(it, dateStr); }, 0);
    var locked = missing.filter(function (it) { return (level || 1) < it.level; });
    return { pieces: pieces, missing: missing, cost: cost,
             locked: locked, complete: missing.length === 0 };
  }
  function applyLook(shop, look) {
    var next = normaliseShop(shop);
    look.items.forEach(function (id) {
      var it = itemById(id);
      if (it && isOwned(next, id)) next.equipped[it.slot] = id;
    });
    if (look.room && isOwned(next, look.room)) next.room = look.room;
    if (look.tint) next.tint = tintById(look.tint).id;
    return next;
  }
  /* Surprise me: random owned piece per slot (sometimes bare). */
  function randomEquipped(shop, rng) {
    rng = rng || Math.random;
    var next = normaliseShop(shop);
    Object.keys(next.equipped).forEach(function (slot) {
      var pool = itemsBySlot(slot).filter(function (it) { return isOwned(next, it.id); });
      next.equipped[slot] = (!pool.length || rng() < 0.2)
        ? null : pool[Math.floor(rng() * pool.length)].id;
    });
    return next;
  }

  /* Chat: "wear the crown", "take off the hat", "go to the beach",
     "open the shop", "what are you wearing", "take everything off". */
  function clean(text) {
    return " " + String(text || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ").trim() + " ";
  }
  function findItem(text, slots) {
    var t = clean(text), best = null, bestLen = 0;
    ITEMS.forEach(function (it) {
      if (slots && slots.indexOf(it.slot) === -1) return;
      it.aliases.forEach(function (a) {
        if (t.indexOf(" " + a + " ") !== -1 && a.length > bestLen) {
          best = it; bestLen = a.length;
        }
      });
    });
    return best;
  }
  function parseShopRequest(text) {
    var t = clean(text);
    if (/ (open|show|go to|visit) (the )?(shop|store) /.test(t) ||
        t.trim() === "shop") return { type: "shop" };
    if (/what (are|r) you wearing/.test(t) || /wetin you wear/.test(t))
      return { type: "wearing" };
    if (/(take|remove) (everything|all|it all) off/.test(t) ||
        / undress /.test(t) || /remove (your )?(clothes|outfit)/.test(t))
      return { type: "undress" };
    if (/(take off|remove)/.test(t)) {
      var off = findItem(text, ["hat", "eyes", "neck", "body"]);
      if (off) return { type: "remove", id: off.id };
      return { type: "undress" };
    }
    if (/(go to|take me to|visit|move to|change (the )?room to)/.test(t)) {
      var room = findItem(text, ["room"]);
      if (room) return { type: "room", id: room.id };
    }
    if (/(wear|put on|dress)/.test(t)) {
      var wear = findItem(text, ["hat", "eyes", "neck", "body"]);
      if (wear) return { type: "wear", id: wear.id };
      return { type: "shop" };
    }
    return null;
  }

  return {
    SLOTS: SLOTS, ITEMS: ITEMS, TINTS: TINTS, LOOKS: LOOKS,
    itemById: itemById, lookById: lookById, tintById: tintById,
    itemsBySlot: itemsBySlot, freeIds: freeIds,
    normaliseShop: normaliseShop, isOwned: isOwned,
    dailyDeal: dailyDeal, priceFor: priceFor, isDeal: isDeal,
    canBuy: canBuy, buy: buy, equip: equip, unequipAll: unequipAll,
    equippedItems: equippedItems, lookPieces: lookPieces,
    lookStatus: lookStatus, applyLook: applyLook,
    randomEquipped: randomEquipped, parseShopRequest: parseShopRequest
  };
});
