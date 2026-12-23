import { seeded } from '../core/math.js';
import { FACADES, SHOPS, TEX } from './textures.js';

/**
 * Painted surfaces. Every surface is drawn three times at once: colour, height and gloss. The height
 * picture becomes real depth in surface.js, so nothing here fakes light or shadow.
 */
const FONT = '"Overpass Variable","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
export const WALL = 245, GLASS = 112, DEPTH = 0.4; // heights run 0-255 over DEPTH metres

const layerCanvas = (S) => { const c = document.createElement('canvas'); c.width = c.height = Math.round(S * TEX); const g = c.getContext('2d', { willReadFrequently: true }); g.scale(TEX, TEX); return g; };
class Pen {
  constructor(S, base, height = WALL, gloss = 245) { this.S = S; this.g = layerCanvas(S); this.h = layerCanvas(S); this.m = layerCanvas(S); this.r(0, 0, S, S, base, height, gloss); }
  /** Rectangle: colour, height and matte value. Leave one null to keep what is there. */
  r(x, y, w, h, c, z = null, m = null) { if (c) { this.g.fillStyle = c; this.g.fillRect(x, y, w, h); } if (z !== null) { this.h.fillStyle = `rgb(${z},${z},${z})`; this.h.fillRect(x, y, w, h); } if (m !== null) { this.m.fillStyle = `rgb(${m},${m},${m})`; this.m.fillRect(x, y, w, h); } return this; }
  path(fn, c, z = null, m = null) { for (const [q, f] of [[this.g, c], [this.h, z === null ? null : `rgb(${z},${z},${z})`], [this.m, m === null ? null : `rgb(${m},${m},${m})`]]) { if (!f) continue; q.fillStyle = f; q.beginPath(); fn(q); q.fill(); } return this; }
  each(fn) { fn(this.g); fn(this.h); fn(this.m); return this; }
  at(x, y, fn) { this.each((q) => { q.save(); q.translate(x, y); q.beginPath(); q.rect(0, 0, 256, 256); q.clip(); }); fn(); this.each((q) => q.restore()); }
}
const grey = (v, a) => `rgba(${v},${v},${v},${a})`;

export function facade(style) {
  const S = 256, P = new Pen(1024, '#fff'), rnd = seeded(style.length * 131 + style.charCodeAt(0)), R = P.r.bind(P);
  /** One pane. The colour is only what a window averages out to from far away. */
  const glass = (x, y, w, h, z = GLASS, pale = 0.28) => { const l = rnd(); R(x, y, w, h, l < pale ? `hsl(${35 + rnd() * 20} 9% ${42 + rnd() * 14}%)` : `hsl(${200 + rnd() * 14} 16% ${17 + rnd() * 13}%)`, z, 0); };
  const window = (x, y, w, h, { frame = '#3b3f40', cols = 2, bars = [0.3], t = 5, z = GLASS, gloss = 150 } = {}) => { R(x, y, w, h, frame, z + 26, gloss); const e = [0, ...bars, 1], cw = (w - t * 2) / cols; for (let i = 0; i < cols; i++) for (let k = 0; k + 1 < e.length; k++) { const a = y + t + (h - t * 2) * e[k], b = y + t + (h - t * 2) * e[k + 1]; glass(x + t + i * cw + (i ? t / 2 : 0), a + (k ? t / 2 : 0), cw - (i ? t / 2 : 0) - (i < cols - 1 ? t / 2 : 0), b - a - (k ? t / 2 : 0) - (k + 2 < e.length ? t / 2 : 0), z); } };
  const blocks = (rows, wide, tone, joint, spread, dz = 5) => { const h = S / rows, w = S / wide; R(0, 0, S, S, joint, WALL - dz); for (let j = 0; j < rows; j++) for (let i = -1; i < wide; i++) { const o = j % 2 ? w / 2 : 0, v = rnd(), x = i * w + o; if (x >= S) continue; const c = tone(v * spread, j); R(x + 1.1, j * h + 1.1, w - 2.2, h - 2.2, c, WALL - Math.round(rnd() * 2)); if (x < 0) R(x + S + 1.1, j * h + 1.1, w - 2.2, h - 2.2, c); } };

  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) P.at(i * S, j * S, () => {
    if (style === 'brick') { // Shanghai grey brick with red courses, 7 cm a course
      const red = '#936a5a', ash = '#85817a'; R(0, 0, S, S, j % 2 ? red : ash); R(0, 0, S, 18, red); R(0, 226, S, 30, red); R(0, 110, S, 11, red);
      const stone = '#b9b0a0'; R(62, 30, 132, 20, stone, 255, 222); R(68, 50, 120, 152, stone, 249, 222); R(56, 200, 144, 12, '#aaa191', 255, 222); window(80, 58, 96, 140, { frame: '#5b2a1f', cols: 2, bars: [0.26, 0.63], gloss: 200 });
      if ((i + j) % 3) for (const x of [30, 180]) { R(x, 56, 46, 144, '#4b5d54', 252, 200); for (let k = 0; k < 17; k++) R(x + 5, 62 + k * 8, 36, 5, '#3e4e46', 243, 200); }
    } else if (style === 'deco') { // rendered walls, vertical fins, steel windows
      R(0, 0, S, S, '#d9d3c8'); R(0, 0, 36, S, '#e2dccf', 255); R(12, 0, 12, S, '#d6cfc1', 246); R(40, 178, 212, 72, '#cec6b8', 241); for (let k = 0; k < 6; k++) R(58 + k * 31, 190, 20, 48, '#c0b6a5', 233);
      window(56, 26, 176, 144, { frame: '#2f3b38', cols: 4, bars: [0.25, 0.75], t: 4 }); R(46, 170, 196, 9, '#cbc3b4', 255); R(50, 16, 188, 10, '#d6cec0', 253);
    } else if (style === 'stone') { // granite ashlar
      blocks(8, 3, (v) => `hsl(${34 + v * 8} ${7 + v * 5}% ${76 + v * 11}%)`, '#8d867a', 1, 9);
      if (j === 1) { P.path((q) => { q.arc(128, 92, 70, Math.PI, 0); q.lineTo(198, 222); q.lineTo(58, 222); }, '#ded7ca', 255); P.path((q) => { q.arc(128, 94, 54, Math.PI, 0); q.lineTo(182, 214); q.lineTo(74, 214); }, '#4c4136', GLASS + 26, 170); P.each((q) => { q.save(); q.beginPath(); q.arc(128, 94, 49, Math.PI, 0); q.lineTo(177, 209); q.lineTo(79, 209); q.clip(); }); glass(79, 45, 46, 44); glass(131, 45, 46, 44); glass(79, 95, 46, 114); glass(131, 95, 46, 114); P.each((q) => q.restore()); P.path((q) => { q.moveTo(114, 14); q.lineTo(142, 14); q.lineTo(137, 46); q.lineTo(119, 46); }, '#e6e0d4', 255); }
      else { R(54, 24, 148, 196, '#ded7ca', 254); R(44, 14, 168, 14, '#e4ddd0', 255); if (j === 2) P.path((q) => { q.moveTo(42, 16); q.lineTo(128, 0); q.lineTo(214, 16); }, '#e4ddd0', 255); R(66, 34, 124, 182, '#c8c0b2', 236); window(74, 40, 108, 172, { frame: '#463c32', cols: 2, bars: [0.27, 0.64], gloss: 170 }); }
      R(46, 218, 164, 14, '#d5cec0', 255); for (const x of [58, 186]) R(x, 232, 14, 14, '#cbc3b5', 253);
    } else if (style === 'modern') { // stone panels and wide windows
      R(0, 0, S, S, '#76797a', 238); for (const [x, y, w, h] of [[2, 214, 124, 40], [130, 214, 124, 40], [2, 2, 252, 26]]) { const v = rnd() * 5; R(x, y, w, h, `hsl(40 4% ${80 + v}%)`, WALL); } R(2, 30, 14, 182, '#d2d1cd', WALL); R(240, 30, 14, 182, '#d2d1cd', WALL); window(18, 32, 220, 180, { frame: '#3f4548', cols: 3, bars: [0.72], t: 5, z: 130 });
    } else if (style === 'flats') { // painted render, sliding aluminium windows
      R(0, 0, S, S, '#dcd7cd'); R(0, 246, S, 10, '#cbc6bb', 255); window(28, 66, 128, 110, { frame: '#b9bdbd', cols: 2, bars: [], t: 5, gloss: 140 }); window(186, 74, 44, 80, { frame: '#b9bdbd', cols: 1, bars: [0.4], t: 5, gloss: 140 }); R(20, 176, 144, 9, '#d3cdc1', 255); R(180, 154, 56, 7, '#d3cdc1', 255); R(16, 48, 152, 10, '#d3cdc1', 255);
      if (rnd() > 0.45) for (let k = 0; k < 10; k++) { R(30 + k * 13.6, 62, 3, 116, '#8f9596', 235, 150); if (k < 3) R(28, 74 + k * 44, 128, 3, '#8f9596', 235, 150); }
      if (rnd() > 0.6) P.g.globalAlpha = 0.25; R(40 + rnd() * 100, 185, 5, 61, 'rgba(70,52,40,.35)'); P.g.globalAlpha = 1;
    } else if (style === 'temple') { // red timber frame and lattice
      const red = '#5e261d', dark = '#3f1a14'; R(0, 0, S, S, '#4b1f18', 214, 190); R(0, 0, 26, S, red, 255, 180); R(230, 0, 26, S, red, 255, 180); R(0, 0, S, 28, '#3f342b', 252, 220); for (let k = 0; k < 7; k++) R(30 + k * 29, 8, 20, 12, '#9c7a40', 255, 170); R(26, 28, 204, 9, dark, 246);
      for (const x of [32, 130]) { R(x, 42, 94, 146, red, 226, 180); glass(x + 6, 48, 82, 134, 176, 0.4); for (let k = 1; k < 7; k++) R(x + 6 + k * 11.7 - 1.7, 48, 3.4, 134, dark, 216, 190); for (let k = 1; k < 11; k++) R(x + 6, 48 + k * 12.2 - 1.7, 82, 3.4, dark, 216, 190); R(x + 26, 88, 42, 50, dark, 222, 190); glass(x + 30, 92, 34, 42, 178, 0.4); }
      for (const x of [32, 82, 132, 182]) { R(x, 194, 44, 46, red, 228, 180); R(x + 6, 200, 32, 34, dark, 219, 190); } R(0, 243, S, 13, '#7d766b', 250, 245);
    } else if (style === 'ashlar') { blocks(4, 1.6, (v) => `hsl(${36 + v * 6} ${5 + v * 4}% ${83 + v * 8}%)`, '#a09a8e', 1, 7);
    } else if (style === 'lattice') { // timber windows over a fretwork panel
      const w = '#5c2a21', k = '#3c1c17', cream = '#cbbfa4'; R(0, 0, S, S, w, 236, 170); R(0, 0, S, 10, k, 250, 170); R(0, 0, 9, S, '#672f25', 252, 170); R(247, 0, 9, S, '#672f25', 252, 170);
      for (let q = 0; q < 6; q++) R(16 + q * 38, 16, 32, 20, q % 2 ? '#4a221b' : '#54271f', 226, 170);
      for (const x of [13, 131]) { glass(x + 6, 48, 100, 126, 196, 0.5); const bar = (a, b, c, d) => R(x + 6 + a, 48 + b, c, d, '#6a3328', 228, 170); R(x, 42, 112, 6, w, 244, 170); for (const a of [0, 96]) bar(a, 0, 4, 126); for (const a of [16, 80]) bar(a, 0, 3, 126); for (const b of [0, 122]) bar(0, b, 100, 4); for (const b of [18, 36, 88, 106]) { bar(0, b, 16, 3); bar(83, b, 17, 3); } for (const b of [16, 108]) bar(16, b, 66, 3); if ((i + j) % 2) { bar(48, 0, 3, 16); bar(48, 110, 3, 16); } }
      R(9, 178, 238, 9, k, 252, 170); R(14, 190, 228, 58, '#4a201a', 214, 190); for (let q = 0; q < 6; q++) { const x = 17 + q * 38; const f = (a, b, c, d) => R(x + a, 193 + b, c, d, cream, 232, 215); f(0, 0, 34, 4); f(0, 48, 34, 4); f(0, 0, 4, 52); f(30, 0, 4, 52); f(9, 10, 4, 32); f(21, 10, 4, 32); f(9, 24, 16, 4); f(4, 10, 5, 4); f(25, 38, 5, 4); } R(0, 250, S, 6, k, 250, 170);
    } else if (style === 'window') { window(0, 0, S, S, { frame: '#34373a', cols: i % 2 ? 2 : 3, bars: [j % 2 ? 0.3 : 0.36], t: 8, z: 214, gloss: 150 });
    } else if (style === 'terminal') { R(0, 0, S, S, '#cfd5d6', 255, 140); for (const x of [8, 134]) for (const y of [8, 134]) glass(x, y, 114, 114, 222, 0); } else { // unitised curtain wall
      R(0, 0, S, S, '#8a9294', 255, 120); glass(5, 5, 120, 184, 236, 0.06); glass(131, 5, 120, 184, 236, 0.06); R(5, 195, 246, 56, '#4a565b', 236, 60);
    }
  });
  return { g: P.g.canvas, h: P.h.canvas, m: P.m.canvas, size: [FACADES[style].bay * 4, FACADES[style].floor * 4], depth: DEPTH };
}

/** Ground and roof surfaces. `size` is the width in metres that one picture covers. */
export function grounds() {
  const rnd = seeded(9), G = 0.03, out = {}, add = (name, size, P, depth = G) => { out[name] = { g: P.g.canvas, h: P.h.canvas, m: P.m.canvas, size: [size, size], depth }; };
  const dots = (P, n, cols, max, dz = 0) => { for (let k = 0; k < n; k++) { const s = 0.7 + rnd() * max, x = rnd() * P.S, y = rnd() * P.S; P.r(x, y, s, s, cols[k % cols.length], dz ? 150 + Math.round(rnd() * dz) : null); } };
  const slabs = (P, nx, ny, tone, bond = 0, gap = 1.6) => { const w = P.S / nx, h = P.S / ny; for (let j = 0; j < ny; j++) for (let i = -1; i < nx; i++) { const x = i * w + (j % 2 ? w * bond : 0), c = tone(rnd(), i, j), z = 196 + Math.round(rnd() * 14); if (i < 0 && !bond) continue; for (const o of x < 0 ? [0, P.S] : [0]) P.r(x + o + gap, j * h + gap, w - gap * 2, h - gap * 2, c, z); } };
  let P = new Pen(1024, '#55575a', 180); P.g.lineWidth = 1.4; P.h.lineWidth = 2; for (let k = 0; k < 4; k++) { let x = rnd() * 1024, y = rnd() * 1024; const p = [[x, y]]; for (let i = 0; i < 12; i++) p.push([(x += rnd() * 70 - 35), (y += rnd() * 70 - 25)]); for (const [q, c] of [[P.g, 'rgba(52,54,57,.4)'], [P.h, 'rgb(120,120,120)']]) { q.strokeStyle = c; q.beginPath(); p.forEach(([a, b], i) => (i ? q.lineTo(a, b) : q.moveTo(a, b))); q.stroke(); } } add('asphalt', 9, P);
  P = new Pen(1024, '#5d5a55', 120); slabs(P, 8, 8, (v, i, j) => (j % 4 === 0 ? `hsl(18 7% ${45 + v * 6}%)` : `hsl(${32 + v * 10} ${3 + v * 4}% ${57 + v * 9}%)`), 0.5); add('paving', 4, P);
  P = new Pen(1024, '#4c4a46', 110); slabs(P, 8, 16, (v) => `hsl(32 ${3 + v * 4}% ${40 + v * 13}%)`, 0.5, 2.5); dots(P, 6000, [grey(15, 0.15), grey(255, 0.08)], 3); add('lane', 4, P);
  P = new Pen(1024, '#645b54', 120); slabs(P, 4, 8, (v, i, j) => (j % 4 === 3 ? `hsl(12 9% ${44 + v * 6}%)` : `hsl(${18 + v * 8} ${6 + v * 5}% ${57 + v * 9}%)`), 0.5); add('granite', 5, P);
  P = new Pen(1024, '#8d8e8a', 180); for (let k = 0; k < 2; k++) { P.r(0, k * 512, 1024, 4, '#4f504e', 90); P.r(k * 512, 0, 4, 1024, '#4f504e', 90); } add('concrete', 12, P);
  P = new Pen(1024, '#7d6b53', 150); add('earth', 8, P);
  P = new Pen(1024, '#667037', 200); add('grass', 6, P, 0.05);
  P = new Pen(256, '#3b3e41', 60); for (let i = 0; i < 8; i++) for (let k = 0; k < 16; k++) { const a = Math.sin(((k + 0.5) / 16) * Math.PI); P.r(i * 32 + k * 2, 0, 2, 256, `rgb(${50 + a * 34},${53 + a * 35},${56 + a * 36})`, Math.round(40 + a * 200)); } for (let j = 0; j < 8; j++) P.r(0, j * 32, 256, 4, 'rgba(18,20,22,.55)', null); for (let k = 0; k < 90; k++) P.r(rnd() * 256, rnd() * 256, 3 + rnd() * 12, 3 + rnd() * 10, 'rgba(96,104,80,.2)'); add('tiles', 1.5, P, 0.09);
  P = new Pen(128, '#a5832f', 90); for (let i = 0; i < 4; i++) P.r(i * 32 + 8, 8, 15, 112, '#b8943a', 220); add('tactile', 0.5, P);
  return out;
}

/** 4 x 4 atlas of shopfronts, the stock behind them and the window displays. */
export function shops() {
  const S = 512, P = new Pen(2048, '#3a3431', 225), rnd = seeded(77), stock = layerCanvas(2048), show = layerCanvas(1024);
  SHOPS.forEach(([zh, en, bg, fg, goods], n) => {
    const X = n % 4, Y = Math.floor(n / 4), ox = X * S, oy = Y * S, R = (x, y, w, h, c, z, m) => P.r(ox + x, oy + y, w, h, c, z, m), frame = ['#26282a', '#3c2f26', '#6a6d6e', '#2f3a36'][n % 4];
    P.each((q) => { q.save(); q.beginPath(); q.rect(ox, oy, S, S); q.clip(); });
    R(0, 0, S, S, '#8a857b', 250); R(0, 0, S, 120, bg, 255, 120); R(0, 0, S, 120, 'rgba(60,52,44,.16)'); R(0, 114, S, 10, '#2b2c2d', 236, 120); R(6, 6, S - 12, 3, 'rgba(0,0,0,.25)', 246);
    for (const [q, f] of [[P.g, fg], [P.h, 'rgb(236,236,236)']]) { q.fillStyle = f; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `800 62px ${FONT}`; q.fillText(zh, ox + S / 2, oy + 47); q.font = `600 23px ${FONT}`; q.fillText(en, ox + S / 2, oy + 94); }
    R(18, 124, S - 36, 380, frame, 200, 130);
    const pane = (x, y, w, h) => R(x, y, w, h, '#4a4136', 120, 0); const right = n % 3 !== 1, dx = right ? 330 : 30, wx = right ? 28 : 184;
    pane(wx, 134, 146, 296); pane(wx + 152, 134, 146, 296); R(wx - 4, 436, 306, 68, ['#5d5a55', '#4a3527', '#76716a', bg][n % 4], 240, 190); R(wx + 6, 448, 286, 44, 'rgba(0,0,0,.18)', 228);
    pane(dx, 134, 152, 44); pane(dx, 186, 73, 306); pane(dx + 79, 186, 73, 306); R(dx + 62, 300, 5, 76, '#b7b4aa', 235, 60); R(dx + 85, 300, 5, 76, '#b7b4aa', 235, 60);
    R(dx + 14, 262, 34, 22, 'rgba(240,240,236,.9)', 124, 200); R(wx + 8, 398, 60, 20, 'rgba(236,232,220,.85)', 124, 200); R(0, S - 8, S, 8, '#6b665e', 255);
    P.each((q) => q.restore());

    // Stock wall: shelves on a lit back wall
    const g = stock, Q = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, w, h); }; g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
    const wall = g.createLinearGradient(0, oy, 0, oy + S); wall.addColorStop(0, '#d9c7a4'); wall.addColorStop(1, '#8c7355'); g.fillStyle = wall; g.fillRect(ox, oy, S, S);
    const item = (q, x, y, w, h, hue, sat, l, round) => { const k = q.createLinearGradient(x, 0, x + w, 0); k.addColorStop(0, `hsl(${hue} ${sat}% ${l * 0.62}%)`); k.addColorStop(0.35, `hsl(${hue} ${sat}% ${l * 1.12}%)`); k.addColorStop(1, `hsl(${hue} ${sat}% ${l * 0.5}%)`); q.fillStyle = k; if (round) { q.beginPath(); q.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); q.fill(); } else { q.fillRect(x, y, w, h); q.fillStyle = 'rgba(255,255,255,.55)'; q.fillRect(x + w * 0.2, y + h * 0.35, w * 0.6, h * 0.22); } };
    const thing = (q, x, y, s) => { const h = rnd(); if (goods === 'books') for (let b = 0; b < 5; b++) item(q, x + (b * s) / 5, y - s * (0.85 + rnd() * 0.35), s / 5.4, s * 1.2, rnd() * 360, 30, 38); else if (goods === 'steam') { for (let b = 0; b < 3; b++) item(q, x, y - (b + 1) * s * 0.3, s * 0.92, s * 0.27, 34, 42, 56); } else if (goods === 'cloth') item(q, x, y - s * 1.5, s * 0.9, s * 1.5, 330 + h * 60, 42, 40); else if (goods === 'boxes') item(q, x, y - s * (0.7 + h * 0.6), s * 0.86, s * (0.7 + h * 0.6), h * 360, 38, 52); else if (goods === 'wheels') { item(q, x, y - s, s, s, 0, 0, 14, 1); item(q, x + s * 0.12, y - s * 0.88, s * 0.76, s * 0.76, 34, 20, 58, 1); } else if (goods === 'fruit') { item(q, x, y - s * 0.3, s * 0.95, s * 0.3, 30, 35, 40); for (let b = 0; b < 9; b++) item(q, x + s * 0.02 + ((b % 4) + (b > 3 ? 0.5 : 0)) * s * 0.22 - (b > 7 ? s * 0.1 : 0), y - s * (0.5 + (b > 3 ? 0.14 : 0)), s * 0.23, s * 0.23, [4, 32, 82, 46][Math.floor(h * 4)], 58, 44, 1); } else if (goods === 'flowers') { item(q, x + s * 0.3, y - s * 0.5, s * 0.4, s * 0.5, 28, 30, 44); for (let b = 0; b < 7; b++) item(q, x + rnd() * s * 0.7, y - s * (0.6 + rnd() * 0.7), s * 0.34, s * 0.34, b % 3 ? 330 + h * 70 : 105, 48, b % 3 ? 58 : 30, 1); } else item(q, x + s * 0.12, y - s * 0.75, s * 0.7, s * 0.75, 20 + h * 30, 34, 40 + h * 22, h > 0.5); };
    for (let r = 0; r < 4; r++) { const y = 112 + r * 92; Q(10, y - 86, S - 20, 86, 'rgba(255,220,160,.22)'); Q(10, y - 86, S - 20, 14, 'rgba(255,240,205,.55)'); g.save(); g.translate(ox + 16, oy + y); g.scale(0.6, 1); for (let k = 0; k < 14; k++) thing(g, k * 57, 0, 40 + rnd() * 10); g.restore(); Q(8, y, S - 16, 7, '#6b4a30'); Q(8, y + 7, S - 16, 8, 'rgba(20,10,4,.35)'); } for (let k = 0; k < 5; k++) Q(4 + k * 124, 20, 8, 380, '#5f422b'); Q(0, 400, S, 112, '#5a4231'); Q(30, 392, S - 60, 14, '#c9b18a'); g.restore();
    const s2 = 256, sx = X * s2, sy = Y * s2; show.save(); show.beginPath(); show.rect(sx, sy, s2, s2); show.clip(); show.fillStyle = '#6a533c'; show.fillRect(sx, sy + 212, s2, 44); show.fillStyle = '#e7dcc4'; show.fillRect(sx, sy + 208, s2, 7); show.translate(sx + 6, sy + 209); show.scale(0.318, 1); for (let k = 0; k < 9; k++) if (rnd() > 0.25) { const s = 52 + rnd() * 34; thing(show, k * 84, 0, s); if (rnd() > 0.6) thing(show, k * 84 + 10, -s * 0.75, s * 0.6); } show.restore();
  });
  return { g: P.g.canvas, h: P.h.canvas, m: P.m.canvas, size: [20.8, 17.6], depth: 0.34, stock: stock.canvas, show: show.canvas };
}

/** Leaf sprays for trees and shrubs. The bottom-left quarter is bark. */
export function leaves(barkPhoto) {
  const S = 512, g = layerCanvas(S), rnd = seeded(41); g.clearRect(0, 0, S, S);
  for (let q = 0; q < 4; q++) { if (q === 2) continue; const cx = 128 + (q % 2) * 256, cy = 128 + (q > 1) * 256;
    for (let k = 0; k < 105; k++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 108, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, s = 10 + rnd() * 8, l = 34 + (k / 105) * 34 + rnd() * 9; g.save(); g.translate(x, y); g.rotate(rnd() * 6.283); g.fillStyle = `hsl(${78 + rnd() * 22} ${26 + rnd() * 16}% ${l}%)`; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.85, -s * 0.35, s * 0.62, s * 0.3); g.lineTo(s * 0.2, s * 0.35); g.lineTo(0, s); g.lineTo(-s * 0.2, s * 0.35); g.lineTo(-s * 0.62, s * 0.3); g.quadraticCurveTo(-s * 0.85, -s * 0.35, 0, -s); g.fill(); g.strokeStyle = 'rgba(225,235,170,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.restore(); } }
  g.fillStyle = '#c9c3ad'; g.fillRect(0, 256, 256, 256); if (barkPhoto) g.drawImage(barkPhoto, 0, 256, 256, 256); return g.canvas;
}

/** Tileable noise: soft clouds in red and green, fine grain in blue. */
export function noise(S = 256) {
  const data = new Uint8Array(S * S * 4), rnd = seeded(5), field = (cells, oct) => { const out = new Float32Array(S * S); let amp = 0.5; for (let o = 0; o < oct; o++, cells *= 2, amp /= 2) { const n = Math.min(cells, S), L = Float32Array.from({ length: n * n }, rnd); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * n, v = (y / S) * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), k = (p, q) => L[(q % n) * n + (p % n)]; out[y * S + x] += amp * ((k(i, j) * (1 - s) + k(i + 1, j) * s) * (1 - t) + (k(i, j + 1) * (1 - s) + k(i + 1, j + 1) * s) * t); } } return out; };
  const a = field(4, 5), b = field(8, 5), c = field(48, 3); for (let i = 0; i < S * S; i++) { data[i * 4] = a[i] * 262; data[i * 4 + 1] = b[i] * 262; data[i * 4 + 2] = c[i] * 290; data[i * 4 + 3] = rnd() * 255; } return { data, S };
}

/** Pack a painted surface into bytes: colour + matte, and normal + height + hollow shading. */
export function pack({ g, h, m, size, depth }, S, colour, relief, off, grain = 0.05) {
  const c = document.createElement('canvas'); c.width = c.height = S; const q = c.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; const get = (src) => { q.drawImage(src, 0, 0, S, S); return q.getImageData(0, 0, S, S).data; };
  const A = get(g), H = get(h), M = get(m), t = document.createElement('canvas'); t.width = t.height = S / 32; const tq = t.getContext('2d'); tq.imageSmoothingQuality = 'high'; tq.drawImage(h, 0, 0, S / 32, S / 32); const soft = get(t);
  const kx = (depth / 255 / (size[0] / S)) * 0.5, ky = (depth / 255 / (size[1] / S)) * 0.5, W = S - 1; let seed = 1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const s = (y * S + x) * 4, d = off + ((W - y) * S + x) * 4; seed = (seed * 16807) % 2147483647; const n = 1 + (seed / 2147483647 - 0.5) * grain * 2;
    colour[d] = Math.min(255, A[s] * n); colour[d + 1] = Math.min(255, A[s + 1] * n); colour[d + 2] = Math.min(255, A[s + 2] * n); colour[d + 3] = M[s];
    let nx = (H[(y * S + ((x - 1) & W)) * 4] - H[(y * S + ((x + 1) & W)) * 4]) * kx, ny = (H[(((y + 1) & W) * S + x) * 4] - H[(((y - 1) & W) * S + x) * 4]) * ky; nx = Math.max(-1.6, Math.min(1.6, nx)); ny = Math.max(-1.6, Math.min(1.6, ny)); const l = 127 / Math.hypot(nx, ny, 1);
    relief[d] = 128 + nx * l; relief[d + 1] = 128 + ny * l; relief[d + 2] = H[s]; relief[d + 3] = 255 - Math.max(0, Math.min(150, (soft[s] - H[s]) * 1.5));
  }
}
