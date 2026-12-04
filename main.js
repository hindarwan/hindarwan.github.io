/*
 * this.life -> afterlife
 * A blinking cursor on the horizon types small pieces of code.
 * Each piece drifts upward and, if it travels far enough, becomes a star.
 * Above it all, an eight-pointed star slowly draws itself.
 */
(() => {
  'use strict';

  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const GLYPHS = '{}()[]<>/;=+*&|!?:.#01λ→⌘$%~^'.split('');
  const GOLD = [217, 180, 106];
  const CYAN = [150, 225, 235];

  let W = 0, H = 0, DPR = 1, S = 1; // S = scale unit (min side)
  let bg = null, moon = null;
  let horizonY = 0, cursorX = 0;

  const glyphs = [];
  const stars = [];
  const ripples = [];
  const MAX_STARS = 320;

  const pointer = { x: -9999, y: -9999, active: false };

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /* ---------- static layers (rebuilt on resize) ---------- */

  function buildBackground() {
    bg = document.createElement('canvas');
    bg.width = W * DPR;
    bg.height = H * DPR;
    const b = bg.getContext('2d');
    b.scale(DPR, DPR);

    const sky = b.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#04060f');
    sky.addColorStop(0.45, '#0a1230');
    sky.addColorStop(horizonY / H, '#16224a');
    sky.addColorStop(Math.min(1, horizonY / H + 0.001), '#070b1c');
    sky.addColorStop(1, '#03050c');
    b.fillStyle = sky;
    b.fillRect(0, 0, W, H);

    // warm glow on the horizon, like a dawn that has not arrived yet
    const glow = b.createRadialGradient(cursorX, horizonY, 0, cursorX, horizonY, S * 0.9);
    glow.addColorStop(0, 'rgba(240,170,90,0.20)');
    glow.addColorStop(0.35, 'rgba(180,90,120,0.07)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = glow;
    b.fillRect(0, 0, W, H);

    // horizon line
    const line = b.createLinearGradient(0, 0, W, 0);
    line.addColorStop(0, 'rgba(255,210,150,0)');
    line.addColorStop(0.5, 'rgba(255,210,150,0.45)');
    line.addColorStop(1, 'rgba(255,210,150,0)');
    b.fillStyle = line;
    b.fillRect(0, horizonY, W, 1);
  }

  function buildMoon() {
    const r = Math.max(14, S * 0.04);
    const size = Math.ceil(r * 8);
    moon = document.createElement('canvas');
    moon.width = size * DPR;
    moon.height = size * DPR;
    moon.r = r;
    moon.size = size;
    const m = moon.getContext('2d');
    m.scale(DPR, DPR);
    const c = size / 2;

    // crescent: full disc minus an offset disc
    const crescent = document.createElement('canvas');
    crescent.width = size * DPR;
    crescent.height = size * DPR;
    const k = crescent.getContext('2d');
    k.scale(DPR, DPR);
    k.fillStyle = '#fff1cf';
    k.beginPath();
    k.arc(c, c, r, 0, Math.PI * 2);
    k.fill();
    k.globalCompositeOperation = 'destination-out';
    k.beginPath();
    k.arc(c + r * 0.42, c - r * 0.22, r * 0.9, 0, Math.PI * 2);
    k.fill();

    // wide soft glow that follows the crescent shape, then the crescent itself
    m.globalAlpha = 0.8;
    m.filter = `blur(${Math.round(r * 0.9)}px)`;
    m.drawImage(crescent, 0, 0, size, size);
    m.filter = 'none';
    m.globalAlpha = 1;
    m.drawImage(crescent, 0, 0, size, size);
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    S = Math.min(W, H);
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    horizonY = H * 0.8;
    cursorX = W / 2;

    buildBackground();
    buildMoon();

    // keep existing stars on screen after a resize
    for (const s of stars) {
      s.x = Math.min(s.x, W);
      s.y = Math.min(s.y, horizonY - 10);
    }
  }

  /* ---------- particles ---------- */

  function spawnGlyph(x, y, burst) {
    const angle = burst ? rand(0, Math.PI * 2) : rand(-Math.PI * 0.62, -Math.PI * 0.38);
    const speed = burst ? rand(0.6, 2.4) : rand(0.25, 0.7);
    glyphs.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ch: pick(GLYPHS),
      size: rand(10, 17) * Math.max(0.8, S / 900),
      phase: rand(0, Math.PI * 2),
      age: 0,
      // height (fraction of the sky) at which this glyph turns into a star
      target: rand(0.05, 0.62) * horizonY,
      spin: rand(-0.01, 0.01),
      rot: 0,
    });
  }

  function becomeStar(g) {
    stars.push({
      x: g.x,
      y: g.y,
      r: rand(0.6, 1.8),
      tw: rand(0, Math.PI * 2),
      speed: rand(0.6, 2.2),
      born: 0,
      warm: Math.random() < 0.18,
    });
    if (stars.length > MAX_STARS) stars[0].dying = true;
  }

  function seedSky() {
    for (let i = 0; i < 90; i++) {
      stars.push({
        x: rand(0, W),
        y: Math.random() ** 1.4 * horizonY * 0.85,
        r: rand(0.4, 1.4),
        tw: rand(0, Math.PI * 2),
        speed: rand(0.5, 2),
        born: 1,
        warm: Math.random() < 0.12,
      });
    }
  }

  /* ---------- drawing ---------- */

  function drawMoon(t) {
    if (!moon) return;
    const x = W * 0.82, y = H * 0.17 + Math.sin(t * 0.00015) * 4;
    ctx.drawImage(moon, x - moon.size / 2, y - moon.size / 2, moon.size, moon.size);
  }

  // eight-pointed star (two overlapping squares) with rings and rays
  function drawGeometry(t) {
    const cx = W / 2;
    const cy = horizonY * 0.5;
    const R = S * 0.27;
    const draw = reduceMotion ? 1 : Math.min(1, t / 9000); // draw-in progress
    const breathe = 0.5 + 0.5 * Math.sin(t * 0.0006);
    const rot = reduceMotion ? 0 : t * 0.00004;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(GOLD, 0.10 + 0.08 * breathe);
    ctx.shadowColor = rgba(GOLD, 0.5);
    ctx.shadowBlur = 8;

    const dashed = (len, fn) => {
      ctx.setLineDash([len * draw, len]);
      ctx.beginPath();
      fn();
      ctx.stroke();
    };

    // outer and inner circles
    dashed(Math.PI * 2 * R * 1.08, () => ctx.arc(0, 0, R * 1.08, 0, Math.PI * 2));
    dashed(Math.PI * 2 * R * 0.42, () => ctx.arc(0, 0, R * 0.42, 0, Math.PI * 2));

    // two squares -> eight-pointed star
    for (let k = 0; k < 2; k++) {
      const a0 = k * Math.PI / 4;
      dashed(R * Math.SQRT2 * 4, () => {
        for (let i = 0; i <= 4; i++) {
          const a = a0 + i * Math.PI / 2;
          const px = Math.cos(a) * R, py = Math.sin(a) * R;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
      });
    }

    // inner octagram {8/3}
    const r2 = R * 0.62;
    dashed(r2 * 8 * 1.85, () => {
      for (let i = 0; i <= 8; i++) {
        const a = (i * 3 * Math.PI * 2) / 8 + Math.PI / 8;
        const px = Math.cos(a) * r2, py = Math.sin(a) * r2;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
    });

    // sixteen rays, fading outward
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - rot * 3;
      const r0 = R * 1.14, r1 = R * (1.14 + 0.12 * draw * (i % 2 ? 0.6 : 1));
      const grad = ctx.createLinearGradient(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1);
      grad.addColorStop(0, rgba(GOLD, 0.16 * breathe));
      grad.addColorStop(1, rgba(GOLD, 0));
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // centre point
    ctx.fillStyle = rgba(GOLD, 0.25 + 0.35 * breathe);
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStars(t, dt) {
    ctx.save();
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      if (s.born < 1) s.born = Math.min(1, s.born + dt * 0.0012);
      if (s.dying) {
        s.fade = (s.fade ?? 1) - dt * 0.0008;
        if (s.fade <= 0) { stars.splice(i, 1); continue; }
      }
      const tw = 0.55 + 0.45 * Math.sin(t * 0.001 * s.speed + s.tw);
      const a = tw * s.born * (s.fade ?? 1);
      const col = s.warm ? GOLD : [225, 235, 255];

      // flash when freshly born
      const flash = (1 - s.born) * 6;
      ctx.fillStyle = rgba(col, a);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r + flash, 0, Math.PI * 2);
      ctx.fill();

      if (s.r > 1.3) {
        ctx.strokeStyle = rgba(col, a * 0.35);
        ctx.beginPath();
        ctx.moveTo(s.x - s.r * 4, s.y);
        ctx.lineTo(s.x + s.r * 4, s.y);
        ctx.moveTo(s.x, s.y - s.r * 4);
        ctx.lineTo(s.x, s.y + s.r * 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // stars near the pointer join into a passing constellation
  function drawConstellation() {
    if (!pointer.active) return;
    const reach = S * 0.2;
    const near = [];
    for (const s of stars) {
      const d = Math.hypot(s.x - pointer.x, s.y - pointer.y);
      if (d < reach) near.push({ s, d });
    }
    near.sort((a, b) => a.d - b.d);
    const pts = near.slice(0, 7);
    ctx.save();
    ctx.lineWidth = 0.7;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const alpha = 0.35 * (1 - a.d / reach);
      ctx.strokeStyle = rgba(CYAN, alpha);
      ctx.beginPath();
      ctx.moveTo(pointer.x, pointer.y);
      ctx.lineTo(a.s.x, a.s.y);
      ctx.stroke();
      if (i > 0) {
        const b = pts[i - 1];
        ctx.strokeStyle = rgba(CYAN, alpha * 0.6);
        ctx.beginPath();
        ctx.moveTo(b.s.x, b.s.y);
        ctx.lineTo(a.s.x, a.s.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function updateGlyphs(dt) {
    const k = dt / 16.67;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = glyphs.length - 1; i >= 0; i--) {
      const g = glyphs[i];
      g.age += dt;

      // gentle sway and slight upward pull
      g.vx += Math.sin(g.age * 0.002 + g.phase) * 0.004 * k;
      g.vy -= 0.002 * k;
      g.vx *= 0.995;
      g.vy *= 0.997;

      // pointer pushes glyphs aside
      if (pointer.active) {
        const dx = g.x - pointer.x, dy = g.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        const R = S * 0.12;
        if (d2 < R * R && d2 > 1) {
          const d = Math.sqrt(d2);
          const f = (1 - d / R) * 0.35 * k;
          g.vx += (dx / d) * f;
          g.vy += (dy / d) * f;
        }
      }

      g.x += g.vx * k;
      g.y += g.vy * k;
      g.rot += g.spin * k;

      // progress from horizon to its target height
      const p = Math.max(0, Math.min(1, (horizonY - g.y) / (horizonY - g.target)));
      if (p >= 1) {
        becomeStar(g);
        glyphs.splice(i, 1);
        continue;
      }
      if (g.x < -50 || g.x > W + 50 || g.y > H + 50) {
        glyphs.splice(i, 1);
        continue;
      }

      const fadeIn = Math.min(1, g.age / 500);
      const alpha = fadeIn * (1 - p * 0.85);
      const size = g.size * (1 - p * 0.7);
      // colour shifts from cyan (code) to gold (light) as it rises
      const col = CYAN.map((c, j) => Math.round(c + (GOLD[j] - c) * p));

      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.font = `${size}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
      ctx.shadowColor = rgba(col, 0.8);
      ctx.shadowBlur = 6 + p * 10;
      ctx.fillStyle = rgba(col, alpha);
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();

      // faint reflection on the water below the horizon
      const ry = horizonY + (horizonY - g.y) * 0.35;
      if (ry < H) {
        ctx.fillStyle = rgba(col, alpha * 0.08 * (1 - p));
        ctx.fillRect(g.x - 0.5, ry, 1, size * 0.6);
      }
    }
    ctx.restore();
  }

  function drawCursor(t) {
    const on = reduceMotion || Math.floor(t / 530) % 2 === 0;
    const w = Math.max(8, S * 0.012);
    const h = w * 1.9;
    const x = cursorX - w / 2;
    const y = horizonY - h - 6;

    // prompt chevron, drawn as lines rather than text
    ctx.save();
    ctx.strokeStyle = 'rgba(150,225,235,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - w * 2.4, y + h * 0.2);
    ctx.lineTo(x - w * 1.4, y + h * 0.5);
    ctx.lineTo(x - w * 2.4, y + h * 0.8);
    ctx.stroke();

    if (on) {
      ctx.fillStyle = 'rgba(190,240,245,0.9)';
      ctx.shadowColor = 'rgba(150,225,235,0.9)';
      ctx.shadowBlur = 14;
      ctx.fillRect(x, y, w, h);
      // reflection
      ctx.shadowBlur = 0;
      const ref = ctx.createLinearGradient(0, horizonY, 0, horizonY + h * 1.6);
      ref.addColorStop(0, 'rgba(190,240,245,0.22)');
      ref.addColorStop(1, 'rgba(190,240,245,0)');
      ctx.fillStyle = ref;
      ctx.fillRect(x, horizonY + 6, w, h * 1.6);
    }
    ctx.restore();
  }

  function drawRipples(dt) {
    ctx.save();
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      const p = r.age / 1600;
      if (p >= 1) { ripples.splice(i, 1); continue; }
      const rad = S * 0.02 + p * S * 0.12;
      ctx.strokeStyle = rgba(GOLD, 0.5 * (1 - p));
      ctx.lineWidth = 1;
      ctx.translate(r.x, r.y);
      ctx.rotate(p * 0.6);
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        for (let j = 0; j <= 4; j++) {
          const a = k * Math.PI / 4 + j * Math.PI / 2;
          const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
          j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    ctx.restore();
  }

  /* ---------- loop ---------- */

  let last = performance.now();
  let start = last;
  let emitClock = 0;

  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    const t = now - start;

    // the cursor "types" a glyph every so often, in small bursts like typing
    emitClock -= dt;
    if (emitClock <= 0) {
      const n = Math.random() < 0.25 ? 3 : 1;
      for (let i = 0; i < n; i++) spawnGlyph(cursorX + rand(-6, 6), horizonY - 20);
      emitClock = rand(90, 380);
    }
    // and now and then a glyph rises from elsewhere on the horizon
    if (Math.random() < 0.02 * (dt / 16.67)) {
      spawnGlyph(rand(W * 0.1, W * 0.9), horizonY - 4);
    }

    ctx.drawImage(bg, 0, 0, W, H);
    drawMoon(t);
    drawGeometry(t);
    drawStars(t, dt);
    drawConstellation();
    updateGlyphs(dt);
    drawRipples(dt);
    drawCursor(t);

    requestAnimationFrame(frame);
  }

  function renderStill() {
    // reduced motion: one calm frame, redrawn only on resize
    ctx.drawImage(bg, 0, 0, W, H);
    drawMoon(0);
    drawGeometry(0);
    drawStars(0, 0);
    drawCursor(0);
  }

  /* ---------- input ---------- */

  function setPointer(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }

  window.addEventListener('pointermove', setPointer, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    setPointer(e);
    if (reduceMotion) return;
    ripples.push({ x: e.clientX, y: e.clientY, age: 0 });
    for (let i = 0; i < 26; i++) spawnGlyph(e.clientX, e.clientY, true);
  });
  window.addEventListener('pointerleave', () => { pointer.active = false; });
  document.addEventListener('mouseleave', () => { pointer.active = false; });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') pointer.active = false;
  });
  window.addEventListener('resize', () => {
    resize();
    if (reduceMotion) renderStill();
  });

  resize();
  seedSky();
  if (reduceMotion) {
    for (const s of stars) s.born = 1;
    renderStill();
  } else {
    requestAnimationFrame(frame);
  }
})();
