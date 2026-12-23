/** Shortest walking routes over the real street network (A* on a few thousand junctions). */
export class Navigator {
  /** `extra` adds hand-placed paths: { points: [[x, z]...], links: [[a, b]...] }, where a link's end is a point number or an existing junction given as [x, z]. */
  constructor({ p, e }, extra) {
    if (extra) { const first = p.length / 2, near = ([x, z]) => { let b = 0, bd = Infinity; for (let i = 0; i < first; i++) { const d = Math.hypot(p[i * 2] / 10 - x, p[i * 2 + 1] / 10 - z); if (d < bd) { bd = d; b = i; } } return b; }, id = (v) => (Array.isArray(v) ? near(v) : first + v); e = [...e, ...extra.links.flatMap(([a, b]) => [id(a), id(b)])]; p = [...p, ...extra.points.flat().map((v) => v * 10)]; }
    const n = p.length / 2; this.x = Float32Array.from({ length: n }, (_, i) => p[i * 2] / 10); this.z = Float32Array.from({ length: n }, (_, i) => p[i * 2 + 1] / 10);
    this.links = Array.from({ length: n }, () => []); for (let i = 0; i < e.length; i += 2) { const [a, b] = [e[i], e[i + 1]], d = Math.hypot(this.x[a] - this.x[b], this.z[a] - this.z[b]); this.links[a].push([b, d]); this.links[b].push([a, d]); }
  }
  nearest(x, z) { let b = 0, bd = Infinity; for (let i = 0; i < this.x.length; i++) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }

  /** Returns { points: [[x, z]...], length } from one place to another. */
  route(ax, az, bx, bz) {
    const s = this.nearest(ax, az), t = this.nearest(bx, bz), n = this.x.length, g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n), heap = [[0, s]];
    const h = (i) => Math.hypot(this.x[i] - this.x[t], this.z[i] - this.z[t]); g[s] = 0;
    const push = (v) => { let i = heap.push(v) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top; };
    while (heap.length) { const [, i] = pop(); if (i === t) break; if (done[i]) continue; done[i] = 1; for (const [j, d] of this.links[i]) if (g[i] + d < g[j]) { g[j] = g[i] + d; from[j] = i; push([g[j] + h(j), j]); } }
    const pts = [[bx, bz]]; for (let i = t; i !== -1; i = from[i]) pts.push([this.x[i], this.z[i]]); pts.push([ax, az]); pts.reverse();
    // Skip the first junction when it lies behind you
    if (pts.length > 3) { const [p0, p1, p2] = pts, d02 = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]), d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); if (d02 < d12) pts.splice(1, 1); }
    let length = 0; for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { points: pts, length };
  }
}

/** Where you are along a route: distance off it, distance left, and a point a little ahead to steer for. */
export function follow(points, x, z, ahead = 20) {
  let best = Infinity, at = 0, t0 = 0; for (let i = 0; i < points.length - 1; i++) { const [ax, az] = points[i], [bx, bz] = points[i + 1], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(ax + ex * t - x, az + ez * t - z); if (d < best - 0.01) { best = d; at = i; t0 = t; } }
  const seg = (i) => Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]); let left = seg(at) * (1 - t0); for (let i = at + 1; i < points.length - 1; i++) left += seg(i);
  let i = at, t = t0, go = ahead; while (i < points.length - 2 && go > seg(i) * (1 - t)) { go -= seg(i) * (1 - t); i++; t = 0; } const L = seg(i) || 1; t = Math.min(1, t + go / L);
  return { off: best, left, index: at, aim: [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t] };
}
