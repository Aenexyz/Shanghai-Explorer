import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { newBikeState, stepBike, BIKE } from './bikePhysics.js';
import { lerp, damp } from '../core/math.js';

const PAINT = '#0f7f86', CREAM = '#f6e8c8', STEEL = '#d5dadc', LEATHER = '#8a4b28', RUBBER = '#26282a';

/** The player's bicycle: a classic Shanghai roadster with rod brakes, chain case and basket. */
export class Bicycle {
  constructor(scene, lib, spawn) {
    this.state = newBikeState(spawn.x, spawn.z, spawn.heading);
    this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); scene.add(this.root);
    this.y = 0.15; this.pitch = 0; this.ridden = false; this.stand = 1;
    const part = (parent, fn, ...p) => { const g = new THREE.Group(), B = new GeometryBucket(lib.clean); g.position.set(...p); fn(B); B.build(lib.mats, g); parent.add(g); return g; };
    const mark = (parent, ...p) => { const o = new THREE.Object3D(); o.position.set(...p); parent.add(o); return o; };
    this.build(lib, part, mark); this.sync(0, { heightAt: () => 0.15 });
  }

  build(lib, part, mark) {
    Object.assign(this, { base: BIKE.wheelbase, wheelR: 0.34, hip: 0.99, passengerHip: 0.89, leanForward: 0.3 });
    const T = (B, a, b, r = 0.017, c = PAINT, m = 'paint') => B.tube(m, r, a, b, c, 8);
    const wheel = (B) => {
      B.add('solid', new THREE.TorusGeometry(0.318, 0.024, 8, 40), { ry: Math.PI / 2, color: RUBBER }); B.add('metal', new THREE.TorusGeometry(0.294, 0.013, 6, 40), { ry: Math.PI / 2, color: STEEL });
      B.cyl('metal', 0.026, 0.026, 0.11, 0, -0.055, 0, STEEL, { rz: Math.PI / 2 });
      for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, o = i % 2 ? 0.035 : -0.035; B.tube('metal', 0.0024, [o, Math.sin(a + 0.35) * 0.024, Math.cos(a + 0.35) * 0.024], [0, Math.sin(a) * 0.294, Math.cos(a) * 0.294], STEEL, 4); }
    };
    const fender = (B, from, to) => { const g = new THREE.TorusGeometry(0.362, 0.03, 6, 22, to - from); g.rotateZ(from); g.scale(1, 1, 1.25); B.add('paint', g, { ry: -Math.PI / 2, color: PAINT }); };

    this.rear = part(this.lean, wheel, 0, 0.34, -0.53);
    part(this.lean, (B) => {
      const bb = [0, 0.3, -0.06], seat = [0, 0.8, -0.215], head = [0, 0.85, 0.335], low = [0, 0.72, 0.375];
      T(B, bb, seat); T(B, [0, 0.76, -0.2], head); T(B, bb, low, 0.021);
      for (const s of [-1, 1]) { T(B, [s * 0.05, 0.34, -0.53], [s * 0.03, 0.3, -0.08], 0.01); T(B, [s * 0.05, 0.34, -0.53], [s * 0.02, 0.77, -0.21], 0.009); T(B, [s * 0.05, 0.34, -0.53], [s * 0.07, 0.74, -0.62], 0.006, STEEL, 'metal'); }
      T(B, low, head, 0.026); T(B, seat, [0, 0.9, -0.245], 0.012, STEEL, 'metal');
      B.ball('solid', 0.115, 0, 0.925, -0.3, LEATHER, { s: [1, 0.36, 1] }); B.ball('solid', 0.05, 0, 0.93, -0.16, LEATHER, { s: [0.75, 0.55, 2.3] });
      for (const s of [-1, 1]) B.cyl('metal', 0.02, 0.02, 0.05, s * 0.06, 0.86, -0.34, STEEL, { seg: 8 });
      for (const s of [-0.075, -0.025, 0.025, 0.075]) T(B, [s, 0.745, -0.28], [s, 0.745, -0.78], 0.007, STEEL, 'metal'); for (const z of [-0.3, -0.52, -0.77]) T(B, [-0.08, 0.745, z], [0.08, 0.745, z], 0.007, STEEL, 'metal');
      B.box('paint', 0.022, 0.1, 0.5, -0.062, 0.26, -0.29, PAINT); B.cyl('paint', 0.105, 0.105, 0.022, -0.062, 0.29, -0.06, PAINT, { rz: Math.PI / 2, seg: 24 }); B.cyl('paint', 0.045, 0.045, 0.024, -0.063, 0.29, -0.06, CREAM, { rz: Math.PI / 2, seg: 16 });
      B.box('glow', 0.05, 0.05, 0.03, 0, 0.55, -0.875, '#d2352c');
    }, 0, 0, 0);
    part(this.lean, (B) => fender(B, 0.35, 2.95), 0, 0.34, -0.53);
    this.standLeg = part(this.lean, (B) => { T(B, [0, 0, 0], [0.13, -0.3, 0.03], 0.009, STEEL, 'metal'); }, 0.05, 0.31, -0.42);

    // Fork, front wheel, bars and basket all turn together
    this.fork = new THREE.Group(); this.fork.position.set(0, 0.34, 0.53); this.lean.add(this.fork);
    part(this.fork, (B) => {
      for (const s of [-1, 1]) { T(B, [s * 0.052, 0, 0], [s * 0.05, 0.4, -0.14], 0.012); T(B, [s * 0.05, 0.4, -0.14], [0, 0.42, -0.155], 0.014); }
      T(B, [0, 0.4, -0.15], [0, 0.71, -0.215], 0.016, STEEL, 'metal');
      T(B, [0, 0.71, -0.215], [0, 0.72, -0.13], 0.013, STEEL, 'metal');
      for (const s of [-1, 1]) { T(B, [0, 0.72, -0.13], [s * 0.17, 0.77, -0.13], 0.011, STEEL, 'metal'); T(B, [s * 0.17, 0.77, -0.13], [s * 0.25, 0.765, -0.24], 0.011, STEEL, 'metal'); T(B, [s * 0.25, 0.765, -0.24], [s * 0.262, 0.755, -0.36], 0.018, LEATHER, 'solid'); T(B, [s * 0.19, 0.735, -0.14], [s * 0.255, 0.725, -0.3], 0.006, STEEL, 'metal'); }
      B.ball('metal', 0.03, 0.12, 0.79, -0.12, STEEL, { s: [1, 0.7, 1] }); B.cyl('metal', 0.04, 0.05, 0.07, 0, 0.46, 0.0, STEEL, { rx: Math.PI / 2 }); B.cyl('glow', 0.042, 0.042, 0.012, 0, 0.49, 0.04, '#fff6d8', { rx: Math.PI / 2 });
      // wicker basket
      const w = '#c08a4a'; for (let k = 0; k < 5; k++) { const y = 0.5 + k * 0.05, e = 0.13 + k * 0.009; for (const [a, b] of [[[-e, y, 0], [e, y, 0]], [[-e, y, 0.22], [e, y, 0.22]], [[-e, y, 0], [-e, y, 0.22]], [[e, y, 0], [e, y, 0.22]]]) T(B, a, b, k === 4 ? 0.012 : 0.008, w, 'solid'); }
      for (let k = 0; k <= 6; k++) { const t = -0.13 + (k * 0.26) / 6; for (const z of [0, 0.22]) T(B, [t, 0.5, z], [t * 1.25, 0.7, z], 0.006, w, 'solid'); if (k < 5) for (const s of [-1, 1]) T(B, [s * 0.13, 0.5, k * 0.055], [s * 0.165, 0.7, k * 0.055], 0.006, w, 'solid'); }
      B.box('solid', 0.26, 0.012, 0.22, 0, 0.495, 0.11, w); B.ball('solid', 0.06, -0.05, 0.56, 0.1, '#f08a2c'); B.ball('solid', 0.06, 0.05, 0.56, 0.14, '#f39a35'); B.ball('solid', 0.058, 0.03, 0.57, 0.04, '#ee7f24');
    }, 0, 0, 0);
    part(this.fork, (B) => fender(B, 0.75, 2.75), 0, 0, 0);
    this.front = part(this.fork, wheel, 0, 0, 0);

    this.crank = new THREE.Group(); this.crank.position.set(0, 0.3, -0.06); this.lean.add(this.crank);
    part(this.crank, (B) => { for (const s of [-1, 1]) { B.tube('metal', 0.012, [s * 0.085, 0, 0], [s * 0.09, 0, s * 0.165], STEEL); } T(B, [-0.09, 0, 0], [0.09, 0, 0], 0.016, STEEL, 'metal'); }, 0, 0, 0);
    this.pedals = [-1, 1].map((s) => part(this.crank, (B) => { B.box('solid', 0.09, 0.022, 0.085, 0, -0.011, 0, '#2c2f31'); }, s * 0.14, 0, s * 0.165));
    // Contact points used by the rider's inverse kinematics
    this.grips = [-1, 1].map((s) => mark(this.fork, s * 0.258, 0.79, -0.31)); this.seat = mark(this.lean, 0, 0, -0.25);
    // Passenger seat on the rack, with footrests and a handle under the saddle
    const cushion = (B, c, thick) => { B.box('solid', 0.2, 0.03, 0.42, 0, 0.75, -0.6, '#5a3a24'); B.ball('solid', 0.14, 0, 0.785, -0.6, c, { s: [0.92, thick, 1.55], seg: 18, rows: 10 }); };
    part(this.lean, (B) => { for (const s of [-1, 1]) { T(B, [s * 0.055, 0.34, -0.53], [s * 0.21, 0.36, -0.5], 0.011, STEEL, 'metal'); B.box('solid', 0.09, 0.022, 0.07, s * 0.19, 0.362, -0.5, RUBBER); } T(B, [-0.1, 0.8, -0.375], [0.1, 0.8, -0.375], 0.01, STEEL, 'metal'); }, 0, 0, 0);
    this.plainSeat = part(this.lean, (B) => cushion(B, LEATHER, 0.26), 0, 0, 0); this.softSeat = part(this.lean, (B) => { cushion(B, '#b3322b', 0.42); for (const s of [-1, 1]) T(B, [s * 0.085, 0.76, -0.8], [s * 0.095, 1.06, -0.87], 0.01, STEEL, 'metal'); B.ball('solid', 0.13, 0, 1.0, -0.865, '#b3322b', { s: [1, 0.82, 0.26] }); }, 0, 0, 0); this.softSeat.visible = false;
    this.pillionSeat = mark(this.lean, 0, 0, -0.6); this.pegs = [-1, 1].map((s) => mark(this.lean, s * 0.19, 0.37, -0.5)); this.holds = [-1, 1].map((s) => mark(this.lean, s * 0.15, 1.16, -0.2));
  }
  /** Show what has been bought. */
  fit(owned) { if (this.softSeat) { this.softSeat.visible = owned.has('seat'); this.plainSeat.visible = !owned.has('seat'); } }

  get speed() { return this.state.speed; }

  update(dt, input, city) {
    const n = Math.ceil((Math.abs(this.state.speed) * dt) / 0.24) || 1; let hit = 0, kerb = 0; // short steps, so speed never carries it through a wall
    for (let i = 0; i < n; i++) { stepBike(this.state, input, dt / n, city.collision, this.spec); hit = Math.max(hit, this.state.impact); if (this.motor && this.#onKerb(city)) kerb = Math.max(kerb, Math.abs(this.state.speed)); } this.state.impact = hit; this.state.kerb = kerb; this.sync(dt, city);
  }

  /** One wheel up on the pavement, the other still on the road. */
  #onKerb(city) { const s = this.state, x = (Math.sin(s.heading) * this.base) / 2, z = (Math.cos(s.heading) * this.base) / 2; return Math.abs(city.heightAt(s.x + x, s.z + z) - city.heightAt(s.x - x, s.z - z)) > 0.09; }

  place(x, z, heading) { Object.assign(this.state, newBikeState(x, z, heading), { wheel: this.state.wheel, crank: this.state.crank }); }

  sync(dt, city) {
    const s = this.state, half = this.base / 2, fx = Math.sin(s.heading) * half, fz = Math.cos(s.heading) * half;
    const hf = city.heightAt(s.x + fx, s.z + fz), hr = city.heightAt(s.x - fx, s.z - fz);
    this.y = (hf + hr) / 2; this.pitch = -Math.atan2(hf - hr, this.base);
    this.stand = lerp(this.stand, this.ridden ? 0 : 1, damp(8, dt));
    this.root.position.set(s.x, this.y, s.z); this.root.rotation.set(this.pitch, s.heading, 0, 'YXZ');
    this.lean.rotation.z = this.ridden ? s.lean : -0.11 * this.stand; // rests on its stand
    this.fork.rotation.y = -s.steer * 1.25 + this.stand * 0.35;
    this.rear.rotation.x = this.front.rotation.x = (s.wheel * 0.34) / this.wheelR; if (!this.motor) { this.crank.rotation.x = s.crank; for (const p of this.pedals) p.rotation.x = -s.crank; }
    this.standLeg.rotation.x = -1.45 * (1 - this.stand);
  }
}
