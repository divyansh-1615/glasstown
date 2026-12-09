import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5A6E36';
  ctx.fillRect(0, 0, 256, 256);
  const shades = ['#4E612D', '#697E40', '#536731', '#62773A'];
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = shades[i % shades.length];
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = 4 + (i % 10);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(canvas, 18, 12);
}

export function createAsphaltTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#4F5359';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect((i * 53) % 256, (i * 97) % 128, 2, 2);
  }
  // Subtle dashed center line
  ctx.fillStyle = '#D9C58B';
  ctx.fillRect(16, 61, 80, 5);
  ctx.fillRect(144, 61, 80, 5);
  return finalizeTexture(canvas, 14, 1);
}

export function createSidewalkTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#C9CCD1';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#9EA3AA';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.stroke();
  return finalizeTexture(canvas, 35, 1);
}

export function createSidingTexture(baseHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 128, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 2; y < 128; y += 16) {
    ctx.fillRect(0, y, 128, 1);
  }
  return finalizeTexture(canvas, 2, 2);
}

export function createBrickTexture(baseHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 16;
    for (let x = offset; x < 128; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 16);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, 4, 2);
}

export function createShingleTexture(baseHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    ctx.fillStyle = row % 2 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 128, 3);
  }
  return finalizeTexture(canvas, 3, 2);
}
