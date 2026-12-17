const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgbStr(c, alpha = 1) {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;
}

function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Seeded 45°/90° PCB and facial neural circuit paths in 800x1034 canvas coordinates.
function createCircuitNetwork() {
  const rand = mulberry32(20261217);
  const paths = [];
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  // Head & neck finer neural traces
  for (let i = 0; i < 34; i++) {
    let x = 280 + rand() * 210;
    let y = 55 + rand() * 320;
    let dirIdx = Math.floor(rand() * 8);
    const pts = [{ x, y }];
    const segs = 3 + Math.floor(rand() * 4);
    for (let s = 0; s < segs; s++) {
      const len = 14 + rand() * 22;
      const d = dirs[dirIdx];
      x += d[0] * len;
      y += d[1] * len;
      pts.push({ x, y });
      dirIdx = (dirIdx + (rand() < 0.5 ? 1 : 7)) % 8;
    }
    paths.push({ pts, width: 1.5, pad: rand() < 0.45 });
  }

  // Suit, shoulders, lapels & sleeves angular PCB traces
  for (let i = 0; i < 58; i++) {
    let x = 155 + rand() * 465;
    let y = 345 + rand() * 610;
    let dirIdx = Math.floor(rand() * 8);
    const pts = [{ x, y }];
    const segs = 3 + Math.floor(rand() * 5);
    for (let s = 0; s < segs; s++) {
      const len = 24 + rand() * 42;
      const d = dirs[dirIdx];
      x += d[0] * len;
      y += d[1] * len;
      pts.push({ x, y });
      dirIdx = (dirIdx + (rand() < 0.5 ? 1 : 7)) % 8;

      if (s === 1 && rand() < 0.45) {
        const bDir = dirs[(dirIdx + 2) % 8];
        const bLen = 18 + rand() * 26;
        paths.push({
          pts: [
            { x, y },
            { x: x + bDir[0] * bLen, y: y + bDir[1] * bLen },
          ],
          width: 1.7,
          pad: true,
        });
      }
    }
    paths.push({ pts, width: 2, pad: rand() < 0.65 });
  }

  return paths;
}

const PALETTES = {
  cyan: {
    aura: [24, 214, 255],
    mid: [76, 242, 255],
    core: [232, 255, 255],
    tint: [34, 185, 240],
    eye: [40, 232, 255],
  },
  amber: {
    aura: [255, 118, 20],
    mid: [255, 174, 52],
    core: [255, 244, 208],
    tint: [255, 112, 28],
    eye: [255, 152, 42],
  },
};

export function setupPortraitExperience(root) {
  const portrait = root.querySelector('.portrait-panel');
  const canvas = root.querySelector('.energy-canvas');
  const img = root.querySelector('.portrait');
  const pointerEl = root.querySelector('.energy-pointer');
  const toggleBtn = root.querySelector('.portrait-controls button');
  const motionCursor = root.querySelector('.motion-cursor');
  const motionDot = root.querySelector('.motion-dot');
  const guideToggle = root.querySelector('.guide-toggle');
  const hero = root.querySelector('#top');

  if (!portrait || !canvas || !img) return () => {};

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const W = canvas.width;
  const H = canvas.height;
  const reducedMotion = () =>
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = () => matchMedia('(pointer: coarse)').matches;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const maskCtx = maskCanvas.getContext('2d');

  const workCanvas = document.createElement('canvas');
  workCanvas.width = W;
  workCanvas.height = H;
  const workCtx = workCanvas.getContext('2d');

  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = W;
  ringCanvas.height = H;
  const ringCtx = ringCanvas.getContext('2d');

  let imgBox = { dx: 0, dy: 0, dw: W, dh: H, ready: false };
  let alphaData = null;
  const updateMask = () => {
    const iw = img.naturalWidth || 1103;
    const ih = img.naturalHeight || 1426;
    if (!iw || !ih) return;
    const scale = Math.min(W / iw, H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (W - dw) / 2;
    const dy = H - dh;
    maskCtx.clearRect(0, 0, W, H);
    maskCtx.drawImage(img, dx, dy, dw, dh);
    try {
      alphaData = maskCtx.getImageData(0, 0, W, H).data;
    } catch {
      alphaData = null;
    }
    imgBox = { dx, dy, dw, dh, ready: true };
  };

  const nearPortrait = (px, py) => {
    if (!alphaData) return false;
    const ix = Math.round(px);
    const iy = Math.round(py);
    if (ix < 0 || ix >= W || iy < 0 || iy >= H) return false;
    if (alphaData[(iy * W + ix) * 4 + 3] > 35) return true;
    for (const [ox, oy] of [[10, 0], [-10, 0], [0, 10], [0, -10]]) {
      const nx = ix + ox;
      const ny = iy + oy;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && alphaData[(ny * W + nx) * 4 + 3] > 35) {
        return true;
      }
    }
    return false;
  };

  if (img.complete && img.naturalWidth > 0) {
    updateMask();
  }
  const onImgLoad = () => updateMask();
  img.addEventListener('load', onImgLoad);

  const circuits = createCircuitNetwork();

  let paused = false;
  let hovering = false;
  let cursorVisible = false;

  // Viewport cursor positions
  let rawViewX = innerWidth * 0.5;
  let rawViewY = innerHeight * 0.5;
  let dotViewX = rawViewX;
  let dotViewY = rawViewY;
  let ringViewX = rawViewX;
  let ringViewY = rawViewY;

  // Portrait panel local pointer + canvas coordinates
  let targetPanelX = 0;
  let targetPanelY = 0;
  let smoothPanelX = 0;
  let smoothPanelY = 0;
  let targetFaceX = 0;
  let targetFaceY = 0;
  let smoothFaceX = 0;
  let smoothFaceY = 0;

  let energyAlpha = 0;
  let colorMix = 0; // 0 = cyan, 1 = amber
  let targetMix = 0;

  const mapToCanvas = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / W, rect.height / H) || 1;
    const rw = W * scale;
    const rh = H * scale;
    const ox = rect.left + (rect.width - rw) / 2;
    const oy = rect.top + (rect.height - rh);
    return {
      x: (clientX - ox) / scale,
      y: (clientY - oy) / scale,
    };
  };

  const updateCursorMode = (target) => {
    if (!motionCursor || !target || !(target instanceof Element)) return;
    const isText = Boolean(target.closest('input, textarea, select'));
    const isAction = Boolean(
      target.closest('a, button, summary, [role="tab"], [role="button"]')
    );
    motionCursor.classList.toggle('cursor-text', isText);
    motionCursor.classList.toggle('cursor-action', !isText && isAction);
  };

  const onWindowPointerMove = (e) => {
    rawViewX = e.clientX;
    rawViewY = e.clientY;
    if (!cursorVisible && !coarsePointer() && !reducedMotion()) {
      cursorVisible = true;
      dotViewX = rawViewX;
      dotViewY = rawViewY;
      ringViewX = rawViewX;
      ringViewY = rawViewY;
      motionCursor?.classList.add('cursor-visible');
      motionDot?.classList.add('cursor-visible');
    }
    updateCursorMode(e.target);

    if (guideToggle) {
      const gb = guideToggle.getBoundingClientRect();
      const gx = gb.left + gb.width / 2;
      const gy = gb.top + gb.height / 2;
      const dx = rawViewX - gx;
      const dy = rawViewY - gy;
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 260);
      const lx = (dx / dist) * 4.5 * reach;
      const ly = (dy / dist) * 3.5 * reach;
      guideToggle.style.setProperty('--look-x', `${lx.toFixed(2)}px`);
      guideToggle.style.setProperty('--look-y', `${ly.toFixed(2)}px`);
    }
  };

  const onWindowPointerLeave = () => {
    cursorVisible = false;
    motionCursor?.classList.remove('cursor-visible', 'cursor-action', 'cursor-text');
    motionDot?.classList.remove('cursor-visible');
    if (guideToggle) {
      guideToggle.style.setProperty('--look-x', '0px');
      guideToggle.style.setProperty('--look-y', '0px');
    }
  };

  const updatePortraitPointer = (e) => {
    if (paused || reducedMotion()) return;
    const b = portrait.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const nx = clamp((e.clientX - b.left) / b.width) * 2 - 1;
    const ny = clamp((e.clientY - b.top) / b.height) * 2 - 1;

    targetFaceX = nx;
    targetFaceY = ny;
    targetPanelX = e.clientX - b.left;
    targetPanelY = e.clientY - b.top;

    if (!hovering) {
      hovering = true;
      smoothPanelX = targetPanelX;
      smoothPanelY = targetPanelY;
    }

    // Left half of portrait -> cyan (0), right half -> amber/orange (1)
    targetMix = smoothstep(-0.19, 0.05, nx);
  };

  const onPortraitLeave = () => {
    hovering = false;
    targetFaceX = 0;
    targetFaceY = 0;
  };

  const onToggleClick = () => {
    paused = !paused;
    portrait.classList.toggle('motion-paused', paused);
    toggleBtn.setAttribute('aria-pressed', String(paused));
    toggleBtn.setAttribute(
      'aria-label',
      paused ? 'Play portrait animation' : 'Pause portrait animation'
    );
    const icon = toggleBtn.querySelector('span');
    if (icon) {
      icon.className = paused ? 'play-icon' : 'pause-icon';
    }
    if (paused) {
      hovering = false;
      energyAlpha = 0;
      targetFaceX = 0;
      targetFaceY = 0;
      smoothFaceX = 0;
      smoothFaceY = 0;
      portrait.style.setProperty('--face-x', '0');
      portrait.style.setProperty('--face-y', '0');
      portrait.style.setProperty('--face-breathe', '0');
      if (pointerEl) pointerEl.style.opacity = '0';
      ctx.clearRect(0, 0, W, H);
    }
  };

  const updateScrollVar = () => {
    if (!hero) return;
    const p = clamp(scrollY / Math.max(1, hero.offsetHeight * 0.85));
    portrait.style.setProperty('--portrait-scroll', p.toFixed(4));
  };

  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
  document.addEventListener('mouseleave', onWindowPointerLeave);
  window.addEventListener('scroll', updateScrollVar, { passive: true });
  portrait.addEventListener('pointerenter', updatePortraitPointer);
  portrait.addEventListener('pointermove', updatePortraitPointer);
  portrait.addEventListener('pointerdown', updatePortraitPointer);
  portrait.addEventListener('pointerleave', onPortraitLeave);
  portrait.addEventListener('pointercancel', onPortraitLeave);
  toggleBtn?.addEventListener('click', onToggleClick);
  updateScrollVar();

  const buildOrganicRing = (cx, cy, radius, t) => {
    const steps = 84;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble =
        Math.sin(a * 6 + t * 3.2) * 2.4 +
        Math.cos(a * 11 - t * 4.7) * 1.4 +
        Math.sin(a * 19 + t * 6.5) * 0.7;
      const r = radius + wobble;
      pts.push({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
      });
    }
    return pts;
  };

  const tracePoly = (c, pts) => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      c.lineTo(pts[i].x, pts[i].y);
    }
    c.closePath();
  };

  let rafId = 0;
  const startTime = performance.now();

  const render = (now) => {
    rafId = requestAnimationFrame(render);
    const t = (now - startTime) * 0.001;
    const rm = reducedMotion();

    // Update viewport custom cursor smoothly
    if (cursorVisible && !rm && !coarsePointer()) {
      dotViewX = lerp(dotViewX, rawViewX, 0.34);
      dotViewY = lerp(dotViewY, rawViewY, 0.34);
      ringViewX = lerp(ringViewX, rawViewX, 0.14);
      ringViewY = lerp(ringViewY, rawViewY, 0.14);
      if (motionDot) {
        motionDot.style.transform = `translate3d(${dotViewX.toFixed(2)}px, ${dotViewY.toFixed(2)}px, 0)`;
      }
      if (motionCursor) {
        motionCursor.style.transform = `translate3d(${ringViewX.toFixed(2)}px, ${ringViewY.toFixed(2)}px, 0)`;
      }
    }

    if (paused || rm) return;

    // Gentle breathing + parallax smoothing
    smoothFaceX = lerp(smoothFaceX, targetFaceX, 0.12);
    smoothFaceY = lerp(smoothFaceY, targetFaceY, 0.12);
    const breathe = Math.sin(t * 1.45) * 0.5;
    portrait.style.setProperty('--face-x', smoothFaceX.toFixed(4));
    portrait.style.setProperty('--face-y', smoothFaceY.toFixed(4));
    portrait.style.setProperty('--face-breathe', breathe.toFixed(4));

    smoothPanelX = lerp(smoothPanelX, targetPanelX, 0.32);
    smoothPanelY = lerp(smoothPanelY, targetPanelY, 0.32);
    energyAlpha = lerp(energyAlpha, hovering ? 1 : 0, hovering ? 0.18 : 0.12);
    colorMix = lerp(colorMix, targetMix, 0.14);

    if (pointerEl) {
      if (hovering) {
        pointerEl.style.transform = `translate3d(${smoothPanelX.toFixed(2)}px, ${smoothPanelY.toFixed(2)}px, 0)`;
        pointerEl.style.opacity = '1';
      } else {
        pointerEl.style.opacity = '0';
      }
    }

    if (energyAlpha < 0.015 || !imgBox.ready) {
      ctx.clearRect(0, 0, W, H);
      return;
    }

    const panelRect = portrait.getBoundingClientRect();
    const { x: cx, y: cy } = mapToCanvas(
      panelRect.left + smoothPanelX,
      panelRect.top + smoothPanelY
    );

    const R = 192;
    const auraCol = mixRgb(PALETTES.cyan.aura, PALETTES.amber.aura, colorMix);
    const midCol = mixRgb(PALETTES.cyan.mid, PALETTES.amber.mid, colorMix);
    const coreCol = mixRgb(PALETTES.cyan.core, PALETTES.amber.core, colorMix);
    const tintCol = mixRgb(PALETTES.cyan.tint, PALETTES.amber.tint, colorMix);
    const eyeCol = mixRgb(PALETTES.cyan.eye, PALETTES.amber.eye, colorMix);

    const ringPts = buildOrganicRing(cx, cy, R, t);

    // 1. Interior tint + circuit traces + eye glow on workCanvas
    workCtx.clearRect(0, 0, W, H);
    workCtx.save();
    tracePoly(workCtx, ringPts);
    workCtx.clip();

    // Tinted field wash inside the circle
    const washGrad = workCtx.createRadialGradient(cx, cy, 0, cx, cy, R);
    washGrad.addColorStop(0, rgbStr(tintCol, 0.05 * energyAlpha));
    washGrad.addColorStop(0.6, rgbStr(tintCol, 0.11 * energyAlpha));
    washGrad.addColorStop(0.92, rgbStr(tintCol, 0.24 * energyAlpha));
    washGrad.addColorStop(1, rgbStr(tintCol, 0));
    workCtx.fillStyle = washGrad;
    workCtx.fillRect(cx - R - 20, cy - R - 20, (R + 20) * 2, (R + 20) * 2);

    // Circuit traces illuminated by the circular field
    const circuitGrad = workCtx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    circuitGrad.addColorStop(0, rgbStr(midCol, 0.08 * energyAlpha));
    circuitGrad.addColorStop(0.5, rgbStr(midCol, 0.35 * energyAlpha));
    circuitGrad.addColorStop(0.88, rgbStr(coreCol, 0.72 * energyAlpha));
    circuitGrad.addColorStop(1, rgbStr(auraCol, 0.05 * energyAlpha));

    workCtx.strokeStyle = circuitGrad;
    workCtx.fillStyle = rgbStr(coreCol, 0.6 * energyAlpha);
    workCtx.lineCap = 'round';
    workCtx.lineJoin = 'round';
    workCtx.shadowColor = rgbStr(auraCol, 0.85 * energyAlpha);
    workCtx.shadowBlur = 7;

    for (let i = 0; i < circuits.length; i++) {
      const c = circuits[i];
      const p0 = c.pts[0];
      if (Math.hypot(p0.x - cx, p0.y - cy) > R + 130) continue;
      workCtx.lineWidth = c.width;
      workCtx.beginPath();
      workCtx.moveTo(p0.x, p0.y);
      for (let j = 1; j < c.pts.length; j++) {
        workCtx.lineTo(c.pts[j].x, c.pts[j].y);
      }
      workCtx.stroke();

      if (c.pad) {
        const last = c.pts[c.pts.length - 1];
        workCtx.beginPath();
        workCtx.arc(last.x, last.y, 2.3, 0, Math.PI * 2);
        workCtx.fill();
      }
    }
    workCtx.shadowBlur = 0;
    workCtx.restore();

    // Glowing eyes when enclosed or approached by the energy circle
    const eyes = [
      { x: imgBox.dx + imgBox.dw * 0.403, y: imgBox.dy + imgBox.dh * 0.158 },
      { x: imgBox.dx + imgBox.dw * 0.508, y: imgBox.dy + imgBox.dh * 0.153 },
    ];
    for (const eye of eyes) {
      const d = Math.hypot(eye.x - cx, eye.y - cy);
      const power = smoothstep(R * 1.06, R * 0.62, d) * energyAlpha;
      if (power <= 0.01) continue;

      workCtx.save();
      workCtx.translate(eye.x, eye.y);
      workCtx.scale(1.55, 0.82);

      const gOuter = workCtx.createRadialGradient(0, 0, 0, 0, 0, 26);
      gOuter.addColorStop(0, rgbStr(coreCol, 0.96 * power));
      gOuter.addColorStop(0.28, rgbStr(eyeCol, 0.85 * power));
      gOuter.addColorStop(0.62, rgbStr(auraCol, 0.4 * power));
      gOuter.addColorStop(1, rgbStr(auraCol, 0));
      workCtx.fillStyle = gOuter;
      workCtx.beginPath();
      workCtx.arc(0, 0, 26, 0, Math.PI * 2);
      workCtx.fill();

      const gCore = workCtx.createRadialGradient(0, 0, 0, 0, 0, 10);
      gCore.addColorStop(0, `rgba(255, 255, 255, ${0.95 * power})`);
      gCore.addColorStop(0.55, rgbStr(coreCol, 0.65 * power));
      gCore.addColorStop(1, rgbStr(eyeCol, 0));
      workCtx.fillStyle = gCore;
      workCtx.beginPath();
      workCtx.arc(0, 0, 10, 0, Math.PI * 2);
      workCtx.fill();

      workCtx.restore();
    }

    // Clip interior wash, circuits, and eyes strictly to the portrait silhouette
    workCtx.globalCompositeOperation = 'destination-in';
    workCtx.drawImage(maskCanvas, 0, 0);
    workCtx.globalCompositeOperation = 'source-over';

    // 2. Plasma arc ring clipped to silhouette on ringCanvas
    ringCtx.clearRect(0, 0, W, H);
    ringCtx.lineCap = 'round';
    ringCtx.lineJoin = 'round';

    tracePoly(ringCtx, ringPts);
    ringCtx.strokeStyle = rgbStr(auraCol, 0.42 * energyAlpha);
    ringCtx.lineWidth = 14;
    ringCtx.stroke();

    tracePoly(ringCtx, ringPts);
    ringCtx.strokeStyle = rgbStr(midCol, 0.9 * energyAlpha);
    ringCtx.lineWidth = 6.2;
    ringCtx.stroke();

    tracePoly(ringCtx, ringPts);
    ringCtx.strokeStyle = rgbStr(coreCol, 0.98 * energyAlpha);
    ringCtx.lineWidth = 2.2;
    ringCtx.stroke();

    ringCtx.globalCompositeOperation = 'destination-in';
    ringCtx.drawImage(maskCanvas, 0, 0);
    ringCtx.globalCompositeOperation = 'source-over';

    // 3. Composite onto the visible energy-canvas
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(workCanvas, 0, 0);

    // Soft outer plasma bloom bleeding gently past the silhouette edge
    ctx.save();
    ctx.shadowColor = rgbStr(auraCol, 0.95 * energyAlpha);
    ctx.shadowBlur = 18;
    ctx.drawImage(ringCanvas, 0, 0);
    ctx.shadowBlur = 0;
    ctx.drawImage(ringCanvas, 0, 0);

    // Subtle floating energy sparks strictly near the portrait arc intersection
    for (let s = 0; s < 10; s++) {
      const a = t * (0.55 + (s % 3) * 0.2) + s * 0.628;
      const sr = R + Math.sin(t * 2.8 + s * 2.1) * 11;
      const sx = cx + Math.cos(a) * sr;
      const sy = cy + Math.sin(a) * sr;
      if (!nearPortrait(sx, sy)) continue;
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 5.2 + s * 1.7));
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 5.5);
      sg.addColorStop(0, rgbStr(coreCol, 0.92 * pulse * energyAlpha));
      sg.addColorStop(0.5, rgbStr(midCol, 0.45 * pulse * energyAlpha));
      sg.addColorStop(1, rgbStr(auraCol, 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  rafId = requestAnimationFrame(render);

  return () => {
    cancelAnimationFrame(rafId);
    img.removeEventListener('load', onImgLoad);
    window.removeEventListener('pointermove', onWindowPointerMove);
    document.removeEventListener('mouseleave', onWindowPointerLeave);
    window.removeEventListener('scroll', updateScrollVar);
    portrait.removeEventListener('pointerenter', updatePortraitPointer);
    portrait.removeEventListener('pointermove', updatePortraitPointer);
    portrait.removeEventListener('pointerdown', updatePortraitPointer);
    portrait.removeEventListener('pointerleave', onPortraitLeave);
    portrait.removeEventListener('pointercancel', onPortraitLeave);
    toggleBtn?.removeEventListener('click', onToggleClick);
  };
}
