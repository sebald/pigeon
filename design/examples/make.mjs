// The made-up pictures in the example questions, drawn pixel by pixel. node make.mjs -> *.png
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

function canvas(width, height, scale, back = null, extra = 0) {
  const pixels = Array.from(
    { length: width * height },
    () => back && hex(back),
  );
  const set = (x, y, colour) => {
    if (x >= 0 && y >= 0 && x < width && y < height)
      pixels[y * width + x] = hex(colour);
  };
  const where = (colour, inside) => {
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) if (inside(x, y)) set(x, y, colour);
  };
  return {
    where,
    box: (x, y, w, h, colour) =>
      where(colour, (a, b) => a >= x && a < x + w && b >= y && b < y + h),
    ball: (cx, cy, rx, ry, colour) =>
      where(colour, (a, b) => ((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 <= 1),
    save(name) {
      const [W, H] = [width * scale, height * scale + extra];
      const raw = Buffer.alloc((W * 4 + 1) * H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const p =
            pixels[Math.floor(y / scale) * width + Math.floor(x / scale)];
          if (p) raw.set([...p, 255], y * (W * 4 + 1) + 1 + x * 4);
        }
      const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]),
          out = Buffer.alloc(body.length + 8);
        out.writeUInt32BE(data.length);
        body.copy(out, 4);
        out.writeUInt32BE(crc32(body), body.length + 4);
        return out;
      };
      const head = Buffer.alloc(13);
      head.writeUInt32BE(W);
      head.writeUInt32BE(H, 4);
      head.set([8, 6, 0, 0, 0], 8);
      writeFileSync(
        new URL(name, import.meta.url),
        Buffer.concat([
          Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
          chunk('IHDR', head),
          chunk('IDAT', deflateSync(raw, { level: 9 })),
          chunk('IEND', Buffer.alloc(0)),
        ]),
      );
    },
  };
}

function snowman(name, hat, extra = 0) {
  const c = canvas(39, 59, 2, null, extra);
  c.box(2, 27, 9, 1, '#6b4a34');
  c.box(3, 24, 1, 4, '#6b4a34');
  c.box(28, 27, 9, 1, '#6b4a34');
  c.box(35, 24, 1, 4, '#6b4a34');
  c.ball(19, 46, 15, 12.5, '#a9b9d6');
  c.ball(18, 45, 14, 11.5, '#eef3fb');
  c.ball(19, 30, 11, 9, '#a9b9d6');
  c.ball(18.3, 29.5, 10.2, 8.4, '#eef3fb');
  c.ball(19, 18, 8.5, 8, '#a9b9d6');
  c.ball(18.4, 17.5, 7.8, 7.4, '#eef3fb');
  for (const y of [31, 40, 46]) c.box(18, y, 2, 2, '#38405a');
  c.box(15, 16, 2, 2, '#2a2f45');
  c.box(21, 16, 2, 2, '#2a2f45');
  c.box(18, 18, 7, 2, '#f0803c');
  c.box(18, 20, 4, 1, '#cf6224');
  c.box(15, 22, 1, 1, '#2a2f45');
  c.box(16, 23, 5, 1, '#2a2f45');
  c.box(21, 22, 1, 1, '#2a2f45');
  c.box(11, 24, 16, 3, '#3d8f83');
  c.box(23, 26, 4, 9, '#3d8f83');
  c.box(23, 33, 4, 1, '#2b6c63');
  hat(c);
  c.save(name);
}
snowman('hat-today.png', c => {
  c.where(
    '#cc4b4b',
    (x, y) => y >= 7 && y < 13 && Math.abs(x - 19) <= 2 + (y - 6),
  );
  c.box(11, 12, 17, 2, '#f3e2d2');
  c.ball(19, 6, 2, 2, '#f3e2d2');
});
snowman(
  'hat-a.png',
  c => {
    c.box(12, 0, 15, 12, '#343a55');
    c.box(12, 8, 15, 3, '#cc4b4b');
    c.box(8, 11, 23, 2, '#262b42');
  },
  1,
);
snowman('hat-b.png', c => {
  c.where(
    '#e6b84f',
    (x, y) => y < 11 && ((x - 19) / 7.5) ** 2 + ((y - 10) / 6.5) ** 2 <= 1,
  );
  c.box(12, 8, 15, 2, '#b5573c');
  c.box(6, 10, 27, 1, '#d9a63c');
  c.box(3, 11, 33, 1, '#d9a63c');
});

function harbor(
  name,
  { size = 1, at = 150, beam = 0, dark = false, fog = false },
) {
  const c = canvas(240, 114, 6, dark ? '#0d1226' : '#28315c');
  if (!dark) {
    c.box(0, 34, 240, 22, '#3a4378');
    c.box(0, 56, 240, 24, '#5a5590');
  }
  for (let i = 0; i < 46; i++)
    c.box(
      (i * i * 37 + i * 91) % 240,
      (i * i * 13 + i * 7) % 52,
      1,
      1,
      dark ? '#4a5382' : '#c9cdee',
    );
  const w = 9 * size,
    top = 80 - 48 * size;
  if (beam)
    c.where(
      '#8f86a8',
      (x, y) => x < at && Math.abs(y - top + 3) < 3 + (at - x) * beam && y < 84,
    );
  c.box(0, 84, 240, 30, dark ? '#0a1a2e' : '#1d3f63');
  for (let i = 0; i < 60; i++)
    c.box(
      (i * 53) % 236,
      87 + ((i * 17) % 26),
      5,
      1,
      dark ? '#16304c' : '#34648c',
    );
  c.ball(at, 88, 26 * size + 8, 9, dark ? '#121626' : '#2b2d45');
  c.where(
    dark ? '#20253c' : '#e9e3d8',
    (x, y) =>
      y >= top &&
      y < 84 &&
      Math.abs(x - at) <= w * (0.62 + (0.38 * (y - top)) / (84 - top)),
  );
  c.where(
    dark ? '#2d2338' : '#c94f4c',
    (x, y) =>
      y >= top &&
      y < 84 &&
      Math.floor((y - top) / (9 * size)) % 2 === 1 &&
      Math.abs(x - at) <= w * (0.62 + (0.38 * (y - top)) / (84 - top)),
  );
  c.box(at - w * 0.8, top - 1, w * 1.6, 2, '#22253b');
  c.box(at - w * 0.5, top - 8 * size, w, 8 * size, '#ffd76e');
  c.where(
    '#c94f4c',
    (x, y) =>
      y >= top - 13 * size &&
      y < top - 8 * size &&
      Math.abs(x - at) <= (y - top + 14 * size) * 1.1,
  );
  if (fog)
    for (let i = 0; i < 9; i++)
      c.box(((i * 71) % 200) - 20, 74 + ((i * 7) % 24), 70, 3, '#8d93bd');
  c.save(name);
}
harbor('harbor-today.png', {});
harbor('harbor-a.png', { size: 1.55, at: 120 });
harbor('harbor-b.png', { beam: 0.28, at: 176, fog: true });
harbor('harbor-c.png', { dark: true });
/** What Pip wore in earlier rounds. */
snowman('hat-b-before.png', c => {
  c.where(
    '#e6b84f',
    (x, y) => y < 11 && ((x - 19) / 7.5) ** 2 + ((y - 10) / 6.5) ** 2 <= 1,
  );
  c.box(12, 8, 15, 2, '#b5573c');
  c.box(10, 10, 19, 1, '#d9a63c');
  c.box(9, 11, 21, 1, '#d9a63c');
});
snowman('hat-plain.png', c => {
  c.box(13, 4, 13, 8, '#7a5a44');
  c.box(13, 9, 13, 2, '#5b4132');
  c.box(9, 11, 21, 2, '#5b4132');
});
