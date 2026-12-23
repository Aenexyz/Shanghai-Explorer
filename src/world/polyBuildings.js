import * as THREE from 'three';
import { oldHouse } from './oldcity3d.js';
import { seeded } from '../core/math.js';
import { FACADES, SHOPS, shopUV } from './textures.js';

const BASE = 0.15, GROUND = 4.4;
const TINTS = { stone: ['#c6b89f', '#b7a98f', '#aaa69c', '#cfc5b2', '#a8967c', '#9a9688'], deco: ['#c8b08e', '#b08a74', '#a9ad9b', '#c4aa86', '#bdb5a4'], brick: ['#ffffff', '#f1e4d8', '#dfd3c6'], flats: ['#cfc0aa', '#b4bab4', '#c5a896', '#c9bfa8', '#b3b8bf'], modern: ['#dcdcd8', '#c3c9cc', '#d3c9ba', '#b7b2aa'], glass: ['#ffffff', '#dfeae8', '#d8e0ea'], temple: ['#ffffff', '#ead9cd'], terminal: ['#ffffff'] };
const TRIM = { stone: '#c2b7a3', deco: '#c4b79f', brick: '#a99f8d', flats: '#c3baab', modern: '#8b9294', glass: '#8d9698', temple: '#4a3d32', terminal: '#dfe2e2' };
const ROOF = { stone: '#8d877b', deco: '#8a8273', brick: '#7c7267', flats: '#827f78', modern: '#8a8d8d', glass: '#7e878b', temple: '#5f5d58', terminal: '#d3d7d8' };

/** Unpack one building record from city.json (decimetres to metres) and work out its shape once. */
export function unpack(rec) {
  const [r10, h10, style, rand, fronts, name, holes] = rec, ring = r10.map((v) => v / 10), n = ring.length / 2, pts = Array.from({ length: n }, (_, i) => new THREE.Vector2(ring[i * 2], ring[i * 2 + 1]));
  let area = 0, cx = 0, cz = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], k = a.x * b.y - b.x * a.y; area += k; cx += (a.x + b.x) * k; cz += (a.y + b.y) * k; } area /= 2; cx /= 6 * area; cz /= 6 * area;
  const b = { ring, pts, n, h: h10 / 10, style, rand, fronts: new Set(fronts), name: name?.[0] ?? '', en: name?.[1] ?? '', holes: (holes ?? []).map((h) => Array.from({ length: h.length / 2 }, (_, i) => new THREE.Vector2(h[i * 2] / 10, h[i * 2 + 1] / 10))), area: Math.abs(area), cx, cz, tint: TINTS[style][Math.floor(rand * 997) % TINTS[style].length] };
  // Oriented bounding box along the longest wall; near-rectangles get a real pitched roof
  let L = 0, a = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], d = p.distanceTo(q); if (d > L) { L = d; a = Math.atan2(q.y - p.y, q.x - p.x); } }
  const c = Math.cos(a), s = Math.sin(a); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (const p of pts) { const u = p.x * c + p.y * s, w = -p.x * s + p.y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, w); v1 = Math.max(v1, w); }
  let w = u1 - u0, d = v1 - v0, rot = -a; const um = (u0 + u1) / 2, vm = (v0 + v1) / 2; if (d > w) { [w, d] = [d, w]; rot += Math.PI / 2; }
  b.obb = { x: um * c - vm * s, z: um * s + vm * c, w, d, rot, fit: b.area / (w * d) }; b.pitched = !b.holes.length && b.obb.fit > 0.86 && (style === 'temple' ? d < 26 : style === 'brick' && d < 18);
  return b;
}

/** Visit each wall: length and a frame with +X along it and +Z pointing out. */
export function walls(b, fn) {
  const edge = (p, q, k, flip) => { const dx = q.x - p.x, dz = q.y - p.y, L = Math.hypot(dx, dz); if (L < 0.25) return; const nx = (dz / L) * flip, nz = (-dx / L) * flip; fn(L, (p.x + q.x) / 2, (p.y + q.y) / 2, Math.atan2(nx, nz), k); };
  for (let i = 0; i < b.n; i++) edge(b.pts[i], b.pts[(i + 1) % b.n], i, 1);
  for (const h of b.holes) { let A = 0; h.forEach((p, i) => { const q = h[(i + 1) % h.length]; A += p.x * q.y - q.x * p.y; }); h.forEach((p, i) => edge(p, h[(i + 1) % h.length], -1, A > 0 ? -1 : 1)); }
}
const panel = (B, b, f, L, y0, y1, seed) => { const bays = Math.max(1, Math.round(L / f.bay)), floors = Math.max(1, Math.round((y1 - y0) / f.floor)), u = (Math.floor(seed * 40) % 4) / 4; if (L < 1.1) B.quad('solid', L, y1 - y0, 0, y0, 0, { color: b.tint === '#ffffff' ? TRIM[b.style] : b.tint, fade: y0 ? 1 : 0.8 }); else B.quad('f_' + b.style, L, y1 - y0, 0, y0, 0, { uv: [u, 0, u + bays / 4, floors / 4], color: b.tint, fade: y0 ? 0.9 : 0.72 }); };

/** Sweeping tiled roof with upturned corners. Also used alone for the landmark pavilions. */
export function curvedRoof(B, x, y, z, w, d, rot, rise, over = 1.1, color = '#ffffff') {
  const nu = 10, nv = 5, hw = w / 2 + over, hd = d / 2 + over, ridge = Math.max(0.12, (w - d * 0.55) / w), g = new THREE.BufferGeometry(), P = [], U = [], I = [];
  for (const side of [1, -1]) { const base = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv, u = (i / nu) * 2 - 1, half = hw * (1 - t) + hw * ridge * t, lift = Math.pow(Math.abs(u), 5) * (1 - t) * (1 - t) * rise * 0.42; P.push(u * half * side, rise * Math.pow(t, 1.45) + lift, side * hd * (1 - t)); U.push((u * half) / 1.5, (t * hd) / 1.5); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } }
  for (const side of [1, -1]) { const base = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= 6; i++) { const t = j / nv, u = (i / 6) * 2 - 1, half = hd * (1 - t), lift = Math.pow(Math.abs(u), 5) * (1 - t) * (1 - t) * rise * 0.42; P.push(side * (hw * (1 - t) + hw * ridge * t), rise * Math.pow(t, 1.45) + lift, -side * u * half); U.push((u * half) / 1.5, (t * hd) / 1.5); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < 6; i++) { const a = base + j * 7 + i; I.push(a, a + 1, a + 8, a, a + 8, a + 7); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  B.setFrame(x, y, z, rot); B.add('tiles', g, { color }); B.box('solid', w + over * 1.5, 0.14, d + over * 1.5, 0, -0.1, 0, '#4a2d22');
  B.box('solid', hw * ridge * 2, 0.34, 0.3, 0, rise - 0.1, 0, '#4b4f54'); for (const s of [-1, 1]) B.box('solid', 0.32, 0.75, 0.34, s * hw * ridge, rise - 0.05, 0, '#5b6066');
}

/** Tiers of tiled eaves round a tall bazaar building. */
function eaves(B, b) {
  const n = Math.round(b.h / 4.4), h = b.h / n; for (let i = 1; i < n; i++) walls(b, (L, x, z, ry) => { const y = BASE + i * h, c = Math.cos(ry), s = Math.sin(ry), q = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c], w = L / 2, o = 1.15; B.face('tiles', q(-w - o, 0, o), q(w + o, 0, o), q(w, 0.9, 0), q(-w, 0.9, 0), '#d6d8da', [0, 0, (L + 2 * o) / 1.5, 0, (L + o) / 1.5, 1, o / 1.5, 1]); B.face('solid', q(w + o, -0.02, o), q(-w - o, -0.02, o), q(-w, 0.1, 0), q(w, 0.1, 0), '#4b2d22'); B.face('solid', q(-w - o, -0.14, o), q(w + o, -0.14, o), q(w + o, 0, o), q(-w - o, 0, o), '#6d706f'); B.setFrame(x, y, z, ry); B.box('solid', L, 0.3, 0.1, 0, 0.92, 0.03, '#bdb5a6'); });
}
function roof(B, b, near) {
  const y = b.h + BASE;
  if (b.pitched) {
    const o = b.obb; if (b.style === 'temple') { curvedRoof(B, o.x, y, o.z, o.w, o.d, o.rot, Math.min(5.5, 1.6 + o.d * 0.24)); return; }
    B.setFrame(o.x, y, o.z, o.rot); B.gable('tiles', o.w + 0.7, Math.min(3.4, 1.2 + o.d * 0.16), o.d + 0.9, 0, 0, 0, '#fff'); return;
  }
  B.flat('solid', b.pts, b.holes, y - 0.06, 1, ROOF[b.style]);
  if (b.style === 'temple') { // tiled skirt round an irregular footprint
    walls(b, (L, x, z, ry) => { B.setFrame(x, y, z, ry); const c = Math.cos(ry), s = Math.sin(ry), w = L / 2 + 0.5, q = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c]; B.face('tiles', q(-w, -0.25, 1), q(w, -0.25, 1), q(w - 1.2, 1.25, -1.3), q(-w + 1.2, 1.25, -1.3), '#fff', [0, 0, (w * 2) / 1.5, 0, (w * 2) / 1.5, 1.6, 0, 1.6]); }); return;
  }
  if (near || b.h > 40 || b.style === 'terminal') { if (b.style === 'terminal') { walls(b, (L, x, z, ry) => { B.setFrame(x, y - 0.6, z, ry); B.box('solid', L + 2.4, 0.9, 3.4, 0, 0, 0.6, '#f3f5f5'); }); return; } const p = b.style === 'glass' ? 1.6 : 0.95; walls(b, (L, x, z, ry) => { B.setFrame(x, y - 0.1, z, ry); B.box('solid', L + 0.25, p, 0.28, 0, 0, -0.06, TRIM[b.style]); }); }
}

/** Cheap version for the distance: same walls and roof, no street-level detail. */
export function farBuilding(B, b) {
  const f = FACADES[b.style]; walls(b, (L, x, z, ry, k) => { B.setFrame(x, BASE, z, ry); panel(B, b, f, L, 0, b.h, b.rand + k * 0.37); }); roof(B, b, false);
}

/** Full version for buildings you can walk up to. */
export function nearBuilding(B, b, uv) {
  if (b.style === 'temple' && b.pitched && !b.fronts.size && b.h < 16) { oldHouse(B, b); return; }
  const f = FACADES[b.style], rnd = seeded(Math.floor(b.rand * 1e6) + b.n), H = b.h, trim = TRIM[b.style], grand = b.style === 'stone' && (b.cx > -40 || b.rand < 0.3), g = Math.min(GROUND, H);
  walls(b, (L, x, z, ry, k) => {
    const front = b.fronts.has(k); B.setFrame(x, BASE, z, ry);
    if (!front || L < 3.4 || grand || H < 4.2 || b.style === 'terminal') {
      panel(B, b, f, L, 0, H, b.rand + k * 0.37); if (b.style !== 'temple' && b.style !== 'glass' && b.style !== 'terminal') B.box('solid', L + 0.1, 0.55, 0.14, 0, 0, 0.05, '#a99f90', { fade: 0.8 });
      if (front && L > 9 && b.style !== 'terminal') entrance(B, L, b, trim); if (b.style === 'terminal') for (let k = -L / 2 + 9; k < L / 2 - 6; k += 18) { B.box('solid', 0.5, H, 0.9, k - 9, 0, 0.4, '#f3f5f5'); if (front) { B.box('solid', 5, 0.3, 2.6, k, 3.1, 1.3, '#dfe4e6'); B.box('glass', 4, 2.9, 0.1, k, 0.05, 0.08, '#ffe2ae'); } }
    } else {
      const rest = H - g; if (rest > 1.5) panel(B, b, f, L, g, H, b.rand + k * 0.37); else if (rest > 0) B.quad('solid', L, rest, 0, g, 0, { color: trim });
      const count = Math.max(1, Math.round(L / 5.2)), sw = L / count;
      for (let i = 0; i < count; i++) {
        const lx = (i + 0.5) * sw - L / 2, id = Math.floor(rnd() * SHOPS.length); B.quad('shops', sw, g, lx, 0, 0, { uv: shopUV(id), fade: 0.85 });
        B.box('solid', 0.36, g, 0.26, lx - sw / 2, 0, 0.1, b.style === 'temple' ? '#7a2219' : trim, { fade: 0.75 }); B.box('solid', sw - 0.5, 0.1, 0.34, lx, 0, 0.17, '#9b958c');
        if (b.style !== 'modern' && b.style !== 'glass' && b.style !== 'temple' && rnd() > 0.5) awning(B, lx, sw, SHOPS[id][2] === '#ffffff' ? '#c22b2b' : SHOPS[id][2]);
        if (rnd() > 0.55 && H > 8 && b.style !== 'glass') hanging(B, lx - sw / 2 + 0.05, uv['v' + (1 + Math.floor(rnd() * 7))]);
        if (b.style === 'temple') lantern(B, lx, g - 0.35);
      }
      B.box('solid', 0.36, g, 0.26, L / 2, 0, 0.1, b.style === 'temple' ? '#7a2219' : trim, { fade: 0.75 });
      if (rest > 0.4) { if (b.style === 'temple') { const w = L / 2 + 0.3, c = Math.cos(ry), s = Math.sin(ry), q = (a, h, o) => [x + a * c + o * s, BASE + h, z - a * s + o * c]; B.face('tiles', q(-w, g - 0.15, 1.25), q(w, g - 0.15, 1.25), q(w, g + 0.6, 0), q(-w, g + 0.6, 0), '#fff', [0, 0, (w * 2) / 1.5, 0, (w * 2) / 1.5, 1, 0, 1]); B.setFrame(x, BASE, z, ry); } else B.box('solid', L + 0.2, 0.3, 0.42, 0, g - 0.02, 0.12, trim); }
    }
    if (L < 2 || H < 7 || b.style === 'terminal') return; const top = H;
    if (b.style === 'stone') { B.box('solid', L + 0.5, 0.36, 0.7, 0, top - 0.6, 0.25, trim); B.box('solid', L + 0.3, 0.26, 0.4, 0, top - 1, 0.12, '#b9ad98'); if (H > 14) B.box('solid', L + 0.2, 0.22, 0.26, 0, g + f.floor, 0.06, trim); if (front && L > 7) for (let i = 1, n = Math.round(L / f.bay); i < n; i++) if (grand || i % 2) B.box('solid', 0.42, H - g - 2, 0.24, (i / n - 0.5) * L, g + 0.3, 0.08, b.tint); }
    if (b.style === 'deco' && front) { const n = Math.max(1, Math.round(L / f.bay)); for (let i = 0; i <= n; i++) B.box('solid', 0.32, H - g + (i % 2 ? 0.4 : 1.2), 0.3, Math.max(-L / 2 + 0.1, Math.min(L / 2 - 0.1, (i / n - 0.5) * L)), g, 0.08, b.tint, { fade: 0.92 }); }
    if (b.style === 'brick') B.box('solid', L + 0.3, 0.34, 0.3, 0, top - 0.35, 0.1, trim);
    if (b.style === 'modern') for (let y = g + f.floor; y < H - 1; y += f.floor) B.box('solid', L + 0.2, 0.24, 0.42, 0, y, 0.12, '#c5c7c4');
    if (b.style === 'flats' && L > 5) { const n = Math.round(L / f.bay), bw = L / n; for (let y = g; y < Math.min(H - 2, 26); y += f.floor) for (let i = 0; i < n; i++) { const lx = (i + 0.5) * bw - L / 2, r = rnd(); if (r < 0.4) B.box('solid', 0.85, 0.6, 0.36, lx + bw * 0.3, y + 0.28, 0.2, '#e6e8e6'); else if (r > 0.72 && front) { B.box('solid', bw * 0.6, 0.05, 0.05, lx - 0.3, y + 0.9, 1.2, '#b9c0c3'); for (const s of [-1, 1]) B.box('solid', 0.04, 0.04, 1.2, lx - 0.3 + s * bw * 0.26, y + 0.9, 0.6, '#b9c0c3'); for (let q = 0; q < 3; q++) { const h = 0.5 + rnd() * 0.5; B.box('solid', 0.36, h, 0.03, lx - 0.8 + q * 0.48, y + 0.9 - h, 1.2, ['#f5f5f0', '#d65a4a', '#4f83b8', '#f2c04b', '#8fbf9a'][Math.floor(rnd() * 5)]); } } } }
  });
  if (b.style === 'temple' && b.h > 8) eaves(B, b);
  roof(B, b, true);
  if (!b.pitched && b.style !== 'temple' && b.style !== 'terminal' && b.area > 160 && !b.holes.length) { const y = b.h + BASE; B.setFrame(b.cx, y, b.cz, b.obb.rot); B.box('solid', 4, 2.6, 3.2, 0, 0, 0, '#cfc7b9'); if (b.style === 'deco' || b.style === 'flats') { B.cyl('solid', 1.1, 1.1, 1.8, 3.8, 0.9, 0, '#b8a489', { seg: 12 }); B.cyl('solid', 0, 1.25, 0.6, 3.8, 2.7, 0, '#8c7a62', { seg: 12 }); } for (let i = 0; i < 3; i++) B.box('solid', 1.3, 0.9, 0.9, (rnd() - 0.5) * 7, 0, 2.6 + rnd() * 1.5, '#dfe2e0'); }
}

function entrance(B, L, b, trim) {
  const w = 3.2; for (const s of [-1, 1]) { B.cyl('solid', 0.26, 0.3, 4.4, s * (w / 2 + 0.3), 0.3, 0.5, trim, { seg: 10 }); B.box('solid', 0.8, 0.3, 0.8, s * (w / 2 + 0.3), 0, 0.5, '#d8cdb7'); }
  B.box('solid', w, 4.1, 0.12, 0, 0.3, 0.08, '#4b3a2c'); for (const s of [-0.75, 0.75]) B.box('glass', 1.25, 3, 0.05, s, 0.4, 0.17, '#ffd796'); B.box('solid', w + 1.6, 0.6, 1.1, 0, 4.7, 0.42, trim); B.gable('solid', w + 1.8, 0.9, 1.2, 0, 5.3, 0.42, trim); B.box('solid', w + 1.8, 0.16, 1.7, 0, 0, 0.8, '#b9b0a2'); B.box('solid', w + 1.4, 0.16, 1.2, 0, 0.16, 0.6, '#c6bdae');
}
function awning(B, lx, sw, tint) { const n = 6, W = sw - 0.6; for (let i = 0; i < n; i++) { const x = lx - W / 2 + ((i + 0.5) * W) / n, c = i % 2 ? '#fff8ea' : tint; B.box('solid', W / n, 0.05, 1.3, x, 3.1, 0.65, c); B.box('solid', W / n, 0.26, 0.04, x, 2.87, 1.3, c); } }
function hanging(B, lx, uv) { B.box('solid', 0.06, 0.06, 0.9, lx, 7.05, 0.45, '#3b3f42'); B.box('solid', 0.16, 2.9, 0.78, lx, 4.75, 0.85, '#2b2b2b'); for (const s of [-1, 1]) B.quad('signs', 0.72, 2.8, lx + s * 0.09, 4.8, 0.85, { ry: (s * Math.PI) / 2, uv }); }
const LAMP = new THREE.SphereGeometry(0.27, 10, 7);
function lantern(B, lx, y) { B.add('glow', LAMP, { x: lx, y: y - 0.35, z: 0.95, s: [1, 0.85, 1], color: '#e2352b' }); B.box('solid', 0.05, 0.3, 0.05, lx, y - 0.9, 0.95, '#e8c05a'); B.box('solid', 0.03, 0.25, 0.03, lx, y - 0.13, 0.95, '#3a2a22'); }
