import * as THREE from 'three';
import { TAU } from './math';

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function toColorTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return texture;
}

export function createGlowTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [pos, col] of stops) {
    grad.addColorStop(pos, col);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFlakeTexture(crystal: boolean): THREE.CanvasTexture {
  const canvas = makeCanvas(64, 64);
  const ctx = canvas.getContext('2d')!;
  ctx.translate(32, 32);

  if (!crystal) {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.7)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-32, -32, 64, 64);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 26);
      ctx.moveTo(0, 14);
      ctx.lineTo(7, 20);
      ctx.moveTo(0, 14);
      ctx.lineTo(-7, 20);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFrondTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  ctx.translate(128, 256);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a1d10';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -255);
  ctx.stroke();

  for (let i = 0; i < 88; i++) {
    const y = -4 - i * 2.85;
    const k = 1 - i / 105;
    const len = (24 + 86 * k) * (0.85 + Math.random() * 0.3);
    for (const side of [-1, 1]) {
      const a = 0.5 + Math.random() * 0.4;
      const x2 = side * len * Math.cos(a);
      const y2 = y - len * Math.sin(a);

      ctx.strokeStyle = `hsl(${118 + Math.random() * 20},${42 + Math.random() * 22}%,${12 + Math.random() * 16}%)`;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = `hsl(${112 + Math.random() * 24},${48 + Math.random() * 20}%,${26 + Math.random() * 20}%)`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(side * len * 0.25 * Math.cos(a), y - len * 0.25 * Math.sin(a));
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  return toColorTexture(canvas, maxAnisotropy);
}

export function createBarkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = makeCanvas(128, 256);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a3322';
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 260; i++) {
    ctx.strokeStyle = `rgba(${(20 + Math.random() * 50) | 0},${(12 + Math.random() * 30) | 0},8,${0.2 + Math.random() * 0.4})`;
    ctx.lineWidth = 1 + Math.random() * 3;
    const x = Math.random() * 128;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 8, 80, x - 8, 170, x + 4, 256);
    ctx.stroke();
  }

  const tex = toColorTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPaperTexture(
  base: string,
  kind: number,
  accent: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;

  if (kind === 0) {
    for (let i = -4; i < 12; i++) {
      ctx.globalAlpha = 0.5;
      ctx.fillRect(i * 16, 0, 6, 128);
    }
  } else if (kind === 1) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(x * 16 + (y % 2) * 8 + 4, y * 16 + 8, 3.4, 0, TAU);
        ctx.fill();
      }
    }
  } else {
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        ctx.save();
        ctx.translate(x * 44 + 22, y * 44 + 22);
        for (let i = 0; i < 3; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, -11);
          ctx.lineTo(0, 11);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  const tex = toColorTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createGroundAlphaTexture(): THREE.CanvasTexture {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.45, '#cfcfcf');
  grad.addColorStop(0.8, '#3a3a3a');
  grad.addColorStop(1, '#000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

export function createGroundBumpTexture(): THREE.CanvasTexture {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 16;
    const l = (100 + Math.random() * 100) | 0;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${l},${l},${l},0.5)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  return bump;
}

export function createSunRayTexture(): THREE.CanvasTexture {
  const canvas = makeCanvas(32, 256);
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,244,205,0.9)');
  grad.addColorStop(1, 'rgba(255,244,205,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRainbowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = makeCanvas(1024, 512);
  const ctx = canvas.getContext('2d')!;
  const cx = 512;
  const cy = 500;
  const cols = ['255,70,90', '255,160,60', '255,235,80', '110,220,120', '90,170,255', '140,110,235'];

  ctx.filter = 'blur(5px)';
  cols.forEach((col, i) => {
    ctx.strokeStyle = `rgba(${col},0.8)`;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, 440 - i * 21, Math.PI, 0);
    ctx.stroke();
  });

  return toColorTexture(canvas, maxAnisotropy);
}

export function drawSignCanvas(canvas: HTMLCanvasElement, text: string): void {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const label = text.trim() || 'Merry Christmas';
  const maxWidth = canvas.width - 110;
  let fontSize = 150;
  ctx.font = `700 ${fontSize}px 'Dancing Script','Segoe Script','Brush Script MT','Apple Chancery',cursive`;
  const measured = ctx.measureText(label).width;
  if (measured > maxWidth && measured > 0) {
    fontSize = Math.max(46, Math.floor((fontSize * maxWidth) / measured));
    ctx.font = `700 ${fontSize}px 'Dancing Script','Segoe Script','Brush Script MT','Apple Chancery',cursive`;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const layers: Array<[number, string]> = [
    [44, 'rgba(255,140,200,0.9)'],
    [20, 'rgba(255,190,220,0.9)'],
    [0, '#fff'],
  ];

  for (const [blur, col] of layers) {
    ctx.shadowColor = 'rgba(255,150,205,1)';
    ctx.shadowBlur = blur;
    if (col === '#fff') {
      const grad = ctx.createLinearGradient(0, 60, 0, 200);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(1, '#ffd1e6');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = col;
    }
    ctx.fillText(label, canvas.width / 2, 134);
  }
}
