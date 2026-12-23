import * as THREE from 'three';
import { at, bands, block, column, flag, pane, post, prism, shelf, sides, spread, stone, wall } from './bund3d.js';
import { shopUV } from './textures.js';

/** The two old department stores that face each other on Nanjing Road at Zhejiang Middle Road, modelled from a photograph. */
const BASE = 0.15, HALF = Math.PI / 2, IRON = '#23272b', GOLD = '#c79a3c';

/** Iron balcony rail along the wall, `z` metres out, standing on a thin slab. */
function rail(B, x0, x1, y, z, step = 0.55, color = IRON) {
  const w = x1 - x0, c = (x0 + x1) / 2, n = Math.max(2, Math.round(w / step)); for (const h of [0.12, 0.92]) B.box('paint', w, 0.07, 0.07, c, y + h, z, color);
  for (let i = 0; i <= n; i++) B.box('paint', 0.045, 0.95, 0.045, x0 + (i * w) / n, y, z, color); for (const x of [x0, x1]) B.box('paint', 0.06, 0.9, z, x, y + 0.05, z / 2, color);
}
const balcony = (B, x, w, y, d, stoneColor) => { B.box('solid', w, 0.22, d, x, y - 0.22, d / 2, stoneColor); for (const s of [-1, 1]) B.box('solid', 0.3, 0.75, d * 0.7, x + s * (w / 2 - 0.5), y - 0.95, d * 0.35, stoneColor); rail(B, x - w / 2 + 0.06, x + w / 2 - 0.06, y, d - 0.07); };
/** Shop window behind an opening. */
let shop = 3; const display = (B, x, w, h, z, plain) => { shop = (shop * 5 + 3) % 16; const [a, b, c, d] = shopUV(shop); B.quad('shops', w, h, x, 0, z, { uv: [a, b, c, plain ? b + (d - b) * 0.76 : d] }); }; // `plain` leaves the name board out
/** Burst of coloured light tubes, like the festival decorations on the balconies. */
function burst(B, x, y, z, r, a, b) { for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.283; B.add('glow', new THREE.BoxGeometry(r * 0.72, 0.07, 0.05), { x: x + Math.cos(t) * r * 0.6, y: y + Math.sin(t) * r * 0.6, z, rz: t, color: i % 2 ? a : b }); } B.ball('glow', 0.1, x, y, z + 0.03, '#fff0c0', { seg: 8, rows: 6 }); }

/** Stepped baroque tower: square stages with arches and paired columns, then a round temple, dome and spire. */
function tower(B, x, z, rot, y0, k, C, D, { clock = false, mast = 7 } = {}) {
  const face = (y, fn) => { for (let i = 0; i < 4; i++) { B.setFrame(x, BASE + y, z, rot + i * HALF); fn(i); } }, flat = (y) => B.setFrame(x, BASE + y, z, rot); let y = y0;
  // Foot, swept outwards like a bell
  flat(y); for (const [r0, r1, h, o] of [[6.2, 8, 1.3, 0], [5.35, 6.2, 1.9, 1.3], [5, 5.35, 3, 3.2]]) B.add('f_ashlar', prism(4, r0 * 1.414 * k, r1 * 1.414 * k, h * k), { y: (o + h / 2) * k, ry: Math.PI / 4, color: C });
  if (clock) face(y + 4.1 * k, () => { const Z = 5.18 * k, R = 1.75 * k; B.cyl('solid', R * 1.16, R * 1.16, 0.3, 0, -0.15, Z, D, { rx: HALF, seg: 32 }); B.cyl('paint', R, R, 0.34, 0, -0.17, Z + 0.03, '#1b1e22', { rx: HALF, seg: 32 }); for (let i = 0; i < 12; i++) { const a = i * 0.5236; B.add('solid', new THREE.BoxGeometry(i % 3 ? 0.06 : 0.12, 0.34 * k, 0.05), { x: Math.sin(a) * R * 0.78, y: Math.cos(a) * R * 0.78, z: Z + 0.22, rz: -a, color: '#e9dfc4' }); } for (const [a, l] of [[-0.9, 0.5], [0.95, 0.74]]) B.add('solid', new THREE.BoxGeometry(0.1, R * l, 0.06), { x: Math.sin(a) * R * l * 0.5, y: Math.cos(a) * R * l * 0.5, z: Z + 0.25, rz: -a, color: '#f3ead2' }); });
  y += 6.2 * k; flat(y); B.box('solid', 11.2 * k, 0.55 * k, 11.2 * k, 0, 0, 0, D); y += 0.55 * k;
  for (const [w, h] of [[3.7, 7.4], [2.7, 6.1]]) {
    const W = w * k, H = h * k; face(y, () => { wall(B, -W, W, 0, H, [{ x: 0, y: 0.9 * k, w: W * 0.72, h: H * 0.66, arch: 1, d: 0.7 * k }], C, { z: W }); for (const s of [-1, 1]) for (const q of [0.98, 0.68]) column(B, s * W * q * 1.04, W * 1.1, 0.25 * k, H - 0.5 * k, 0.3 * k, C); rail(B, -W * 0.36, W * 0.36, 0.9 * k, W + 0.35 * k, 0.4); B.box('solid', W * 0.5, 0.5 * k, 0.3 * k, 0, H * 0.78, W + 0.08, D); });
    flat(y); B.box('solid', W * 2.55, 0.28 * k, W * 2.55, 0, 0, 0, D); B.box('solid', W * 2.6, 0.6 * k, W * 2.6, 0, H - 0.3 * k, 0, C); B.box('solid', W * 2.8, 0.3 * k, W * 2.8, 0, H + 0.3 * k, 0, D); for (const a of [-1, 1]) for (const b of [-1, 1]) B.ball('solid', 0.32 * k, a * W * 1.2, H + 1 * k, b * W * 1.2, C, { s: [1, 1.7, 1], seg: 10, rows: 8 }); y += H + 0.6 * k;
  }
  // Round temple under the dome
  flat(y); B.cyl('solid', 2.3 * k, 2.6 * k, 0.8 * k, 0, 0, 0, C, { seg: 28 }); for (let i = 0; i < 8; i++) { const a = i * 0.7854; B.cyl('solid', 0.2 * k, 0.25 * k, 3.7 * k, Math.sin(a) * 1.85 * k, 0.8 * k, Math.cos(a) * 1.85 * k, C, { seg: 12 }); } B.cyl('solid', 0.75 * k, 0.75 * k, 3.7 * k, 0, 0.8 * k, 0, '#5b564c', { seg: 12 });
  B.cyl('solid', 2.45 * k, 2.25 * k, 0.7 * k, 0, 4.5 * k, 0, C, { seg: 28 }); B.cyl('solid', 2.7 * k, 2.5 * k, 0.25 * k, 0, 5.2 * k, 0, D, { seg: 28 }); B.add('solid', new THREE.SphereGeometry(2.15 * k, 26, 10, 0, 6.2832, 0, HALF), { y: 5.4 * k, s: [1, 0.9, 1], color: C });
  B.cyl('solid', 0.55 * k, 0.8 * k, 0.9 * k, 0, 7.2 * k, 0, C, { seg: 14 }); B.ball('solid', 0.55 * k, 0, 8.4 * k, 0, D, { seg: 12, rows: 8 }); B.cyl('solid', 0.13 * k, 0.4 * k, mast * k, 0, 8.7 * k, 0, C, { seg: 10 }); for (let i = 1; i < 9; i++) B.cyl('metal', 0.34 * k, 0.34 * k, 0.07, 0, (8.9 + (i * mast) / 11) * k, 0, '#c9c4b6', { seg: 8 }); B.box('metal', 1.7 * k, 0.08, 0.08, 0, (8.4 + mast) * k, 0, '#c9c4b6'); B.cyl('metal', 0.03, 0.05, 1.3 * k, 0, (8.6 + mast) * k, 0, '#c9c4b6', { seg: 6 });
}

// ------------------------------------------------------------------ Sincere department store, now the Shanghai Fashion Store
export function sincere(B, b, UV) {
  const C = '#e2ddd0', D = '#c9c2b1', G = 5.6, H = b.h, rows = [6.7, 10.7, 14.7, 18.7, 22.6];
  sides(B, b, (L, front, ry, k) => {
    const W = L / 2, main = k >= 1 && k <= 3; if (!main) { const n = Math.max(1, Math.round(L / 4.4)); wall(B, -W, W, 0, H, spread(-W + 0.6, W - 0.6, n, (x) => [1.2, ...rows].map((y) => ({ x, y, w: 1.6, h: 2.3 }))).flat(), C); bands(B, L, [[0, 1, 0.12], [G, 0.4, 0.3], [H - 1, 0.6, 0.5]], D); return; }
    if (k === 2) { corner(L); return; }
    for (const s of [-1, 1]) B.box('solid', 0.6, G, 0.6, s * W, 0, 0, C);
    // The billboard wraps round from the corner, so the top windows stop short of it
    const end = k === 1 ? -1 : 1, sign = 13, clear = (x) => (end < 0 ? x > -W + sign + 1 : x < W - sign - 1), n = Math.round(L / 4.8), sw = (L - 0.8) / n;
    wall(B, -W, W, 0, G, spread(-W + 0.4, W - 0.4, n, (x) => ({ x, y: 0.05, w: 3.3, h: 4.5, arch: 1, d: 0.75, open: 1 })), C, { z: 0.3 });
    spread(-W + 0.4, W - 0.4, n, (x) => { display(B, x, 3.6, 4.6, -0.43, 1); for (let y = 0.5; y < 4.6; y += 0.8) for (const s of [-1, 1]) B.box('solid', 0.62, 0.66, 0.12, x + s * (sw / 2 - 0.34), y, 0.34, C); B.box('solid', 0.6, 0.9, 0.3, x, 4.1, 0.38, D); });
    wall(B, -W, W, G, H, spread(-W + 0.4, W - 0.4, n, (x, i) => rows.filter((y, r) => r < 4 || clear(x)).filter((y, r) => r !== 3 || clear(x)).map((y, r) => ({ x, y, w: r === 1 && i % 3 === 1 ? 2.2 : 1.55, h: r === 1 ? 2.75 : 2.3, arch: r === 1 && i % 3 === 1 ? 1 : 0, n: r === 1 && i % 3 === 1 ? 1 : 2, hood: r === 0, d: 0.4 }))).flat(), C);
    spread(-W + 0.4, W - 0.4, n, (x, i) => { if (i % 3 === 1) { balcony(B, x, 3.9, 10.55, 1.1, C); balcony(B, x, 3.4, 14.55, 0.9, C); } });
    for (let i = 0; i <= n; i++) { const x = -W + 0.4 + i * sw; if (i % 3 !== 1 && i % 3 !== 2) { const top = clear(x) ? H - 2.2 : 19.6; B.box('solid', 0.75, top - 6.4, 0.22, x, 6.4, 0.08, C); B.box('solid', 1, 0.5, 0.36, x, top - 0.4, 0.12, D); } }
    // Long balcony over the arcade
    B.box('solid', L, 0.26, 1.6, 0, G + 0.1, 0.75, C); rail(B, -W + 0.1, W - 0.1, G + 0.36, 1.45, 0.6); for (let i = 0; i <= n; i++) B.box('solid', 0.34, 0.6, 1, -W + 0.4 + i * sw, G - 0.5, 0.75, D);
    bands(B, L, [[0, 0.7, 0.42], [G - 0.2, 0.3, 0.5], [18, 0.3, 0.25], [H - 1.7, 0.45, 0.45], [H - 1.2, 0.35, 0.95], [H - 0.85, 0.85, 0.2]], D); for (let x = -W + 0.5; x < W; x += 0.95) B.box('solid', 0.36, 0.4, 0.55, x, H - 1.6, 0.6, C);
    const cx = end * (W - sign / 2); board(cx, sign, 0.95); B.quad('signs', 10.6, 3.2, cx, 21.9, 1.27, { uv: UV.watchad });
  });
  function board(x, w, z) { B.box('paint', w, 6.4, 0.6, x, 20.2, z, '#15161a'); for (const y of [20.1, 26.45]) B.box('glow', w, 0.22, 0.2, x, y, z + 0.32, '#f02a1e'); }
  function corner(L) {
    const W = L / 2; wall(B, -W, W, 0, 13.6, [{ x: 0, y: 0.05, w: 4.6, h: 5.4, arch: 1, d: 1.1, open: 1 }, { x: 0, y: 8.6, w: 2.8, h: 4, arch: 1, d: 0.7 }, ...[-3.6, 3.6].map((x) => ({ x, y: 9, w: 1.3, h: 2.6 }))], C, { z: 0.3 }); display(B, 0, 5, 5.4, -0.81, 1);
    for (const s of [-1, 1]) { for (let y = 0.6; y < 5.6; y += 0.85) B.box('solid', 1.5, 0.7, 0.14, s * 4.1, y, 0.35, C); for (const x of [2, 2.75, 4.7]) column(B, s * x, 0.75, 7.4, 6.2, 0.26, C, 1); stone(B, 0, 0.3, 0, H, 0.15, C, s * HALF, s * W); }
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; B.add('solid', new THREE.BoxGeometry(0.62, 0.68, 0.24), { x: Math.cos(a) * 2.62, y: 3.15 + Math.sin(a) * 2.62, z: 0.42, rz: a, color: i === 6 ? D : C }); }
    B.box('solid', L, 0.3, 1.7, 0, 6.05, 0.8, C); rail(B, -W + 0.1, W - 0.1, 6.35, 1.55); B.box('paint', 8.8, 1.5, 0.16, 0, 6.5, 1.75, '#2c1c12'); B.quad('signs', 8.5, 1.35, 0, 6.57, 1.85, { uv: UV.fashion }); for (let i = 0; i < 22; i++) { const x = -W + 0.4 + (i * (L - 0.8)) / 21; B.ball('solid', 0.3 + (i % 3) * 0.07, x, 6.3 - (i % 4) * 0.13, 1.72, ['#7d52b4', '#9b6bd0', '#4f7a43', '#6a49a8'][i % 4], { seg: 7, rows: 5 }); }
    // Broken pediment over the big arch
    for (let i = 0; i <= 10; i++) { const a = 0.25 + (i / 10) * (Math.PI - 0.5); B.add('solid', new THREE.BoxGeometry(0.75, 0.5, 0.7), { x: Math.cos(a) * 3.1, y: 11.5 + Math.sin(a) * 2.7, z: 0.62, rz: a - HALF, color: D }); } wall(B, -W, W, 13.6, 20.2, [-3.4, 0, 3.4].map((x) => ({ x, y: 15, w: 1.6, h: 2.5, hood: 1 })), C, { z: 0.3 }); balcony(B, 0, 4.4, 14.7, 1.3, C); bands(B, L, [[13.3, 0.4, 0.7], [18.4, 0.35, 0.6]], D);
    stone(B, -W, W, 20.2, H, 0.3, C); board(0, L + 1.5, 1.05);
    // A giant wristwatch on the sign
    const y = 23.3, z = 1.45; for (const s of [-1, 1]) { B.box('solid', 2.7, 1.9, 0.4, 0, y + s * 3 - 0.95, z, '#d9efe4'); B.box('solid', 2.2, 0.12, 0.5, 0, y + s * 3.2, z + 0.02, '#9fc4b4'); } B.cyl('metal', 3, 3, 0.7, 0, y - 0.35, z + 0.1, '#dcebe4', { rx: HALF, seg: 44 }); B.cyl('metal', 0.36, 0.36, 0.7, 3.1, y - 0.35, z + 0.05, '#dcebe4', { rz: HALF, seg: 14 }); B.quad('signs', 5, 5, 0, y - 2.5, z + 0.47, { uv: UV.watch });
    bands(B, L, [[0, 0.7, 0.42], [H - 0.5, 0.5, 0.6]], D);
  }
  B.setFrame(); B.flat('solid', b.pts, b.holes, H + 0.1, 1, '#a39c8e');
  const [p, q] = [b.pts[2], b.pts[3]], dx = q.x - p.x, dz = q.y - p.y, l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l; tower(B, (p.x + q.x) / 2 - nx * 8.4, (p.y + q.y) / 2 - nz * 8.4, Math.atan2(nx, nz), H, 1.12, C, D, { clock: true, mast: 9 });
}

// ------------------------------------------------------------------ Wing On department store, 1918
export function wingOn(B, b, UV) {
  const C = '#d8c6ab', D = '#c0ab8c', G = 5.8, H = b.h, F = [7.2, 11.9, 16.6, 21.3, 25.6];
  sides(B, b, (L, front, ry, k) => {
    const W = L / 2, street = k <= 5; if (L < 1.4) { wall(B, -W, W, 0, H, [], C); return; }
    if (!street) { const n = Math.max(1, Math.round(L / 4.6)); wall(B, -W, W, 0, H, spread(-W + 0.6, W - 0.6, n, (x) => [1.4, ...F].map((y) => ({ x, y, w: 1.7, h: 2.6 }))).flat(), C); bands(B, L, [[0, 1, 0.12], [G, 0.4, 0.3], [H - 1.4, 0.6, 0.6]], D); return; }
    const grand = k >= 2 && k <= 4, n = Math.max(1, Math.round(L / (grand ? 5.2 : 5))), sw = (L - 0.6) / n, bay = (fn) => spread(-W + 0.3, W - 0.3, n, fn);
    for (const s of [-1, 1]) B.box('solid', 0.6, G, 0.5, s * W, 0, 0, C);
    // Shop windows between stone piers, with a round-headed hood over the corner door
    wall(B, -W, W, 0, G, bay((x) => ({ x, y: 0.05, w: sw - 1.3, h: 4.5, d: 0.6, open: 1 })), C, { z: 0.25 }); bay((x) => display(B, x, sw - 1.1, 4.6, -0.33));
    if (grand) for (let i = 0; i <= n; i++) column(B, -W + 0.3 + i * sw, 0.75, 0, 5.4, 0.36, C, 1); if (k === 4) { for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; B.add('solid', new THREE.BoxGeometry(0.95, 0.5, 2.2), { x: Math.cos(a) * 3.3, y: 5.2 + Math.sin(a) * 1.7, z: 1.1, rz: a - HALF, color: C }); } B.ball('paint', 0.5, 0, 6.9, 2.1, GOLD, { s: [2.2, 1, 0.4], seg: 12 }); }
    // Upper floors: paired windows, every other bay with carved heads and a little balcony
    const hole = grand ? (x) => [{ x, y: F[0], w: 2.1, h: 3, n: 2, hood: 1 }, { x, y: F[1], w: Math.min(3.9, sw - 0.9), h: 3.3, d: 1.5, open: 1 }, { x, y: F[2], w: Math.min(3.9, sw - 0.9), h: 3.3, d: 1.5, open: 1 }, { x, y: F[3], w: 2.1, h: 2.7, n: 2 }, { x, y: F[4], w: 1.9, h: 2.7, arch: 1 }] : (x, i) => F.map((y, r) => ({ x, y, w: 2.1, h: r === 1 ? 3 : 2.7, n: 2, hood: i % 2 ? r === 1 || r === 3 : r === 0, sill: 1, arch: 0 }));
    wall(B, -W, W, G, H, bay(hole).flat(), C);
    bay((x, i) => { if (grand) { const w = Math.min(3.9, sw - 0.9); for (const y of [F[1], F[2]]) { for (let j = 0; j < 3; j++) pane(B, x + (j - 1) * w * 0.31, y + 0.1, w * 0.25, 2.8, -1.47); B.quad('f_ashlar', w, 3.3, x, y, -1.5, { color: '#e8c583', uv: [0, 0, w / 6.4, 0.5] }); B.box('glow', w - 0.5, 0.1, 0.24, x, y + 3.14, -0.5, '#e8a63c'); balcony(B, x, w + 0.7, y - 0.05, 0.95, C); burst(B, x - w * 0.27, y + 1, 1.02, 0.85, '#ff5a36', '#ffc83c'); burst(B, x + w * 0.22, y + 0.8, 1.02, 0.65, '#6fc6ff', '#ffffff'); } }
      else if (i % 2) { balcony(B, x, 3.4, F[1] - 0.15, 0.95, C); balcony(B, x, 3.4, F[3] - 0.15, 0.85, C); for (const r of [1, 3]) { B.gable('solid', 3, 0.7, 0.45, x, F[r] + (r === 1 ? 3.45 : 3.15), 0.1, D); B.ball('solid', 0.3, x, F[r] + 3.4, 0.36, C, { s: [1.5, 0.8, 0.5], seg: 10 }); } } });
    for (let i = 0; i <= n; i++) { const x = -W + 0.3 + i * sw; B.box('solid', 0.62, H - 9, 0.24, x, 7, 0.08, C); B.box('solid', 0.86, 0.6, 0.4, x, H - 3.4, 0.12, D); for (const y of [15.6, 20.3]) B.ball('solid', 0.26, x, y, 0.28, D, { s: [1.1, 1.4, 0.5], seg: 8 }); }
    // Iron balcony all along the first floor, and a deep bracketed cornice with a railing on top
    B.box('solid', L, 0.28, 1.5, 0, G + 0.1, 0.7, C); rail(B, -W + 0.05, W - 0.05, G + 0.38, 1.36, 0.5); bands(B, L, [[0, 0.6, 0.35], [G - 0.3, 0.35, 0.45], [H - 2.5, 0.35, 0.3], [H - 1.1, 0.4, 1.35], [H - 0.7, 0.25, 1.6]], D);
    for (let x = -W + 0.5; x < W; x += 1.15) B.box('solid', 0.34, 0.9, 1.1, x, H - 1.95, 0.55, C); rail(B, -W + 0.05, W - 0.05, H, 1.35, 0.55); for (let x = -W + 1.2; x < W; x += 3.6) { B.cyl('paint', 0.13, 0.16, 2, x, H, 1.3, IRON, { seg: 8 }); B.ball('glow', 0.2, x, H + 2.15, 1.3, '#ffe2a6', { seg: 8, rows: 6 }); }
    // Attic with round arches; the corner has a tall curved gable
    if (grand) { wall(B, -W, W, H, H + 3.8, bay((x) => ({ x, y: H + 0.5, w: 1.9, h: 2.5, arch: 1, d: 0.6 })), C, { z: -1.1 }); shelf(B, -W, W, H + 3.8, -3.4, -1.1, true, D); B.box('solid', L + 0.2, 0.4, 0.7, 0, H + 3.6, -1, D); if (k === 4) { for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, w = L * 0.82 * Math.sqrt(1 - u * u); B.box('solid', w, 0.42, 0.9, 0, H + 3.9 + i * 0.4, -1.3, i === 8 ? D : C); } for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; B.add('solid', new THREE.BoxGeometry(1.25, 0.4, 1.3), { x: Math.cos(a) * L * 0.42, y: H + 3.9 + Math.sin(a) * 3.6, z: -1.2, rz: Math.atan2(3.6 * Math.cos(a), -L * 0.42 * Math.sin(a)), color: D }); } B.ball('solid', 0.8, 0, H + 5.3, -0.8, D, { s: [1.5, 1, 0.4], seg: 14 }); flag(B, 0, H + 7.4, -1.3, 6); } }
    if (k === 1) { for (const [x, id] of [[W - 6, 'v4'], [-W + 9, 'v1']]) for (const s of [0, Math.PI]) { B.box('metal', 0.08, 5.6, 0.08, x, 7.4, 1.7, '#555b5f'); B.quad('signs', 1.35, 5.4, x + (s ? -0.05 : 0.05), 7.5, 2.4, { ry: s ? -HALF : HALF, uv: UV[id] }); } }
    if (k === 4) { B.box('paint', 7.6, 1.5, 0.14, 0, 9.95, 0.5, '#20160f'); B.quad('signs', 7.3, 1.3, 0, 10.05, 0.6, { uv: UV.wingon }); }
  });
  B.setFrame(); B.flat('solid', b.pts, b.holes, H + 0.1, 1, '#a19683');
  tower(B, -1083, 201.5, -0.23 + Math.PI, H, 0.82, C, D, { mast: 14 });
}

/** The hotel tower at the far end of the street, with its revolving restaurant like a flying saucer. */
export function saucerTower(B, b) {
  const R = 16.5, H = 148, cyl = (name, r0, r1, h, y, color, n = 40) => { const g = new THREE.CylinderGeometry(r0, r1, h, n, 1, true), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 7, (U.getY(i) * h) / 14.4); B.add(name, g, { y: y + h / 2, color }); };
  B.setFrame(b.cx, BASE, b.cz); cyl('f_modern', R, R, H, 0, '#cfc4b4'); B.cyl('solid', R + 0.6, R, 1.4, 0, H, 0, '#b9afa0', { seg: 40 }); B.cyl('solid', 9, 11, 7, 0, H + 1.4, 0, '#8e887d', { seg: 32 });
  B.cyl('solid', 25, 12, 5, 0, H + 8, 0, '#d8c79f', { seg: 48 }); B.cyl('glow', 25.2, 25.2, 1, 0, H + 13, 0, '#ffc85a', { seg: 48 }); cyl('f_glass', 23.5, 24.6, 4.6, H + 14, '#e8dcc0', 48); B.cyl('glow', 24.2, 24.2, 0.5, 0, H + 18.6, 0, '#ffd98a', { seg: 48 }); B.add('glass', new THREE.SphereGeometry(22.5, 40, 10, 0, 6.2832, 0, HALF), { y: H + 19, s: [1, 0.55, 1], color: '#4a5a63' }); B.cyl('metal', 0.3, 1, 18, 0, H + 31, 0, '#b9bec0', { seg: 8 });
}

/** Steel bollards and granite balls where the pedestrian street begins. */
export function bollards(B, collision) {
  const a = [-1083.2, 166.6], b = [-1065.2, 178.6], n = 7; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; B.setFrame(x, BASE, z); if (i % 3 === 2) { B.ball('solid', 0.5, 0, 0.44, 0, '#a08a72', { seg: 20, rows: 14 }); collision.addCircle(x, z, 0.46); } else { B.cyl('metal', 0.15, 0.15, 0.8, 0, 0, 0, '#c8ccce', { seg: 16 }); B.cyl('glow', 0.156, 0.156, 0.1, 0, 0.62, 0, '#d8322a', { seg: 16 }); collision.addCircle(x, z, 0.16); } }
}
