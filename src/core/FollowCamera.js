import * as THREE from 'three';
import { angleDelta, clamp, damp, lerp } from './math.js';

/** Third-person camera: orbits the player, stays out of walls, and drifts behind the bike. */
export class FollowCamera {
  constructor(camera, collision, yaw) {
    Object.assign(this, { camera, collision, yaw, pitch: 0.2, zoom: 1, clear: 1, idle: 9, sensitivity: 1, invertY: false });
    this.target = new THREE.Vector3(); this.started = false;
  }
  rotate(dx, dy, scale = 0.0026) {
    this.yaw -= dx * scale * this.sensitivity; this.pitch = clamp(this.pitch + dy * scale * this.sensitivity * (this.invertY ? -1 : 1), -0.32, 1.25); this.idle = 0;
  }
  wheel(d) { this.zoom = clamp(this.zoom * Math.exp(d * 0.0011), 0.5, 1.9); }

  update(dt, player) {
    this.idle += dt; const riding = player.riding, v = player.speed;
    if (this.idle > (riding ? 0.9 : 1e9) && v > 1) { this.yaw += angleDelta(this.yaw, player.heading) * damp(1.5 + v * 0.13, dt); this.pitch = lerp(this.pitch, 0.19, damp(0.7, dt)); }
    const h = player.y + lerp(1.42, 1.5, player.blend), k = this.started ? damp(16, dt) : 1;
    this.target.set(lerp(this.target.x, player.x, k), lerp(this.target.y, h, this.started ? damp(9, dt) : 1), lerp(this.target.z, player.z, k)); this.started = true;
    const portrait = this.camera.aspect < 1, dist = lerp(4.1, 5.3, player.blend) * this.zoom * (portrait ? 1.12 : 1) + Math.min(v, 11) * 0.07 + Math.max(0, v - 11) * 0.03;
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp * dist, dy = Math.sin(this.pitch) * dist, dz = -Math.cos(this.yaw) * cp * dist, t = this.target;
    const free = this.collision.clearFraction(t.x, t.y, t.z, t.x + dx, t.y + dy, t.z + dz);
    this.clear = free < this.clear ? free : lerp(this.clear, free, damp(4, dt)); // snap in, ease out
    const c = Math.max(0.12, this.clear);
    this.camera.position.set(t.x + dx * c, Math.max(0.35, t.y + dy * c + 0.12), t.z + dz * c); this.camera.lookAt(t.x, t.y + 0.12, t.z);
    const fov = (portrait ? 68 : 56) + clamp(v - 3, 0, 8) * 0.9 + clamp(v - 11, 0, 14) * 0.55; if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = lerp(this.camera.fov, fov, damp(4, dt)); this.camera.updateProjectionMatrix(); }
  }
}
