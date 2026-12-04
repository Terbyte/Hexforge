/* HEXFORGE — v0.1.0 playtest build
   Single-action queue idle RPG. Two characters, two skills, offline claim.
   No dependencies. Saves to localStorage under hexforge-v1. */
(function () {
  'use strict';

  var SAVE_KEY = 'hexforge-v1';
  var BUILD = "0.23.0";

  // ---- balance knobs ----
  var XP_EXP = 1.62;          // xpNeed(lvl) = 45 * lvl^XP_EXP
  var OFFLINE_BASE_H = 8;     // hours
  var OFFLINE_MAX_CYCLES = 20000;   // hard ceiling for one claim
  var OFFLINE_LADDER = [
    { h: 8,  eff: 0.60, cost: 0 },
    { h: 10, eff: 0.70, cost: 60 },
    { h: 12, eff: 0.80, cost: 120 },
    { h: 14, eff: 0.90, cost: 240 },
    { h: 16, eff: 0.95, cost: 480 },
    { h: 24, eff: 1.00, cost: 960 }
  ];
  var TASK_SLOTS = 5;
  var TASK_REFRESH_MS = 6 * 3600 * 1000;
  var OFFLINE_EFF = 0.60;     // base efficiency
  var QUEUE_MAX = 3;
  var SPEED_FLOOR = 0.35;     // seconds
  var TICK_MS = 200;
  var MAX_CATCHUP = 300;

  // ---- skills ----
  var SKILLS = {
    forage: { name: 'Foraging',    colour: 'var(--leaf)' },
    wood:   { name: 'Woodcutting', colour: '#9a7a4f' },
    alch:   { name: 'Alchemy',     colour: 'var(--brew)' },
    craft:  { name: 'Woodworking', colour: '#c79a5b' },
    mine:   { name: 'Mining',      colour: '#8a8fa8' },
    delve:  { name: 'Combat',      colour: 'var(--danger)' }
  };
  var SKILL_ORDER = ['forage', 'wood', 'alch', 'craft', 'mine', 'delve'];

  // ---- classes ----
  // ---- generated art (see art/art.py) ----
  var ART = {
    pick: 'i_pick', root: 'i_root', moon: 'i_moon', thicket: 'i_thicket', snare: 'i_snare',
    tonic: 'i_tonic', elixir: 'i_elixir', philtre: 'i_philtre', delve: 'i_delve', patrol: 'i_patrol',
    beginner: 'c_beginner', witch: 'c_witch', knight: 'c_knight', ranger: 'c_ranger', mage: 'c_mage',
    herb: 'i_pick', potion: 'i_tonic', key: 'm_key', gold: 'm_gold', sigil: 'm_sigil'
  };
  function artImg(key, fallback, cls) {
    var f = ART[key];
    if (!f) return fallback || '';
    return '<img class="ico ' + (cls || '') + '" src="art/t_' + f + '.webp" alt="" width="256" height="256">';
  }

  var CLASSES = {
    beginner: { name: 'Beginner', icon: '🧭', tier: 0, best: 'Everything, weakly',
                blurb: 'No bonuses, no penalties. Pick a path at total level 10.',
                xp: { alch: 1, forage: 1, wood: 1, craft: 1, mine: 1, delve: 1 }, key: 1, power: 1,
                attr: { str: 1.0, agi: 1.0, int: 1.0, vit: 1.0 } },
    witch:    { name: 'Witch',  icon: '🧙', tier: 1, best: 'Alchemy · brewing',
                blurb: '+25% alchemy xp, so potions come faster and fund everything.',
                xp: { alch: 1.25, forage: 1.0, wood: 1.0, craft: 1.15, mine: 1.0, delve: 1.0 }, key: 1.0, power: 1.0,
                attr: { str: 0.90, agi: 1.0, int: 1.35, vit: 1.0 } },
    knight:   { name: 'Knight', icon: '🛡', tier: 1, best: 'Combat · Wispwood',
                blurb: '+25% delve xp and +18% attack — pushes to deeper floors.',
                xp: { alch: 1.0, forage: 1.0, wood: 1.0, craft: 1.0, mine: 1.2, delve: 1.25 }, key: 1.0, power: 1.18,
                attr: { str: 1.35, agi: 0.95, int: 0.85, vit: 1.30 } },
    ranger:   { name: 'Ranger', icon: '🏹', tier: 1, best: 'Foraging · keys',
                blurb: '+20% foraging xp and nearly double key drops, so runs never stall.',
                xp: { alch: 1.0, forage: 1.2, wood: 1.25, craft: 1.0, mine: 1.0, delve: 1.0 }, key: 1.9, power: 1.0,
                attr: { str: 0.95, agi: 1.35, int: 1.0, vit: 1.10 } },
    mage:     { name: 'Mage',   icon: '🔮', tier: 1, best: 'Everything, evenly',
                blurb: '+12% to all three skills and a small attack bonus.',
                xp: { alch: 1.12, forage: 1.12, wood: 1.12, craft: 1.12, mine: 1.12, delve: 1.12 }, key: 1.0, power: 1.08,
                attr: { str: 1.10, agi: 1.10, int: 1.10, vit: 1.10 } }
  };
  // tier 2 is designed, not built — the UI shows it as planned
  var TIER2 = [
    { name: 'Hexbinder', from: 'witch',  note: 'curses that raise dungeon loot' },
    { name: 'Warden',    from: 'knight', note: 'shields a run: one wipe forgiven' },
    { name: 'Trapper',   from: 'ranger', note: 'passive key income while parked' },
    { name: 'Archmage',  from: 'mage',   note: 'casts between skill checks' }
  ];
  var SPEC_LEVEL = 10;
  var SLOT_FREE = 6;
  var CREW_MULT = [1.0, 0.7, 0.45];   // 1st, 2nd, 3rd worker on the same task
  var CREW_MAX = 3;
  var CREW_XP = 0.35;                 // crew earn a third of the xp a hero would
  var HERO_XP = 1.15;                 // the character you play earns 15% more
  var CREW_TASK = { forage: 'pick', alch: 'tonic', delve: 'patrol' };
  var CREW_UNLOCK_LV = 2;             // the hero must earn the first level of a skill
  var CREW_LABEL = {};
  Object.keys(SKILLS).forEach(function (k) { CREW_LABEL[k] = SKILLS[k].name; });

  var RANDOM_NAMES = [
    'Maeve', 'Rook', 'Sable', 'Corvin', 'Wren', 'Ashe', 'Dorian', 'Lys',
    'Fenn', 'Isolde', 'Bram', 'Nyra', 'Kestrel', 'Orin', 'Vesper', 'Thorne',
    'Mira', 'Galen', 'Sorrel', 'Elias', 'Nyx', 'Rhea', 'Tobin', 'Willa'
  ];
  function randomName() {
    var n = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
    if (S.chars.some(function (c) { return c.name === n; })) return randomName();
    return n;
  }

  // ---- dungeon ----
  var DUNGEON = {
    name: 'Wispwood',
    sec: 18,
    baseHp: 14,
    growth: 1.35,
    bossEvery: 5,
    bossHp: 1.8,
    bossLoot: 2.5,
    keyCost: 1,
    dropChance: 0.30           // every boss floor drops, plain floors 30%
  };

  // ---- equipment ----
  // One item per slot, stored on the character. Gear adds flat Attack/Defence/HP;
  // the weapon's Attack is added *after* the class multiplier so its printed value
  // is exactly what the Attack line gains.
  var GEAR_SLOTS = [
    { id: 'weapon', name: 'Weapon', glyph: '⚔', stat: 'atk', statLabel: 'Attack' },
    { id: 'armour', name: 'Armour', glyph: '🛡', stat: 'def', statLabel: 'Defence' },
    { id: 'charm',  name: 'Charm',  glyph: '✦', stat: 'hp',  statLabel: 'HP' }
  ];
  var RARITY = {
    common: { name: 'Common', mult: 1.00, col: '#9d97b5' },
    rare:   { name: 'Rare',   mult: 1.65, col: '#6fc3ff' },
    epic:   { name: 'Epic',   mult: 2.60, col: '#c08bff' },
    crafted:{ name: 'Crafted', mult: 1.00, col: '#9ce0b0' }
  };
  var GEAR_NAMES = {
    weapon: {
      beginner: ['Chipped Blade', 'Wanderer Stick', 'Road Iron'],
      witch: ['Hexwood Wand', 'Cinderrod', 'Moonspite'],
      knight: ['Bastion Blade', 'Ironsworn', 'Warden Edge'],
      ranger: ['Thornshot', 'Quickbow', 'Briar Spike'],
      mage: ['Runestaff', 'Starfall Rod', 'Prism Wand']
    },
    armour: {
      beginner: ['Padded Coat', 'Scrap Vest', 'Road Cloak'],
      witch: ['Hexweave Robe', 'Nightwrap', 'Veilcoat'],
      knight: ['Bulwark Plate', 'Ironhide', 'Aegis Mail'],
      ranger: ['Leather Harness', 'Trailcoat', 'Bramble Vest'],
      mage: ['Starbound Robe', 'Mistcloak', 'Rune Vest']
    },
    charm: {
      beginner: ['Tarnished Coin', 'Lucky Stone', 'Old Charm'],
      witch: ['Bone Sigil', 'Grave Charm', 'Crow Fetish'],
      knight: ['Oath Token', 'Iron Ward', 'Anvil Seal'],
      ranger: ['Hawk Feather', 'Trailbead', 'Snare Knot'],
      mage: ['Star Shard', 'Ley Crystal', 'Arcane Eye']
    }
  };
  var GEAR_BAG_MAX = 24;          // M3: hard inventory cap, warned when full
  var SELQTY = {};
  var SHOPQTY = {};   // trade stack counter per material
  var bagSel = null;              // which bag row's detail card is open (not saved)

  // ---- actions ----
  var ACTIONS = [
    // foraging
    { id: 'pick',    skill: 'forage', name: 'Pick Herbs',    icon: '🌿', sec: 6,  lvl: 1,  give: { herb: 2 } },
    { id: 'root',    skill: 'forage', name: 'Root Patch',    icon: '🌱', sec: 15, lvl: 4,  give: { herb: 6 } },
    { id: 'moon',    skill: 'forage', name: 'Harvest Moonbloom', icon: '🌸', sec: 30, lvl: 9, give: { herb: 14 } },
    { id: 'thicket', skill: 'forage', name: 'Search Thicket', icon: '🍃', sec: 45, lvl: 16, give: { herb: 26, sigil: 0.2 } },
    { id: 'snare',   skill: 'forage', name: 'Set Snares',     icon: '🪤', sec: 20, lvl: 6, give: { herb: 4, hide: 1 }, keyChance: 0.22 },
    { id: 'fibre',   skill: 'forage', name: 'Strip Fibre',    icon: '🧵', sec: 12, lvl: 3, give: { fiber: 3 } },
    // woodcutting
    { id: 'chop',    skill: 'wood',  name: 'Chop Logs',      icon: '🪓', sec: 6,  lvl: 1,  give: { log: 2 } },
    { id: 'fell',    skill: 'wood',  name: 'Fell Tall Tree', icon: '🌳', sec: 15, lvl: 4,  give: { log: 6 } },
    { id: 'season',  skill: 'wood',  name: 'Season Timber',  icon: '🪵', sec: 30, lvl: 9,  give: { log: 14 } },
    // woodworking
    { id: 'saw',     skill: 'craft', name: 'Saw Planks',     icon: '🪚', sec: 12, lvl: 1,  cost: { log: 3 },  give: { plank: 2 } },
    { id: 'joint',   skill: 'craft', name: 'Joint Beams',    icon: '🏗', sec: 24, lvl: 5,  cost: { log: 9 },  give: { plank: 6 } },
    { id: 'carve',   skill: 'craft', name: 'Carve Charm',    icon: '🎏', sec: 40, lvl: 10, cost: { log: 16 }, give: { plank: 12 } },
    // mining
    { id: 'chip',    skill: 'mine',  name: 'Chip Ore',       icon: '⛏️', sec: 8,  lvl: 1,  give: { ore: 2 } },
    { id: 'shaft',   skill: 'mine',  name: 'Dig Shaft',      icon: '🕳', sec: 18, lvl: 5,  give: { ore: 6 } },
    { id: 'seam',    skill: 'mine',  name: 'Break Seam',     icon: '🪨', sec: 34, lvl: 10, give: { ore: 14 } },
    // alchemy
    { id: 'tonic',   skill: 'alch',   name: 'Brew Tonic',    icon: '🧪', sec: 10, lvl: 1,  cost: { herb: 4 },  give: { potion: 1 } },
    { id: 'elixir',  skill: 'alch',   name: 'Distil Elixir', icon: '⚗️', sec: 25, lvl: 6,  cost: { herb: 10 }, give: { potion: 2 } },
    { id: 'philtre', skill: 'alch',   name: 'Decant Philtre', icon: '🔮', sec: 40, lvl: 13, cost: { herb: 22 }, give: { potion: 5, sigil: 0.35 } },
    // dungeon
    { id: 'delve',   skill: 'delve',  name: 'Descend',       icon: '⚔️', sec: 18, lvl: 1, cost: { key: 1 }, give: {}, fight: true },
    { id: 'patrol',  skill: 'delve',  name: 'Patrol Road',   icon: '🚩', sec: 15, lvl: 3, give: { gold: 14 } }
  ];

  var TABS = ['home', 'forage', 'wood', 'alch', 'craft', 'mine', 'delve', 'work', 'sell', 'crew', 'tasks', 'shop'];
  var CREW_BASE_SLOTS = 15;
  var CREW_SLOT_PRICE = 120;

  // ---- helpers ----
  var $ = function (id) { return document.getElementById(id); };
  function fmt(n) {
    n = Math.floor(n);
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
    return String(n);
  }
  function xpNeed(lvl) { return Math.floor(45 * Math.pow(lvl, XP_EXP)); }
  function actionById(id) {
    for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].id === id) return ACTIONS[i];
    return null;
  }
  function cm() { return S.chars[S.active] || null; }

  // ---- state ----
  function blankChar(name, clsKey, icon) {
    var c = CLASSES[clsKey] || CLASSES.beginner;
    var ch = {
      name: name, cls: c.name, clsKey: (CLASSES[clsKey] ? clsKey : 'beginner'), icon: icon || c.icon,
      skills: { forage: { lvl: 1, xp: 0 }, wood: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 },
                craft: { lvl: 1, xp: 0 }, mine: { lvl: 1, xp: 0 }, delve: { lvl: 1, xp: 0 } },
      act: null,          // { id, started, repeat }
      crew: null,         // action id this character works as crew
      crewBuf: {},        // fractional yield buffer
      crewAt: Date.now(),
      gear: { weapon: null, armour: null, charm: null },
      bag: [],            // dropped gear that is not equipped
      seenAt: Date.now(), // last moment this character was the active one
      queue: []
    };
    syncAttrs(ch);
    return ch;
  }
  function blankState() {
    return {
      v: 1,
      t: Date.now(),
      lastSeen: Date.now(),
      active: 0,
      account: { name: 'Wanderer', created: Date.now() },
      chars: [],
      inv: { herb: 0, potion: 0 },
      gold: 0,
      keys: 0,
      sigils: 0,
      crewSlots: CREW_BASE_SLOTS,
      run: null,          // { floor, unbanked:{gold,herb,sigil} }
      rig: 0,
      speed: 1,
      tasks: { list: [], next: Date.now() + TASK_REFRESH_MS },
      tab: 'home'
    };
  }
  var S = blankState();
  var QTY = {};          // per-action quantity for the ADD button (not saved)
  var hardReset = false; // blocks the autosave during a reset reload
  var lastSave = 0;
  var offlineOpen = false;   // ticks must not replay the gap while the report is on screen

  // ---- persistence ----
  function save() {
    if (hardReset) return;
    S.t = Date.now();
    S.lastSeen = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private mode */ }
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    if (!raw) return false;
    var d;
    try { d = JSON.parse(raw); } catch (e) { return false; }
    if (!d || d.v !== 1 || !Array.isArray(d.chars) || !d.chars.length) return false;
    S = d;
    // defensive defaults for older partial saves
    if (!S.inv) S.inv = { herb: 0, potion: 0 };
    if (typeof S.gold !== 'number') S.gold = 0;
    if (typeof S.sigils !== 'number') S.sigils = 0;
    if (S.run === undefined) S.run = null;
    if (!S.account) S.account = { name: 'Wanderer', created: S.t || Date.now() };
    if (S.active == null || !S.chars[S.active]) S.active = 0;
    if (typeof S.rig !== 'number' || !OFFLINE_LADDER[S.rig]) S.rig = 0;
    if (typeof S.crewSlots !== 'number') S.crewSlots = CREW_BASE_SLOTS;
    // migrate: six skills, and crew stored as a skill key becomes an action key
    S.chars.forEach(function (c) {
      SKILL_ORDER.forEach(function (k) {
        if (!c.skills[k]) c.skills[k] = { lvl: 1, xp: 0 };
      });
      if (c.crew && SKILLS[c.crew]) {
        var acts = ACTIONS.filter(function (a) { return a.skill === c.crew; });
        c.crew = acts.length ? acts[0].id : null;
      }
      if (c.crew && !actionById(c.crew)) c.crew = null;
    });

    if (!S.speed) S.speed = 1;
    if (!S.tasks || !Array.isArray(S.tasks.list)) S.tasks = { list: [], next: Date.now() + TASK_REFRESH_MS };
    while (S.tasks.list.length < TASK_SLOTS) S.tasks.list.push(makeTask(S.chars[S.active]));
    S.chars.forEach(function (c) {
      if (!c.skills) c.skills = { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 }, delve: { lvl: 1, xp: 0 } };
      if (!c.skills.delve) c.skills.delve = { lvl: 1, xp: 0 };
      if (!Array.isArray(c.queue)) c.queue = [];
      c.queue = c.queue.map(function (q) { return typeof q === 'string' ? { id: q, n: 1 } : q; });
      if (c.act === undefined) c.act = null;
      if (typeof c.seenAt !== 'number') c.seenAt = S.lastSeen || Date.now();
      if (c.crew === undefined) c.crew = null;
      if (!c.crewBuf) c.crewBuf = {};
      if (typeof c.crewAt !== 'number') c.crewAt = Date.now();
      // M2 migration: every character gets the three empty slots and a bag
      if (!c.gear) c.gear = { weapon: null, armour: null, charm: null };
      GEAR_SLOTS.forEach(function (s) { if (c.gear[s.id] === undefined) c.gear[s.id] = null; });
      if (!Array.isArray(c.bag)) c.bag = [];
      if (!c.clsKey) {
        var match = Object.keys(CLASSES).filter(function (k) { return CLASSES[k].name === c.cls; })[0];
        c.clsKey = match || 'witch';
      }
      syncAttrs(c);   // migration: old saves get their attributes computed on load
    });
    return true;
  }

  // ---- inventory ----
  function have(k) { return S.inv[k] || 0; }
  function add(k, n) {
    if (!k) return;
    if (k === 'sigil') { S.sigils += n; return; }
    if (k === 'gold') { S.gold += n; return; }
    S.inv[k] = have(k) + n;
  }
  function canPay(cost) {
    if (!cost) return true;
    for (var k in cost) if (have(k) < cost[k]) return false;
    return true;
  }
  function pay(cost) {
    if (!cost) return;
    for (var k in cost) S.inv[k] = have(k) - cost[k];
  }
  function shortOf(cost) {
    var out = [];
    for (var k in cost) if (have(k) < cost[k]) out.push(k);
    return out;
  }

  // ---- tasks ----
  function topLevel(ch) {
    return Math.max(ch.skills.forage.lvl || 1, ch.skills.alch.lvl || 1);
  }
  function round10(n) { return Math.max(10, Math.round(n / 10) * 10); }
  function makeTask(ch) {
    var lvl = ch ? topLevel(ch) : 1;
    var roll = Math.random();
    if (roll < 0.42) {
      return { id: 'g' + Math.random().toString(36).slice(2, 7), kind: 'gather',
               label: 'Harvest herbs', need: round10(20 + lvl * 14), prog: 0,
               reward: 5 + Math.floor(Math.random() * 5) };
    }
    if (roll < 0.74) {
      return { id: 'b' + Math.random().toString(36).slice(2, 7), kind: 'brew',
               label: 'Brew potions', need: Math.max(3, Math.floor(3 + lvl / 3)), prog: 0,
               reward: 6 + Math.floor(Math.random() * 4) };
    }
    return { id: 'a' + Math.random().toString(36).slice(2, 7), kind: 'actions',
             label: 'Complete actions', need: round10(30 + lvl * 9), prog: 0,
             reward: 5 + Math.floor(Math.random() * 4) };
  }
  function bumpTasks(a) {
    if (!S.tasks) return;
    S.tasks.list.forEach(function (t) {
      if (t.claimed) return;
      if (t.kind === 'gather' && a.give && a.give.herb) t.prog += a.give.herb;
      else if (t.kind === 'brew' && a.give && a.give.potion) t.prog += a.give.potion;
      else if (t.kind === 'actions') t.prog += 1;
    });
  }
  function claimTask(id) {
    var i = -1;
    for (var j = 0; j < S.tasks.list.length; j++) if (S.tasks.list[j].id === id) i = j;
    if (i < 0) return;
    var t = S.tasks.list[i];
    if (t.prog < t.need) return;
    S.sigils += t.reward;
    S.tasks.list.splice(i, 1);
    S.tasks.list.push(makeTask(cm()));
    save(); render();
    flashHint('Contract paid: +' + t.reward + ' Sigils');
  }
  function buyRig() {
    var next = S.rig + 1;
    if (next >= OFFLINE_LADDER.length) return;
    var cost = OFFLINE_LADDER[next].cost;
    if (S.sigils < cost) { flashHint('Need ' + cost + ' Sigils — you have ' + S.sigils); return; }
    S.sigils -= cost;
    S.rig = next;
    save(); render();
    flashHint('Rig upgraded: ' + OFFLINE_LADDER[next].h + 'h at ' + Math.round(OFFLINE_LADDER[next].eff * 100) + '%');
  }

  // ---- xp ----
  function classBonus(ch, kind) {
    var c = CLASSES[ch && ch.clsKey] || CLASSES.beginner;
    if (kind === 'key') return c.key;
    if (kind === 'power') return c.power;
    return (c.xp && c.xp[kind]) || 1;
  }

  function addXp(ch, skill, amount) {
    var st = ch.skills[skill];
    if (!st) return;
    st.xp += amount * classBonus(ch, skill);
    var guard = 0;
    while (st.xp >= xpNeed(st.lvl) && guard++ < 50) {
      st.xp -= xpNeed(st.lvl);
      st.lvl += 1;
    }
    syncAttrs(ch);
  }

  // ---- attributes ----
  // STR/AGI/INT/VIT grow with the three skills, then the class shapes them.
  // Beginner is the flat baseline so picking a path at total level 10 feels real.
  function attrBase(ch) {
    function lv(k) { return (ch.skills[k] && ch.skills[k].lvl) || 1; }
    var f = lv('forage'), a = lv('alch'), d = lv('delve');
    var w = lv('wood'), c = lv('craft'), m = lv('mine');
    return {
      str: 4 + 1.6 * d + 0.4 * f + 0.5 * w + 0.6 * m,
      agi: 4 + 1.2 * f + 0.6 * d + 0.3 * c,
      int: 4 + 1.8 * a + 0.3 * f + 0.7 * c,
      vit: 4 + 1.1 * d + 0.4 * a + 0.5 * m
    };
  }
  function attrs(ch) {
    var c = CLASSES[ch && ch.clsKey] || CLASSES.beginner;
    var m = c.attr || { str: 1, agi: 1, int: 1, vit: 1 };
    var b = attrBase(ch || { skills: {} });
    return {
      STR: Math.round(b.str * m.str),
      AGI: Math.round(b.agi * m.agi),
      INT: Math.round(b.int * m.int),
      VIT: Math.round(b.vit * m.vit)
    };
  }
  function gearSum(ch) {
    var out = { atk: 0, def: 0, hp: 0 };
    if (!ch || !ch.gear) return out;
    for (var i = 0; i < GEAR_SLOTS.length; i++) {
      var it = ch.gear[GEAR_SLOTS[i].id];
      if (!it) continue;
      out.atk += it.atk || 0;
      out.def += it.def || 0;
      out.hp += it.hp || 0;
    }
    return out;
  }
  function stats(ch) {
    var A = attrs(ch);
    var g = gearSum(ch);
    return {
      atk: Math.round(A.STR * 1.9 + A.AGI * 0.8),
      def: Math.round(A.VIT * 1.2 + A.AGI * 0.4) + g.def,
      hp: Math.round(24 + A.VIT * 3.2) + g.hp,
      crit: Math.round((5 + A.AGI * 0.35) * 10) / 10,
      gear: g
    };
  }
  function syncAttrs(ch) {
    ch.attrs = attrs(ch);
    ch.stats = stats(ch);
    return ch.attrs;
  }
  function classShape(c) {
    var m = (c && c.attr) || {};
    var out = [];
    ['str', 'agi', 'int', 'vit'].forEach(function (k) {
      var v = m[k] || 1;
      if (v > 1.001) out.push('+' + Math.round((v - 1) * 100) + '% ' + k.toUpperCase());
      else if (v < 0.999) out.push(Math.round((v - 1) * 100) + '% ' + k.toUpperCase());
    });
    return out.join(', ') || 'balanced';
  }
  // VIT softens a wipe: half of the pile survives at baseline, up to three quarters
  function wipeKeep(ch) {
    var vit = attrs(ch).VIT;
    return Math.min(0.75, 0.5 + Math.max(0, (vit - 6) / 96) * 0.25);
  }
  // AGI shortens a delve cycle: 1s at 40 AGI, 2s at 80, 3s at 120
  function agiShave(ch) {
    if (!ch) return 0;
    return Math.min(3, Math.floor(attrs(ch).AGI / 40));
  }
  function xpGainFor(a) {
    return Math.round(6 + a.sec * 0.55 + (a.lvl || 1));
  }

  // ---- dungeon ----
  // Weapon Attack lands after the class multiplier, so the number on the item is
  // exactly the number the Attack line gains when you equip it.
  function power(ch) {
    return stats(ch).atk * classBonus(ch, 'power') + gearSum(ch).atk;
  }
  function floorHp(floor) {
    var boss = floor % DUNGEON.bossEvery === 0;
    return DUNGEON.baseHp * Math.pow(DUNGEON.growth, floor - 1) * (boss ? DUNGEON.bossHp : 1);
  }
  function winChanceFrom(pwr, floor) {
    if (floor === undefined) floor = S.run ? S.run.floor : 1;
    var hp = floorHp(floor);
    return Math.max(0.12, Math.min(0.95, pwr / (pwr + hp * 0.55)));
  }
  function winChance(ch) {
    return winChanceFrom(power(ch));
  }
  function isBossFloor(floor) { return floor % DUNGEON.bossEvery === 0; }

  // tier grows with depth: floors 1-5 → T1, 6-10 → T2, ...
  function gearTier(floor) { return Math.max(1, Math.ceil(floor / 5)); }
  function pickRarity(boss) {
    var r = Math.random();
    if (boss) return r < 0.20 ? 'epic' : r < 0.60 ? 'rare' : 'common';
    return r < 0.06 ? 'epic' : r < 0.30 ? 'rare' : 'common';
  }
  function makeGear(floor, clsKey, slotId, rarity) {
    var slot = null;
    for (var i = 0; i < GEAR_SLOTS.length; i++) if (GEAR_SLOTS[i].id === slotId) slot = GEAR_SLOTS[i];
    if (!slot) slot = GEAR_SLOTS[0];
    var tier = gearTier(floor);
    rarity = rarity || pickRarity(isBossFloor(floor));
    var R = RARITY[rarity] || RARITY.common;
    var base = slot.stat === 'atk' ? 3 + tier * 3.4
             : slot.stat === 'def' ? 2.4 + tier * 2.8
             : 7 + tier * 7.5;
    var val = Math.max(1, Math.round(base * R.mult * (0.9 + Math.random() * 0.2)));
    var names = (GEAR_NAMES[slot.id] && GEAR_NAMES[slot.id][clsKey]) || GEAR_NAMES[slot.id].beginner;
    var it = {
      id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      slot: slot.id, tier: tier, rarity: rarity,
      name: names[Math.floor(Math.random() * names.length)],
      atk: 0, def: 0, hp: 0
    };
    it[slot.stat] = val;
    return it;
  }
  function gearValue(it) { return Math.max(it.atk || 0, it.def || 0, it.hp || 0); }

  function equipGear(id) {
    var ch = cm();
    if (!ch || !ch.gear) return;
    var at = -1;
    for (var i = 0; i < ch.bag.length; i++) if (ch.bag[i].id === id) { at = i; break; }
    if (at < 0) return;
    var it = ch.bag[at];
    var prev = ch.gear[it.slot] || null;
    if (prev && ch.bag.length >= GEAR_BAG_MAX) { flashHint('Bag full — unequip something first'); return; }
    ch.bag.splice(at, 1);
    if (prev) ch.bag.push(prev);
    ch.gear[it.slot] = it;
    if (bagSel === it.id) bagSel = null;
    syncAttrs(ch);
    save(); render();
    flashHint('Equipped ' + it.name + ' · +' + gearValue(it) + ' ' + slotStatLabel(it.slot));
  }
  function unequipGear(slotId) {
    var ch = cm();
    if (!ch || !ch.gear || !ch.gear[slotId]) return;
    if (ch.bag.length >= GEAR_BAG_MAX) { flashHint('Bag full — sell something first'); return; }
    var it = ch.gear[slotId];
    ch.gear[slotId] = null;
    ch.bag.push(it);
    syncAttrs(ch);
    save(); render();
    flashHint('Unequipped ' + it.name + ' · −' + gearValue(it) + ' ' + slotStatLabel(slotId));
  }
  function slotDef(slotId) {
    for (var i = 0; i < GEAR_SLOTS.length; i++) if (GEAR_SLOTS[i].id === slotId) return GEAR_SLOTS[i];
    return GEAR_SLOTS[0];
  }
  function slotStatLabel(slotId) { return slotDef(slotId).statLabel; }

  // ---- selling (M3) ----
  // What a piece fetches from the fence: its stat value, scaled by tier and a small
  // rarity bump. Deliberately well below the shop prices so foraging stays the income.
  function sellValue(it) {
    if (!it) return 0;
    var R = RARITY[it.rarity] || RARITY.common;
    var base = gearValue(it) * (1.5 + 0.5 * (it.tier || 1));
    return Math.max(1, Math.round(base * (0.9 + R.mult * 0.1)));
  }
  function sellGear(id) {
    var ch = cm();
    if (!ch || !ch.bag) return;
    var at = -1;
    for (var i = 0; i < ch.bag.length; i++) if (ch.bag[i].id === id) { at = i; break; }
    if (at < 0) return;
    var it = ch.bag[at];
    var paid = sellValue(it);
    ch.bag.splice(at, 1);
    S.gold += paid;
    if (bagSel === id) bagSel = null;
    save(); render();
    flashHint('Sold ' + it.name + ' for ' + paid + ' gold');
  }

  function resolveFight(ch) {
    if (!S.run) S.run = { floor: 1, unbanked: {} };
    var floor = S.run.floor;
    var boss = isBossFloor(floor);
    var roll = Math.random();
    var p = winChance(ch);
    addXp(ch, 'delve', 18 + floor * 4);

    if (roll <= p) {
      var mult = boss ? DUNGEON.bossLoot : 1;
      var loot = {
        gold: Math.round((8 + floor * 6) * mult),
        herb: Math.round((5 + floor * 3) * mult)
      };
      for (var k in loot) S.run.unbanked[k] = (S.run.unbanked[k] || 0) + loot[k];
      if (Math.random() < 0.15) S.run.unbanked.sigil = (S.run.unbanked.sigil || 0) + 2;
      S.run.floor = floor + 1;

      var drop = null;   // gear is crafted now; dungeons will drop special pieces later
      return { win: true, boss: boss, floor: floor, loot: loot, drop: drop };
    }

    // defeat: VIT decides how much of the pile survives; the rest is lost and the run ends
    var keep = wipeKeep(ch);
    var lost = {};
    for (var k2 in S.run.unbanked) {
      var kept = Math.floor(S.run.unbanked[k2] * keep);
      lost[k2] = S.run.unbanked[k2] - kept;
      if (kept > 0) add(k2, kept);
    }
    var endedAt = floor;
    S.run = null;
    ch.act = null;
    ch.queue = [];              // you died: the run is over until you press RUN again
    return { win: false, boss: boss, floor: endedAt, lost: lost };
  }

  function bankRun(silent) {
    if (!S.run) return;
    var gained = {};
    for (var k in S.run.unbanked) { add(k, S.run.unbanked[k]); gained[k] = S.run.unbanked[k]; }
    var floor = S.run.floor;
    S.run = null;
    if (cm().act && cm().act.id === 'delve') cm().act = null;
    if (!silent) {
      var bits = [];
      for (var k2 in gained) bits.push('+' + fmt(gained[k2]) + ' ' + label(k2, gained[k2]));
      flashHint('Banked floor ' + (floor - 1) + ': ' + (bits.join(', ') || 'nothing'));
    }
    save(); render();
  }

  // ---- crew: idle characters working a task ----
  function crewUnlocked(skill) {
    var hero = cm();
    if (!hero) return false;
    return (hero.skills[skill].lvl || 1) >= CREW_UNLOCK_LV;
  }
  function crewAction(ch) {
    return ch && ch.crew ? actionById(ch.crew) : null;
  }

  function workingCrew() {
    var n = 0;
    S.chars.forEach(function (c, i) { if (i !== S.active && c.crew) n++; });
    return n;
  }

  function crewOn(actionId) {
    var n = 0;
    S.chars.forEach(function (c, i) { if (i !== S.active && c.crew === actionId) n++; });
    return n;
  }

  function assignToAction(actionId, d) {
    var a = actionById(actionId);
    if (!a) return;
    var hero = cm();
    if (!hero) return;
    if (d > 0) {
      if ((hero.skills[a.skill].lvl || 1) < CREW_UNLOCK_LV) {
        flashHint('Level ' + SKILLS[a.skill].name + ' once on your hero first');
        return;
      }
      for (var i = 1; i < S.chars.length; i++) {
        if (!S.chars[i].crew) {
          var c = S.chars[i];
          c.crew = actionId;
          c.crewAt = Date.now();
          c.crewPh = 0;
          c.act = null;
          save(); render();
          flashHint(c.name + ' → ' + a.name);
          return;
        }
      }
      flashHint('No free crew — hire more');
      return;
    }
    for (var j = S.chars.length - 1; j >= 1; j--) {
      if (S.chars[j].crew === actionId) {
        S.chars[j].crew = null;
        S.chars[j].crewPh = 0;
        save(); render();
        return;
      }
    }
  }
  function crewSlotIndex(ch, a) {
    var n = 0;
    for (var i = 0; i < S.chars.length; i++) {
      var o = S.chars[i];
      if (o === ch) break;
      if (o.crew === a.id) n++;
    }
    return Math.min(n, CREW_MULT.length - 1);
  }
  function crewMult(ch, a) {
    var lvl = (ch.skills[a.skill] && ch.skills[a.skill].lvl) || 1;
    var levelFactor = 0.6 + 0.05 * lvl;
    var classFactor = 1 + (classBonus(ch, a.skill) - 1);
    return CREW_MULT[crewSlotIndex(ch, a)] * levelFactor * classFactor;
  }
  function crewRate(ch) {
    var a = crewAction(ch);
    if (!a) return null;
    var m = crewMult(ch, a);
    var perSec = (1 / secOf(a)) * m;
    return { action: a, mult: m, perSec: perSec };
  }

  function settleCrew(ch, now, silent) {
    if (!ch.crew) return null;
    var a = crewAction(ch);
    if (!a) { ch.crew = null; return null; }
    var tier = OFFLINE_LADDER[S.rig] || OFFLINE_LADDER[0];
    var from = ch.crewAt || now;
    var elapsed = Math.min(now - from, tier.h * 3600 * 1000);
    if (elapsed <= 0) { ch.crewAt = now; return null; }

    var m = crewMult(ch, a);
    var cycles = (elapsed / 1000) / secOf(a) * m;
    var gained = {};

    if (a.cost) {
      // whole cycles only, and only while the materials exist
      ch.crewCyc = (ch.crewCyc || 0) + cycles;
      var whole = Math.floor(ch.crewCyc);
      var affordable = whole;
      for (var ck in a.cost) affordable = Math.min(affordable, Math.floor(have(ck) / a.cost[ck]));
      var doN = Math.max(0, Math.min(whole, affordable));
      if (doN > 0) {
        for (var ck2 in a.cost) S.inv[ck2] = have(ck2) - a.cost[ck2] * doN;
        for (var gk in a.give) {
          var amt = a.give[gk] * doN;
          add_internal(gk, amt);
          gained[gk] = amt;
        }
        ch.crewCyc -= doN;
        addXp(ch, a.skill, xpGainFor(a) * doN * CREW_XP);
      }
    } else {
      for (var k in a.give) {
        var add = a.give[k] * cycles;
        ch.crewBuf[k] = (ch.crewBuf[k] || 0) + add;
        var w = Math.floor(ch.crewBuf[k]);
        if (w > 0) {
          ch.crewBuf[k] -= w;
          add_internal(k, w);
          gained[k] = w;
        }
      }
      addXp(ch, a.skill, xpGainFor(a) * cycles * CREW_XP);
      ch.crewPh = ((ch.crewPh || 0) + cycles) % 1;
    }
    if (a.cost) ch.crewPh = (ch.crewCyc || 0) % 1;
    ch.crewAt = now;
    if (!silent && gained && Object.keys(gained).length) {
      var bits = [];
      for (var k2 in gained) bits.push('+' + fmt(gained[k2]) + ' ' + label(k2, gained[k2]));
      flashHint(ch.name + ': ' + bits.join(', '));
    }
    return gained;
  }

  function add_internal(k, n) {
    if (k === 'sigil') { S.sigils += n; return; }
    if (k === 'gold') { S.gold += n; return; }
    S.inv[k] = have(k) + n;
  }

  // ---- completing one cycle ----
  function completeOne(ch, a) {
    if (!a) return false;
    if (!canPay(a.cost)) return false;
    pay(a.cost);
    if (a.fight) { resolveFight(ch); return true; }
    for (var k in a.give) add(k, a.give[k]);
    var kc = (a.keyChance != null) ? a.keyChance : (a.skill === 'forage' ? 0.08 : 0);
    if (kc > 0 && Math.random() < kc * classBonus(ch, 'key')) add('key', 1);
    addXp(ch, a.skill, xpGainFor(a) * HERO_XP);
    bumpTasks(a);
    return true;
  }

  // ---- the action engine ----
  function secOf(a, ch) {
    var sec = a.sec;
    if (ch && a.fight) sec = Math.max(6, sec - agiShave(ch));
    return Math.max(SPEED_FLOOR, sec / (S.speed || 1));
  }

  function startAction(id, repeat) {
    var ch = cm();
    var a = actionById(id);
    if (!a) return;
    if ((ch.skills[a.skill].lvl || 1) < a.lvl) return;
    if (a.cost && !canPay(a.cost)) { flashHint('Not enough materials for ' + a.name); return; }
    ch.last = id;
    ch.act = { id: id, started: Date.now(), left: null, done: 0 };
    render();
  }
  function stopAction() {
    var ch = cm();
    ch.act = null; ch.queue = [];
    render();
  }
  function advanceQueue(ch) {
    while (ch.queue.length) {
      var item = ch.queue.shift();
      var nextId = typeof item === 'string' ? item : item.id;
      var n = typeof item === 'string' ? 1 : (item.n || 1);
      var a = actionById(nextId);
      if (!a) continue;
      if ((ch.skills[a.skill].lvl || 1) < a.lvl) continue;
      if (a.cost && !canPay(a.cost)) continue;
      ch.act = { id: nextId, started: Date.now(), left: n, done: 0 };
      return true;
    }
    ch.act = null;
    return false;
  }

  function addToQueue(id, n) {
    var ch = cm();
    var a = actionById(id);
    if (!a || n < 1) return;
    if ((ch.skills[a.skill].lvl || 1) < a.lvl) { flashHint('Locked'); return; }
    if (a.cost && !canPay(a.cost)) { flashHint('Not enough materials for ' + a.name); return; }

    var existing = null;
    for (var i = 0; i < ch.queue.length; i++) {
      if (ch.queue[i].id === id) { existing = ch.queue[i]; break; }
    }
    if (existing) existing.n += n;
    else ch.queue.push({ id: id, n: n });
    if (!ch.act) advanceQueue(ch);
    save(); render();
    flashHint(n + '× ' + a.name + ' added to the queue');
  }

  function tick() {
    if (offlineOpen) return;
    var ch = cm();
    if (!ch) return;
    var now = Date.now();
    if (ch.act) {
      var a = actionById(ch.act.id);
      if (!a) { ch.act = null; }
      else {
        var ms = secOf(a, ch) * 1000;
        var guard = 0;
        while (now - ch.act.started >= ms && guard++ < MAX_CATCHUP) {
          if (!completeOne(ch, a)) { ch.act = null; break; }
          if (!ch.act) break;                 // a wipe cleared it inside completeOne
          ch.act.done = (ch.act.done || 0) + 1;
          ch.act.started += ms;
          if (ch.act.left === null || ch.act.left === undefined) continue;  // RUN = endless
          ch.act.left -= 1;
          if (ch.act.left <= 0) { advanceQueue(ch); break; }
        }
      }
    }
    for (var ci = 0; ci < S.chars.length; ci++) {
      var cc = S.chars[ci];
      if (ci === S.active || !cc.crew) continue;
      settleCrew(cc, now, true);
    }

    if (S.tasks && now >= S.tasks.next) {
      S.tasks.next = now + TASK_REFRESH_MS;
      if (S.tasks.list.length < TASK_SLOTS) S.tasks.list.push(makeTask(ch));
    }
    render();
    if (now - lastSave > 4000) { save(); lastSave = now; }
  }

  // ---- offline ----
  function computeOffline(ch) {
    ch = ch || cm();
    if (!ch) return null;
    var away = Date.now() - (ch.seenAt || S.lastSeen || Date.now());
    if (away < 60000) return null;                    // under a minute: not worth a modal
    var a = ch.act ? actionById(ch.act.id) : null;
    if (!a) return null;
    if (a.skill === 'delve') return null;   // fights need a player present

    var tier = OFFLINE_LADDER[S.rig] || OFFLINE_LADDER[0];
    var capMs = tier.h * 3600 * 1000;
    var usedMs = Math.min(away, capMs);
    var lostMs = away - usedMs;
    var ms = secOf(a) * 1000;
    var rawCycles = Math.floor(usedMs / ms);
    var cycles = Math.floor(Math.min(rawCycles, OFFLINE_MAX_CYCLES) * tier.eff);
    if (ch.act.left !== null && ch.act.left !== undefined) cycles = Math.min(cycles, ch.act.left);
    if (cycles <= 0) return null;

    // simulate without mutating live state
    var simInv = {};
    for (var k in S.inv) simInv[k] = S.inv[k];
    var ok = 0;
    for (var i = 0; i < cycles; i++) {
      if (a.cost) {
        var can = true;
        for (var c in a.cost) if ((simInv[c] || 0) < a.cost[c]) { can = false; break; }
        if (!can) break;
        for (var c2 in a.cost) simInv[c2] = (simInv[c2] || 0) - a.cost[c2];
      }
      for (var g in a.give) simInv[g] = (simInv[g] || 0) + a.give[g];
      ok++;
    }
    if (!ok) return null;

    var gained = {};
    for (var g2 in a.give) gained[g2] = a.give[g2] * ok;

    return {
      awayMs: away, usedMs: usedMs, lostMs: lostMs,
      cycles: ok, action: a, gained: gained,
      skill: a.skill, xp: xpGainFor(a) * ok,
      eff: tier.eff, capH: tier.h,
      ch: ch, charName: ch.name
    };
  }

  function applyOffline(rep) {
    var ch = rep.ch || cm();
    for (var k in rep.gained) add(k, rep.gained[k]);
    if (rep.skill && rep.xp) addXp(ch, rep.skill, rep.xp);
    bumpTasks(rep.action);
    // consume a finite queue count
    if (ch.act && ch.act.left !== null && ch.act.left !== undefined) {
      ch.act.left -= rep.cycles;
      if (ch.act.left <= 0) { ch.act = null; advanceQueue(ch); }
    }
    // rebase so the tick loop does not replay these cycles again
    if (ch.act) ch.act.started = Date.now();
    S.lastSeen = Date.now();
    save();
    render();
  }

  function showOffline(rep) {
    var h = Math.floor(rep.awayMs / 3600000);
    var m = Math.floor((rep.awayMs % 3600000) / 60000);
    $('offTitle').textContent = (rep.charName || 'The forge') + ' kept working';
    $('offSub').textContent = rep.action.name + ' · away ' + h + 'h ' + m + 'm · ran at ' +
      Math.round(rep.eff * 100) + '% · cap ' + rep.capH + 'h';
    var list = $('offList');
    list.innerHTML = '';
    var names = { herb: '🌿 Herbs', potion: '🧪 Potions', sigil: '◆ Sigils' };
    for (var k in rep.gained) {
      var li = document.createElement('li');
      li.innerHTML = '<span>' + (names[k] || k) + '</span><b>+' + fmt(rep.gained[k]) + '</b>';
      list.appendChild(li);
    }
    if (rep.lostMs > 60000) {
      var lh = Math.floor(rep.lostMs / 3600000);
      var lm = Math.floor((rep.lostMs % 3600000) / 60000);
      $('offLoss').textContent = 'Lost to the cap: ' + lh + 'h ' + lm + 'm of ' + rep.action.name + '.';
    } else {
      $('offLoss').textContent = '';
    }
    $('offline').classList.add('show');
    var claim = $('offClaim');
    claim.onclick = function () {
      $('offline').classList.remove('show');
      offlineOpen = false;
      var ch = rep.ch || cm();
      if (ch.act) ch.act.started = Date.now();
      ch.seenAt = Date.now();
      applyOffline(rep);
    };
  }

  // ---- rendering ----
  var LOCK_MS = 60000;   // a parked character must rest 1 minute before it pays out

  function dur(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h) return h + 'h ' + (m < 10 ? '0' : '') + m + 'm ' + (sec < 10 ? '0' : '') + sec + 's';
    if (m) return m + 'm ' + (sec < 10 ? '0' : '') + sec + 's';
    return sec + 's';
  }
  function lockLeft(c) {
    return 0;   // switching is free — crew work in the background, the hero just changes who you play
  }

  function rosterActivity(c, i) {
    if (c.crew && i !== S.active) {
      return '👥 ' + ((actionById(c.crew) || {}).name || 'crew');
    }
    var a = c.act ? actionById(c.act.id) : null;
    if (!a) return i === S.active ? 'idle · no action' : 'parked · not working';
    var txt = a.icon + ' ' + SKILLS[a.skill].name;
    if (i !== S.active) {
      txt += ' · ' + dur(Date.now() - (c.seenAt || Date.now()));
    }
    return txt;
  }

  function renderRoster() {
    var dash = $('crewdash');
    if (!dash) return;
    var crew = [];
    S.chars.forEach(function (c, i) { if (i !== S.active) crew.push({ c: c, i: i }); });

    var byAction = {};
    crew.forEach(function (o) { if (o.c.crew) byAction[o.c.crew] = (byAction[o.c.crew] || 0) + 1; });
    var working = crew.filter(function (o) { return !!o.c.crew; }).length;

    var sig = JSON.stringify(byAction) + '|' + working + '|' + crew.length + '|' + S.crewSlots;
    if (dash.dataset.sig !== sig) {
      dash.dataset.sig = sig;
      var lines = '';
      Object.keys(byAction).forEach(function (id) {
        var a = actionById(id); if (!a) return;
        lines += '<div class="cdrow"><span>' + a.icon + ' ' + a.name + '</span><b>' + byAction[id] + '</b></div>';
      });
      dash.innerHTML =
        '<div class="cdsum"><b>' + working + '</b> working · <b>' + (crew.length - working) + '</b> free</div>' +
        (lines || '<p class="rail-note">Nobody assigned — use + on an action.</p>');
    }

    var note = $('crewSlots');
    if (note) {
      note.textContent = crew.length + ' / ' + S.crewSlots + ' crew';
      note.classList.toggle('full', crew.length >= S.crewSlots);
    }
  }

  function paintCrewBars() {
    S.chars.forEach(function (c, i) {
      if (i === S.active) return;
      var bar = document.querySelector('[data-bar="' + i + '"]');
      var what = document.querySelector('[data-what="' + i + '"]');
      var rate = document.querySelector('[data-rate="' + i + '"]');
      if (!bar) return;
      var a = c.crew ? actionById(c.crew) : null;
      if (!a) { bar.style.width = '0%'; if (rate) rate.textContent = ''; return; }
      bar.style.width = Math.round((c.crewPh || 0) * 100) + '%';
      if (what) what.textContent = a.name;
      if (rate) {
        var g = a.give[Object.keys(a.give)[0]];
        var per = g * 3600 / a.sec * crewMult(c, a);   // always the x1 rate
        rate.textContent = '+' + fmt(Math.round(per)) + '/hr';
      }
    });
  }

  function renderCard() {
    var ch = cm();
    var a = ch && ch.act ? actionById(ch.act.id) : null;
    var nameEl = $('actName'), skillEl = $('topSkill'), pctEl = $('actPct');
    var fill = $('progFill'), xp = $('xpFill');
    var actBtn = $('btnAct'), stopBtn = $('btnStop');

    if (!ch) {
      if (nameEl) nameEl.textContent = 'No hero yet';
      if (pctEl) pctEl.textContent = '';
      if (skillEl) skillEl.textContent = '';
      if (fill) fill.style.width = '0%';
      if (actBtn) { actBtn.disabled = true; actBtn.style.display = ''; }
      if (stopBtn) stopBtn.style.display = 'none';
      return;
    }

    if (a) {
      var sec = secOf(a, ch);
      var pct = Math.max(0, Math.min(1, (Date.now() - ch.act.started) / (sec * 1000)));
      if (nameEl) nameEl.textContent = a.name;
      if (pctEl) pctEl.textContent = ' · ' + Math.round(pct * 100) + '%';
      if (skillEl) skillEl.textContent = SKILLS[a.skill].name.toUpperCase() + ' LV ' + ch.skills[a.skill].lvl;
      if (fill) {
        fill.parentNode.classList.remove('idle');
        fill.style.width = (pct * 100).toFixed(1) + '%';
        fill.style.background = 'linear-gradient(90deg,#4fbf85,' + SKILLS[a.skill].colour + ')';
      }
      if (actBtn) actBtn.style.display = 'none';   // one control only while running
      if (stopBtn) stopBtn.style.display = '';
    } else {
      var lastA = ch.last ? actionById(ch.last) : null;
      if (nameEl) nameEl.textContent = lastA ? lastA.name : 'Doing nothing…';
      if (pctEl) pctEl.textContent = lastA ? ' · ready' : '';
      var cur = SKILLS[S.tab] ? S.tab : 'forage';
      if (skillEl) skillEl.textContent = SKILLS[cur].name.toUpperCase() + ' LV ' + ch.skills[cur].lvl;
      if (fill) { fill.style.width = '0%'; fill.parentNode.classList.add('idle'); }
      var canResume = !!lastA && ch.skills[lastA.skill].lvl >= lastA.lvl && (!lastA.cost || canPay(lastA.cost));
      if (actBtn) { actBtn.textContent = '▶'; actBtn.disabled = !canResume; actBtn.style.display = ''; }
      if (stopBtn) stopBtn.style.display = 'none';
    }

    var kk = (a && a.skill) || (S.tab === 'alch' ? 'alch' : S.tab === 'delve' ? 'delve' : 'forage');
    var st = ch.skills[kk];
    if (xp) xp.style.width = Math.min(100, (st.xp / xpNeed(st.lvl)) * 100) + '%';
  }

  function statCells(pairs) {
    var box = $('actStats');
    if (!box) return;   // card is deliberately minimal now
    var sig = pairs.map(function (p) { return p.join('='); }).join('|');
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.innerHTML = pairs.map(function (p) {
      return '<div class="stat"><b>' + p[1] + '</b><span>' + p[0] + '</span></div>';
    }).join('');
  }


  function renderQueue() {
    return;   // this build has no queue
  }


  var PLURAL = { herb: 'herbs', potion: 'potions', log: 'logs', plank: 'planks', ore: 'ore',
                 fiber: 'fibre', hide: 'hides', sigil: 'sigils', gold: 'gold', key: 'keys' };
  var SINGULAR = { herb: 'herb', potion: 'potion', log: 'log', plank: 'plank', ore: 'ore',
                   fiber: 'fibre', hide: 'hide', sigil: 'sigil', gold: 'gold', key: 'key' };
  function label(k, n) { return (n === 1 ? (SINGULAR[k] || k) : (PLURAL[k] || k)); }
  function giveText(a) {
    var bits = [];
    for (var k in a.give) bits.push('+' + a.give[k] + ' ' + label(k, a.give[k]));
    return bits.join(', ');
  }
  function costText(cost) {
    var bits = [];
    for (var k in cost) bits.push(cost[k] + ' ' + label(k, cost[k]));
    return bits.join(', ');
  }

  function renderPanels() {
    TABS.forEach(function (t) {
      var p = $('panel' + t.charAt(0).toUpperCase() + t.slice(1));
      if (p) p.classList.toggle('hidden', S.tab !== t);
    });
    var ch = cm();

    // action rows for every skill that has them
    SKILL_ORDER.forEach(function (sk) {
      var panel = $('panel' + sk.charAt(0).toUpperCase() + sk.slice(1));
      if (!panel) return;
      var list = ACTIONS.filter(function (a) { return a.skill === sk; });
      var crewSig = ACTIONS.filter(function (a) { return a.skill === sk; })
        .map(function (a) { return a.id + '=' + crewOn(a.id); }).join(',');
      var sig = sk + ':' + ch.skills[sk].lvl + ':' + have('herb') + ':' + have('potion') + ':' + ch.act + ':' + crewSig;
      if (panel.dataset.sig === sig) return;
      panel.dataset.sig = sig;
      panel.innerHTML = '';
      list.forEach(function (a) {
        var locked = ch.skills[sk].lvl < a.lvl;
        var short = a.cost ? !canPay(a.cost) : false;
        var row = document.createElement('div');
        row.className = 'row' + (locked ? ' locked' : '');
        var meta = secOf(a) + 's · ' + giveText(a) + (a.cost ? ' · ' + costText(a.cost) : '');
        if (locked) meta = 'unlocks at ' + SKILLS[sk].name + ' LV ' + a.lvl;
        if (locked) {
          row.innerHTML =
            '<div class="ticon">' + artImg(a.id, a.icon) + '</div>' +
            '<div class="rbody"><div class="rname">' + a.name + '</div>' +
            '<div class="rmeta">unlocks at ' + SKILLS[sk].name + ' LV ' + a.lvl + '</div></div>' +
            '<button class="rbtn" disabled>LOCKED</button>';
          panel.appendChild(row);
          return;
        }
        var on = crewOn(a.id);
        var canAdd = S.chars.length - 1 > 0 && (S.chars.length - 1 - workingCrew()) > 0 &&
                     (ch.skills[sk].lvl || 1) >= CREW_UNLOCK_LV;
        row.innerHTML =
          '<div class="ticon">' + artImg(a.id, a.icon) + '</div>' +
          '<div class="rbody"><div class="rname">' + a.name + '</div>' +
          '<div class="rmeta' + (short && !locked ? ' short' : '') + '">' +
          (short && !locked ? 'needs ' + shortOf(a.cost).join(', ') : meta) + '</div>' +
          '</div>' +
          '<span class="rowcrew">' +
            '<button class="rcc" data-act="' + a.id + '" data-d="-1"' + (on ? '' : ' disabled') + ' aria-label="fewer crew">−</button>' +
            '<b>' + on + '</b>' +
            '<button class="rcc" data-act="' + a.id + '" data-d="1"' + (canAdd ? '' : ' disabled') + ' aria-label="more crew">+</button>' +
          '</span>' +
          '<button class="rbtn go">' + (short ? 'NO MATS' : 'RUN') + '</button>';

        var runBtn = row.querySelector('.go');
        runBtn.disabled = short;
        runBtn.onclick = function () { startAction(a.id, true); };
        Array.prototype.forEach.call(row.querySelectorAll('.rcc'), function (b) {
          b.onclick = function () { assignToAction(b.dataset.act, Number(b.dataset.d)); };
        });
        panel.appendChild(row);
      });
    });

    // trade panel: stacks, a quantity stepper and a sell-everything button
    var sell = $('panelSell');
    if (sell) {
      var tradeCosts = [['herb', 10, 6], ['potion', 5, 40], ['log', 10, 9], ['plank', 5, 34],
                        ['ore', 10, 14], ['fiber', 10, 8], ['hide', 5, 12]];
      var bsig = 'sell:' + S.gold + ':' + tradeCosts.map(function (t) { return have(t[0]); }).join(',') +
                 ':' + (SELQTY ? JSON.stringify(SELQTY) : '');
      if (sell.dataset.sig !== bsig) {
        sell.dataset.sig = bsig;
        sell.innerHTML = '';
        tradeCosts.forEach(function (t) {
          var k = t[0], unit = t[1], gain = t[2];
          SELQTY[k] = Math.max(1, Math.min(99, SELQTY[k] || 1));
          var maxStacks = Math.floor(have(k) / unit);
          var qty = SELQTY[k];
          var canOne = maxStacks >= 1;
          var canAll = maxStacks >= 1;
          var row = document.createElement('div');
          row.className = 'row';
          row.innerHTML =
            '<div class="ticon">' + ICON[k] + '</div>' +
            '<div class="rbody"><div class="rname">' + label(k, 2).replace(/^./, function (c) { return c.toUpperCase(); }) +
            ' <em class="rsub">' + have(k) + ' held</em></div>' +
            '<div class="rmeta' + (canOne ? '' : ' short') + '">' + unit + ' → ' + gain + ' gold per stack</div></div>' +
            '<span class="rowcrew"><button class="rcc" data-sell="-" data-k="' + k + '"' + (qty > 1 ? '' : ' disabled') + '>−</button>' +
            '<b>' + qty + '</b>' +
            '<button class="rcc" data-sell="+" data-k="' + k + '"' + (qty < 99 ? '' : ' disabled') + '>+</button></span>' +
            '<button class="rbtn go" data-one="' + k + '"' + (canOne ? '' : ' disabled') + '>SELL</button>' +
            '<button class="rbtn qadd" data-all="' + k + '"' + (canAll ? '' : ' disabled') + '>ALL</button>';

          row.querySelectorAll('[data-sell]').forEach(function (b) {
            b.onclick = function () {
              SELQTY[k] = Math.max(1, Math.min(99, qty + (b.dataset.sell === '+' ? 1 : -1)));
              render();
            };
          });
          row.querySelector('[data-one]').onclick = function () {
            var n = Math.min(SELQTY[k], Math.floor(have(k) / unit));
            if (n < 1) return;
            S.inv[k] = have(k) - unit * n;
            S.gold += gain * n;
            save(); render();
            flashHint('Sold ' + (unit * n) + ' ' + label(k, unit * n) + ' for ' + (gain * n) + ' gold');
          };
          row.querySelector('[data-all]').onclick = function () {
            var n = Math.floor(have(k) / unit);
            if (n < 1) return;
            S.inv[k] = have(k) - unit * n;
            S.gold += gain * n;
            save(); render();
            flashHint('Sold all ' + (unit * n) + ' ' + label(k, unit * n) + ' for ' + (gain * n) + ' gold');
          };
          sell.appendChild(row);
        });
      }
    }
  }

  var HELP = {
    gold: 'Gold — earned by selling on Trade and from dungeon loot. Spent on shop stock, crafting fees and crew slots.',
    sigil: 'Sigils — the covenant currency. Earned by claiming contracts (5-9 each) and from deep dungeon floors. Spent on cold-store upgrades that extend offline time.',
    herb: 'Herbs — picked on Foraging. Brew into potions or sell on Trade.',
    potion: 'Potions — brewed on Alchemy from herbs. Sell them for gold.',
    key: 'Keys — about 1 in 12 foraging cycles. One key buys one dungeon fight.',
    log: 'Logs — chopped on Woodcutting. Saw into planks or sell.',
    plank: 'Planks — sawed from logs on Woodworking. Best gold per hour on Trade.',
    ore: 'Ore — mined from the seam. Feeds Blacksmith recipes and sells well.',
    fiber: 'Fibre — stripped on Foraging. Feeds Tailor recipes.',
    hide: 'Hides — caught in snares while foraging. Feed Leatherworker recipes.'
  };

  var ICON = { herb: '🌿', potion: '🧪', log: '🪵', plank: '🪚', ore: '⛏️', fiber: '🧵', hide: '🟫', key: '🔑', gold: '🪙', sigil: '◆' };

  var KIND_ICON = { gather: '🌿', brew: '🧪', actions: '⚙️' };

  function renderTaskBadge() {
    var n = 0;
    (S.tasks.list || []).forEach(function (t) { if (t.prog >= t.need) n++; });
    var b = $('taskBadge');
    var db = $('dBadge');
    if (db) { db.textContent = (b && b.textContent) || ''; }
    if (!b) return;
    if (n > 0) { b.textContent = String(n); b.classList.add('on'); }
    else { b.textContent = ''; b.classList.remove('on'); }
  }

  function renderTasks() {
    var panel = $('panelTasks');
    if (!panel) return;
    renderTaskBadge();
    var list = S.tasks.list;
    var sig = list.map(function (t) { return t.id + t.prog + '/' + t.need; }).join('|');
    if (panel.dataset.sig === sig) return;
    panel.dataset.sig = sig;
    panel.innerHTML = '';
    if (!list.length) {
      var e = document.createElement('div');
      e.className = 'row';
      e.innerHTML = '<div class="rbody"><div class="rmeta">No contracts yet — one arrives every 6 h.</div></div>';
      panel.appendChild(e);
      return;
    }
    list.forEach(function (t) {
      var ready = t.prog >= t.need;
      var pct = Math.min(100, (t.prog / t.need) * 100);
      var row = document.createElement('div');
      row.className = 'row';
      row.innerHTML =
        '<div class="ticon">' + (KIND_ICON[t.kind] || '◆') + '</div>' +
        '<div class="rbody">' +
          '<div class="rname">' + t.label + '</div>' +
          '<div class="rmeta">' + fmt(Math.min(t.prog, t.need)) + ' / ' + fmt(t.need) + ' · pays ' + t.reward + ' ◆</div>' +
          '<div class="xpbar" style="margin-top:5px"><i style="width:' + pct + '%;background:' + (ready ? 'var(--sig)' : 'var(--brew)') + '"></i></div>' +
        '</div>' +
        '<button class="rbtn' + (ready ? ' go' : '') + '">' + (ready ? 'CLAIM' : '…') + '</button>';
      var b = row.querySelector('button');
      b.disabled = !ready;
      b.onclick = function () { claimTask(t.id); };
      panel.appendChild(row);
    });
  }


  // ---- workshop: three trades that turn raw mats into gear ----
  var RECIPES = [
    { id: 'i_blade',  trade: 'smith',   name: 'Iron Blade',      slot: 'weapon', price: 40,  cost: { ore: 24 },   lvl: 1,  atk: 14 },
    { id: 'i_plate',  trade: 'smith',   name: 'Iron Plate',      slot: 'armour', price: 55,  cost: { ore: 30 },   lvl: 1,  def: 16, hp: 8 },
    { id: 'i_charm',  trade: 'smith',   name: 'Forged Charm',    slot: 'charm',  price: 30,  cost: { ore: 18 },   lvl: 1,  atk: 5 },
    { id: 's_blade',  trade: 'smith',   name: 'Steel Edge',      slot: 'weapon', price: 150, cost: { ore: 60 },   lvl: 12, atk: 32 },
    { id: 'c_robe',   trade: 'tailor',  name: 'Cloth Robe',      slot: 'armour', price: 35,  cost: { fiber: 20 }, lvl: 1,  def: 8, hp: 18 },
    { id: 'c_charm',  trade: 'tailor',  name: 'Silk Charm',      slot: 'charm',  price: 30,  cost: { fiber: 14 }, lvl: 1,  atk: 8 },
    { id: 'c_ward',   trade: 'tailor',  name: 'Warded Robe',     slot: 'armour', price: 130, cost: { fiber: 55 }, lvl: 12, def: 20, hp: 40 },
    { id: 'l_vest',   trade: 'leather', name: 'Hide Vest',       slot: 'armour', price: 30,  cost: { hide: 18 },  lvl: 1,  def: 12, hp: 10 },
    { id: 'l_charm',  trade: 'leather', name: 'Hunter Charm',    slot: 'charm',  price: 25,  cost: { hide: 10 },  lvl: 1,  atk: 6 },
    { id: 'l_scale',  trade: 'leather', name: 'Scaled Vest',     slot: 'armour', price: 120, cost: { hide: 50 },  lvl: 12, def: 26, hp: 22 }
  ];
  var TRADES = { smith: 'Blacksmith', tailor: 'Tailor', leather: 'Leatherworker' };

  function craftRecipe(id) {
    var rc = null;
    RECIPES.forEach(function (r) { if (r.id === id) rc = r; });
    var ch = cm();
    if (!rc || !ch) return;
    if (totalLevel(ch) < rc.lvl) { flashHint('Needs total level ' + rc.lvl); return; }
    if (!canPay(rc.cost)) { flashHint('Not enough ' + shortOf(rc.cost).join(', ')); return; }
    if (S.gold < rc.price) { flashHint('Needs ' + rc.price + ' gold'); return; }
    if (ch.bag.length >= GEAR_BAG_MAX) { flashHint('Bag full — sell or equip something'); return; }
    pay(rc.cost);
    S.gold -= rc.price;
    ch.bag.push({
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      slot: rc.slot, tier: rc.lvl >= 12 ? 2 : 1, rarity: 'crafted',
      name: rc.name, atk: rc.atk || 0, def: rc.def || 0, hp: rc.hp || 0
    });
    save(); render();
    flashHint('Forged ' + rc.name + ' — open Bag to equip');
  }


  function renderWork() {
    var panel = $('panelWork');
    if (!panel) return;
    var ch = cm();
    if (!ch) return;
    var tl = totalLevel(ch);
    var sig = 'work:' + tl + ':' + S.gold + ':' + have('ore') + ':' + have('fiber') + ':' + have('hide') + ':' + ch.bag.length;
    if (panel.dataset.sig === sig) return;
    panel.dataset.sig = sig;
    panel.innerHTML = '';

    ['smith', 'tailor', 'leather'].forEach(function (trade) {
      var head = document.createElement('div');
      head.className = 'shopsec';
      head.textContent = TRADES[trade];
      panel.appendChild(head);

      RECIPES.filter(function (r) { return r.trade === trade; }).forEach(function (rc) {
        var locked = tl < rc.lvl;
        var short = !canPay(rc.cost);
        var poor = S.gold < rc.price;
        var mats = Object.keys(rc.cost).map(function (k) {
          return rc.cost[k] + ' ' + PLURAL[k] + ' (' + have(k) + ')';
        }).join(' · ');
        var statTxt = (rc.atk ? '+' + rc.atk + ' atk' : '') + (rc.def ? (rc.atk ? ' ' : '') + '+' + rc.def + ' def' : '') +
                      (rc.hp ? (rc.atk || rc.def ? ' ' : '') + '+' + rc.hp + ' hp' : '');
        var row = document.createElement('div');
        row.className = 'row' + (locked ? ' locked' : '');
        row.innerHTML =
          '<div class="ticon">' + (rc.slot === 'weapon' ? '⚔' : rc.slot === 'armour' ? '🛡' : '✦') + '</div>' +
          '<div class="rbody"><div class="rname">' + rc.name + ' <em class="rsub">' + rc.slot + '</em></div>' +
          '<div class="rmeta' + (short && !locked ? ' short' : '') + '">' +
            (locked ? 'needs total level ' + rc.lvl : statTxt + ' · ' + mats + ' · ' + rc.price + ' gold') +
          '</div></div>' +
          '<button class="rbtn' + (!locked && !short && !poor ? ' go' : '') + '">' +
            (locked ? 'LOCKED' : short ? 'NO MATS' : poor ? 'NO GOLD' : 'FORGE') + '</button>';
        var b = row.querySelector('button');
        b.disabled = locked || short || poor;
        b.onclick = function () { craftRecipe(rc.id); };
        panel.appendChild(row);
      });
    });
  }

  function renderShop() {
    var panel = $('panelShop');
    if (!panel) return;
    var sig = 'shop:' + S.rig + ':' + S.sigils + ':' + S.gold + ':' + S.crewSlots + ':' + JSON.stringify(SHOPQTY);
    if (panel.dataset.sig === sig) return;
    panel.dataset.sig = sig;
    panel.innerHTML = '';

    function section(title) {
      var s = document.createElement('div');
      s.className = 'shopsec';
      s.textContent = title;
      panel.appendChild(s);
    }
    function row(iconArt, name, meta, label, enabled, onClick) {
      var r = document.createElement('div');
      r.className = 'row';
      r.innerHTML = '<div class="ticon">' + iconArt + '</div>' +
        '<div class="rbody"><div class="rname">' + name + '</div>' +
        '<div class="rmeta">' + meta + '</div></div>' +
        '<button class="rbtn' + (enabled ? ' go' : '') + '">' + label + '</button>';
      var b = r.querySelector('button');
      b.disabled = !enabled;
      b.onclick = onClick;
      panel.appendChild(r);
    }

    section('Supplies');
    SHOP.forEach(function (it) {
      SHOPQTY[it.id] = Math.max(1, Math.min(99, SHOPQTY[it.id] || 1));
      var q = SHOPQTY[it.id];
      var canBuy = S.gold >= it.price * q;
      var canMax = S.gold >= it.price;
      var maxN = Math.max(1, Math.min(99, Math.floor(S.gold / it.price)));
      var r = document.createElement('div');
      r.className = 'row';
      r.innerHTML = '<div class="ticon">' + artImg(it.icon, '') + '</div>' +
        '<div class="rbody"><div class="rname">' + it.label + '</div>' +
        '<div class="rmeta">' + (it.price * q) + ' gold' + (q > 1 ? ' for ' + q : '') + '</div></div>' +
        '<span class="rowcrew"><button class="rcc" data-sq="-" data-id="' + it.id + '"' + (q > 1 ? '' : ' disabled') + '>−</button>' +
        '<b>' + q + '</b>' +
        '<button class="rcc" data-sq="+" data-id="' + it.id + '"' + (q < 99 ? '' : ' disabled') + '>+</button></span>' +
        '<button class="rbtn' + (canBuy ? ' go' : '') + '" data-buy="' + it.id + '"' + (canBuy ? '' : ' disabled') + '>' +
          (canBuy ? 'BUY' : 'NEED') + '</button>' +
        '<button class="rbtn qadd" data-max="' + it.id + '"' + (canMax ? '' : ' disabled') + '>MAX</button>';
      r.querySelectorAll('[data-sq]').forEach(function (b) {
        b.onclick = function () {
          SHOPQTY[it.id] = Math.max(1, Math.min(99, q + (b.dataset.sq === '+' ? 1 : -1)));
          render();
        };
      });
      r.querySelector('[data-buy]').onclick = function () {
        for (var i = 0; i < q; i++) buyShop(it.id);
        render();
      };
      r.querySelector('[data-max]').onclick = function () {
        for (var i = 0; i < maxN; i++) buyShop(it.id);
        render();
      };
      panel.appendChild(r);
    });

    section('Crew');
    var crewAfford = S.gold >= CREW_SLOT_PRICE;
    row('👥', '+5 crew slots', S.crewSlots + ' now · ' + CREW_SLOT_PRICE + ' gold',
        crewAfford ? 'BUY' : 'NEED', crewAfford, function () {
          S.gold -= CREW_SLOT_PRICE;
          S.crewSlots += 5;
          save(); render();
          flashHint('Crew slots: ' + S.crewSlots);
        });

    section('Cold store (offline)');
    var cur = OFFLINE_LADDER[S.rig];
    row('🛠', 'Current rig', cur.h + 'h offline · ' + Math.round(cur.eff * 100) + '% efficiency',
        '◆ ' + fmt(S.sigils), false, function () {});
    OFFLINE_LADDER.forEach(function (t, i) {
      if (i === 0) return;
      var owned = i <= S.rig;
      var next = i === S.rig + 1;
      var afford = S.sigils >= t.cost;
      row(owned ? '✓' : '⏳', 'Cold Store +' + i,
          t.h + 'h at ' + Math.round(t.eff * 100) + '% · ' + t.cost + ' ◆',
          owned ? 'OWNED' : next ? (afford ? 'BUY' : 'NEED') : 'LOCKED',
          !owned && next && afford, function () { buyRig(); });
    });
  }

  function renderCrew() {
    var panel = $('panelCrew');
    if (!panel) return;
    var idle = [];
    S.chars.forEach(function (c, i) { if (i !== S.active) idle.push({ c: c, i: i }); });

    var hero = cm();
    var sig = idle.map(function (o) { return o.c.name + (o.c.crew || '-') + o.c.clsKey; }).join('|') +
              '|' + idle.length + '|' + S.crewSlots;
    if (panel.dataset.sig === sig) return;
    panel.dataset.sig = sig;

    var clsOpts = Object.keys(CLASSES).map(function (k) {
      return '<option value="' + k + '">' + CLASSES[k].name + '</option>';
    }).join('');
    var working = idle.filter(function (o) { return o.c.crew; }).length;

    var html = '';
    if (hero) {
      html += '<div class="row herotag"><div class="ticon">' + artImg(hero.clsKey, hero.icon) + '</div>' +
        '<div class="rbody"><div class="rname">' + hero.name + ' <em class="rimem">HERO</em></div>' +
        '<div class="rmeta">plays the actions · +15% xp · levels a skill to unlock it for crew</div></div></div>';
    }
    html += '<div class="row"><div class="ticon">👥</div><div class="rbody">' +
      '<div class="rname">Crew</div><div class="rmeta">' + working + ' of ' + idle.length +
      ' working · assign them with the + on any action</div></div></div>';

    if (!idle.length) {
      html += '<p class="rail-note">No crew yet — press HIRE.</p>';
    }
    idle.forEach(function (o) {
      var a = o.c.crew ? actionById(o.c.crew) : null;
      html += '<div class="cwrow">' +
        '<i class="cico">' + artImg(o.c.clsKey, o.c.icon, 'tiny') + '</i>' +
        '<b>' + o.c.name + '</b>' +
        '<span class="cwact">' + (a ? a.icon + ' ' + a.name : 'resting') + '</span>' +
        '<span class="cwprog"><i data-bar="' + o.i + '"></i></span>' +
        '<select class="crewcls" data-i="' + o.i + '">' + clsOpts + '</select>' +
      '</div>';
    });

    panel.innerHTML = html;

    Array.prototype.forEach.call(panel.querySelectorAll('.crewcls'), function (sel) {
      var i = Number(sel.dataset.i);
      sel.value = S.chars[i].clsKey || 'beginner';
      sel.onchange = function () { setCrewClass(i, sel.value); };
    });
    paintCrewBars();
  }

  function assignCrewDelta(skill, d) {
    var hero = cm();
    if (!hero) return;
    if (d > 0 && (hero.skills[skill].lvl || 1) < CREW_UNLOCK_LV) {
      flashHint('Level ' + CREW_LABEL[skill] + ' once on your hero first');
      return;
    }
    if (d > 0) {
      for (var i = 1; i < S.chars.length; i++) {
        if (!S.chars[i].crew) {
          var c = S.chars[i];
          c.crew = skill;
          c.crewAt = Date.now();
          c.crewPh = 0;
          c.act = null;
          save(); render();
          flashHint(c.name + ' → ' + CREW_LABEL[skill]);
          return;
        }
      }
      flashHint('No free crew — hire one or free a worker');
      return;
    }
    for (var j = S.chars.length - 1; j >= 1; j--) {
      if (S.chars[j].crew === skill) {
        S.chars[j].crew = null;
        S.chars[j].crewPh = 0;
        save(); render();
        return;
      }
    }
  }

  function renderDelve() {
    var panel = $('panelDelve');
    if (!panel) return;
    var ch = cm();
    var run = S.run;
    var floor = run ? run.floor : 1;
    var sig = [have('key'), floor, run ? JSON.stringify(run.unbanked) : '-', Math.round(winChance(ch) * 100),
               Math.round(power(ch)), ch.skills.delve.lvl, Math.round((1 - wipeKeep(ch)) * 100),
               Math.round(secOf(actionById('delve'), ch))].join('|');
    if (panel.dataset.sig === sig) return;
    panel.dataset.sig = sig;

    var bossNext = DUNGEON.bossEvery - ((floor - 1) % DUNGEON.bossEvery);
    var html = [];

    html.push(
      '<div class="row">' +
        '<div class="ticon">' + artImg('delve', '⚔️') + '</div>' +
        '<div class="rbody"><div class="rname">' + DUNGEON.name + (isBossFloor(floor) && run ? ' · BOSS' : '') + '</div>' +
        '<div class="rmeta">floor ' + (run ? floor : '—') + ' · boss ' + bossNext +
        ' · ' + Math.round(winChance(ch) * 100) + '% · pw ' + Math.round(power(ch)) + '</div></div>' +
        '<span class="chip"><i>🔑</i><b>' + fmt(have('key')) + '</b></span>' +
      '</div>'
    );

    var ub = run ? run.unbanked : {};
    var pile = [];
    for (var k in ub) if (ub[k] > 0) pile.push('+' + fmt(ub[k]) + ' ' + label(k, ub[k]));
    var riskPct = Math.round((1 - wipeKeep(ch)) * 100);
    var riskTip = 'Bank or push. Banking takes the whole pile to your wallet now and ends the run safely. ' +
      'Pushing keeps it in the dungeon while you descend for more gold, sigils and gear — but a wipe costs you ' +
      riskPct + '% of everything unbanked (VIT at ' + attrs(ch).VIT + ' keeps ' + (100 - riskPct) + '%).';
    html.push(
      '<div class="row' + (pile.length ? ' now-row' : '') + '">' +
        '<div class="ticon">💰</div>' +
        '<div class="rbody"><div class="rname">Unbanked' +
          '<button class="qh" id="riskHelp" data-tip="' + riskTip + '" aria-label="Bank or push?">?</button></div>' +
        '<div class="rmeta riskline">' + (pile.length ? pile.join(' · ') + ' · a wipe costs you ' +
          riskPct + '%' : 'nothing carried — start a run') + '</div></div>' +
        '<button class="rbtn' + (pile.length ? ' go' : '') + '" id="bankBtn"' + (pile.length ? '' : ' disabled') + '>BANK</button>' +
      '</div>'
    );

    var hp = floorHp(run ? floor : 1);
    html.push(
      '<div class="row">' +
        '<div class="ticon">' + artImg('delve', '⚔️') + '</div>' +
        '<div class="rbody"><div class="rname">Descend</div>' +
        '<div class="rmeta' + (have('key') < 1 ? ' short' : '') + '">' +
        Math.round(secOf(actionById('delve'), ch)) + 's · enemy ' + Math.round(hp) + ' hp · ' +
        (run && isBossFloor(floor) ? 'BOSS floor' : 'floor ' + (run ? floor : 1)) + ' · costs 1 key</div>' +
        '<div class="rctl">' +
          '<button class="rbtn go" id="delveBtn"' + (have('key') < 1 ? ' disabled' : '') + '>' +
            (have('key') < 1 ? 'NO KEYS' : 'RUN') + '</button>' +
        '</div></div>' +
      '</div>'
    );

    var dLvl = ch.skills.delve.lvl;
    html.push(
      '<div class="row">' +
        '<div class="ticon">' + artImg('patrol', '🚩') + '</div>' +
        '<div class="rbody"><div class="rname">Patrol Road</div>' +
        '<div class="rmeta">' + (dLvl >= 3
          ? '15s · +14 gold · no key, no risk'
          : 'unlocks at Delving LV 3') + '</div>' +
        (dLvl >= 3 ? '<div class="rctl"><button class="rbtn go" id="patrolBtn">RUN</button></div>' : '') +
        '</div>' +
      '</div>'
    );

    panel.innerHTML = html.join('');

    var patrol = panel.querySelector('#patrolBtn');
    if (patrol) patrol.onclick = function () { startAction('patrol', true); };
    var bank = panel.querySelector('#bankBtn');
    if (bank) bank.onclick = function () { bankRun(false); };
    var go = panel.querySelector('#delveBtn');
    if (go) go.onclick = function () {
      if (have('key') < 1) { flashHint('No keys — keep foraging, they drop about 1 in 12 cycles'); return; }
      startAction('delve', true);
    };
  }

  function totalLevel(ch) {
    return (ch.skills.forage.lvl || 1) + (ch.skills.alch.lvl || 1) + (ch.skills.delve.lvl || 1);
  }

  function renderEmpty() {
    renderRoster();
    ['panelForage', 'panelAlch', 'panelSell', 'panelTasks', 'panelDelve', 'panelCrew', 'panelShop'].forEach(function (id) {
      var el = $(id); if (el) el.classList.add('hidden');
    });
    var hint = $('hint');
    if (hint) hint.textContent = 'Name your hero to begin.';
    var t = $('actName'); if (t) t.textContent = 'No hero';
    var s = $('topSkill'); if (s) s.textContent = '';
    var f = $('progFill'); if (f) f.style.width = '0%';
    var sig = $('wSig'); if (sig) sig.textContent = fmt(S.sigils);
    var wg = $('wGold'); if (wg) wg.textContent = fmt(S.gold);
    var wh = $('wHerb'); if (wh) wh.textContent = fmt(have('herb'));
    var wp = $('wPot'); if (wp) wp.textContent = fmt(have('potion'));
    renderHeroBox();
    renderCounts();
    var cp = $('createPanel'), wl = $('welcome');
    if (cp && !cp.classList.contains('show') && (!wl || !wl.classList.contains('show'))) showCreate();
  }

  function renderTop() {
    var ch = cm();
    var nameEl = $('topName'); if (nameEl) nameEl.textContent = ch.name;
    var lvlEl = $('topLvl'); if (lvlEl) lvlEl.textContent = 'TOTAL LV ' + totalLevel(ch);
    var taskEl = $('topTask'); if (!taskEl) return;
    var a = ch.act ? actionById(ch.act.id) : null;
    if (!a) {
      taskEl.textContent = 'Doing nothing…';
      $('topFill').style.width = '0%';
      return;
    }
    var sec = secOf(a, ch);
    var pct = Math.max(0, Math.min(1, (Date.now() - ch.act.started) / (sec * 1000)));
    taskEl.textContent = a.name + ' · ' + SKILLS[a.skill].name + ' · ' + Math.round(pct * 100) + '%';
    $('topFill').style.width = (pct * 100).toFixed(1) + '%';
  }

  function renderSideLevels() {
    var ch = cm();
    if (!ch) return;
    SKILL_ORDER.forEach(function (skill) {
      var st = ch.skills[skill], need = xpNeed(st.lvl);
      var pct = Math.max(0, Math.min(100, (st.xp / need) * 100));
      Array.prototype.forEach.call(document.querySelectorAll('[data-lv="' + skill + '"]'), function (el) {
        el.textContent = 'LV ' + st.lvl;
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-xp="' + skill + '"]'), function (bar) {
        bar.style.width = pct.toFixed(1) + '%';
        bar.setAttribute('data-pct', pct.toFixed(1));
        var btn = bar.closest ? bar.closest('.tab, .dtab') : null;
        if (btn) btn.title = SKILLS[skill].name + ' · LV ' + st.lvl + ' · ' + Math.floor(st.xp) + ' / ' + need + ' xp';
      });
    });
  }

  function renderHeroBox() {
    var ch = cm();
    var art = $('heroArt'), nm = $('heroName'), cl = $('heroCls'), xp = $('heroXp'), st = $('heroStats');
    if (!art) return;
    if (!ch) {
      art.innerHTML = '<span class="hph">?</span>';
      if (nm) nm.textContent = 'No hero';
      if (cl) cl.textContent = 'create one to begin';
      if (xp) xp.style.width = '0%';
      if (st) st.innerHTML = '';
      return;
    }
    var c = CLASSES[ch.clsKey] || CLASSES.beginner;
    art.innerHTML = artImg(ch.clsKey, ch.icon);
    if (nm) nm.textContent = ch.name;
    if (cl) cl.textContent = c.name + ' · TOTAL LV ' + totalLevel(ch);
    var sk = ch.skills[(ch.act && ch.act.skill) || 'forage'];
    if (xp) xp.style.width = Math.min(100, (sk.xp / xpNeed(sk.lvl)) * 100) + '%';
    if (st) {
      st.innerHTML = '<div class="hsk"><em>🪙</em><b>' + fmt(S.gold) + '</b></div>' +
        '<div class="hsk"><em>◆</em><b>' + fmt(S.sigils) + '</b></div>' +
        '<div class="hsk"><em>⏳</em><b>' + (S.rig ? OFFLINE_LADDER[S.rig].h + 'h' : '8h') + '</b></div>';
    }
  }

  function renderCounts() {
    var box = $('midCounts');
    if (!box) return;
    var skillTabs = ['forage', 'wood', 'alch', 'craft', 'mine', 'delve'];
    var onlyMoney = skillTabs.indexOf(S.tab) >= 0;
    var sig = [have('herb'), have('potion'), have('key'), have('log'), have('plank'), have('ore'),
               S.gold, S.sigils, S.tab].join('|');
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.classList.toggle('slim', onlyMoney);

    function cell(art, label, val, cls) {
      return '<div class="cnt ' + (cls || '') + '" tabindex="0" data-tip="' + (HELP[art] || label) + '">' +
        artImg(art, '') + '<div><b>' + fmt(val) + '</b><span>' + label + '</span></div></div>';
    }
    var money =
      '<div class="cntgroup money"><em>Currency</em>' +
        cell('gold', 'Gold', S.gold, 'gold') +
        cell('sigil', 'Sigils', S.sigils, 'sig') +
      '</div>';

    if (onlyMoney) { box.innerHTML = money; return; }

    box.innerHTML = money +
      '<div class="cntgroup"><em>Materials</em>' +
        cell('herb', 'Herbs', have('herb')) +
        cell('potion', 'Potions', have('potion')) +
        cell('key', 'Keys', have('key')) +
      '</div>' +
      '<div class="cntgroup"><em>Timber &amp; ore</em>' +
        cell('log', 'Logs', have('log')) +
        cell('plank', 'Planks', have('plank')) +
        cell('ore', 'Ore', have('ore')) +
      '</div>';
  }

  function renderHome() {
    var panel = $('panelHome');
    if (!panel) return;
    var ch = cm();
    if (!ch) return;
    var crew = S.chars.length - 1;
    var working = 0;
    S.chars.forEach(function (c, i) { if (i !== S.active && c.crew) working++; });
    var act = ch.act ? actionById(ch.act.id) : null;

    var sig = [ch.name, totalLevel(ch), crew, working, act ? act.id : '-', S.gold, S.sigils].join('|');
    if (panel.dataset.sig === sig) return;
    panel.dataset.sig = sig;

    panel.innerHTML =
      '<div class="homecard">' +
        '<div class="hh"><b>' + ch.name + '</b><span>' + (CLASSES[ch.clsKey] || CLASSES.beginner).name +
          ' · total level ' + totalLevel(ch) + '</span></div>' +
        '<div class="hrow"><span>Now</span><b>' + (act ? act.icon + ' ' + act.name : 'idle') + '</b></div>' +
        '<div class="hrow"><span>Crew</span><b>' + working + ' working · ' + (crew - working) + ' free of ' + S.crewSlots + '</b></div>' +
        '<div class="hrow"><span>Purse</span><b>🪙 ' + fmt(S.gold) + ' · ◆ ' + fmt(S.sigils) + '</b></div>' +
      '</div>' +
      '<div class="homecard"><div class="hh"><b>Jump in</b><span>pick a skill or the shop</span></div>' +
        '<div class="hquick">' +
          '<button class="hq" data-go="forage">🌿 Forage</button>' +
          '<button class="hq" data-go="wood">🪓 Chop</button>' +
          '<button class="hq" data-go="mine">⛏️ Mine</button>' +
          '<button class="hq" data-go="crew">👥 Crew</button>' +
          '<button class="hq" data-go="shop">🏪 Shop</button>' +
          '<button class="hq" data-go="tasks">📜 Contracts</button>' +
        '</div>' +
      '</div>';

    Array.prototype.forEach.call(panel.querySelectorAll('.hq'), function (b) {
      b.onclick = function () { S.tab = b.dataset.go; save(); render(); };
    });
  }

  // ---- help tooltips: hover on a mouse, tap on a phone. One floating node, delegated ----
  var TIP_TIMER = null;
  function tipNode() {
    var t = document.getElementById('tip');
    if (!t) { t = document.createElement('div'); t.id = 'tip'; t.className = 'tip'; document.body.appendChild(t); }
    return t;
  }
  function showTip(el) {
    var txt = el.getAttribute('data-tip');
    if (!txt) return;
    var t = tipNode();
    t.textContent = txt;
    t.classList.add('on');
    var r = el.getBoundingClientRect();
    var w = Math.min(264, Math.max(160, window.innerWidth - 24));
    t.style.width = w + 'px';
    t.style.left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8) + 'px';
    var h = t.offsetHeight;
    var top = r.top - h - 8;
    if (top < 8) top = Math.min(window.innerHeight - h - 8, r.bottom + 8);
    t.style.top = Math.round(top) + 'px';
    Array.prototype.forEach.call(document.querySelectorAll('[data-tip].tipon'), function (o) {
      if (o !== el) o.classList.remove('tipon');
    });
    el.classList.add('tipon');
  }
  function hideTip() {
    var t = document.getElementById('tip');
    if (t) t.classList.remove('on');
    Array.prototype.forEach.call(document.querySelectorAll('[data-tip].tipon'), function (o) { o.classList.remove('tipon'); });
  }
  function wireTips() {
    var lastPtr = 'mouse';
    var tapEl = null;
    // a re-render can fire mouseover under a pointer that never moved (e.g. the create modal
    // closing over the character card). Compare against the last real pointer position.
    var lastMove = { x: -99, y: -99 };
    document.addEventListener('pointerdown', function (e) { lastPtr = e.pointerType || 'mouse'; }, true);
    document.addEventListener('mousemove', function (e) { lastMove.x = e.clientX; lastMove.y = e.clientY; }, { passive: true });
    document.addEventListener('mouseover', function (e) {
      if (lastPtr === 'touch') return;   // a tap fires a synthetic mouseover; the click handles it
      if (Math.abs(e.clientX - lastMove.x) < 1 && Math.abs(e.clientY - lastMove.y) < 1) return;
      var el = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!el) return;
      clearTimeout(TIP_TIMER);
      showTip(el);
    });
    document.addEventListener('mouseout', function (e) {
      if (lastPtr === 'touch') return;   // synthetic mouse events follow a tap; the click owns it
      var el = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!el) return;
      clearTimeout(TIP_TIMER);
      TIP_TIMER = setTimeout(hideTip, 90);
    });
    document.addEventListener('focusin', function (e) {
      var el = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (el) showTip(el);
    });
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!el) { hideTip(); return; }
      // a mouse click is "show" (hover already opened it); a tap toggles, so a second tap closes.
      // tracked per element, because focusing the row already opened the tip before the click lands.
      if (lastPtr === 'touch' && tapEl === el) { hideTip(); tapEl = null; return; }
      showTip(el);
      tapEl = lastPtr === 'touch' ? el : null;
      if (el.tagName !== 'BUTTON') e.preventDefault();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });
    window.addEventListener('scroll', hideTip, { passive: true });
  }

  var ATTR_HELP = {
    STR: 'Strength — the attack stat. Attack = STR × 1.9 + AGI × 0.8, and Attack is what the dungeon fights with, so STR is what wins floors.',
    AGI: 'Agility — speed and crit. Every 40 AGI shaves 1s off the delve cycle (max 3s) and each point adds +0.35% crit chance.',
    INT: 'Intelligence — learning speed. INT raises the xp every skill earns per cycle, so a high-INT hero levels foraging, alchemy and combat faster.',
    VIT: 'Vitality — hit points and survival. HP = 24 + VIT × 3.2, and a wipe keeps 50% of the carried pile at VIT 6, rising to 75% at VIT 102.'
  };

  function renderRight() {
    var ch = cm();
    if (!ch) return;

    // ---- character ----
    var box = $('rChar');
    if (box) {
      var c = CLASSES[ch.clsKey] || CLASSES.beginner;
      var need = xpNeed(ch.skills.forage.lvl);
      var A = attrs(ch), D = stats(ch);
      var sig = ch.name + ch.clsKey + totalLevel(ch) + ch.skills.forage.xp + S.gold + S.sigils +
                (canSpecialise(ch) ? '1' : '0') + gearKey(ch) +
                [A.STR, A.AGI, A.INT, A.VIT, D.atk, D.def, D.hp, D.crit].join(',');
      if (box.dataset.sig !== sig) {
        box.dataset.sig = sig;
        function attrRow(key, val, note) {
          return '<div class="rattr" tabindex="0" role="note" data-tip="' + ATTR_HELP[key] + '">' +
                 '<span><b>' + key + '</b><em>' + note + '</em></span>' +
                 '<i>' + val + '</i></div>';
        }
        box.innerHTML =
          '<div class="charhead"><span class="cicon">' + artImg(ch.clsKey, ch.icon) + '</span>' +
            '<div><b>' + ch.name + '</b><span>' + c.name +
              (c.tier === 0 ? ' · starting class' : ' · tier ' + c.tier) + '</span></div>' +
          '</div>' +
          '<div class="ritem"><span>Total level</span><b>' + totalLevel(ch) + '</b></div>' +
          '<div class="ritem"><span>Best at</span><b>' + c.best + '</b></div>' +
          '<div class="ritem"><span>🪙 Gold</span><b>' + fmt(S.gold) + '</b></div>' +
          '<div class="ritem"><span>◆ Sigils</span><b>' + fmt(S.sigils) + '</b></div>' +
          '<div class="rsec">Attributes<button class="qh" data-tip="Four attributes, all derived from your class and the three skill levels — they rise as you play. Hover or tap any row for the exact formula." aria-label="What are attributes?">?</button></div>' +
          attrRow('STR', A.STR, 'attack — hits harder') +
          attrRow('AGI', A.AGI, 'speed · crit — faster delves') +
          attrRow('INT', A.INT, 'skill xp — learns faster') +
          attrRow('VIT', A.VIT, 'hp · keeps more loot on a wipe') +
          '<div class="rsec">Derived<button class="qh" data-tip="Attack is what the dungeon rolls against enemy hp. Defence cuts incoming damage. HP is your pool. Crit is the chance of a doubled hit — each of them comes from the attributes above plus gear." aria-label="What are derived stats?">?</button></div>' +
          '<div class="ritem"><span>Attack</span><b>' + Math.round(power(ch)) +
            (D.gear.atk ? ' <em class="gdelta">+' + D.gear.atk + '</em>' : '') + '</b></div>' +
          '<div class="ritem"><span>Defence</span><b>' + D.def +
            (D.gear.def ? ' <em class="gdelta">+' + D.gear.def + '</em>' : '') + '</b></div>' +
          '<div class="ritem"><span>HP</span><b>' + D.hp +
            (D.gear.hp ? ' <em class="gdelta">+' + D.gear.hp + '</em>' : '') + '</b></div>' +
          '<div class="ritem"><span>Crit</span><b>' + D.crit.toFixed(1) + '%</b></div>' +
          (D.gear.atk + D.gear.def + D.gear.hp
            ? '<p class="rnote gnote">Gear adds the marked bonus — see the Gear tab.</p>'
            : '') +
          '<p class="rnote">' + (c.tier === 0
            ? 'Beginner is the flat baseline — picking a path changes these numbers.'
            : c.name + ' shapes your stats: ' + classShape(c) + '.') + '</p>' +
          (canSpecialise(ch)
            ? '<button class="btn primary wide" id="specBtn">CHOOSE YOUR PATH</button>'
            : '') +
          (ch.clsKey === 'beginner'
            ? '<p class="rnote">Reach total level ' + SPEC_LEVEL + ' to pick a class.</p>'
            : '<p class="rnote">Tier 2 — ' + TIER2.map(function (t) { return t.name; }).join(', ') + ' — planned.</p>');
        var sb = $('specBtn');
        if (sb) sb.onclick = showSpec;
      }
    }

    // ---- inventory ----
    var inv = $('rInv');
    if (inv) {
      var isig = have('herb') + '|' + have('potion') + '|' + have('key') + '|' + S.gold + '|' + S.sigils;
      if (inv.dataset.sig !== isig) {
        inv.dataset.sig = isig;
        inv.innerHTML =
          '<div class="rsec">Materials</div>' +
          rightItem('herb', 'Herbs', have('herb')) +
          rightItem('potion', 'Potions', have('potion')) +
          rightItem('key', 'Keys', have('key')) +
          '<div class="rsec">Currency</div>' +
          rightItem('gold', 'Gold', S.gold) +
          rightItem('sigil', 'Sigils', S.sigils) +
          '<div class="rsec">Skills</div>' +
          ['forage', 'alch', 'delve'].map(function (k) {
            var st = ch.skills[k];
            return '<div class="ritem"><span>' + SKILLS[k].name + '</span><b>LV ' + st.lvl + '</b></div>';
          }).join('');
      }
    }

    // ---- shop ----
    var shop = $('rShop');
    if (shop) {
      var ssig = S.gold + '|' + have('key') + '|' + have('potion') + '|' + have('herb');
      if (shop.dataset.sig !== ssig) {
        shop.dataset.sig = ssig;
        shop.innerHTML = '<div class="rsec">Buy</div>' + SHOP.map(function (it) {
          var afford = S.gold >= it.price;
          return '<div class="ritem shopitem"><span>' + artImg(it.icon, '') + ' ' + it.label +
                 '<em>' + it.price + ' 🪙</em></span>' +
                 '<button class="buybtn" data-id="' + it.id + '"' + (afford ? '' : ' disabled') + '>BUY</button></div>';
        }).join('') +
        '<p class="rnote">Prices are a gold sink so foraging never stops mattering.</p>';
        Array.prototype.forEach.call(shop.querySelectorAll('.buybtn'), function (b) {
          b.onclick = function () { buyShop(b.dataset.id); };
        });
      }
    }
  }

  var SHOP = [
    { id: 'key',    icon: 'key',    label: 'Dungeon key', price: 45, give: { key: 1 } },
    { id: 'potion', icon: 'potion', label: '2 potions',   price: 30, give: { potion: 2 } },
    { id: 'herb',   icon: 'herb',   label: '50 herbs',    price: 40, give: { herb: 50 } }
  ];

  function buyShop(id) {
    var item = SHOP.filter(function (s) { return s.id === id; })[0];
    if (!item || S.gold < item.price) { flashHint('Not enough gold'); return; }
    S.gold -= item.price;
    for (var k in item.give) add(k, item.give[k]);
    save(); render();
    flashHint('Bought ' + item.label);
  }

  function gearKey(ch) {
    if (!ch || !ch.gear) return '';
    var equipped = GEAR_SLOTS.map(function (s) { return (ch.gear[s.id] || {}).id || '-'; }).join(',');
    var bag = (ch.bag || []).map(function (it) { return it.id; }).join(',');
    return equipped + '|' + bag;
  }

  // ---- Gear tab: three slots, what they add, and what is waiting in the bag ----
  function renderGear() {
    var box = $('rGear');
    if (!box) return;
    var ch = cm();
    if (!ch) return;
    var sig = ch.name + gearKey(ch) + Math.round(power(ch)) + (S.run ? S.run.floor : 0);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;

    var D = stats(ch), g = D.gear;
    var pwr = power(ch);
    var pct = function (v) { return Math.round(v * 100); };
    var fromGear = pct(winChanceFrom(pwr)) - pct(winChanceFrom(pwr - g.atk));

    function total(label, val, bonus) {
      return '<div class="gt"><em>' + label + '</em> <b>' + val + '</b>' +
             ' <i' + (bonus ? '' : ' class="zero"') + '>' + (bonus ? '+' + bonus : '—') + '</i></div>';
    }

    var html = [];
    html.push('<div class="gtot">' +
      total('Attack', Math.round(pwr), g.atk) +
      total('Defence', D.def, g.def) +
      total('HP', D.hp, g.hp) +
      '</div>');
    html.push('<div class="gwin">Win chance <b>' + pct(winChanceFrom(pwr)) + '%</b> ' +
      (fromGear > 0 ? ' <em>+' + fromGear + '% from gear</em>' : ' <em>no gear yet</em>') + '</div>');

    html.push('<div class="rsec">Slots</div>');
    GEAR_SLOTS.forEach(function (s) {
      var it = ch.gear[s.id];
      if (!it) {
        html.push('<div class="gcard empty">' +
          '<div class="ghead"><span class="gglyph">' + s.glyph + '</span>' +
            '<div class="gname"><b>No ' + s.name.toLowerCase() + '</b><span>' + s.name + ' slot</span></div></div>' +
          '<p class="gempty">Wispwood wins drop gear — every boss floor drops one.</p></div>');
        return;
      }
      var R = RARITY[it.rarity] || RARITY.common;
      html.push('<div class="gcard" style="border-color:' + R.col + '44">' +
        '<div class="ghead"><span class="gglyph" style="color:' + R.col + '">' + s.glyph + '</span>' +
          '<div class="gname"><b>' + it.name + '</b><span style="color:' + R.col + '">' +
            R.name + '</span><span> · ' + s.name + ' · T' + it.tier + '</span></div>' +
          '<button class="gbtn" data-un="' + s.id + '">UNEQUIP</button></div>' +
        '<div class="gstats">+' + gearValue(it) + ' ' + s.statLabel + '</div></div>');
    });

    var loose = (ch.bag || []).slice();
    if (loose.length) {
      html.push('<div class="rsec">In the bag · ' + loose.length + '/' + GEAR_BAG_MAX + '</div>');
      loose.sort(bagSort).slice(0, 3).forEach(function (it) {
        var R = RARITY[it.rarity] || RARITY.common;
        var s = slotDef(it.slot);
        html.push('<button class="gitem" data-eq="' + it.id + '">' +
          '<span><b>' + it.name + '</b> <em style="color:' + R.col + '">' + R.name + '</em>' +
            '<em> · T' + it.tier + ' · +' + gearValue(it) + ' ' + s.statLabel + '</em></span>' +
          '<u>EQUIP</u></button>');
      });
      if (ch.bag.length > 3) {
        html.push('<p class="rnote">' + (ch.bag.length - 3) +
          ' more piece(s) in the Bag tab.</p>');
      }
    }
    html.push('<p class="rnote">Gear is per character and stays through a wipe.</p>');

    box.innerHTML = html.join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-un]'), function (b) {
      b.onclick = function () { unequipGear(b.dataset.un); };
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-eq]'), function (b) {
      b.onclick = function () { equipGear(b.dataset.eq); };
    });
  }

  // ---- Bag tab (M3): everything unequipped, sorted by tier, tap for detail ----
  var RARITY_RANK = { common: 0, crafted: 1, rare: 2, epic: 3 };
  function bagSort(a, b) {
    if ((b.tier || 1) !== (a.tier || 1)) return (b.tier || 1) - (a.tier || 1);
    var ra = RARITY_RANK[a.rarity] || 0, rb = RARITY_RANK[b.rarity] || 0;
    if (ra !== rb) return rb - ra;
    return gearValue(b) - gearValue(a);
  }

  function renderBag() {
    var box = $('rBag');
    if (!box) return;
    var ch = cm();
    if (!ch) return;
    var bag = (ch.bag || []).slice();
    var sig = bag.map(function (it) { return it.id + ':' + it.tier + ':' + it.rarity + ':' + gearValue(it); }).join(',') +
              '#' + bagSel + '#' + S.gold;
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;

    var full = bag.length >= GEAR_BAG_MAX;
    var html = [];
    html.push('<div class="bagtop"><span>Bag</span><b class="' + (full ? 'full' : '') + '">' +
      bag.length + ' / ' + GEAR_BAG_MAX + '</b></div>');
    html.push('<div class="bagbar"><i style="width:' + Math.min(100, Math.round(bag.length / GEAR_BAG_MAX * 100)) +
      '%" class="' + (full ? 'full' : '') + '"></i></div>');
    if (full) html.push('<p class="bagwarn">Bag full — no new drops until you sell or equip something.</p>');

    // detail card for the tapped item
    var sel = null;
    for (var si = 0; si < bag.length; si++) if (bag[si].id === bagSel) sel = bag[si];
    if (bagSel && !sel) bagSel = null;
    if (sel) {
      var R = RARITY[sel.rarity] || RARITY.common;
      var sd = slotDef(sel.slot);
      var equipped = ch.gear && ch.gear[sel.slot];
      var diff = equipped ? gearValue(sel) - gearValue(equipped) : gearValue(sel);
      var diffTxt = !equipped ? 'nothing equipped in this slot'
        : diff > 0 ? '+' + diff + ' over your ' + equipped.name
        : diff < 0 ? diff + ' vs your ' + equipped.name
        : 'same as your ' + equipped.name;
      html.push('<div class="bagdetail" style="border-color:' + R.col + '55">' +
        '<div class="bdtop"><span class="bglyph" style="color:' + R.col + '">' + sd.glyph + '</span>' +
          '<div class="bdt"><b>' + sel.name + '</b><span style="color:' + R.col + '">' + R.name +
            ' · T' + sel.tier + ' · ' + sd.name + '</span></div>' +
          '<button class="gbtn" data-close="1" aria-label="Close">✕</button></div>' +
        '<div class="bdstat">+' + gearValue(sel) + ' ' + sd.statLabel + '</div>' +
        '<p class="bdnote">' + diffTxt + '</p>' +
        '<div class="bdrow"><span>Sell value</span><b>' + sellValue(sel) + ' 🪙</b></div>' +
        '<div class="bdbtns">' +
          '<button class="btn primary" data-eq="' + sel.id + '">EQUIP</button>' +
          '<button class="btn" data-sell="' + sel.id + '">SELL ' + sellValue(sel) + ' 🪙</button>' +
        '</div></div>');
    }

    html.push('<div class="rsec">Unequipped gear' + (bag.length ? ' · ' + bag.length : '') + '</div>');
    if (!bag.length) {
      html.push('<p class="bagempty">Nothing loose. Forge gear in the Workshop from ore, fibre or hides, ' +
        'then equip it from here. Dungeons will drop special pieces in a later update.</p>');
    } else {
      bag.sort(bagSort).forEach(function (it) {
        var R2 = RARITY[it.rarity] || RARITY.common;
        var s2 = slotDef(it.slot);
        html.push('<button class="bagrow' + (bagSel === it.id ? ' on' : '') + '" data-bg="' + it.id + '"' +
          ' style="border-left-color:' + R2.col + '">' +
          '<span class="bglyph" style="color:' + R2.col + '">' + s2.glyph + '</span>' +
          '<span class="bmain"><b>' + it.name + '</b><em>T' + it.tier + ' · <i style="color:' + R2.col + '">' +
            R2.name + '</i> · +' + gearValue(it) + ' ' + s2.statLabel + '</em></span>' +
          '<span class="bsell">' + sellValue(it) + ' 🪙</span></button>');
      });
    }
    html.push('<p class="rnote">Sell prices scale with tier and rarity. Equipped gear is never sold.</p>');
    box.innerHTML = html.join('');

    Array.prototype.forEach.call(box.querySelectorAll('[data-bg]'), function (b) {
      b.onclick = function () { bagSel = (bagSel === b.dataset.bg ? null : b.dataset.bg); render(); };
    });
    var cb = box.querySelector('[data-close]');
    if (cb) cb.onclick = function () { bagSel = null; render(); };
    Array.prototype.forEach.call(box.querySelectorAll('[data-sell]'), function (b) {
      b.onclick = function () { sellGear(b.dataset.sell); };
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-eq]'), function (b) {
      b.onclick = function () { equipGear(b.dataset.eq); };
    });
  }

  function rightItem(key, label, val) {
    return '<div class="ritem"><span>' + artImg(key, '') + ' ' + label + '</span><b>' + fmt(val) + '</b></div>';
  }

  function showSheet(which) {
    var panel = $('sheetPanel');
    if (!panel) return;
    openSheetTab(which || 'char');
    panel.classList.add('show');
    render();
  }

  function openSheetTab(which) {
    Array.prototype.forEach.call(document.querySelectorAll('#sheetPanel .stab'), function (b) {
      b.classList.toggle('active', b.dataset.r === which);
    });
    [['char', 'rChar'], ['gear', 'rGear'], ['bag', 'rBag'], ['inv', 'rInv']].forEach(function (pair) {
      var el = $(pair[1]);
      if (el) el.classList.toggle('hidden', pair[0] !== which);
    });
  }

  function wireRightTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('#sheetPanel .stab'), function (b) {
      b.onclick = function () { openSheetTab(b.dataset.r); };
    });
    var close = $('sheetClose');
    if (close) close.onclick = function () { $('sheetPanel').classList.remove('show'); };
    var sheet = $('sheetPanel');
    if (sheet) sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.classList.remove('show'); });
    Array.prototype.forEach.call(document.querySelectorAll('#drawer .dtab[data-sheet]'), function (b) {
      b.onclick = function () {
        $('drawer').classList.remove('show');
        showSheet(b.dataset.sheet);
      };
    });
  }

  function renderSideInv() {
    var box = $('sideInv');
    if (!box) return;
    var sig = have('herb') + '|' + have('potion') + '|' + have('key') + '|' + S.gold + '|' + S.sigils;
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    var rows = [
      ['herb', 'Herbs', have('herb')],
      ['potion', 'Potions', have('potion')],
      ['key', 'Keys', have('key')],
      ['gold', 'Gold', S.gold],
      ['sigil', 'Sigils', S.sigils]
    ];
    box.innerHTML = rows.map(function (r) {
      return '<div class="invrow"><span>' + artImg(r[0], '') + ' ' + r[1] + '</span><b>' + fmt(r[2]) + '</b></div>';
    }).join('');
  }

  function renderRailMoney() {
    var el = $('railMoney');
    if (el) el.textContent = '🪙 ' + fmt(S.gold) + ' · ◆ ' + fmt(S.sigils);
  }

  function renderWallet() {
    var g = $('wGold'); if (g) g.textContent = fmt(S.gold);
    var lv = $('wLevel');
    if (lv) lv.textContent = cm() ? totalLevel(cm()) : '0';
    // hidden read-outs so the counts stay queryable without cluttering the ribbon
    var h = $('wHerb'), pt = $('wPot'), sg = $('wSig');
    if (h) h.textContent = fmt(have('herb'));
    if (pt) pt.textContent = fmt(have('potion'));
    if (sg) sg.textContent = fmt(S.sigils);
  }

  function render() {
    if (!cm()) return renderEmpty();
    renderRoster();
    renderWallet();
    renderRailMoney();
    renderCard();
    renderCounts();
    renderHeroBox();
    renderSideLevels();
    renderRight();
    renderGear();
    renderBag();
    renderPanels();
    renderTasks();
    renderShop();
    renderWork();
    renderDelve();
    renderHome();
    renderCrew();
    paintCrewBars();
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.dataset.tab === S.tab);
    });
  }

  // ---- ui actions ----
  var hintTimer = null;
  function flashHint(msg) {
    var h = $('hint');
    h.textContent = msg;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () {
      h.textContent = 'Pick an action. The queue keeps running while you are away.';
    }, 3200);
  }

  var newClass = 'witch';
  var hireQty = 1;

  function classCards(keys, selected, lockFn) {
    return keys.map(function (k) {
      var c = CLASSES[k];
      var locked = lockFn ? lockFn(k) : false;
      return '<button class="ccard' + (k === selected ? ' on' : '') + (locked ? ' locked' : '') +
             '" data-cls="' + k + '"' + (locked ? ' disabled' : '') + '>' +
             '<b><i class="cico">' + artImg(k, c.icon) + '</i>' + c.name + '</b>' +
             '<span>' + (locked ? 'unlocks at total level ' + SPEC_LEVEL : c.blurb) + '</span>' +
             (c.best ? '<em class="best">' + c.best + '</em>' : '') + '</button>';
    }).join('');
  }

  function showCreate() {
    var panel = $('createPanel');
    if (!panel) return;
    newClass = 'beginner';
    var dice = $('nameDice');
    if (dice) dice.onclick = function () {
      var el = $('newName');
      if (el) { el.value = randomName(); el.focus(); }
    };
    panel.classList.add('show');
    setTimeout(function () { var n = $('newName'); if (n) n.focus(); }, 120);
  }

  function createCharacter() {
    if (S.chars.length >= 1) { flashHint('You already have a hero — hire crew instead'); return; }
    var nameEl = $('newName');
    var name = (nameEl && nameEl.value || '').trim().slice(0, 14) || randomName();
    S.chars.push(blankChar(name, 'beginner'));
    S.active = 0;
    S.run = null;
    if (nameEl) nameEl.value = '';
    $('createPanel').classList.remove('show');
    save();
    render();
    flashHint(name + ' the Beginner has joined — hire crew to work the skills');
  }

  function openHire() {
    var panel = $('hirePanel');
    if (!panel) return;
    var crew = S.chars.length - 1;
    var free = S.crewSlots - crew;
    if (free <= 0) {
      flashHint('Crew slots full (' + S.crewSlots + ') — buy more in the Shop');
      return;
    }
    hireQty = 1;
    paintHireQty(free);
    panel.classList.add('show');
  }

  function paintHireQty(free) {
    var crew = S.chars.length - 1;
    var slots = typeof free === 'number' ? free : S.crewSlots - crew;
    var q = $('hireQty');
    if (q) q.textContent = hireQty;
    var sub = $('hireSub');
    if (sub) sub.textContent = slots + ' of ' + S.crewSlots + ' slots free · names are rolled for you';
    var plus = $('hirePlus');
    if (plus) plus.disabled = hireQty >= slots;
    var ok = $('hireOk');
    if (ok) ok.textContent = 'HIRE ' + hireQty;
  }

  function doHire() {
    var crew = S.chars.length - 1;
    var free = S.crewSlots - crew;
    var n = Math.max(0, Math.min(hireQty, free));
    if (!n) { flashHint('No free crew slots'); return; }
    for (var i = 0; i < n; i++) {
      var c = blankChar(randomName(), 'beginner');
      c.crew = null;
      c.crewAt = Date.now();
      S.chars.push(c);
    }
    $('hirePanel').classList.remove('show');
    save(); render();
    flashHint(n + (n === 1 ? ' crew hired' : ' crew hired') + ' — assign them in the Crew tab');
  }



  function canSpecialise(ch) {
    return ch.clsKey === 'beginner' && totalLevel(ch) >= SPEC_LEVEL;
  }

  function showSpec() {
    var panel = $('specPanel');
    if (!panel) return;
    var grid = $('specGrid');
    grid.innerHTML = classCards(['witch', 'knight', 'ranger', 'mage'], null, null);
    Array.prototype.forEach.call(grid.querySelectorAll('.ccard'), function (b) {
      b.onclick = function () { pickClass(b.dataset.cls); };
    });
    var note = $('specNote');
    if (note) note.textContent = 'Total level ' + totalLevel(cm()) + ' · this choice is permanent';
    panel.classList.add('show');
  }

  function pickClass(key) {
    var ch = cm();
    if (!ch || !canSpecialise(ch)) return;
    ch.clsKey = key;
    ch.cls = CLASSES[key].name;
    ch.icon = CLASSES[key].icon;
    var p = $('specPanel');
    if (p) p.classList.remove('show');
    save(); render();
    flashHint(ch.name + ' is now a ' + CLASSES[key].name);
  }

  function showWelcome() {
    var w = $('welcome');
    if (!w) return;
    w.classList.add('show');
    $('welStart').onclick = function () {
      w.classList.remove('show');
      S.welcomed = true;
      save();
      if (!S.chars.length) showCreate();
      else flashHint('Pick Herbs on the Foraging tab to begin');
    };
  }

  function openDev() {
    var panel = $('devPanel');
    $('devInfo').textContent = 'build ' + BUILD + ' · ' + cm().name + ' · speed ×' + (S.speed || 1) +
      ' · ' + S.chars.length + ' characters';
    Array.prototype.forEach.call($('devSpeed').children, function (b) {
      b.classList.toggle('on', Number(b.dataset.sp) === (S.speed || 1));
    });
    panel.classList.add('show');
  }

  function devJump(ms) {
    var ch = cm();
    if (!ch.act) { flashHint('Start an action first, then jump time'); return; }
    ch.seenAt = (ch.seenAt || Date.now()) - ms;
    var rep = computeOffline(ch);
    $('devPanel').classList.remove('show');
    if (!rep) { flashHint('Nothing to collect for that gap'); return; }
    if (ch.act) ch.act.started = Date.now();
    ch.seenAt = Date.now();
    offlineOpen = true;
    showOffline(rep);
  }

  function wireDev() {
    var br = $('btnReset'); if (br) br.onclick = openDev;
    $('devClose').onclick = function () { $('devPanel').classList.remove('show'); };
    $('devReset').onclick = function () {
      if (!confirm('Reset all progress? This cannot be undone.')) return;
      hardReset = true;
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
      location.reload();
    };
    Array.prototype.forEach.call($('devSpeed').children, function (b) {
      b.onclick = function () {
        S.speed = Number(b.dataset.sp) || 1;
        save(); render(); openDev();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#devPanel [data-give]'), function (b) {
      b.onclick = function () {
        var k = b.dataset.give;
        add(k, k === 'sigil' ? 200 : k === 'herb' ? 500 : 100);
        save(); render(); openDev();
        flashHint('Granted ' + k);
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#devPanel [data-jump]'), function (b) {
      b.onclick = function () { devJump(Number(b.dataset.jump)); };
    });
    var qEl = $('queue');
    if (qEl) qEl.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('[data-i]') : null;
      if (!chip) return;
      var i = Number(chip.dataset.i);
      var ch = cm();
      if (!ch.queue || !ch.queue[i]) return;
      ch.queue.splice(i, 1);
      save(); render();
    });
  }

  function assignCrew(i, skill) {
    var ch = S.chars[i];
    if (!ch || i === S.active) return;
    if (skill && !crewUnlocked(skill)) {
      flashHint('Train ' + CREW_LABEL[skill] + ' to LV ' + CREW_UNLOCK_LV + ' on your hero first');
      return;
    }
    ch.crew = skill || null;
    ch.crewBuf = {};
    ch.crewCyc = 0;
    ch.crewAt = Date.now();
    if (skill) { ch.act = null; ch.queue = []; }
    save(); render();
    flashHint(ch.name + (skill ? ' works ' + CREW_LABEL[skill] : ' leaves the crew'));
  }

  function setCrewClass(i, key) {
    var ch = S.chars[i];
    if (!ch || !CLASSES[key]) return;
    ch.clsKey = key;
    ch.cls = CLASSES[key].name;
    ch.icon = CLASSES[key].icon;
    save(); render();
    flashHint(ch.name + ' is now a ' + CLASSES[key].name);
  }

  function openCharSheet(i) {
    var panel = $('charPanel');
    if (!panel) return;
    panel.dataset.idx = String(i);
    panel.classList.add('show');
    renderCharSheet();
  }

  function renderCharSheet() {
    var panel = $('charPanel');
    if (!panel || !panel.classList.contains('show')) return;
    var i = Number(panel.dataset.idx);
    var ch = S.chars[i];
    if (!ch) { panel.classList.remove('show'); return; }

    var c = CLASSES[ch.clsKey] || CLASSES.beginner;
    var wait = lockLeft(ch);
    var isActive = i === S.active;
    var a = ch.act ? actionById(ch.act.id) : null;
    var body = '<div class="charhead"><span class="cicon">' + artImg(ch.clsKey, ch.icon) + '</span>' +
      '<div><b>' + ch.name + '</b><span>' + c.name +
      (c.tier === 0 ? ' · starting class' : ' · tier ' + c.tier) + '</span></div></div>';

    body += '<div class="ritem"><span>Total level</span><b>' + totalLevel(ch) + '</b></div>';
    body += '<div class="ritem"><span>Best at</span><b>' + c.best + '</b></div>';
    ['forage', 'alch', 'delve'].forEach(function (k) {
      var st = ch.skills[k];
      var need = xpNeed(st.lvl);
      body += '<div class="ritem"><span>' + SKILLS[k].name + '</span><b>LV ' + st.lvl +
              ' <em class="pct">' + Math.round((st.xp / need) * 100) + '%</em></b></div>';
    });
    body += '<div class="ritem"><span>Activity</span><b>' +
      (a ? a.icon + ' ' + a.name : 'idle') + '</b></div>';
    if (a && !isActive) {
      body += '<div class="ritem"><span>Working for</span><b>' + dur(Date.now() - (ch.seenAt || Date.now())) + '</b></div>';
      var rep = computeOffline(ch);
      if (rep) {
        var bits = [];
        for (var k2 in rep.gained) bits.push('+' + fmt(rep.gained[k2]) + ' ' + label(k2, rep.gained[k2]));
        body += '<div class="ritem"><span>Pending</span><b>' + (bits.join(' · ') || '—') + '</b></div>';
      }
    }
    body += '<div class="ritem"><span>Class bonus</span><b>' +
      (ch.clsKey === 'beginner' ? 'none yet' :
        (c.xp.alch > 1 ? '+' + Math.round((c.xp.alch - 1) * 100) + '% alch ' : '') +
        (c.xp.forage > 1 ? '+' + Math.round((c.xp.forage - 1) * 100) + '% forage ' : '') +
        (c.xp.delve > 1 ? '+' + Math.round((c.xp.delve - 1) * 100) + '% delve ' : '') +
        (c.power > 1 ? '+' + Math.round((c.power - 1) * 100) + '% atk' : '')) +
      '</b></div>';

    body += '<p class="fine">' + (isActive ? 'HERO — you play this one. +15% xp, handles the dungeon.'
      : wait > 0 ? 'Locked — take over in ' + Math.ceil(wait / 1000) + 's'
      : 'Ready to take over.') + '</p>';

    body += '<button class="btn primary wide" id="charTake"' +
      (isActive || wait > 0 ? ' disabled' : '') + '>' +
      (isActive ? 'ACTIVE' : wait > 0 ? 'LOCKED' : 'TAKE OVER') + '</button>';
    body += '<button class="btn ghost wide" id="charClose">CLOSE</button>';

    $('charBody').innerHTML = body;
    var take = $('charTake');
    if (take) take.onclick = function () {
      $('charPanel').classList.remove('show');
      switchChar(i);
    };
    var close = $('charClose');
    if (close) close.onclick = function () { $('charPanel').classList.remove('show'); };

    if (wait > 0) setTimeout(renderCharSheet, 500);
  }

  function switchChar(i) {
    if (i === S.active) { openCharSheet(i); return; }
    if (S.run) bankRun(true);
    var now = Date.now();
    var target = S.chars[i];
    var old = cm();
    old.seenAt = now;
    if (old.act) old.act.started = now;   // stop its live accrual at the switch

    S.active = i;
    var rep = computeOffline(cm());
    if (rep) {
      if (cm().act) cm().act.started = now;
      cm().seenAt = now;
      offlineOpen = true;
      showOffline(rep);
    } else {
      cm().seenAt = now;
      save();
      render();
    }
    flashHint('Now playing ' + cm().name);
  }

  // ---- boot ----
  function wireInstall() {
    var bar = $('installBar');
    var prompt = null;
    function hide(remember) {
      bar.classList.remove('show');
      if (remember) { try { localStorage.setItem('hexforge-install-hidden', '1'); } catch (e) {} }
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      prompt = e;
      try { if (localStorage.getItem('hexforge-install-hidden')) return; } catch (err) {}
      bar.classList.add('show');
    });
    $('installNo').onclick = function () { hide(true); };
    $('installYes').onclick = function () {
      if (!prompt) { hide(true); return; }
      prompt.prompt();
      prompt.userChoice.then(function () { hide(true); });
    };
    window.addEventListener('appinstalled', function () { hide(true); });
  }

  function boot() {
    var had = load();
    if (!had) S = blankState();
    S.chars.forEach(function (c) { if (c.crew) settleCrew(c, Date.now(), true); });

    // a run survives a reload, but no fight replays while you were away
    var bootCh = cm();
    if (bootCh && bootCh.act && bootCh.act.id === 'delve') bootCh.act.started = Date.now();
    while (S.tasks.list.length < TASK_SLOTS) S.tasks.list.push(makeTask(S.chars[S.active]));

    var hb = $('hireBtn'); if (hb) hb.onclick = openHire;
    var hOk = $('hireOk'); if (hOk) hOk.onclick = doHire;
    var hNo = $('hireCancel'); if (hNo) hNo.onclick = function () { $('hirePanel').classList.remove('show'); };
    var hMinus = $('hireMinus');
    if (hMinus) hMinus.onclick = function () { hireQty = Math.max(1, hireQty - 1); paintHireQty(); };
    var hPlus = $('hirePlus');
    if (hPlus) hPlus.onclick = function () {
      var free = S.crewSlots - (S.chars.length - 1);
      hireQty = Math.min(free, hireQty + 1); paintHireQty();
    };
    Array.prototype.forEach.call(document.querySelectorAll('#hirePanel .qk'), function (b) {
      b.onclick = function () {
        var free = S.crewSlots - (S.chars.length - 1);
        hireQty = b.dataset.q === 'max' ? free : Math.min(free, Number(b.dataset.q));
        paintHireQty();
      };
    });
    var hPanel = $('hirePanel');
    if (hPanel) hPanel.addEventListener('click', function (e) { if (e.target === hPanel) hPanel.classList.remove('show'); });

    // menu drawer
    var drawer = $('drawer');
    function closeDrawer() { if (drawer) { drawer.classList.remove('show'); drawer.setAttribute('aria-hidden', 'true'); } }
    var bm = $('btnMenu');
    if (bm) bm.onclick = function () {
      if (!drawer) return;
      drawer.classList.toggle('show');
      drawer.setAttribute('aria-hidden', drawer.classList.contains('show') ? 'false' : 'true');
    };
    var dc = $('drawerClose'); if (dc) dc.onclick = closeDrawer;
    if (drawer) drawer.addEventListener('click', function (e) { if (e.target === drawer) closeDrawer(); });
    Array.prototype.forEach.call(document.querySelectorAll('.dtab[data-tab]'), function (b) {
      b.onclick = function () {
        S.tab = b.dataset.tab;
        save(); render();
        closeDrawer();
      };
    });
    var dh = $('dHire'); if (dh) dh.onclick = function () { closeDrawer(); openHire(); };
    var ds = $('dSettings'); if (ds) ds.onclick = function () { closeDrawer(); openDev(); };

    $('btnStop').onclick = function () { stopAction(); save(); };
    $('btnAct').onclick = function () {
      var ch = cm();
      if (!ch) { showCreate(); return; }
      if (!ch.act && ch.last) startAction(ch.last, true);
    };
    wireDev();
    wireInstall();
    wireRightTabs();
    wireTips();
    var cbtn = $('createBtn');
    if (cbtn) cbtn.onclick = createCharacter;
    var ninput = $('newName');
    if (ninput) ninput.addEventListener('keydown', function (e) { if (e.key === 'Enter') createCharacter(); });
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.onclick = function () { S.tab = b.dataset.tab; render(); save(); };
    });
    $('buildstamp').textContent = 'build ' + BUILD;

    // offline report before the first tick claims the same time
    if (!had) showWelcome();

    if (had && cm()) {
      var rep = computeOffline(cm());
      if (rep) {
        // the report owns those cycles: rebase before any tick can replay them
        if (cm().act) cm().act.started = Date.now();
        cm().seenAt = Date.now();
        S.lastSeen = Date.now();
        offlineOpen = true;
        showOffline(rep);
      }
    }
    S.lastSeen = Date.now();
    render();
    setInterval(tick, TICK_MS);
    window.addEventListener('pagehide', save);
    window.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') save();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
