import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';

/** Elevated roads on piers. They ramp down where the map joins them to a street. */
export function addDecks(city, decks) {
  const B = new GeometryBucket(city.lib.lib), g = new THREE.Group(), c = city.collision; B.setFrame();
  for (const [flat, w10, level, g0, g1] of decks) {
    const src = []; for (let i = 0; i < flat.length; i += 2) src.push([flat[i] / 10, flat[i + 1] / 10]); const pts = [src[0]]; // short, even steps so ramps curve smoothly
    for (let i = 1; i < src.length; i++) { const [a, b] = [src[i - 1], src[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 12)); for (let k = 1; k <= n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
    const D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const total = D.at(-1), top = Math.min(level, 3) * 5.6 + 0.6, ramp = Math.min(130, total * (g0 && g1 ? 0.5 : 1)), ease = (t) => t * t * (3 - 2 * t), w = w10 / 20;
    const H = D.map((d) => { let h = top; if (g0) h = Math.min(h, top * ease(Math.min(1, d / ramp))); if (g1) h = Math.min(h, top * ease(Math.min(1, (total - d) / ramp))); return h + 0.03; });
    const N = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }), at = (i, o, y) => [pts[i][0] + N[i][0] * o, H[i] + y, pts[i][1] + N[i][1] * o]; let next = 14;
    for (let i = 1; i < pts.length; i++) {
      const u = [D[i - 1] / 9, D[i] / 9], k = w / 9; B.face('asphalt', at(i - 1, -w, 0), at(i - 1, w, 0), at(i, w, 0), at(i, -w, 0), '#fff', [-k, u[0], k, u[0], k, u[1], -k, u[1]]);
      B.face('solid', at(i - 1, -0.08, 0.03), at(i - 1, 0.08, 0.03), at(i, 0.08, 0.03), at(i, -0.08, 0.03), '#f4f4ef');
      if (H[i] > 0.3 || H[i - 1] > 0.3) { const T = 1.5; B.face('solid', at(i - 1, w, -T), at(i - 1, -w, -T), at(i, -w, -T), at(i, w, -T), '#8f908c'); for (const s of [-1, 1]) { const o = s * w, a = [at(i - 1, o, -T), at(i, o, -T), at(i, o, 0.95), at(i - 1, o, 0.95)], b = [at(i, o * 0.965, 0), at(i - 1, o * 0.965, 0), at(i - 1, o * 0.965, 0.95), at(i, o * 0.965, 0.95)]; if (s < 0) { B.face('solid', a[1], a[0], a[3], a[2], '#d2d1ca'); B.face('solid', b[1], b[0], b[3], b[2], '#c3c2bb'); } else { B.face('solid', ...a, '#d2d1ca'); B.face('solid', ...b, '#c3c2bb'); } B.face('solid', ...(s > 0 ? [at(i - 1, o, 0.95), at(i, o, 0.95), at(i, o * 0.965, 0.95), at(i - 1, o * 0.965, 0.95)] : [at(i, o, 0.95), at(i - 1, o, 0.95), at(i - 1, o * 0.965, 0.95), at(i, o * 0.965, 0.95)]), '#dddcd5'); } }
      if (Math.min(H[i], H[i - 1]) < 4 && Math.max(H[i], H[i - 1]) > 0.35) { const q = [at(i - 1, -w, 0), at(i - 1, w, 0), at(i, w, 0), at(i, -w, 0)]; c.addPolygon(q.flatMap((p) => [p[0], p[2]]), { h: Math.max(H[i], H[i - 1]) }); }
      if (D[i] > next && H[i] > 4.2) { next = D[i] + 27; const ry = -Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]); for (const s of w > 4.4 ? [-0.5, 0.5] : [0]) { const [x, , z] = at(i, s * w, 0); if (!c.isFree(x, z, 0.9)) continue; B.setFrame(x, 0, z, ry); B.box('solid', 1.5, H[i] - 1.5, 1.5, 0, 0, 0, '#c4c3bc', { fade: 0.75 }); c.addBox(x, z, 1.5, 1.5, { rot: ry, h: H[i] }); } const [x, , z] = at(i, 0, 0); B.setFrame(x, H[i] - 2.4, z, ry); B.box('solid', 1.7, 0.95, w * 1.8, 0, 0, 0, '#c4c3bc'); B.setFrame(); }
    }
  }
  B.build(city.lib.mats, g); city.root.add(g);
}

/** Glass-roofed metro entrances at the mapped station exits. */
export function addMetroDoors(city, stations) {
  const B = new GeometryBucket(city.lib.lib), g = new THREE.Group(), c = city.collision, uv = city.lib.signUV; city.doors = [];
  for (const s of stations) for (const [mx, mz] of s.doors ?? []) {
    // Find open ground close to the mapped exit, trying to face the widest side
    let best = null; for (let d = 0; d < 16 && !best; d += 2) for (let a = 0; a < 6.28 && !best; a += d ? 0.6 : 7) { const x = mx + Math.sin(a) * d, z = mz + Math.cos(a) * d; if (city.heightAt(x, z) < 0.14) continue; for (let k = 0; k < 8; k++) { const ry = (k * Math.PI) / 4, ux = Math.sin(ry), uz = Math.cos(ry); if ([-3, -1, 1, 3].every((o) => c.isFree(x + ux * o, z + uz * o, 1.7) && city.heightAt(x + ux * o, z + uz * o) > 0.14) && c.isFree(x + ux * 6, z + uz * 6, 0.8)) { best = { x, z, ry }; break; } } }
    if (!best || city.doors.some((q) => Math.hypot(q.x - best.x, q.z - best.z) < 11)) continue; const { x, z, ry } = best, ux = Math.sin(ry), uz = Math.cos(ry);
    B.setFrame(x, 0.15, z, ry); const LINE = s.lines[0] === '2' ? '#97d700' : '#c1a7e2';
    for (const k of [-1, 1]) { B.box('solid', 0.3, 0.9, 6.4, k * 1.75, 0, 0, '#d5d8d8', { fade: 0.85 }); B.box('glass', 0.08, 1.7, 6.3, k * 1.75, 0.9, 0, '#a9cbd2'); for (const q of [-3, 0, 3]) B.box('metal', 0.16, 3.1, 0.16, k * 1.75, 0, q, '#6f7b81'); }
    B.box('solid', 3.5, 0.9, 0.3, 0, 0, -3.1, '#d5d8d8'); B.box('glass', 3.4, 1.7, 0.08, 0, 0.9, -3.1, '#a9cbd2'); B.box('metal', 4.3, 0.16, 7.6, 0, 3.05, 0.2, '#e9edee'); B.box('glass', 3.7, 0.1, 6.9, 0, 3.2, 0.2, '#8fb6c0');
    B.box('solid', 3.2, 0.02, 6, 0, 0.012, 0, '#20272c'); for (let k = 0; k < 9; k++) B.box('solid', 3.1, 0.015, 0.42, 0, 0.03, 2.75 - k * 0.62, `hsl(205 8% ${62 - k * 6}%)`); B.box('solid', 0.07, 0.95, 5.6, 0, 0, 0, '#aeb8bc');
    B.box('solid', 4.3, 0.75, 0.16, 0, 3.2, 3.95, '#12324f'); B.quad('signs', 2.9, 0.68, 0, 3.23, 4.04, { uv: uv.metro }); B.box('solid', 4.3, 0.12, 0.18, 0, 3.08, 3.95, LINE);
    B.cyl('metal', 0.08, 0.1, 4.6, 2.6, 0, 3.8, '#8b969b'); B.box('solid', 0.16, 1.2, 1.7, 2.6, 4.1, 3.8, '#12324f'); for (const q of [-1, 1]) B.quad('signs', 1.62, 0.4, 2.6 + q * 0.09, 4.62, 3.8, { ry: (q * Math.PI) / 2, uv: uv.metro }); B.box('solid', 0.18, 0.2, 1.72, 2.6, 4.1, 3.8, LINE);
    const side = (k) => [x + uz * k * 1.75, z - ux * k * 1.75]; for (const k of [-1, 1]) { const [sx, sz] = side(k); c.addBox(sx, sz, 0.35, 6.4, { rot: ry, h: 3 }); } c.addBox(x - ux * 1.2, z - uz * 1.2, 3.4, 4, { rot: ry, h: 3 }); c.addCircle(x + uz * 2.6 + ux * 3.8, z - ux * 2.6 + uz * 3.8, 0.12);
    city.doors.push({ station: s, x: x + ux * 4.6, z: z + uz * 4.6, ry });
  }
  B.build(city.lib.mats, g); city.root.add(g);
}
