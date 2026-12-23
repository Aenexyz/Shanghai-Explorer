import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { Character } from '../entities/Character.js';
import { farBuilding, unpack } from '../world/polyBuildings.js';
import { treeGeometry } from '../world/props.js';
import { lineStrip, stationBoard } from '../world/textures.js';
import { clamp, damp, lerp, seeded } from '../core/math.js';
import metro from '../data/metro.json';

const LINES = { 2: { en: 'Line 2', colour: '#97d700' }, 10: { en: 'Line 10', colour: '#c1a7e2' } };
const CAR = 19.6, SEG = 12, PLATFORM = 44, RAMP = 4.5;
const LOOKS = [
  { JACKET: '#3c6e91', TRIM: '#2f5875', TROUSER: '#2b2f36', HAIR: '#1c1615' }, { JACKET: '#c9c3b8', TRIM: '#a9a294', TROUSER: '#56493f', HAIR: '#6f6a66' }, { JACKET: '#8c3f58', TRIM: '#6d2f43', TROUSER: '#31343c', HAIR: '#3a231b' },
  { JACKET: '#4d7a55', TRIM: '#3c6144', TROUSER: '#8b7a5e', HAIR: '#15110f' }, { JACKET: '#2c2f38', TRIM: '#1f2128', TROUSER: '#3f4656', HAIR: '#2a1d1a' }, { JACKET: '#e2d3b8', TRIM: '#c6b594', TROUSER: '#53637a', HAIR: '#4b2f1f' },
].map((l) => ({ ...l, bag: false, SKIN: '#eebd98' }));

/** Which direct trips can you take from a station? */
export function trips(from, stations) {
  const out = []; for (const to of stations) { if (to === from) continue; for (const line of from.lines) if (to.lines.includes(line)) { const s = metro[line].stops, a = s.findIndex((q) => q[1].startsWith(from.zh)), b = s.findIndex((q) => q[1].startsWith(to.zh)); if (a >= 0 && b >= 0) out.push({ line, from, to, a, b, km: Math.abs(s[a][0] - s[b][0]) / 1000, stops: Math.abs(a - b), name: LINES[line].en, colour: LINES[line].colour }); } } return out;
}

/** The train ride: a carriage that stands still while the real line slides past the windows. */
export class Ride {
  constructor(lib, sky) {
    this.lib = lib; this.sky = sky; const s = (this.scene = new THREE.Scene()); s.environment = sky.scene.environment; s.environmentIntensity = 0.5; s.fog = new THREE.Fog('#c9dbe2', 90, 620); s.background = new THREE.Color('#b9d3de');
    this.hemi = new THREE.HemisphereLight('#ffffff', '#b8b4aa', 2.1); this.sun = new THREE.DirectionalLight('#fff0d8', 1.4); this.sun.position.set(30, 60, 20); s.add(this.hemi, this.sun); this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 900);
    const light = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); this.mats = { ...lib.mats, light, pane: new THREE.MeshStandardMaterial({ color: '#cfe4e8', transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.4, depthWrite: false }) };
    this.lib2 = { mats: this.mats, lib: { ...lib.lib, light: { key: 'light', layer: 0 }, pane: { key: 'pane', layer: 0 } } }; this.#carriage(); this.#outside(); this.yaw = 0; this.pitch = 0.1;
    // Fellow passengers
    const seats = [[1.12, -4.9, -1], [1.12, -4.2, -1], [-1.12, 4.4, 1], [-1.12, 0.6, 1], [1.12, 5.1, -1]]; seats.forEach(([x, z, f], i) => { const c = new Character(s, lib, LOOKS[i]); c.sitPose(i % 2 ? 0.08 : 0); c.root.position.set(x - f * 0.02, 0, z); c.root.rotation.y = (f * Math.PI) / 2; });
    this.stander = new Character(s, lib, LOOKS[5]); this.stander.root.position.set(-0.55, 0, 6.6); this.stander.root.rotation.y = 2.5;
  }

  #carriage() {
    const B = new GeometryBucket(this.lib2.lib), W = 1.42, H = 2.2, L = CAR / 2 - 0.3, wall = '#eef0ee', doors = [-7, -2.35, 2.35, 7], DW = 0.72; B.setFrame(); this.line = '#97d700';
    B.box('solid', W * 2, 0.06, CAR, 0, -0.06, 0, '#8b9296'); B.box('solid', 0.9, 0.004, CAR, 0, 0, 0, '#9da4a7'); B.box('solid', W * 2, 0.06, CAR, 0, H + 0.02, 0, '#f7f8f7'); for (const s of [-1, 1]) { B.box('light', 0.22, 0.03, CAR - 1, s * 0.62, H - 0.01, 0, '#fffdf4'); B.box('solid', 0.34, 0.2, CAR, s * (W - 0.17), H - 0.2, 0, '#e3e7e6'); }
    for (const s of [-1, 1]) {
      const x = s * W; let from = -L - 0.3; for (const d of [...doors, L + 0.3 + DW]) { const a = from, b = d - DW, len = b - a, z = (a + b) / 2; if (len > 0.05) { B.box('solid', 0.08, 0.92, len, x, 0, z, wall); B.box('solid', 0.08, 0.36, len, x, 1.86, z, wall); const end = len < 2.4; const m = end ? 0.35 : 0.22; for (const q of [a + m / 2, b - m / 2]) B.box('solid', 0.08, 0.96, m, x, 0.91, q, wall); if (!end) B.box('solid', 0.08, 0.96, 0.1, x, 0.91, z, '#d9dddc'); B.box('pane', 0.02, 0.96, len - m * 2, x, 0.91, z, '#fff');
          if (!end || len > 1.2) { const sl = Math.min(len - 0.2, 3.2); B.box('solid', 0.46, 0.08, sl, x - s * 0.28, 0.4, z, '#7fb43c'); B.box('solid', 0.07, 0.5, sl, x - s * 0.08, 0.46, z, '#6da030', { rz: s * 0.06 }); B.box('metal', 0.4, 0.34, sl - 0.1, x - s * 0.24, 0.05, z, '#aab2b5'); const n = Math.round(sl / 0.48); for (let i = 1; i < n; i++) B.box('solid', 0.44, 0.012, 0.012, x - s * 0.28, 0.485, z + (i / n - 0.5) * sl, '#5d8a29'); for (const q of [-1, 1]) { B.box('metal', 0.04, 1.7, 0.04, x - s * 0.5, 0.42, z + q * (sl / 2), '#c9d0d3'); B.box('pane', 0.44, 0.8, 0.02, x - s * 0.27, 0.5, z + q * (sl / 2), '#fff'); } } } from = d + DW; }
      for (const d of doors) { for (const q of [-1, 1]) { const z = d + q * DW * 0.5, w = DW; B.box('metal', 0.06, 0.85, w - 0.02, x, 0, z, '#cfd5d7'); B.box('metal', 0.06, 0.3, w - 0.02, x, 1.72, z, '#cfd5d7'); for (const k of [-1, 1]) B.box('metal', 0.06, 0.9, 0.12, x, 0.84, z + k * (w / 2 - 0.07), '#cfd5d7'); B.box('pane', 0.02, 0.9, w - 0.2, x, 0.84, z, '#fff'); } B.box('solid', 0.07, 0.16, DW * 2 + 0.3, x - s * 0.02, 2, d, '#d8dedd'); B.box('solid', 0.02, 0.02, DW * 2, x - s * 0.05, 0.005, d, '#e8c13a'); }
      B.box('metal', 0.03, 0.03, CAR - 1.2, s * 0.86, 1.98, 0, '#d2d8da'); for (let z = -8.4; z < 8.6; z += 0.75) { if (doors.some((d) => Math.abs(d - z) < 0.35)) continue; B.box('solid', 0.03, 0.12, 0.012, s * 0.86, 1.87, z, '#7b878c'); B.add('solid', new THREE.TorusGeometry(0.05, 0.009, 5, 12), { x: s * 0.86, y: 1.81, z, ry: Math.PI / 2, color: '#e7ecea' }); }
    }
    for (const e of [-1, 1]) { for (const s of [-1, 1]) B.box('solid', 0.5, H, 0.12, s * (W - 0.22), 0, e * (CAR / 2 - 0.1), '#dfe4e3'); B.box('solid', W * 2, 0.3, 0.12, 0, H - 0.3, e * (CAR / 2 - 0.1), '#dfe4e3'); }
    const g = new THREE.Group(); B.build(this.mats, g, { cast: false, receive: false }); for (const m of g.children) if (m.name === 'pane') m.renderOrder = 3; this.cars = [-1, 0, 1, 2].map((k) => { const c = g.clone(); c.position.z = k * CAR; this.scene.add(c); return c; });
    // Route diagram over the doors, redrawn for every trip
    this.strip = new THREE.MeshBasicMaterial({ toneMapped: false }); const geo = new THREE.PlaneGeometry(1.9, 0.12); for (const s of [-1, 1]) for (const d of doors) { const m = new THREE.Mesh(geo, this.strip); m.position.set(s * (W - 0.062), 2.08, d); m.rotation.y = (-s * Math.PI) / 2; this.scene.add(m); }
  }

  #outside() {
    const s = this.scene; // Tunnel rings, hidden one by one where the line runs in the open or through a station
    const T = new GeometryBucket(this.lib2.lib); T.setFrame(); T.box('solid', 0.3, 5, SEG, -2.7, -1.2, 0, '#5a5f63'); T.box('solid', 0.3, 5, SEG, 2.7, -1.2, 0, '#5a5f63'); T.box('solid', 5.7, 0.3, SEG, 0, 3.6, 0, '#4b5054'); T.box('solid', 5.7, 0.3, SEG, 0, -1.4, 0, '#3c4043');
    for (const k of [-1, 1]) { T.box('solid', 0.2, 4.9, 0.5, k * 2.5, -1.2, 0, '#6b7175'); for (const y of [0.2, 0.45, 2.6]) T.box('solid', 0.07, 0.07, SEG, k * 2.5, y, 0, ['#23272a', '#8a3a30', '#2f3a44'][Math.round(y) % 3]); T.box('light', 0.08, 0.14, 1.3, k * 2.5, 1.95, 3, '#fff3cf'); T.box('light', 0.06, 0.1, 0.16, k * 2.5, 1, -3, k > 0 ? '#58d08a' : '#6fb6ff'); }
    const seg = new THREE.Group(); T.build(this.mats, seg, { cast: false, receive: false }); this.rings = Array.from({ length: 34 }, () => { const c = seg.clone(); s.add(c); return c; });
    // Open section: viaduct edge, fields, blocks of flats and trees on a repeating strip
    const O = new GeometryBucket(this.lib2.lib), rnd = seeded(12), LEN = (this.LEN = 640); O.setFrame(); O.box('grass', 1400, 0.1, LEN, 0, -9.2, 0, '#fff'); for (const k of [-1, 1]) { O.box('solid', 0.25, 1.15, LEN, k * 5.2, -1.25, 0, '#c8c8c1'); O.box('solid', 4.9, 0.3, LEN, k * 2.6, -1.5, 0, '#9c9d99'); for (let z = -LEN / 2 + 16; z < LEN / 2; z += 32) { O.box('metal', 0.18, 6.4, 0.18, k * 4.9, -1.2, z, '#7f8a90'); O.box('metal', 3.4, 0.12, 0.12, k * 3.3, 4.7, z, '#7f8a90'); } O.box('asphalt', 11, 0.12, LEN, k * 34, -9.1, 0, '#fff'); }
    for (let i = 0; i < 74; i++) { const k = i % 2 ? 1 : -1, far = rnd(), x = k * (62 + far * far * 330), z = (rnd() - 0.5) * (LEN - 40), w = 12 + rnd() * 14, d = 11 + rnd() * 5, h = rnd() < 0.6 ? 16 + rnd() * 6 : 34 + rnd() * 45, st = ['flats', 'flats', 'modern', 'deco', 'glass'][Math.floor(rnd() * (h > 40 ? 5 : 3))], r = [x - w, z - d / 2, x + w, z - d / 2, x + w, z + d / 2, x - w, z + d / 2].map((v) => Math.round(v * 10)), before = O; const b = unpack([r, Math.round(h * 10), st, rnd(), []]); before.setFrame(); const f = before.frame.clone(); farBuilding(shift(before, -9.2), b); before.frame.copy(f); }
    const strip = new THREE.Group(); O.build(this.mats, strip, { cast: false, receive: false }); const tg = treeGeometry(0, 2), n = 190, tr = new THREE.InstancedMesh(tg, this.lib.mats.foliage, n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const k = i % 2 ? 1 : -1, q = 0.8 + rnd() * 0.5; m.makeScale(q, q, q).setPosition(k * (i % 5 ? 12 + rnd() * 14 : 44 + rnd() * 12), -9.2, (rnd() - 0.5) * LEN); tr.setMatrixAt(i, m); } tr.frustumCulled = false; strip.add(tr);
    this.strips = [0, 1].map(() => { const c = strip.clone(); s.add(c); return c; });
    // Station platforms
    const P = new GeometryBucket(this.lib2.lib); P.setFrame(); for (const k of [-1, 1]) { P.box('granite', 7, 0.3, PLATFORM, k * 5.1, -0.32, 0, '#fff'); P.box('solid', 0.12, 0.012, PLATFORM, k * 1.9, -0.01, 0, '#e8c13a'); P.box('solid', 0.3, 4.6, PLATFORM, k * 8.6, -1, 0, '#dfe3df'); P.box('solid', 7, 0.25, PLATFORM, k * 5.1, 3.4, 0, '#f1f2ef'); for (let z = -PLATFORM / 2 + 4; z < PLATFORM / 2; z += 8) { P.box('solid', 0.8, 3.7, 0.8, k * 5.6, -0.02, z, '#cfd6d4'); P.box('light', 5, 0.05, 0.3, k * 5, 3.35, z + 4, '#ffffff'); } P.box('solid', 0.08, 0.35, PLATFORM, k * 1.75, 2.35, 0, '#dfe5e6'); for (let z = -PLATFORM / 2; z <= PLATFORM / 2; z += 2.32) P.box('metal', 0.08, 2.4, 0.1, k * 1.75, 0, z, '#b7c0c4'); P.box('pane', 0.03, 2.3, PLATFORM, k * 1.76, 0, 0, '#fff'); } P.box('solid', 3.4, 0.2, PLATFORM, 0, -1.4, 0, '#3c4043'); P.box('solid', 3.6, 0.25, PLATFORM, 0, 3.4, 0, '#c9cfcd');
    const pg = new THREE.Group(); P.build(this.mats, pg, { cast: false, receive: false }); const bg = new THREE.PlaneGeometry(3.6, 0.75); this.platforms = [0, 1, 2].map(() => { const c = pg.clone(), mat = new THREE.MeshBasicMaterial({ toneMapped: false }); for (const k of [-1, 1]) for (const z of [-12, 0, 12]) { const q = new THREE.Mesh(bg, mat); q.position.set(k * 8.4, 1.9, z); q.rotation.y = (-k * Math.PI) / 2; c.add(q); } c.userData.mat = mat; c.visible = false; s.add(c); return c; });
  }

  /** `trip` comes from trips(). The character is borrowed from the city until the ride ends. */
  start(trip, character) {
    const L = metro[trip.line], dir = trip.b > trip.a ? 1 : -1, stops = []; for (let i = trip.a; i !== trip.b + dir; i += dir) stops.push(L.stops[i]); const d0 = stops[0][0], d1 = stops.at(-1)[0]; this.trip = trip; this.stops = stops.map((s) => ({ zh: s[1], en: s[2], at: Math.abs(s[0] - d0) / Math.abs(d1 - d0) }));
    this.time = 0; this.duration = clamp(11 + trip.km * 1.2, 14, 60); this.vmax = 44; this.total = this.vmax * (this.duration - RAMP); this.d0 = d0; this.d1 = d1; this.L = L; this.x = 0; this.z = -1.5; this.vx = this.vz = 0; this.heading = 0; this.yaw = 0; this.pitch = 0.12; this.done = false; this.bend = 0; this.open = -1;
    this.strip.map?.dispose(); this.strip.map = lineStrip(L, trip.a, trip.b); this.strip.needsUpdate = true; this.boards = this.stops.map((s) => null); for (const p of this.platforms) p.userData.stop = -1;
    this.character = character; this.home = character.root.parent; this.scene.add(character.root); this.next = 1; this.update(0.001, { moveX: 0, moveY: 0 });
  }
  end() { this.home.add(this.character.root); for (const b of this.boards) b?.dispose(); for (const p of this.platforms) { p.userData.mat.map = null; p.userData.stop = -1; } }

  #scroll(t) { const v = this.vmax, T = this.duration, r = RAMP; if (t < r) return (v * t * t) / (2 * r); if (t < T - r) return v * (t - r / 2); const q = T - t; return this.total - (v * q * q) / (2 * r); }
  /** Is the real line in the open at this distance along it? */
  #isOpen(m) { return this.L.open.some(([a, b]) => m >= a && m <= b); }

  update(dt, input) {
    this.time = Math.min(this.duration, this.time + dt); const t = this.time, S = this.#scroll(t), p = S / this.total, speed = (S - this.#scroll(Math.max(0, t - 0.05))) / 0.05, metres = lerp(this.d0, this.d1, p); this.progress = p; this.speed = speed;
    this.next = this.stops.findIndex((s) => s.at > p + 0.004); if (this.next < 0) this.next = this.stops.length - 1; if (t >= this.duration) this.done = true;
    // What lies at a position z ahead of the carriage
    const at = (z) => lerp(this.d0, this.d1, clamp((S + z) / this.total, 0, 1)), near = this.stops.map((s, i) => ({ i, z: s.at * this.total - S })).filter((q) => Math.abs(q.z) < 210).sort((a, b) => Math.abs(a.z) - Math.abs(b.z)).slice(0, 3);
    this.platforms.forEach((g, k) => { const q = near[k]; g.visible = !!q; if (!q) return; g.position.z = q.z; if (g.userData.stop !== q.i) { g.userData.stop = q.i; const s = this.stops[q.i]; g.userData.mat.map = this.boards[q.i] ??= stationBoard(s.zh, s.en, this.trip.colour); g.userData.mat.needsUpdate = true; } });
    const base = -((S % SEG) + SEG) % SEG; this.rings.forEach((r, i) => { const z = base + (i - 9) * SEG; r.position.z = z; r.visible = !this.#isOpen(at(z)) && !near.some((q) => Math.abs(q.z - z) < PLATFORM / 2 + SEG * 0.42); });
    const open = this.#isOpen(metres) ? 1 : 0, any = open || this.#isOpen(at(150)) || this.#isOpen(at(-60)); this.strips.forEach((s, k) => { s.visible = any; const o = -(S % this.LEN); s.position.z = o + k * this.LEN; }); this.light = lerp(this.light ?? open, open, damp(3, dt)); this.hemi.intensity = lerp(1.7, 2.3, this.light); { const n = this.sky.light?.dark ?? 0; this.hemi.intensity = lerp(this.hemi.intensity, 1.7, n); this.sun.intensity = lerp(0.25, 2.2 * (1 - n) + 0.1, this.light); this.scene.environmentIntensity = 0.5 - 0.3 * n; if (any) { this.scene.fog.color.copy(this.sky.scene.fog.color); this.scene.background.copy(this.scene.fog.color); } else { this.scene.background.set('#0c0f12'); this.scene.fog.color.set('#0c0f12'); } } this.scene.fog.near = any ? 120 : 40; this.scene.fog.far = any ? 620 : 210;
    // Bends come from the true shape of the track
    const path = this.L.path, st = this.L.step, h = (m) => { const i = clamp(Math.floor(m / st), 0, path.length / 2 - 2); return Math.atan2(path[i * 2 + 2] - path[i * 2], -(path[i * 2 + 3] - path[i * 2 + 1])); }; let turn = h(metres + 500) - h(metres - 500); turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.sign(this.d1 - this.d0); this.bend = lerp(this.bend, clamp(-turn * 0.12, -0.09, 0.09), damp(1.2, dt));
    this.cars.forEach((c, i) => { const k = i - 1; c.rotation.y = this.bend * k; c.position.x = k ? (Math.sin(this.bend * k) * CAR * k) / 2 : 0; });
    // Walk about the carriage
    const run = clamp(speed / 44, 0, 1), sway = Math.sin(t * 2.3) * 0.006 * run, f = input.moveY, r = input.moveX, amt = Math.min(1, Math.hypot(f, r)) * 1.5, len = Math.hypot(f, r) || 1, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), k = damp(8, dt); this.vx = lerp(this.vx, ((sn * f - cs * r) / len) * amt, k); this.vz = lerp(this.vz, ((cs * f + sn * r) / len) * amt, k); this.x = clamp(this.x + this.vx * dt, -0.62, 0.62); this.z = clamp(this.z + this.vz * dt, -8.6, 8.6);
    const v = Math.hypot(this.vx, this.vz), ch = this.character; if (v > 0.15) { let d = Math.atan2(this.vx, this.vz) - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); this.heading += d * damp(9, dt); } const pose = ch.walkPose(v, Math.max(dt, 0.0001)); for (const l of ch.legs) l.thigh.rotation.z = 0; ch.apply(pose); ch.root.position.set(this.x, 0, this.z); ch.root.quaternion.setFromEuler(new THREE.Euler(0, this.heading, sway * 3 + this.bend * 0.25 * run)); this.stander.apply(this.stander.walkPose(0, dt)); this.stander.root.rotation.z = -sway * 3;
    // Camera stays between the walls and under the ceiling
    const c = this.camera, cp = Math.cos(this.pitch), dist = 2.5; let cx = this.x - Math.sin(this.yaw) * cp * dist, cz = this.z - Math.cos(this.yaw) * cp * dist; const m = Math.max(Math.abs(cx) / 0.72, 1); if (Math.abs(cx - this.x) > 0.01 && m > 1) { const lim = Math.sign(cx) * 0.72, q = (lim - this.x) / (cx - this.x); cx = lim; cz = this.z + (cz - this.z) * Math.max(q, 0.35); } c.position.set(cx, clamp(1.45 + Math.sin(this.pitch) * dist, 0.5, 1.9), cz); c.lookAt(this.x + Math.sin(this.yaw) * 1.4, 1.38, this.z + Math.cos(this.yaw) * 1.4); c.rotation.z += sway + Math.sin(t * 31) * 0.0006 * run;
  }
  rotate(dx, dy, scale) { this.yaw -= dx * scale; this.pitch = clamp(this.pitch + dy * scale, -0.35, 0.5); }
}

/** Lower a building builder by `y`, because the train runs on a viaduct above street level. */
function shift(B, y) { return new Proxy(B, { get(o, k) { const v = o[k]; if (k === 'setFrame') return (a = 0, b = 0, c = 0, r = 0) => { o.setFrame(a, b + y, c, r); }; if (k === 'flat') return (n, a, h, q, ...rest) => { o.setFrame(); return o.flat(n, a, h, q + y, ...rest); }; if (k === 'face') return (n, ...q) => o.face(n, ...q.map((p) => (Array.isArray(p) && p.length === 3 ? [p[0], p[1] + y, p[2]] : p))); return typeof v === 'function' ? v.bind(o) : v; } }); }
