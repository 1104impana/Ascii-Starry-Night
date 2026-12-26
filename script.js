const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d');

const COLS = 350, CW = 6, CH = 9;              // raise COLS for more detail
const CHARS = ".:-~=+*oxaO#%&@";               // dark to bright
const SWIRLS = [[.52,.37,.22], [.90,.14,.11], [.29,.53,.07]];
const STARS = [[.23,.09,.09], [.33,.57,.11], [.11,.49,.07],
               [.03,.64,.07], [.57,.06,.06], [.70,.07,.06]];
let ROWS, pixels;

const img = new Image();
img.onload = () => {
  ROWS = Math.round(COLS * (img.height / img.width) * (CW / CH));
  const small = document.createElement('canvas');
  small.width = COLS; small.height = ROWS;
  const s = small.getContext('2d');
  s.drawImage(img, 0, 0, COLS, ROWS);
  pixels = s.getImageData(0, 0, COLS, ROWS).data;
  canvas.width = COLS * CW; canvas.height = ROWS * CH;
  requestAnimationFrame(draw);
};
img.onerror = () => alert('starry.jpg not found. Put it next to index.html.');
img.src = 'image.jpg';

// true for white-yellow pixels
function warm(i) {
  return pixels[i+1] > 120 && pixels[i] > pixels[i+2] * 0.9;
}

// where each character takes its colour from
function source(x, y, t) {
  if (Math.hypot(x - .90, y - .15) < .11) return [x, y];   // moon stays still
  if (y > .66) return [x, y];                              // village stays still
  if (x > .1 && x < .27 && y > .1) return [x, y];          // cypress stays still

  let sx = x + .008 * Math.sin(y*25 + t*2);
  let sy = y + .008 * Math.sin(x*20 - t*1.5);
  for (const [cx, cy, r] of SWIRLS) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d < r) {
      const a = (1 - d/r) * 1.2 * Math.sin(t*1.5 - d*20);
      sx = cx + dx*Math.cos(a) - dy*Math.sin(a);
      sy = cy + dx*Math.sin(a) + dy*Math.cos(a);
    }
  }
  return [sx, sy];
}

// spiral glow around each star
function glow(x, y, t) {
  for (const [cx, cy, r] of STARS) {
    const dx = (x - cx) * 1.26, dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d < r) {
      const spiral = Math.sin(2*Math.atan2(dy, dx) + d*90 - t*4);
      return (1 - d/r) * (0.7 + spiral);
    }
  }
  return 0;
}

function draw(ms) {
  const t = ms / 1000;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 10px monospace';

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = c / COLS, y = r / ROWS;
      const [sx, sy] = source(x, y, t);
      const px = Math.max(0, Math.min(COLS-1, Math.round(sx * COLS)));
      const py = Math.max(0, Math.min(ROWS-1, Math.round(sy * ROWS)));

      let i = (py * COLS + px) * 4;
      const home = (r * COLS + c) * 4;
      if (warm(home) || warm(i)) i = home;      // yellow stays put

      const R = pixels[i], G = pixels[i+1], B = pixels[i+2];
      const light = (.3*R + .6*G + .1*B) / 255;
      const k = glow(x, y, t);

      ctx.fillStyle = `rgb(${R + 150*k}, ${G + 130*k}, ${B + 40*k})`;
      ctx.fillText(CHARS[Math.floor(light * (CHARS.length-1))], c*CW, r*CH + CH);
    }
  }
  requestAnimationFrame(draw);
}