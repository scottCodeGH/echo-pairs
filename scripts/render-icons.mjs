/**
 * Renders Echo Pairs home-screen / PWA icons from Chladni nodal lines (mode 1,2,1).
 */
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, '..', 'public');

const MARIGOLD = [244, 181, 46];
const AUBERGINE = [59, 18, 57];
const SAND = [255, 241, 214];

const MODE = { n: 1, m: 2, sign: 1 };

function chladni(x, y) {
  const a = MODE.n * Math.PI;
  const b = MODE.m * Math.PI;
  return (
    Math.cos(a * x) * Math.cos(b * y) +
    MODE.sign * Math.cos(b * x) * Math.cos(a * y)
  );
}

function insideRoundedRect(x, y, x0, y0, w, h, r) {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
  const nx = x - x0;
  const ny = y - y0;
  if (nx < r && ny < r) return (nx - r) ** 2 + (ny - r) ** 2 <= r * r;
  if (nx > w - r && ny < r) return (nx - (w - r)) ** 2 + (ny - r) ** 2 <= r * r;
  if (nx < r && ny > h - r) return (nx - r) ** 2 + (ny - (h - r)) ** 2 <= r * r;
  if (nx > w - r && ny > h - r) return (nx - (w - r)) ** 2 + (ny - (h - r)) ** 2 <= r * r;
  return true;
}

function render(size) {
  const pad = Math.round(size * 0.11);
  const plate = size - 2 * pad;
  const radius = Math.round(size * 0.0625);
  const grain = Math.max(1, Math.round(size / 128));
  const nodalBand = 0.09;
  const data = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (!insideRoundedRect(x, y, pad, pad, plate, plate, radius)) {
        data[i] = MARIGOLD[0];
        data[i + 1] = MARIGOLD[1];
        data[i + 2] = MARIGOLD[2];
        data[i + 3] = 255;
        continue;
      }
      const u = (x - pad) / plate;
      const v = (y - pad) / plate;
      const h = chladni(u, v);
      const onNodal =
        Math.abs(h) < nodalBand &&
        (hash(x, y) % 3 !== 0 || Math.abs(h) < nodalBand * 0.45);
      if (onNodal) {
        data[i] = SAND[0];
        data[i + 1] = SAND[1];
        data[i + 2] = SAND[2];
        data[i + 3] = 255;
      } else {
        data[i] = AUBERGINE[0];
        data[i + 1] = AUBERGINE[1];
        data[i + 2] = AUBERGINE[2];
        data[i + 3] = 255;
      }
    }
  }

  const inPlate = (px, py) =>
    insideRoundedRect(px, py, pad, pad, plate, plate, radius);

  // Expand grain pixels slightly for crispness at small sizes (stay inside the plate).
  if (grain > 1) {
    const copy = Buffer.from(data);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        if (copy[i] !== SAND[0]) continue;
        for (let dy = 0; dy < grain && y + dy < size; dy++) {
          for (let dx = 0; dx < grain && x + dx < size; dx++) {
            const px = x + dx;
            const py = y + dy;
            if (!inPlate(px, py)) continue;
            const j = (py * size + px) * 4;
            data[j] = SAND[0];
            data[j + 1] = SAND[1];
            data[j + 2] = SAND[2];
            data[j + 3] = 255;
          }
        }
      }
    }
  }

  // Hard clip: nothing from the plate may sit outside the rounded rect.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inPlate(x, y)) continue;
      const i = (y * size + x) * 4;
      data[i] = MARIGOLD[0];
      data[i + 1] = MARIGOLD[1];
      data[i + 2] = MARIGOLD[2];
      data[i + 3] = 255;
    }
  }

  return data;
}

function hash(x, y) {
  return (x * 374761393 + y * 668265263) >>> 0;
}

async function writePng(name, size) {
  const raw = render(size);
  await sharp(raw, { raw: { width: size, height: size, channels: 4 } })
    .png()
    .toFile(join(publicDir, name));
}

mkdirSync(publicDir, { recursive: true });
await writePng('icon-512.png', 512);
await writePng('icon-192.png', 192);
await writePng('apple-touch-icon.png', 180);

// Preview artifact for review
const previewPath = '/opt/cursor/artifacts/echo-pairs-app-icon-preview.png';
await sharp(render(512), { raw: { width: 512, height: 512, channels: 4 } })
  .png()
  .toFile(previewPath);

console.log('Wrote public/icon-512.png, icon-192.png, apple-touch-icon.png');
console.log('Preview:', previewPath);