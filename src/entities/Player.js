import * as THREE from 'three';
import { Character } from './Character.js';
import { angleDelta, clamp, damp, lerp } from '../core/math.js';

export const WALK = { walk: 2.1, run: 5.4, radius: 0.32, swapTime: 0.55 };
const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);

/** Owns the walking / riding state machine. */
export class Player {
  constructor(scene, lib, city, bike, spawn) {
    this.city = city; this.bike = bike; this.character = new Character(scene, lib);
    Object.assign(this, { x: spawn.x, z: spawn.z, y: 0.15, heading: spawn.heading, vx: 0, vz: 0, mode: 'walk', blend: 0, distance: 0 });
    this.events = {};
  }
  get riding() { return this.mode === 'bike'; }
  get speed() { return this.riding ? Math.abs(this.bike.speed) : Math.hypot(this.vx, this.vz); }
  get bikeDistance() { return Math.hypot(this.bike.state.x - this.x, this.bike.state.z - this.z); }

  /** One button does it all: get on, get off, or have a distant bike brought over first. */
  toggleBike() {
    if (this.blend > 0.02 && this.blend < 0.98) return null;
    if (this.riding) return this.#dismount();
    let result = 'mounted';
    if (this.bikeDistance > 3) { if (!this.#fetchBike()) return 'blocked'; result = 'fetched'; }
    this.mode = 'bike'; this.bike.ridden = true; this.vx = this.vz = 0; this.bike.state.speed = 0;
    return result;
  }

  #fetchBike() {
    const c = this.city.collision, fits = (x, z, h) => [-0.47, 0, 0.47].every((o) => c.isFree(x + Math.sin(h) * o, z + Math.cos(h) * o, 0.31));
    for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI / 4]) for (const r of [0.9, 1.4]) for (let i = 0; i < 8; i++) {
      const h = this.heading + turn, a = this.heading - Math.PI / 2 + (i * Math.PI) / 4, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r;
      if (fits(x, z, h)) { this.bike.place(x, z, h); return true; }
    }
    return false;
  }

  #dismount() {
    const { bike } = this, s = bike.state, c = this.city.collision;
    for (const [side, along] of [[1, 0], [-1, 0], [1, -0.8], [-1, -0.8], [0, -1.1], [0, 1.2]]) { // left first, as in real life
      const x = s.x + Math.cos(s.heading) * side * 0.72 + Math.sin(s.heading) * along, z = s.z - Math.sin(s.heading) * side * 0.72 + Math.cos(s.heading) * along;
      if (!c.isFree(x, z, WALK.radius)) continue;
      Object.assign(this, { x, z, heading: s.heading, mode: 'walk', vx: 0, vz: 0 }); s.speed = 0; s.steer = 0; bike.ridden = false; return 'dismounted';
    }
    return 'blocked';
  }

  update(dt, input, cameraYaw) {
    const { bike, city } = this;
    this.blend = clamp(this.blend + ((this.riding ? 1 : -1) * dt) / WALK.swapTime, 0, 1);
    const settling = this.blend > 0 && this.blend < 1;

    if (this.riding) {
      const ready = this.blend === 1;
      bike.update(dt, ready ? input : { throttle: 0, brake: 0, steer: 0 }, city);
      this.distance += Math.abs(bike.speed) * dt; if (ready) { this.x = bike.state.x; this.z = bike.state.z; this.heading = bike.state.heading; }
    } else {
      bike.sync(dt, city);
      // Camera-relative walking
      const f = input.moveY, r = input.moveX, amount = settling ? 0 : Math.min(1, Math.hypot(f, r)), top = (input.run ? WALK.run : WALK.walk) * amount;
      const s = Math.sin(cameraYaw), c = Math.cos(cameraYaw), len = Math.hypot(f, r) || 1, tx = ((s * f - c * r) / len) * top, tz = ((c * f + s * r) / len) * top;
      const k = damp(amount ? 9 : 12, dt); this.vx = lerp(this.vx, tx, k); this.vz = lerp(this.vz, tz, k);
      if (Math.hypot(this.vx, this.vz) < 0.02) this.vx = this.vz = 0;
      const steps = Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.15) || 1, ox = this.x, oz = this.z;
      for (let i = 0; i < steps; i++) {
        const hit = city.collision.resolve(this.x + (this.vx * dt) / steps, this.z + (this.vz * dt) / steps, WALK.radius); this.x = hit.x; this.z = hit.z;
        const b = this.#bikePush(); if (b) { this.x = b.x; this.z = b.z; }
        if (hit.hit) { const into = this.vx * hit.nx + this.vz * hit.nz; if (into < 0) { this.vx -= into * hit.nx; this.vz -= into * hit.nz; } } // slide along walls
      }
      this.distance += Math.hypot(this.x - ox, this.z - oz);
      if (amount > 0.05) this.heading += angleDelta(this.heading, Math.atan2(tx, tz)) * damp(11, dt);
    }
    this.y = lerp(this.y, city.heightAt(this.x, this.z), damp(18, dt));
    this.#animate(dt);
  }

  /** The parked bike is solid too. */
  #bikePush() {
    if (this.blend > 0) return null;
    const s = this.bike.state, fx = Math.sin(s.heading), fz = Math.cos(s.heading), dx = this.x - s.x, dz = this.z - s.z, t = clamp(dx * fx + dz * fz, -0.7, 0.7);
    const nx = dx - fx * t, nz = dz - fz * t, d = Math.hypot(nx, nz), min = 0.4; if (d >= min || d < 1e-5) return null;
    return this.city.collision.resolve(this.x + (nx / d) * (min - d), this.z + (nz / d) * (min - d), WALK.radius);
  }

  #animate(dt) {
    const { character: ch, bike } = this, root = ch.root, t = this.blend * this.blend * (3 - 2 * this.blend);
    const pose = ch.walkPose(this.riding ? 0 : Math.hypot(this.vx, this.vz), dt);
    root.position.set(this.x, this.y, this.z); root.quaternion.setFromAxisAngle(up, this.heading);
    if (t > 0) {
      bike.root.updateMatrixWorld(true); bike.seat.getWorldPosition(p0); bike.seat.getWorldQuaternion(q0);
      root.position.lerp(p0, t); root.position.y += Math.sin(t * Math.PI) * 0.16; root.quaternion.slerp(q0, t); ch.ridePose(bike, t, pose);
    } else { ch.legs.forEach((l) => (l.thigh.rotation.z = 0)); ch.apply(pose); }
  }

  teleport(x, z, heading) { if (this.riding) this.bike.place(x, z, heading); Object.assign(this, { x, z, heading, vx: 0, vz: 0 }); }
}
