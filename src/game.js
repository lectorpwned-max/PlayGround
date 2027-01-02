/* UNDERFALL: THE LAST PAGE — game loop, battle flow, input and UI. */

import { audio } from './audio.js';
import * as Art from './art.js';
import { F, cutRect } from './art.js';
import {
  BOSS, ITEMS, ACTS, INTRO, RETRY_INTRO, PHASE_LINES, PHASE_HINT_READY, PHASE_HINT_LOCKED,
  SPARE_NOW_READY, CHECK_TEXT, ACT_TEXT, TURN_QUIPS, ACTION_QUIPS, FLEE_TEXT,
  SPARE_LINES, SPARE_TRUE_LINES, SPARE_TRUE_PARTIAL, KILL_LINES, ENDINGS, HOW_TO,
  THRESHOLD_NOTES, nyx, nar,
} from './content.js';
import { createAttack, drawAttack, ATTACK_NAMES, PATTERNS_BY_PHASE } from './patterns.js';

/* ------------------------------------------------------------------ */
/* DOM + global state                                                  */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const loadingEl = document.getElementById('loading');

const ENDING_SAVE_KEY = 'underfall_endings_v1';

const G = {
  screen: 'title', // title | battle | gameover | ending
  screenT: 0,
  time: 0,
  titleSel: 0,
  help: null,
  paused: false,
  pauseSel: 0,
  fade: { v: 1, phase: 'in', next: null },
  mode: 'menu',
  player: null,
  boss: null,
  stats: null,
  dialogue: null,
  menu: { mode: 'main', sel: 0 },
  aim: null,
  attack: null,
  attackCounters: { 1: 0, 2: 0, 3: 0 },
  attackName: '',
  spareAnnounced: false,
  mapping: null,
  floaters: [],
  sparks: [],
  slash: null,
  bossHit: 0,
  phaseFlash: 0,
  shake: 0,
  hurtFlash: 0,
  turnToast: null,
  quipLast: {},
  gameover: null,
  ending: null,
};

let layout = null;
let dpr = 1;
let cssW = 1280;
let cssH = 720;
let clickables = [];
let pointerPos = { x: -1, y: -1 };

const input = {
  keys: new Set(),
  dpad: { up: false, down: false, left: false, right: false },
  held: new Map(),
  touchMode: false,
  flashA: 0,
  flashB: 0,
};

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function pickLine(list, key) {
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && G.quipLast[key] === i) i = (i + 1) % list.length;
  G.quipLast[key] = i;
  return list[i];
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function getFoundEndings() {
  try {
    const v = JSON.parse(localStorage.getItem(ENDING_SAVE_KEY) || '[]');
    return new Set(Array.isArray(v) ? v : []);
  } catch { return new Set(); }
}

function saveEnding(kind) {
  try {
    const set = getFoundEndings();
    set.add(kind);
    localStorage.setItem(ENDING_SAVE_KEY, JSON.stringify([...set]));
  } catch { /* storage unavailable */ }
}

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

function setFont(size, weight, family) {
  if (family === 'press') ctx.font = `${size}px ${F.press}`;
  else if (family === 'vt') ctx.font = `${size}px ${F.vt}`;
  else ctx.font = `${weight || 600} ${size}px ${F.pix}`;
}

function wrapText(text, maxW, font) {
  ctx.save();
  ctx.font = font;
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  ctx.restore();
  return out;
}

function truncate(str, maxW, font) {
  ctx.save();
  ctx.font = font;
  if (ctx.measureText(str).width <= maxW) { ctx.restore(); return str; }
  let s = str;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  ctx.restore();
  return s + '…';
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

function computeLayout(W, H, portrait, touchMode) {
  const L = { W, H, portrait, touchMode };
  if (!portrait) {
    L.panel = { x: 70, y: 458, w: 1140, h: 244 };
    L.stage = { x: 0, y: 0, w: W, h: 464 };
    L.grid = { x: 114, y: 476, w: 168, h: 86, gapX: 10, gapY: 10 };
    L.desc = { x: 488, y: 474, w: touchMode ? 548 : 688, h: 208 };
    L.dialogue = { x: 122, y: 58, maxW: touchMode ? 926 : 1000, lineH: 38, font: 30 };
    L.attackBox = { x: 390, y: 484, w: 500, h: 202 };
    L.aim = { x: 350, y: 548, w: 580, h: 46 };
    L.heartUnit = 2.05;
    L.moveSpeed = 248;
    L.soulPad = 13;
    L.hitR = 7.6;
    L.touch = {
      dpad: { cx: 188, cy: 600, R: 64, off: 41, padR: 25 },
      a: { cx: 1160, cy: 628, r: 40 },
      b: { cx: 1080, cy: 668, r: 26 },
    };
  } else {
    const band = touchMode ? 230 : 16;
    const gameBottom = H - band - 12;
    const panelY = Math.max(150, gameBottom - 470);
    L.panel = { x: 24, y: panelY, w: 672, h: 470 };
    L.stage = { x: 0, y: 0, w: W, h: panelY + 8 };
    L.grid = { x: 44, y: panelY + 20, w: 306, h: 92, gapX: 16, gapY: 10 };
    L.desc = { x: 44, y: panelY + 232, w: 632, h: 216 };
    L.dialogue = { x: 54, y: 60, maxW: 612, lineH: 40, font: 30 };
    L.attackBox = { x: 60, y: panelY + 16, w: 600, h: 338 };
    L.aim = { x: 60, y: panelY + 120, w: 600, h: 52 };
    L.heartUnit = 2.65;
    L.moveSpeed = 268;
    L.soulPad = 16;
    L.hitR = 8.8;
    L.touch = {
      dpad: { cx: 132, cy: H - 112, R: 84, off: 52, padR: 34 },
      a: { cx: 594, cy: H - 114, r: 50 },
      b: { cx: 478, cy: H - 128, r: 36 },
    };
  }
  return L;
}

function resize() {
  cssW = Math.max(280, window.innerWidth || 1280);
  cssH = Math.max(320, window.innerHeight || 720);
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const portrait = cssH > cssW * 1.05;
  let W, H, cw, ch;
  if (portrait) {
    W = 720;
    H = clamp(Math.round((W * cssH) / cssW), 900, 1900);
    const s = Math.min(cssW / W, cssH / H);
    cw = Math.round(W * s);
    ch = Math.round(H * s);
  } else {
    W = 1280;
    H = 720;
    const s = Math.min(cssW / W, cssH / H);
    cw = Math.round(W * s);
    ch = Math.round(H * s);
  }
  layout = computeLayout(W, H, portrait, input.touchMode);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  if (G.dialogue) {
    prepareDialogueLine(false);
    G.dialogue.chars = Math.min(G.dialogue.chars, G.dialogue.total);
  }
  if (G.attack) {
    // Keep the SOUL inside the (possibly moved) battle box after a rotation.
    G.player.x = clamp(G.player.x, G.attack.box.x + 14, G.attack.box.x + G.attack.box.w - 14);
    G.player.y = clamp(G.player.y, G.attack.box.y + 14, G.attack.box.y + G.attack.box.h - 14);
  }
}

function toVirtual(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / Math.max(1, r.width)) * layout.W,
    y: ((e.clientY - r.top) / Math.max(1, r.height)) * layout.H,
  };
}

/* ------------------------------------------------------------------ */
/* State helpers                                                       */
/* ------------------------------------------------------------------ */

function phaseForHp(hp) {
  if (hp <= BOSS.phase3At) return 3;
  if (hp <= BOSS.phase2At) return 2;
  return 1;
}

function spareReady() {
  return G.boss && G.boss.phase >= 3 && G.stats.understanding >= 2;
}

function trackForPhase() {
  return ['battle1', 'battle2', 'battle3'][Math.max(0, G.boss.phase - 1)];
}

function musicForScreen() {
  if (G.screen === 'title') return 'title';
  if (G.screen === 'ending') return 'ending';
  if (G.screen === 'gameover') return 'none';
  return G.boss ? trackForPhase() : 'title';
}

function resetFight() {
  G.player = {
    hp: 72, maxHp: 72,
    items: ITEMS.map((it) => ({ ...it })),
    x: 0, y: 0,
    invuln: 0,
  };
  G.boss = {
    hp: BOSS.maxHp, maxHp: BOSS.maxHp, display: BOSS.maxHp, ghost: BOSS.maxHp, ghostDelay: 0,
    phase: 1, hitFlash: 0,
  };
  G.stats = {
    understanding: 0, actsUsed: new Set(), turns: 0, time: 0, damageTaken: 0, hits: 0,
    hitsTaken: 0, itemsUsed: 0, totalDamage: 0, misses: 0,
  };
  G.attackCounters = { 1: 0, 2: 0, 3: 0 };
  G.attackName = '';
  G.spareAnnounced = false;
  G.mapping = null;
  G.floaters = [];
  G.sparks = [];
  G.slash = null;
  G.bossHit = 0;
  G.phaseFlash = 0;
  G.shake = 0;
  G.hurtFlash = 0;
  G.turnToast = null;
  G.quipLast = {};
  G.dialogue = null;
  G.aim = null;
  G.attack = null;
  G.menu = { mode: 'main', sel: 0 };
  G.paused = false;
  G.gameover = null;
  G.ending = null;
  G.help = null;
}

function fadeTo(next) {
  if (G.fade.phase !== 'none') return;
  G.fade.phase = 'out';
  G.fade.next = next;
  releaseTouch();
  input.keys.clear();
}

function updateFade(dt) {
  const f = G.fade;
  if (f.phase === 'out') {
    f.v = Math.min(1, f.v + dt * 4.2);
    if (f.v >= 1) {
      const next = f.next;
      f.next = null;
      f.phase = 'in';
      if (next) next();
    }
  } else if (f.phase === 'in') {
    f.v = Math.max(0, f.v - dt * 3.4);
    if (f.v <= 0) { f.v = 0; f.phase = 'none'; }
  }
}

/* ------------------------------------------------------------------ */
/* Clickable registry                                                  */
/* ------------------------------------------------------------------ */

function addClick(x, y, w, h, onClick, extra = {}) {
  clickables.push({ x, y, w, h, onClick, ...extra });
}

function hitClickable(p) {
  for (let i = clickables.length - 1; i >= 0; i--) {
    const c = clickables[i];
    if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) return c;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Dialogue engine                                                     */
/* ------------------------------------------------------------------ */

function startDialogue(lines, onDone) {
  const ls = lines.map((l) => {
    if (typeof l === 'string') return l.startsWith('*') ? { who: '', text: l } : nyx(l);
    return { ...l };
  });
  G.mode = 'dialogue';
  G.aim = null;
  G.dialogue = { lines: ls, idx: 0, chars: 0, total: 0, onDone };
  prepareDialogueLine(true);
  releaseTouch();
}

function prepareDialogueLine(resetChars = true) {
  const d = G.dialogue;
  if (!d) return;
  const l = d.lines[d.idx];
  const font = `600 ${layout.dialogue.font}px ${F.pix}`;
  l._lines = wrapText(l.text, layout.dialogue.maxW, font);
  d.total = l._lines.reduce((n, line) => n + line.length, 0);
  if (resetChars) d.chars = 0;
}

function advanceDialogue() {
  const d = G.dialogue;
  if (!d) return;
  audio.init();
  if (d.chars < d.total) { d.chars = d.total; return; }
  if (d.idx < d.lines.length - 1) {
    d.idx++;
    prepareDialogueLine(true);
    audio.sfx('page');
    return;
  }
  const cb = d.onDone;
  G.dialogue = null;
  if (cb) cb();
}

function updateDialogue(dt) {
  const d = G.dialogue;
  if (!d || d.chars >= d.total) return;
  const prev = Math.floor(d.chars);
  d.chars = Math.min(d.total, d.chars + dt * 58);
  const nowFloor = Math.floor(d.chars);
  if (nowFloor > prev && nowFloor % 3 === 0) {
    const who = d.lines[d.idx].who;
    if (who === 'nyx') audio.sfx('blipLow');
    else if (who === 'wren') audio.sfx('blip');
  }
}

/* ------------------------------------------------------------------ */
/* Menu model                                                          */
/* ------------------------------------------------------------------ */

function getEntries(mode = G.menu.mode) {
  const und = G.stats.understanding;
  if (mode === 'main') {
    return [
      {
        id: 'fight', label: 'FIGHT', sub: 'Strike', icon: 'fight', color: '#ff927b',
        desc: 'Stop the meter at the center to land a critical blow. Every hit writes you further into this story.',
      },
      {
        id: 'act', label: 'ACT', sub: 'Reach out', icon: 'act', color: '#7fe4ff',
        desc: 'Check, joke, listen, or remember. Understanding NYX is the key to a gentler ending.',
      },
      {
        id: 'item', label: 'ITEM', sub: 'Heal up', icon: 'item', color: '#8ff0b0',
        desc: 'Use something from your pocket to restore HP. Catching your breath takes your turn.',
      },
      {
        id: 'mercy', label: 'MERCY', sub: spareReady() ? 'Spare ready' : 'Spare / Flee', icon: 'mercy', color: '#ffe36b',
        desc: spareReady()
          ? 'NYX is ready to be spared. Offer mercy and end the fight without another blow.'
          : 'NYX is not ready to stop fighting yet. Keep going together... or peek inside if you are curious.',
      },
    ];
  }
  if (mode === 'act') {
    return ACTS.map((a) => {
      const locked = a.id === 'remember' && G.boss.phase < 2;
      const used = a.id !== 'check' && G.stats.actsUsed.has(a.id);
      const disabled = locked || used;
      let desc = a.desc;
      if (locked) desc = 'You do not yet know the name behind the mask. Reach the final phase to remember it.';
      if (used) desc = 'You already tried this. The moment has passed, but its mark on NYX remains.';
      const colors = { check: '#9fd8ff', joke: '#ffd36b', listen: '#b8a4ff', remember: '#ff9ecb' };
      const subs = { check: 'Look closer', joke: 'Try a laugh', listen: 'Hear them out', remember: 'Say their name' };
      return {
        id: a.id, label: a.name, sub: locked ? 'Still locked' : used ? 'Already done' : subs[a.id],
        icon: a.id, color: colors[a.id], disabled, badge: used ? 'DONE' : locked ? 'LOCKED' : null, desc,
      };
    });
  }
  if (mode === 'item') {
    return G.player.items.map((it) => ({
      id: it.id, label: it.name, sub: `Heals ${it.heal} HP`, icon: 'item',
      color: it.count > 0 ? '#8ff0b0' : 'rgba(255,255,255,0.4)', disabled: it.count <= 0,
      badge: `×${it.count}`, desc: it.count > 0 ? it.desc : 'You are all out of these.',
    }));
  }
  // mercy
  const ready = spareReady();
  return [
    {
      id: 'spare', label: 'SPARE', sub: ready ? 'Offer mercy' : 'Not ready', icon: 'spare', color: '#ffe36b',
      disabled: !ready, badge: ready ? null : 'LOCKED',
      desc: ready
        ? (und >= 3
          ? 'NYX is ready. Offer mercy, and write an ending where nobody has to fall.'
          : 'NYX is ready to be spared. Part of their story is still hidden... yet this ending is yours to give.')
        : 'NYX is not ready to stop fighting yet. Use ACT to understand them, and reach the final phase.',
    },
    {
      id: 'flee', label: 'FLEE', sub: 'Leave?', icon: 'flee', color: '#c7b3ff', disabled: false,
      desc: 'Try to leave the Archive. Something tells you it will not work.',
    },
  ];
}

function firstEnabled(entries) {
  const i = entries.findIndex((e) => !e.disabled);
  return i < 0 ? 0 : i;
}

function setMenuMode(mode) {
  G.menu.mode = mode;
  G.menu.sel = firstEnabled(getEntries(mode));
}

function moveMenu(dx, dy) {
  const entries = getEntries();
  const rows = entries.length > 2 ? 2 : 1;
  const sel = clamp(G.menu.sel, 0, entries.length - 1);
  const col = sel % 2;
  const row = Math.floor(sel / 2);
  const ok = (c, r) => {
    const i = r * 2 + c;
    return i < entries.length && !entries[i].disabled ? i : -1;
  };
  let target = -1;
  if (dx) {
    const nc = (col + dx + 2) % 2;
    target = ok(nc, row);
    if (target < 0 && rows > 1) target = ok(nc, row === 0 ? 1 : 0);
  } else if (dy && rows > 1) {
    const nr = (row + dy + 2) % 2;
    target = ok(col, nr);
    if (target < 0) target = ok(col === 0 ? 1 : 0, nr);
  }
  if (target >= 0 && target !== sel) {
    G.menu.sel = target;
    audio.sfx('select');
  }
}

function confirmMenu() {
  const entries = getEntries();
  const e = entries[G.menu.sel];
  if (!e || e.disabled) { audio.sfx('cancel'); return; }
  if (G.menu.mode === 'main') {
    if (e.id === 'fight') { audio.sfx('confirm'); doFight(); }
    else if (e.id === 'act') { audio.sfx('confirm'); setMenuMode('act'); }
    else if (e.id === 'item') { audio.sfx('confirm'); setMenuMode('item'); }
    else if (e.id === 'mercy') { audio.sfx('confirm'); setMenuMode('mercy'); }
    return;
  }
  audio.sfx('confirm');
  if (G.menu.mode === 'act') executeAct(e.id);
  else if (G.menu.mode === 'item') {
    const idx = G.player.items.findIndex((it) => it.id === e.id);
    if (idx >= 0) executeItem(idx);
  } else if (G.menu.mode === 'mercy') {
    if (e.id === 'spare') executeSpare();
    else executeFlee();
  }
}

function cancelMenu() {
  if (G.menu.mode !== 'main') {
    audio.sfx('cancel');
    const back = { act: 1, item: 2, mercy: 3 }[G.menu.mode] || 0;
    G.menu.mode = 'main';
    G.menu.sel = back;
  } else {
    togglePause();
  }
}

function onMenuButtonClick(i) {
  const entries = getEntries();
  const e = entries[i];
  if (!e) return;
  if (e.disabled) { audio.sfx('cancel'); return; }
  if (G.menu.sel === i) { confirmMenu(); return; }
  G.menu.sel = i;
  audio.sfx('select');
}

/* ------------------------------------------------------------------ */
/* Player actions + battle flow                                        */
/* ------------------------------------------------------------------ */

function doFight() {
  G.mode = 'aim';
  G.aim = { t: 0, pos: 0, dir: 1, speed: 1.55, result: null, resultT: 0 };
  G.turnToast = null;
  releaseTouch();
}

function resolveAim() {
  const a = G.aim;
  if (!a || a.result) return;
  const acc = clamp(1 - Math.abs(a.pos - 0.5) * 2, 0, 1);
  const crit = acc >= 0.93;
  const dmg = Math.max(5, Math.round(12 + Math.pow(acc, 1.15) * 33 + rand(-2, 2)));
  a.result = { acc, dmg, crit };
  a.resultT = 0;
  G.slash = { t: 0, dur: 0.5, crit };
  damageBoss(dmg, crit);
}

function aimConfirm() {
  const a = G.aim;
  if (!a || a.result) return;
  resolveAim();
}

function cancelAim() {
  const a = G.aim;
  if (!a || a.result) return;
  G.aim = null;
  G.mode = 'menu';
  G.menu = { mode: 'main', sel: 0 };
  audio.sfx('cancel');
}

function updateAim(dt) {
  const a = G.aim;
  if (!a) return;
  a.t += dt;
  if (!a.result) {
    a.pos += a.dir * a.speed * dt;
    if (a.pos >= 1) { a.pos = 2 - a.pos; a.dir = -1; }
    else if (a.pos <= 0) { a.pos = -a.pos; a.dir = 1; }
  } else {
    a.resultT += dt;
    if (a.resultT >= 1.08) {
      const res = a.result;
      G.aim = null;
      afterFight(res);
    }
  }
}

function damageBoss(dmg, crit) {
  const b = G.boss;
  b.hp = Math.max(0, b.hp - dmg);
  b.ghostDelay = 0.55;
  b.hitFlash = 1;
  G.bossHit = 1;
  G.shake = Math.max(G.shake, crit ? 22 : 13);
  const m = G.mapping;
  const fx = m ? m.fx : layout.W / 2;
  const fy = m ? m.fy : 180;
  const k = m ? m.k : 1;
  addFloater({
    text: String(dmg), sub: crit ? 'CRITICAL' : 'HIT', x: fx + rand(-10, 10), y: fy - 6,
    vy: -46, dur: 1.18, size: (crit ? 44 : 36) * Math.max(0.85, k), color: crit ? '#ffe36b' : '#fff8e7',
    subColor: crit ? '#ffd36b' : '#cfc4e8',
  });
  spawnSparks(fx, fy, crit ? '#ffe36b' : '#fff8e7', crit ? 22 : 13, k);
  G.stats.totalDamage += dmg;
  audio.sfx(crit ? 'crit' : 'slash');
  audio.sfx('bossHit');
}

function afterFight(res) {
  G.slash = null;
  if (G.boss.hp <= 0) { killSequence(); return; }
  const newPhase = phaseForHp(G.boss.hp);
  const lines = [];
  if (newPhase > G.boss.phase) {
    G.boss.phase = newPhase;
    G.phaseFlash = 1;
    G.shake = Math.max(G.shake, 22);
    audio.sfx('phase');
    audio.setTrack(trackForPhase());
    lines.push(...PHASE_LINES[newPhase].map((l) => ({ ...l })));
    if (newPhase === 3) {
      if (spareReady()) {
        lines.push({ ...PHASE_HINT_READY });
        G.spareAnnounced = true;
      } else {
        lines.push({ ...PHASE_HINT_LOCKED });
      }
    }
  } else {
    const phase = G.boss.phase;
    lines.push(nyx(pickLine(ACTION_QUIPS.fight[phase], `fight-${phase}`)));
  }
  startDialogue(lines, () => startAttack());
}

function executeAct(id) {
  const phase = G.boss.phase;
  let lines = [];
  if (id === 'check') {
    lines = [...CHECK_TEXT.map((l) => ({ ...l })), nyx(pickLine(ACTION_QUIPS.check[phase], `check-${phase}`))];
  } else {
    if (G.stats.actsUsed.has(id) || id === 'remember' && phase < 2) return;
    const wasReady = spareReady();
    G.stats.actsUsed.add(id);
    G.stats.understanding++;
    lines = ACT_TEXT[id][phase].map((l) => ({ ...l }));
    if (!wasReady && spareReady()) {
      lines.push({ ...SPARE_NOW_READY });
      G.spareAnnounced = true;
      audio.sfx('spare');
    }
  }
  startDialogue(lines, () => startAttack());
}

function executeItem(idx) {
  const it = G.player.items[idx];
  if (!it || it.count <= 0) return;
  const phase = G.boss.phase;
  it.count--;
  G.stats.itemsUsed++;
  const before = G.player.hp;
  G.player.hp = Math.min(G.player.maxHp, G.player.hp + it.heal);
  const healed = G.player.hp - before;
  audio.sfx('heal');
  linesUseItem(healed, it, phase);
}

function linesUseItem(healed, it, phase) {
  const msg = healed > 0
    ? `You used the ${it.name}. Recovered ${healed} HP.`
    : `You used the ${it.name}. You were already at full HP.`;
  startDialogue([nar(msg), nyx(pickLine(ACTION_QUIPS.item[phase], `item-${phase}`))], () => startAttack());
}

function executeFlee() {
  startDialogue(FLEE_TEXT.map((l) => ({ ...l })), () => startAttack());
  audio.sfx('escape');
}

function executeSpare() {
  if (!spareReady()) return;
  const isTrue = G.stats.understanding >= 3;
  const lines = [...SPARE_LINES, ...(isTrue ? SPARE_TRUE_LINES : SPARE_TRUE_PARTIAL)].map((l) => ({ ...l }));
  audio.sfx('spare');
  startDialogue(lines, () => fadeTo(() => showEnding(isTrue ? 'true' : 'spare')));
}

function startAttack() {
  const phase = G.boss.phase;
  const arr = PATTERNS_BY_PHASE[phase];
  const kind = arr[G.attackCounters[phase] % arr.length];
  G.attackCounters[phase]++;
  const box = { ...layout.attackBox };
  const p = G.player;
  p.x = box.x + box.w / 2;
  p.y = box.y + box.h / 2;
  p.invuln = 0.4;
  G.attack = createAttack(kind, box, { phase, player: p });
  G.attackName = ATTACK_NAMES[kind] || '???';
  G.mode = 'attack';
  G.turnToast = null;
  releaseTouch();
  input.keys.clear();
  audio.sfx('page');
}

function endAttack() {
  G.attack = null;
  G.stats.turns++;
  G.mode = 'menu';
  G.menu = { mode: 'main', sel: 0 };
  G.turnToast = { t: 0 };
  audio.setTrack(trackForPhase());
  releaseTouch();
  input.keys.clear();
}

function killSequence() {
  G.boss.hp = 0;
  G.phaseFlash = 1;
  G.shake = 28;
  audio.setTrack('none');
  audio.sfx('phase');
  startDialogue(KILL_LINES.map((l) => ({ ...l })), () => fadeTo(() => showEnding('kill')));
}

function showEnding(kind) {
  G.screen = 'ending';
  G.screenT = 0;
  G.ending = { kind, t: 0, sel: 0 };
  G.paused = false;
  G.dialogue = null;
  G.attack = null;
  G.aim = null;
  G.turnToast = null;
  G.shake = 0;
  audio.setTrack('ending');
  if (kind !== 'kill') audio.sfx('victory');
  saveEnding(kind);
  releaseTouch();
  input.keys.clear();
}

function enterGameOver() {
  G.attack = null;
  G.aim = null;
  G.dialogue = null;
  G.mode = 'gameover';
  G.screen = 'gameover';
  G.screenT = 0;
  G.gameover = { t: 0, sel: 0, lowPlayed: false };
  G.paused = false;
  audio.setTrack('none');
  audio.sfx('shatter');
  releaseTouch();
  input.keys.clear();
}

/* ------------------------------------------------------------------ */
/* Screen transitions                                                  */
/* ------------------------------------------------------------------ */

function beginFight({ retry = false } = {}) {
  resetFight();
  G.screen = 'battle';
  G.screenT = 0;
  G.help = null;
  G.mode = 'dialogue';
  audio.setTrack('battle1');
  releaseTouch();
  input.keys.clear();
  startDialogue(retry ? RETRY_INTRO : INTRO, () => {
    G.mode = 'menu';
    G.menu = { mode: 'main', sel: 0 };
    G.turnToast = { t: 0 };
    audio.setTrack(trackForPhase());
  });
}

function startNewGame() {
  if (G.fade.phase !== 'none') return;
  audio.sfx('confirm');
  fadeTo(() => beginFight({ retry: false }));
}

function goTitle() {
  G.screen = 'title';
  G.screenT = 0;
  G.titleSel = 0;
  G.ending = null;
  G.gameover = null;
  G.help = null;
  G.paused = false;
  G.dialogue = null;
  G.attack = null;
  G.aim = null;
  G.attackName = '';
  G.turnToast = null;
  G.shake = 0;
  audio.setTrack('title');
  releaseTouch();
  input.keys.clear();
}

function openHelp() {
  G.help = { backOnly: false };
  audio.sfx('confirm');
  input.keys.clear();
  releaseTouch();
}

function closeHelp() {
  G.help = null;
  audio.sfx('cancel');
}

function toggleMute() {
  audio.init();
  audio.toggleMute();
}

function togglePause() {
  if (G.screen !== 'battle' || G.fade.phase !== 'none') return;
  if (!G.paused) {
    G.paused = true;
    G.pauseSel = 0;
    input.keys.clear();
    releaseTouch();
    audio.sfx('select');
  } else {
    G.paused = false;
    input.keys.clear();
    releaseTouch();
    audio.sfx('cancel');
  }
}

function pauseEntries() {
  return [
    { label: 'RESUME', action: () => togglePause() },
    { label: 'RESTART FIGHT', action: () => { G.paused = false; fadeTo(() => beginFight({ retry: true })); } },
    { label: `SOUND: ${audio.muted ? 'OFF' : 'ON'}`, action: () => { toggleMute(); } },
    { label: 'QUIT TO TITLE', action: () => { G.paused = false; fadeTo(goTitle); } },
  ];
}

function pauseActivate(i) {
  const entries = pauseEntries();
  if (!entries[i]) return;
  G.pauseSel = i;
  audio.sfx('confirm');
  entries[i].action();
}

/* ------------------------------------------------------------------ */
/* Input helpers                                                       */
/* ------------------------------------------------------------------ */

function isConfirm(code) {
  return code === 'KeyZ' || code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
}
function isCancel(code) {
  return code === 'KeyX' || code === 'Backspace';
}
function navDir(code) {
  switch (code) {
    case 'ArrowUp': case 'KeyW': return { x: 0, y: -1 };
    case 'ArrowDown': case 'KeyS': return { x: 0, y: 1 };
    case 'ArrowLeft': case 'KeyA': return { x: -1, y: 0 };
    case 'ArrowRight': case 'KeyD': return { x: 1, y: 0 };
    default: return null;
  }
}
const MOVE_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

function axisX() {
  const k = input.keys;
  const right = k.has('ArrowRight') || k.has('KeyD') || input.dpad.right;
  const left = k.has('ArrowLeft') || k.has('KeyA') || input.dpad.left;
  return (right ? 1 : 0) - (left ? 1 : 0);
}
function axisY() {
  const k = input.keys;
  const down = k.has('ArrowDown') || k.has('KeyS') || input.dpad.down;
  const up = k.has('ArrowUp') || k.has('KeyW') || input.dpad.up;
  return (down ? 1 : 0) - (up ? 1 : 0);
}

function releaseTouch() {
  input.held.clear();
  input.dpad = { up: false, down: false, left: false, right: false };
}

function recomputeDpad() {
  const d = { up: false, down: false, left: false, right: false };
  for (const h of input.held.values()) {
    if (h.type === 'dpad' && h.dir) d[h.dir] = true;
  }
  input.dpad = d;
}

function dpadDirAt(p) {
  const d = layout.touch.dpad;
  const centers = {
    up: [d.cx, d.cy - d.off], down: [d.cx, d.cy + d.off],
    left: [d.cx - d.off, d.cy], right: [d.cx + d.off, d.cy],
  };
  let best = null;
  let bestD = Infinity;
  for (const key of Object.keys(centers)) {
    const [cx, cy] = centers[key];
    const dist = Math.hypot(p.x - cx, p.y - cy);
    if (dist < d.padR + 14 && dist < bestD) { best = key; bestD = dist; }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */

function titleKey(code) {
  const dir = navDir(code);
  if (dir) {
    const d = dir.y || dir.x;
    G.titleSel = (G.titleSel + d + 3) % 3;
    audio.sfx('select');
    return;
  }
  if (isConfirm(code)) activateTitle(G.titleSel);
}

function activateTitle(i) {
  G.titleSel = i;
  if (i === 0) startNewGame();
  else if (i === 1) openHelp();
  else if (i === 2) { audio.sfx('confirm'); toggleMute(); }
}

function handlePauseKey(code) {
  const dir = navDir(code);
  if (dir) {
    const d = dir.y || dir.x;
    if (d) {
      G.pauseSel = (G.pauseSel + d + 4) % 4;
      audio.sfx('select');
    }
    return;
  }
  if (isConfirm(code)) pauseActivate(G.pauseSel);
  else if (isCancel(code) || code === 'Escape' || code === 'KeyP') togglePause();
}

function gameoverEntries() {
  return [
    { label: 'TRY AGAIN', action: () => { if (G.fade.phase === 'none') fadeTo(() => beginFight({ retry: true })); } },
    { label: 'TITLE', action: () => { if (G.fade.phase === 'none') fadeTo(goTitle); } },
  ];
}

function gameoverActivate(i) {
  const e = gameoverEntries()[i];
  if (!e || !G.gameover || G.gameover.t < 1.6) return;
  G.gameover.sel = i;
  audio.sfx('confirm');
  e.action();
}

function gameoverKey(code) {
  if (!G.gameover) return;
  const dir = navDir(code);
  if (dir) {
    if (G.gameover.t >= 1.6 && (dir.x || dir.y)) {
      G.gameover.sel = 1 - G.gameover.sel;
      audio.sfx('select');
    }
    return;
  }
  if (isConfirm(code)) gameoverActivate(G.gameover.sel);
}

function endingEntries() {
  return [
    { label: 'PLAY AGAIN', action: () => { if (G.fade.phase === 'none') fadeTo(() => beginFight({ retry: false })); } },
    { label: 'TITLE', action: () => { if (G.fade.phase === 'none') fadeTo(goTitle); } },
  ];
}

function endingActivate(i) {
  const e = endingEntries()[i];
  if (!e || !G.ending) return;
  G.ending.sel = i;
  audio.sfx('confirm');
  e.action();
}

function endingKey(code) {
  if (!G.ending) return;
  const dir = navDir(code);
  if (dir) {
    if (dir.x || dir.y) {
      G.ending.sel = 1 - G.ending.sel;
      audio.sfx('select');
    }
    return;
  }
  if (isConfirm(code)) endingActivate(G.ending.sel);
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace'].includes(code)) e.preventDefault();
  audio.init();
  if (code === 'KeyM') {
    if (!e.repeat) toggleMute();
    return;
  }
  if (e.repeat) return;
  if (G.fade.phase !== 'none') return;

  if (G.help) {
    if (isConfirm(code) || isCancel(code) || code === 'Escape' || code === 'Space' || code === 'Enter') closeHelp();
    return;
  }
  if (G.paused) { handlePauseKey(code); return; }

  if (code === 'Escape' || code === 'KeyP') { togglePause(); return; }

  if (G.screen === 'title') { titleKey(code); return; }
  if (G.screen === 'gameover') { gameoverKey(code); return; }
  if (G.screen === 'ending') { endingKey(code); return; }

  if (MOVE_CODES.has(code)) input.keys.add(code);

  if (G.screen !== 'battle') return;
  if (G.mode === 'dialogue') {
    if (isConfirm(code)) advanceDialogue();
  } else if (G.mode === 'menu') {
    if (isConfirm(code)) confirmMenu();
    else if (isCancel(code)) cancelMenu();
    else {
      const dir = navDir(code);
      if (dir) moveMenu(dir.x, dir.y);
    }
  } else if (G.mode === 'aim') {
    if (isConfirm(code)) aimConfirm();
    else if (isCancel(code)) cancelAim();
  }
});

window.addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  input.keys.clear();
  releaseTouch();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    input.keys.clear();
    releaseTouch();
  }
});

/* ------------------------------------------------------------------ */
/* Pointer / touch                                                     */
/* ------------------------------------------------------------------ */

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.init();
  if (e.pointerType === 'touch' && !input.touchMode) {
    input.touchMode = true;
    resize();
  }
  if (G.fade.phase !== 'none') return;
  const p = toVirtual(e);

  if (!G.help && !G.paused && G.screen === 'battle' && G.mode === 'attack' && input.touchMode) {
    const dir = dpadDirAt(p);
    if (dir) {
      input.held.set(e.pointerId, { type: 'dpad', dir });
      recomputeDpad();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      return;
    }
  }
  const c = hitClickable(p);
  if (c) {
    c.onClick();
    return;
  }
  // In an attack, touching inside the battle box does nothing (movement is the D-pad).
});

canvas.addEventListener('pointermove', (e) => {
  if (input.held.has(e.pointerId)) {
    const h = input.held.get(e.pointerId);
    const p = toVirtual(e);
    if (h.type === 'dpad') {
      h.dir = dpadDirAt(p);
      recomputeDpad();
    }
    return;
  }
  pointerPos = toVirtual(e);
  if (e.pointerType !== 'touch') {
    const c = hitClickable(pointerPos);
    canvas.style.cursor = c ? 'pointer' : 'default';
  }
});

function endPointer(e) {
  if (input.held.has(e.pointerId)) {
    input.held.delete(e.pointerId);
    recomputeDpad();
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType !== 'touch' && !input.held.size) {
    pointerPos = { x: -1, y: -1 };
    canvas.style.cursor = 'default';
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

/* ------------------------------------------------------------------ */
/* Tiny effect systems                                                 */
/* ------------------------------------------------------------------ */

function addFloater(o) {
  G.floaters.push({
    t: 0, dur: 1, vy: -44, size: 30, color: '#fff8e7', sub: '', subColor: '#cfc4e8',
    family: 'press', ...o,
  });
}

function spawnSparks(x, y, color, count = 12, k = 1) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(70, 260) * k;
    G.sparks.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, t: 0, dur: rand(0.35, 0.75),
      size: rand(2.5, 6) * k, color, rot: Math.random() * 6, vr: rand(-8, 8),
    });
  }
}

function updateEffects(dt) {
  if (G.slash) {
    G.slash.t += dt;
    if (G.slash.t >= G.slash.dur) G.slash = null;
  }
  for (const f of G.floaters) {
    f.t += dt;
    f.y += f.vy * dt;
    f.vy *= Math.pow(0.1, dt);
  }
  G.floaters = G.floaters.filter((f) => f.t < f.dur);
  for (const s of G.sparks) {
    s.t += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 240 * dt;
    s.vx *= Math.pow(0.12, dt);
    s.rot += s.vr * dt;
  }
  G.sparks = G.sparks.filter((s) => s.t < s.dur);
  if (G.turnToast) {
    G.turnToast.t += dt;
    if (G.turnToast.t > 1.25) G.turnToast = null;
  }
  if (G.boss) {
    G.bossHit = Math.max(0, G.bossHit - dt * 2.8);
    G.phaseFlash = Math.max(0, G.phaseFlash - dt * 2.6);
    G.boss.hitFlash = Math.max(0, G.boss.hitFlash - dt * 3.4);
  }
  G.hurtFlash = Math.max(0, G.hurtFlash - dt * 2.4);
  G.shake = Math.max(0, G.shake - dt * (26 + G.shake * 2.2));
  if (G.shake < 0.25) G.shake = 0;
  input.flashA = Math.max(0, input.flashA - dt * 5);
  input.flashB = Math.max(0, input.flashB - dt * 5);
}

/* ------------------------------------------------------------------ */
/* Battle update                                                       */
/* ------------------------------------------------------------------ */

function updateBattle(dt) {
  G.stats.time += dt;
  updateEffects(dt);

  const b = G.boss;
  b.display += (b.hp - b.display) * Math.min(1, dt * 11);
  if (b.display < b.hp) b.display = b.hp;
  if (b.ghostDelay > 0) b.ghostDelay -= dt;
  else if (b.ghost > b.hp) b.ghost = Math.max(b.hp, b.ghost - dt * 58);
  if (b.ghost < b.hp) b.ghost = b.hp;

  if (G.player.invuln > 0) G.player.invuln = Math.max(0, G.player.invuln - dt);

  if (G.mode === 'dialogue') updateDialogue(dt);
  else if (G.mode === 'aim') updateAim(dt);
  else if (G.mode === 'attack') updateAttack(dt);
}

function hitPlayer() {
  const p = G.player;
  const phase = G.boss.phase;
  const dmg = phase === 1 ? 5 : phase === 2 ? 6 : 7;
  p.hp = Math.max(0, p.hp - dmg);
  G.stats.damageTaken += dmg;
  G.stats.hitsTaken++;
  p.invuln = 1.05;
  G.shake = Math.max(G.shake, 16);
  G.hurtFlash = 1;
  if (G.attack) G.attack.absorb(p.x, p.y, 36);
  audio.sfx('hurt');
  addFloater({
    text: `-${dmg}`, x: p.x, y: p.y - 16, vy: -42, dur: 0.95, size: layout.portrait ? 31 : 27,
    color: '#ff6b7a',
  });
  spawnSparks(p.x, p.y, '#ff4d5e', 9, 1);
  if (p.hp <= 0) enterGameOver();
}

function updateAttack(dt) {
  const a = G.attack;
  if (!a) { endAttack(); return; }
  const p = G.player;
  const box = a.box;
  let mx = axisX();
  let my = axisY();
  if (mx && my) { mx *= 0.7071; my *= 0.7071; }
  const speed = layout.moveSpeed;
  const pad = layout.soulPad;
  if (mx) p.x = clamp(p.x + mx * speed * dt, box.x + pad, box.x + box.w - pad);
  if (my) p.y = clamp(p.y + my * speed * dt, box.y + pad, box.y + box.h - pad);

  a.update(dt);
  if (p.invuln <= 0 && a.collides(p.x, p.y, layout.hitR)) {
    hitPlayer();
    if (G.screen !== 'battle') return;
  }
  if (a.done) endAttack();
}

function updateGameOver(dt) {
  if (!G.gameover) return;
  G.gameover.t += dt;
  if (!G.gameover.lowPlayed && G.gameover.t >= 0.55) {
    G.gameover.lowPlayed = true;
    audio.sfx('gameover');
  }
  updateEffects(dt);
}

function update(dt) {
  G.time += dt;
  G.screenT += dt;
  updateFade(dt);
  if (G.help) return;
  if (G.paused) return;
  if (G.screen === 'battle') updateBattle(dt);
  else if (G.screen === 'gameover') updateGameOver(dt);
  else if (G.screen === 'ending' && G.ending) G.ending.t += dt;
}

/* ------------------------------------------------------------------ */
/* Title screen                                                        */
/* ------------------------------------------------------------------ */

function titleDefs() {
  return [
    { label: 'BEGIN', sub: 'Face the Keeper of the Final Draft', icon: 'heart', color: '#ffd36b' },
    { label: 'HOW TO PLAY', sub: 'Controls, rules & touch guide', icon: 'check', color: '#7fe4ff' },
    { label: `SOUND: ${audio.muted ? 'OFF' : 'ON'}`, sub: 'Toggle music & sound effects', icon: audio.muted ? 'mute' : 'sound', color: '#c7b3ff' },
  ];
}

function drawEndingsFound(ctx, x, y, alignCenter, portrait) {
  const found = getFoundEndings();
  const items = [['true', 'TRUE'], ['spare', 'SPARE'], ['kill', 'NEUTRAL']];
  ctx.save();
  ctx.textBaseline = 'middle';
  setFont(9, 400, 'press');
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
  const label = 'ENDINGS FOUND';
  const lw = ctx.measureText(label).width;
  setFont(20, 600, 'pix');
  let total = lw + 18;
  const widths = items.map(([, name]) => {
    const w = ctx.measureText(name).width + 30;
    total += w;
    return w;
  });
  let cx = alignCenter ? x - total / 2 : x;
  ctx.textAlign = 'left';
  setFont(9, 400, 'press');
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
  ctx.fillStyle = 'rgba(207,196,232,0.62)';
  ctx.fillText(label, cx, y);
  ctx.letterSpacing = '0px';
  cx += lw + 18;
  items.forEach(([kind, name], i) => {
    const has = found.has(kind);
    ctx.save();
    ctx.globalAlpha = has ? 1 : 0.32;
    ctx.fillStyle = has ? '#ffd36b' : 'rgba(255,248,231,0.6)';
    Art.star(ctx, cx + 7, y, 7, 2.6, 4, Math.PI / 4);
    ctx.fill();
    ctx.restore();
    setFont(portrait ? 20 : 19, 600, 'pix');
    ctx.fillStyle = has ? '#ffe7b0' : 'rgba(255,248,231,0.38)';
    ctx.fillText(name, cx + 20, y + 1);
    cx += widths[i];
  });
  ctx.restore();
}

function drawTitle(ctx) {
  const { W, H, portrait } = layout;
  Art.drawTitleBackdrop(ctx, layout, G.time);

  let cx, top, size, align;
  if (portrait) {
    cx = W / 2;
    top = H > 1250 ? 86 : 38;
    size = 46;
    align = 'center';
  } else {
    cx = 88;
    top = 62;
    size = 64;
    align = 'left';
  }
  const lineY = Art.drawTitleLogo(ctx, cx, top, size, align, G.time, portrait);

  const defs = titleDefs();
  const btnW = portrait ? 500 : 424;
  const btnH = portrait ? 70 : 64;
  const gap = 14;
  const bx = portrait ? (W - btnW) / 2 : 86;
  let by = lineY + (portrait ? 34 : 38);

  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    const r = { x: bx, y: by, w: btnW, h: btnH };
    Art.drawButton(ctx, r, {
      label: d.label, sub: d.sub, icon: d.icon, color: d.color, selected: G.titleSel === i,
      time: G.time, font: 'press', iconSize: portrait ? 32 : 30,
    });
    addClick(r.x, r.y, r.w, r.h, () => { G.titleSel = i; activateTitle(i); });
    by += btnH + gap;
  }

  drawEndingsFound(ctx, portrait ? W / 2 : 88, by + 26, portrait, portrait);

  // Footer hints.
  ctx.save();
  setFont(portrait ? 22 : 23, 400, 'vt');
  ctx.fillStyle = 'rgba(207,196,232,0.55)';
  if (portrait) {
    ctx.textAlign = 'center';
    ctx.fillText(
      input.touchMode ? 'TAP TO CHOOSE   ·   A = CONFIRM   ·   B = BACK' : '↑↓ CHOOSE   ·   Z / ENTER CONFIRM   ·   M MUTE',
      W / 2, H - 26,
    );
  } else {
    ctx.textAlign = 'left';
    ctx.fillText('↑↓ / W S  CHOOSE   ·   Z / ENTER  CONFIRM   ·   M  MUTE', 88, H - 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(207,196,232,0.4)';
    ctx.fillText('AN ORIGINAL FAN TRIBUTE', W - 52, H - 24);
  }
  ctx.restore();

  // Soft pulsing star near the logo on the left.
  ctx.save();
  const pulse = 0.55 + 0.35 * Math.sin(G.time * 2.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff1c9';
  ctx.shadowColor = '#ffd36b';
  ctx.shadowBlur = 18;
  Art.star(ctx, portrait ? W / 2 + size * 2.14 : 88 + size * 4.8, (portrait ? top + 42 + 44 : top + 44 + 32), 12, 3.6, 4, G.time * 0.4);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* How to play                                                         */
/* ------------------------------------------------------------------ */

function drawHelp(ctx) {
  clickables.length = 0;
  const { W, H, portrait } = layout;
  const compact = H < 1080 && portrait;
  const panelW = portrait ? Math.min(W - 36, 684) : 1060;
  const padX = portrait ? 30 : 36;
  const padTop = compact ? 22 : 30;
  const padBottom = compact ? 20 : 26;
  const innerW = panelW - padX * 2 - 16;
  const labelFont = compact ? 9 : 10;
  const textFont = portrait ? (compact ? 20 : 23) : 22;
  const lhText = portrait ? (compact ? 25 : 29) : 28;
  const lhLabel = compact ? 19 : 23;
  const rowGap = portrait ? (compact ? 6 : 10) : 6;
  const colLabelW = 150;
  const labelLH = 24;

  const rows = [];
  for (const [label, text] of HOW_TO) {
    const width = portrait ? innerW : innerW - colLabelW;
    const lines = wrapText(text, width, `600 ${textFont}px ${F.pix}`);
    const h = portrait
      ? lhLabel + lines.length * lhText + rowGap
      : Math.max(labelLH + 12, lines.length * lhText + 8);
    rows.push({ label, lines, h });
  }
  const touchText = 'TOUCH — On a phone or tablet: the D-pad moves, A confirms, B goes back. Buttons and answers can also be tapped directly.';
  const touchLines = wrapText(touchText, innerW, `600 ${textFont - 2}px ${F.pix}`);
  const touchH = touchLines.length * (lhText - 3) + 14;
  const headH = compact ? 86 : (portrait ? 102 : 94);
  const backH = compact ? 48 : 54;
  const contentH = padTop + headH + rows.reduce((s, r) => s + r.h, 0) + 8 + touchH + 12 + backH + padBottom;
  const panelH = Math.min(H - 20, contentH);
  const panel = { x: (W - panelW) / 2, y: (H - panelH) / 2, w: panelW, h: panelH };

  // Dim the title behind the guide.
  ctx.fillStyle = 'rgba(3,3,9,0.8)';
  ctx.fillRect(0, 0, W, H);
  Art.drawPanel(ctx, panel, { accent: '#fff8e7', fill: 'rgba(7,7,19,0.97)' });

  const x = panel.x + padX;
  let y = panel.y + padTop;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  setFont(portrait ? (compact ? 22 : 26) : 26, 400, 'press');
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.fillStyle = '#ffd36b';
  ctx.shadowColor = 'rgba(255,180,80,0.5)';
  ctx.shadowBlur = 14;
  ctx.fillText('HOW TO PLAY', panel.x + panel.w / 2, y);
  ctx.shadowBlur = 0;
  ctx.letterSpacing = '0px';
  y += portrait ? (compact ? 34 : 40) : 38;
  setFont(portrait ? (compact ? 19 : 22) : 22, 600, 'pix');
  ctx.fillStyle = 'rgba(207,196,232,0.82)';
  ctx.fillText('A short guide to surviving the last page.', panel.x + panel.w / 2, y);
  y = panel.y + padTop + headH;

  ctx.textAlign = 'left';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (portrait) {
      setFont(labelFont, 400, 'press');
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
      ctx.fillStyle = ['#ffd36b', '#7fe4ff'][i % 2];
      ctx.fillText(r.label, x, y);
      ctx.letterSpacing = '0px';
      let ty = y + lhLabel;
      setFont(textFont, 600, 'pix');
      ctx.fillStyle = 'rgba(255,248,231,0.9)';
      for (const line of r.lines) { ctx.fillText(line, x, ty); ty += lhText; }
      y += r.h;
    } else {
      setFont(labelFont, 400, 'press');
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
      ctx.fillStyle = ['#ffd36b', '#7fe4ff'][i % 2];
      ctx.fillText(r.label, x, y + (r.h - 14) / 2);
      ctx.letterSpacing = '0px';
      setFont(textFont, 600, 'pix');
      ctx.fillStyle = 'rgba(255,248,231,0.9)';
      let ty = y + 1;
      for (const line of r.lines) { ctx.fillText(line, x + colLabelW, ty); ty += lhText; }
      y += r.h;
    }
    ctx.strokeStyle = 'rgba(255,248,231,0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 3 - rowGap * 0.25);
    ctx.lineTo(panel.x + panel.w - padX, y - 3 - rowGap * 0.25);
    ctx.stroke();
  }

  y += 6;
  setFont(textFont - 2, 600, 'pix');
  ctx.fillStyle = '#c7b3ff';
  for (const line of touchLines) { ctx.fillText(line, x, y); y += lhText - 3; }

  // Back button.
  const bw = portrait ? 230 : 200;
  const bx = panel.x + (panel.w - bw) / 2;
  const by = panel.y + panel.h - padBottom - backH;
  Art.drawButton(ctx, { x: bx, y: by, w: bw, h: backH }, {
    label: 'BACK', color: '#ffd36b', selected: true, time: G.time, font: 'press', center: true,
    fontSize: compact ? 12 : 14,
  });
  addClick(bx, by, bw, backH, closeHelp);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Pause overlay                                                       */
/* ------------------------------------------------------------------ */

function drawPause(ctx) {
  clickables.length = 0;
  const { W, H, portrait } = layout;
  ctx.fillStyle = 'rgba(3,3,9,0.84)';
  ctx.fillRect(0, 0, W, H);
  const entries = pauseEntries();
  const pw = Math.min(W - 40, portrait ? 604 : 560);
  const ph = 128 + entries.length * 62 + 6;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2;
  Art.drawPanel(ctx, { x: px, y: py, w: pw, h: ph }, { accent: '#fff8e7' });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  setFont(portrait ? 28 : 26, 400, 'press');
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = '#ffd36b';
  ctx.shadowColor = 'rgba(255,180,80,0.45)';
  ctx.shadowBlur = 14;
  ctx.fillText('PAUSED', W / 2, py + 26);
  ctx.shadowBlur = 0;
  ctx.letterSpacing = '0px';
  setFont(22, 600, 'pix');
  ctx.fillStyle = 'rgba(207,196,232,0.8)';
  ctx.fillText('The Archive waits.', W / 2, py + 64);
  ctx.restore();

  const bw = pw - 96;
  const bx = px + 48;
  let by = py + 102;
  entries.forEach((e, i) => {
    const r = { x: bx, y: by, w: bw, h: 54 };
    Art.drawButton(ctx, r, {
      label: e.label, selected: G.pauseSel === i, color: '#ffd36b', time: G.time,
      font: 'press', center: true, fontSize: 14,
    });
    addClick(r.x, r.y, r.w, r.h, () => pauseActivate(i));
    by += 62;
  });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(portrait ? 21 : 20, 400, 'vt');
  ctx.fillStyle = 'rgba(207,196,232,0.55)';
  ctx.fillText('↑↓ SELECT  ·  Z CONFIRM  ·  ESC RESUME', W / 2, py + ph - 24);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Battle rendering                                                    */
/* ------------------------------------------------------------------ */

function drawBattle(ctx) {
  const b = G.boss;
  const m = Art.drawBattleBackdrop(ctx, layout, b.phase, G.time);
  G.mapping = m;
  drawStageFX(ctx, m);
  drawHud(ctx);
  if (G.mode === 'dialogue') drawDialogue(ctx);
  else if (G.mode === 'menu') drawMenu(ctx);
  else if (G.mode === 'aim') drawAim(ctx);
  else if (G.mode === 'attack') drawAttackTurn(ctx);
  drawTurnToast(ctx);
  drawSlashFX(ctx, m);
  drawFloaters(ctx);
  drawSparks(ctx);
  drawTouchControls(ctx);
}

function drawStageFX(ctx, m) {
  const stage = layout.stage;
  const k = m.k;
  ctx.save();
  ctx.beginPath();
  ctx.rect(stage.x, stage.y, stage.w, stage.h);
  ctx.clip();

  if (spareReady()) {
    // A warm, patient glow gathers around the Keeper once mercy is possible.
    const pulse = 0.75 + 0.25 * Math.sin(G.time * 2.4);
    const rg = ctx.createRadialGradient(m.fx, m.fy + 50 * k, 20, m.fx, m.fy + 50 * k, 250 * k);
    rg.addColorStop(0, `rgba(255,220,130,${0.18 * pulse})`);
    rg.addColorStop(0.55, `rgba(255,190,96,${0.07 * pulse})`);
    rg.addColorStop(1, 'rgba(255,190,96,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    ctx.fillStyle = '#ffe6a3';
    for (let i = 0; i < 12; i++) {
      const a = G.time * 0.45 + (i / 12) * Math.PI * 2;
      const rx = (120 + (i % 4) * 28) * k;
      const ry = (74 + (i % 3) * 26) * k;
      const px = m.fx + Math.cos(a) * rx;
      const py = m.fy + 64 * k + Math.sin(a) * ry - ((G.time * 14 + i * 23) % 50) * k;
      ctx.globalAlpha = 0.28 + 0.35 * Math.abs(Math.sin(G.time * 2 + i * 1.7));
      Art.star(ctx, px, py, (3 + (i % 3)) * k, 1.2 * k, 4, G.time + i);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (G.bossHit > 0) {
    const a = G.bossHit;
    const rg = ctx.createRadialGradient(m.fx, m.fy, 4, m.fx, m.fy, 190 * k);
    rg.addColorStop(0, `rgba(255,255,255,${0.8 * a})`);
    rg.addColorStop(0.25, `rgba(255,246,220,${0.5 * a})`);
    rg.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 3.5 * k;
    ctx.beginPath();
    ctx.arc(m.fx, m.fy, (30 + (1 - a) * 130) * k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (G.phaseFlash > 0) {
    ctx.fillStyle = `rgba(255,246,236,${G.phaseFlash * 0.5})`;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
  }
  ctx.restore();

  // Crimson edge pulse when the SOUL is hit.
  if (G.hurtFlash > 0) {
    const a = G.hurtFlash;
    const edge = ctx.createRadialGradient(layout.W / 2, layout.H / 2, Math.min(layout.W, layout.H) * 0.25, layout.W / 2, layout.H / 2, Math.max(layout.W, layout.H) * 0.7);
    edge.addColorStop(0, 'rgba(255,40,70,0)');
    edge.addColorStop(0.7, `rgba(255,40,70,${0.22 * a})`);
    edge.addColorStop(1, `rgba(255,30,60,${0.48 * a})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, layout.W, layout.H);
  }
}

function drawHudIconButton(ctx, cx, cy, r, icon, onClick, dim = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7,7,18,0.72)';
  ctx.fill();
  ctx.strokeStyle = dim ? 'rgba(255,107,122,0.6)' : 'rgba(255,248,231,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (icon === 'pause') {
    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(cx - r * 0.38, cy - r * 0.42, r * 0.28, r * 0.84);
    ctx.fillRect(cx + r * 0.1, cy - r * 0.42, r * 0.28, r * 0.84);
  } else {
    Art.drawIcon(ctx, icon, cx - 1, cy, r * 1.16, dim ? '#ff6b7a' : '#fff8e7');
  }
  ctx.restore();
  addClick(cx - r - 5, cy - r - 5, (r + 5) * 2, (r + 5) * 2, onClick);
}

function drawHud(ctx) {
  const { portrait, W } = layout;
  const p = G.player;
  const b = G.boss;
  const ready = spareReady();
  const hpFrac = p.hp / p.maxHp;
  const low = hpFrac <= 0.3;
  const hpColors = low
    ? { fill: '#ff4d5e', fill2: '#ff9a9a' }
    : { fill: '#ffc94d', fill2: '#ffe9a3' };
  const bossColors = b.phase === 3
    ? { fill: '#ff4b64', fill2: '#ffc2cc' }
    : b.phase === 2
      ? { fill: '#ff6b5f', fill2: '#ffb36b' }
      : { fill: '#ffb347', fill2: '#ffe08a' };

  ctx.save();
  ctx.textBaseline = 'alphabetic';

  let bx, bw, nameX, nameY, barY, valX, valY, barH;
  if (!portrait) {
    bx = 40; bw = 252; nameX = 40; nameY = 31; barY = 41; barH = 16; valX = 304; valY = 50;
  } else {
    bx = 20; bw = 218; nameX = 20; nameY = 29; barY = 39; barH = 15; valX = 246; valY = 47;
  }
  // Player.
  setFont(portrait ? 10 : 11, 400, 'press');
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe7b0';
  ctx.fillText(`WREN   LV 1`, nameX, nameY);
  ctx.letterSpacing = '0px';
  Art.drawStatBar(ctx, bx, barY, bw, barH, hpFrac, {
    ...hpColors, ghost: null, border: 'rgba(255,248,231,0.55)', cut: 4,
  });
  setFont(portrait ? 21 : 22, 600, 'pix');
  ctx.textBaseline = 'middle';
  ctx.fillStyle = low ? '#ff8d9a' : '#fff8e7';
  ctx.fillText(`${p.hp} / ${p.maxHp} HP`, valX, valY);

  // Boss.
  ctx.textBaseline = 'alphabetic';
  if (!portrait) {
    const nx = 474, nwBar = 338;
    setFont(16, 400, 'press');
    ctx.fillStyle = ready ? '#ffe36b' : b.phase >= 3 ? '#ffd9d9' : '#fff8e7';
    if (ready) { ctx.shadowColor = 'rgba(255,210,100,0.9)'; ctx.shadowBlur = 12 + 5 * Math.sin(G.time * 5); }
    ctx.fillText('NYX', nx, 32);
    const nameW = ctx.measureText('NYX').width;
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    setFont(21, 400, 'vt');
    ctx.fillStyle = ready ? 'rgba(255,227,160,0.85)' : 'rgba(207,196,232,0.75)';
    ctx.fillText('KEEPER OF THE FINAL DRAFT', nx + nameW + 12, 32);
    Art.drawStatBar(ctx, nx, 41, nwBar, 16, b.display / b.maxHp, {
      ...bossColors, ghost: b.ghost / b.maxHp, border: 'rgba(255,248,231,0.5)', cut: 4,
    });
    setFont(21, 600, 'pix');
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(`${Math.ceil(b.hp)} / ${b.maxHp}`, nx + nwBar + 10, 50);

    drawHudIconButton(ctx, 1184, 34, 17, 'pause', () => { if (!G.paused) togglePause(); });
    drawHudIconButton(ctx, 1230, 34, 17, audio.muted ? 'mute' : 'sound', () => toggleMute(), audio.muted);
  } else {
    const nx = 366, nwBar = 186;
    setFont(13, 400, 'press');
    ctx.fillStyle = ready ? '#ffe36b' : b.phase >= 3 ? '#ffd9d9' : '#fff8e7';
    if (ready) { ctx.shadowColor = 'rgba(255,210,100,0.9)'; ctx.shadowBlur = 10 + 4 * Math.sin(G.time * 5); }
    ctx.fillText('NYX', nx, 30);
    const nameW = ctx.measureText('NYX').width;
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    if (ready) {
      ctx.fillStyle = '#ffe36b';
      Art.star(ctx, nx + nameW + 12, 24, 6, 2.2, 4, G.time * 0.5);
      ctx.fill();
    }
    setFont(18, 400, 'vt');
    ctx.fillStyle = 'rgba(207,196,232,0.75)';
    ctx.fillText(`PHASE ${b.phase}/3`, nx + nameW + (ready ? 24 : 10), 30);
    Art.drawStatBar(ctx, nx, 40, nwBar, 15, b.display / b.maxHp, {
      ...bossColors, ghost: b.ghost / b.maxHp, border: 'rgba(255,248,231,0.5)', cut: 4,
    });
    setFont(20, 600, 'pix');
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(`${Math.ceil(b.hp)}/${b.maxHp}`, nx + nwBar + 8, 48);

    drawHudIconButton(ctx, 664, 27, 14, 'pause', () => { if (!G.paused) togglePause(); });
    drawHudIconButton(ctx, 698, 27, 14, audio.muted ? 'mute' : 'sound', () => toggleMute(), audio.muted);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Dialogue                                                            */
/* ------------------------------------------------------------------ */

function drawDialogue(ctx) {
  const d = G.dialogue;
  if (!d) return;
  const panel = layout.panel;
  const g = layout.dialogue;
  const l = d.lines[d.idx];
  Art.drawPanel(ctx, panel, { accent: '#fff8e7', fill: 'rgba(5,5,14,0.95)' });

  const textX = layout.portrait ? g.x : panel.x + 52;
  const textY = panel.y + g.y;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  if (l.who) {
    const isNyx = l.who === 'nyx';
    const col = isNyx ? '#ffd36b' : '#8fe8ff';
    ctx.fillStyle = col;
    Art.star(ctx, textX + 7, panel.y + 26, 7, 2.6, 4, 0);
    ctx.fill();
    setFont(layout.portrait ? 11 : 11, 400, 'press');
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText(isNyx ? 'NYX' : 'WREN', textX + 20, panel.y + 20);
    ctx.letterSpacing = '0px';
  }

  const bodyFont = `600 ${g.font}px ${F.pix}`;
  ctx.font = bodyFont;
  ctx.fillStyle = l.who === 'wren' ? '#d9f4ff' : '#f7f1e4';
  let remaining = Math.floor(d.chars);
  let y = textY;
  for (const line of l._lines || []) {
    if (remaining <= 0) break;
    ctx.fillText(line.slice(0, remaining), textX, y);
    remaining -= line.length;
    y += g.lineH;
  }

  if (d.chars >= d.total) {
    const bob = Math.sin(G.time * 6) * 3;
    const cx = panel.x + panel.w / 2;
    const cy = panel.y + panel.h - 20 + bob;
    ctx.fillStyle = '#ffd36b';
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(G.time * 6);
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 5);
    ctx.lineTo(cx + 10, cy - 5);
    ctx.lineTo(cx, cy + 7);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    if (!input.touchMode) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      setFont(layout.portrait ? 21 : 21, 400, 'vt');
      ctx.fillStyle = 'rgba(207,196,232,0.58)';
      ctx.fillText('Z / CLICK', panel.x + panel.w - 54, panel.y + panel.h - 20);
    }
  }
  ctx.restore();

  // Clicking anywhere on the panel advances dialogue.
  addClick(panel.x, panel.y, panel.w, panel.h, () => {
    if (G.screen === 'battle' && G.mode === 'dialogue' && !G.paused && !G.help) advanceDialogue();
  });
}

/* ------------------------------------------------------------------ */
/* Menu + description                                                  */
/* ------------------------------------------------------------------ */

function statusHint() {
  if (spareReady()) {
    if (G.stats.understanding >= 3) return 'NYX can be SPARED. Your understanding is complete.';
    return THRESHOLD_NOTES.spare;
  }
  return THRESHOLD_NOTES.locked;
}

function drawDescription(ctx, e) {
  if (!e) return;
  const r = layout.desc;
  const portrait = layout.portrait;
  const pad = 18;
  const x = r.x + pad;
  const maxW = r.w - pad * 2;
  const und = G.stats.understanding;
  ctx.save();
  Art.cutRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.032)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,231,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = e.color;
  ctx.fillRect(r.x, r.y + 12, 4, r.h - 24);

  // Heading + badge.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const hs = portrait ? 18 : 17;
  ctx.font = `${hs}px ${F.press}`;
  ctx.fillStyle = e.color;
  const heading = truncate(e.label, maxW - 100, ctx.font);
  ctx.fillText(heading, x, r.y + 9);
  if (e.badge) {
    const hw = ctx.measureText(heading).width;
    ctx.font = `600 19px ${F.pix}`;
    ctx.fillStyle = e.disabled ? 'rgba(255,248,231,0.35)' : 'rgba(255,227,160,0.85)';
    ctx.fillText(e.badge, x + hw + 12, r.y + 10);
  }

  // Body.
  const bodyFont = `600 ${portrait ? 24 : 24}px ${F.pix}`;
  ctx.font = bodyFont;
  ctx.fillStyle = 'rgba(255,248,231,0.88)';
  const bodyLines = wrapText(e.desc, maxW, bodyFont).slice(0, 3);
  let by = r.y + (portrait ? 40 : 39);
  const blh = portrait ? 29 : 27;
  for (const line of bodyLines) {
    ctx.fillText(line, x, by);
    by += blh;
  }

  // Status: understanding hearts, phase, hint.
  const sy = r.y + r.h - 76;
  ctx.strokeStyle = 'rgba(255,248,231,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, sy);
  ctx.lineTo(r.x + r.w - pad, sy);
  ctx.stroke();

  ctx.font = `9px ${F.press}`;
  ctx.fillStyle = 'rgba(207,196,232,0.82)';
  ctx.fillText('UNDERSTANDING', x, sy + 8);
  const lw = ctx.measureText('UNDERSTANDING').width;
  for (let i = 0; i < 3; i++) {
    Art.drawIcon(ctx, 'heart', x + lw + 24 + i * 22, sy + 14, 18, i < und ? '#ffd36b' : 'rgba(255,255,255,0.16)');
  }
  ctx.textAlign = 'right';
  ctx.fillText(`PHASE ${G.boss.phase}/3`, r.x + r.w - pad, sy + 8);
  ctx.textAlign = 'left';

  const hint = statusHint();
  const hFont = `600 ${portrait ? 21 : 20}px ${F.pix}`;
  ctx.font = hFont;
  ctx.fillStyle = spareReady() ? '#ffe36b' : 'rgba(255,248,231,0.62)';
  const hl = wrapText(hint, maxW, hFont).slice(0, 2);
  let hy = sy + 27;
  for (const line of hl) {
    ctx.fillText(line, x, hy);
    hy += 21;
  }
  ctx.restore();
}

function drawMenu(ctx) {
  const entries = getEntries();
  if (G.menu.sel >= entries.length || entries[G.menu.sel].disabled) {
    G.menu.sel = firstEnabled(entries);
  }
  const mode = G.menu.mode;
  const accent = mode === 'act' ? '#7fe4ff' : mode === 'item' ? '#8ff0b0' : mode === 'mercy' ? '#ffe36b' : '#fff8e7';
  Art.drawPanel(ctx, layout.panel, { accent, fill: 'rgba(5,5,14,0.95)' });

  const grid = layout.grid;
  entries.forEach((e, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const r = {
      x: grid.x + col * (grid.w + grid.gapX),
      y: grid.y + row * (grid.h + grid.gapY),
      w: grid.w, h: grid.h,
    };
    Art.drawButton(ctx, r, {
      label: e.label, sub: e.sub, icon: e.icon, color: e.color,
      selected: i === G.menu.sel && !e.disabled, disabled: Boolean(e.disabled),
      badge: e.badge, time: G.time, font: 'press', iconSize: layout.portrait ? 30 : 28,
    });
    addClick(r.x, r.y, r.w, r.h, () => onMenuButtonClick(i));
  });

  drawDescription(ctx, entries[G.menu.sel]);

  if (!layout.portrait) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    setFont(20, 400, 'vt');
    ctx.fillStyle = 'rgba(207,196,232,0.55)';
    const hint = mode === 'main' ? 'Z  SELECT   ·   X  PAUSE' : 'Z  CONFIRM   ·   X  BACK';
    ctx.fillText(hint, grid.x, layout.panel.y + layout.panel.h - 13);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* FIGHT aim bar                                                       */
/* ------------------------------------------------------------------ */

function drawAim(ctx) {
  const a = G.aim;
  if (!a) return;
  const panel = layout.panel;
  const bar = layout.aim;
  const res = a.result;
  Art.drawPanel(ctx, panel, {
    accent: res ? (res.crit ? '#ffe36b' : '#fff8e7') : '#ff927b',
    fill: 'rgba(5,5,14,0.95)',
  });
  const bx = bar.x, by = bar.y, bw = bar.w, bh = bar.h;
  const portrait = layout.portrait;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `15px ${F.press}`;
  ctx.fillStyle = '#ff927b';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
  ctx.fillText('FIGHT', bx, panel.y + (portrait ? 26 : 22));
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'right';
  ctx.font = `600 ${portrait ? 21 : 21}px ${F.pix}`;
  ctx.fillStyle = 'rgba(255,248,231,0.56)';
  ctx.fillText(res ? '' : 'STOP THE MARKER AT THE CENTER', bx + bw, panel.y + (portrait ? 22 : 20));
  ctx.restore();

  // Track.
  ctx.save();
  Art.cutRect(ctx, bx, by, bw, bh, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  ctx.save();
  Art.cutRect(ctx, bx, by, bw, bh, 7);
  ctx.clip();
  const cx = bx + bw / 2;
  ctx.fillStyle = 'rgba(255,211,107,0.10)';
  ctx.fillRect(cx - bw * 0.20, by, bw * 0.40, bh);
  ctx.fillStyle = 'rgba(255,211,107,0.20)';
  ctx.fillRect(cx - bw * 0.06, by, bw * 0.12, bh);
  ctx.fillStyle = 'rgba(255,211,107,0.42)';
  ctx.fillRect(cx - 2, by, 4, bh);
  ctx.strokeStyle = 'rgba(255,248,231,0.13)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 10; i++) {
    const tx = bx + (bw * i) / 10;
    ctx.beginPath();
    ctx.moveTo(tx, by + (i % 5 === 0 ? 8 : 13));
    ctx.lineTo(tx, by + bh - (i % 5 === 0 ? 8 : 13));
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = res ? (res.crit ? '#ffe36b' : '#fff8e7') : 'rgba(255,248,231,0.5)';
  ctx.lineWidth = 2.5;
  Art.cutRect(ctx, bx + 1.25, by + 1.25, bw - 2.5, bh - 2.5, 6);
  ctx.stroke();

  // Marker.
  const mx = bx + 12 + a.pos * (bw - 24);
  ctx.shadowColor = res && res.crit ? '#ffd36b' : '#fff8e7';
  ctx.shadowBlur = 16;
  ctx.fillStyle = res ? (res.crit ? '#ffe36b' : '#fff8e7') : '#ffffff';
  ctx.fillRect(mx - 3.5, by - 10, 7, bh + 20);
  ctx.beginPath();
  ctx.moveTo(mx, by - 20);
  ctx.lineTo(mx + 9, by - 10);
  ctx.lineTo(mx, by);
  ctx.lineTo(mx - 9, by - 10);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();

  // Result or control hint.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const ty = by + bh + (portrait ? 22 : 20);
  if (!res) {
    if (!input.touchMode) {
      setFont(portrait ? 22 : 22, 600, 'pix');
      ctx.fillStyle = 'rgba(255,248,231,0.62)';
      ctx.fillText('Press Z / Enter / Space — or click the bar — to strike.', cx, ty);
    }
  } else {
    const rating = res.acc >= 0.93 ? 'CRITICAL HIT!' : res.acc >= 0.65 ? 'SOLID HIT' : res.acc >= 0.3 ? 'GLANCING BLOW' : 'GRAZE';
    const col = res.acc >= 0.93 ? '#ffe36b' : res.acc >= 0.65 ? '#fff8e7' : 'rgba(207,196,232,0.8)';
    ctx.font = `${portrait ? 22 : 20}px ${F.press}`;
    ctx.fillStyle = col;
    ctx.fillText(rating, cx, ty);
    setFont(23, 600, 'pix');
    ctx.fillStyle = 'rgba(255,248,231,0.72)';
    ctx.fillText(`${res.dmg} damage`, cx, ty + (portrait ? 32 : 30));
  }
  ctx.restore();

  addClick(bx - 10, by - 20, bw + 20, bh + 40, () => {
    if (G.screen === 'battle' && G.mode === 'aim' && G.aim && !G.aim.result) aimConfirm();
  });
}

/* ------------------------------------------------------------------ */
/* Enemy attack phase                                                  */
/* ------------------------------------------------------------------ */

function drawAttackTurn(ctx) {
  const a = G.attack;
  if (!a) return;
  const p = G.player;
  const box = a.box;
  const phase = G.boss.phase;

  // Frame around the bullet board.
  Art.drawPanel(ctx, { x: box.x - 12, y: box.y - 12, w: box.w + 24, h: box.h + 24 }, {
    fill: 'rgba(4,4,13,0.94)',
    accent: phase >= 3 ? '#ffd0d6' : phase === 2 ? '#ffb09a' : '#fff8e7',
    cut: 8, inner: false, shadow: true,
  });

  ctx.save();
  cutRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.fillStyle = phase >= 3 ? 'rgba(11,4,11,0.84)' : phase === 2 ? 'rgba(15,5,13,0.84)' : 'rgba(5,6,18,0.84)';
  ctx.fill();
  ctx.strokeStyle = phase >= 3 ? 'rgba(255,170,180,0.66)' : phase === 2 ? 'rgba(255,165,145,0.62)' : 'rgba(255,248,231,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  Art.drawAttack(ctx, a, G.time, phase);

  // Remaining-time bar along the lower edge of the board.
  const rem = clamp(1 - a.t / a.duration, 0, 1);
  ctx.save();
  cutRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(box.x + 12, box.y + box.h - 9, box.w - 24, 4);
  ctx.fillStyle = phase >= 3 ? '#ff8a9a' : phase === 2 ? '#ffb077' : '#ffd36b';
  ctx.fillRect(box.x + 12, box.y + box.h - 9, (box.w - 24) * rem, 4);
  ctx.restore();

  // Attack name tab attached to the top of the board frame.
  const label = `✦  NYX CASTS: ${a.privacyName || G.attackName}  ✦`;
  ctx.save();
  const lf = `${layout.portrait ? 21 : 20}px ${F.vt}`;
  ctx.font = lf;
  const tw = ctx.measureText(label).width;
  const cx = box.x + box.w / 2;
  const tabW = tw + 36;
  const tabH = 28;
  const tx = cx - tabW / 2;
  const ty = box.y - 24;
  Art.cutRect(ctx, tx, ty, tabW, tabH, 6);
  ctx.fillStyle = 'rgba(5,5,14,0.97)';
  ctx.fill();
  ctx.strokeStyle = phase >= 3 ? 'rgba(255,150,165,0.7)' : 'rgba(255,211,107,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = phase >= 3 ? '#ffb9c2' : '#ffe3a4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, ty + tabH / 2 + 2);
  ctx.restore();

  // The SOUL.
  const blink = p.invuln > 0.05 && p.invuln < 0.95 && Math.floor(G.time * 22) % 2 === 0;
  Art.drawHeart(ctx, p.x, p.y, layout.heartUnit, { alpha: blink ? 0.32 : 1, glow: true });
}

/* ------------------------------------------------------------------ */
/* Effects drawn above the fight                                       */
/* ------------------------------------------------------------------ */

function drawTurnToast(ctx) {
  if (!G.turnToast) return;
  const t = G.turnToast.t;
  const a = Math.min(1, t / 0.15) * Math.min(1, (1.25 - t) / 0.3);
  if (a <= 0) return;
  const W = layout.W;
  const y = layout.panel.y - 24 - easeOut(t / 1.25) * 8;
  ctx.save();
  ctx.globalAlpha = clamp(a, 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${layout.portrait ? 15 : 14}px ${F.press}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = '#ffe36b';
  ctx.shadowColor = 'rgba(255,200,90,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText('YOUR TURN', W / 2, y);
  ctx.shadowBlur = 0;
  ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(255,227,107,0.45)';
  ctx.lineWidth = 2;
  const half = layout.portrait ? 112 : 122;
  ctx.beginPath();
  ctx.moveTo(W / 2 - half - 70, y);
  ctx.lineTo(W / 2 - half, y);
  ctx.moveTo(W / 2 + half, y);
  ctx.lineTo(W / 2 + half + 70, y);
  ctx.stroke();
  ctx.restore();
}

function drawSlashFX(ctx, m) {
  const s = G.slash;
  if (!s) return;
  const p = clamp(s.t / s.dur, 0, 1);
  const fade = Math.sin(Math.PI * clamp(p * 1.04, 0, 1));
  if (fade <= 0.01) return;
  const stage = layout.stage;
  const k = m.k;
  ctx.save();
  ctx.beginPath();
  ctx.rect(stage.x, stage.y, stage.w, stage.h);
  ctx.clip();
  ctx.translate(m.fx, m.fy);
  ctx.rotate(-0.42);
  ctx.globalCompositeOperation = 'lighter';
  const ext = easeOut(p);
  const streaks = [
    [-32, 1.0, 7, 'rgba(255,214,140,'],
    [0, 1.25, 11, 'rgba(255,255,255,'],
    [28, 0.95, 6, 'rgba(255,170,110,'],
  ];
  for (const [off, mult, wd, col] of streaks) {
    const len = 235 * k * mult * (0.55 + 0.45 * ext);
    const yy = off * k;
    const skew = 8 * k * (1 - ext);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, col + '0)');
    g.addColorStop(0.32, col + (0.45 * fade).toFixed(3) + ')');
    g.addColorStop(0.54, 'rgba(255,255,255,' + fade.toFixed(3) + ')');
    g.addColorStop(1, col + '0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = wd * k * (s.crit ? 1.25 : 1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len, yy + skew);
    ctx.lineTo(len, yy - skew);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(255,246,214,${(fade * 0.9).toFixed(3)})`;
  Art.star(ctx, 0, 0, 46 * k * (0.4 + ext * 0.8), 8 * k, 4, p * 1.5);
  ctx.fill();
  ctx.restore();
}

function drawFloaters(ctx) {
  for (const f of G.floaters) {
    const p = f.t / f.dur;
    const pop = p < 0.14 ? 0.55 + 0.65 * (p / 0.14) : 1.05 - 0.05 * ((p - 0.14) / 0.86);
    const alpha = clamp((1 - p) / 0.32, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(f.x, f.y);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${f.size}px ${F.press}`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,6,18,0.88)';
    ctx.lineJoin = 'round';
    ctx.strokeText(f.text, 0, 0);
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 12;
    ctx.fillText(f.text, 0, 0);
    if (f.sub) {
      ctx.shadowBlur = 0;
      ctx.font = `600 ${Math.max(15, f.size * 0.46)}px ${F.pix}`;
      ctx.lineWidth = 4;
      ctx.strokeText(f.sub, 0, f.size * 0.68);
      ctx.fillStyle = f.subColor;
      ctx.fillText(f.sub, 0, f.size * 0.68);
    }
    ctx.restore();
  }
}

function drawSparks(ctx) {
  if (!G.sparks.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of G.sparks) {
    const p = s.t / s.dur;
    const alpha = clamp(1 - p, 0, 1);
    const size = s.size * (1 - p * 0.6);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;
    Art.star(ctx, 0, 0, size, size * 0.38, 4, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* On-screen touch controls                                            */
/* ------------------------------------------------------------------ */

function drawTouchControls(ctx) {
  if (!input.touchMode || G.screen !== 'battle') return;
  const mode = G.mode;
  if (mode !== 'attack' && mode !== 'aim' && mode !== 'menu' && mode !== 'dialogue') return;
  const T = layout.touch;

  const pressA = () => {
    input.flashA = 1;
    if (G.mode === 'dialogue') advanceDialogue();
    else if (G.mode === 'menu') confirmMenu();
    else if (G.mode === 'aim') aimConfirm();
  };
  const pressB = () => {
    input.flashB = 1;
    if (G.mode === 'menu') cancelMenu();
    else if (G.mode === 'aim') cancelAim();
  };

  if (mode === 'attack') {
    const d = T.dpad;
    ctx.save();
    ctx.beginPath();
    ctx.arc(d.cx, d.cy, d.R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6,6,16,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,231,0.2)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const dirs = [
      ['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0],
    ];
    for (const [dir, ux, uy] of dirs) {
      const cx = d.cx + ux * d.off;
      const cy = d.cy + uy * d.off;
      const down = input.dpad[dir];
      ctx.beginPath();
      ctx.arc(cx, cy, d.padR, 0, Math.PI * 2);
      ctx.fillStyle = down ? '#ffd36b' : 'rgba(255,255,255,0.075)';
      ctx.fill();
      ctx.strokeStyle = down ? '#fff8e7' : 'rgba(255,248,231,0.38)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Arrow triangle.
      ctx.save();
      ctx.translate(cx, cy);
      const s = d.padR * 0.42;
      ctx.rotate(ux === 1 ? Math.PI / 2 : ux === -1 ? -Math.PI / 2 : uy === 1 ? Math.PI : 0);
      ctx.fillStyle = down ? '#0b0816' : '#fff8e7';
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.95, s * 0.7);
      ctx.lineTo(-s * 0.95, s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(d.cx, d.cy, d.padR * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,248,231,0.2)';
    ctx.fill();
    ctx.restore();
    return;
  }

  // A button (confirm / strike / next).
  {
    const a = T.a;
    const pressed = input.flashA > 0.15;
    const sub = mode === 'aim' ? 'STRIKE' : mode === 'dialogue' ? 'NEXT' : 'OK';
    ctx.save();
    ctx.beginPath();
    ctx.arc(a.cx, a.cy, a.r, 0, Math.PI * 2);
    ctx.fillStyle = pressed ? '#ffd36b' : 'rgba(7,7,18,0.86)';
    ctx.fill();
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(a.cx, a.cy, a.r - 6, 0, Math.PI * 2);
    ctx.strokeStyle = pressed ? 'rgba(11,8,22,0.35)' : 'rgba(255,211,107,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(a.r * 0.6)}px ${F.press}`;
    ctx.fillStyle = pressed ? '#0b0816' : '#ffe7a8';
    ctx.fillText('A', a.cx, a.cy - a.r * 0.16);
    ctx.font = `600 ${Math.round(a.r * 0.38)}px ${F.pix}`;
    ctx.fillStyle = pressed ? 'rgba(11,8,22,0.8)' : 'rgba(255,248,231,0.75)';
    ctx.fillText(sub, a.cx, a.cy + a.r * 0.42);
    ctx.restore();
    addClick(a.cx - a.r - 8, a.cy - a.r - 8, (a.r + 8) * 2, (a.r + 8) * 2, pressA);
  }

  // B button (back / pause).
  const showB = mode === 'menu' || mode === 'aim';
  if (showB) {
    const b = T.b;
    const pressed = input.flashB > 0.15;
    ctx.save();
    ctx.beginPath();
    ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
    ctx.fillStyle = pressed ? '#c7b3ff' : 'rgba(7,7,18,0.86)';
    ctx.fill();
    ctx.strokeStyle = '#c7b3ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(b.r * 0.62)}px ${F.press}`;
    ctx.fillStyle = pressed ? '#0b0816' : '#e3d8ff';
    ctx.fillText('B', b.cx, b.cy - b.r * 0.1);
    ctx.font = `600 ${Math.round(b.r * 0.42)}px ${F.pix}`;
    ctx.fillStyle = pressed ? 'rgba(11,8,22,0.8)' : 'rgba(255,248,231,0.7)';
    ctx.fillText('BACK', b.cx, b.cy + b.r * 0.46);
    ctx.restore();
    addClick(b.cx - b.r - 8, b.cy - b.r - 8, (b.r + 8) * 2, (b.r + 8) * 2, pressB);
  }
}

/* __PART6__ */




