import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function getOrCreate(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  textureCache.set(key, tex);
  return tex;
}

/** Green painted brick wall texture (inspired by Image 1 interior) */
export function getBrickTexture(
  baseColor = '#2f6b53',
  mortarColor = '#1c4233',
  repeatX = 3,
  repeatY = 2,
): THREE.CanvasTexture {
  return getOrCreate(
    `brick:${baseColor}:${mortarColor}:${repeatX}:${repeatY}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = mortarColor;
      ctx.fillRect(0, 0, w, h);

      const rows = 8;
      const cols = 4;
      const rowH = h / rows;
      const colW = w / cols;
      const gap = 3;

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW / 2);
        for (let c = -1; c <= cols; c++) {
          const shade = ((r * 7 + c * 13) % 5) * 4 - 8;
          ctx.fillStyle = adjustHex(baseColor, shade);
          ctx.fillRect(
            c * colW + offset + gap / 2,
            r * rowH + gap / 2,
            colW - gap,
            rowH - gap,
          );
        }
      }
    },
    repeatX,
    repeatY,
  );
}

/** Horizontal clapboard siding texture for suburban houses (Images 2 & 3) */
export function getSidingTexture(
  baseColor: string,
  lineColor: string,
  repeatX = 2,
  repeatY = 2,
): THREE.CanvasTexture {
  return getOrCreate(
    `siding:${baseColor}:${lineColor}:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      const planks = 8;
      const plankH = h / planks;
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = adjustHex(baseColor, i % 2 === 0 ? 4 : -4);
        ctx.fillRect(0, i * plankH, w, plankH - 2);
        ctx.fillStyle = lineColor;
        ctx.fillRect(0, (i + 1) * plankH - 2, w, 2);
      }
    },
    repeatX,
    repeatY,
  );
}

/** Roof shingle texture (Images 2 & 3) */
export function getShingleTexture(
  baseColor = '#7c3f23',
  lineColor = '#4a2210',
  repeatX = 4,
  repeatY = 3,
): THREE.CanvasTexture {
  return getOrCreate(
    `shingle:${baseColor}:${lineColor}:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      const rows = 6;
      const cols = 4;
      const rowH = h / rows;
      const colW = w / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW / 2);
        ctx.fillStyle = lineColor;
        ctx.fillRect(0, r * rowH, w, 2);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = adjustHex(baseColor, ((r + c) % 3) * 6 - 6);
          ctx.fillRect(c * colW + offset + 1, r * rowH + 2, colW - 2, rowH - 3);
        }
      }
    },
    repeatX,
    repeatY,
  );
}

/** Concrete sidewalk with expansion joints (Image 2) */
export function getSidewalkTexture(repeatX = 12, repeatY = 1): THREE.CanvasTexture {
  return getOrCreate(
    `sidewalk:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, w, h);
      // Subtle concrete speckle
      for (let i = 0; i < 160; i++) {
        const x = (i * 37) % w;
        const y = (i * 53) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 3, h);
      ctx.fillRect(0, 0, w, 3);
      ctx.fillRect(0, h - 2, w, 2);
    },
    repeatX,
    repeatY,
  );
}

/** Asphalt road with subtle grain and dashed center line (Image 2) */
export function getRoadTexture(repeatX = 10, repeatY = 1): THREE.CanvasTexture {
  return getOrCreate(
    `road:${repeatX}:${repeatY}`,
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#474c54';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 350; i++) {
        const x = (i * 41) % w;
        const y = (i * 29) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, y, 2, 2);
      }
      // Dashed center line
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(24, h / 2 - 3, 88, 6);
      ctx.fillRect(152, h / 2 - 3, 88, 6);
    },
    repeatX,
    repeatY,
  );
}

/** Plaid / checkered shirt texture for characters (Images 1 & 3) */
export function getPlaidTexture(c1 = '#e2e8f0', c2 = '#64748b'): THREE.CanvasTexture {
  return getOrCreate(
    `plaid:${c1}:${c2}`,
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c2;
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < w; i += 16) {
        ctx.fillRect(i, 0, 8, h);
        ctx.fillRect(0, i, w, 8);
      }
      ctx.globalAlpha = 1;
    },
    2,
    2,
  );
}

/** Cardboard / crate box texture (Image 1) */
export function getCrateTexture(): THREE.CanvasTexture {
  return getOrCreate('crate', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#9c7148';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6b4928';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#b98b5d';
    ctx.fillRect(16, 16, w - 32, h - 32);
    // Tape strip
    ctx.fillStyle = '#d6b384';
    ctx.fillRect(w / 2 - 10, 8, 20, h - 16);
  });
}

/** Stylized monitor screen showing town scene (Image 1) */
export function getMonitorTexture(): THREE.CanvasTexture {
  return getOrCreate('monitor', 256, 144, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.6, '#bae6fd');
    grad.addColorStop(0.6, '#4ade80');
    grad.addColorStop(1, '#166534');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Mini buildings & sun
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

    // Mini UI bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(10, 10, 74, 20);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(14, 14, 30, 12);
  });
}

function adjustHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + delta));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + delta));
  const b = Math.min(255, Math.max(0, (num & 0xff) + delta));
  return `rgb(${r}, ${g}, ${b})`;
}
