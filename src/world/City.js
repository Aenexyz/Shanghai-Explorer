import * as THREE from 'three';
import { isModelled } from './bund3d.js';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { CollisionWorld } from '../core/collision.js';
import { seeded, clamp, smoothstep } from '../core/math.js';
import { pools, surface } from './surface.js';
import { unpack, nearBuilding, farBuilding } from './polyBuildings.js';
import { deckHeight } from './chenyi.js';
import { addLandmarks } from './landmarks3d.js';
import { addAirport } from './airport3d.js';
import { addDecks, addMetroDoors } from './structures.js';
import * as P from './props.js';

const KERB = 0.15, vec = (ring) => { const o = []; for (let i = 0; i < ring.length; i += 2) o.push(new THREE.Vector2(ring[i] / 10, ring[i + 1] / 10)); return o; };

/**
 * The real city, streamed in 128 m chunks. Each chunk has a cheap far version and a detailed near
 * version. Only chunks around the player exist, and they are built a few milliseconds at a time.
 */
export class City {
  constructor(scene, district, id, lib) {
    const data = district.data; this.scene = scene; this.district = district; this.id = id; this.data = data; this.lib = lib; this.size = data.meta.chunk; this.root = new THREE.Group(); scene.add(this.root); this.collision = new CollisionWorld(); this.sets = []; this.raster = new Map(); this.queue = []; this.job = null;
    this.chunks = new Map(); for (const [key, d] of Object.entries(data.chunks)) { const [i, j] = key.split(',').map(Number); this.chunks.set(key, { key, i, j, d, x: (i + 0.5) * this.size, z: (j + 0.5) * this.size, buildings: (d.b ?? []).map(unpack), near: null, far: null }); }
    for (const { d } of this.chunks.values()) for (const k of ['t', 'p']) if (d[k]) d[k] = d[k].filter(([x, z]) => !this.onRoad(x / 10, z / 10)); // signals and street plates mapped mid-road
    this.#colliders(); this.#streets(); this.#props(); addDecks(this, data.decks); addMetroDoors(this, district.stations); if (id === 'bund') addLandmarks(this.root, lib, this); else addAirport(this.root, lib, this);
  }

  #colliders() {
    const c = this.collision;
    const wall = (pts, r, h) => { for (let i = 0; i + 3 < pts.length; i += 2) c.addWall(pts[i] / 10, pts[i + 1] / 10, pts[i + 2] / 10, pts[i + 3] / 10, r, { h }); };
    for (const k of this.chunks.values()) {
      for (const b of k.buildings) c.addPolygon(b.ring, { h: b.h });
      for (const p of [...(k.d.w ?? []), ...(k.d.o ?? [])]) if (p.length === 1) c.addPolygon(p[0].map((v) => v / 10), { h: 0.5 }); else this.#ringWater(p);
      for (const [pts] of [...(k.d.f ?? []), ...(k.d.e ?? [])]) wall(pts, 0.2, 1); for (const [pts] of [...(k.d.x ?? []), ...(k.d.y ?? []), ...(k.d.n ?? [])]) wall(pts, 0.15, 2.3);
      for (const [x, z] of k.d.t ?? []) c.addCircle(x / 10, z / 10, 0.16); for (const [x, z] of k.d.p ?? []) c.addCircle(x / 10, z / 10, 0.1);
    }
    const [x0, z0, x1, z1] = this.data.meta.play; for (const [a, b, d, e] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) c.addWall(a, b, d, e, 0.4, { h: 2.3 });
  }
  // Water with an island: its edges are walled, and the middle is caught by triangles
  #ringWater(p) { const o = vec(p[0]), h = p.slice(1).map(vec), all = o.concat(...h); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o, h)) this.collision.addPolygon([all[a].x, all[a].y, all[b].x, all[b].y, all[c].x, all[c].y], { h: 0.5 }); }

  /** Street centre lines in a coarse grid, for "which street am I on". */
  #streets() {
    this.segments = new Map(); const S = 64;
    this.data.streets.forEach(([zh, kind, w, pts]) => { if (!zh) return; for (let i = 0; i + 3 < pts.length; i += 2) { const s = [pts[i] / 10, pts[i + 1] / 10, pts[i + 2] / 10, pts[i + 3] / 10, zh, kind, w / 20]; for (let a = Math.floor(Math.min(s[0], s[2]) / S) - 1; a <= Math.floor(Math.max(s[0], s[2]) / S) + 1; a++) for (let b = Math.floor(Math.min(s[1], s[3]) / S) - 1; b <= Math.floor(Math.max(s[1], s[3]) / S) + 1; b++) { const k = a + ',' + b; if (!this.segments.has(k)) this.segments.set(k, []); this.segments.get(k).push(s); } } });
  }
  locate(x, z) {
    for (const q of this.district.zones) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return { ...q, kind: 'place' }; if (this.id === 'bund' && x > 80 && x < 200 && z > -330 && z < 480 && this.collision && this.#east(x, z)) return { zh: '外滩', en: 'The Bund', kind: 'place' };
    let best = null, bd = 60; for (const s of this.segments.get(Math.floor(x / 64) + ',' + Math.floor(z / 64)) ?? []) { const ex = s[2] - s[0], ez = s[3] - s[1], t = clamp(((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.max(0, Math.hypot(s[0] + ex * t - x, s[1] + ez * t - z) - s[6]); if (d < bd) { bd = d; best = s; } }
    if (!best) return this.district.fallback; return { zh: best[4], en: this.data.names[best[4]] || best[4], kind: Math.abs(best[2] - best[0]) > Math.abs(best[3] - best[1]) ? 'ew' : 'ns' };
  }
  #east(x, z) { for (const s of this.segments.get(Math.floor(x / 64) + ',' + Math.floor(z / 64)) ?? []) if (s[4].startsWith('中山东') && x < Math.max(s[0], s[2]) + 14) return false; return true; }

  /** Kerb height from a small per-chunk picture of the carriageway, smoothed so wheels roll over kerbs. */
  heightAt(x, z) { return this.#kerb(x, z) + (this.id === 'bund' ? deckHeight(x, z) : 0); }
  #kerb(x, z) {
    const S = this.size, i = Math.floor(x / S), j = Math.floor(z / S), key = i + ',' + j; let r = this.raster.get(key);
    if (!r) { const k = this.chunks.get(key); if (!k) return KERB; const N = 192, c = (this.rc ??= Object.assign(document.createElement('canvas'), { width: N, height: N })), g = (this.rg ??= c.getContext('2d', { willReadFrequently: true })); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.scale(N / S, N / S); g.translate(-i * S, -j * S); g.fillStyle = '#fff'; for (const p of k.d.r ?? []) { g.beginPath(); for (const q of p) { for (let a = 0; a < q.length; a += 2) g[a ? 'lineTo' : 'moveTo'](q[a] / 10, q[a + 1] / 10); g.closePath(); } g.fill('evenodd'); }
      const d = g.getImageData(0, 0, N, N).data; r = new Uint8Array(N * N); for (let a = 0; a < r.length; a++) r[a] = d[a * 4]; if (this.raster.size > 40) this.raster.delete(this.raster.keys().next().value); this.raster.set(key, r); }
    const N = 192, u = clamp((x / S - i) * N - 0.5, 0, N - 1.001), v = clamp((z / S - j) * N - 0.5, 0, N - 1.001), a = u | 0, b = v | 0, fu = u - a, fv = v - b, q = (m, n) => r[n * N + m]; return KERB * (1 - ((q(a, b) * (1 - fu) + q(a + 1, b) * fu) * (1 - fv) + (q(a, b + 1) * (1 - fu) + q(a + 1, b + 1) * fu) * fv) / 255);
  }

  /** Closest clear standing spot to a map position. */
  freeSpot(x, z, r = 0.6) { for (let d = 0; d < 30; d += 0.8) for (let a = 0; a < 6.28; a += d ? Math.max(0.15, 1 / d) : 7) { const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (this.collision.isFree(px, pz, r)) return { x: px, z: pz }; } return { x, z }; }

  /** Free everything when the player leaves by metro. Shared materials stay. */
  dispose() { this.queue = []; this.job = null; this.root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.scene.remove(this.root); }

  // ------------------------------------------------------------------ streaming
  configure(q) { this.q = q; }

  /** Decide what should exist around the player. */
  plan(x, z) {
    for (const [g, gx, gz, r] of this.sets) g.visible = Math.hypot(gx - x, gz - z) < r; // modelled landmarks
    const { near, far } = this.q, h = this.size / 2, want = [];
    for (const c of this.chunks.values()) {
      const d = Math.hypot(Math.max(Math.abs(c.x - x) - h, 0), Math.max(Math.abs(c.z - z) - h, 0)); c.dist = d;
      if (c.near && d > near + 70) this.#drop(c, 'near'); if (c.far && d > far + 160) this.#drop(c, 'far');
      if (d < near && !c.near) want.push([d, c, 'near']); if (d < far && !c.far) want.push([d + (d < near ? 40 : 60), c, 'far']);
      this.#show(c);
    }
    this.queue = want.sort((a, b) => a[0] - b[0]); if (this.job && !this.queue.some((q) => q[1] === this.job.c && q[2] === this.job.kind)) this.job = null;
  }
  #show(c) { const detailed = c.near && c.dist < this.q.near + 35; if (c.near) c.near.visible = detailed; if (c.far) c.far.visible = !detailed; }
  #drop(c, kind) { c[kind].traverse((o) => o.geometry?.dispose()); this.root.remove(c[kind]); c[kind] = null; }

  /** Spend up to `ms` milliseconds on construction. Returns the number of chunks still waiting. */
  work(ms) {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      if (!this.job) { const q = this.queue.shift(); if (!q) return 0; const [, c, kind] = q; if (c[kind]) continue; this.job = { c, kind, gen: this.#build(c, kind) }; }
      const { value, done } = this.job.gen.next(); if (done) { const { c, kind } = this.job; c[kind] = value; this.root.add(value); this.#show(c); this.job = null; }
    }
    return this.queue.length + 1;
  }

  *#build(c, kind) {
    const near = kind === 'near', B = new GeometryBucket(this.lib.lib), g = new THREE.Group(), { d } = c; g.name = `${kind}-${c.key}`; g.matrixAutoUpdate = false; B.setFrame();
    const area = (key, mat, y, scale, tint) => { for (const p of d[key] ?? []) B.flat(mat, vec(p[0]), p.slice(1).map(vec), y, scale, tint); };
    area('r', 'asphalt', 0, 9); area('l', 'paving', KERB, 4); area('g', 'granite', KERB, 5); area('s', 'asphalt', KERB, 9, '#e4e2dc'); area('v', 'grass', KERB, 6); area('h', 'earth', KERB, 8); area('a', 'concrete', KERB, 12); yield;
    area('w', 'water', -1.15, 18); area('o', 'water', -0.3, 9);
    const edge = (list, depth, color) => { for (const [p] of list ?? []) for (let i = 0; i + 3 < p.length; i += 2) { const a = [p[i] / 10, p[i + 1] / 10], b = [p[i + 2] / 10, p[i + 3] / 10]; B.face('solid', [a[0], depth, a[1]], [b[0], depth, b[1]], [b[0], KERB, b[1]], [a[0], KERB, a[1]], color); B.face('solid', [b[0], depth, b[1]], [a[0], depth, a[1]], [a[0], KERB, a[1]], [b[0], KERB, b[1]], color); } };
    edge(d.f, -1.4, '#8d867a'); edge(d.e, -0.5, '#a39b8c'); yield;
    let n = 0; for (const b of c.buildings) { if (isModelled(b)) continue; if (near) nearBuilding(B, b, this.lib.signUV); else farBuilding(B, b); if (near || ++n % 8 === 0) yield; }
    if (near) { this.#street(B, d, c); yield; }
    B.build(this.lib.mats, g, { cast: true }); return g;
  }

  /** Kerbs, markings, crossings, signals, signs, railings and fences of one chunk. */
  #street(B, d, c) {
    const along = (p, fn) => { for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i] / 10, az = p[i + 1] / 10, bx = p[i + 2] / 10, bz = p[i + 3] / 10, L = Math.hypot(bx - ax, bz - az); if (L > 0.05) fn(ax, az, bx, bz, L); } };
    for (const [p] of d.k ?? []) along(p, (ax, az, bx, bz, L) => { const nx = (-(bz - az) / L) * 0.15, nz = ((bx - ax) / L) * 0.15, q = (x, y, z) => [x, y, z], y = KERB + 0.012; B.face('solid', q(ax - nx, y, az - nz), q(ax + nx, y, az + nz), q(bx + nx, y, bz + nz), q(bx - nx, y, bz - nz), '#d5d0c6'); for (const s of [-1, 1]) { const a = q(ax + nx * s, 0, az + nz * s), b = q(bx + nx * s, 0, bz + nz * s), t = q(bx + nx * s, y, bz + nz * s), u = q(ax + nx * s, y, az + nz * s); if (s > 0) B.face('solid', a, b, t, u, '#bdb7ab'); else B.face('solid', b, a, u, t, '#bdb7ab'); } });
    // Painted lines follow the real centre lines
    const line = (p, off, w, color, dash = 0, gap = 0) => { let run = 0; along(p, (ax, az, bx, bz, L) => { const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux; let s = 0; while (s < L) { let e = L; if (dash) { const m = run % (dash + gap); if (m < dash - 1e-3) e = Math.min(L, s + dash - m); else { const k = Math.min(L - s, Math.max(1e-3, dash + gap - m)); s += k; run += k; continue; } } const a = off - w / 2, b = off + w / 2, y = 0.022, P0 = [ax + ux * s + nx * a, y, az + uz * s + nz * a], P1 = [ax + ux * s + nx * b, y, az + uz * s + nz * b], P2 = [ax + ux * e + nx * b, y, az + uz * e + nz * b], P3 = [ax + ux * e + nx * a, y, az + uz * e + nz * a]; B.face('solid', P0, P1, P2, P3, color); run += e - s; s = e; } }); };
    const W = '#f4f4ef', Y = '#f2c230';
    for (const [p, w10, lanes, one, main] of d.m ?? []) { const w = w10 / 10; if (one) { for (let k = 1; k < lanes; k++) line(p, -w / 2 + (k * w) / lanes, 0.13, W, 2.6, 3.4); } else { if (main) { line(p, -0.13, 0.1, Y); line(p, 0.13, 0.1, Y); } else line(p, 0, 0.12, Y, 2.4, 2.6); for (let k = 2; k < lanes; k += 2) for (const s of [-1, 1]) line(p, (s * k * w) / (2 * lanes) , 0.12, W, 2.6, 3.4); } }
    for (const [x, z, a, w10] of d.z ?? []) { const w = w10 / 10; B.setFrame(x / 10, 0, z / 10, a); for (let o = -w / 2 + 0.45; o < w / 2 - 0.2; o += 0.95) B.face('solid', ...[[o - 0.24, 1.6], [o + 0.24, 1.6], [o + 0.24, -1.6], [o - 0.24, -1.6]].map(([lx, lz]) => [x / 10 + lx * Math.cos(a) + lz * Math.sin(a), 0.03, z / 10 - lx * Math.sin(a) + lz * Math.cos(a)]), W); }
    for (const [x, z, a] of d.t ?? []) P.addTrafficLight(B, x / 10, z / 10, a);
    for (const [x, z, n1, a1, n2, a2] of d.p ?? []) P.addStreetPlate(B, x / 10, z / 10, [[n1, a1], [n2, a2]].map(([n, a]) => [n + (Math.abs(Math.sin(a)) > 0.7 ? 0 : 1), a - Math.PI / 2]).filter(([k]) => this.lib.plateUV[k]), this.lib.plateUV);
    for (const [p] of [...(d.x ?? []), ...(d.y ?? [])]) along(p, (ax, az, bx, bz) => P.addHoarding(B, ax, az, bx, bz, this.lib.signUV));
    for (const [p] of d.n ?? []) along(p, (ax, az, bx, bz) => P.addFence(B, ax, az, bx, bz));
    for (const [p] of d.f ?? []) along(p, (ax, az, bx, bz, L) => { B.setFrame((ax + bx) / 2, KERB, (az + bz) / 2, -Math.atan2(bz - az, bx - ax)); B.box('solid', L + 0.1, 0.32, 0.42, 0, 0, 0, '#cfc8ba'); B.box('metal', L, 0.07, 0.09, 0, 1.08, 0, '#8e979b'); B.box('metal', L, 0.04, 0.05, 0, 0.7, 0, '#8e979b'); const n = Math.max(1, Math.round(L / 2.2)); for (let i = 0; i < n; i++) B.box('solid', 0.16, 1.1, 0.16, ((i + 0.5) / n - 0.5) * L, 0, 0, '#dcd6c9'); });
    for (const [p] of d.e ?? []) along(p, (ax, az, bx, bz, L) => { B.setFrame((ax + bx) / 2, KERB, (az + bz) / 2, -Math.atan2(bz - az, bx - ax)); B.box('solid', L + 0.1, 0.45, 0.3, 0, 0, 0, '#c4bcab'); });
    this.data.hotels.forEach(([x, z, , , a], i) => { if (Math.floor(x / 10 / this.size) !== c.i || Math.floor(z / 10 / this.size) !== c.j) return; B.setFrame(x / 10 - Math.sin(a) * 1.3, KERB, z / 10 - Math.cos(a) * 1.3, a); B.box('solid', 4.7, 1.06, 0.18, 0, 4.42, 0, '#3c0c14'); B.quad('hotels', 4.6, 0.95, 0, 4.48, 0.1, { uv: this.lib.hotelUV[this.id][i] }); });
    for (const f of this.furniture.get(c.key) ?? []) { if (f.kind === 0) P.addBench(B, f.x, f.z, f.a); else if (f.kind === 1) P.addBin(B, f.x, f.z, f.a); else P.addPlanter(B, f.x, f.z, f.a, seeded(Math.floor(f.x * 7 + f.z))); }
  }

  /** Is this point on the carriageway? Exact, from the mapped road shapes. */
  onRoad(x, z) {
    const k = this.chunks.get(Math.floor(x / this.size) + ',' + Math.floor(z / this.size)), X = x * 10, Z = z * 10;
    for (const p of k?.d.r ?? []) { let odd = false; for (const q of p) for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > Z !== q[j + 1] > Z && X < ((q[j] - q[i]) * (Z - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) odd = !odd; if (odd) return true; }
    return false;
  }
  /** Too close to a junction that people walk and ride through? */
  #onPath(x, z) { const p = this.data.graph.p; for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i] / 10 - x) < 1.8 && Math.abs(p[i + 1] / 10 - z) < 1.8) return true; return false; }
  /** A place beside a lamp where something `w` by `d` metres stands wholly on the pavement and clear of everything solid. */
  #beside(x, z, a, w, d) {
    const ax = Math.cos(a), az = -Math.sin(a), nx = Math.sin(a), nz = Math.cos(a), W = w / 2 + 0.2, D = d / 2 + 0.25;
    for (const along of [3.4, -3.4, 4.6, -4.6, 6, -6]) for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]) {
      const px = x + ax * along + nx * off, pz = z + az * along + nz * off; let ok = true;
      for (let i = -2; i <= 2 && ok; i++) for (let j = -1; j <= 1 && ok; j++) { const qx = px + (ax * W * i) / 2 + nx * D * j, qz = pz + (az * W * i) / 2 + nz * D * j; ok = this.collision.isFree(qx, qz, 0.25) && !this.onRoad(qx, qz); }
      if (ok && !this.#onPath(px, pz)) return [px, pz];
    }
    return null;
  }

  /** Trees, lamps and share bikes are instanced across the whole city. */
  #props() {
    const { trees, lamps } = this.data, up = new THREE.Vector3(0, 1, 0), T = [[], [], []], Ls = [], Bk = [], c = this.collision; this.furniture = new Map();
    for (let i = 0; i < trees.length; i += 2) { const x = trees[i] / 10, z = trees[i + 1] / 10; if (this.onRoad(x, z) || (this.id === 'bund' && (Math.hypot(x + 1064, z - 168) < 38 || (x > 28 && x < 75 && z > -238 && z < -176)))) continue; /* open views by the old department stores and at Chen Yi Square */ const r = seeded(i * 13 + 7), s = 0.8 + r() * 0.35; T[(i / 2) % 3].push({ matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, KERB, z), new THREE.Quaternion().setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s, s * (0.9 + r() * 0.25), s)) }); c.addCircle(x, z, 0.26); }
    const colors = ['#f5b921', '#2f8fd6', '#45b36b'].map((k) => new THREE.Color(k));
    for (let i = 0; i < lamps.length; i += 3) {
      const x = lamps[i] / 10, z = lamps[i + 1] / 10, a = lamps[i + 2] / 100, r = seeded(i + 3), roll = r(), ax = Math.cos(a), az = -Math.sin(a); if (this.onRoad(x, z)) continue; Ls.push({ matrix: new THREE.Matrix4().makeRotationY(a).setPosition(x, KERB, z) }); c.addCircle(x, z, 0.17);
      if (roll > 0.62) continue; const rack = roll < 0.22, spot = this.#beside(x, z, a, ...(rack ? [3.3, 1.9] : [1.9, 0.7])); if (!spot) continue; const [fx, fz] = spot;
      if (rack) { const k = colors[Math.floor(r() * 3)]; for (let n = -2; n <= 1; n++) Bk.push({ matrix: new THREE.Matrix4().makeRotationY(a + 0.25).setPosition(fx + ax * (n + 0.5) * 0.7, KERB, fz + az * (n + 0.5) * 0.7), color: k }); c.addBox(fx, fz, 2.9, 1.5, { rot: a, h: 1 }); continue; }
      const kind = roll < 0.36 ? 0 : roll < 0.48 ? 1 : 2, key = Math.floor(fx / this.size) + ',' + Math.floor(fz / this.size); if (!this.furniture.has(key)) this.furniture.set(key, []); this.furniture.get(key).push({ x: fx, z: fz, a: a + Math.PI, kind }); c.addBox(fx, fz, kind === 1 ? 1.1 : 1.9, 0.65, { rot: a, h: 1 });
    }
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2), this.lib.mats.pool, Math.max(1, Ls.length)); Ls.forEach((l, i) => pool.setMatrixAt(i, new THREE.Matrix4().makeTranslation(l.matrix.elements[12], KERB + 0.02, l.matrix.elements[14]))); pool.count = Ls.length; pool.frustumCulled = false; pool.renderOrder = 2; this.pool = pool; this.root.add(pool);
    const { mats } = this.lib; this.lods = { trees: T.map((list, k) => new P.InstancedLOD(this.root, P.treeGeometry(1, k + 3), P.treeGeometry(0, k), mats.foliage, list)), lamps: new P.InstancedLOD(this.root, P.lampGeometry(), null, mats.lamp, Ls), bikes: new P.InstancedLOD(this.root, P.shareBikeGeometry(), null, mats.prop, Bk) };
  }
  /** Hand the nearest street lamps to the surface shader, and let the painted pools take over beyond them. */
  lampsNear(x, z) {
    if (!this.lampList || Math.hypot(this.lampAt[0] - x, this.lampAt[1] - z) > 12) { this.lampAt = [x, z]; this.lampList = this.lods.lamps.items.map(({ matrix: { elements: e } }) => [e[12], e[14]]).filter(([a, b]) => Math.hypot(a - x, b - z) < 80); }
    const list = this.lampList.map(([a, b]) => [Math.hypot(a - x, b - z), a, b]).sort((p, q) => p[0] - q[0]), R = Math.max(14, Math.min(50, list[8]?.[0] ?? 50)); pools.centre.value.set(x, 0, z); pools.range.value = R;
    surface.lamps.value.forEach((v, i) => { const l = list[i]; if (!l) v.w = 0; else v.set(l[1], KERB + 5.5, l[2], 1 - smoothstep(R * 0.7, R, l[0])); });
  }
  updateProps(x, z) { const q = this.q; this.lods.trees.forEach((t) => t.update(x, z, q.treeNear, q.propDistance)); this.lods.lamps.update(x, z, 0, q.propDistance * 0.7); this.lods.bikes.update(x, z, 0, q.propDistance * 0.35); }
}
