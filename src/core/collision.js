/**
 * 2D collision world. Colliders are upright boxes, cylinders, polygons (real footprints) or walls.
 * A uniform grid keeps lookups cheap however large the city becomes.
 * This file has no Three.js dependency, so it can be unit tested in Node.
 */
const CELL = 12;

export class CollisionWorld {
  constructor() {
    this.grid = new Map();
  }

  addBox(x, z, w, d, { rot = 0, h = 10 } = {}) {
    const c = { type: 'box', x, z, hw: w / 2, hd: d / 2, cos: Math.cos(rot), sin: Math.sin(rot), h };
    const ex = Math.abs(c.cos) * c.hw + Math.abs(c.sin) * c.hd;
    const ez = Math.abs(c.sin) * c.hw + Math.abs(c.cos) * c.hd;
    return this.#insert(c, ex, ez);
  }

  addCircle(x, z, r, { h = 3 } = {}) {
    return this.#insert({ type: 'circle', x, z, r, h }, r, r);
  }

  /** Solid polygon. `ring` is a flat list x, z, x, z... in either winding. */
  addPolygon(ring, { h = 10 } = {}) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); }
    return this.#insert({ type: 'poly', ring, x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, h }, (x1 - x0) / 2, (z1 - z0) / 2);
  }
  /** Thin wall along a line, for railings and fences. */
  addWall(ax, az, bx, bz, r = 0.15, { h = 1.1 } = {}) { return this.#insert({ type: 'wall', ax, az, bx, bz, r, x: (ax + bx) / 2, z: (az + bz) / 2, h }, Math.abs(bx - ax) / 2 + r, Math.abs(bz - az) / 2 + r); }

  #insert(c, ex, ez) {
    for (let i = Math.floor((c.x - ex) / CELL); i <= Math.floor((c.x + ex) / CELL); i++)
      for (let j = Math.floor((c.z - ez) / CELL); j <= Math.floor((c.z + ez) / CELL); j++) {
        const k = i + ',' + j;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(c);
      }
    return c;
  }

  #near(x, z, r) {
    const out = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const c of this.grid.get(i + ',' + j) ?? []) out.add(c);
    return out;
  }

  /** Push a circle out of everything it overlaps. Returns the corrected point and the contact normal. */
  resolve(x, z, r) {
    let nx = 0, nz = 0, hit = false;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const c of this.#near(x, z, r)) {
        const p = PUSH[c.type](c, x, z, r);
        if (!p) continue;
        x += p.nx * p.depth; z += p.nz * p.depth;
        nx = p.nx; nz = p.nz; hit = moved = true;
      }
      if (!moved) break;
    }
    return { x, z, nx, nz, hit };
  }

  isFree(x, z, r) { return !this.resolve(x, z, r).hit; }

  /** Fraction (0..1) of a 3D segment that is clear of tall colliders. Used by the camera. */
  clearFraction(ax, ay, az, bx, by, bz, pad = 0.25) {
    let best = 1;
    const mid = Math.hypot(bx - ax, bz - az) / 2;
    for (const c of this.#near((ax + bx) / 2, (az + bz) / 2, mid + 0.5)) {
      if (c.h <= 2.4 || c.type === 'circle') continue;
      if (c.type !== 'box') {
        const n = c.type === 'wall' ? 1 : c.ring.length / 2, dx = bx - ax, dz = bz - az;
        for (let i = 0; i < n; i++) { const [px, pz, qx, qz] = c.type === 'wall' ? [c.ax, c.az, c.bx, c.bz] : [c.ring[i * 2], c.ring[i * 2 + 1], c.ring[((i + 1) % n) * 2], c.ring[((i + 1) % n) * 2 + 1]];
          const ex = qx - px, ez = qz - pz, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const t = ((px - ax) * ez - (pz - az) * ex) / den, u = ((px - ax) * dz - (pz - az) * dx) / den;
          if (t >= 0 && t < best && u >= -0.02 && u <= 1.02 && ay + (by - ay) * t < c.h + pad) best = Math.max(0, t - pad / (mid * 2 || 1)); }
        continue;
      }
      const lx = ax - c.x, lz = az - c.z, dx = bx - ax, dz = bz - az;
      const ox = lx * c.cos - lz * c.sin, oz = lx * c.sin + lz * c.cos;
      const vx = dx * c.cos - dz * c.sin, vz = dx * c.sin + dz * c.cos;
      let t0 = 0, t1 = best;
      const slab = (o, v, lo, hi) => {
        if (Math.abs(v) < 1e-8) return o >= lo && o <= hi;
        let a = (lo - o) / v, b = (hi - o) / v;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        return t0 <= t1;
      };
      if (slab(ox, vx, -c.hw - pad, c.hw + pad) && slab(oz, vz, -c.hd - pad, c.hd + pad)
        && slab(ay, by - ay, -1, c.h + pad)) best = Math.min(best, t0);
    }
    return best;
  }
}

const PUSH = { box: pushFromBox, circle: pushFromCircle, poly: pushFromPolygon, wall: pushFromWall };

function closest(ax, az, bx, bz, x, z) { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return [ax + ex * t, az + ez * t]; }

function pushFromPolygon(c, x, z, r) {
  if (Math.abs(x - c.x) > c.hw + r || Math.abs(z - c.z) > c.hd + r) return null;
  const { ring } = c, n = ring.length; let inside = false, best = Infinity, bx = 0, bz = 0, ex = 0, ez = 0;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    const [qx, qz] = closest(xi, zi, xj, zj, x, z), d = (qx - x) ** 2 + (qz - z) ** 2; if (d < best) { best = d; bx = qx; bz = qz; ex = xj - xi; ez = zj - zi; }
  }
  const d = Math.sqrt(best); if (!inside && d >= r) return null;
  let nx = inside ? bx - x : x - bx, nz = inside ? bz - z : z - bz; if (d > 1e-5) { nx /= d; nz /= d; } else { const L = Math.hypot(ex, ez) || 1; nx = ez / L; nz = -ex / L; }
  return { nx, nz, depth: (inside ? d + r : r - d) + 1e-4 };
}

function pushFromWall(c, x, z, r) { const [qx, qz] = closest(c.ax, c.az, c.bx, c.bz, x, z); return pushFromCircle({ x: qx, z: qz, r: c.r }, x, z, r); }

function pushFromBox(c, x, z, r) {
  // World -> box space (inverse of a Three.js rotation about Y)
  const dx = x - c.x, dz = z - c.z;
  const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
  const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz));
  let nx = lx - qx, nz = lz - qz, depth;
  const dist = Math.hypot(nx, nz);
  if (dist > 1e-6) {
    if (dist >= r) return null;
    nx /= dist; nz /= dist; depth = r - dist;
  } else {
    // Centre is inside the box: leave through the closest face
    const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
    if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; depth = px + r; }
    else { nx = 0; nz = Math.sign(lz) || 1; depth = pz + r; }
  }
  return { nx: nx * c.cos + nz * c.sin, nz: -nx * c.sin + nz * c.cos, depth: depth + 1e-4 };
}

function pushFromCircle(c, x, z, r) {
  const dx = x - c.x, dz = z - c.z, dist = Math.hypot(dx, dz), min = r + c.r;
  if (dist >= min) return null;
  if (dist < 1e-6) return { nx: 1, nz: 0, depth: min };
  return { nx: dx / dist, nz: dz / dist, depth: min - dist + 1e-4 };
}
