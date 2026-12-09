import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  linear = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export interface PbrMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function adjustHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + delta));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + delta));
  const b = Math.min(255, Math.max(0, (num & 0xff) + delta));
  return `rgb(${r}, ${g}, ${b})`;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const key = 'grass_v2';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5e7536';
  ctx.fillRect(0, 0, 256, 256);
  const shades = ['#4E612D', '#6F8741', '#536731', '#7A9349'];
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = shades[i % shades.length];
    const x = hash(i * 3.1) * 256;
    const y = hash(i * 7.3) * 256;
    const r = 3 + hash(i * 11.7) * 9;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(key, canvas, 20, 14);
}

export function createRockTexture(): THREE.CanvasTexture {
  const key = 'rock_v2';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5f6870';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.2)' : 'rgba(226,232,240,0.12)';
    ctx.fillRect(0, y, 256, 3 + hash(i) * 5);
  }
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(hash(i * 5.7) * 256, hash(i * 9.1) * 256, 10 + hash(i) * 16, 2);
  }
  return finalizeTexture(key, canvas, 2, 2);
}

export function createAsphaltTexture(): THREE.CanvasTexture {
  const key = 'asphalt_v2';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#474c54';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(hash(i * 4.1) * 256, hash(i * 2.9) * 128, 2, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 28, 256, 16);
  ctx.fillRect(0, 84, 256, 16);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(18, 61, 86, 6);
  ctx.fillRect(148, 61, 86, 6);
  return finalizeTexture(key, canvas, 16, 1);
}

export function createSidewalkTexture(): THREE.CanvasTexture {
  const key = 'sidewalk_v2';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(hash(i * 3.3) * 128, hash(i * 5.1) * 128, 2, 2);
  }
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.stroke();
  return finalizeTexture(key, canvas, 36, 1);
}

export function createSidingTexture(baseHex: string): THREE.CanvasTexture {
  const key = `siding_v2:${baseHex}`;
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const planks = 10;
  const ph = 256 / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = adjustHex(baseHex, i % 2 === 0 ? 5 : -5);
    ctx.fillRect(0, i * ph, 256, ph - 3);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, i * ph, 256, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, (i + 1) * ph - 3, 256, 3);
  }
  return finalizeTexture(key, canvas, 2, 2);
}

export function createBrickTexture(baseHex: string): THREE.CanvasTexture {
  const key = `brick_v2:${baseHex}`;
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#18362a';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = Math.floor((hash(r * 17 + c * 31) - 0.5) * 20);
      const bx = c * cw + offset + 2;
      const by = r * rh + 2;
      ctx.fillStyle = adjustHex(baseHex, shade);
      ctx.fillRect(bx, by, cw - 4, rh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx, by, cw - 4, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(bx, by + rh - 6, cw - 4, 2);
    }
  }
  return finalizeTexture(key, canvas, 4, 2);
}

export function createShingleTexture(baseHex: string): THREE.CanvasTexture {
  const key = `shingle_v2:${baseHex}`;
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, r * rh, 256, 3);
    for (let c = -1; c <= cols; c++) {
      const shade = Math.floor((hash(r * 19 + c * 23) - 0.5) * 18);
      ctx.fillStyle = adjustHex(baseHex, shade);
      ctx.fillRect(c * cw + offset + 2, r * rh + 3, cw - 3, rh - 4);
    }
  }
  return finalizeTexture(key, canvas, 4, 3);
}

export function createWoodTexture(baseHex = '#784824', grainHex = '#4a2a12'): THREE.CanvasTexture {
  const key = `wood_v2:${baseHex}:${grainHex}`;
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = grainHex;
  for (let i = 0; i < 24; i++) {
    ctx.globalAlpha = 0.25 + hash(i * 2.1) * 0.25;
    ctx.fillRect(0, hash(i * 4.3) * 128, 128, 1 + hash(i) * 2);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(key, canvas, 1, 2);
}

export function createConcreteFloorTexture(): THREE.CanvasTexture {
  const key = 'concrete_floor_v2';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(hash(i * 2.7) * 256, hash(i * 6.9) * 256, 4 + hash(i) * 10, 4 + hash(i) * 10);
  }
  ctx.strokeStyle = 'rgba(15,23,42,0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  return finalizeTexture(key, canvas, 6, 4);
}

export function createPlaidTexture(c1 = '#e2e8f0', c2 = '#475569'): THREE.CanvasTexture {
  const key = `plaid_v2:${c1}:${c2}`;
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = c2;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 128; i += 24) {
    ctx.fillRect(i, 0, 10, 128);
    ctx.fillRect(0, i, 128, 10);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(key, canvas, 2, 2);
}

export function createOverallsTexture(baseHex: string): THREE.CanvasTexture {
  const key = `overalls_v2:${baseHex}`;
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = -128; i < 128; i += 8) {
    ctx.fillRect(i, 0, 2, 128);
  }
  ctx.strokeStyle = 'rgba(15,23,42,0.3)';
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 14, 108, 100);
  ctx.setLineDash([]);
  return finalizeTexture(key, canvas, 1, 1);
}

export function createCrateTexture(): THREE.CanvasTexture {
  const key = 'crate_v3';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#9c7148';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#6b4928';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#b98b5d';
  ctx.fillRect(16, 16, 96, 96);
  ctx.fillStyle = '#d6b384';
  ctx.fillRect(53, 6, 22, 116);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(22, 24, 30, 20);
  ctx.fillStyle = '#334155';
  ctx.fillRect(25, 29, 24, 3);
  ctx.fillRect(25, 35, 18, 3);
  return finalizeTexture(key, canvas, 1, 1);
}

export function createMonitorTexture(): THREE.CanvasTexture {
  const key = 'monitor_v3';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 144);
  const grad = ctx.createLinearGradient(0, 0, 0, 144);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.58, '#bae6fd');
  grad.addColorStop(0.58, '#4ade80');
  grad.addColorStop(1, '#166534');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 144);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(210, 32, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(28, 58, 52, 46);
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(102, 44, 64, 60);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(182, 62, 46, 42);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 132, 256, 12);
  return finalizeTexture(key, canvas, 1, 1);
}

export function createTruckTailgateTexture(): THREE.CanvasTexture {
  const key = 'truck_tailgate_v2';
  if (cache.has(key)) return cache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#6e2323';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 12; y < 118; y += 22) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(6, y, 116, 8);
    ctx.fillStyle = '#334155';
    ctx.fillRect(6, y + 8, 116, 3);
  }
  return finalizeTexture(key, canvas, 1, 1);
}

export function createAsphaltPBR(): PbrMaps {
  const map = createAsphaltTexture();
  const bKey = 'asphalt_bump_v1';
  const rKey = 'asphalt_rough_v1';
  if (cache.has(bKey) && cache.has(rKey)) {
    return { map, bumpMap: cache.get(bKey)!, roughnessMap: cache.get(rKey)! };
  }
  const [bCanvas, bCtx] = makeCanvas(256, 128);
  const [rCanvas, rCtx] = makeCanvas(256, 128);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 128);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1400; i++) {
    const x = hash(i * 4.1) * 256;
    const y = hash(i * 2.9) * 128;
    const v = i % 2 === 0 ? 185 : 70;
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
    const rv = i % 3 === 0 ? 235 : 195;
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 3, 2);
  }
  rCtx.fillStyle = '#a0a0a0';
  rCtx.fillRect(0, 28, 256, 16);
  rCtx.fillRect(0, 84, 256, 16);
  bCtx.strokeStyle = '#252525';
  bCtx.lineWidth = 1.5;
  bCtx.beginPath();
  bCtx.moveTo(20, 12);
  bCtx.lineTo(54, 38);
  bCtx.lineTo(78, 34);
  bCtx.moveTo(180, 96);
  bCtx.lineTo(212, 74);
  bCtx.stroke();
  return {
    map,
    bumpMap: finalizeTexture(bKey, bCanvas, 16, 1, true),
    roughnessMap: finalizeTexture(rKey, rCanvas, 16, 1, true),
  };
}

export function createSidewalkPBR(): PbrMaps {
  const map = createSidewalkTexture();
  const bKey = 'sidewalk_bump_v1';
  const rKey = 'sidewalk_rough_v1';
  if (cache.has(bKey) && cache.has(rKey)) {
    return { map, bumpMap: cache.get(bKey)!, roughnessMap: cache.get(rKey)! };
  }
  const [bCanvas, bCtx] = makeCanvas(128, 128);
  const [rCanvas, rCtx] = makeCanvas(128, 128);
  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, 128, 128);
  rCtx.fillStyle = '#d0d0d0';
  rCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 320; i++) {
    const x = hash(i * 3.3) * 128;
    const y = hash(i * 5.1) * 128;
    const g = i % 2 === 0 ? 205 : 135;
    bCtx.fillStyle = `rgb(${g},${g},${g})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(0, 0, 128, 128);
  bCtx.beginPath();
  bCtx.moveTo(0, 64);
  bCtx.lineTo(128, 64);
  bCtx.moveTo(64, 0);
  bCtx.lineTo(64, 128);
  bCtx.stroke();
  return {
    map,
    bumpMap: finalizeTexture(bKey, bCanvas, 36, 1, true),
    roughnessMap: finalizeTexture(rKey, rCanvas, 36, 1, true),
  };
}

export function createSidingPBR(baseHex: string): PbrMaps {
  const map = createSidingTexture(baseHex);
  const bKey = 'siding_bump_v1';
  const rKey = 'siding_rough_v1';
  if (cache.has(bKey) && cache.has(rKey)) {
    return { map, bumpMap: cache.get(bKey)!, roughnessMap: cache.get(rKey)! };
  }
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, 256, 256);
  const planks = 10;
  const ph = 256 / planks;
  for (let i = 0; i < planks; i++) {
    bCtx.fillStyle = '#e0e0e0';
    bCtx.fillRect(0, i * ph, 256, 3);
    bCtx.fillStyle = '#282828';
    bCtx.fillRect(0, (i + 1) * ph - 3, 256, 3);
    rCtx.fillStyle = i % 2 === 0 ? '#bcbcbc' : '#d2d2d2';
    rCtx.fillRect(0, i * ph, 256, ph - 3);
  }
  return {
    map,
    bumpMap: finalizeTexture(bKey, bCanvas, 2, 2, true),
    roughnessMap: finalizeTexture(rKey, rCanvas, 2, 2, true),
  };
}

export function createBrickPBR(baseHex: string): PbrMaps {
  const map = createBrickTexture(baseHex);
  const bKey = 'brick_bump_v1';
  const rKey = 'brick_rough_v1';
  if (cache.has(bKey) && cache.has(rKey)) {
    return { map, bumpMap: cache.get(bKey)!, roughnessMap: cache.get(rKey)! };
  }
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + 2;
      const by = r * rh + 2;
      const bVal = 195 + Math.floor(hash(r * 17 + c * 31) * 45);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(bx, by, cw - 4, rh - 4);
      const rVal = 165 + Math.floor(hash(r * 13 + c * 7) * 40);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(bx, by, cw - 4, rh - 4);
    }
  }
  return {
    map,
    bumpMap: finalizeTexture(bKey, bCanvas, 4, 2, true),
    roughnessMap: finalizeTexture(rKey, rCanvas, 4, 2, true),
  };
}

export function createShinglePBR(baseHex: string): PbrMaps {
  const map = createShingleTexture(baseHex);
  const bKey = 'shingle_bump_v1';
  const rKey = 'shingle_rough_v1';
  if (cache.has(bKey) && cache.has(rKey)) {
    return { map, bumpMap: cache.get(bKey)!, roughnessMap: cache.get(rKey)! };
  }
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const bv = 175 + Math.floor(hash(r * 19 + c * 23) * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(c * cw + offset + 2, r * rh + 3, cw - 3, rh - 4);
    }
  }
  return {
    map,
    bumpMap: finalizeTexture(bKey, bCanvas, 4, 3, true),
    roughnessMap: finalizeTexture(rKey, rCanvas, 4, 3, true),
  };
}
