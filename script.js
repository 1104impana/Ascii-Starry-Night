const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });

const DESKTOP_COLS = 350;
const PHONE_COLS = 200;
const CW = 6, CH = 9;
const CHARS = ".:-~=+*oxaO#%&@";
const SWIRLS = [[.52,.37,.22], [.90,.14,.11], [.29,.53,.07]];
const STARS = [[.23,.09,.09], [.33,.57,.11], [.11,.49,.07],
               [.03,.64,.07], [.57,.06,.06], [.70,.07,.06]];

let COLS = DESKTOP_COLS;
let ROWS, pixels, rafId;
let warmHome, cellX, cellY, starHits;
const srcOut = [0, 0];
const colorCache = new Map();

const isPhone = window.matchMedia('(max-width: 768px)');
const DESKTOP_SRC = '1902.jpg';
const PHONE_SRC = 'phone.jpg'; // replace with your phone image filename

function getSrc() {
  return isPhone.matches ? PHONE_SRC : DESKTOP_SRC;
}

const img = new Image();
img.onload = () => {
  COLS = isPhone.matches ? PHONE_COLS : DESKTOP_COLS;
  ROWS = Math.round(COLS * (img.height / img.width) * (CW / CH));

  const small = document.createElement('canvas');
  small.width = COLS;
  small.height = ROWS;
  const s = small.getContext('2d', { willReadFrequently: true });
  s.drawImage(img, 0, 0, COLS, ROWS);
  pixels = s.getImageData(0, 0, COLS, ROWS).data;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = COLS * CW * dpr;
  canvas.height = ROWS * CH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  precomputeGrid();
  colorCache.clear();

  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(draw);
};

img.onerror = () => alert('starry.jpg not found. Put it next to index.html.');

function loadImage() {
  if (rafId) cancelAnimationFrame(rafId);
  img.src = getSrc();
}

function isWarmPixel(i) {
  return pixels[i + 1] > 120 && pixels[i] > pixels[i + 2] * 0.9;
}

function precomputeGrid() {
  const total = ROWS * COLS;
  warmHome = new Uint8Array(total);
  cellX = new Float32Array(total);
  cellY = new Float32Array(total);
  starHits = new Array(total);

  for (let r = 0; r < ROWS; r++) {
    const y = r / ROWS;
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      const x = c / COLS;
      cellX[idx] = x;
      cellY[idx] = y;
      warmHome[idx] = isWarmPixel(idx * 4) ? 1 : 0;

      const hits = [];
      for (let k = 0; k < STARS.length; k++) {
        const [cx, cy, rad] = STARS[k];
        const dx = (x - cx) * 1.26;
        const dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d < rad) {
          hits.push([1 - d / rad, Math.atan2(dy, dx), d]);
        }
      }
      starHits[idx] = hits.length ? hits : null;
    }
  }
}

// where each character takes its colour from (zero allocations)
function source(x, y, t) {
  if (Math.hypot(x - .90, y - .15) < .11) { srcOut[0] = x; srcOut[1] = y; return srcOut; }
  if (y > .66) { srcOut[0] = x; srcOut[1] = y; return srcOut; }
  if (x > .1 && x < .27 && y > .1) { srcOut[0] = x; srcOut[1] = y; return srcOut; }

  let sx = x + .008 * Math.sin(y * 25 + t * 2);
  let sy = y + .008 * Math.sin(x * 20 - t * 1.5);
  for (let s = 0; s < SWIRLS.length; s++) {
    const [cx, cy, r] = SWIRLS[s];
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d < r) {
      const a = (1 - d / r) * 1.2 * Math.sin(t * 1.5 - d * 20);
      const cosA = Math.cos(a), sinA = Math.sin(a);
      sx = cx + dx * cosA - dy * sinA;
      sy = cy + dx * sinA + dy * cosA;
    }
  }
  srcOut[0] = sx;
  srcOut[1] = sy;
  return srcOut;
}

function glowAt(idx, t) {
  const hits = starHits[idx];
  if (!hits) return 0;
  let best = 0;
  for (let i = 0; i < hits.length; i++) {
    const [falloff, angle, d] = hits[i];
    const spiral = Math.sin(2 * angle + d * 90 - t * 4);
    const val = falloff * (0.7 + spiral);
    if (val > best) best = val;
  }
  return best;
}

function rgbCached(r, g, b) {
  const rq = r < 0 ? 0 : r > 255 ? 255 : r | 0;
  const gq = g < 0 ? 0 : g > 255 ? 255 : g | 0;
  const bq = b < 0 ? 0 : b > 255 ? 255 : b | 0;
  // Quantize slightly to reuse strings across frames
  const key = ((rq >> 2) << 12) | ((gq >> 2) << 6) | (bq >> 2);
  let style = colorCache.get(key);
  if (!style) {
    style = `rgb(${rq},${gq},${bq})`;
    colorCache.set(key, style);
  }
  return style;
}

function draw(ms) {
  const t = ms * 0.001;
  const w = COLS * CW;
  const h = ROWS * CH;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.font = 'bold 10px monospace';
  ctx.textBaseline = 'alphabetic';

  const charMax = CHARS.length - 1;

  for (let r = 0; r < ROWS; r++) {
    const yBase = r * CH + CH;
    const rowOffset = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const idx = rowOffset + c;
      const x = cellX[idx];
      const y = cellY[idx];

      source(x, y, t);
      const px = Math.max(0, Math.min(COLS - 1, Math.round(srcOut[0] * COLS)));
      const py = Math.max(0, Math.min(ROWS - 1, Math.round(srcOut[1] * ROWS)));

      let i = (py * COLS + px) * 4;
      const home = idx * 4;
      if (warmHome[idx] || isWarmPixel(i)) i = home;

      const R = pixels[i], G = pixels[i + 1], B = pixels[i + 2];
      const light = (0.3 * R + 0.6 * G + 0.1 * B) / 255;
      const k = glowAt(idx, t);

      ctx.fillStyle = rgbCached(R + 150 * k, G + 130 * k, B + 40 * k);
      ctx.fillText(CHARS[(light * charMax) | 0], c * CW, yBase);
    }
  }

  rafId = requestAnimationFrame(draw);
}

loadImage();
isPhone.addEventListener('change', loadImage);
