import * as THREE from 'three';
import { balustrade, bands, column, flag, pane, sides, spread, stone, wall, block } from './bund3d.js';
import { shopUV } from './textures.js';
import { seeded } from '../core/math.js';
import { spray } from './props.js';

/** Where Nanjing Road meets the Bund: the raised promenade at Chen Yi Square, the red and white Palace Hotel and Bund 18, modelled from photographs. */
const BASE = 0.15, HALF = Math.PI / 2, H = 1.2, X0 = 97, STEP = 92.5, IRON = '#25292c', GRANITE = '#a8a49a';
const RAIL = [[-256, 125.8], [-247.5, 125.1], [-193.6, 122.3], [-142.4, 120.8]];
const edge = (z) => { for (let i = 1; i < RAIL.length; i++) if (z <= RAIL[i][0] || i === RAIL.length - 1) { const [a, x] = RAIL[i - 1], [b, y] = RAIL[i]; return x + ((z - a) / (b - a)) * (y - x); } };
/** How far the promenade stands above the pavement: a flat deck, steps in the middle of the street side and a gentle slope at each end. */
export function deckHeight(x, z) {
  if (x < STEP || x > 131 || z < -252 || z > -168) return 0;
  if (x < X0) return z > -208 && z < -192 ? (H * (x - STEP)) / (X0 - STEP) : 0;
  return H * Math.max(0, Math.min(1, (z + 252) / 16, (-168 - z) / 16));
}

/** Walking routes over the promenade: up the steps, along the deck and down both slopes. */
export const DECK_PATHS = { points: [[111, -200], [89, -200], [109, -222], [110, -188], [107, -257], [108, -161], [90, -160]], links: [[0, 1], [0, 2], [0, 3], [2, 4], [3, 5], [5, 6], [1, [77, -201]], [4, [78, -248]], [5, [113, -132]], [6, [78, -178]]] };

/** Fluted white flower tub. */
export function tub(B, x, z, ry, y = BASE, seed = 1) {
  B.setFrame(x, y, z, ry); const r = seeded(seed * 31 + 5); B.box('paint', 1.3, 0.1, 0.8, 0, 0, 0, '#1f2224'); B.box('solid', 0.5, 0.2, 0.4, 0, 0.1, 0, '#cfc8b4');
  for (let i = 0; i < 6; i++) { const w = 0.95 + Math.sin((i / 5) * HALF) * 1.05; B.box('solid', w, 0.105, 0.85, 0, 0.26 + i * 0.115, 0, '#ece6d4'); B.box('solid', w - 0.08, 0.02, 0.78, 0, 0.365 + i * 0.115, 0, '#7d776a'); }
  for (let i = 0; i < 26; i++) B.ball('solid', 0.1 + r() * 0.05, (r() - 0.5) * 1.95, 0.97 + r() * 0.14, (r() - 0.5) * 0.9, ['#e8622c', '#f2b83a', '#d8382f', '#5f8a3a', '#f08a3c', '#6c9a42'][i % 6], { seg: 6, rows: 4 });
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, q = r() * 0.42; B.add('solid', new THREE.ConeGeometry(0.09, 0.5, 5), { x: Math.cos(a) * q * 1.4, y: 1.24 + (0.42 - q) * 0.35, z: Math.sin(a) * q, rz: -Math.cos(a) * q * 1.3, rx: Math.sin(a) * q * 1.3, color: i % 2 ? '#6e2a2b' : '#873335' }); }
}
function bin(B, x, z, ry, y) { B.setFrame(x, y, z, ry); B.box('paint', 1.35, 1.15, 0.6, 0, 0, 0, '#2b2d2f'); for (const s of [-1, 1]) { B.box('solid', 0.54, 0.72, 0.03, s * 0.32, 0.12, 0.31, '#6e4a35'); for (let i = 1; i < 5; i++) B.box('solid', 0.015, 0.72, 0.035, s * 0.32 - 0.27 + i * 0.108, 0.12, 0.31, '#4b3224'); B.box('paint', 0.22, 0.26, 0.045, s * 0.32, 0.36, 0.315, s > 0 ? '#2f8f57' : '#3a5ea8'); B.box('solid', 0.46, 0.14, 0.02, s * 0.32, 0.92, 0.305, '#0c0d0e'); } B.box('paint', 1.45, 0.07, 0.68, 0, 1.15, 0, '#3a3d3f'); }
function lantern(B, x, z, y) { B.setFrame(x, y, z); B.cyl('metal', 0.09, 0.14, 4.6, 0, 0, 0, '#53585a', { seg: 10 }); B.cyl('metal', 0.16, 0.16, 0.16, 0, 4.6, 0, '#53585a', { seg: 10 }); B.cyl('glow', 0.34, 0.2, 0.75, 0, 4.76, 0, '#f3e4bd', { seg: 8 }); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * 0.7854; B.tube('metal', 0.018, [Math.sin(a) * 0.21, 4.76, Math.cos(a) * 0.21], [Math.sin(a) * 0.35, 5.51, Math.cos(a) * 0.35], '#3d4244', 4); } B.cyl('metal', 0.14, 0.46, 0.24, 0, 5.51, 0, '#53585a', { seg: 8 }); B.ball('metal', 0.07, 0, 5.82, 0, '#53585a', { seg: 8, rows: 6 }); }
/** Black rail with slanting posts between two points, `y` is the deck there. */
function railing(B, a, b) {
  const [ax, ay, az] = a, [bx, by, bz] = b, L = Math.hypot(bx - ax, bz - az); B.setFrame(); B.tube('paint', 0.06, [ax, ay + 1.12, az], [bx, by + 1.12, bz], IRON, 8); for (let i = 0; i < 4; i++) B.tube('paint', 0.018, [ax, ay + 0.42 + i * 0.16, az], [bx, by + 0.42 + i * 0.16, bz], IRON, 5);
  const ry = -Math.atan2(bz - az, bx - ax), n = Math.max(1, Math.round(L / 2.1)); for (let i = 0; i < n; i++) { const t = i / n; B.setFrame(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, ry); B.box('paint', 0.07, 0.86, 0.16, 0, 0.28, 0, IRON, { rz: 0.09 }); }
  B.setFrame((ax + bx) / 2, Math.min(ay, by), (az + bz) / 2, ry); B.box('solid', L + 0.06, 0.28 + Math.abs(by - ay), 0.42, 0, 0, 0, GRANITE);
}

export function promenade(B, city) {
  const c = city.collision, top = BASE + H, V = (x, z) => new THREE.Vector2(x, z), bow = (z) => { const t = (z + 200) / 7; return Math.abs(t) < 1 ? 1.7 * (1 - t * t) : 0; }, rx = (z) => edge(z) + 0.15 + bow(z);
  const zs = []; for (let z = -236; z <= -184; z += Math.abs(z + 200) < 7 ? 1 : 3.5) zs.push(z); if (zs.at(-1) !== -184) zs.push(-184);
  B.setFrame(); B.flat('granite', [V(X0, -236), ...zs.map((z) => V(rx(z) + 0.2, z)), V(X0, -184)], [], top, 5, '#e2dcd2');
  const stripe = (x0, x1, z0, z1, s = 0) => B.face('solid', [x0, top + 0.012, z1 + 0], [x1, top + 0.012, z1 + s], [x1, top + 0.012, z0 + s], [x0, top + 0.012, z0], '#74777a'); stripe(X0, rx(-200), -200.6, -199.4); for (const s of [-1, 1]) { stripe(X0, edge(-200) - 0.3, -200 + s * 9 - 0.65, -200 + s * 9 + 0.65, s * -1.4); stripe(X0 + 0.5, X0 + 1.6, s > 0 ? -192 : -236, s > 0 ? -184 : -208); }
  for (const [a, b] of [[-252, -236], [-168, -184]]) { const lo = Math.min(a, b), hi = Math.max(a, b), y = (z) => (z === b ? top : BASE + 0.01); B.face('granite', [X0, y(hi), hi], [edge(hi) + 0.3, y(hi), hi], [edge(lo) + 0.3, y(lo), lo], [X0, y(lo), lo], '#e2dcd2', [X0, -hi, edge(hi), -hi, edge(lo), -lo, X0, -lo].map((v) => v / 5)); railing(B, [edge(a) + 0.15, BASE, a], [edge(b) + 0.15, top, b]); railing(B, [X0, BASE, a], [X0, top, b]); }
  // Deck edges: the river side bows out in front of the square
  for (let i = 0; i + 1 < zs.length; i++) { const p = zs[i], q = zs[i + 1]; railing(B, [rx(p), top, p], [rx(q), top, q]); B.setFrame(); B.face('solid', [rx(q) + 0.2, -1.4, q], [rx(p) + 0.2, -1.4, p], [rx(p) + 0.2, top, p], [rx(q) + 0.2, top, q], '#918b80'); }
  for (const [p, q] of [[-236, -208], [-192, -184]]) { railing(B, [X0, top, p], [X0, top, q]); B.setFrame(X0, BASE, (p + q) / 2, -HALF); const w = q - p; stone(B, -w / 2, w / 2, 0, H, 0.21, '#b5afa3'); }
  for (const s of [-1, 1]) c.addWall(X0, -200 + s * 8, X0, s > 0 ? -168 : -252, 0.25, { h: 1.2 });
  // Steps with sloping granite sides
  for (let i = 0; i < 8; i++) { const x = STEP + i * 0.5625; B.setFrame((x + X0) / 2, BASE, -200); B.box('solid', X0 - x + 0.02, (H * (i + 1)) / 8, 16, 0, 0, 0, i % 2 ? '#c9c3b8' : '#c4beb2'); B.box('solid', 0.06, 0.012, 15.9, x - (x + X0) / 2 + 0.05, (H * (i + 1)) / 8, 0, '#6b6d6c'); }
  for (const s of [-1, 1]) { const z = -200 + s * 8.45; B.setFrame(0, BASE, z); B.add('solid', new THREE.BoxGeometry(4.9, 1.05, 0.9), { x: (STEP + X0) / 2, y: 0.75, z: 0, rz: Math.atan2(H, X0 - STEP), color: GRANITE }); B.box('solid', 1.5, H + 1.25, 1.2, X0 + 0.3, 0, 0, '#aeaaa0'); B.box('solid', 1.62, 0.12, 1.32, X0 + 0.3, H + 1.25, 0, '#bbb7ad'); c.addWall(STEP - 0.2, z, X0 + 0.9, z, 0.5, { h: 1.5 }); bin(B, X0 + 1.7, -200 + s * 10.2, HALF, top); c.addCircle(X0 + 1.7, -200 + s * 10.2, 0.65); }
  // Lamp piers, bins and flowers along the river
  for (const [k, z] of [-207.9, -192.1, -229].entries()) { const x = edge(z) - 0.25; B.setFrame(x, top, z); B.box('solid', 1.1, 1.22, 1.7, 0, 0, 0, '#aaa69c'); B.box('solid', 1.2, 0.1, 1.8, 0, 1.22, 0, '#bbb7ad'); lantern(B, x, z, top + 1.3); c.addBox(x, z, 1.1, 1.7, { h: 1.3 }); if (k < 2) { bin(B, x - 0.95, z, -HALF, top); c.addBox(x - 0.95, z, 0.7, 1.4, { h: 1.2 }); } }
  [-213.5, -186.8, -222].forEach((z, i) => { const x = edge(z) - 1.3; tub(B, x, z, HALF, top, i); c.addCircle(x, z, 0.95); });
  // Flower tubs along the road and at the hotels, and the wide crossing to Nanjing Road
  [[66.2, -219], [66.2, -214], [66.2, -196.4], [66.4, -186], [66.6, -181], [40, -238], [40, -233.5], [39.8, -183.8]].forEach(([x, z], i) => { if (city.onRoad(x, z) || !c.isFree(x, z, 1)) return; tub(B, x, z, HALF, BASE, i + 9); c.addCircle(x, z, 0.95); });
  B.setFrame(); for (let x = 38; x < 72; x += 0.95) if (city.onRoad(x, -208.6) && city.onRoad(x + 0.5, -203.4)) B.face('solid', [x, 0.03, -203.4], [x + 0.48, 0.03, -203.4], [x + 0.48, 0.03, -208.6], [x, 0.03, -208.6], '#f4f4ef');
}

// ------------------------------------------------------------------ Palace Hotel, 1908: white brick with red bands, bays and two domes
export function palaceHotel(B, b, UV) {
  const W0 = '#e9e4d9', R = '#93604e', D = '#7e4f40', S = '#a69d8a', K = '#cfc6b3', DOME = '#4a5653', G = 5.3, T = 25.8, F = [6.5, 10.6, 14.7, 18.8, 22.6], HT = [2.5, 2.5, 2.4, 2.4, 2.35]; let shop = 5;
  const frame = (x, y, w, h, z = 0) => { for (const s of [-1, 1]) B.box('solid', 0.34, h + 0.1, 0.16, x + s * (w / 2 + 0.17), y - 0.05, z + 0.05, R); B.box('solid', w + 0.95, 0.4, 0.26, x, y + h, z + 0.08, R); B.box('solid', w + 0.9, 0.24, 0.34, x, y - 0.24, z + 0.1, D); };
  const belts = (L) => bands(B, L, [[G - 0.35, 0.5, 0.35], [G + 0.15, 0.4, 0.16], [9.75, 0.42, 0.3], [13.85, 0.42, 0.3], [17.9, 0.5, 0.42], [21.95, 0.24, 0.12], [T - 0.95, 0.5, 0.3], [T - 0.45, 0.45, 0.7]], R);
  const facade = (L, n, { arch, oriel, portal, main }) => {
    const w = L / 2, sw = L / n, bay = (fn) => spread(-w, w, n, fn), twin = (i) => main || i % 2 === 0;
    wall(B, -w, w, 0, G, bay((x, i) => (portal === i ? { x, y: 0.05, w: 1.9, h: 3.9, arch: 1, d: 0.9, fill: 'door' } : { x, y: 0.55, w: sw - 1.7, h: 3.7, arch: main ? 0 : i % 3 === 1 ? 1 : 0, d: 0.45, open: 1 })), S, { z: 0.22 });
    bay((x, i) => { if (portal === i) return; shop = (shop * 5 + 3) % 16; const [a, c, d, e] = shopUV(shop), q = sw - 1.6; B.quad('shops', q, 3.8, x, 0.5, -0.3, { uv: [a, c, d, c + (e - c) * 0.76] }); B.box('solid', q, 0.75, 0.1, x, 3.45, -0.14, '#7c1f28'); });
    for (let y = 0.75; y < G - 0.5; y += 0.72) for (let i = 0; i <= n; i++) B.box('solid', 1.35, 0.6, 0.1, Math.max(-w + 0.7, Math.min(w - 0.7, -w + i * sw)), y, 0.25, S);
    wall(B, -w, w, G, T, bay((x, i) => F.flatMap((y, k) => (k === 4 && twin(i) ? [-1, 1].map((s) => ({ x: x + s * 0.88, y, w: 1.15, h: HT[k], arch: arch(i) ? 1 : 0 })) : oriel(i) && k < 3 ? [] : [{ x, y, w: 1.95, h: HT[k], n: 2 }]))).flat(), W0);
    bay((x, i) => F.forEach((y, k) => { if (oriel(i) && k < 3) return; if (k === 4 && twin(i)) { for (const s of [-1, 0, 1]) B.box('solid', s ? 0.42 : 0.6, HT[4] + (arch(i) ? -0.55 : 0.05), 0.16, x + s * 1.7, y, 0.05, R); if (arch(i)) for (const s of [-1, 1]) for (let q = 0; q <= 8; q++) { const a = (q / 8) * Math.PI; B.add('solid', new THREE.BoxGeometry(0.3, 0.34, 0.18), { x: x + s * 0.88 + Math.cos(a) * 0.74, y: y + HT[4] - 0.57 + Math.sin(a) * 0.74, z: 0.06, rz: a, color: R }); } else B.box('solid', 4, 0.3, 0.2, x, y + HT[4], 0.07, R); return; }
      frame(x, y, 1.95, HT[k]); if (k === 3 || (k === 0 && i % 2 === (main ? 1 : 0))) B.gable('solid', 3.2, 0.75, 0.6, x, y + HT[k] + 0.36, 0.16, R); }));
    // Red bay windows that hang over the pavement, with a stone balcony on top
    bay((x, i) => { if (!oriel(i)) return; const q = 1.65; for (const s of [-1, 1]) stone(B, 0, 0.9, G + 0.4, 17.9, 0.45, R, s * HALF, x + s * q); wall(B, x - q, x + q, G + 0.4, 17.9, F.slice(0, 3).map((y, k) => ({ x, y, w: 1.9, h: HT[k], n: 2 })), R, { z: 0.9 }); F.slice(0, 3).forEach((y, k) => frame(x, y, 1.9, HT[k], 0.9)); for (const [y, h, d] of [[G + 0.1, 0.45, 0.95], [9.75, 0.42, 1.15], [13.85, 0.42, 1.15], [17.9, 0.4, 1.3]]) B.box('solid', q * 2 + 0.4, h, d, x, y, d / 2, D); B.add('solid', new THREE.CylinderGeometry(1.6, 0.5, 0.9, 12, 1, false, -HALF, Math.PI), { x, y: G - 0.3, color: D }); balustrade(B, x - q, x + q, 18.3, 1.05, K, 0.85); });
    for (let i = 0; i <= n; i++) { const x = Math.max(-w + 0.45, Math.min(w - 0.45, -w + i * sw)); B.box('solid', 0.8, T - 18.9, 0.3, x, 18.1, 0.1, R); B.box('solid', 1.05, 0.5, 0.42, x, T - 1.5, 0.12, D); B.add('solid', new THREE.CylinderGeometry(0.62, 0.22, 0.95, 4), { x, y: 17.5, z: 0.12, ry: Math.PI / 4, color: D }); if (!main) B.box('solid', 0.95, 17.9 - G, 0.2, x, G, 0.06, R); }
    belts(L); for (let x = -w + 0.4; x < w; x += 0.8) B.box('solid', 0.34, 0.26, 0.4, x, T - 0.72, 0.42, D); B.box('solid', L, 0.35, 0.5, 0, T, 0.1, K); balustrade(B, -w, w, T + 0.35, 0.1, K, 0.95);
  };
  let front = null, north = null;
  sides(B, b, (L, isFront, ry, k) => {
    const w = L / 2; if (k >= 5 && k <= 10) return; // the corner turret stands here
    if (k === 11) { front = [...B.e.slice(12, 15), ry, L]; facade(L, 3, { main: true, arch: (i) => i === 0, oriel: (i) => i === 0, portal: 2 });
      // Entrance porch with paired columns and a pediment
      const x = L / 3; for (const s of [-1, 1]) for (const q of [1.3, 1.85]) column(B, x + s * q, 0.75, 0.1, 4.1, 0.2, K); B.box('solid', 4.6, 0.7, 1.3, x, 4.2, 0.55, K); B.gable('solid', 4.9, 1.25, 1.4, x, 4.9, 0.55, K); for (const s of [-1, 0, 1]) B.ball('solid', 0.22, x + s * 2.3, s ? 5.15 : 6.35, 0.8, K, { s: [1, 1.5, 1], seg: 10 });
      // South pavilion: gable, urns and a round dome
      const px = -w + 2.75; wall(B, px - 2.6, px + 2.6, T, T + 4.1, [{ x: px, y: T + 1, w: 1.2, h: 2, arch: 1 }], K, { z: -0.15 }); block(B, 5.2, 4.1, 4.6, px, T, -2.9, K); for (const s of [-1, 1]) { B.box('solid', 0.7, 2.6, 0.1, px + s * 1.35, T + 0.8, -0.12, R); B.cyl('solid', 0.42, 0.5, 1.6, px + s * 2.45, T, 0.05, K); B.ball('solid', 0.52, px + s * 2.45, T + 2.1, 0.05, K); B.cyl('solid', 0.25, 0.42, 1.2, px + s * 2.45, T + 2.5, 0.05, K); B.ball('solid', 0.46, px + s * 2.45, T + 4, 0.05, K); B.ball('solid', 0.28, px + s * 2.45, T + 4.6, 0.05, K); } B.gable('solid', 4.2, 1.7, 1, px, T + 4.1, -0.5, K); B.box('solid', 5.8, 0.3, 5.4, px, T + 3.95, -2.7, K);
      dome(px, -3, T + 4.2, 2.55); spray(B, 'foliage', [0.8, T + 1.6, -1.5], 0.8, 16, 0.8, seeded(3)); spray(B, 'foliage', [2.6, T + 1.5, -1.6], 0.7, 14, 0.8, seeded(4)); B.box('glass', 6.5, 2.6, 6, 1.5, T + 0.2, -7, '#5b6a70'); B.box('metal', 7, 0.25, 6.6, 1.5, T + 2.8, -7, '#4c5254'); return; }
    if (k === 4) { north = L; facade(L, 16, { arch: (i) => i % 4 === 0, oriel: (i) => i % 4 === 2 }); for (const x of [w - 9, 6]) { block(B, 7.4, 3.2, 1.6, x, T, -0.7, R); B.gable('solid', 8.2, 2.2, 1.9, x, T + 3.2, -0.7, R); B.ball('solid', 0.7, x, T + 1.7, 0.1, K, { s: [1, 1, 0.3], seg: 16 }); } flag(B, 14, T + 0.4, -1.5, 7); return; }
    const n = Math.max(1, Math.round(L / 4.4)); wall(B, -w, w, 0, T, L > 2.4 ? spread(-w, w, n, (x) => [1.2, ...F].map((y, i) => ({ x, y, w: Math.min(1.8, L * 0.4), h: i ? HT[i - 1] : 2.6 }))).flat() : [], W0); belts(L); stone(B, -w, w, 0, G, 0.05, S); if (L > 2.4) spread(-w, w, n, (x) => F.forEach((y, i) => frame(x, y, Math.min(1.8, L * 0.4), HT[i]))); B.box('solid', L, 1, 0.3, 0, T, 0, K);
  });
  function dome(x, z, y, r) { B.cyl('solid', r * 1.02, r * 1.06, 0.55, x, y, z, K, { seg: 24 }); B.add('paint', new THREE.SphereGeometry(r, 28, 10, 0, 6.2832, 0, HALF), { x, y: y + 0.55, z, s: [1, 0.92, 1], color: DOME }); for (let i = 0; i < 12; i++) { const a = i * 0.5236, g = new THREE.TorusGeometry(r * 1.005, 0.05, 4, 10, HALF); B.add('paint', g, { x, y: y + 0.55, z, ry: a, s: [1, 0.92, 1], color: '#36403d' }); } B.cyl('paint', 0.2, 0.45, 0.5, x, y + 0.5 + r * 0.92, z, '#36403d'); B.ball('paint', 0.24, x, y + 1.15 + r * 0.92, z, '#36403d'); B.cyl('metal', 0.03, 0.06, 3, x, y + 1.2 + r * 0.92, z, '#4d5452', { seg: 6 }); }
  B.setFrame(); B.flat('solid', b.pts, b.holes, T + 0.2 + BASE, 1, '#8d877b');
  // Eight-sided corner turret with its lantern storey and dome
  const cx = 24.9, cz = -195.3, a = 4.25, side = 2 * a * Math.tan(Math.PI / 8), base = front[3];
  for (let i = 0; i < 8; i++) { const ry = base + i * (Math.PI / 4), w = side / 2; B.setFrame(cx + a * Math.sin(ry), BASE, cz + a * Math.cos(ry), ry);
    if (i < 4 || i === 7) { wall(B, -w, w, 0, G, [{ x: 0, y: 0.7, w: 1.6, h: 3.3, arch: 1, d: 0.5 }], S, { z: 0.2 }); for (let y = 0.75; y < G - 0.5; y += 0.72) for (const s of [-1, 1]) B.box('solid', 0.75, 0.6, 0.08, s * (w - 0.36), y, 0.23, S); wall(B, -w, w, G, T, F.map((y, k) => ({ x: 0, y, w: 1.15, h: HT[k], arch: k === 4 ? 1 : 0 })), W0); F.forEach((y, k) => frame(0, y, 1.15, HT[k] - (k === 4 ? 0.5 : 0))); B.gable('solid', 2, 0.6, 0.4, 0, F[3] + HT[3] + 0.36, 0.1, R); for (const s of [-1, 1]) B.box('solid', 0.36, T - G, 0.2, s * (w - 0.14), G, 0.02, R); belts(side - 0.2); }
    wall(B, -w, w, T, T + 4.6, [{ x: 0, y: T + 1.3, w: 1.1, h: 2.2, arch: 1 }], K, { z: 0 }); bands(B, side - 0.1, [[T, 0.6, 0.35], [T + 4.1, 0.3, 0.3], [T + 4.4, 0.3, 0.6]], K); }
  B.setFrame(cx, BASE, cz); B.cyl('solid', 4.9, 4.9, 0.12, 0, T + 4.68, 0, K, { seg: 8, ry: base + Math.PI / 8 }); dome(0, 0, T + 4.7, 3.35);
}

// ------------------------------------------------------------------ Bund 18, 1923: grey stone with a low attic
export function bund18(B, b) {
  const C = '#b3a78f', D = '#9b8f78', T = 23.5, F = [6.6, 10.9, 15.2, 19.6];
  sides(B, b, (L, front, ry, k) => { const w = L / 2, n = Math.max(1, Math.round(L / 4.6)); if (L < 2.6) { wall(B, -w, w, 0, T, [], C); return; }
    wall(B, -w, w, 0, T, spread(-w + 0.5, w - 0.5, n, (x, i) => [front ? { x, y: 0.3, w: 2.4, h: 4.3, arch: 1, d: 0.7, fill: i === n >> 1 ? 'door' : null, n: 2 } : { x, y: 1, w: 1.8, h: 2.8 }, ...F.map((y, j) => ({ x, y, w: 1.75, h: j === 3 ? 2 : 2.9, n: 2, hood: front && j === 0, sill: 1 }))]).flat(), C);
    bands(B, L, [[0, 0.8, 0.2], [5.3, 0.5, 0.4], [18.3, 0.4, 0.5], [18.7, 0.35, 0.85], [T - 0.6, 0.6, 0.55]], D); if (front) { for (const x of [-1, 0, 1].flatMap((q) => [q * 4.6 - 1.75, q * 4.6 + 1.75])) column(B, x, 0.35, 5.8, 12.5, 0.42, C, 1); for (let x = -w + 0.5; x < w; x += 0.8) B.box('solid', 0.35, 0.3, 0.35, x, 18, 0.35, C); } balustrade(B, -w, w, T, 0.1, C, 1); });
  B.setFrame(); B.flat('solid', b.pts, b.holes, T + 0.2, 1, '#8d877b');
}

/** Tall shop signs that hang out over the pedestrian street. */
export function streetSigns(B, UV) { for (const [x, id, s] of [[-70, 'v6', 1], [-88, 'v2', 1], [-107, 'v4', 1], [-118, 'v3', 1]]) { const z = -176.1 + (-62.6 - x) * 0.2246 - 1.9; B.setFrame(x, BASE, z, HALF - 0.22); B.box('paint', 2.5, 9.6, 0.4, 0, 8, 0, '#2b2320'); for (const r of [0, Math.PI]) B.quad('signs', 2.3, 9.2, 0, 8.2, r ? -0.21 : 0.21, { ry: r, uv: UV[id] }); for (const y of [9, 16.5]) B.box('metal', 1.4, 0.12, 0.12, 1.5 * s, y, 0, '#555b5f'); B.box('glow', 2.6, 0.12, 0.44, 0, 17.6, 0, '#ffcf6b'); } }
