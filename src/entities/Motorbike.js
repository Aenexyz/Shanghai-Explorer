import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { Bicycle } from './Bicycle.js';

const STEEL = '#cfd4d6', DARK = '#2b2d30', RUBBER = '#1f2123', SEAT = '#2a2422';

/** A small Shanghai commuter motorbike with a long two-person seat. Same handles as the bicycle. */
export class Motorbike extends Bicycle {
  /** Smoke from the engine: `amount` 0 to 1. */
  smoke(amount, dt) {
    if (!amount && !this.puffs?.some((p) => p.visible)) return;
    if (!this.puffs) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(c);
      this.puffs = Array.from({ length: 12 }, (_, i) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#26282b', transparent: true, depthWrite: false })); p.visible = false; p.age = 1 + i; this.root.parent.add(p); return p; }); this.puffIn = 0;
    }
    this.puffIn -= dt; if (amount && this.root.visible && this.puffIn <= 0) { this.puffIn = 0.26 - amount * 0.13; const p = this.puffs.find((q) => !q.visible); if (p) { p.visible = true; p.age = 0; p.position.set(0.18, 0.5, -0.45).applyMatrix4(this.root.matrixWorld); p.drift = (Math.random() - 0.5) * 0.3; } }
    for (const p of this.puffs) { if (!p.visible) continue; p.age += dt / 1.4; if (p.age >= 1) { p.visible = false; continue; } p.position.y += dt * 0.75; p.position.x += p.drift * dt; p.scale.setScalar(0.24 + p.age * 1.05); p.material.opacity = (0.5 + amount * 0.42) * (1 - p.age) * Math.min(1, p.age * 8); }
  }
  build(lib, part, mark) {
    const PAINT = '#a3231f', CREAM = '#efe4cb', T = (B, a, b, r = 0.02, c = STEEL, m = 'metal') => B.tube(m, r, a, b, c, 8), R = 0.3, back = [0, R, -0.62], up = 0.62; this.base = 1.24; this.wheelR = R; this.hip = 0.93; this.passengerHip = 0.95; this.leanForward = 0.12; this.motor = true;
    const wheel = (B) => { B.add('solid', new THREE.TorusGeometry(0.255, 0.046, 10, 36), { ry: Math.PI / 2, color: RUBBER }); B.add('metal', new THREE.TorusGeometry(0.212, 0.016, 6, 36), { ry: Math.PI / 2, color: STEEL }); B.cyl('metal', 0.075, 0.075, 0.12, 0, -0.06, 0, '#8d9396', { rz: Math.PI / 2, seg: 18 }); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, o = i % 2 ? 0.045 : -0.045; B.tube('metal', 0.003, [o, Math.sin(a + 0.4) * 0.07, Math.cos(a + 0.4) * 0.07], [0, Math.sin(a) * 0.212, Math.cos(a) * 0.212], STEEL, 4); } };
    const fender = (B, from, to, w = 1.7) => { const g = new THREE.TorusGeometry(0.335, 0.045, 6, 20, to - from); g.rotateZ(from); g.scale(1, 1, w); B.add('paint', g, { ry: -Math.PI / 2, color: PAINT }); };
    this.rear = part(this.lean, wheel, ...back); part(this.lean, (B) => fender(B, 0.5, 2.7), ...back);
    part(this.lean, (B) => {
      T(B, [0, 0.86, 0.36], [0, 0.74, -0.1], 0.026, DARK, 'paint'); T(B, [0, 0.8, 0.38], [0, 0.34, 0.24], 0.022, DARK, 'paint'); T(B, [0, 0.74, -0.1], [0, 0.32, -0.16], 0.022, DARK, 'paint'); T(B, [0, 0.33, 0.24], [0, 0.31, -0.18], 0.022, DARK, 'paint'); for (const s of [-1, 1]) { T(B, [s * 0.09, 0.32, -0.14], [s * 0.1, R, -0.62], 0.018, DARK, 'paint'); T(B, [s * 0.11, R + 0.02, -0.6], [s * 0.12, 0.68, -0.46], 0.022); for (let i = 0; i < 7; i++) B.cyl('metal', 0.036, 0.036, 0.012, s * 0.115, 0.4 + i * 0.034, -0.572 + i * 0.013, '#9aa0a2', { seg: 10 }); }
      // Engine, exhaust, tank
      B.box('metal', 0.22, 0.2, 0.32, 0, 0.27, 0.03, '#8f9598'); B.cyl('metal', 0.1, 0.1, 0.03, 0.12, 0.35, -0.02, STEEL, { rz: Math.PI / 2, seg: 18 }); B.cyl('metal', 0.085, 0.085, 0.03, -0.12, 0.35, 0.06, STEEL, { rz: Math.PI / 2, seg: 18 }); for (let i = 0; i < 6; i++) B.box('metal', 0.17, 0.014, 0.18, 0, 0.485 + i * 0.026, 0.11 + i * 0.006, '#a8adaf'); B.box('metal', 0.11, 0.16, 0.12, 0, 0.48, 0.11, '#7e8487');
      T(B, [0.07, 0.6, 0.2], [0.1, 0.42, 0.32], 0.02); T(B, [0.1, 0.42, 0.32], [0.13, 0.24, 0.16], 0.02); T(B, [0.13, 0.24, 0.16], [0.15, 0.24, -0.25], 0.02); B.cyl('metal', 0.032, 0.05, 0.62, 0.16, -0.05, -0.55, STEEL, { rx: Math.PI / 2 - 0.09, y: 0, seg: 12 });
      B.ball('paint', 0.17, 0, 0.83, 0.17, PAINT, { s: [0.88, 0.72, 1.55], seg: 22, rows: 14 }); for (const s of [-1, 1]) B.ball('paint', 0.1, s * 0.075, 0.82, 0.17, CREAM, { s: [0.86, 0.62, 1.5], seg: 16 }); B.cyl('metal', 0.035, 0.035, 0.02, 0, 0.945, 0.2, STEEL, { seg: 14 });
      // Long seat, side panels, grab rail, rack
      B.box('solid', 0.25, 0.075, 0.8, 0, 0.745, -0.42, SEAT); B.ball('solid', 0.13, 0, 0.8, -0.04, SEAT, { s: [0.96, 0.32, 0.8] }); B.ball('solid', 0.13, 0, 0.82, -0.62, SEAT, { s: [0.98, 0.42, 1.7] }); B.ball('solid', 0.13, 0, 0.8, -0.3, SEAT, { s: [0.98, 0.36, 1.6] }); B.box('metal', 0.256, 0.012, 0.8, 0, 0.742, -0.42, STEEL); for (const s of [-1, 1]) { B.ball('paint', 0.12, s * 0.075, 0.6, -0.27, PAINT, { s: [0.5, 0.9, 1.25] }); T(B, [s * 0.14, 0.76, -0.55], [s * 0.15, 0.87, -0.82], 0.011); T(B, [s * 0.15, 0.87, -0.82], [0, 0.88, -0.9], 0.011); }
      B.box('glow', 0.13, 0.055, 0.04, 0, 0.66, -0.94, '#d2352c'); B.box('solid', 0.2, 0.13, 0.012, 0, 0.47, -0.96, '#e6c33b'); for (const s of [-1, 1]) B.ball('glow', 0.032, s * 0.17, 0.68, -0.9, '#f0962c');
      for (const s of [-1, 1]) { T(B, [s * 0.1, 0.27, 0.02], [s * 0.27, 0.27, 0.02], 0.016, DARK, 'solid'); T(B, [s * 0.1, 0.34, -0.36], [s * 0.27, 0.36, -0.36], 0.014, DARK, 'solid'); }
    }, 0, 0, 0);
    this.standLeg = part(this.lean, (B) => T(B, [0, 0, 0], [0.16, -0.26, 0.04], 0.012), 0.06, 0.28, -0.08);
    this.fork = new THREE.Group(); this.fork.position.set(0, R, up); this.lean.add(this.fork);
    part(this.fork, (B) => { for (const s of [-1, 1]) { T(B, [s * 0.085, 0, 0], [s * 0.085, 0.3, -0.1], 0.026, '#8d9396'); T(B, [s * 0.085, 0.3, -0.1], [s * 0.085, 0.64, -0.215], 0.018); T(B, [s * 0.05, 0.66, -0.22], [s * 0.24, 0.74, -0.22], 0.012); T(B, [s * 0.24, 0.74, -0.22], [s * 0.36, 0.72, -0.34], 0.012); T(B, [s * 0.3, 0.733, -0.28], [s * 0.385, 0.713, -0.37], 0.02, RUBBER, 'solid'); T(B, [s * 0.24, 0.74, -0.22], [s * 0.31, 0.95, -0.2], 0.006); B.ball('metal', 0.055, s * 0.32, 0.97, -0.2, STEEL, { s: [1.15, 0.8, 0.25] }); B.ball('glow', 0.03, s * 0.17, 0.56, -0.1, '#f0962c'); }
      B.box('metal', 0.22, 0.035, 0.08, 0, 0.62, -0.21, '#8d9396'); B.box('metal', 0.22, 0.03, 0.07, 0, 0.46, -0.155, '#8d9396'); B.ball('paint', 0.115, 0, 0.57, -0.06, PAINT, { s: [1, 1, 1.05] }); B.add('metal', new THREE.TorusGeometry(0.1, 0.012, 6, 26), { y: 0.57, z: 0.03, color: STEEL }); B.ball('glow', 0.095, 0, 0.57, 0.015, '#fff6d8', { s: [1, 1, 0.45] }); B.cyl('solid', 0.05, 0.05, 0.05, 0, 0.72, -0.2, DARK, { seg: 16, rx: -0.5 }); }, 0, 0, 0);
    part(this.fork, (B) => fender(B, 0.7, 2.5), 0, 0, 0); this.front = part(this.fork, wheel, 0, 0, 0);
    this.crank = new THREE.Group(); this.lean.add(this.crank); this.pedals = [-1, 1].map((s) => mark(this.lean, s * 0.22, 0.27, 0.02)); this.grips = [-1, 1].map((s) => mark(this.fork, s * 0.355, 0.745, -0.35)); this.seat = mark(this.lean, 0, 0, -0.2); this.pillionSeat = mark(this.lean, 0, 0, -0.6); this.pegs = [-1, 1].map((s) => mark(this.lean, s * 0.23, 0.36, -0.34)); this.holds = [-1, 1].map((s) => mark(this.lean, s * 0.15, 1.12, -0.16));
  }
}
