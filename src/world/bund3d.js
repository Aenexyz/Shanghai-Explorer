import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { seeded } from '../core/math.js';
import { FACADES } from './textures.js';
import { walls } from './polyBuildings.js';

/** Three Bund landmarks modelled from licensed photographs, on their real footprints. */
const BUILD = { 和平饭店: peaceHotel, 上海海关: customsHouse, 上海浦东发展银行: hsbc };
export const isModelled = (b) => b.modelled || b.name in BUILD;
let UV = {}, solid = null;
export const useCollision = (c) => { solid = c; };
/** Make something that stands in front of the footprint solid, given in the current frame. */
export const post = (B, x, z, r) => { const [px, , pz] = at(B, x, 0, z); solid.addCircle(px, pz, r); };
const porch = (B, w, d, ry, x = 0) => { const [px, , pz] = at(B, x, 0, d / 2); solid.addBox(px, pz, w, d, { rot: ry, h: 8 }); };
export function addBund(root, lib, all, city) { const collision = city.collision; UV = lib.signUV; solid = collision; for (const b of all) if (b.name in BUILD) { const B = new GeometryBucket(lib.lib), g = new THREE.Group(); BUILD[b.name](B, b); B.build(lib.mats, g); root.add(g); city.sets.push([g, b.cx, b.cz, 1400]); } }

const BASE = 0.15, HALF = Math.PI / 2, T = FACADES.ashlar.bay * 4, rnd = seeded(1927);
export const stone = (B, xa, xb, ya, yb, z, color, ry = 0, x = null) => { const w = xb - xa; if (w > 0.01 && yb - ya > 0.01) B.quad('f_ashlar', w, yb - ya, x ?? (xa + xb) / 2, ya, z, { ry, color, uv: [xa / T, ya / T, xb / T, yb / T] }); };
export const at = (B, x, y, z) => { const e = B.e; return [e[0] * x + e[8] * z + e[12], y + e[13], e[2] * x + e[10] * z + e[14]]; };
/** Horizontal strip facing up or down. */
export const shelf = (B, x0, x1, y, z0, z1, up, color) => { const p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => at(B, x, y, z)); if (!up) p.reverse(); B.face('solid', ...p, color); };
export const pane = (B, x, y, w, h, z) => { const c = Math.floor(rnd() * 4), r = Math.floor(rnd() * 4), n = Math.floor(rnd() * 50), k = Math.floor(rnd() * 50); B.quad('f_window', w, h, x, y, z, { uv: [n + c / 4, k + r / 4, n + (c + 1) / 4, k + (r + 1) / 4] }); };

/** A stone wall with real openings: jambs, sill, head and a window set back inside. `x` is the centre of a hole. */
export function wall(B, x0, x1, y0, y1, holes, color, { z = 0, d = 0.42 } = {}) {
  const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y, h.y + h.h])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
  for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1]; let x = x0; for (const h of holes.filter((q) => q.y <= a && q.y + q.h >= b).sort((p, q) => p.x - q.x)) { stone(B, x, h.x - h.w / 2, a, b, z, color); x = h.x + h.w / 2; } stone(B, x, x1, a, b, z, color); }
  for (const h of holes) {
    const l = h.x - h.w / 2, r = h.x + h.w / 2, top = h.y + h.h, dd = h.d ?? d, R = h.arch ? h.w / 2 : 0;
    stone(B, 0, dd, h.y, top - R, z - dd / 2, color, HALF, l); stone(B, 0, dd, h.y, top - R, z - dd / 2, color, -HALF, r); shelf(B, l, r, h.y, z - dd, z, true, color);
    if (R) { const n = 12, c = top - R, p = (i) => { const a = Math.PI - (i / n) * Math.PI; return [h.x + Math.cos(a) * R, c + Math.sin(a) * R]; };
      for (let i = 0; i < n; i++) { const [ax, ay] = p(i), [bx, by] = p(i + 1); B.face('f_ashlar', at(B, ax, ay, z), at(B, bx, by, z), at(B, bx, top, z), at(B, ax, top, z), color, [ax, ay, bx, by, bx, top, ax, top].map((v) => v / T)); B.face('solid', at(B, ax, ay, z - dd), at(B, bx, by, z - dd), at(B, bx, by, z), at(B, ax, ay, z), color); }
    } else shelf(B, l, r, top, z - dd, z, false, color);
    if (h.fill === 'door') { B.box('solid', h.w, h.h, 0.1, h.x, h.y, z - dd - 0.05, '#2c241d'); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.box('paint', h.w * 0.36, h.h * 0.2, 0.06, h.x + s * h.w * 0.23, h.y + 0.3 + k * h.h * 0.24, z - dd, '#4a3b2a'); }
    else if (!h.open) { const n = h.n ?? 1, w = h.w / n; for (let i = 0; i < n; i++) pane(B, l + (i + 0.5) * w, h.y, w, h.h, z - dd); if (n > 1) for (let i = 1; i < n; i++) B.box('solid', 0.2, h.h, 0.2, l + i * w, h.y, z - dd + 0.1, color); }
    if (h.sill) B.box('solid', h.w + 0.5, 0.18, 0.34, h.x, h.y - 0.18, z + 0.08, color); if (h.hood) { B.box('solid', h.w + 0.7, 0.2, 0.42, h.x, top + 0.25, z + 0.12, color); B.box('solid', h.w + 0.4, 0.25, 0.14, h.x, top, z + 0.05, color); }
    if (h.panel) B.box('paint', h.w, h.panel, 0.08, h.x, h.y - h.panel, z - dd + 0.14, '#4f5a40');
  }
}
/** Fluted-looking column with base and capital. */
export function column(B, x, z, y, h, r, color, leafy) { B.box('solid', r * 2.7, 0.28, r * 2.7, x, y, z, color); B.cyl('solid', r * 1.16, r * 1.28, 0.3, x, y + 0.28, z, color, { seg: 20 }); const g = new THREE.CylinderGeometry(r * 0.84, r, h - 1.6, 40, 1, true), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (i % 2) { p.setX(i, p.getX(i) * 0.93); p.setZ(i, p.getZ(i) * 0.93); } g.computeVertexNormals(); B.add('solid', g, { x, y: y + 0.58 + (h - 1.6) / 2, z, color }); const cy = y + h - 1.02; if (leafy) { B.cyl('solid', r * 1.25, r * 0.86, 0.8, x, cy, z, color, { seg: 12 }); for (let i = 0; i < 8; i++) { const a = i * 0.785; B.ball('solid', r * 0.24, x + Math.sin(a) * r * 1.12, cy + 0.62, z + Math.cos(a) * r * 1.12, color, { seg: 6, rows: 5 }); } } else B.cyl('solid', r * 1.22, r * 0.86, 0.5, x, cy + 0.3, z, color, { seg: 20 }); B.box('solid', r * 2.6, 0.24, r * 2.6, x, y + h - 0.24, z, color); }
/** Many-sided drum with crisp edges and stone blocks at true size. */
export const prism = (n, r0, r1, h) => { const g = new THREE.CylinderGeometry(r0, r1, h, n).toNonIndexed(), U = g.attributes.uv, P = g.attributes.position, side = n * 6; g.computeVertexNormals(); for (let i = 0; i < U.count; i++) if (i < side) U.setXY(i, (U.getX(i) * 2 * Math.PI * r1) / T, (U.getY(i) * h) / T); else U.setXY(i, P.getX(i) / T, P.getZ(i) / T); return g; };
/** Projecting band: list of [y, height, projection]. */
export const bands = (B, L, list, color) => { for (const [y, h, d] of list) B.box('solid', L + d * 2, h, d + 0.1, 0, y, d / 2 - 0.05, color); };
const dentils = (B, x0, x1, y, z, color, step = 0.7) => { for (let x = x0 + step / 2; x < x1; x += step) B.box('solid', step * 0.5, 0.3, 0.3, x, y, z, color); };
export const spread = (x0, x1, n, fn) => Array.from({ length: n }, (_, i) => fn(x0 + ((i + 0.5) * (x1 - x0)) / n, i));
export const balustrade = (B, x0, x1, y, z, color, h = 1) => { const w = x1 - x0, n = Math.max(2, Math.round(w / 0.42)); B.box('solid', w, 0.16, 0.34, (x0 + x1) / 2, y, z, color); B.box('solid', w, 0.16, 0.38, (x0 + x1) / 2, y + h - 0.16, z, color); for (let i = 0; i < n; i++) B.cyl('solid', 0.07, 0.11, h - 0.32, x0 + ((i + 0.5) * w) / n, y + 0.16, z, color, { seg: 6 }); };
export function flag(B, x, y, z, h) { B.cyl('metal', 0.05, 0.08, h, x, y, z, '#d5d9da', { seg: 6 }); for (const s of [0, Math.PI]) B.quad('solid', 2.1, 1.4, x + 1.05, y + h - 1.5, z, { ry: s, color: '#c3271f' }); }
/** Every outer wall in its own frame, with a tag for the river side. */
export const sides = (B, b, fn) => { let big = 0, front = -1; walls(b, (L, x, z, ry, k) => { if (k >= 0 && Math.sin(ry) > 0.8 && L > big) { big = L; front = k; } }); walls(b, (L, x, z, ry, k) => { B.setFrame(x, BASE, z, ry); fn(L, k === front, ry, k); }); };
/** Frame on the river front: +Z to the river, origin at the middle of the wall. */
export const riverFrame = (B, b, back = 0, y = BASE) => { let best = 0, f = null; walls(b, (L, x, z, ry, k) => { if (k >= 0 && Math.sin(ry) > 0.8 && L > best) { best = L; f = [x, z, ry]; } }); B.setFrame(f[0] - Math.sin(f[2]) * back, y, f[1] - Math.cos(f[2]) * back, f[2]); };
/** Box with ashlar faces, for towers. */
export function block(B, w, h, d, x, y, z, color) { stone(B, x - w / 2, x + w / 2, y, y + h, z + d / 2, color); const q = (len, X, Z, ry) => B.quad('f_ashlar', len, h, X, y, Z, { ry, color, uv: [0, y / T, len / T, (y + h) / T] }); q(w, x, z - d / 2, Math.PI); q(d, x + w / 2, z, HALF); q(d, x - w / 2, z, -HALF); shelf(B, x - w / 2, x + w / 2, y + h, z - d / 2, z + d / 2, true, color); }

// ------------------------------------------------------------------ Hongkong and Shanghai Bank, 1923
function hsbc(B, b) {
  const C = '#c0b8aa', D = '#aaa294', H = 29, rows = (x, w = 1.6, plain) => [{ x, y: 1.5, w, h: 3.1, sill: 1 }, { x, y: 6, w, h: 1.3 }, { x, y: 10, w, h: 3.5, sill: 1, hood: !plain }, { x, y: 15.2, w, h: 2.4, sill: 1 }, { x, y: 19.2, w, h: 2.1, sill: 1 }, { x, y: 25.3, w, h: 1.8 }];
  sides(B, b, (L, front, ry) => {
    if (front) { porch(B, 26, 0.9, ry); porch(B, 42, 0.6, ry); }
    if (L < 4) wall(B, -L / 2, L / 2, 0, H, [], C);
    else if (!front) wall(B, -L / 2, L / 2, 0, H, spread(-L / 2 + 0.8, L / 2 - 0.8, Math.max(1, Math.round(L / 3.5)), (x) => rows(x, 1.5, 1)).flat(), C);
    else {
      const W = L / 2, c = 13, p = 21; // half widths: centre, then flanking pavilions
      for (const s of [-1, 1]) {
        const a = Math.min(s * c, s * p), z = Math.max(s * c, s * p); wall(B, a, z, 0, H, rows((a + z) / 2, 2), C, { z: 0.6 }); stone(B, 0, 0.6, 0, H, 0.3, C, s * HALF, s * p); for (const e of [a + 0.7, z - 0.7]) for (let y = 9.2; y < 22; y += 0.92) B.box('solid', 1.35, 0.8, 0.16, e, y, 0.64, C);
        const o0 = Math.min(s * p, s * W), o1 = Math.max(s * p, s * W); wall(B, o0, o1, 0, H, spread(o0 + 0.6, o1 - 0.6, 6, (x) => rows(x)).flat(), C);
        B.box('solid', 8.4, 2.4, 1.4, s * 17, H, -0.2, C); for (const q of [-3.2, 3.2]) { B.box('solid', 0.9, 1, 0.9, s * 17 + q, H - 1.6, 0.9, D); B.ball('paint', 0.42, s * 17 + q, H + 0.1, 0.9, '#3d4038', { s: [1, 1.9, 1] }); } flag(B, s * 17, H + 2.4, -0.4, 7);
        lion(B, s * 17, 2.6, s); for (const k of [-1, 0, 1]) post(B, s * 17 + k * 1.05, 2.6, 0.72); post(B, s * 13.6, 1.7, 0.45); post(B, s * 20.6, 1.7, 0.45); lamp(B, s * 13.6, 1.7); lamp(B, s * 20.6, 1.7);
      }
      // Ground floor: three arched doorways
      wall(B, -c, c, 0, 8.7, [-8.4, 0, 8.4].map((x) => ({ x, y: 0.35, w: 4, h: 6.3, arch: 1, d: 1.3, fill: 'door' })), C, { z: 0.9 }); for (const s of [-1, 1]) stone(B, 0, 0.3, 0, H, 0.75, C, s * HALF, s * c);
      for (const x of [-8.4, 0, 8.4]) { for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; B.add('solid', new THREE.BoxGeometry(0.55, 0.62, 0.2), { x: x + Math.cos(a) * 2.35, y: 4.65 + Math.sin(a) * 2.35, z: 0.98, rz: a, color: i === 5 ? D : C }); } B.box('paint', 1.5, 0.6, 0.06, x + 4.2, 1.7, 0.94, '#25221d'); }
      B.box('paint', 25, 1.05, 0.12, 0, 7.55, 0.98, '#23251f'); B.quad('signs', 9.5, 0.84, 0, 7.65, 1.05, { uv: UV.spdb }); shelf(B, -c, c, 8.7, -2.8, 0.9, true, D);
      // Loggia behind six giant columns
      wall(B, -c + 0.9, c - 0.9, 8.7, 22.6, [-7.6, 0, 7.6].flatMap((x) => [{ x, y: 9.6, w: 1.9, h: 3.2, sill: 1 }, { x, y: 14.5, w: 1.8, h: 2.5, sill: 1 }, { x, y: 18.6, w: 1.8, h: 2.3, sill: 1 }]), C, { z: -2.8 });
      for (const s of [-1, 1]) { stone(B, 0, 3.7, 8.7, 22.6, -0.95, C, -s * HALF, s * (c - 0.9)); stone(B, s > 0 ? c - 0.9 : -c, s > 0 ? c : -c + 0.9, 8.7, 22.6, 0.9, C); } shelf(B, -c, c, 22.6, -2.8, 0.9, false, D); stone(B, -c, c, 22.6, H, 0.9, C); shelf(B, -c, c, H, -0.4, 0.9, true, D);
      for (const x of [-11, -4.95, -2.95, 2.95, 4.95, 11]) column(B, x, 0, 8.7, 13.9, 0.72, C, 1); for (const [q, w] of [[-7.95, 4], [0, 3.8], [7.95, 4]]) balustrade(B, q - w / 2, q + w / 2, 8.7, 0.2, C); for (let x = -9; x <= 9.1; x += 3) B.box('solid', 1.2, 0.5, 0.12, x, 26, 0.94, D);
    }
    const f = front ? 0.95 : 0.2; bands(B, L, [[0, 1, 0.12 + (front ? 0 : 0)], [8.4, 0.45, f + 0.15], [22.5, 0.5, f + 0.1], [23.9, 0.4, f + 0.75], [24.3, 0.22, f + 0.95], [H - 0.3, 0.4, f + 0.2]], C); if (L > 6) dentils(B, -L / 2, L / 2, 23.6, f + 0.35, C); 
  });
  B.setFrame(); B.flat('solid', b.pts, b.holes, H + 0.05, 1, '#8f897d');
  // Dome, set back behind the front
  riverFrame(B, b, 11); block(B, 24, 2.4, 17, 0, H, 0, C); const o = H + 2.4; block(B, 17, 6, 17, 0, o, 0, C); for (const [ry] of [[0], [HALF], [-HALF], [Math.PI]]) { const e = [Math.cos(ry), Math.sin(ry)], put = (x, z) => [x * e[0] + z * e[1], -x * e[1] + z * e[0]]; for (const x of [-2.4, 0, 2.4]) { const [px, pz] = put(x, 8.56); B.quad('f_window', 1.7, 4, px, o + 0.7, pz, { ry, uv: [0.25, 0.25, 0.5, 0.5] }); } for (const x of [-3.8, -1.2, 1.2, 3.8]) { const [px, pz] = put(x, 9.2); column(B, px, pz, o + 0.3, 5, 0.34, C); } const [gx, gz] = put(0, 9.1); B.box('solid', ry % Math.PI ? 1.9 : 9.6, 0.6, ry % Math.PI ? 9.6 : 1.9, gx, o + 5.3, gz, C); B.gable('solid', 9.8, 1.5, 1.9, gx, o + 5.9, gz, C, { ry }); }
  const oct = (r0, r1, h, y, col = C) => B.add('f_ashlar', prism(8, r0, r1, h), { y: y + h / 2, ry: Math.PI / 8, color: col }); const flatOct = o + 6;
  oct(9.9, 9.9, 0.6, flatOct); oct(8.6, 8.8, 4.2, flatOct + 0.6); oct(9.5, 9.2, 0.7, flatOct + 4.8); oct(7.9, 8.2, 1.6, flatOct + 5.5); for (let i = 0; i < 8; i++) { const a = i * 0.7854, s = Math.sin(a), c = Math.cos(a), r = 8.2; B.quad('f_window', 1.8, 1.9, s * r, flatOct + 1.9, c * r, { ry: a, uv: [0, 0, 0.25, 0.25] }); for (const k of [-1, 1]) B.add('solid', new THREE.BoxGeometry(0.7, 4.2, 0.5), { x: s * 8.25 + c * k * 2.2, y: flatOct + 2.7, z: c * 8.25 - s * k * 2.2, ry: a, color: C }); const q = a + 0.3927; B.add('solid', new THREE.BoxGeometry(1.1, 2.2, 1.1), { x: Math.sin(q) * 9.2, y: flatOct + 6.4, z: Math.cos(q) * 9.2, ry: q, color: C }); }
  const top = flatOct + 7; B.add('solid', new THREE.SphereGeometry(7.7, 32, 12, 0, 6.2832, 0, HALF), { y: top, s: [1, 0.82, 1], color: '#c6bfb1' }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7 * 1.35; const g = new THREE.BoxGeometry(0.3, 1.62, 0.2); g.rotateX(-Math.atan2(Math.sin(u) * 0.82, Math.cos(u)) * 1.02); B.add('solid', g, { x: Math.sin(a) * Math.cos(u) * 7.72, y: top + Math.sin(u) * 6.33, z: Math.cos(a) * Math.cos(u) * 7.72, ry: a, color: '#aea797' }); } }
  B.cyl('solid', 2.6, 2.6, 1, 0, top + 5.9, 0, C, { seg: 20 }); B.cyl('paint', 3.3, 3.5, 0.6, 0, top + 6.9, 0, '#4d5048', { seg: 24 }); B.cyl('solid', 1.1, 1.7, 1.6, 0, top + 7.5, 0, C, { seg: 12 }); B.cyl('metal', 0.12, 0.3, 3.6, 0, top + 9.1, 0, '#7d8482', { seg: 8 }); for (let i = 0; i < 5; i++) B.add('paint', new THREE.ConeGeometry(0.28, 0.95, 4), { x: Math.sin(i * 1.2566) * 0.5, y: top + 13.2 + Math.cos(i * 1.2566) * 0.5, rz: -i * 1.2566, color: '#5b4632' });
}
/** Bronze lion lying on a plinth, looking along the pavement. */
function lion(B, x, z, s) { const c = '#4b3d29'; B.box('solid', 3.2, 1.15, 1.5, x, 0, z, '#a39c8f'); const y = 1.15, p = (r, dx, dy, dz, sc) => B.ball('paint', r, x + dx * s, y + dy, z + dz, c, { seg: 12, rows: 9, s: sc }); p(0.5, 0.15, 0.48, 0, [2, 0.95, 0.9]); p(0.5, -0.95, 0.85, 0, [1, 1.15, 1]); p(0.34, -1.2, 1.15, 0, [1.05, 1, 0.95]); p(0.17, -1.52, 1.05, 0, [1.2, 0.9, 1]); p(0.42, 0.95, 0.42, 0, [1.1, 0.95, 1.1]); for (const k of [-1, 1]) { p(0.17, -1.1, 0.17, k * 0.3, [3, 1, 1]); p(0.1, -1.05, 1.5, k * 0.24, 1); } }
function lamp(B, x, z) { B.box('solid', 0.7, 2.6, 0.7, x, 0, z, '#aaa294'); B.cyl('paint', 0.09, 0.16, 0.7, x, 2.6, z, '#2b2d2a', { seg: 8 }); B.ball('glow', 0.3, x, 3.6, z, '#e9dcb8', { s: [1, 1.25, 1] }); B.cyl('paint', 0.02, 0.24, 0.25, x, 3.95, z, '#2b2d2a', { seg: 8 }); }

// ------------------------------------------------------------------ Customs House, 1927
function customsHouse(B, b) {
  const C = '#bfa585', D = '#a88f70', H = 35, floors = [15.4, 18.8, 22.2, 25.6, 29], tall = (x, w) => floors.map((y, i) => ({ x, y, w, h: 2.3, panel: i ? 1.1 : 0, d: 0.7 }));
  sides(B, b, (L, front, ry) => {
    if (front) porch(B, L - 11.2, 1.1, ry); const W = L / 2, low = (x) => [{ x, y: 1.6, w: 1.5, h: 2.4 }, { x, y: 6, w: 1.3, h: 2.2 }, { x, y: 10.8, w: 1.8, h: 2.4, sill: 1 }];
    if (L < 4) wall(B, -W, W, 0, H, [], C);
    else if (!front) wall(B, -W, W, 0, H, spread(-W + 1.5, W - 1.5, Math.max(2, Math.round(L / 4.6)), (x) => [...low(x), ...tall(x, 2.1)]).flat(), C);
    else {
      const c = W - 5.6; for (const s of [-1, 1]) { const x = s * (W - 2.8), a = Math.min(s * c, s * W), z = Math.max(s * c, s * W); wall(B, a, z, 0, H, [...low(x), ...tall(x, 2)], C); }
      // Doric porch, five bays between four columns
      const o = c - 2.4; for (const s of [-1, 1]) { const a = s > 0 ? o : -c, z = s > 0 ? c : -o; stone(B, a, z, 0, 9, 1.1, C); stone(B, 0, 1.1, 0, 14.2, 0.55, C, s * HALF, s * c); stone(B, 0, 4.1, 0, 7.8, -0.95, C, -s * HALF, s * o); } stone(B, -o, o, 7.8, 9, 1.1, C); shelf(B, -o, o, 7.8, -3, 1.1, false, D); shelf(B, -c, c, 0.02, -3, 1.1, true, '#8d8577');
      wall(B, -o, o, 0, 7.8, spread(-o, o, 5, (x, i) => ({ x, y: i % 4 ? 0.1 : 1.4, w: 2.2, h: i % 4 ? 5.6 : 4, fill: i % 4 ? 'door' : null })), D, { z: -3 }); for (let i = 1; i < 5; i++) column(B, -o + (i * o * 2) / 5, 0.1, 0, 7.8, 0.72, C);
      wall(B, -c, c, 9, 14.2, spread(-c + 0.8, c - 0.8, 5, (x) => ({ x, y: 10.6, w: 1.8, h: 2.4, sill: 1 })), C, { z: 1.1 }); shelf(B, -c, c, 14.2, -0.1, 1.1, true, D); for (let x = -c + 0.6; x < c; x += 1.15) B.ball('solid', 0.3, x, 14.35, 0.85, C, { seg: 8, rows: 6 });
      wall(B, -c, c, 14.2, H, spread(-c, c, 5, (x) => tall(x, 2.3)).flat(), C); for (let i = 0; i <= 5; i++) for (const k of [-0.62, 0.62]) B.box('solid', 0.9, 16.6, 0.3, -c + (i * c * 2) / 5 + k * (i % 5 ? 1 : 0.6), 14.6, 0.1, C);
      B.box('solid', c * 2 + 0.6, 0.4, 0.6, 0, 8.9, 1.2, C); B.box('solid', c * 2 + 0.4, 0.3, 0.4, 0, 9.7, 1.15, C); for (let i = 0; i < 12; i++) B.box('solid', 0.7, 0.55, 0.12, -c + 1 + (i * (c * 2 - 2)) / 11, 8.2, 1.14, D);
    }
    if (L > 4 && !front) for (let y = 0.8; y < 1.6; y += 0.85) B.box('solid', L, 0.09, 0.08, 0, y, 0.02, D);
    // Frieze with metopes, then the deep cornice
    bands(B, L, [[14, 0.35, 0.3], [31.6, 0.3, 0.35], [33.6, 0.35, 0.8], [33.95, 0.45, 1.35], [34.4, 0.25, 1.5]], C); const n = Math.round(L / 1.15); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * L; B.box('solid', 0.6, 1.6, 0.1, x, 31.95, 0.08, '#d9cbbb'); B.box('solid', 0.3, 1.7, 0.2, x + L / n / 2, 31.9, 0.1, D); B.box('solid', 0.4, 0.3, 0.9, x, 33.35, 0.5, D); }
  });
  B.setFrame(); B.flat('solid', b.pts, b.holes, H + 0.05, 1, '#8d7d68');
  // Corner turrets
  riverFrame(B, b, 0); for (const s of [-1, 1]) for (const z of [-4, -20]) { const x = s * 14.2; B.add('f_ashlar', prism(8, 3.7, 3.7, 5), { x, y: H + 2.5, z, ry: Math.PI / 8, color: C }); for (const [r, h, y] of [[4.3, 0.5, 5], [3.9, 0.5, 5.5], [3.3, 0.7, 6]]) B.add('f_ashlar', prism(8, r, r, h), { x, y: H + y + h / 2, z, ry: Math.PI / 8, color: y === 5 ? D : C }); for (const ry of [0, s * HALF]) { const c = Math.cos(ry), q = Math.sin(ry); B.quad('f_window', 1.6, 2.4, x + q * 3.46, H + 1.2, z + c * 3.46, { ry, uv: [0.5, 0, 0.75, 0.25] }); B.gable('solid', 2.9, 0.8, 0.6, x + q * 3.6, H + 3.8, z + c * 3.6, C, { ry }); } }
  // Stepped clock tower
  riverFrame(B, b, 12.5); block(B, 21, 3, 19, 0, H, 0, C); block(B, 16.5, 4.5, 16.5, 0, H + 3, 0, C); B.box('solid', 17.2, 0.5, 17.2, 0, H + 7.5, 0, D); block(B, 12.4, 7.5, 12.4, 0, H + 8, 0, C); for (const s of [-1, 1]) for (const k of [-1, 1]) block(B, 3, 5.4, 3, s * 7, H + 3, k * 7, C);
  const m = H + 15.5; B.box('solid', 13, 0.6, 13, 0, m, 0, D); block(B, 10.8, 8.4, 10.8, 0, m + 0.6, 0, C); for (const s of [-1, 1]) for (const k of [-1, 1]) block(B, 2, 8.4, 2, s * 4.9, m + 0.6, k * 4.9, C); B.box('solid', 12.4, 0.5, 12.4, 0, m + 9, 0, D); block(B, 9.6, 1.4, 9.6, 0, m + 9.5, 0, C); block(B, 7.4, 2.2, 7.4, 0, m + 10.9, 0, C); B.box('solid', 8, 0.35, 8, 0, m + 13.1, 0, D);
  const GOLD = '#b98b2c'; B.box('paint', 5, 2.6, 5, 0, m + 13.4, 0, GOLD); for (const s of [-1, 1]) for (const k of [-1, 1]) B.box('paint', 0.8, 3, 0.8, s * 2.5, m + 13.4, k * 2.5, '#a77a22'); B.add('paint', prism(4, 1.4, 4, 1.4), { y: m + 17.1, ry: Math.PI / 4, color: '#c69a3b' }); flag(B, 0, m + 17.8, 0, 7);
  const now = new Date(Date.now() + 8 * 3.6e6), min = now.getUTCMinutes(), hour = (now.getUTCHours() % 12) + min / 60; // Shanghai time on arrival
  for (let i = 0; i < 4; i++) { const ry = i * HALF, c = Math.cos(ry), s = Math.sin(ry), cy = m + 4.9, put = (r, a, z) => ({ x: Math.sin(a) * r * c + z * s, y: cy + Math.cos(a) * r, z: -Math.sin(a) * r * s + z * c });
    for (const x of [-2, 0, 2]) B.quad('f_window', 1, 4.6, x * c + 6.22 * s, H + 9.4, -x * s + 6.22 * c, { ry, uv: [0.25, 0.5, 0.5, 0.75] });
    const disc = (r, z, col, name = 'solid') => B.add(name, new THREE.CircleGeometry(r, 40), { x: s * z, y: cy, z: c * z, ry, color: col }); disc(3.15, 5.46, '#4a4438'); disc(2.9, 5.49, '#f1eee2', 'glow'); disc(1.95, 5.5, '#dfdccf', 'glow');
    const bar = (w, h, r, a, z, col = '#1c1c1a') => { const g = new THREE.BoxGeometry(w, h, 0.05); g.rotateZ(-a); B.add('solid', g, { ...put(r, a, z), ry, color: col }); }; for (let k = 0; k < 12; k++) bar(k % 3 ? 0.17 : 0.3, 0.72, 2.4, (k * Math.PI) / 6, 5.52); for (let k = 0; k < 60; k++) bar(0.04, 0.14, 2.82, (k * Math.PI) / 30, 5.51); bar(0.26, 1.7, 0.72, (hour * Math.PI) / 6, 5.56); bar(0.17, 2.6, 1.05, (min * Math.PI) / 30, 5.6); }
}

// ------------------------------------------------------------------ Peace Hotel (Sassoon House), 1929
function peaceHotel(B, b) {
  const C = '#b9a384', D = '#a08b6e', H = 43, f0 = 10.4, rows = Array.from({ length: 8 }, (_, i) => f0 + i * 3.7), triple = (x, n, w) => rows.map((y) => ({ x, y, w: n * w, h: 2.2, n, d: 0.5 }));
  sides(B, b, (L, front, ry) => {
    const W = L / 2; if (L < 3) { wall(B, -W, W, 0, H, [], C); return; }
    if (L < 10) { wall(B, -W, W, 0, H, [{ x: 0, y: 1, w: 2.2, h: 2.6, d: 0.6, n: 2 }, { x: 0, y: 5, w: 2.2, h: 1.9, d: 0.6, n: 2 }, ...triple(0, 2, 0.95)], C); B.box('solid', 2.6, 0.5, 0.14, 0, 4.1, 0.04, D); }
    else if (front) { const e = W - 1, bay = spread(-e, e, 3, (x) => x); wall(B, -W, W, 0, H, bay.flatMap((x, i) => [{ x, y: 0.3, w: 3.7, h: 6.6, arch: 1, d: 0.9, fill: i === 1 ? 'door' : null, n: 2 }, ...triple(x, 3, 0.95)]), C);
      for (let i = 0; i < 3; i++) for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI; B.add('solid', new THREE.BoxGeometry(0.5, 0.58, 0.2), { x: bay[i] + Math.cos(a) * 2.15, y: 5.05 + Math.sin(a) * 2.15, z: 0.06, rz: a, color: D }); }
      for (const x of [-e / 3 * 1, e / 3]) for (const k of [-0.7, 0.7]) B.box('solid', 0.5, 30.5, 0.35, x + k, 9.4, 0.1, C);
      // Two shoulders either side of a tall arched window with its own balcony
      const w = (L - 5.2) / 2; for (const s of [-1, 1]) { const x = s * (2.6 + w / 2); block(B, w, 6.6, 8.2, x, H, -4.8, C); wall(B, x - w / 2, x + w / 2, H, H + 6.6, [...[-1.5, 0, 1.5].map((o) => ({ x: x + o, y: H + 1, w: 1, h: 2.3 })), ...[-1.5, 0, 1.5].map((o) => ({ x: x + o, y: H + 4.7, w: 0.8, h: 0.9 }))], C); stone(B, 0, 0.7, H, H + 6.6, -0.35, C, s * HALF, x + (s * w) / 2); stone(B, 0, 2.6, H, H + 6.6, -1.3, C, -s * HALF, x - (s * w) / 2); shelf(B, x - w / 2, x + w / 2, H + 6.6, -0.7, 0, true, D); bands(B, 0, [], C); B.box('solid', w + 0.3, 0.3, 0.5, x, H + 3.9, 0, D); B.box('solid', w + 0.4, 0.4, 0.7, x, H + 6.3, 0, D); for (let i = 0; i < 9; i++) B.box('solid', 0.3, 0.7, 0.12, x + ((i - 4) * w) / 9.5, H + 5.55, 0.05, D); for (const y of [0.35, 0.8]) B.box('paint', w, 0.05, 0.05, x, H + 6.6 + y, -0.1, '#3a3d3a'); for (let i = 0; i < 6; i++) B.box('paint', 0.05, 0.85, 0.05, x + (i / 5 - 0.5) * w, H + 6.6, -0.1, '#3a3d3a'); }
      wall(B, -2.6, 2.6, H, H + 6.6, [{ x: 0, y: H + 0.6, w: 3.3, h: 4.7, arch: 1, d: 0.5, n: 3 }], C, { z: -2.4 }); B.box('solid', 7.2, 0.45, 2.1, 0, H - 0.4, 0.9, C); B.box('solid', 7.2, 1.35, 0.35, 0, H, 1.8, C); for (const s of [-1, 1]) { B.box('solid', 0.35, 1.35, 2, s * 3.42, H, 0.9, C); B.box('solid', 0.6, 2.2, 1.1, s * 2.7, H - 2.5, 0.5, D); B.ball('solid', 0.5, s * 2.7, H - 0.9, 1.15, D, { seg: 10 }); } for (let i = 0; i < 13; i++) B.box('solid', 0.28, 0.75, 0.1, (i - 6) * 0.52, H + 0.3, 2, D); B.box('solid', 7.5, 0.25, 0.6, 0, H + 1.35, 1.8, D);
    } else { // long sides: ribs between paired windows, shop windows and arches below
      const n = Math.max(2, Math.round(L / 5)), sw = L / n, holes = spread(-W, W, n, (x, i) => [i % 6 === 3 ? { x, y: 0.3, w: 3.2, h: 6.4, arch: 1, d: 0.7, n: 2 } : { x, y: 0.7, w: 3.3, h: 3.6, d: 0.5, n: 2 }, ...(i % 6 === 3 ? [] : [{ x, y: 5.6, w: 3, h: 1.9, n: 3 }]), ...triple(x, 2, 1.05)]).flat(); wall(B, -W, W, 0, H, holes, C);
      for (let i = 0; i <= n; i++) { const x = Math.max(-W + 0.4, Math.min(W - 0.4, -W + i * sw)); for (const k of i % n ? [-0.55, 0.55] : [0]) B.box('solid', 0.42, 30.8, 0.32, x + k, 9.2, 0.08, C); }
      for (let i = 0; i < n; i++) { const x = -W + (i + 0.5) * sw; if (i % 6 === 3) { B.box('paint', 4.4, 0.35, 2.2, x, 4.4, 1.1, '#2a2620'); B.box('metal', 4.4, 0.08, 0.06, x, 4.42, 2.2, '#c59b4a'); B.box('solid', 5, 3.4, 1, x, H - 0.4, -0.2, C); B.box('solid', 5.5, 0.4, 1.4, x, H + 3, -0.2, D); } }
    }
    bands(B, L, [[0, 0.7, 0.14], [8.4, 0.35, 0.35], [8.75, 0.6, 0.15], [39.6, 0.35, 0.4], [42.6, 0.5, 0.25]], C); if (L > 10) { const n = Math.round(L / 1.1); for (let i = 0; i < n; i++) B.box('solid', 0.45, 0.5, 0.22, ((i + 0.5) / n - 0.5) * L, 40.1, 0.12, D); }
  });
  B.setFrame(); B.flat('solid', b.pts, b.holes, H + 0.05, 1, '#857a68');
  // Stepped top storeys and the copper pyramid
  riverFrame(B, b, 12.2); const y = H + 5.6; block(B, 19.4, 5.6, 19.4, 0, H, -0.6, C); block(B, 18, 5.6, 18, 0, y, 0, C); // the upper storey is set back behind the shoulders
  for (let i = 0; i < 4; i++) { const ry = i * HALF, c = Math.cos(ry), s = Math.sin(ry), put = (x, z) => [x * c + z * s, -x * s + z * c]; for (const x of [-6.6, -1.75, 0, 1.75, 6.6]) { const [px, pz] = put(x, 9.03); B.quad('f_window', 1.15, 1.9, px, y + 1.7, pz, { ry, uv: [0, 0.5, 0.25, 0.75] }); } if (i) for (const x of [-7, -3.5, 0, 3.5, 7]) { const [px, pz] = put(x, i === 2 ? 10.35 : 9.75); B.quad('f_window', 1.6, 2.4, px, H + 1, pz, { ry, uv: [0.5, 0.5, 0.75, 0.75] }); }
    for (let k = -4; k <= 4; k++) { const [px, pz] = put(k * 2, 9.2); B.box('solid', 0.7, 0.4, 0.7, px, y + 4.5, pz, D, { ry }); } { const [px, pz] = put(0, 9); B.ball('solid', 1.1, px, y + 7, pz, C, { ry, s: [1, 1.15, 0.4], seg: 14 }); for (const k of [-1, 1]) for (const [o, r, h] of [[1.3, 0.8, 6.8], [2.3, 0.62, 6.5], [3.1, 0.45, 6.25]]) { const [qx, qz] = put(k * o, 9); B.ball('solid', r, qx, y + h, qz, C, { ry, s: [1.1, 1, 0.45], seg: 10 }); } } { const [px, pz] = put(8.6, 8.6); B.ball('solid', 0.9, px, y + 6.4, pz, C, { s: [1, 0.9, 1], seg: 10 }); } }
  B.box('solid', 19.6, 0.5, 19.6, 0, y + 4.9, 0, D); B.box('solid', 18.6, 0.7, 18.6, 0, y + 5.4, 0, C); const q0 = y + 6.1, G = '#2f6350', DK = '#1f4a3c', RED = '#8a4638', p = q0 + 2.6, h = 18.5, r = 8.5, t = 1.75; // dark green band, then the copper pyramid with red hips
  B.box('paint', 15.4, 2.6, 15.4, 0, q0, 0, DK); for (let i = 0; i < 4; i++) { const ry = i * HALF, c = Math.cos(ry), s = Math.sin(ry), q = (x, yy, z) => at(B, x * c + z * s, yy, -x * s + z * c); for (let k = -7; k <= 7; k++) B.box('paint', 0.18, 2.5, 0.18, k * 1.06 * c + 7.75 * s, q0, -k * 1.06 * s + 7.75 * c, '#397a63'); B.face('paint', q(-r, p, r), q(r, p, r), q(t, p + h, t), q(-t, p + h, t), G); for (let k = -7; k <= 7; k++) { const u = k / 7, e = Math.abs(k) === 7; B.tube('solid', e ? 0.2 : 0.06, [u * r * c + r * s, p, -u * r * s + r * c], [u * t * c + t * s, p + h, -u * t * s + t * c], e ? RED : '#28584a', 5); } for (let k = -3; k <= 3; k++) { const [lx, lz] = [k * 2.5 * c + 8.9 * s, -k * 2.5 * s + 8.9 * c]; B.cyl('metal', 0.04, 0.04, 0.8, lx, p, lz, '#6d5a50', { seg: 5 }); B.ball('glow', 0.16, lx, p + 0.9, lz, '#ffe9b8', { seg: 6, rows: 5 }); } }
  B.box('solid', 17.6, 0.35, 17.6, 0, p - 0.2, 0, RED); B.box('solid', 4.3, 0.6, 4.3, 0, p + h, 0, RED); for (const a of [-1, 1]) for (const b2 of [-1, 1]) B.box('solid', 0.85, 3.8, 0.85, a * 1.15, p + h + 0.6, b2 * 1.15, RED); B.box('paint', 2, 3.6, 2, 0, p + h + 0.6, 0, '#22302c'); B.box('solid', 3.6, 0.5, 3.6, 0, p + h + 4.4, 0, RED); B.cyl('paint', 1.9, 2.3, 1.5, 0, p + h + 4.9, 0, G, { seg: 4, ry: Math.PI / 4 }); flag(B, 0, p + h + 6.4, 0, 6);
}
