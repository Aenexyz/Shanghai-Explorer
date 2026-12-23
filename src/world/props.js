import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { seeded } from '../core/math.js';

const leafy = ['#98a672', '#879a66', '#a3ab78', '#798c5e'];

/** A cloud of leaf sprays, shaded as one rounded mass. */
export function spray(B, name, [x, y, z], r, n, size, rnd, squash = 0.86, colors = leafy) {
  for (let k = 0; k < n; k++) {
    const u = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - u * u), d = r * (0.55 + 0.5 * Math.cbrt(rnd())), nx = q * Math.cos(a), nz = q * Math.sin(a), g = new THREE.PlaneGeometry(size, size), tile = 1 + Math.floor(rnd() * 3), N = g.attributes.normal, U = g.attributes.uv, P = g.attributes.position;
    g.rotateZ(rnd() * 6.283); g.rotateX((rnd() - 0.5) * 2.2); g.rotateY(a + (rnd() - 0.5) * 1.6); for (let i = 0; i < 4; i++) { U.setXY(i, (tile % 2) * 0.5 + 0.004 + U.getX(i) * 0.492, (tile > 1) * 0.5 + 0.004 + U.getY(i) * 0.492); const vx = nx * d + P.getX(i), vy = u * d * squash + P.getY(i) + 0.35 * r, vz = nz * d + P.getZ(i), l = Math.hypot(vx, vy, vz) || 1; N.setXYZ(i, vx / l, vy / l, vz / l); }
    const shade = 0.5 + 0.5 * Math.min(1, (d / r) * (0.62 + 0.45 * u)); B.add(name, g, { x: x + nx * d, y: y + u * d * squash, z: z + nz * d, color: new THREE.Color(colors[k % colors.length]).multiplyScalar(Math.max(0.42, shade)) });
  }
}
/** Bark uses the plain corner of the leaf picture. */
const bark = (B, name, a, b, r0, r1, color, seg) => { const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const U = g.attributes.uv, rep = Math.min(1, d.length() / 1.5); for (let i = 0; i < U.count; i++) U.setXY(i, 0.01 + U.getX(i) * 0.48, 0.01 + U.getY(i) * 0.48 * rep); const m = va.addScaledVector(d, 0.5); B.add(name, g, { x: m.x, y: m.y, z: m.z, color }); };

/** London plane, the tree that shades most old Shanghai streets. */
export function treeGeometry(detail = 1, seed = 3) {
  const B = new GeometryBucket(), rnd = seeded(seed), T = '#c0b9a8', seg = detail ? 9 : 5; bark(B, 't', [0, 0, 0], [0.05, 1.7, 0.03], 0.24, 0.18, '#c4bfb0', seg); bark(B, 't', [0.05, 1.6, 0.03], [0, 3.5, 0], 0.18, 0.15, '#cbc6b8', seg);
  const tips = []; for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd() * 0.6, l = 1.3 + rnd() * 0.8, p = [Math.cos(a) * l, 4.7 + rnd() * 0.9, Math.sin(a) * l]; tips.push(p); bark(B, 't', [0, 3.2, 0], p, 0.12, 0.05, T, detail ? 6 : 4); if (detail) bark(B, 't', p, [p[0] * 1.5, p[1] + 1.1, p[2] * 1.5], 0.05, 0.02, T, 4); }
  const crowns = [...tips.map((p) => [p[0] * 1.1, p[1] + 0.55, p[2] * 1.1]), [0, 6.6, 0]]; for (const c of crowns) spray(B, 't', c, 1.45, detail ? 17 : 5, detail ? 1.25 : 2.3, rnd); return B.toGeometry();
}

export function lampGeometry() {
  const B = new GeometryBucket(), c = '#2f4a45';
  B.cyl('m', 0.13, 0.19, 0.7, 0, 0, 0, c); B.cyl('m', 0.055, 0.085, 5.2, 0, 0.7, 0, c, { seg: 8 }); B.ball('m', 0.11, 0, 5.95, 0, c, { seg: 8, rows: 6 });
  for (const s of [-1, 1]) { B.tube('m', 0.035, [0, 5.4, 0], [0, 5.75, s * 0.85], c, 6); B.ball('m', 0.23, 0, 5.5, s * 0.85, '#fff4d6', { seg: 12, rows: 8 }); B.cyl('m', 0.05, 0.2, 0.16, 0, 5.68, s * 0.85, c); }
  return B.toGeometry();
}

/** Lightweight parked share bike (the rideable one is modelled in full in Bicycle.js). */
export function shareBikeGeometry() {
  const B = new GeometryBucket(), k = '#fff';
  for (const z of [-0.52, 0.52]) { B.add('m', new THREE.TorusGeometry(0.31, 0.03, 5, 18), { y: 0.34, z, ry: Math.PI / 2, color: '#26282a' }); B.cyl('m', 0.05, 0.05, 0.12, 0, 0.28, z, '#8b9194', { seg: 6 }); B.box('m', 0.09, 0.03, 0.42, 0, 0.67, z, k); }
  const t = (a, b, r = 0.028, col = k) => B.tube('m', r, a, b, col, 6);
  t([0, 0.34, -0.52], [0, 0.32, -0.06]); t([0, 0.32, -0.06], [0, 0.86, -0.2]); t([0, 0.36, -0.04], [0, 0.78, 0.36], 0.04); t([0, 0.34, 0.52], [0, 1.02, 0.34]); t([-0.27, 1.05, 0.28], [0.27, 1.05, 0.28], 0.02, '#333');
  B.box('m', 0.16, 0.06, 0.25, 0, 0.88, -0.22, '#2a2a2a'); B.box('m', 0.32, 0.2, 0.24, 0, 0.82, 0.56, '#6d7375'); t([0.03, 0.3, -0.1], [0.24, 0.02, -0.16], 0.015, '#555');
  return B.toGeometry();
}

export function addBench(B, x, z, heading, y = 0.15) {
  B.setFrame(x, y, z, heading);
  for (let i = 0; i < 4; i++) B.box('solid', 1.7, 0.05, 0.1, 0, 0.44, -0.18 + i * 0.13, '#a8713f');
  for (let i = 0; i < 3; i++) B.box('solid', 1.7, 0.1, 0.04, 0, 0.58 + i * 0.13, -0.28, '#a8713f');
  for (const s of [-0.7, 0.7]) { B.box('metal', 0.07, 0.44, 0.45, s, 0, 0, '#2f4a45'); B.box('metal', 0.07, 0.5, 0.06, s, 0.44, -0.31, '#2f4a45'); }
}
export function addBin(B, x, z, heading) {
  B.setFrame(x, 0.15, z, heading);
  for (const [s, c] of [[-0.27, '#2f7fc1'], [0.27, '#4a4e52']]) { B.box('solid', 0.48, 0.9, 0.42, s, 0.06, 0, c); B.box('solid', 0.52, 0.08, 0.46, s, 0.96, 0, '#e2e4e2'); B.box('solid', 0.3, 0.1, 0.02, s, 0.72, 0.21, '#15181a'); }
}
export function addPlanter(B, x, z, heading, rnd) {
  B.setFrame(x, 0.15, z, heading);
  B.box('solid', 2, 0.5, 0.7, 0, 0, 0, '#b9ab97', { fade: 0.8 }); B.box('solid', 1.84, 0.05, 0.54, 0, 0.48, 0, '#5c4433');
  for (let i = 0; i < 7; i++) { const px = -0.78 + i * 0.26; spray(B, 'foliage', [px, 0.6, (rnd() - 0.5) * 0.2], 0.24, 9, 0.34, rnd); B.ball('solid', 0.07, px + 0.06, 0.86, (rnd() - 0.5) * 0.3, ['#f06b7d', '#ffd24f', '#ffffff'][i % 3], { seg: 6, rows: 4 }); }
}
export function addTrafficLight(B, x, z, heading) {
  B.setFrame(x, 0.15, z, heading);
  B.cyl('metal', 0.08, 0.11, 5.6, 0, 0, 0, '#5c656a', { seg: 8 }); B.tube('metal', 0.06, [0, 5.4, 0], [-3.2, 5.6, 0], '#5c656a');
  const head = (hx, hy) => { B.box('solid', 0.36, 1.05, 0.26, hx, hy, 0.1, '#1d2124'); ['#5a1f1b', '#5b4a17', '#35d07f'].forEach((c, i) => { B.cyl('glow', 0.12, 0.12, 0.04, hx, hy + 0.82 - i * 0.32, 0.24, c, { rx: Math.PI / 2, seg: 12 }); }); };
  head(-3, 4.95); head(0.02, 2.5);
}
export function addStreetPlate(B, x, z, plates, plateUV) {
  B.setFrame(x, 0.15, z, 0);
  B.cyl('metal', 0.045, 0.06, 3.3, 0, 0, 0, '#aeb6ba', { seg: 8 });
  plates.forEach(([id, ry], i) => { const y = 2.75 - i * 0.62, c = Math.cos(ry), s = Math.sin(ry); B.box('metal', 1.62, 0.56, 0.05, 0.86 * c, y, -0.86 * s, '#dfe5e8', { ry });
    for (const k of [0, 1]) { const o = k ? -0.032 : 0.032; B.quad('plates', 1.56, 0.52, 0.86 * c + o * s, y + 0.02, -0.86 * s + o * c, { ry: ry + k * Math.PI, uv: plateUV[id] }); } });
}
/** Airside security fence. */
export function addFence(B, ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az); if (L < 0.3) return; B.setFrame((ax + bx) / 2, 0.15, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
  for (const y of [0.1, 0.8, 1.5, 2.2]) B.box('metal', L, 0.05, 0.05, 0, y, 0, '#a7b0b4'); const n = Math.max(1, Math.round(L / 3)); for (let i = 0; i <= n; i++) B.box('metal', 0.09, 2.5, 0.09, (i / n - 0.5) * L, 0, 0, '#8d979c'); const m = Math.max(1, Math.round(L / 0.5)); if (L < 90) for (let i = 0; i < m; i++) B.box('metal', 0.02, 2.1, 0.02, ((i + 0.5) / m - 0.5) * L, 0.1, 0, '#bcc4c7');
}
/** Blue construction hoarding along one straight run. */
export function addHoarding(B, ax, az, bx, bz, signUV) {
  const L = Math.hypot(bx - ax, bz - az); if (L < 0.2) return; B.setFrame((ax + bx) / 2, 0.1, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
  B.box('solid', L, 0.4, 0.3, 0, 0, 0, '#d9d6cd'); B.box('solid', L, 1.9, 0.08, 0, 0.4, 0, '#2f7fa8'); B.box('solid', L, 0.1, 0.16, 0, 2.3, 0, '#eef2f3'); for (let x = -L / 2; x <= L / 2; x += 3) B.box('solid', 0.1, 1.9, 0.14, x, 0.4, 0, '#25688b');
  if (L > 8) for (const s of [0, 1]) B.quad('signs', 3.2, 0.77, 0, 1.1, s ? -0.06 : 0.06, { ry: s * Math.PI, uv: signUV.closed });
}
/**
 * Instanced props with two levels of detail. Instances are re-sorted into near and far
 * meshes as the player moves, and dropped completely beyond `maxDistance`.
 */
export class InstancedLOD {
  constructor(parent, near, far, material, items, { shadow = true } = {}) {
    this.items = items;
    const make = (g, cast) => { const m = new THREE.InstancedMesh(g, material, items.length); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = 0; parent.add(m); if (items[0]?.color) m.setColorAt(0, items[0].color); return m; };
    this.near = make(near, shadow); this.far = far && make(far, shadow);
  }
  update(x, z, nearDistance, maxDistance) {
    let a = 0, b = 0;
    for (const it of this.items) {
      const e = it.matrix.elements, d = Math.hypot(e[12] - x, e[14] - z);
      if (d > maxDistance) continue;
      const useNear = !this.far || d < nearDistance, m = useNear ? this.near : this.far, i = useNear ? a++ : b++;
      m.setMatrixAt(i, it.matrix); if (it.color) m.setColorAt(i, it.color);
    }
    this.near.count = a; this.near.instanceMatrix.needsUpdate = true; if (this.near.instanceColor) this.near.instanceColor.needsUpdate = true;
    if (this.far) { this.far.count = b; this.far.instanceMatrix.needsUpdate = true; if (this.far.instanceColor) this.far.instanceColor.needsUpdate = true; }
  }
}
