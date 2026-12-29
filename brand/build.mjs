// All brand pictures come from ONE drawing (master-gemini.jpeg) and ONE grain. Never redraw the pigeon.
// Its closed eyes for a blink are the one exception, see 5.
// node build.mjs  ->  pigeon.png (cut out, no grain), icon.png, peeking.png, lids.png
import sharp from 'sharp';
const here = new URL('.', import.meta.url).pathname;
const VIOLET = [89, 86, 186],
  PAPER = [245, 241, 229],
  PALE = [206, 204, 230]; // pale = violet thinned with paper

// 1. cut the bird out of the white background
const {
  data: m,
  info: { width: W, height: H },
} = await sharp(here + 'master-gemini.jpeg')
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const outside = new Uint8Array(W * H),
  stack = [];
const white = p => Math.min(m[p * 3], m[p * 3 + 1], m[p * 3 + 2]) > 205;
for (let x = 0; x < W; x++) stack.push(x);
for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
while (stack.length) {
  const p = stack.pop();
  if (outside[p] || !white(p)) continue;
  outside[p] = 1;
  const x = p % W;
  if (x) stack.push(p - 1);
  if (x < W - 1) stack.push(p + 1);
  if (p >= W) stack.push(p - W);
  if (p < W * (H - 1)) stack.push(p + W);
}
// flat inks: everything close to an ink becomes exactly that ink, the only texture is our own grain
const INKS = [VIOLET, [235, 108, 65], [100, 55, 86], PAPER];
const snap = c => {
  let best,
    dist = 1e9;
  for (const k of INKS) {
    const d = Math.hypot(c[0] - k[0], c[1] - k[1], c[2] - k[2]);
    if (d < dist) {
      dist = d;
      best = k;
    }
  }
  const t = Math.max(0, Math.min(1, (62 - dist) / 14));
  return c.map((v, i) => v + (best[i] - v) * t);
};
// the closed outline: thin folds that open to the outside are paper, not holes
const close = (() => {
  let a = Uint8Array.from(outside, v => 1 - v);
  const n = 16;
  const pass = (src, horiz, want) => {
    const out = new Uint8Array(W * H),
      L = horiz ? W : H,
      M = horiz ? H : W,
      at = (l, k) => (horiz ? k * W + l : l * W + k);
    for (let k = 0; k < M; k++) {
      let c = 0;
      for (let l = -n; l < L; l++) {
        if (l + n < L && src[at(l + n, k)] === want) c++;
        if (l - n - 1 >= 0 && src[at(l - n - 1, k)] === want) c--;
        if (l >= 0) out[at(l, k)] = c ? want : 1 - want;
      }
    }
    return out;
  };
  a = pass(pass(a, true, 1), false, 1);
  return pass(pass(a, true, 0), false, 0);
})();
const bird = Buffer.alloc(W * H * 4),
  R = 3;
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (outside[p]) {
      if (close[p]) bird.set([...PAPER, 255], p * 4);
      continue;
    }
    let edge = false;
    for (let j = -R; j <= R && !edge; j++)
      for (let i = -R; i <= R; i++) {
        const a = x + i,
          b = y + j;
        if (a >= 0 && a < W && b >= 0 && b < H && outside[b * W + a]) {
          edge = true;
          break;
        }
      }
    let c = [m[p * 3], m[p * 3 + 1], m[p * 3 + 2]],
      a = 255;
    if (edge) {
      a = Math.max(0, Math.min(255, (255 * (250 - c[0])) / (250 - VIOLET[0])));
      if (c[0] < 200 && c[0] > c[2]) a = 255;
      else c = VIOLET;
    }
    if (edge && close[p] && a < 255) {
      c = c.map((v, i) => PAPER[i] + ((v - PAPER[i]) * a) / 255);
      let rim = false;
      for (let j = -6; j <= 6 && !rim; j += 3)
        for (let i = -6; i <= 6; i += 3) {
          const u = x + i,
            v = y + j;
          if (u >= 0 && u < W && v >= 0 && v < H && !close[v * W + u]) {
            rim = true;
            break;
          }
        }
      if (rim) c = VIOLET;
      else a = 255;
    } else c = snap(c);
    bird.set([...c, a], p * 4);
  }
const cut = sharp(bird, { raw: { width: W, height: H, channels: 4 } }).png();
await cut.toFile(here + 'pigeon.png');

// 2. the grain: paper-coloured specks where there is ink. Same size and density in every picture (per 1000 px of output)
async function grain(img, { size = 1, amount = 0.5, onlyDark = true } = {}) {
  const {
    data: d,
    info: { width: w, height: h },
  } = await sharp(img)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let s = 7;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const field = async blur => {
    const n = Buffer.alloc(w * h);
    for (let i = 0; i < n.length; i++) n[i] = rnd() * 256;
    return sharp(n, { raw: { width: w, height: h, channels: 1 } })
      .blur(blur)
      .normalise()
      .toColourspace('b-w')
      .raw()
      .toBuffer();
  };
  const std = b => {
    let m = 0,
      v = 0;
    for (const x of b) m += x;
    m /= b.length;
    for (const x of b) v += (x - m) ** 2;
    v = Math.sqrt(v / b.length);
    return i => (b[i] - m) / v;
  };
  const [fine, wide] = (
    await Promise.all([field(0.8 * size), field(16 * size)])
  ).map(std);
  for (let i = 0; i < w * h; i++) {
    const q = i * 4;
    if (!d[q + 3]) continue;
    const pale = d[q] > 215 && d[q + 1] > 210;
    if (pale) continue; // paper stays paper: the eyes
    const k =
      Math.max(0, Math.min(1, (fine(i) + wide(i) * 0.28 - 0.55) / 0.9)) *
      amount; // about a quarter of the ink is speckled
    for (let c = 0; c < 3; c++) d[q + c] = d[q + c] + (PAPER[c] - d[q + c]) * k;
  }
  return sharp(d, { raw: { width: w, height: h, channels: 4 } })
    .png()
    .toBuffer();
}
// the white line of the second, slightly shifted print
const paperShape = async (img, dx, dy) => {
  const { data: a, info } = await sharp(img)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < a.length; i += 4) a.set(PAPER, i);
  return { input: await sharp(a, { raw: info }).png().toBuffer(), dx, dy };
};

const box = await sharp(here + 'pigeon.png')
  .trim()
  .toBuffer({ resolveWithObject: true });
const BW = box.info.width;
console.log('master', W, H, 'bird', BW, box.info.height);

// 3. the icon: 1024, macOS tile 824
{
  const T = 824,
    w = Math.round(T * 0.64),
    b = await sharp(box.data)
      .resize({ width: w })
      .toBuffer({ resolveWithObject: true });
  const top = Math.round(T * 0.18),
    hh = Math.min(T - top, b.info.height),
    crop = await sharp(b.data)
      .extract({ left: 0, top: 0, width: w, height: hh })
      .toBuffer();
  const left = Math.round((T - w) / 2),
    ps = await paperShape(crop, 5, 3);
  const tile = await sharp({
    create: {
      width: T,
      height: T,
      channels: 4,
      background: { r: PALE[0], g: PALE[1], b: PALE[2], alpha: 1 },
    },
  })
    .composite([
      {
        input: await sharp(ps.input)
          .extract({ left: 0, top: 0, width: w, height: hh - 3 })
          .toBuffer(),
        left: left + 5,
        top: top + 3,
      },
      { input: crop, left, top },
    ])
    .png()
    .toBuffer();
  const g = await grain(tile, { size: 1, amount: 0.34 });
  const mask = Buffer.from(
    `<svg width="${T}" height="${T}"><rect width="${T}" height="${T}" rx="185"/></svg>`,
  );
  const round = await sharp(g)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
  await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: round, left: 100, top: 100 }])
    .png()
    .toFile(here + 'icon.png');
}

// 4. peeking up from below, for the empty inbox: the same bird, a little tilted, cut off below its collar. 2x size
async function peek(png) {
  const t = await sharp(png)
    .rotate(9, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const whole = await sharp(t)
    .trim()
    .png()
    .toBuffer({ resolveWithObject: true });
  const cutOff = await sharp(whole.data)
    .extract({
      left: 0,
      top: 0,
      width: whole.info.width,
      height: Math.round(whole.info.height * 0.6),
    })
    .png()
    .toBuffer();
  return grain(
    await sharp(cutOff).trim().resize({ height: 1000 }).png().toBuffer(),
    { size: 1, amount: 0.34 },
  );
}
const open = await peek(box.data);
await sharp(open).toFile(here + 'peeking.png');

// 5. its lids, to lay over peeking.png when it blinks. From blink-gemini.jpeg, the same drawing with closed eyes,
// only the two eyes are taken, in our violet and paper. Everything else stays see-through
{
  const g = await sharp(here + 'blink-gemini.jpeg')
      .removeAlpha()
      .raw()
      .toBuffer(),
    closed = Buffer.from(bird);
  for (const [cx, cy, r] of [
    [623, 740, 158],
    [1039, 666, 158],
  ])
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.hypot(x - cx, y - cy) > r) continue;
        const p = y * W + x,
          paper = Math.max(0, Math.min(1, (g[p * 3] - 120) / 90));
        closed.set(
          VIOLET.map((v, i) => Math.round(v + (PAPER[i] - v) * paper)),
          p * 4,
        );
      }
  const shut = await sharp(
    await sharp(closed, { raw: { width: W, height: H, channels: 4 } })
      .png()
      .toBuffer(),
  )
    .trim()
    .png()
    .toBuffer();
  const raw = png =>
    sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: a }, { data: b, info }] = await Promise.all([
    raw(open),
    raw(await peek(shut)),
  ]);
  let top = info.height,
    bottom = 0;
  for (let q = 0; q < b.length; q += 4) {
    if (
      a[q] === b[q] &&
      a[q + 1] === b[q + 1] &&
      a[q + 2] === b[q + 2] &&
      a[q + 3] === b[q + 3]
    ) {
      b.fill(0, q, q + 4);
      continue;
    }
    const y = Math.floor(q / 4 / info.width);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  console.log(
    'peeking',
    info.width,
    info.height,
    'lids from',
    top,
    'to',
    bottom,
  );
  await sharp(b, { raw: info })
    .png({ compressionLevel: 9 })
    .toFile(here + 'lids.png');
}
