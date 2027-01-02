/* Bullet-hell attack patterns for UNDERFALL.
   An AttackRunner owns its bullets/beams and reports collisions against the SOUL. */

const TAU = Math.PI * 2;

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function createAttack(kind, box, opts = {}) {
  const A = {
    kind,
    box: { ...box },
    t: 0,
    duration: opts.duration || 11,
    events: [],
    idx: 0,
    bullets: [],
    beams: [],
    done: false,
    player: opts.player || { x: box.x + box.w / 2, y: box.y + box.h / 2 },
    phase: opts.phase || 1,
    flash: 0,
    shake: 0,
    extra: {},
  };

  A.event = (at, fn) => { A.events.push({ at, fn }); };
  A.add = (b) => {
    const bullet = {
      kind: 'orb', x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, r: 7, warn: 0, life: 14,
      ang: 0, va: 0, wob: 0, wobSpeed: 0, seed: Math.random() * 10, color: null,
      trace: false, dead: false, gravity: 0, ...b,
    };
    A.bullets.push(bullet);
    return bullet;
  };
  A.beam = (axis, frac, warn, active, widthFrac) => {
    A.beams.push({
      axis, frac, warn, active, totalWarn: warn, totalActive: active,
      widthFrac: widthFrac || (axis === 'v' ? 0.13 : 0.17), dead: false,
    });
  };

  builders[kind](A, box, opts);
  A.events.sort((a, b) => a.at - b.at);

  A.update = (dt) => {
    A.t += dt;
    while (A.idx < A.events.length && A.events[A.idx].at <= A.t) {
      A.events[A.idx].fn(A);
      A.idx++;
    }
    for (const b of A.bullets) {
      if (b.dead) continue;
      if (b.warn > 0) { b.warn -= dt; continue; }
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.wob) b.x += Math.sin(b.life * b.wobSpeed + b.seed) * b.wob * dt;
      if (b.ax) b.vx += b.ax * dt;
      if (b.ay) b.vy += b.ay * dt;
      if (b.va) b.ang += b.va * dt;
      if (b.life <= 0 || b.x < box.x - 70 || b.x > box.x + box.w + 70 || b.y < box.y - 70 || b.y > box.y + box.h + 70) {
        b.dead = true;
      }
    }
    if (A.bullets.length > 80 && A.t % 1 < dt) A.bullets = A.bullets.filter((b) => !b.dead);
    for (const beam of A.beams) {
      if (beam.warn > 0) beam.warn -= dt;
      else if (beam.active > 0) beam.active -= dt;
      else beam.dead = true;
    }
    if (A.beams.length && A.beams.every((b) => b.dead)) A.beams.length = 0;
    if (A.t >= A.duration) A.done = true;
  };

  A.collides = (hx, hy, pr) => {
    for (const beam of A.beams) {
      if (beam.active <= 0) continue;
      if (beam.axis === 'v') {
        const px = box.x + beam.frac * box.w;
        const half = (beam.widthFrac * box.w) / 2;
        if (Math.abs(px - hx) < half + pr * 0.55) return true;
      } else {
        const py = box.y + beam.frac * box.h;
        const half = (beam.widthFrac * box.h) / 2;
        if (Math.abs(py - hy) < half + pr * 0.55) return true;
      }
    }
    for (const b of A.bullets) {
      if (b.dead || b.warn > 0) continue;
      const dx = b.x - hx;
      const dy = b.y - hy;
      const rr = b.r + pr;
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  };

  A.absorb = (hx, hy, radius = 34) => {
    for (const b of A.bullets) {
      if (b.dead || b.warn > 0) continue;
      if (Math.hypot(b.x - hx, b.y - hy) < radius + b.r) b.dead = true;
    }
  };

  return A;
}

/* ------------------------------------------------------------------ */
/* Helpers used by pattern builders                                    */
/* ------------------------------------------------------------------ */

function S_of(box) {
  return clamp(Math.max(box.w / 500, box.h / 225), 1, 1.36);
}

function addDrop(A, box, { x, speed = 170, kind = 'ink', color = null } = {}) {
  const S = S_of(box);
  A.add({
    kind, color: color || palette(A.phase).ink,
    x: x != null ? x : rand(box.x + 20, box.x + box.w - 20),
    y: box.y - 12,
    vx: rand(-28, 28),
    vy: rand(speed * 0.82, speed * 1.18) * S,
    ay: 70,
    r: kind === 'star' ? 8.5 : 7.2,
    wob: rand(-22, 22), wobSpeed: 3.2, va: rand(-2.4, 2.4),
  });
}

function addLaneQuill(A, box, side, laneFrac, speed = 340, warn = 0.6, color = null) {
  const S = S_of(box);
  const y = box.y + laneFrac * box.h;
  const inset = 12;
  let x, vx, vy;
  if (side === 'R') { x = box.x + box.w - inset; vx = -speed * S; vy = 0; }
  else { x = box.x + inset; vx = speed * S; vy = 0; }
  A.add({
    kind: 'quill', x, y, vx, vy, r: 6.6, warn, ang: Math.atan2(vy, vx),
    color: color || palette(A.phase).quill, lane: true, life: 8,
  });
}

function addAimedQuill(A, box, side, speed = 315, warn = 0.62, spread = 46, color = null) {
  const S = S_of(box);
  const px = A.player.x, py = A.player.y;
  let x, y, dirX, dirY;
  const off = rand(-spread, spread);
  if (side === 'L') {
    x = box.x + 14;
    y = clamp(py + off, box.y + box.h * 0.14, box.y + box.h * 0.86);
    const ang = Math.atan2(py - y, px - x) + rand(-0.08, 0.08);
    dirX = Math.cos(ang); dirY = Math.sin(ang);
  } else if (side === 'R') {
    x = box.x + box.w - 14;
    y = clamp(py + off, box.y + box.h * 0.14, box.y + box.h * 0.86);
    const ang = Math.atan2(py - y, px - x) + rand(-0.08, 0.08);
    dirX = Math.cos(ang); dirY = Math.sin(ang);
  } else if (side === 'T') {
    x = clamp(px + off, box.x + box.w * 0.14, box.x + box.w * 0.86);
    y = box.y + 14;
    const ang = Math.atan2(py - y, px - x) + rand(-0.08, 0.08);
    dirX = Math.cos(ang); dirY = Math.sin(ang);
  } else {
    x = clamp(px + off, box.x + box.w * 0.14, box.x + box.w * 0.86);
    y = box.y + box.h - 14;
    const ang = Math.atan2(py - y, px - x) + rand(-0.08, 0.08);
    dirX = Math.cos(ang); dirY = Math.sin(ang);
  }
  // Keep the direction mostly inside the box so telegraphs stay readable.
  if (side === 'L' && dirX < 0.35) { dirX = 0.5; dirY = Math.sign(dirY || 1) * 0.86; }
  if (side === 'R' && dirX > -0.35) { dirX = -0.5; dirY = Math.sign(dirY || 1) * 0.86; }
  if (side === 'T' && dirY < 0.35) { dirY = 0.5; dirX = Math.sign(dirX || 1) * 0.86; }
  if (side === 'B' && dirY > -0.35) { dirY = -0.5; dirX = Math.sign(dirX || 1) * 0.86; }
  const len = Math.hypot(dirX, dirY) || 1;
  dirX /= len; dirY /= len;
  A.add({
    kind: 'quill', x, y, vx: dirX * speed * S, vy: dirY * speed * S, r: 6.4, warn,
    ang: Math.atan2(dirY, dirX), color: color || palette(A.phase).quill, trace: true, life: 7,
  });
}

function addStarRing(A, box, { count = 10, speed = 105, cx = null, cy = null, radius = 18, color = null, startAngle = 0 } = {}) {
  const S = S_of(box);
  const ox = cx == null ? box.x + box.w / 2 : cx;
  const oy = cy == null ? box.y + box.h / 2 : cy;
  for (let i = 0; i < count; i++) {
    const a = startAngle + (i / count) * TAU;
    A.add({
      kind: 'star', color: color || palette(A.phase).star,
      x: ox + Math.cos(a) * radius, y: oy + Math.sin(a) * radius,
      vx: Math.cos(a) * speed * S, vy: Math.sin(a) * speed * S,
      r: 8, va: 2.2, life: 7,
    });
  }
}

function palette(phase) {
  if (phase >= 3) return { ink: '#f6f2ff', star: '#ffffff', quill: '#ff5f6d', accent: '#ff5f6d', trace: 'rgba(255,120,130,' };
  if (phase === 2) return { ink: '#ff8f6b', star: '#ffcf7a', quill: '#ff5f6d', accent: '#ff6b6b', trace: 'rgba(255,140,110,' };
  return { ink: '#ffd36b', star: '#ffe7a8', quill: '#ffd36b', accent: '#ffd36b', trace: 'rgba(255,214,120,' };
}

/* ------------------------------------------------------------------ */
/* Pattern builders                                                    */
/* ------------------------------------------------------------------ */

const builders = {};

/* Phase 1 — "Falling Ink": a gentle introduction of falling drops and lane quills. */
builders.rain = (A, box) => {
  const pal = palette(1);
  A.duration = 11.4;
  // Falling drops.
  for (let t = 0.35; t < 8.9; t += 0.3) {
    A.event(t, (R) => addDrop(R, box, { speed: 155, color: pal.ink }));
    if (box.w > 540) A.event(t + 0.14, (R) => addDrop(R, box, { speed: 145, color: pal.ink }));
  }
  // Lane quills, alternating sides.
  const laneOrder = [0.2, 0.5, 0.8, 0.36, 0.66, 0.28, 0.72, 0.46, 0.17, 0.84, 0.56, 0.34];
  let n = 0;
  for (let t = 1.35; t < 8.9; t += 0.68) {
    const side = n % 2 === 0 ? 'R' : 'L';
    const lane = laneOrder[n % laneOrder.length];
    A.event(t, (R) => addLaneQuill(R, box, side, lane, 330, 0.6, pal.quill));
    n++;
  }
  // A pair of aimed diagonals to finish.
  A.event(9.15, (R) => addAimedQuill(R, box, 'L', 300, 0.65, 30, pal.quill));
  A.event(9.38, (R) => addAimedQuill(R, box, 'R', 300, 0.65, 30, pal.quill));
};

/* Phase 1 — "Line Edit": organized lane waves with gaps and sparse drops. */
builders.lanes = (A, box) => {
  const pal = palette(1);
  A.duration = 11.3;
  const lanes = [0.17, 0.32, 0.5, 0.68, 0.83];
  const waves = [
    [0, 2], [1, 3, 4], [0, 3], [1, 2, 4], [0, 2, 4], [1, 3], [0, 1, 4], [2, 3],
  ];
  let t = 0.45;
  waves.forEach((set, i) => {
    const side = i % 2 === 0 ? 'R' : 'L';
    const laneSet = set.slice();
    // Alternate lane selections slightly so each pass feels different.
    if (i % 3 === 2) laneSet.reverse();
    A.event(t, (R) => {
      laneSet.forEach((li) => addLaneQuill(R, box, side, lanes[li], 335, 0.6, pal.quill));
    });
    t += 1.12;
  });
  for (let dt = 1.1; dt < 8.6; dt += 0.55) {
    A.event(dt, (R) => addDrop(R, box, { speed: 160, color: pal.ink }));
  }
  A.event(9.35, (R) => addAimedQuill(R, box, 'T', 300, 0.68, 70, pal.quill));
  A.event(9.35, (R) => addAimedQuill(R, box, 'T', 300, 0.72, 130, pal.quill));
};

/* Phase 2 — "Spiral of Stars": rotating arms from the center, plus a couple of aimed quills. */
function buildSpiral(A, box, phase, fast) {
  const pal = palette(phase);
  const S = S_of(box);
  const arms = fast ? 3 : 2;
  const interval = fast ? 0.105 : 0.11;
  const thetaStep = fast ? 0.125 : 0.16;
  const speed = fast ? 118 : 104;
  const stopAt = fast ? 8.4 : 8.7;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  let theta = Math.random() * TAU;
  A.extra.cx = cx; A.extra.cy = cy;
  A.duration = fast ? 11.3 : 11.1;
  for (let t = 0.45; t < stopAt; t += interval) {
    A.event(t, (R) => {
      const release = fast ? 24 : 20;
      for (let k = 0; k < arms; k++) {
        const a = theta + (k / arms) * TAU;
        R.add({
          kind: k % 2 === 0 ? 'star' : 'orb', color: pal.star,
          x: cx + Math.cos(a) * release, y: cy + Math.sin(a) * release,
          vx: Math.cos(a) * speed * S, vy: Math.sin(a) * speed * S,
          r: 7.6, va: 2.6, life: 5.5,
        });
      }
      theta += thetaStep;
    });
  }
  if (fast) {
    A.event(3.1, (R) => addAimedQuill(R, box, 'L', 310, 0.64, 60, pal.quill));
    A.event(5.6, (R) => addAimedQuill(R, box, 'R', 310, 0.64, 60, pal.quill));
    A.event(8.0, (R) => addAimedQuill(R, box, 'T', 310, 0.62, 90, pal.quill));
    A.event(9.9, (R) => addAimedQuill(R, box, 'L', 300, 0.6, 80, pal.quill));
    A.event(9.9, (R) => addAimedQuill(R, box, 'R', 300, 0.64, 80, pal.quill));
  } else {
    A.event(3.6, (R) => addAimedQuill(R, box, 'L', 300, 0.68, 70, pal.quill));
    A.event(6.5, (R) => addAimedQuill(R, box, 'R', 300, 0.68, 70, pal.quill));
  }
}

builders.spiral = (A, box) => buildSpiral(A, box, 2, false);
builders.spiralFast = (A, box) => buildSpiral(A, box, 3, true);

/* Phase 2 / 3 — "Crosshatch": telegraphed beams cover rows and columns, with sparse rain. */
function buildCrosshatch(A, box, phase, fast) {
  const pal = palette(phase);
  const cycles = fast
    ? [
        { v: [0.18, 0.82], h: [] },
        { v: [0.34], h: [0.26, 0.76] },
        { v: [0.5], h: [0.5] },
        { v: [0.2, 0.8], h: [0.7] },
        { v: [0.66], h: [0.24, 0.8] },
        { v: [0.3, 0.7], h: [0.52] },
        { v: [0.15, 0.85], h: [] },
      ]
    : [
        { v: [0.2, 0.8], h: [] },
        { v: [0.5], h: [0.28, 0.74] },
        { v: [0.3, 0.7], h: [0.5] },
        { v: [0.5], h: [0.22, 0.8] },
        { v: [0.17, 0.83], h: [0.62] },
      ];
  const step = fast ? 1.64 : 2.02;
  const start = 0.55;
  const warn = fast ? 0.56 : 0.68;
  const active = 0.34;
  A.duration = start + cycles.length * step + 0.7;
  cycles.forEach((c, i) => {
    const at = start + i * step;
    A.event(at, (R) => {
      c.v.forEach((f) => R.beam('v', f, warn, active, fast ? 0.135 : 0.14));
      c.h.forEach((f) => R.beam('h', f, warn, active, fast ? 0.175 : 0.18));
    });
    // A couple of aimed quills in the quiet gaps of some cycles.
    if (fast && (i === 1 || i === 3 || i === 5)) {
      A.event(at + step * 0.58, (R) => addAimedQuill(R, box, i % 2 ? 'R' : 'L', 310, 0.6, 56, pal.quill));
    }
    if (!fast && (i === 1 || i === 3)) {
      A.event(at + step * 0.56, (R) => addAimedQuill(R, box, i === 1 ? 'L' : 'R', 300, 0.66, 60, pal.quill));
    }
  });
  // Gentle rain to keep the player moving.
  const dropEvery = fast ? 0.5 : 0.62;
  for (let t = 1.0; t < A.duration - 1.4; t += dropEvery) {
    A.event(t, (R) => addDrop(R, box, { speed: 165, color: pal.ink }));
  }
}

builders.crosshatch = (A, box) => buildCrosshatch(A, box, 2, false);
builders.crosshatchFast = (A, box) => buildCrosshatch(A, box, 3, true);

/* Phase 2 — "Meteor Shower": aimed diagonal quills with traces, drops and a star burst. */
builders.meteor = (A, box) => {
  const pal = palette(2);
  A.duration = 11.5;
  let side = 'L';
  for (let t = 0.55; t < 9.5; t += 0.86) {
    const s = side;
    A.event(t, (R) => addAimedQuill(R, box, s, 320, 0.62, 56, pal.quill));
    side = side === 'L' ? 'R' : 'L';
  }
  for (let t = 0.8; t < 9.4; t += 0.27) {
    A.event(t, (R) => addDrop(R, box, { speed: 160, color: pal.ink }));
  }
  A.event(4.65, (R) => addStarRing(R, box, { count: 9, speed: 92, radius: 22, color: pal.star }));
  A.event(8.05, (R) => addStarRing(R, box, { count: 10, speed: 88, radius: 22, color: pal.star, startAngle: 0.3 }));
  A.event(9.8, (R) => addAimedQuill(R, box, 'T', 330, 0.6, 90, pal.quill));
  A.event(9.8, (R) => addAimedQuill(R, box, 'B', 330, 0.6, 90, pal.quill));
};

/* Phase 3 — "The Last Page": the full combination, but everything is telegraphed. */
builders.lastpage = (A, box) => {
  const pal = palette(3);
  const S = S_of(box);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  A.duration = 12.9;

  // Slow two-armed spiral for the first half.
  let theta = Math.random() * TAU;
  for (let t = 0.5; t < 5.6; t += 0.135) {
    A.event(t, (R) => {
      for (let k = 0; k < 2; k++) {
        const a = theta + k * Math.PI;
        R.add({
          kind: k ? 'orb' : 'star', color: pal.star,
          x: cx + Math.cos(a) * 22, y: cy + Math.sin(a) * 22,
          vx: Math.cos(a) * 102 * S, vy: Math.sin(a) * 102 * S,
          r: 7.5, va: 2.5, life: 5.2,
        });
      }
      theta += 0.165;
    });
  }

  // Telegraphed beams in four quiet beats.
  const waves = [
    { at: 0.9, v: [0.2, 0.8], h: [] },
    { at: 3.9, v: [0.34], h: [0.24, 0.78] },
    { at: 6.6, v: [0.5], h: [0.26, 0.76] },
    { at: 9.1, v: [0.2, 0.8], h: [0.5] },
  ];
  for (const w of waves) {
    A.event(w.at, (R) => {
      w.v.forEach((f) => R.beam('v', f, 0.58, 0.34, 0.135));
      w.h.forEach((f) => R.beam('h', f, 0.58, 0.34, 0.175));
    });
  }

  // Aimed quills mark the beats between.
  const qs = [
    [2.55, 'L'], [5.05, 'R'], [7.55, 'L'], [10.35, 'R'], [10.7, 'T'],
  ];
  qs.forEach(([t, s], i) => {
    A.event(t, (R) => addAimedQuill(R, box, s, 315, 0.6, i === 4 ? 100 : 62, pal.quill));
  });

  // Rain, thinning while the beams are thickest.
  for (let t = 1.05; t < 10.8; t += 0.5) {
    A.event(t, (R) => addDrop(R, box, { speed: 165, color: pal.ink, kind: 'star' }));
  }

  // Final rings.
  A.event(11.2, (R) => addStarRing(R, box, { count: 10, speed: 86, radius: 26, color: pal.star }));
  A.event(11.5, (R) => addStarRing(R, box, { count: 10, speed: 80, radius: 26, color: pal.star, startAngle: Math.PI / 10 }));
};

/* Map attack kinds to friendly display names (used in the HUD). */
export const ATTACK_NAMES = {
  rain: 'FALLING INK',
  lanes: 'LINE EDIT',
  spiral: 'SPIRAL OF STARS',
  spiralFast: 'SPIRAL OF STARS',
  crosshatch: 'CROSSHATCH',
  crosshatchFast: 'CROSSHATCH',
  meteor: 'METEOR SHOWER',
  lastpage: 'THE LAST PAGE',
};

export const PATTERNS_BY_PHASE = {
  1: ['rain', 'lanes'],
  2: ['spiral', 'crosshatch', 'meteor'],
  3: ['lastpage', 'spiralFast', 'crosshatchFast'],
};

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

function starPath(ctx, x, y, outer, inner, points, rotation) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rotation + (i / (points * 2)) * TAU;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawQuill(ctx, b, time) {
  const color = b.color || '#ffd36b';
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.ang);
  // glow underlay
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 28, 12, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // feather body (tip points along +x, vane sweeps back)
  const grad = ctx.createLinearGradient(-26, 0, 18, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0.15)');
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, '#fff8e7');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.bezierCurveTo(6, -14, -18, -13, -28, -3);
  ctx.lineTo(-20, 0);
  ctx.lineTo(-28, 4);
  ctx.bezierCurveTo(-16, 13, 5, 12, 18, 0);
  ctx.closePath();
  ctx.fill();
  // shaft
  ctx.strokeStyle = 'rgba(20,14,40,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-22, 0);
  ctx.stroke();
  // vane slits
  ctx.strokeStyle = 'rgba(20,14,40,0.34)';
  ctx.lineWidth = 1.3;
  for (let i = -9; i <= 9; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 5, -7);
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 5, 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWarningQuill(ctx, b, box, time, phase) {
  const color = b.color || '#ffd36b';
  const pulse = 0.45 + 0.4 * Math.sin(time * 18 + b.seed);
  ctx.save();
  // telegraph line
  const len = Math.hypot(b.vx, b.vy) || 1;
  const ux = b.vx / len, uy = b.vy / len;
  // find how far the ray stays inside box
  let tmax = 0;
  if (Math.abs(ux) > 1e-4) {
    tmax = Math.min(tmax === 0 ? 9999 : tmax, Math.abs((ux > 0 ? box.x + box.w - b.x : box.x - b.x) / ux));
  }
  if (Math.abs(uy) > 1e-4) {
    tmax = Math.min(tmax === 0 ? 9999 : tmax, Math.abs((uy > 0 ? box.y + box.h - b.y : box.y - b.y) / uy));
  }
  if (!isFinite(tmax)) tmax = 80;
  ctx.globalAlpha = 0.34 + pulse * 0.3;
  ctx.strokeStyle = color;
  ctx.lineWidth = b.lane ? 3 : 1.6;
  ctx.setLineDash(b.lane ? [12, 9] : [5, 8]);
  ctx.lineDashOffset = -time * 60;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(b.x + ux * tmax, b.y + uy * tmax);
  ctx.stroke();
  ctx.setLineDash([]);
  // arrow chevrons at origin
  ctx.globalAlpha = 0.65 + pulse * 0.35;
  ctx.translate(b.x, b.y);
  ctx.rotate(b.ang);
  ctx.fillStyle = color;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(10 + i * 8, 0);
    ctx.lineTo(-2 + i * 8, -6);
    ctx.lineTo(1 + i * 8, 0);
    ctx.lineTo(-2 + i * 8, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBullet(ctx, b, time, phase) {
  const pal = palette(phase);
  const color = b.color || pal.star;
  if (b.kind === 'quill') {
    drawQuill(ctx, b, time);
    return;
  }
  ctx.save();
  if (b.kind === 'star') {
    ctx.translate(b.x, b.y);
    ctx.rotate(b.ang + time * 1.2);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 2.1, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 1.45, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    // dark rim + bright star
    ctx.fillStyle = phase >= 3 ? '#5b0b1c' : 'rgba(25,12,35,0.85)';
    starPath(ctx, 0, 0, b.r * 1.55, b.r * 0.68, 4, 0);
    ctx.fill();
    ctx.fillStyle = color;
    starPath(ctx, 0, 0, b.r * 1.28, b.r * 0.52, 4, 0);
    ctx.fill();
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath(); ctx.arc(-b.r * 0.2, -b.r * 0.22, b.r * 0.26, 0, TAU); ctx.fill();
  } else if (b.kind === 'ink') {
    // teardrop
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 2.3, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -b.r * 1.9);
    ctx.bezierCurveTo(b.r * 1.15, -b.r * 0.4, b.r * 1.05, b.r * 0.95, 0, b.r * 0.95);
    ctx.bezierCurveTo(-b.r * 1.05, b.r * 0.95, -b.r * 1.15, -b.r * 0.4, 0, -b.r * 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(22,13,40,0.9)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath(); ctx.ellipse(-b.r * 0.3, b.r * 0.05, b.r * 0.24, b.r * 0.45, 0.3, 0, TAU); ctx.fill();
  } else if (b.kind === 'page') {
    ctx.translate(b.x, b.y);
    ctx.rotate(b.ang + Math.sin(time * 4 + b.seed) * 0.3);
    ctx.globalAlpha = 0.18; ctx.fillStyle = color;
    ctx.fillRect(-b.r * 1.8, -b.r * 1.6, b.r * 3.6, b.r * 3.2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f6ecd6';
    ctx.fillRect(-b.r * 1.25, -b.r * 1.5, b.r * 2.5, b.r * 3);
    ctx.strokeStyle = phase === 3 ? '#ff5f6d' : '#6c5a9c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-b.r * 1.25, -b.r * 1.5, b.r * 2.5, b.r * 3);
  } else {
    // orb
    ctx.translate(b.x, b.y);
    ctx.globalAlpha = 0.15; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 2.2, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.32;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 1.45, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = phase >= 3 ? '#5b0b1c' : '#231039';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 1.1, 0, TAU); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.82, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath(); ctx.arc(-b.r * 0.25, -b.r * 0.25, b.r * 0.3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBeam(ctx, beam, box, time, phase) {
  const pal = palette(phase);
  const color = beam.axis === 'v' ? (phase === 3 ? '#ffe8e8' : pal.accent) : pal.quill;
  const x = beam.axis === 'v' ? box.x + beam.frac * box.w : box.x;
  const y = beam.axis === 'v' ? box.y : box.y + beam.frac * box.h;
  const w = beam.axis === 'v' ? beam.widthFrac * box.w : box.w;
  const h = beam.axis === 'v' ? box.h : beam.widthFrac * box.h;
  ctx.save();
  if (beam.warn > 0) {
    const p = 1 - beam.warn / beam.totalWarn;
    ctx.beginPath(); ctx.rect(x - w / 2, y - h / 2, w, h); ctx.clip();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.08 + 0.13 * p;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    // animated hatching
    ctx.globalAlpha = 0.2 + 0.32 * p + 0.12 * Math.sin(time * 24);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    const span = w + h;
    const off = (time * 90) % 22;
    for (let d = -span; d < span; d += 22) {
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + d + off, y - h / 2);
      ctx.lineTo(x - w / 2 + d + off - h, y + h / 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.35 * p;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 7]);
    ctx.strokeRect(x - w / 2 + 1.5, y - h / 2 + 1.5, Math.max(0, w - 3), Math.max(0, h - 3));
    ctx.setLineDash([]);
    // center warning line
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 20);
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (beam.axis === 'v') { ctx.moveTo(x, y); ctx.lineTo(x, y + h); }
    else { ctx.moveTo(x, y); ctx.lineTo(x + w, y); }
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (beam.active > 0) {
    const k = clamp(beam.active / beam.totalActive, 0, 1);
    const flicker = 0.86 + 0.14 * Math.sin(time * 55 + beam.frac * 40);
    const grow = 1 - k * 0.35;
    // outer glow
    ctx.globalAlpha = 0.22 * flicker;
    ctx.fillStyle = color;
    const gw = beam.axis === 'v' ? w * 1.7 * grow : w, gh = beam.axis === 'v' ? h : h * 1.7 * grow;
    ctx.fillRect(x + w / 2 - gw / 2, y + h / 2 - gh / 2, gw, gh);
    // body
    ctx.globalAlpha = 0.92;
    const bw = (beam.axis === 'v' ? w : w) * grow, bh = (beam.axis === 'v' ? h : h) * grow;
    ctx.fillStyle = color;
    ctx.fillRect(x + w / 2 - bw / 2, y + h / 2 - bh / 2, bw, bh);
    // white core
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = '#fffdf7';
    const cw = beam.axis === 'v' ? bw * 0.36 : bw, ch = beam.axis === 'v' ? bh : bh * 0.3;
    ctx.fillRect(x + w / 2 - cw / 2, y + h / 2 - ch / 2, cw, ch);
    // bright edges
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    if (beam.axis === 'v') {
      ctx.fillRect(x + w / 2 - bw / 2, y, 2.5, h);
      ctx.fillRect(x + w / 2 + bw / 2 - 2.5, y, 2.5, h);
    } else {
      ctx.fillRect(x, y + h / 2 - bh / 2, w, 2.5);
      ctx.fillRect(x, y + h / 2 + bh / 2 - 2.5, w, 2.5);
    }
  }
  ctx.restore();
}

export function drawAttack(ctx, A, time, phase) {
  const box = A.box;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  for (const beam of A.beams) if (!beam.dead) drawBeam(ctx, beam, box, time, phase);
  for (const b of A.bullets) {
    if (b.dead) continue;
    if (b.warn > 0) drawWarningQuill(ctx, b, box, time, phase);
  }
  for (const b of A.bullets) {
    if (b.dead || b.warn > 0) continue;
    ctx.globalAlpha = clamp(b.life / 0.45, 0, 1);
    drawBullet(ctx, b, time, phase);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* Draw a tiny phase-coloured preview icon for ACT menus etc. (unused placeholder kept for future patterns) */
export function starPathExport(ctx, x, y, r, rotation = 0) {
  starPath(ctx, x, y, r, r * 0.45, 5, rotation);
}
