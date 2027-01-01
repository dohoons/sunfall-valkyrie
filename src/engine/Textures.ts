import * as THREE from 'three';

export interface ProceduralTextures {
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  hullMap: THREE.CanvasTexture;
  hullBump: THREE.CanvasTexture;
  monolithMap: THREE.CanvasTexture;
  monolithBump: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  hexShieldMap: THREE.CanvasTexture;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = false): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSandstoneTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const rand = seededRand(1337);
  const [cMap, ctx] = makeCanvas(size);
  const [cBump, bCtx] = makeCanvas(size);

  // Rich natural desert sandstone base
  ctx.fillStyle = '#9c5b34';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Broad organic mineral patches (ochre, dusty sienna, burnt umber)
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 28 + rand() * 88;
    const ry = 18 + rand() * 64;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rx);
    const palette = [
      'rgba(188, 121, 70, 0.16)',
      'rgba(122, 62, 34, 0.18)',
      'rgba(212, 154, 102, 0.12)',
      'rgba(86, 42, 24, 0.15)',
    ];
    grad.addColorStop(0, palette[Math.floor(rand() * palette.length)]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();

    const bVal = rand() > 0.5 ? 168 : 92;
    const bGrad = bCtx.createRadialGradient(x, y, 2, x, y, rx);
    bGrad.addColorStop(0, `rgba(${bVal},${bVal},${bVal},0.22)`);
    bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Soft wind-rippled sandstone strata (subtle natural variation)
  for (let i = 0; i < 65; i++) {
    const y = rand() * size;
    const h = 3 + rand() * 14;
    const warm = rand() > 0.5;
    ctx.fillStyle = warm ? 'rgba(222, 162, 106, 0.06)' : 'rgba(64, 30, 18, 0.07)';
    ctx.fillRect(0, y, size, h);
    const bv = warm ? 148 : 108;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    bCtx.fillRect(0, y, size, h);
  }

  // Fine desert grit & sand micro-speckle
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 5;
    const h = 1.5 + rand() * 3;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? 'rgba(244, 198, 148, 0.07)' : 'rgba(48, 22, 12, 0.08)';
    ctx.fillRect(x, y, w, h);
    const bv = light ? 175 : 85;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    bCtx.fillRect(x, y, w, h);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 8, 3.5, true),
    bump: configureRepeat(new THREE.CanvasTexture(cBump), 8, 3.5, false),
  };
}

function buildHullTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const rand = seededRand(4201);
  const [cMap, ctx] = makeCanvas(size);
  const [cBump, bCtx] = makeCanvas(size);

  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Subtle brushed metal grain
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 16 + rand() * 64;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, len, 1.2);
  }

  // Aerospace panel grid & bevels
  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const shade = Math.floor(194 + (rand() - 0.5) * 24);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      // Panel seam shadow
      ctx.strokeStyle = 'rgba(24, 26, 30, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);

      bCtx.strokeStyle = '#282828';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x + 1, y + 1, step - 2, step - 2);

      // Micro-rivets in corners
      const rivets = [
        [x + 6, y + 6],
        [x + step - 6, y + 6],
        [x + 6, y + step - 6],
        [x + step - 6, y + step - 6],
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = 'rgba(30, 32, 36, 0.45)';
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
        bCtx.fillStyle = '#dcdcdc';
        bCtx.fillRect(rx - 1, ry - 1, 2, 2);
      }
    }
  }

  // Service hatch accent bars
  for (let i = 0; i < 6; i++) {
    const hx = Math.floor(rand() * 8) * step + 10;
    const hy = Math.floor(rand() * 8) * step + 14;
    ctx.fillStyle = 'rgba(70, 74, 80, 0.45)';
    ctx.fillRect(hx, hy, 44, 12);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 2, 2, true),
    bump: configureRepeat(new THREE.CanvasTexture(cBump), 2, 2, false),
  };
}

function buildMonolithTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const rand = seededRand(9001);
  const [cMap, ctx] = makeCanvas(size);
  const [cBump, bCtx] = makeCanvas(size);

  ctx.fillStyle = '#2b2826';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Brutalist concrete formwork bands
  for (let y = 0; y < size; y += 32) {
    const tone = 38 + Math.floor(rand() * 16);
    ctx.fillStyle = `rgb(${tone + 4}, ${tone + 1}, ${tone - 1})`;
    ctx.fillRect(0, y, size, 31);
    ctx.fillStyle = 'rgba(8, 8, 9, 0.65)';
    ctx.fillRect(0, y + 30, size, 2);

    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, y + 30, size, 2);
  }

  // Vertical weathering streaks & wind dust
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 18 + rand() * 90;
    ctx.fillStyle = rand() > 0.6 ? 'rgba(180, 120, 76, 0.08)' : 'rgba(10, 9, 8, 0.14)';
    ctx.fillRect(x, y, 2 + rand() * 4, h);
  }

  // Architectural recessed ribs
  for (let x = 0; x < size; x += 128) {
    ctx.fillStyle = 'rgba(10, 10, 12, 0.55)';
    ctx.fillRect(x, 0, 5, size);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(x, 0, 5, size);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 2, 4, true),
    bump: configureRepeat(new THREE.CanvasTexture(cBump), 2, 4, false),
  };
}

function buildSmokeSprite(): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRand(5150);
  const [canvas, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Layered soft cloud lobes for volumetric smoke feel
  for (let i = 0; i < 24; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * 46;
    const lx = cx + Math.cos(angle) * dist;
    const ly = cy + Math.sin(angle) * dist;
    const r = 42 + rand() * 52;
    const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
    grad.addColorStop(0, 'rgba(255, 250, 242, 0.22)');
    grad.addColorStop(0.55, 'rgba(235, 215, 195, 0.11)');
    grad.addColorStop(1, 'rgba(220, 195, 175, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 105);
  core.addColorStop(0, 'rgba(255, 252, 246, 0.72)');
  core.addColorStop(0.42, 'rgba(246, 232, 214, 0.36)');
  core.addColorStop(1, 'rgba(230, 210, 190, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildGlowSprite(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.16, 'rgba(255, 246, 224, 0.85)');
  grad.addColorStop(0.4, 'rgba(255, 198, 128, 0.34)');
  grad.addColorStop(0.72, 'rgba(255, 130, 64, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 110, 40, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildHexShieldTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = 'rgba(24, 115, 145, 0.14)';
  ctx.fillRect(0, 0, size, size);

  const r = 18;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  ctx.strokeStyle = 'rgba(130, 238, 255, 0.78)';
  ctx.lineWidth = 1.6;

  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 !== 0 ? dy / 2 : 0);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 4, 3, true);
}

export function createProceduralTextures(): ProceduralTextures {
  const sand = buildSandstoneTextures();
  const hull = buildHullTextures();
  const mono = buildMonolithTextures();
  return {
    sandstoneMap: sand.map,
    sandstoneBump: sand.bump,
    hullMap: hull.map,
    hullBump: hull.bump,
    monolithMap: mono.map,
    monolithBump: mono.bump,
    smokeSprite: buildSmokeSprite(),
    glowSprite: buildGlowSprite(),
    hexShieldMap: buildHexShieldTexture(),
  };
}
