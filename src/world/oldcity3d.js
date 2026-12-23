import * as THREE from 'three';
import { seeded } from '../core/math.js';

/**
 * Traditional timber buildings of the old city: lattice storeys, tiers of tiled eaves with
 * upturned corners, balustrades and garden rocks. Shapes follow licensed photographs.
 */
export const WOOD = '#5b2b22', DARK = '#3d1f19', TILE = '#d6d8da', RIDGE = '#585c5e', PALE = '#dcd6ca', GREY = '#a9a69d';
const BASE = 0.15;

/** Curved tiled roof. `inner` is the size it climbs to: [length, 0] gives a ridge, [0, 0] a point, a rectangle gives a skirt. */
export function flyingRoof(B, x, y, z, w, d, rise, { over = 1.1, inner = [Math.max(0, w - d * 0.75), 0], lift = 0.9, ends = true } = {}) {
  const hw = w / 2 + over, hd = d / 2 + over, iw = inner[0] / 2, id = inner[1] / 2, nv = id ? 2 : 5, point = (t, u, long) => {
    const X = hw + (iw - hw) * t, Z = hd + (id - hd) * t, c = Math.pow(Math.abs(u), 6), e = c * Math.pow(1 - t, 3) * 0.45, h = rise * Math.pow(t, 1.45) + lift * Math.pow(Math.abs(u), 4) * Math.pow(1 - t, 2.4), s = Math.sign(u);
    return long ? [u * X + s * e, h, Z + e] : [X + e, h, -u * Z - s * e]; };
  const m = B.e, world = (p, side, h) => [m[0] * (x + p[0] * side) + m[8] * (z + p[2] * side) + m[12], y + p[1] + h + m[13], m[2] * (x + p[0] * side) + m[10] * (z + p[2] * side) + m[14]], edge = (a, b, side) => B.face('solid', world(a, side, -0.17), world(b, side, -0.17), world(b, side, 0.03), world(a, side, 0.03), '#6d706f');
  for (const [long, side] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
    const nu = Math.max(6, Math.min(12, 2 * Math.round((long ? hw : hd) * 0.5))), P = [], U = [], I = [], J = [], len = Math.hypot(long ? hd - id : hw - iw, rise);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv, u = (i / nu) * 2 - 1, [a, b, c] = point(t, u, long); P.push(a * side, b, c * side); U.push(((long ? a : -c)) / 1.5, (t * len) / 1.5); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, k = nu + 1; I.push(a, a + 1, a + k + 1, a, a + k + 1, a + k); if (j < 2) J.push(a, a + k + 1, a + 1, a, a + k, a + k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); B.add('tiles', g, { x, y, z, color: TILE });
    const under = g.clone(); under.setIndex(J); under.computeVertexNormals(); B.add('solid', under, { x, y: y - 0.16, z, color: '#4b2d22' });
    for (let i = 0; i < nu; i++) { const a = point(0, (i / nu) * 2 - 1, long), b = point(0, ((i + 1) / nu) * 2 - 1, long); edge(a, b, side); }
  }
  if (!id) B.box('solid', w - 0.25, 0.08 + rise * 0.9 * Math.pow(Math.min(over / hd, over / Math.max(over, hw - iw)), 1.45), d - 0.25, x, y - 0.12, z, DARK); // closes the space behind the lifted eaves
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { let last = null; for (let j = 0; j <= 4; j++) { const [a, b, c] = point((j / 4) ** 1.4, 1, 1), q = [x + sx * a, y + b + 0.1, z + sz * c]; if (last) B.tube('solid', 0.13, last, q, RIDGE, 4); last = q; } const [a, b, c] = point(0, 1, 1); B.tube('solid', 0.1, [x + sx * a, y + b + 0.08, z + sz * c], [x + sx * (a + 0.38), y + b + 0.62, z + sz * (c + 0.38)], RIDGE, 4); }
  if (iw > 0 && !id) { B.box('solid', iw * 2 + 0.3, 0.5, 0.3, x, y + rise - 0.1, z, RIDGE); B.box('solid', iw * 2 + 0.3, 0.1, 0.42, x, y + rise + 0.4, z, '#6d706f'); if (ends) for (const s of [-1, 1]) { B.tube('solid', 0.17, [x + s * iw, y + rise + 0.2, z], [x + s * (iw + 0.25), y + rise + 0.95, z], RIDGE, 6); B.tube('solid', 0.12, [x + s * (iw + 0.25), y + rise + 0.95, z], [x + s * (iw - 0.2), y + rise + 1.3, z], RIDGE, 5); } }
}
/** Gold gourd on a pointed roof. */
export function finial(B, x, y, z, k = 1) { const c = '#c79a38'; B.cyl('metal', 0.16 * k, 0.34 * k, 0.35 * k, x, y - 0.1, z, c); B.ball('metal', 0.34 * k, x, y + 0.5 * k, z, c, { s: [1, 0.85, 1] }); B.ball('metal', 0.23 * k, x, y + 0.98 * k, z, c); B.cyl('metal', 0.01, 0.1 * k, 0.9 * k, x, y + 1.15 * k, z, c, { seg: 6 }); }

/** One timber storey with lattice windows on all sides. `skip` leaves out sides: 0 front, 1 right, 2 back, 3 left. */
export function storey(B, x, y, z, w, d, h, { bay = 1.6, skip = [], name = 'f_lattice', color = '#fff', row = 0 } = {}) {
  for (let k = 0; k < 4; k++) { const ry = (k * Math.PI) / 2, len = k % 2 ? d : w, off = (k % 2 ? w : d) / 2, c = Math.cos(ry), s = Math.sin(ry), n = Math.max(1, Math.round(len / bay)), sw = len / n; if (!skip.includes(k)) B.quad(name, len, h, x + s * off, y, z + c * off, { ry, color, uv: [0, row / 4, n / 4, (row + 1) / 4] });
    for (let i = 0; i <= n; i += n > 12 ? 4 : n > 6 ? 2 : 1) { const q = Math.min(len / 2 - 0.05, Math.max(-len / 2 + 0.05, -len / 2 + i * sw)); B.box('paint', 0.2, h, 0.2, x + s * off + c * q, y, z + c * off - s * q, WOOD); }
    B.box('solid', k % 2 ? 0.24 : len + 0.24, 0.24, k % 2 ? len + 0.24 : 0.24, x + s * off, y + h - 0.24, z + c * off, DARK); B.box('solid', k % 2 ? 0.2 : len + 0.2, 0.16, k % 2 ? len + 0.2 : 0.2, x + s * off, y, z + c * off, DARK); }
}
/** A generic house or garden hall on a mapped footprint. */
export function oldHouse(B, b) {
  const o = b.obb, n = Math.max(1, Math.round(b.h / 4)), h = b.h / n, garden = b.h < 6.6, w = o.w - (garden ? 1.6 : 0.6), d = o.d - (garden ? 1.6 : 0.6); B.setFrame(o.x, BASE, o.z, o.rot); B.box('solid', o.w, 0.35, o.d, 0, 0, 0, GREY);
  if (garden && d > 5) { const iw = w - 2.2, id = d - 2.2, k = Math.max(3, Math.round(w / 3.4)), m = Math.max(2, Math.round(d / 3.4)); storey(B, 0, 0.35, 0, iw, id, h - 0.35); const post = (x, z) => { B.cyl('paint', 0.15, 0.16, h - 0.35, x, 0.35, z, WOOD, { seg: 9 }); B.cyl('solid', 0.22, 0.25, 0.16, x, 0.35, z, GREY, { seg: 9 }); }; for (let i = 0; i <= k; i++) for (const s of [-1, 1]) post(-w / 2 + (i * w) / k, (s * d) / 2); for (let i = 1; i < m; i++) for (const s of [-1, 1]) post((s * w) / 2, -d / 2 + (i * d) / m); for (const s of [-1, 1]) { B.box('solid', w + 0.2, 0.3, 0.14, 0, h - 0.6, (s * d) / 2, WOOD); B.box('solid', 0.14, 0.3, d + 0.2, (s * w) / 2, h - 0.6, 0, WOOD); } }
  else for (let i = 0; i < n; i++) { const y = i ? i * h : 0.35, k = i * 0.35; storey(B, 0, y, 0, w - k, d - k, i ? h : h - 0.35, { row: i % 4, color: i % 2 ? '#fff' : '#f4ece4' }); if (i < n - 1) flyingRoof(B, 0, (i + 1) * h - 0.55, 0, w - k, d - k, 0.85, { over: 1, inner: [w - k - 0.3, d - k - 0.3], lift: 0.55 }); }
  flyingRoof(B, 0, b.h - 0.1, 0, w, d, Math.min(6, 1.7 + d * 0.27), { over: garden ? 1 : 1.3, lift: 1.1 });
}

const lantern = (B, x, y, z) => { B.box('solid', 0.02, 0.4, 0.02, x, y, z, '#5a1a14'); B.ball('glow', 0.27, x, y - 0.22, z, '#c93226', { s: [1, 0.85, 1] }); B.cyl('metal', 0.12, 0.12, 0.07, x, y - 0.02, z, '#c79a38'); B.box('solid', 0.05, 0.3, 0.05, x, y - 0.75, z, '#b98b2c'); };

/** Huxinting: two storeys on stone piers, a tall pointed tower in the middle and a small pavilion at the side. */
export function teahouse(B, b) {
  const o = b.obb, f = 1.15; B.setFrame(o.x, 0, o.z, o.rot); const part = (x, z, w, d, h1, h2, top) => {
    B.box('solid', w + 0.5, 0.3, d + 0.5, x, f - 0.3, z, '#c9c6bd'); for (let i = 0; i <= 3; i++) for (let k = 0; k <= 2; k++) B.box('solid', 0.34, f + 0.9, 0.34, x - w / 2 + 0.2 + (i * (w - 0.4)) / 3, -1.2, z - d / 2 + 0.2 + (k * (d - 0.4)) / 2, '#9da1a0');
    B.box('solid', w + 0.06, 0.45, d + 0.06, x, f, z, '#dedbd2'); storey(B, x, f + 0.45, z, w, d, h1 - 0.45, { bay: 1.35 }); flyingRoof(B, x, f + h1 - 0.35, z, w, d, 0.95, { over: 1.15, inner: [w - 0.5, d - 0.5], lift: 0.75 }); storey(B, x, f + h1 + 0.3, z, w - 0.4, d - 0.4, h2, { bay: 1.35, row: 1 }); top(f + h1 + h2 + 0.25, w - 0.4, d - 0.4, x, z); };
  part(3, 0, 8, 7.4, 3.5, 3, (y, w, d, x, z) => { flyingRoof(B, x, y, z, w, d, 3.5, { over: 1.4, inner: [4.2, 0], lift: 1.35 }); for (const s of [-1, 1]) { for (let k = 0; k < 14; k++) { const q = (k / 13) * 2 - 1, r = (t) => 1.5 + 1.05 * Math.pow(Math.cos(t * 1.35), 2) + 0.35 * Math.cos(t * 6.2), q1 = ((k + 1) / 13) * 2 - 1; if (k < 13) B.tube('solid', 0.2, [x + s * 2.6, y + r(q) + 0.95, z + q * 1.9], [x + s * 2.6, y + r(q1) + 0.95, z + q1 * 1.9], RIDGE, 6); } B.box('solid', 0.2, 1.4, 2.6, x + s * 2.5, y + 1.3, z, '#cfccc4'); } });
  part(-1.7, -0.4, 4.6, 5.8, 3.5, 3.2, (y, w, d, x, z) => { flyingRoof(B, x, y, z, w, d, 5.2, { over: 1.2, inner: [0, 0], lift: 1.2 }); finial(B, x, y + 5.2, z, 1.5); });
  part(-5.2, 0.6, 3.6, 4.6, 3.2, 2.5, (y, w, d, x, z) => { flyingRoof(B, x, y, z, w, d, 3.2, { over: 1.15, inner: [0, 0], lift: 1.15 }); finial(B, x, y + 3.2, z, 1.05); });
  for (const [x, y] of [[3, 4.25], [3, 7.9]]) for (const s of [-1, 1]) B.box('solid', 5.5, 0.42, 0.07, x, y + f - 1.05, s * 3.95, '#7c1f2b'); for (const s of [-1, 1]) for (const x of [-0.4, 1.6, 3.6, 5.6]) lantern(B, x, 4.1, s * 4.4);
}

/** Railing of the zigzag bridge along a line of points. */
export function balustrade(B, line, color = '#ad8d80') {
  B.setFrame(); for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.12) continue; const n = Math.max(1, Math.round(L / 1.5)), ry = -Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2; B.box('solid', L, 0.13, 0.2, mx, 0.98, mz, color, { ry }); B.box('solid', L, 0.12, 0.18, mx, 0.28, mz, color, { ry });
    for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (k || !i) { B.box('solid', 0.21, 1.12, 0.21, x, 0.12, z, color, { ry }); B.ball('solid', 0.14, x, 1.32, z, color, { seg: 6, rows: 4 }); } if (k < n) for (const q of [0.25, 0.5, 0.75]) B.box('solid', 0.13, 0.62, 0.1, x + ((bx - ax) * q) / n, 0.38, z + ((bz - az) * q) / n, color, { ry }); } }
}

/** Weathered garden rock: a lumpy, hollowed blob. */
export function rock(B, x, y, z, w, h, seed, color = '#8b8f8d') {
  const rnd = seeded(seed), g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, wave = Array.from({ length: 6 }, () => [rnd() * 5 - 2.5, rnd() * 5 - 2.5, rnd() * 5 - 2.5, rnd() * 6.3]); for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i); let r = 0.82; wave.forEach(([p, q, s, o], k) => { r += Math.sin(a * p * 1.5 + b * q * 1.5 + c * s * 1.5 + o) * (k < 3 ? 0.16 : 0.09); }); P.setXYZ(i, a * r, b * r, c * r); } g.computeVertexNormals(); B.add('solid', g, { x, y: y + h * 0.42, z, s: [w / 2, h * 0.55, w / 2], ry: rnd() * 6, color });
}

/** Nanxiang bun shop: two tall storeys beside the bridge, with a take-away window and steamers. */
export function nanxiang(B, b, UV) {
  const o = b.obb, w = o.w - 0.8, d = o.d - 0.8; B.setFrame(o.x, BASE, o.z, o.rot); B.box('solid', o.w, 0.35, o.d, 0, 0, 0, GREY); storey(B, 0, 0.35, 0, w, d, 4.1, { bay: 1.7 }); flyingRoof(B, 0, 4.3, 0, w, d, 1.1, { over: 1.5, inner: [w - 0.6, d - 0.6], lift: 0.8 }); storey(B, 0, 5.1, 0, w - 0.6, d - 0.6, 3.5, { bay: 1.6, row: 1 }); flyingRoof(B, 0, 8.7, 0, w - 0.6, d - 0.6, 1, { over: 1.3, inner: [w - 2.6, d - 2.6], lift: 0.8 }); storey(B, 0, 9.6, 0, w - 2.6, d - 2.6, 2.6, { bay: 1.6, row: 2 }); flyingRoof(B, 0, 12.1, 0, w - 2.6, d - 2.6, 4.6, { over: 1.6, lift: 1.4 });
  for (let k = 0; k < 4; k++) { const ry = (k * Math.PI) / 2, off = (k % 2 ? w : d) / 2, s = Math.sin(ry), c = Math.cos(ry), p = (a, q) => [s * (off + q) + c * a, c * (off + q) - s * a]; let [x, z] = p(0, 0.85); B.box('solid', k % 2 ? 0.12 : 6.4, 1.25, k % 2 ? 6.4 : 0.12, x, 3.02, z, '#2a1712'); [x, z] = p(0, 0.93); B.quad('signs', 6.2, 1.08, x, 3.1, z, { ry, uv: UV.nanxiang }); for (const q of [-6, -4.4, 4.4, 6]) { [x, z] = p(q, 1.3); lantern(B, x, 3.75, z); }
    [x, z] = p(0, 0.5); B.box('solid', k % 2 ? 0.9 : 4.6, 1.05, k % 2 ? 4.6 : 0.9, x, 0, z, '#6b3a28'); for (let i = 0; i < 5; i++) for (let q = 0; q < 2 + (i * 7) % 3; q++) { [x, z] = p(-1.8 + i * 0.9, 0.5); B.cyl('solid', 0.36, 0.36, 0.2, x, 1.05 + q * 0.21, z, q % 2 ? '#c29a62' : '#b48a54', { seg: 14 }); } }
}

/** Front gate of the City God Temple: three bays, raised centre, carved stone wings. Frame faces the street. */
export function templeGate(B, o, UV) {
  const w = 20, S = '#a7a79f'; B.setFrame(o.x, BASE, o.z, o.rot); const F = o.d / 2; B.box('solid', o.w, 0.3, o.d + 1, 0, 0, 0.4, GREY);
  storey(B, 0, 0.3, -1.2, w - 2, o.d - 3.4, 5.2, { skip: [0] }); flyingRoof(B, 0, 5.4, -1.2, w - 2, o.d - 3.4, 4.2, { over: 1.3, lift: 1.3 });
  // Stone posts, grille doors and boards
  for (const x of [-2.7, 2.7, -6.2, 6.2]) { const tall = Math.abs(x) < 3; B.box('solid', 0.62, tall ? 7.2 : 5, 0.62, x, 0.3, F - 0.9, S); B.box('solid', 0.95, 0.7, 0.95, x, 0.3, F - 0.9, S); }
  for (const [x, ww, h] of [[0, 4.8, 3.9], [-4.45, 2.9, 3.3], [4.45, 2.9, 3.3]]) { B.box('solid', ww, h, 0.12, x, 0.3, F - 1.5, '#241310'); B.cyl('paint', ww * 0.3, ww * 0.3, 0.16, x, 1.75 - 0.08, F - 1.44, '#9b3c1e', { seg: 28, rx: Math.PI / 2 }); const n = Math.round(ww / 0.3); for (let i = 0; i <= n; i++) { const q = -ww / 2 + (i * ww) / n; B.box('paint', 0.07, h - 0.3 + 0.35 * Math.cos((q / ww) * Math.PI), 0.07, x + q, 0.3, F - 1.1, '#6d2a1b'); } for (const y of [0.55, 1.9, h - 0.3]) B.box('paint', ww, 0.12, 0.1, x, y, F - 1.1, '#6d2a1b'); }
  B.box('solid', 5, 1.35, 0.2, 0, 4.5, F - 0.95, '#2b1712'); B.quad('signs', 3.9, 0.95, 0, 4.68, F - 0.84, { uv: UV.baozhang }); B.box('metal', 5.2, 0.14, 0.26, 0, 5.86, F - 0.95, '#a8812f'); B.box('metal', 5.2, 0.14, 0.26, 0, 4.4, F - 0.95, '#a8812f'); B.box('metal', 1.45, 2.1, 0.14, 0, 5.75, F + 0.3, '#b38a34'); B.quad('signs', 1.15, 1.75, 0, 5.92, F + 0.4, { uv: UV.chenghuang });
  for (const x of [-4.45, 4.45]) { B.box('solid', 3, 0.9, 0.2, x, 3.7, F - 0.95, '#3a1d15'); for (let i = 0; i < 5; i++) B.box('metal', 0.36, 0.5, 0.05, x - 1.1 + i * 0.55, 3.9, F - 0.83, '#8c6a2b'); }
  for (const [x, ww, y] of [[0, 6, 7.9], [-4.95, 3, 5.15], [4.95, 3, 5.15]]) { for (let r = 0; r < 3; r++) for (let i = 0; i < ww * 2; i++) B.box('solid', 0.2, 0.2, 0.3 + r * 0.32, x - ww / 2 + 0.25 + i * 0.5, y - 0.72 + r * 0.22, F - 0.75, r % 2 ? '#6b4a2c' : '#33201a'); flyingRoof(B, x, y, F - 1.1, ww, 2, x ? 1.4 : 1.9, { over: x ? 0.75 : 1.05, inner: [ww - 1, 0], lift: x ? 0.9 : 1.25, ends: false }); }
  const beast = (x, y, s, k = 1) => { let p = [x, y, F - 1.1]; for (let i = 1; i <= 7; i++) { const t = i / 7, q = [x + s * (Math.sin(t * 4.2) * 0.5) * k, y + t * 1.7 * k, F - 1.1]; B.tube('solid', 0.2 * k * (1.15 - t * 0.6), p, q, '#8f9695', 6); p = q; } B.ball('solid', 0.24 * k, p[0] + s * 0.12, p[1], p[2], '#8f9695', { s: [1.5, 0.9, 0.9] }); for (let i = 0; i < 4; i++) B.add('solid', new THREE.ConeGeometry(0.09 * k, 0.4 * k, 5), { x: x - s * 0.22, y: y + 0.4 * k + i * 0.36 * k, z: F - 1.1, rz: s * 0.9, color: '#8f9695' }); }; beast(-2.4, 9.8, 1); beast(2.4, 9.8, -1); beast(-6, 6.6, 1, 0.72); beast(6, 6.6, -1, 0.72); beast(-3.4, 6.6, -1, 0.6); beast(3.4, 6.6, 1, 0.6); B.box('solid', 4, 0.5, 0.2, 0, 10, F - 1.1, '#7d8383');
  // Carved stone wings
  for (const s of [-1, 1]) { const x = s * 8.6, ry = -s * 0.35, z = F - 0.4; B.box('solid', 4.2, 0.7, 0.9, x, 0.3, z, S, { ry }); B.box('solid', 3.9, 3.4, 0.6, x, 1, z, '#b3b2aa', { ry }); const c = Math.cos(ry), n = Math.sin(ry), at = (a, q) => [x + a * c + q * n, z - a * n + q * c]; for (const [a, h, y, hh] of [[0, 0.1, 3.95, 0.12], [0, 0.1, 1.3, 0.12]]) { const [px, pz] = at(0, 0.33); B.box('solid', 3.3, hh, 0.08, px, y, pz, S, { ry }); } const [mx, mz] = at(0, 0.3); B.box('solid', 1.35, 1.35, 0.12, mx, 2.03, mz, S, { ry, rz: 0 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, [px, pz] = at(Math.cos(a) * 0.42, 0.38); B.ball('solid', 0.17, px, 2.7 + Math.sin(a) * 0.42, pz, '#bcbbb3', { seg: 7, rows: 5 }); } { const [px, pz] = at(0, 0.4); B.ball('solid', 0.24, px, 2.7, pz, '#c3c2ba', { seg: 8, rows: 6 }); } for (const [i, h] of [[1.15, 0.22], [0.95, 0.22]]) B.box('solid', 4.2 + i * 0.3, h, i, x, 4.4 + (1.15 - i), z, S, { ry }); B.gable('tiles', 4.8, 0.85, 1.5, x, 4.8, z, TILE, { ry }); B.box('solid', 4.7, 0.34, 0.24, x, 5.55, z, RIDGE, { ry }); }
  B.setFrame(o.x, BASE, o.z, o.rot);
}
/** Bronze incense burner for a temple court. */
export function burner(B, x, z) { const c = '#54503f'; B.setFrame(x, BASE, z); for (let i = 0; i < 3; i++) { const a = i * 2.094; B.cyl('paint', 0.16, 0.2, 0.9, Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7, c); } B.cyl('paint', 1.15, 0.85, 0.9, 0, 0.8, 0, c, { seg: 20 }); B.cyl('paint', 1.25, 1.25, 0.12, 0, 1.7, 0, c, { seg: 20 }); for (const s of [-1, 1]) B.tube('paint', 0.09, [s * 1.1, 1.7, 0], [s * 1.35, 2.35, 0], c); for (let i = 0; i < 4; i++) B.box('paint', 0.1, 1.5, 0.1, i % 2 ? 0.7 : -0.7, 1.8, i > 1 ? 0.7 : -0.7, c); flyingRoof(B, 0, 3.2, 0, 1.6, 1.6, 0.9, { over: 0.35, inner: [0, 0], lift: 0.3 }); finial(B, 0, 4.05, 0, 0.5); }

/** White garden wall with a round moon gate over a path. The tiled top rolls like a dragon's back. */
export function moonGate(B, x, z, ry, left, right, collision) {
  B.setFrame(x, BASE, z, ry); const W = '#d2cec4', r = 1.5, cy = 1.55, H = 3.3, hw = 2.2, t = 0.2, N = 40, out = (a) => { const c = Math.cos(a), s = Math.sin(a), k = Math.min(Math.abs(c) > 1e-6 ? hw / Math.abs(c) : 1e9, s > 0 ? (H - cy) / s : s < 0 ? cy / -s : 1e9); return [c * k, cy + s * k]; }, inn = (a) => [Math.cos(a) * r, Math.max(0.02, cy + Math.sin(a) * r)], e = B.e, at = (a, b, c) => [e[0] * a + e[8] * c + e[12], b + BASE, e[2] * a + e[10] * c + e[14]];
  for (let i = 0; i < N; i++) { const a = (i / N) * 6.28319, b = ((i + 1) / N) * 6.28319, [p, q, m, n] = [inn(a), out(a), out(b), inn(b)]; B.face('solid', at(...p, t), at(...q, t), at(...m, t), at(...n, t), W); B.face('solid', at(...n, -t), at(...m, -t), at(...q, -t), at(...p, -t), W); B.face('solid', at(...n, t), at(...n, -t), at(...p, -t), at(...p, t), '#8f918e'); B.tube('solid', 0.09, [p[0] * 1.03, p[1], t], [n[0] * 1.03, n[1], t], '#7d817f', 5); B.tube('solid', 0.09, [p[0] * 1.03, p[1], -t], [n[0] * 1.03, n[1], -t], '#7d817f', 5); }
  for (const [s, len] of [[-1, left], [1, right]]) if (len > hw) { B.box('solid', len - hw, H, t * 2, s * (hw + (len - hw) / 2), 0, 0, W); B.box('solid', len - hw, 0.4, t * 2 + 0.08, s * (hw + (len - hw) / 2), 0, 0, '#8f918e'); if (len > 5.4) for (let q = 4.4; q < len - 1; q += 3.4) { for (const k of [-1, 1]) { B.box('solid', 1.3, 1.1, 0.05, s * q, 1.35, k * (t + 0.01), '#4c4f4d'); for (let j = 0; j < 4; j++) { B.box('solid', 1.3, 0.05, 0.06, s * q, 1.42 + j * 0.31, k * (t + 0.03), W); B.box('solid', 0.05, 1.1, 0.06, s * q - 0.5 + j * 0.33, 1.35, k * (t + 0.03), W, { rz: 0.35 }); } } } const c = Math.cos(ry), n = Math.sin(ry); collision.addWall(x + s * 1.42 * c, z - s * 1.42 * n, x + s * len * c, z - s * len * n, 0.22, { h: 3.4 }); }
  let last = null; for (let a = -left; a <= right + 0.01; a += 0.42) { const y = H + 0.12 + 0.28 * Math.sin(a * 0.95) + (Math.abs(a) < 2 ? 0.45 : 0), p = [a, y, 0]; if (last) { B.tube('solid', 0.26, last, p, '#6a6f70', 8); B.box('tiles', 0.48, 0.1, 0.85, (last[0] + a) / 2, (last[1] + y) / 2 - 0.24, 0, TILE, { rz: Math.atan2(y - last[1], a - last[0]) }); B.add('solid', new THREE.ConeGeometry(0.09, 0.28, 4), { x: a, y: y + 0.32, z: 0, color: '#54595a' }); } last = p; }
  // Dragon head
  const [hx, hy] = [last[0] + 0.25, last[1] + 0.25], K = '#5f6566'; B.ball('solid', 0.42, hx, hy, 0, K, { s: [1.35, 1, 0.95] }); B.box('solid', 0.75, 0.2, 0.42, hx + 0.55, hy + 0.02, 0, K, { rz: 0.15 }); B.box('solid', 0.6, 0.13, 0.36, hx + 0.48, hy - 0.26, 0, K, { rz: -0.18 }); for (const s of [-1, 1]) { B.ball('solid', 0.1, hx + 0.24, hy + 0.3, s * 0.24, '#e9e6da'); B.tube('solid', 0.06, [hx, hy + 0.3, s * 0.2], [hx - 0.6, hy + 0.85, s * 0.34], K, 5); B.tube('solid', 0.025, [hx + 0.85, hy, s * 0.16], [hx + 1.15, hy - 0.45, s * 0.4], '#c9c6b8', 4); }
}

/** Rockery, blossom and railings around the garden ponds. `clear(x, z)` is the distance to the nearest path. */
export function gardens(B, city, spray) {
  const { p, e } = city.data.graph, seg = []; for (let i = 0; i < e.length; i += 2) { const a = e[i] * 2, b = e[i + 1] * 2; if (p[a] > 1900 && p[a] < 3300 && p[a + 1] > 10300 && p[a + 1] < 12200) seg.push([p[a] / 10, p[a + 1] / 10, p[b] / 10, p[b + 1] / 10]); }
  const near = (x, z, skip) => { let d = 99; for (const s of seg) { if (s === skip) continue; const ex = s[2] - s[0], ez = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(s[0] + ex * t - x, s[1] + ez * t - z)); } return d; };
  const rnd = seeded(1559), c = city.collision; let since = 0, n = 0;
  for (const k of city.chunks.values()) for (const [pts] of k.d.e ?? []) { const line = []; for (let i = 0; i < pts.length; i += 2) { const q = [pts[i] / 10, pts[i + 1] / 10], l = line[line.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.35) line.push(q); }
    const [x, z] = line[0] ?? [0, 0]; if (x < 200 || x > 330 || z < 1035 || z > 1200) continue; const zig = x < 257 && z > 1112;
    if (zig) { const run = []; let cur = []; for (const q of line) { if (Math.hypot(q[0] - 230, q[1] - 1146.5) < 9 && q[0] > 222.6 && q[0] < 238.5) { if (cur.length > 1) run.push(cur); cur = []; } else cur.push(q); } if (cur.length > 1) run.push(cur); for (const r of run) balustrade(B, r); continue; }
    B.setFrame(); for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], L = Math.hypot(bx - ax, bz - az); for (let s = 0; s < L; s += 0.5) { since += 0.5; if (since < 1.5 + rnd()) continue; const px = ax + ((bx - ax) * s) / L, pz = az + ((bz - az) * s) / L, d = near(px, pz); if (d < 1.7) continue; since = 0; const tall = n % 9 === 4 && d > 2.6, w = tall ? 1.7 : 1.3 + rnd() * 1.1, h = tall ? 3.2 + rnd() * 1.6 : 0.9 + rnd() * 0.9; rock(B, px, -0.25, pz, w, h, 100 + n, rnd() > 0.5 ? '#6b6f6e' : '#7a7c78'); if (tall) c.addCircle(px, pz, 0.7);
      if (n % 3 === 0 && d > 2.4) for (let m = 0; m < 3; m++) { const qx = px + (rnd() - 0.5) * 3, qz = pz + (rnd() - 0.5) * 3; if (c.isFree(qx, qz, 0.35) && near(qx, qz) > 1.3) spray(B, 'foliage', [qx, 0.45, qz], 0.42, 16, 0.42, rnd, 0.8, [['#e07ab0', '#d4569c'], ['#f3dfe4', '#e9c9d2'], ['#c8443f', '#d9625a'], ['#8fa468', '#7c9159']][Math.floor(rnd() * 4)]); } n++; } } }
  // Moon gates across two garden paths
  for (const [gx, gz] of [[246, 1108], [272, 1108]]) { let best = null, bd = 99; for (const s of seg) { const L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L < 1.5) continue; for (const t of [0.3, 0.5, 0.7]) { const x = s[0] + (s[2] - s[0]) * t, z = s[1] + (s[3] - s[1]) * t, d = Math.hypot(x - gx, z - gz); if (d < bd && d < 16) { const a = Math.atan2(s[2] - s[0], s[3] - s[1]), reach = (k) => { let r = 1.6; for (; r < 11; r += 0.4) { const px = x + Math.cos(a) * r * k, pz = z - Math.sin(a) * r * k; if (!c.isFree(px, pz, 0.25) || near(px, pz, s) < 1.2) break; } return r; }, l = reach(-1), r = reach(1); if (l + r > 7 && Math.min(l, r) > 2.2) { bd = d; best = [x, z, a, l, r]; } } } } if (best) moonGate(B, ...best, c); }
}
