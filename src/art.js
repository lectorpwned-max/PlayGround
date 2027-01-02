/* Underfall — visual art layer. Painted backdrops, pixel UI primitives, particles and effects. */

export const F = {
  pix: '"Pixelify Sans", "VT323", monospace',
  press: '"Press Start 2P", "VT323", monospace',
  vt: '"VT323", "Pixelify Sans", monospace',
};

export const assets = {
  title: new Image(),
  battle: new Image(),
};

export async function loadAssets() {
  const load = (img, src) => new Promise((resolve, reject) => {
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load ' + src));
    img.src = src;
  });
  await Promise.all([
    load(assets.title, './assets/title-art.webp'),
    load(assets.battle, './assets/battle-art.webp'),
  ]);
  if (document.fonts && document.fonts.ready) {
    try {
      await Promise.all([
        document.fonts.load('400 68px "Press Start 2P"'),
        document.fonts.load('16px "VT323"'),
        document.fonts.load('400 28px "Pixelify Sans"'),
        document.fonts.load('600 28px "Pixelify Sans"'),
        document.fonts.load('700 28px "Pixelify Sans"'),
      ]);
      await document.fonts.ready;
    } catch { /* fall back to system fonts */ }
  }
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function cutRect(ctx, x, y, w, h, cut = 8) {
  const c = Math.min(cut, w / 3, h / 3);
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

export function star(ctx, x, y, outer, inner, points = 5, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rotation + (i / (points * 2)) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawImageCover(ctx, img, dx, dy, dw, dh, fx = 0.5, fy = 0.5) {
  const s = Math.max(dw / img.width, dh / img.height);
  const w = img.width * s;
  const h = img.height * s;
  const x = dx - (w - dw) * fx;
  const y = dy - (h - dh) * fy;
  ctx.drawImage(img, x, y, w, h);
  return { x, y, w, h, s };
}

/* ------------------------------------------------------------------ */
/* Title                                                               */
/* ------------------------------------------------------------------ */

export function drawTitleBackdrop(ctx, layout, time) {
  const { W, H, portrait } = layout;
  ctx.fillStyle = '#05050c';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (portrait) {
    drawImageCover(ctx, assets.title, 0, 0, W, H, 0.64, 0.12);
  } else {
    drawImageCover(ctx, assets.title, 0, 0, W, H, 0.5, 0.5);
  }
  ctx.restore();

  // Deep gradient scrims for legibility.
  if (portrait) {
    let g = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    g.addColorStop(0, 'rgba(4,4,12,0.94)');
    g.addColorStop(0.55, 'rgba(4,4,12,0.72)');
    g.addColorStop(1, 'rgba(4,4,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.42);
    g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, 'rgba(4,4,12,0)');
    g.addColorStop(0.42, 'rgba(4,4,12,0.84)');
    g.addColorStop(1, 'rgba(4,4,12,0.98)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.5, W, H * 0.5);
  } else {
    let g = ctx.createLinearGradient(0, 0, W * 0.62, 0);
    g.addColorStop(0, 'rgba(4,4,12,0.95)');
    g.addColorStop(0.42, 'rgba(4,4,12,0.76)');
    g.addColorStop(0.78, 'rgba(4,4,12,0.22)');
    g.addColorStop(1, 'rgba(4,4,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    g = ctx.createLinearGradient(0, H - 170, 0, H);
    g.addColorStop(0, 'rgba(4,4,12,0)');
    g.addColorStop(1, 'rgba(4,4,12,0.92)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 170, W, 170);
    g = ctx.createLinearGradient(0, 0, 0, 110);
    g.addColorStop(0, 'rgba(4,4,12,0.7)');
    g.addColorStop(1, 'rgba(4,4,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 110);
  }

  // Vignette.
  const rg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.78);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  // Floating gold pages and dust in front of the painting.
  drawFloatingPages(ctx, { x: 0, y: 0, w: W, h: H }, time, portrait ? 7 : 11, 'rgba(255,226,164,', portrait ? 0.34 : 0.42);
  drawDust(ctx, { x: 0, y: 0, w: W, h: H }, time, portrait ? 26 : 42, ['255,224,150', '187,172,255'], 0.55);

  // Small crescent motif in the corner (a visual signature).
  ctx.save();
  ctx.globalAlpha = 0.55 + 0.15 * Math.sin(time * 1.6);
  ctx.fillStyle = '#ffe3a4';
  star(ctx, portrait ? W - 54 : W - 62, 54, 11, 4.5, 4, time * 0.2);
  ctx.fill();
  ctx.restore();
}

export function drawTitleLogo(ctx, cx, top, size, align, time, portrait) {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  // Eyebrow tag.
  ctx.font = `${portrait ? 23 : 25}px ${F.vt}`;
  ctx.fillStyle = '#cdbdf3';
  if ('letterSpacing' in ctx) ctx.letterSpacing = portrait ? '1.5px' : '2.5px';
  ctx.fillText('AN UNDERTALE-INSPIRED BOSS FIGHT', cx, top);
  ctx.letterSpacing = '0px';

  // Main logo with layered shadow and warm gradient fill.
  const logoY = top + (portrait ? 42 : 44);
  ctx.font = `${size}px ${F.press}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(size * 0.045)}px`;
  const w = ctx.measureText('UNDERFALL').width;
  const x0 = align === 'center' ? cx - w / 2 : cx;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText('UNDERFALL', x0 + size * 0.1, logoY + size * 0.11);
  ctx.fillStyle = '#241a4a';
  ctx.fillText('UNDERFALL', x0 + size * 0.055, logoY + size * 0.065);

  const grad = ctx.createLinearGradient(0, logoY, 0, logoY + size);
  grad.addColorStop(0, '#fffaf0');
  grad.addColorStop(0.48, '#ffe4a8');
  grad.addColorStop(0.52, '#ffbd63');
  grad.addColorStop(1, '#ffe9bf');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(255,176,82,0.5)';
  ctx.shadowBlur = 22 + 7 * Math.sin(time * 1.8);
  ctx.fillText('UNDERFALL', x0, logoY);
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // Subtitle.
  const subY = logoY + size + (portrait ? 22 : 24);
  ctx.font = `${portrait ? 25 : 29}px ${F.press}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = portrait ? '7px' : '9px';
  ctx.fillStyle = '#ffd36b';
  ctx.fillText('THE LAST PAGE', x0 + (portrait ? 3 : 4), subY);
  ctx.letterSpacing = '0px';

  // Ornamental rule with a four-point star.
  const lineY = subY + (portrait ? 50 : 56);
  const lineW = Math.min(w * 0.82, portrait ? 470 : 520);
  const lx = align === 'center' ? cx - lineW / 2 : x0;
  const lg = ctx.createLinearGradient(lx, 0, lx + lineW, 0);
  lg.addColorStop(0, 'rgba(255,211,107,0.05)');
  lg.addColorStop(0.25, 'rgba(255,211,107,0.85)');
  lg.addColorStop(0.5, 'rgba(255,246,220,1)');
  lg.addColorStop(0.75, 'rgba(255,211,107,0.85)');
  lg.addColorStop(1, 'rgba(255,211,107,0.05)');
  ctx.strokeStyle = lg;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, lineY);
  ctx.lineTo(lx + lineW, lineY);
  ctx.stroke();
  ctx.fillStyle = '#fff1c9';
  star(ctx, lx + lineW / 2, lineY, 9, 3.2, 4, time * 0.5);
  ctx.fill();
  ctx.restore();
  return lineY;
}

/* ------------------------------------------------------------------ */
/* Battle backdrop                                                     */
/* ------------------------------------------------------------------ */

export function drawBattleBackdrop(ctx, layout, phase, time) {
  const { W, H, portrait, panel, stage } = layout;
  ctx.fillStyle = '#05050c';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.beginPath();
  ctx.rect(stage.x, stage.y, stage.w, stage.h);
  ctx.clip();

  let m;
  if (portrait) {
    const r = drawImageCover(ctx, assets.battle, stage.x, stage.y, stage.w, stage.h, 0.5, 0.08);
    const k = r.w / 1280;
    m = { k, fx: r.x + 0.506 * r.w, fy: r.y + 0.224 * r.h, img: r };
  } else {
    const dw = W;
    const dh = (assets.battle.height / assets.battle.width) * W;
    ctx.drawImage(assets.battle, 0, 0, dw, dh);
    const k = dw / 1280;
    m = { k, fx: 0.506 * dw, fy: 0.224 * dh, img: { x: 0, y: 0, w: dw, h: dh } };
  }

  // Time-of-night colour grade.
  if (phase === 2) {
    ctx.fillStyle = 'rgba(80,10,28,0.22)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    const rg = ctx.createRadialGradient(m.fx, m.fy + 30 * m.k, 10, m.fx, m.fy + 30 * m.k, stage.w * (portrait ? 0.8 : 0.55));
    rg.addColorStop(0, 'rgba(255,74,80,0.16)');
    rg.addColorStop(0.5, 'rgba(255,74,80,0.04)');
    rg.addColorStop(1, 'rgba(60,0,18,0.34)');
    ctx.fillStyle = rg;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
  } else if (phase >= 3) {
    ctx.fillStyle = 'rgba(8,4,16,0.3)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    const rg = ctx.createRadialGradient(m.fx, m.fy + 40 * m.k, 20, m.fx, m.fy + 40 * m.k, stage.w * (portrait ? 0.86 : 0.58));
    rg.addColorStop(0, 'rgba(255,236,236,0.12)');
    rg.addColorStop(0.42, 'rgba(255,77,94,0.12)');
    rg.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = rg;
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
  }

  // Readability scrims top & bottom.
  let g = ctx.createLinearGradient(0, stage.y, 0, stage.y + (portrait ? 150 : 110));
  g.addColorStop(0, 'rgba(4,4,12,0.82)');
  g.addColorStop(1, 'rgba(4,4,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(stage.x, stage.y, stage.w, portrait ? 150 : 110);

  g = ctx.createLinearGradient(0, stage.y + stage.h - 150, 0, stage.y + stage.h);
  g.addColorStop(0, 'rgba(4,4,12,0)');
  g.addColorStop(1, 'rgba(4,4,12,0.82)');
  ctx.fillStyle = g;
  ctx.fillRect(stage.x, stage.y + stage.h - 150, stage.w, 150);

  // Cracks spreading over the mask as the fight escalates.
  if (phase >= 2) drawCracks(ctx, m, phase, time);

  // Living particles.
  drawFloatingPages(ctx, stage, time, portrait ? 6 : 9, phase >= 3 ? 'rgba(255,236,226,' : 'rgba(255,222,170,', phase >= 3 ? 0.3 : 0.36);
  drawDust(ctx, stage, time, portrait ? 28 : 42, phase >= 3 ? ['255,236,226', '255,120,132'] : phase === 2 ? ['255,192,120', '255,112,108'] : ['255,224,150', '178,160,255'], 0.6);

  if (phase >= 3) drawGlitch(ctx, stage, time, m);

  ctx.restore();

  // Soft vignette around the top corners.
  const vg = ctx.createLinearGradient(0, 0, portrait ? 160 : 240, 0);
  vg.addColorStop(0, 'rgba(3,3,9,0.55)');
  vg.addColorStop(1, 'rgba(3,3,9,0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, portrait ? 160 : 240, stage.h);
  const vg2 = ctx.createLinearGradient(W, 0, W - (portrait ? 160 : 240), 0);
  vg2.addColorStop(0, 'rgba(3,3,9,0.55)');
  vg2.addColorStop(1, 'rgba(3,3,9,0)');
  ctx.fillStyle = vg2;
  ctx.fillRect(W - (portrait ? 160 : 240), 0, portrait ? 160 : 240, stage.h);

  return m;
}

function drawCracks(ctx, m, phase, time) {
  const { k, fx, fy } = m;
  const pulse = 0.72 + 0.28 * Math.sin(time * 4.2);
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const primary = [
    [[-30, -52], [-20, -36], [-27, -25], [-11, -13], [-18, 1], [-5, 12]],
    [[-20, -36], [-35, -29]],
    [[22, -50], [13, -34], [20, -22], [9, -9]],
    [[8, 16], [20, 26], [14, 38], [25, 50]],
  ];
  const extra = [
    [[8, 16], [-4, 24], [2, 34], [-10, 46]],
    [[20, -22], [34, -16], [28, -4], [38, 6]],
    [[-18, 1], [-5, 5], [2, 1], [9, -9]],
    [[-34, 18], [-22, 22], [-16, 34]],
  ];
  const glow = phase >= 3 ? 'rgba(255,95,109,0.85)' : 'rgba(255,70,86,0.75)';
  const core = phase >= 3 ? '#fff3e6' : '#ff9a9f';

  ctx.shadowColor = glow;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = glow;
  ctx.lineWidth = 4.2;
  ctx.globalAlpha = 0.75 * pulse;
  for (const line of primary) {
    ctx.beginPath();
    line.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }
  if (phase >= 3) {
    for (const line of extra) {
      ctx.beginPath();
      line.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }
  }
  ctx.shadowBlur = 0;
  ctx.strokeStyle = core;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.9 * pulse;
  const all = phase >= 3 ? primary.concat(extra) : primary;
  for (const line of all) {
    ctx.beginPath();
    line.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }

  // Feverish eye-light behind the mask.
  const eyes = phase >= 3 ? [[-13, -11], [12, -12]] : [[-13, -11]];
  for (const [ex, ey] of eyes) {
    const er = 20 + 4 * Math.sin(time * 5 + ex);
    const rg = ctx.createRadialGradient(ex, ey, 0, ex, ey, er);
    rg.addColorStop(0, phase >= 3 ? 'rgba(255,250,244,0.95)' : 'rgba(255,110,110,0.85)');
    rg.addColorStop(0.35, 'rgba(255,70,90,0.55)');
    rg.addColorStop(1, 'rgba(255,40,70,0)');
    ctx.globalAlpha = 0.7 + 0.25 * Math.sin(time * 6 + ey);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGlitch(ctx, stage, time, m) {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const cyc = Math.sin(time * (2.1 + i * 0.37) + i * 17.3);
    if (cyc > 0.955) {
      const y = stage.y + ((i * 137.3 + Math.floor(time * 9) * 53) % stage.h);
      const h = 2 + (i % 3) * 3;
      ctx.globalAlpha = 0.1 + (cyc - 0.955) * 6;
      ctx.fillStyle = i % 2 ? '#ff5f6d' : '#fff3e6';
      ctx.fillRect(stage.x, y, stage.w, h);
      if (i === 1) {
        ctx.globalAlpha *= 0.7;
        ctx.fillStyle = '#5cd6ff';
        ctx.fillRect(stage.x + 18, y + 5, stage.w, 2);
      }
    }
  }
  // Subtle scanlines for the finale.
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = '#000';
  for (let y = stage.y; y < stage.y + stage.h; y += 6) ctx.fillRect(stage.x, y, stage.w, 2);
  ctx.restore();
}

function drawFloatingPages(ctx, region, time, count, colorPrefix, alpha) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 97.31;
    const speed = 9 + (i % 5) * 4;
    const spanX = region.w + 160;
    const spanY = region.h + 120;
    const x = region.x - 80 + ((seed * 3.7 + time * speed * 0.7) % spanX + spanX) % spanX;
    const y = region.y + spanY - ((seed * 5.1 + time * speed) % spanY + spanY) % spanY;
    const wob = Math.sin(time * 0.9 + i * 2.2) * 22;
    const rot = Math.sin(time * 0.7 + i * 1.7) * 0.6 + (i % 3 - 1) * 0.35;
    const w = 13 + (i % 4) * 4;
    const h = w * 1.28;
    ctx.save();
    ctx.translate(x + wob, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha * (0.55 + 0.35 * ((i * 7) % 5) / 5);
    ctx.fillStyle = colorPrefix + '0.9)';
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(w / 2 - 3, -h / 2);
    ctx.lineTo(w / 2, -h / 2 + 4);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha *= 0.42;
    ctx.strokeStyle = '#3b2c4e';
    ctx.lineWidth = 1;
    for (let l = 0; l < 3; l++) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2.5, -h / 2 + 5 + l * (h * 0.2));
      ctx.lineTo(w / 2 - 3, -h / 2 + 5 + l * (h * 0.2));
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawDust(ctx, region, time, count, rgbList, alpha) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 37.77;
    const speed = 6 + (i % 4) * 5;
    const x = region.x + ((seed * 9.1 + time * speed + Math.sin(time * 0.6 + i) * 18) % region.w + region.w) % region.w;
    const y = region.y + ((seed * 4.3 - time * speed * 0.8) % region.h + region.h) % region.h;
    const r = 0.8 + (i % 5) * 0.45;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * (0.8 + (i % 4) * 0.3) + i * 1.3));
    ctx.globalAlpha = alpha * tw * 0.5;
    ctx.fillStyle = `rgb(${rgbList[i % rgbList.length]})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* SOUL heart                                                          */
/* ------------------------------------------------------------------ */

const HEART_PATTERN = [
  '011000110',
  '111101111',
  '111111111',
  '111111111',
  '011111110',
  '001111100',
  '000111000',
  '000010000',
];

export function drawHeart(ctx, x, y, unit, opts = {}) {
  const { color = '#ff2f45', alpha = 1, glow = true, scaleY = 1, rotation = 0, outline = true } = opts;
  const cols = 9, rows = 8;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(1, scaleY);
  ctx.globalAlpha = alpha;
  const ox = -(cols * unit) / 2;
  const oy = -(rows * unit) / 2;
  if (glow) {
    ctx.shadowColor = 'rgba(255,47,69,0.9)';
    ctx.shadowBlur = unit * 5;
  }
  if (outline) {
    ctx.fillStyle = '#3a0710';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (HEART_PATTERN[r][c] === '1') {
          ctx.fillRect(ox + c * unit - unit * 0.22, oy + r * unit - unit * 0.22, unit * 1.44, unit * 1.44);
        }
      }
    }
  }
  ctx.fillStyle = color;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (HEART_PATTERN[r][c] === '1') ctx.fillRect(ox + c * unit, oy + r * unit, unit + 0.3, unit + 0.3);
    }
  }
  ctx.shadowBlur = 0;
  // shine
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillRect(ox + 1 * unit, oy + 1 * unit, unit * 1.5, unit * 0.8);
  ctx.globalAlpha = alpha * 0.36;
  ctx.fillStyle = '#ff9aa7';
  ctx.fillRect(ox + 5 * unit, oy + 2 * unit, unit * 2, unit * 0.8);
  ctx.restore();
}

export function drawShatter(ctx, x, y, unit, t, centerY) {
  // Seven shards of the SOUL scatter and fall.
  const shards = [
    [-2.2, -1.8, -2.6, -2.4, 0.9], [1.4, -2.0, 2.2, -2.6, 1.1], [-0.4, 0.1, 0.2, 0.4, 0.7],
    [2.0, 0.6, 2.9, 0.3, 0.8], [-2.4, 0.9, -3.1, 0.7, 1.0], [0.7, 1.9, 1.2, 2.4, 0.9], [-1.0, 2.2, -1.4, 2.7, 0.6],
  ];
  ctx.save();
  for (let i = 0; i < shards.length; i++) {
    const [dx, dy, vx, vy, size] = shards[i];
    const p = Math.min(1, t / 1.5);
    const px = x + dx * unit + vx * unit * 20 * p;
    const py = y + dy * unit + vy * unit * 14 * p + 240 * p * p + (centerY - y) * 0.25 * p * p;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * (i % 2 ? 3.2 : -2.7) + i);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1.2) / 0.8);
    ctx.fillStyle = i % 3 === 0 ? '#ff6a78' : '#ff2f45';
    ctx.shadowColor = 'rgba(255,47,69,0.8)';
    ctx.shadowBlur = 10;
    const s = unit * size * 3.1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, -s * 0.3);
    ctx.lineTo(s * 0.7, -s * 0.45);
    ctx.lineTo(s * 0.35, s * 0.55);
    ctx.lineTo(-s * 0.45, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* UI primitives                                                       */
/* ------------------------------------------------------------------ */

export function drawPanel(ctx, rect, opts = {}) {
  const { accent = '#fff8e7', fill = 'rgba(6,6,15,0.94)', cut = 10, shadow = true, alpha = 1, inner = true } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    cutRect(ctx, rect.x + 5, rect.y + 6, rect.w, rect.h, cut);
    ctx.fill();
  }
  cutRect(ctx, rect.x, rect.y, rect.w, rect.h, cut);
  ctx.fillStyle = fill;
  ctx.fill();
  // Subtle top glass sheen.
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + Math.min(90, rect.h * 0.5));
  g.addColorStop(0, 'rgba(255,255,255,0.065)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  cutRect(ctx, rect.x, rect.y, rect.w, rect.h, cut);
  ctx.fillStyle = g;
  ctx.fill();
  // Border.
  cutRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, cut - 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'miter';
  ctx.stroke();
  if (inner) {
    cutRect(ctx, rect.x + 9, rect.y + 9, rect.w - 18, rect.h - 18, Math.max(2, cut - 5));
    ctx.strokeStyle = 'rgba(255,248,231,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawButton(ctx, rect, opts) {
  const {
    label = '', sub = '', icon = null, color = '#ffd36b', selected = false, disabled = false,
    font = 'press', fontSize = null, alpha = 1, time = 0, badge = null, iconSize = null,
  } = opts;
  const r = rect;
  ctx.save();
  ctx.globalAlpha = alpha;

  if (selected && !disabled) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 22 + 6 * Math.sin(time * 5);
    cutRect(ctx, r.x, r.y, r.w, r.h, 9);
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, color);
    g.addColorStop(0.55, color);
    g.addColorStop(1, '#fff6df');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    cutRect(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 8);
    ctx.strokeStyle = '#fffdf7';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // little arrow marker to the left
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.moveTo(r.x - 9, r.y + r.h / 2 - 8);
    ctx.lineTo(r.x - 1, r.y + r.h / 2);
    ctx.lineTo(r.x - 9, r.y + r.h / 2 + 8);
    ctx.closePath();
    ctx.fill();
  } else {
    cutRect(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.022)' : 'rgba(255,255,255,0.045)';
    ctx.fill();
    cutRect(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 8);
    ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.14)' : 'rgba(255,248,231,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (!disabled) {
      // thin accent corner
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r.x + 2, r.y + 26);
      ctx.lineTo(r.x + 2, r.y + 10);
      ctx.lineTo(r.x + 10, r.y + 2);
      ctx.lineTo(r.x + 26, r.y + 2);
      ctx.stroke();
    }
  }

  const fg = selected && !disabled ? '#0b0816' : disabled ? 'rgba(255,248,231,0.32)' : '#fff8e7';
  const iconCol = selected && !disabled ? '#0b0816' : disabled ? 'rgba(255,248,231,0.3)' : color;
  const hasIcon = Boolean(icon);
  const isz = iconSize || Math.min(34, r.h * 0.42);
  const leftPad = 16;
  let textX = r.x + leftPad;
  if (hasIcon) {
    drawIcon(ctx, icon, r.x + 14 + isz / 2, r.y + r.h / 2, isz, iconCol);
    textX = r.x + 24 + isz;
  }
  const centered = Boolean(opts.center) && !hasIcon;
  const maxTextW = centered ? r.w - 24 : r.x + r.w - textX - 12;
  let fs = fontSize;
  if (!fs) {
    if (font === 'press') {
      const probe = centered ? Math.min(18, r.h * 0.32) : 17;
      ctx.font = `${probe}px ${F.press}`;
      const w = ctx.measureText(label).width;
      fs = Math.min(probe, Math.max(9, (probe * maxTextW) / Math.max(1, w)));
    } else {
      const probe = 26;
      ctx.font = `600 ${probe}px ${F.pix}`;
      const w = ctx.measureText(label).width;
      fs = Math.min(probe, Math.max(15, (probe * maxTextW) / Math.max(1, w)));
    }
  }
  ctx.font = font === 'press' ? `${fs}px ${F.press}` : `600 ${fs}px ${F.pix}`;
  ctx.textAlign = centered ? 'center' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  if (centered) {
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  } else if (sub) {
    ctx.fillText(label, textX, r.y + r.h / 2 - 10);
    ctx.font = `600 ${Math.max(14, Math.min(18, r.h * 0.2))}px ${F.pix}`;
    ctx.fillStyle = selected && !disabled ? 'rgba(11,8,22,0.72)' : disabled ? 'rgba(255,248,231,0.24)' : 'rgba(255,248,231,0.58)';
    ctx.fillText(sub, textX, r.y + r.h / 2 + 15);
  } else {
    ctx.fillText(label, textX, r.y + r.h / 2 + 1);
  }

  if (badge) {
    ctx.font = `600 15px ${F.pix}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = selected && !disabled ? 'rgba(11,8,22,0.72)' : disabled ? 'rgba(255,248,231,0.28)' : color;
    ctx.fillText(badge, r.x + r.w - 12, r.y + r.h - 18);
  }
  ctx.restore();
}

export function drawIcon(ctx, name, cx, cy, size, color) {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2.2, size * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (name === 'fight') {
    // A swift diagonal blade with a slash arc.
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, s * 0.62);
    ctx.lineTo(-s * 0.1, -s * 0.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, s * 0.34);
    ctx.lineTo(s * 0.22, s * 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, s * 0.62);
    ctx.lineTo(-s * 0.12, s * 0.95);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(s * 0.15, -s * 0.1, s * 0.95, -1.1, 0.4);
    ctx.stroke();
  } else if (name === 'act') {
    roundRect(ctx, -s * 0.95, -s * 0.82, s * 1.9, s * 1.32, s * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, s * 0.5);
    ctx.lineTo(-s * 0.55, s * 0.98);
    ctx.lineTo(s * 0.1, s * 0.5);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * s * 0.48, -s * 0.16, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (name === 'item') {
    // Wrapped candy.
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.52, s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, 0);
    ctx.lineTo(-s * 1.02, -s * 0.5);
    ctx.lineTo(-s * 0.94, 0);
    ctx.lineTo(-s * 1.02, s * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.46, 0);
    ctx.lineTo(s * 1.02, -s * 0.5);
    ctx.lineTo(s * 0.94, 0);
    ctx.lineTo(s * 1.02, s * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.42);
    ctx.lineTo(s * 0.28, -s * 0.1);
    ctx.stroke();
  } else if (name === 'mercy') {
    const hs = s * 0.74;
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.95);
    ctx.bezierCurveTo(-hs * 1.5, -hs * 0.15, -hs * 0.92, -hs * 1.22, 0, -hs * 0.42);
    ctx.bezierCurveTo(hs * 0.92, -hs * 1.22, hs * 1.5, -hs * 0.15, 0, hs * 0.95);
    ctx.closePath();
    ctx.stroke();
    star(ctx, 0, -hs * 0.08, hs * 0.38, hs * 0.15, 4, 0);
    ctx.fill();
  } else if (name === 'check') {
    ctx.beginPath();
    ctx.arc(-s * 0.15, -s * 0.15, s * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.3, s * 0.3);
    ctx.lineTo(s * 0.9, s * 0.9);
    ctx.stroke();
  } else if (name === 'joke') {
    // Smiling mask.
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-s * 0.32, -s * 0.18, s * 0.1, 0, Math.PI * 2);
    ctx.arc(s * 0.32, -s * 0.18, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, s * 0.08, s * 0.48, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (name === 'listen') {
    // Ear-ish sound waves.
    ctx.beginPath();
    ctx.arc(-s * 0.5, 0, s * 0.28, -1.1, 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-s * 0.5, 0, s * 0.58, -1.0, 1.0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-s * 0.5, 0, s * 0.88, -0.9, 0.9);
    ctx.stroke();
  } else if (name === 'remember') {
    star(ctx, 0, 0, s * 0.95, s * 0.4, 5, -Math.PI / 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(s * 0.2, -s * 0.14, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === 'spare') {
    // Dove-like wing / open heart.
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, s * 0.4);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.1, s * 0.1, -s * 0.75);
    ctx.quadraticCurveTo(s * 0.25, -s * 0.15, s * 0.9, s * 0.05);
    ctx.quadraticCurveTo(s * 0.1, s * 0.25, -s * 0.25, s * 0.85);
    ctx.quadraticCurveTo(-s * 0.35, s * 0.45, -s * 0.85, s * 0.4);
    ctx.closePath();
    ctx.fill();
  } else if (name === 'flee') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.8, 0);
    ctx.lineTo(-s * 0.1, -s * 0.55);
    ctx.lineTo(-s * 0.1, -s * 0.22);
    ctx.lineTo(s * 0.85, -s * 0.22);
    ctx.lineTo(s * 0.85, s * 0.22);
    ctx.lineTo(-s * 0.1, s * 0.22);
    ctx.lineTo(-s * 0.1, s * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (name === 'sound') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, -s * 0.28);
    ctx.lineTo(-s * 0.4, -s * 0.28);
    ctx.lineTo(s * 0.1, -s * 0.75);
    ctx.lineTo(s * 0.1, s * 0.75);
    ctx.lineTo(-s * 0.4, s * 0.28);
    ctx.lineTo(-s * 0.9, s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.15, 0, s * 0.55, -0.8, 0.8);
    ctx.stroke();
  } else if (name === 'mute') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, -s * 0.28);
    ctx.lineTo(-s * 0.4, -s * 0.28);
    ctx.lineTo(s * 0.1, -s * 0.75);
    ctx.lineTo(s * 0.1, s * 0.75);
    ctx.lineTo(-s * 0.4, s * 0.28);
    ctx.lineTo(-s * 0.9, s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.35, -s * 0.35);
    ctx.lineTo(s * 0.95, s * 0.35);
    ctx.moveTo(s * 0.95, -s * 0.35);
    ctx.lineTo(s * 0.35, s * 0.35);
    ctx.stroke();
  } else if (name === 'heart') {
    const hs = s * 0.84;
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.92);
    ctx.bezierCurveTo(-hs * 1.5, -hs * 0.15, -hs * 0.92, -hs * 1.22, 0, -hs * 0.42);
    ctx.bezierCurveTo(hs * 0.92, -hs * 1.22, hs * 1.5, -hs * 0.15, 0, hs * 0.92);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawStatBar(ctx, x, y, w, h, frac, opts = {}) {
  const { fill = '#ffd36b', fill2 = '#ff8a5c', bg = 'rgba(255,255,255,0.1)', border = 'rgba(255,248,231,0.5)', cut = 4, ghost = null } = opts;
  ctx.save();
  cutRect(ctx, x, y, w, h, cut);
  ctx.fillStyle = bg;
  ctx.fill();
  if (ghost != null && ghost > frac) {
    ctx.save();
    cutRect(ctx, x, y, w, h, cut);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.46)';
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ghost)), h);
    ctx.restore();
  }
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 0) {
    ctx.save();
    cutRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(1, cut - 1));
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, fill2);
    g.addColorStop(1, fill);
    ctx.fillStyle = g;
    ctx.fillRect(x + 2, y + 2, fw, h - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 2, y + 2, fw, Math.max(2, h * 0.24));
    ctx.restore();
  }
  cutRect(ctx, x + 1, y + 1, w - 2, h - 2, cut);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Endings & game over backdrops                                       */
/* ------------------------------------------------------------------ */

function ridge(ctx, W, H, baseY, amp, seed, color, step = 48) {
  ctx.beginPath();
  ctx.moveTo(-10, H);
  for (let x = -10; x <= W + step; x += step) {
    const y = baseY + Math.sin(x * 0.008 + seed) * amp + Math.sin(x * 0.021 + seed * 2.3) * amp * 0.38;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + step, H);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawEndingBackdrop(ctx, layout, scene, time) {
  const { W, H, portrait, panel } = layout;
  // The ending text occupies the lower/left portion; keep the artwork atmospheric.
  if (scene === 'dawn') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b0b26');
    g.addColorStop(0.32, '#2d2358');
    g.addColorStop(0.56, '#8d4d7e');
    g.addColorStop(0.74, '#f0a06e');
    g.addColorStop(0.9, '#ffd89b');
    g.addColorStop(1, '#3a2440');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const sx = W * (portrait ? 0.5 : 0.7);
    const sy = H * (portrait ? 0.3 : 0.5);
    const sr = Math.min(W, H) * (portrait ? 0.28 : 0.23);
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.4);
    halo.addColorStop(0, 'rgba(255,238,196,0.85)');
    halo.addColorStop(0.3, 'rgba(255,190,128,0.35)');
    halo.addColorStop(1, 'rgba(255,170,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    // soft sun rays
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = 0.1;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6 + Math.sin(time * 0.1 + i) * 0.02);
      const rg = ctx.createLinearGradient(0, 0, sr * 5, 0);
      rg.addColorStop(0, 'rgba(255,240,200,0.9)');
      rg.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(sr * 0.4, -sr * 0.16);
      ctx.lineTo(sr * 5, -sr * 0.6);
      ctx.lineTo(sr * 5, sr * 0.6);
      ctx.lineTo(sr * 0.4, sr * 0.16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#fff3d2';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(50,30,80,0.35)';
    for (let i = 0; i < 4; i++) {
      const cw = W * (0.22 + i * 0.06);
      const cx = ((i * 0.31 * W + time * 4) % (W + cw)) - cw / 2;
      const cy = H * (0.52 + i * 0.045);
      roundRect(ctx, cx, cy, cw, 16 + i * 3, 20);
      ctx.fill();
    }
    ridge(ctx, W, H, H * 0.77, 24, 1.2, '#3c2a5c');
    ridge(ctx, W, H, H * 0.84, 34, 4.1, '#231a3e');
    ridge(ctx, W, H, H * 0.93, 26, 7.7, '#130f24');
    // an open book on the horizon
    ctx.save();
    ctx.translate(W * (portrait ? 0.5 : 0.7), H * 0.84);
    ctx.fillStyle = 'rgba(255,240,205,0.8)';
    ctx.beginPath();
    ctx.moveTo(-90, 12); ctx.quadraticCurveTo(-40, -12, 0, 6); ctx.quadraticCurveTo(40, -12, 90, 12);
    ctx.lineTo(80, 44); ctx.quadraticCurveTo(36, 24, 0, 40); ctx.quadraticCurveTo(-36, 24, -80, 44); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,40,70,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 40); ctx.stroke();
    ctx.restore();
    drawFloatingPages(ctx, { x: 0, y: 0, w: W, h: H }, time, portrait ? 12 : 20, 'rgba(255,240,200,', 0.55);
    drawDust(ctx, { x: 0, y: 0, w: W, h: H }, time, portrait ? 26 : 46, ['255,236,180', '255,180,130'], 0.6);
  } else if (scene === 'warm') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#140f2b');
    g.addColorStop(0.38, '#3c234b');
    g.addColorStop(0.66, '#9a4d55');
    g.addColorStop(0.86, '#e9a066');
    g.addColorStop(1, '#2a1a30');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const sx = W * (portrait ? 0.52 : 0.72);
    const sy = H * (portrait ? 0.27 : 0.42);
    const sr = Math.min(W, H) * (portrait ? 0.17 : 0.16);
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 3);
    halo.addColorStop(0, 'rgba(255,212,150,0.55)');
    halo.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    // setting crescent: draw bright disk, mask offset disk
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#ffe7b8';
    ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    ctx.fillStyle = '#2b1c45';
    ctx.beginPath(); ctx.arc(sx + sr * 0.42, sy - sr * 0.15, sr * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ridge(ctx, W, H, H * 0.77, 30, 2.4, '#36234b');
    ridge(ctx, W, H, H * 0.86, 38, 5.9, '#1d1532');
    // drifting paper lanterns
    for (let i = 0; i < (portrait ? 9 : 16); i++) {
      const px = ((i * 173.1 + time * (7 + (i % 4) * 3)) % (W + 80)) - 40;
      const py = H * (0.28 + ((i * 0.137) % 0.55)) + Math.sin(time * 0.7 + i) * 14;
      const s = 5 + (i % 4) * 2.2;
      const lg = ctx.createRadialGradient(px, py, 0, px, py, s * 5);
      lg.addColorStop(0, 'rgba(255,214,140,0.45)');
      lg.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(px, py, s * 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,232,184,0.9)';
      ctx.fillRect(px - s * 0.5, py - s * 0.7, s, s * 1.4);
    }
    drawFloatingPages(ctx, { x: 0, y: 0, w: W, h: H }, time, portrait ? 9 : 14, 'rgba(255,222,170,', 0.4);
  } else {
    // ash / neutral ending
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#06060b');
    g.addColorStop(0.5, '#15131b');
    g.addColorStop(1, '#242126');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const sx = W * (portrait ? 0.5 : 0.7);
    const sy = H * (portrait ? 0.28 : 0.38);
    const sr = Math.min(W, H) * 0.15;
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.6);
    halo.addColorStop(0, 'rgba(190,188,196,0.22)');
    halo.addColorStop(1, 'rgba(120,120,130,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(200,198,206,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(18,17,22,0.9)';
    ctx.beginPath(); ctx.arc(sx + sr * 0.34, sy - sr * 0.12, sr * 0.94, 0, Math.PI * 2); ctx.fill();
    ridge(ctx, W, H, H * 0.8, 22, 3.3, '#17151c');
    ridge(ctx, W, H, H * 0.9, 30, 6.4, '#0c0b10');
    // falling ash
    ctx.save();
    for (let i = 0; i < (portrait ? 40 : 70); i++) {
      const px = ((i * 97.3 + time * (6 + i % 5)) % (W + 40)) - 20;
      const py = ((i * 53.7 + time * (22 + (i % 6) * 7)) % (H + 40)) - 20;
      ctx.globalAlpha = 0.14 + (i % 4) * 0.08;
      ctx.fillStyle = i % 7 === 0 ? '#d8d5de' : '#8b8892';
      if (i % 9 === 0) {
        ctx.save();
        ctx.translate(px, py); ctx.rotate(time + i); ctx.fillRect(-5, -3.5, 10, 7);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(px, py, 1 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    // The fallen quill.
    ctx.save();
    ctx.translate(W * (portrait ? 0.5 : 0.68), H * 0.9);
    ctx.rotate(-0.32);
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#9a97a0';
    ctx.beginPath();
    ctx.moveTo(-70, 0); ctx.quadraticCurveTo(-30, -16, 30, -8); ctx.quadraticCurveTo(62, -4, 82, -14);
    ctx.quadraticCurveTo(40, 12, -20, 12); ctx.quadraticCurveTo(-52, 10, -70, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#59565f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-78, 2); ctx.lineTo(96, -22); ctx.stroke();
    ctx.restore();
  }

  // Readability scrim (left in landscape, top/bottom in portrait).
  if (portrait) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(4,4,10,0.15)');
    g.addColorStop(0.42, 'rgba(4,4,10,0.82)');
    g.addColorStop(0.62, 'rgba(5,5,12,0.94)');
    g.addColorStop(1, 'rgba(5,5,12,0.98)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, W * 0.72, 0);
    g.addColorStop(0, 'rgba(4,4,10,0.94)');
    g.addColorStop(0.45, 'rgba(4,4,10,0.8)');
    g.addColorStop(0.8, 'rgba(4,4,10,0.18)');
    g.addColorStop(1, 'rgba(4,4,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createLinearGradient(0, H - 120, 0, H);
    g2.addColorStop(0, 'rgba(4,4,10,0)');
    g2.addColorStop(1, 'rgba(4,4,10,0.9)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, H - 120, W, 120);
  }
  const rg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
}

export function drawGameOverBackdrop(ctx, layout, time) {
  const { W, H } = layout;
  ctx.fillStyle = '#05050a';
  ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(W / 2, H * 0.44, 10, W / 2, H * 0.44, Math.max(W, H) * 0.7);
  rg.addColorStop(0, 'rgba(86,10,24,0.55)');
  rg.addColorStop(0.45, 'rgba(26,6,16,0.4)');
  rg.addColorStop(1, 'rgba(3,3,8,1)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  // broken-glass cracks radiating from the heart
  ctx.save();
  ctx.translate(W / 2, H * 0.4);
  ctx.strokeStyle = 'rgba(255,90,104,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const len = Math.min(W, H) * (0.3 + ((i * 37) % 40) / 100);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.lineTo(Math.cos(a + 0.06) * len * 0.45, Math.sin(a + 0.06) * len * 0.45);
    ctx.lineTo(Math.cos(a - 0.05) * len * 0.72, Math.sin(a - 0.05) * len * 0.72);
    ctx.lineTo(Math.cos(a + 0.03) * len, Math.sin(a + 0.03) * len);
    ctx.stroke();
  }
  ctx.restore();
  // slow crimson dust rising
  drawDust(ctx, { x: 0, y: 0, w: W, h: H }, time, 34, ['255,90,104', '130,100,180'], 0.45);
}

export function drawFloatingPagesPublic(ctx, region, time, count, colorPrefix, alpha) {
  drawFloatingPages(ctx, region, time, count, colorPrefix, alpha);
}

export function drawDustPublic(ctx, region, time, count, rgbList, alpha) {
  drawDust(ctx, region, time, count, rgbList, alpha);
}
