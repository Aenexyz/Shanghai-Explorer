import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { clamp, lerp, damp } from '../core/math.js';

const THIGH = 0.43, SHIN = 0.41, SOLE = 0.075, UPPER = 0.275, FORE = 0.25;
const v = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

/** Jointed character animated in code: walk and run cycles, plus limb IK on the bicycle. */
export class Character {
  constructor(scene, lib, { SKIN = '#eebd98', HAIR = '#2a1d1a', JACKET = '#f2b632', TRIM = '#d99a1e', SHIRT = '#fbf7ee', TROUSER = '#2f4562', SHOE = '#f7f5f0', BAG = '#b8402f', HAT = '#c8322b', style = 'short', bag = true } = {}) {
    this.root = new THREE.Group(); scene.add(this.root);
    this.phase = 0; this.gait = 0; this.runBlend = 0; this.time = 0;
    const joint = (parent, x, y, z, fn) => { const g = new THREE.Group(), B = new GeometryBucket(lib.clean); g.position.set(x, y, z); fn(B); B.build(lib.mats, g); parent.add(g); return g; };
    const cap = (B, r, len, x, y, z, c, s = [1, 1, 1]) => B.add('solid', new THREE.CapsuleGeometry(r, len, 5, 12), { x, y, z, color: c, s });

    this.hips = joint(this.root, 0, 0.9, 0, (B) => { cap(B, 0.125, 0.06, 0, 0.02, 0, TROUSER, [1.12, 0.9, 0.86]); B.cyl('solid', 0.142, 0.142, 0.045, 0, 0.09, 0, '#5b3a26', { s: [1.03, 1, 0.8], seg: 18 }); });
    this.torso = joint(this.hips, 0, 0.09, 0, (B) => {
      cap(B, 0.155, 0.2, 0, 0.23, 0, JACKET, [1.12, 1, 0.8]); B.cyl('solid', 0.165, 0.158, 0.07, 0, 0.0, 0, TRIM, { s: [1.05, 1, 0.82], seg: 20 });
      B.box('solid', 0.075, 0.33, 0.03, 0, 0.09, 0.108, SHIRT); for (const s of [-1, 1]) B.box('solid', 0.02, 0.34, 0.035, s * 0.045, 0.085, 0.11, TRIM);
      B.add('solid', new THREE.TorusGeometry(0.075, 0.032, 8, 18), { y: 0.43, rx: Math.PI / 2, color: TRIM }); B.cyl('solid', 0.048, 0.055, 0.12, 0, 0.4, 0, SKIN);
    });
    if (bag) this.pack = joint(this.torso, 0, 0, 0, (B) => { cap(B, 0.115, 0.17, 0, 0.23, -0.185, BAG, [1.08, 1, 0.72]); cap(B, 0.07, 0.07, 0, 0.14, -0.275, '#9b3325', [1.2, 0.85, 0.6]); B.box('solid', 0.05, 0.03, 0.02, 0, 0.38, -0.27, '#f3e3c2');
      for (const s of [-1, 1]) B.add('solid', new THREE.TorusGeometry(0.155, 0.018, 6, 16, Math.PI * 1.05), { x: s * 0.1, y: 0.23, z: -0.03, ry: Math.PI / 2, rx: 0, rz: 0, color: BAG, s: [1, 1.18, 1.3] }); });
    this.head = joint(this.torso, 0, 0.5, 0.005, (B) => {
      B.ball('solid', 0.132, 0, 0.12, 0.005, SKIN, { s: [0.95, 1.06, 0.97], seg: 22, rows: 16 }); for (const s of [-1, 1]) { B.ball('solid', 0.03, s * 0.127, 0.105, 0, SKIN, { s: [0.5, 1, 0.8] }); B.ball('solid', 0.0165, s * 0.048, 0.118, 0.124, '#231a18', { s: [0.85, 1.35, 0.5] }); B.ball('solid', 0.005, s * 0.048 + 0.005, 0.127, 0.133, '#fff', { seg: 6, rows: 4 }); B.box('solid', 0.04, 0.009, 0.01, s * 0.049, 0.153, 0.122, HAIR); B.ball('solid', 0.022, s * 0.078, 0.078, 0.102, '#e99c86', { s: [1, 0.6, 0.4] }); }
      B.ball('solid', 0.015, 0, 0.092, 0.135, '#e5aa84'); B.box('solid', 0.036, 0.007, 0.006, 0, 0.052, 0.124, '#a6523f');
      B.add('solid', new THREE.SphereGeometry(0.147, 22, 12, 0, 6.283, 0, 1.62), { y: 0.135, z: -0.014, rx: -0.42, color: HAIR }); B.ball('solid', 0.085, 0, 0.09, -0.085, HAIR, { s: [1.35, 1.1, 0.8] });
      for (const [x, y, r] of [[-0.075, 0.222, -0.4], [-0.02, 0.236, 0.1], [0.045, 0.23, 0.4], [0.09, 0.205, 0.6]]) B.ball('solid', 0.052, x, y, 0.085, HAIR, { s: [1.05, 0.6, 0.85], rz: -r });
      if (style === 'bun') { B.ball('solid', 0.062, 0, 0.235, -0.1, HAIR); B.cyl('solid', 0.04, 0.04, 0.03, 0, 0.2, -0.09, HAT, { rx: -0.6 }); }
      if (style === 'long') { cap(B, 0.095, 0.16, 0, 0.0, -0.075, HAIR, [1.25, 1, 0.62]); for (const s of [-1, 1]) cap(B, 0.036, 0.15, s * 0.118, 0.03, -0.005, HAIR); }
      if (style === 'cap') { B.add('solid', new THREE.SphereGeometry(0.155, 20, 10, 0, 6.283, 0, 1.5), { y: 0.142, z: -0.008, rx: -0.12, color: HAT }); B.ball('solid', 0.1, 0, 0.155, 0.135, HAT, { s: [1.05, 0.13, 0.85] }); }
      if (style === 'chef') { B.cyl('solid', 0.142, 0.138, 0.1, 0, 0.185, -0.01, '#f7f7f3', { seg: 20 }); B.ball('solid', 0.17, 0, 0.32, -0.01, '#ffffff', { s: [1, 0.55, 1] }); }
      if (style === 'glasses') { for (const s of [-1, 1]) { B.add('solid', new THREE.TorusGeometry(0.031, 0.0045, 6, 18), { x: s * 0.048, y: 0.118, z: 0.134, color: '#1d1d1f' }); B.tube('solid', 0.004, [s * 0.078, 0.12, 0.128], [s * 0.126, 0.12, 0.01], '#1d1d1f', 4); } B.tube('solid', 0.004, [-0.018, 0.122, 0.137], [0.018, 0.122, 0.137], '#1d1d1f', 4); }
    });
    this.legs = [-1, 1].map((s) => {
      const thigh = joint(this.hips, s * 0.085, 0, 0, (B) => cap(B, 0.078, THIGH - 0.1, 0, -THIGH / 2 + 0.01, 0, TROUSER));
      const shin = joint(thigh, 0, -THIGH, 0, (B) => { cap(B, 0.063, SHIN - 0.13, 0, -SHIN / 2 + 0.04, 0, TROUSER); B.cyl('solid', 0.068, 0.07, 0.05, 0, -SHIN + 0.05, 0, '#41597a'); B.cyl('solid', 0.04, 0.04, 0.07, 0, -SHIN - 0.01, 0, SHIRT); });
      const foot = joint(shin, 0, -SHIN, 0, (B) => { cap(B, 0.05, 0.12, 0, -0.025, 0.045, SHOE, [1, 1, 1]); B.box('solid', 0.1, 0.028, 0.255, 0, -0.077, 0.045, '#ffffff'); B.box('solid', 0.096, 0.055, 0.22, 0, -0.055, 0.045, SHOE); B.box('solid', 0.102, 0.022, 0.1, 0, -0.04, 0.0, BAG); });
      return { thigh, shin, foot, side: s };
    });
    this.arms = [-1, 1].map((s) => {
      const upper = joint(this.torso, s * 0.198, 0.375, 0, (B) => { cap(B, 0.056, UPPER - 0.07, 0, -UPPER / 2 + 0.012, 0, JACKET); });
      const fore = joint(upper, 0, -UPPER, 0, (B) => { cap(B, 0.047, FORE - 0.11, 0, -FORE / 2 + 0.03, 0, JACKET); B.cyl('solid', 0.05, 0.05, 0.035, 0, -FORE + 0.045, 0, TRIM); B.ball('solid', 0.046, 0, -FORE - 0.012, 0.004, SKIN, { s: [0.75, 1.15, 0.95] }); B.ball('solid', 0.017, -s * 0.02, -FORE + 0.002, 0.04, SKIN, { s: [1, 1.7, 1] }); });
      return { upper, fore, side: s };
    });
  }

  /** Standing, walking and running, blended by actual ground speed. */
  walkPose(speed, dt) {
    this.time += dt;
    this.gait = lerp(this.gait, clamp(speed / 1.6, 0, 1), damp(10, dt)); this.runBlend = lerp(this.runBlend, clamp((speed - 2.6) / 2, 0, 1), damp(8, dt));
    const g = this.gait, r = this.runBlend, stride = lerp(1.5, 2.75, r);
    this.phase = (this.phase + (speed / stride) * Math.PI * 2 * dt) % (Math.PI * 2);
    const A = lerp(0.47, 0.82, r) * g, K = lerp(0.95, 1.75, r) * g, breath = Math.sin(this.time * 1.9);
    const pose = { torsoX: 0.03 * g + 0.2 * r, torsoY: 0, hipsY: 0, headX: -0.02 - 0.12 * r + breath * 0.008, legs: [], arms: [] };
    let reach = 0;
    this.legs.forEach((_, i) => {
      const p = this.phase + (i ? Math.PI : 0), thigh = -Math.sin(p) * A - 0.12 * r, shin = 0.06 + K * Math.pow(Math.max(0, Math.cos(p + 0.45)), 1.4) + 0.12 * r;
      const foot = -(thigh + shin) * (Math.cos(p) > 0 ? 0.55 : 0.95) + (Math.cos(p) > 0 ? 0.1 * g : 0);
      reach = Math.max(reach, THIGH * Math.cos(thigh) + SHIN * Math.cos(thigh + shin) + SOLE + 0.012);
      pose.legs.push({ thigh, shin, foot });
      const swing = Math.sin(p);
      pose.arms.push({ x: swing * lerp(0.42, 0.85, r) * g + breath * 0.015, z: 0.1 + 0.04 * r, fore: -lerp(0.18, 1.45, Math.max(r, 0)) - 0.12 * g });
    });
    pose.hipY = reach + r * 0.055 * Math.pow(Math.abs(Math.sin(this.phase)), 2); // brief flight phase when running
    pose.hipsY = Math.sin(this.phase) * 0.13 * g; pose.torsoY = -pose.hipsY * 1.7;
    return pose;
  }

  apply(p) {
    this.hips.position.y = p.hipY; this.hips.rotation.y = p.hipsY; this.torso.rotation.set(p.torsoX, p.torsoY, 0); this.head.rotation.set(p.headX, -p.torsoY * 0.5, 0);
    this.legs.forEach((l, i) => { l.thigh.rotation.set(p.legs[i].thigh, 0, 0); l.shin.rotation.x = p.legs[i].shin; l.foot.rotation.x = p.legs[i].foot; });
    this.arms.forEach((a, i) => { a.upper.rotation.set(p.arms[i].x, 0, a.side * p.arms[i].z); a.fore.rotation.x = p.arms[i].fore; });
  }

  /** Sitting on a bench facing +Z of the root. */
  sitPose(lean = 0) { this.apply({ hipY: 0.52, hipsY: 0, torsoX: -0.06 + lean, torsoY: 0, headX: 0.12 + lean, legs: [0, 1].map(() => ({ thigh: -1.48, shin: 1.44, foot: 0.04 })), arms: [0, 1].map(() => ({ x: -0.52, z: -0.06, fore: -0.85 })) }); }

  /** Seated on the bike. `blend` eases from the standing pose while mounting. */
  ridePose(bike, blend, stand) {
    const e = Math.min(1, Math.abs(bike.speed) / 9);
    this.apply({ ...stand, hipY: lerp(stand.hipY, bike.hip, blend), hipsY: lerp(stand.hipsY, 0, blend), torsoX: lerp(stand.torsoX, bike.leanForward + e * 0.16, blend), torsoY: lerp(stand.torsoY, 0, blend), headX: lerp(stand.headX, -0.2 - e * 0.14, blend) });
    this.root.updateMatrixWorld(true); bike.root.updateMatrixWorld(true);
    this.legs.forEach((l, i) => {
      const t = this.#local(this.hips, bike.pedals[i]).sub(l.thigh.position); t.y += SOLE + 0.03; t.z -= 0.05; const k = solve(t.y, t.z, THIGH, SHIN, 1);
      l.thigh.rotation.x = lerp(l.thigh.rotation.x, k.root, blend); l.thigh.rotation.z = blend * Math.atan2(t.x, -t.y) * 0.8; l.shin.rotation.x = lerp(l.shin.rotation.x, k.bend, blend);
      l.foot.rotation.x = lerp(l.foot.rotation.x, -(k.root + k.bend) + 0.12, blend);
    });
    this.arms.forEach((a, i) => {
      const t = this.#local(this.torso, bike.grips[i]).sub(a.upper.position), k = solve(t.y, t.z, UPPER, FORE + 0.01, -1);
      a.upper.rotation.x = lerp(a.upper.rotation.x, k.root, blend); a.upper.rotation.z = lerp(a.upper.rotation.z, Math.atan2(t.x, Math.hypot(t.y, t.z)), blend); a.fore.rotation.x = lerp(a.fore.rotation.x, k.bend, blend);
    });
  }
  showPack(on) { if (this.pack) this.pack.visible = on; }
  /** Raise the right arm and wave. Call after apply(). */
  wave(k, t) { if (k < 0.01) return; const a = this.arms[1]; a.upper.rotation.x = lerp(a.upper.rotation.x, -0.25, k); a.upper.rotation.z = lerp(a.upper.rotation.z, 2.55 + Math.sin(t * 9) * 0.16, k); a.fore.rotation.x = lerp(a.fore.rotation.x, -0.35, k); a.fore.rotation.z = k * Math.sin(t * 9) * 0.45; }

  /** Astride the passenger seat, feet on the pegs, hands on the rider. */
  pillion(bike, k, from, dt, ground) {
    this.arms.forEach((a) => (a.fore.rotation.z = 0)); const stand = this.walkPose(0, dt), t = k * k * (3 - 2 * k), e = Math.min(1, Math.abs(bike.speed) / 12); bike.root.updateMatrixWorld(true); bike.pillionSeat.getWorldPosition(v); bike.pillionSeat.getWorldQuaternion(q); this.root.position.set(lerp(from.x, v.x, t), lerp(ground, v.y, t) + Math.sin(t * Math.PI) * 0.28, lerp(from.z, v.z, t)); this.root.quaternion.setFromAxisAngle(UP, from.heading).slerp(q, t);
    this.apply({ ...stand, hipY: lerp(stand.hipY, bike.passengerHip, t), hipsY: 0, torsoX: lerp(stand.torsoX, 0.08 + e * 0.1, t), torsoY: 0, headX: lerp(stand.headX, -0.06, t) }); this.root.updateMatrixWorld(true);
    this.legs.forEach((l, i) => { const p = this.#local(this.hips, bike.pegs[i]).sub(l.thigh.position); p.y += SOLE + 0.01; const out = Math.atan2(p.x, -p.y) + l.side * 0.3, s = solve(-Math.hypot(p.x, p.y) * 0.97, p.z, THIGH, SHIN, 1); l.thigh.rotation.x = lerp(l.thigh.rotation.x, s.root, t); l.thigh.rotation.z = t * out * 0.75; l.shin.rotation.x = lerp(l.shin.rotation.x, s.bend, t); l.foot.rotation.x = lerp(l.foot.rotation.x, -(s.root + s.bend) + 0.05, t); });
    this.arms.forEach((a, i) => { const p = this.#local(this.torso, bike.holds[i]).sub(a.upper.position), s = solve(p.y, p.z, UPPER, FORE + 0.01, -1); a.upper.rotation.x = lerp(a.upper.rotation.x, s.root, t); a.upper.rotation.z = lerp(a.upper.rotation.z, Math.atan2(p.x, Math.hypot(p.y, p.z)), t); a.fore.rotation.x = lerp(a.fore.rotation.x, s.bend, t); });
  }
  #local(space, target) { return space.worldToLocal(target.getWorldPosition(v)); }
}

/** Two-bone IK in the YZ plane. bendSign +1 bends like a knee, -1 like an elbow. */
function solve(y, z, a, b, bendSign) {
  const d = clamp(Math.hypot(y, z), Math.abs(a - b) + 0.01, a + b - 0.002), dir = Math.atan2(-z, -y);
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)), open = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  return { root: dir - bendSign * open, bend: bendSign * bend };
}
