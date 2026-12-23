import * as THREE from 'three';

const col = new THREE.Color(), local = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler();
const pos = new THREE.Vector3(), scl = new THREE.Vector3(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
const tints = new Map();
const tintOf = (c) => { let t = tints.get(c); if (!t) { col.set(c); tints.set(c, (t = [col.r, col.g, col.b])); } return t; };
const UNIT = new THREE.BoxGeometry(1, 1, 1);

/** Growing vertex arrays for one draw call. */
class Group {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.i = []; }
  toGeometry() {
    const g = new THREE.BufferGeometry(), count = this.p.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, (x) => Math.max(-127, Math.min(127, Math.round(x * 127)))), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(this.c, (x) => Math.max(0, Math.min(65535, Math.round(x * 65535)))), 3, true));
    g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(this.l), 1));
    g.setIndex(new THREE.BufferAttribute(count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    return g;
  }
}

/**
 * Collects many small shapes into as few draw calls as possible. Surfaces that live in the
 * shared texture array (walls, paving, plain colours) all end up in a single mesh.
 */
export class GeometryBucket {
  constructor(library) { this.lib = library; this.groups = new Map(); this.frame = new THREE.Matrix4(); this.e = this.frame.elements; }

  /** Everything added afterwards is placed relative to this position and heading. */
  setFrame(x = 0, y = 0, z = 0, rotY = 0) { this.frame.makeRotationY(rotY).setPosition(x, y, z); return this; }

  #group(name) {
    const m = this.lib?.[name] ?? { key: name, layer: 0 };
    let g = this.groups.get(m.key); if (!g) this.groups.set(m.key, (g = new Group())); g.layer = m.layer; return g;
  }

  add(name, geometry, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, color = '#fff', fade = 1 } = {}) {
    const g = this.#group(name), sc = Array.isArray(s) ? s : [s, s, s], P = geometry.attributes.position, N = geometry.attributes.normal, U = geometry.attributes.uv, [r, gr, b] = tintOf(color);
    local.compose(pos.set(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz)), scl.set(...sc)).premultiply(this.frame); nm.getNormalMatrix(local);
    const base = g.p.length / 3; let lo = 0, hi = 1; if (fade !== 1) { lo = Infinity; hi = -Infinity; for (let i = 0; i < P.count; i++) { const q = P.getY(i); if (q < lo) lo = q; if (q > hi) hi = q; } hi = hi - lo || 1; }
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(local); g.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); g.n.push(v.x, v.y, v.z);
      if (U) g.u.push(U.getX(i), U.getY(i)); else g.u.push(0, 0);
      const k = fade === 1 ? 1 : fade + (1 - fade) * ((P.getY(i) - lo) / hi); g.c.push(r * k, gr * k, b * k); g.l.push(g.layer);
    }
    if (geometry.index) { const I = geometry.index.array; for (let i = 0; i < I.length; i++) g.i.push(base + I[i]); } else for (let i = 0; i < P.count; i++) g.i.push(base + i);
    return this;
  }

  /** Box resting on `y` rather than centred on it. */
  box(name, w, h, d, x, y, z, color, opts = {}) { return this.add(name, UNIT, { ...opts, s: [w, h, d], x, y: y + h / 2, z, color }); }
  cyl(name, r0, r1, h, x, y, z, color, opts = {}) { return this.add(name, new THREE.CylinderGeometry(r0, r1, h, opts.seg ?? 10), { ...opts, x, y: y + h / 2, z, color }); }
  ball(name, r, x, y, z, color, opts = {}) { return this.add(name, new THREE.SphereGeometry(r, opts.seg ?? 14, opts.rows ?? 10), { ...opts, x, y, z, color }); }
  /** Cylinder running between two points: bicycle tubes, wires, branches. */
  tube(name, r, a, b, color, seg = 7) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), dir = vb.clone().sub(va), g = new THREE.CylinderGeometry(r, r, dir.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); const m = va.add(vb).multiplyScalar(0.5);
    return this.add(name, g, { x: m.x, y: m.y, z: m.z, color });
  }

  /** Upright panel facing +Z in the current frame, written directly because walls are the most common shape. */
  quad(name, w, h, x, y, z, { uv = [0, 0, 1, 1], ry = 0, color = '#fff', fade = 1 } = {}) {
    const g = this.#group(name), e = this.e, base = g.p.length / 3, c = Math.cos(ry), s = Math.sin(ry), [r, gr, b] = tintOf(color), nx = e[0] * s + e[8] * c, nz = e[2] * s + e[10] * c;
    for (let k = 0; k < 4; k++) { const a = (k & 1 ? 0.5 : -0.5) * w, lx = x + a * c, lz = z - a * s, ly = y + (k > 1 ? h : 0), f = k > 1 ? 1 : fade;
      g.p.push(e[0] * lx + e[8] * lz + e[12], ly + e[13], e[2] * lx + e[10] * lz + e[14]); g.n.push(nx, 0, nz); g.u.push(uv[k & 1 ? 2 : 0], uv[k > 1 ? 3 : 1]); g.c.push(r * f, gr * f, b * f); g.l.push(g.layer); }
    g.i.push(base, base + 1, base + 3, base, base + 3, base + 2); return this;
  }

  /** Free quad from four world-space corners (counter-clockwise from the front). */
  face(name, a, b, c, d, color = '#fff', uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const g = this.#group(name), base = g.p.length / 3, [r, gr, bl] = tintOf(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    [a, b, c, d].forEach((q, k) => { g.p.push(q[0], q[1], q[2]); g.n.push(nx, ny, nz); g.u.push(uv[k * 2], uv[k * 2 + 1]); g.c.push(r, gr, bl); g.l.push(g.layer); });
    g.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }

  /** Flat polygon at height y, facing up. Rings are arrays of Vector2 holding x and z. */
  flat(name, outer, holes, y, scale, color = '#fff') {
    const g = this.#group(name), base = g.p.length / 3, [r, gr, b] = tintOf(color), tri = THREE.ShapeUtils.triangulateShape(outer, holes);
    const all = holes.length ? outer.concat(...holes) : outer; for (const q of all) { g.p.push(q.x, y, q.y); g.n.push(0, 1, 0); g.u.push(q.x / scale, -q.y / scale); g.c.push(r, gr, b); g.l.push(g.layer); }
    for (const [i, j, k] of tri) { const A = all[i], B = all[j], C = all[k]; if ((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) < 0) g.i.push(base + i, base + j, base + k); else g.i.push(base + i, base + k, base + j); }
    return this;
  }

  /** Pitched roof with the ridge along X. */
  gable(name, w, h, d, x, y, z, color, opts = {}) {
    const a = w / 2, b = d / 2, L = Math.hypot(b, h) / 1.5, U = w / 1.5, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-a, 0, b, a, 0, b, a, h, 0, -a, h, 0, a, 0, -b, -a, 0, -b, -a, h, 0, a, h, 0, a, 0, b, a, 0, -b, a, h, 0, -a, 0, -b, -a, 0, b, -a, h, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, U, 0, U, L, 0, L, 0, 0, U, 0, U, L, 0, L, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13]); g.computeVertexNormals();
    return this.add(name, g, { ...opts, x, y, z, color });
  }

  build(materials, parent, { cast = true, receive = true } = {}) {
    for (const [key, group] of this.groups) {
      if (!group.i.length) continue; const m = materials[key]; if (!m) throw new Error('Unknown material ' + key);
      const mesh = new THREE.Mesh(group.toGeometry(), m); mesh.castShadow = cast && !m.userData.noShadow; mesh.receiveShadow = receive; mesh.name = key; mesh.matrixAutoUpdate = false; parent.add(mesh);
    }
    this.groups.clear(); return parent;
  }
  /** One geometry for instanced props that use a single material. */
  toGeometry() { const g = [...this.groups.values()][0].toGeometry(); this.groups.clear(); return g; }
}
