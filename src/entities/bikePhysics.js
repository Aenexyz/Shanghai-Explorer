import { clamp, damp, lerp, angleDelta } from '../core/math.js';

export const BIKE = { wheelbase: 1.06, top: 40 / 3.6, reverse: 1.3, accel: 3.6, brake: 9.5, radius: 0.3 };

export const newBikeState = (x, z, heading) => ({ x, z, heading, speed: 0, steer: 0, lean: 0, wheel: 0, crank: 0, impact: 0, kerb: 0 });

/**
 * Bicycle model: speed along the heading, turning set by steering angle and wheelbase.
 * `input` = { throttle 0..1, brake 0..1, steer -1..1 (right positive), boost }.
 */
export function stepBike(s, input, dt, collision, spec = BIKE) {
  const { top, accel, wheelbase } = spec; // 40 km/h; Shift gets there sooner, not faster
  s.impact = 0;
  if (input.brake > 0) {
    if (s.speed > 0.05) s.speed = Math.max(0, s.speed - BIKE.brake * input.brake * dt);
    else s.speed = Math.max(-BIKE.reverse, s.speed - 1.6 * input.brake * dt); // walk it backwards
  } else if (input.throttle > 0) {
    if (s.speed < 0) s.speed = Math.min(0, s.speed + BIKE.brake * dt);
    s.speed = s.speed > top ? Math.max(top, s.speed - 6 * dt) : Math.min(top, s.speed + accel * input.throttle * (1 - Math.pow(clamp(s.speed / top, 0, 1), 2) * 0.96) * dt * (input.boost ? 1.6 : 1));
  } else {
    const drag = (0.32 + 0.045 * Math.abs(s.speed)) * dt * 1.6;
    s.speed = Math.abs(s.speed) <= drag ? 0 : s.speed - Math.sign(s.speed) * drag;
  }

  const v = Math.abs(s.speed), maxSteer = v < 9 ? lerp(0.62, 0.105, Math.sqrt(v / 9)) : 0.105 * Math.pow(9 / v, 1.45); // faster means wider turns
  s.steer = lerp(s.steer, input.steer * maxSteer, damp(v > 4 ? 6 : 9, dt));
  const yawRate = (s.speed / wheelbase) * Math.tan(s.steer);
  s.heading -= yawRate * dt; // heading grows anticlockwise, right turns reduce it
  s.lean = lerp(s.lean, clamp(Math.atan((s.speed * yawRate) / 9.81), -0.5, 0.5), damp(7, dt));

  const fx = Math.sin(s.heading), fz = Math.cos(s.heading), h = wheelbase / 2 - 0.06;
  s.x += fx * s.speed * dt; s.z += fz * s.speed * dt;

  if (collision) {
    const f = collision.resolve(s.x + fx * h, s.z + fz * h, BIKE.radius), r = collision.resolve(s.x - fx * h, s.z - fz * h, BIKE.radius);
    if (f.hit || r.hit) {
      const c = f.hit ? f : r, into = -(fx * c.nx + fz * c.nz) * Math.sign(s.speed || 1);
      if (into > 0) { s.impact = into * v; s.speed *= Math.max(0, 1 - into * 1.1); }
      const turned = Math.atan2(f.x - r.x, f.z - r.z);
      if (Math.abs(angleDelta(s.heading, turned)) < 0.6) s.heading = turned;
      s.x = (f.x + r.x) / 2; s.z = (f.z + r.z) / 2;
    }
  }
  s.wheel += (s.speed * dt) / 0.34;
  if (input.throttle > 0 && s.speed >= 0) s.crank += (clamp(s.speed, 1.2, 9) * dt) / 0.34 / 2.3; // freewheels otherwise
  else if (s.speed < 0) s.crank += (s.speed * dt) / 0.34 / 2.3;
  return s;
}
