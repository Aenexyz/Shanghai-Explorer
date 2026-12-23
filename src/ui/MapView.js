import { clamp } from '../core/math.js';

const FONT = '"Overpass Variable","PingFang SC","Noto Sans SC",sans-serif', TILE = 320;

/** Minimap and full map, drawn from the same data as the 3D city. */
export class MapView {
  constructor(mini, big, data, onPick) {
    Object.assign(this, { mini, big, onPick, view: { x: 0, z: 0, s: 0.5 } }); this.setDistrict(data, []); this.#gestures();
  }
  setDistrict(data, places, doors = []) { this.data = data; this.places = places; this.doors = doors; this.tiles = new Map(); this.S = data.meta.chunk; this.last = null; }
  static fit(c) { const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } return d; }

  #rings(g, polys, fill) { g.fillStyle = fill; for (const p of polys ?? []) { g.beginPath(); for (const r of p) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r[i], r[i + 1]); g.closePath(); } g.fill('evenodd'); } }
  #chunk(g, d, water = true) { this.#rings(g, d.r, '#ffffff'); this.#rings(g, d.g, '#fbdcc8'); this.#rings(g, d.s, '#f2f2ef'); this.#rings(g, d.v, '#b5d99a'); this.#rings(g, d.h, '#d9cfbd'); this.#rings(g, d.a, '#d4d8dc'); if (water) { this.#rings(g, d.w, '#7cc0dc'); this.#rings(g, d.o, '#7cc0dc'); } }
  #houses(g, d) { for (const b of d.b ?? []) this.#rings(g, [b.length > 6 ? [b[0], ...b[6]] : [b[0]]], b[2] === 'temple' ? '#dba793' : b[2] === 'terminal' ? '#9dbfd6' : b[1] > 600 ? '#a9bcc9' : '#c3cad0'); }

  /** Minimap ground is cached per chunk, a few tiles at a time. */
  #tile(i, j) {
    const k = i + ',' + j; let t = this.tiles.get(k); if (t !== undefined) return t; const d = this.data.chunks[k]; if (!d) { this.tiles.set(k, null); return null; }
    t = document.createElement('canvas'); t.width = t.height = TILE; const g = t.getContext('2d'); g.fillStyle = '#e6e6e0'; g.fillRect(0, 0, TILE, TILE); g.scale(TILE / this.S / 10, TILE / this.S / 10); g.translate(-i * this.S * 10, -j * this.S * 10); this.#chunk(g, d);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const n = this.data.chunks[i + a + ',' + (j + b)]; if (n) this.#houses(g, n); } if (this.tiles.size > 60) this.tiles.delete(this.tiles.keys().next().value); this.tiles.set(k, t); return t;
  }
  #pin(g, x, y, r, color, ring = '#fff') { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = r * 0.36; g.strokeStyle = ring; g.stroke(); }
  #bike(g, x, y, s) { g.save(); g.translate(x, y); g.fillStyle = '#0f7f86'; g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s * 0.17; g.beginPath(); g.arc(-s * 0.4, s * 0.2, s * 0.26, 0, 7); g.moveTo(s * 0.66, s * 0.2); g.arc(s * 0.4, s * 0.2, s * 0.26, 0, 7); g.moveTo(-s * 0.4, s * 0.2); g.lineTo(-s * 0.12, -s * 0.3); g.lineTo(s * 0.26, -s * 0.3); g.lineTo(s * 0.4, s * 0.2); g.stroke(); g.restore(); }
  #me(g, x, y, a, s) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath(); g.fillStyle = '#0b4ea2'; g.strokeStyle = '#fff'; g.lineWidth = s * 0.28; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
  #hotel(g, x, y, r, found) { g.fillStyle = found ? '#0a7a4b' : '#5d1420'; g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.4); g.fill(); g.strokeStyle = '#f6d98d'; g.lineWidth = r * 0.3; g.beginPath(); g.moveTo(x - r * 0.4, y - r * 0.55); g.lineTo(x - r * 0.4, y + r * 0.55); g.moveTo(x + r * 0.4, y - r * 0.55); g.lineTo(x + r * 0.4, y + r * 0.55); g.moveTo(x - r * 0.4, y); g.lineTo(x + r * 0.4, y); g.stroke(); }
  #metro(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#12324f'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.26; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - r * 0.42, y - r * 0.5, r * 0.84, r * 0.8, r * 0.2); g.fill(); g.fillStyle = '#12324f'; g.fillRect(x - r * 0.28, y - r * 0.32, r * 0.56, r * 0.28); g.strokeStyle = '#fff'; g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.62); g.lineTo(x - r * 0.12, y + r * 0.3); g.moveTo(x + r * 0.3, y + r * 0.62); g.lineTo(x + r * 0.12, y + r * 0.3); g.stroke(); }
  #local(g, x, y, r, locked) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = locked ? '#8a949c' : '#e8590c'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.28; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - r * 0.28, r * 0.27, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + r * 0.62, r * 0.5, Math.PI, 0); g.fill(); }
  #path(g, route, to, w) { if (!route) return; g.lineJoin = g.lineCap = 'round'; for (const [c, k] of [['#fff', 1.9], ['#1f6fd0', 1]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); route.points.forEach((p, i) => { if (i < route.index) return; g[i === route.index ? 'moveTo' : 'lineTo'](...to(p[0], p[1])); }); g.stroke(); } }

  drawMini(player, yaw, game) {
    const { target, found, route, isHotelFound } = game;
    const c = this.mini, d = MapView.fit(c), g = c.getContext('2d'), R = c.width / 2, s = R / 85, rot = yaw - Math.PI, S = this.S; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e6e6e0'; g.fillRect(0, 0, c.width, c.height);
    g.translate(R, R); g.rotate(rot); g.scale(s, s); g.translate(-player.x, -player.z); const i0 = Math.floor((player.x - 90) / S), i1 = Math.floor((player.x + 90) / S), j0 = Math.floor((player.z - 90) / S), j1 = Math.floor((player.z + 90) / S);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const t = this.#tile(i, j); if (t) g.drawImage(t, i * S, j * S, S + 0.15, S + 0.15); } g.setTransform(1, 0, 0, 1, 0, 0);
    const cs = Math.cos(rot), sn = Math.sin(rot), raw = (x, z) => { const a = (x - player.x) * s, b = (z - player.z) * s; return [R + a * cs - b * sn, R + a * sn + b * cs]; }, to = (x, z, keep) => { let [a, b] = raw(x, z); a -= R; b -= R; const L = Math.hypot(a, b), m = R - 9 * d; if (L > m) { if (!keep) return null; a *= m / L; b *= m / L; } return [R + a, R + b]; };
    this.#path(g, route, raw, 3 * d);
    this.data.hotels.forEach((h, i) => { const q = to(h[0] / 10, h[1] / 10); if (q) this.#hotel(g, ...q, 5 * d, isHotelFound(i)); });
    for (const m of this.doors) { const q = to(m.x, m.z); if (q) this.#metro(g, ...q, 7 * d); } for (const p of this.places) if (p !== target) { const q = to(p.x, p.z); if (q) this.#pin(g, ...q, 4.5 * d, found.has(p.id) ? '#0a7a4b' : '#8d2a22'); }
    for (const p of game.people ?? []) { const q = to(p.x, p.z, true); this.#local(g, ...q, 7 * d, p.locked); }
    if (!player.riding) this.#bike(g, ...to(player.bike.state.x, player.bike.state.z, true), 7.5 * d); const goal = game.goal ?? target; if (goal) this.#pin(g, ...to(goal.x, goal.z, true), 5.5 * d, '#ffc629', '#12233a'); this.#me(g, R, R, Math.PI - player.heading + rot, 9 * d); return rot;
  }

  open(player) { const c = this.big, d = MapView.fit(c); this.view = { x: player.x, z: player.z, s: (d * Math.min(c.clientWidth, c.clientHeight)) / d / 620 }; this.#limit(); }
  #limit() { const v = this.view, [x0, z0, x1, z1] = this.data.meta.play, c = this.big; v.s = clamp(v.s, Math.min(c.clientWidth / (x1 - x0 + 300), c.clientHeight / (z1 - z0 + 300)), 3); v.x = clamp(v.x, x0, x1); v.z = clamp(v.z, z0, z1); }
  zoom(k, cx = this.big.clientWidth / 2, cy = this.big.clientHeight / 2) { const v = this.view, w = this.big.clientWidth / 2, h = this.big.clientHeight / 2, x = v.x + (cx - w) / v.s, z = v.z + (cy - h) / v.s; v.s *= k; this.#limit(); v.x = x - (cx - w) / v.s; v.z = z - (cy - h) / v.s; this.#limit(); this.redraw(); }
  redraw() { if (!this.pending) { this.pending = true; requestAnimationFrame(() => { this.pending = false; if (this.last) this.drawBig(this.last); }); } }

  drawBig(game) {
    this.last = game; const { player, target, found, isHotelFound, route } = game, c = this.big, d = MapView.fit(c), g = c.getContext('2d'), v = this.view, s = v.s * d, ox = c.width / 2 - v.x * s, oz = c.height / 2 - v.z * s, to = (x, z) => [ox + x * s, oz + z * s], seen = (k) => { const [i, j] = k.split(',').map(Number), [a, b] = to(i * this.S, j * this.S), w = this.S * s; return a < c.width + w && a > -2 * w && b < c.height + w && b > -2 * w; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e6e6e0'; g.fillRect(0, 0, c.width, c.height); g.setTransform(s / 10, 0, 0, s / 10, ox, oz); const vis = Object.entries(this.data.chunks).filter(([k]) => seen(k)); for (const [, q] of vis) this.#chunk(g, q, false); this.#rings(g, this.data.map.l, '#7cc0dc'); for (const [, q] of vis) this.#houses(g, q);
    g.fillStyle = '#9fb3c8'; for (const k of this.data.decks) { const [f, w] = k; g.lineCap = 'butt'; for (const [c, e] of [['#c9ced2', 14], ['#fff6df', 0]]) { g.strokeStyle = c; g.lineWidth = w + e; g.beginPath(); for (let i = 0; i < f.length; i += 2) g[i ? 'lineTo' : 'moveTo'](f[i], f[i + 1]); g.stroke(); } } for (const b of this.data.sky) this.#rings(g, [[b[0]]], '#b4c3d1'); g.setTransform(1, 0, 0, 1, 0, 0);
    const [x0, z0, x1, z1] = this.data.meta.play; g.strokeStyle = 'rgba(200,50,43,.75)'; g.lineWidth = 2 * d; g.setLineDash([8 * d, 6 * d]); g.strokeRect(...to(x0, z0), (x1 - x0) * s, (z1 - z0) * s); g.setLineDash([]);
    this.#labels(g, d, s, to); this.#path(g, route, to, 4.5 * d); g.textAlign = 'center'; g.textBaseline = 'middle';
    this.hits = []; this.data.hotels.forEach((h, i) => { const q = to(h[0] / 10, h[1] / 10), r = (v.s > 0.45 ? 7 : 4) * d; this.#hotel(g, ...q, r, isHotelFound(i)); this.hits.push([q[0] / d, q[1] / d, { hotel: i }]); });
    for (const m of this.doors) { const q = to(m.x, m.z); this.#metro(g, ...q, (v.s > 0.45 ? 10 : 7) * d); }
    this.places.forEach((p, i) => { const q = to(p.x, p.z), on = p === target; this.#pin(g, ...q, 11 * d, on ? '#ffc629' : found.has(p.id) ? '#0a7a4b' : '#8d2a22'); g.fillStyle = on ? '#12233a' : '#fff'; g.font = `800 ${12 * d}px ${FONT}`; g.fillText(i + 1, q[0], q[1] + d); this.hits.push([q[0] / d, q[1] / d, { place: p }]); });
    if (target?.hotel !== undefined && target.district === game.city.id) this.#pin(g, ...to(target.x, target.z), 9 * d, '#ffc629', '#12233a');
    for (const p of game.passengers?.marks ?? []) this.#local(g, ...to(p.x, p.z), 9 * d, p.locked); if (target?.ride) this.#pin(g, ...to(target.x, target.z), 9 * d, '#ffc629', '#12233a');
    if (!player.riding) this.#bike(g, ...to(player.bike.state.x, player.bike.state.z), 9 * d); this.#me(g, ...to(player.x, player.z), Math.PI - player.heading, 12 * d);
  }
  #labels(g, d, s, to) {
    const used = [], once = new Map(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const [zh, kind, , pts] of this.data.streets) { if (!zh || (kind === 2 && s / d < 0.6)) continue; let best = null; for (let i = 0; i + 3 < pts.length; i += 2) { const a = to(pts[i] / 10, pts[i + 1] / 10), b = to(pts[i + 2] / 10, pts[i + 3] / 10), L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (x < 30 * d || y < 14 * d || x > g.canvas.width - 30 * d || y > g.canvas.height - 14 * d) continue; if (!best || L > best.L) best = { L, x, y, a: Math.atan2(b[1] - a[1], b[0] - a[0]), zh, kind }; } if (best && (!once.has(zh) || once.get(zh).L < best.L)) once.set(zh, best); }
    for (const l of [...once.values()].sort((a, b) => (a.kind === 2) - (b.kind === 2) || b.L - a.L)) { const px = (l.kind === 2 ? 11 : 13) * d, text = s / d > 0.8 && this.data.names[l.zh] ? `${l.zh} ${this.data.names[l.zh]}` : l.zh; g.font = `700 ${px}px ${FONT}`; const w = g.measureText(text).width / 2 + 5 * d; if (l.L * 2.2 < w || used.some((u) => Math.hypot(u[0] - l.x, u[1] - l.y) < u[2] * 0.75 + w * 0.75)) continue; used.push([l.x, l.y, w]); g.save(); g.translate(l.x, l.y); let a = l.a; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; g.rotate(a); g.lineWidth = 3.5 * d; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(text, 0, 0); g.fillStyle = '#3d4b59'; g.fillText(text, 0, 0); g.restore(); }
  }

  /** Drag to pan, pinch or wheel to zoom, tap to choose. */
  #gestures() {
    const c = this.big, pts = new Map(); let moved = 0, gap = 0; const at = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', (e) => { try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ } pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0; gap = 0; });
    c.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const q = at(e); if (pts.size === 1) { this.view.x -= (q[0] - p[0]) / this.view.s; this.view.z -= (q[1] - p[1]) / this.view.s; moved += Math.hypot(q[0] - p[0], q[1] - p[1]); this.#limit(); this.redraw(); } pts.set(e.pointerId, q); if (pts.size === 2) { const [a, b] = [...pts.values()], L = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; if (gap) this.zoom(L / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = L; } });
    const up = (e) => { const q = at(e), had = pts.delete(e.pointerId); gap = 0; if (!had || e.type !== 'pointerup' || moved > 8 || pts.size) return; let best = null, bd = 24; for (const [x, y, hit] of this.hits ?? []) { const k = Math.hypot(x - q[0], y - q[1]) - (hit.place ? 6 : 0); if (k < bd) { bd = k; best = hit; } } if (best) this.onPick(best); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), ...at(e)); }, { passive: false });
  }
}
