import * as THREE from 'three';
import { seeded } from '../core/math.js';

/** All textures are painted at load time, so the project ships no third-party images. */
const FONT = '"Overpass Variable","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
export let TEX = 1;
export const setTextureScale = (s) => { TEX = s; };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * TEX); c.height = Math.round(h * TEX);
  const g = c.getContext('2d'); g.scale(TEX, TEX);
  return [c, g];
}
function toTexture(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, colors, rnd, max = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; const s = 0.6 + rnd() * max; g.fillRect(rnd() * w, rnd() * h, s, s); }
}

/** Bay width and floor height per style, in metres. Each texture holds 4 x 4 bays. */
export const FACADES = {
  brick: { bay: 2.6, floor: 3.4 }, deco: { bay: 2.7, floor: 3.4 }, stone: { bay: 3, floor: 4 },
  modern: { bay: 3.4, floor: 4 }, flats: { bay: 3.1, floor: 3 }, glass: { bay: 3, floor: 3.6 }, temple: { bay: 2.7, floor: 3.6 }, terminal: { bay: 3.6, floor: 6 },
  ashlar: { bay: 1.6, floor: 1.6 }, window: { bay: 1.7, floor: 2.6 }, lattice: { bay: 1.6, floor: 3.4 }, // plain stone and single windows for modelled landmarks
};

export const SHOPS = [
  ['老弄小笼', 'DUMPLINGS', '#b3261e', '#ffe7a8', 'steam'], ['听雨茶楼', 'TEA HOUSE', '#1f4d3d', '#f2d68c', 'pots'],
  ['晨光面馆', 'NOODLES', '#f0a81c', '#5b1a10', 'steam'], ['墨香书店', 'BOOKSHOP', '#22405e', '#fdf3dc', 'books'],
  ['云朵咖啡', 'CLOUD COFFEE', '#f4ede1', '#5a3a28', 'cups'], ['百草药房', 'PHARMACY', '#0f7b4d', '#ffffff', 'boxes'],
  ['锦绣丝绸', 'SILK', '#8c2350', '#ffd9e4', 'cloth'], ['飞轮车行', 'BICYCLES', '#147a8c', '#fff6d6', 'wheels'],
  ['蓝鲸便利', 'MINI MART', '#1f6fd0', '#ffffff', 'boxes'], ['花间花店', 'FLOWERS', '#e98aa0', '#ffffff', 'flowers'],
  ['时光眼镜', 'OPTICIAN', '#2d2f36', '#ffffff', 'boxes'], ['甜甜糕点', 'BAKERY', '#f6c6a5', '#7a2f1f', 'cups'],
  ['鲜果铺', 'FRUIT', '#3f9b3a', '#fff7cc', 'fruit'], ['老张理发', 'BARBER', '#ffffff', '#c22b2b', 'cups'],
  ['好味生煎', 'PAN-FRIED BUNS', '#d8461f', '#fff2c9', 'steam'], ['小熊玩具', 'TOYS', '#ffcf33', '#1d4e9e', 'flowers'],
];

export const shopUV = (n) => { const x = (n % 4) / 4, y = 1 - Math.floor(n / 4) / 4, e = 0.002; return [x + e, y - 0.25 + e, x + 0.25 - e, y - e]; };

/** Street plates, lane names and projecting vertical signs share one atlas. */
export function signAtlas() {
  const W = 1024, H = 2048, [c, g] = canvas(W, H), uv = {};
  let x = 0, y = 0, rowH = 0;
  const put = (id, w, h, draw) => {
    if (x + w > W) { x = 0; y += rowH + 4; rowH = 0; }
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(w, h); g.restore();
    uv[id] = [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H]; x += w + 4; rowH = Math.max(rowH, h);
  };
  const vertical = (id, zh, bg, fg) => put(id, 100, 400, (w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.font = `800 66px ${FONT}`; [...zh].forEach((ch, k, a) => g.fillText(ch, w / 2, (h * (k + 0.5)) / a.length * 0.92 + h * 0.045));
  });
  const wide = (id, zh, en, bg, fg) => put(id, 500, 120, (w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `800 62px ${FONT}`; g.fillText(zh, w / 2, 44); g.font = `700 24px ${FONT}`; g.fillText(en, w / 2, 98);
  });
  
  wide('metro', '地铁', 'METRO', '#12324f', '#ffffff'); wide('airport', '上海浦东国际机场', 'PUDONG INTERNATIONAL AIRPORT', '#0b4ea2', '#ffffff'); wide('closed', '前方施工', 'ROAD CLOSED', '#ffc629', '#1b1b1b');
  [['v1', '茶', '#1f4d3d', '#f2d68c'], ['v2', '小笼包', '#c22b20', '#fff2c9'], ['v3', '书店', '#22405e', '#fdf3dc'], ['v4', '丝绸', '#8c2350', '#ffd9e4'], ['v5', '面馆', '#f0a81c', '#5b1a10'], ['v6', '药房', '#0f7b4d', '#fff'], ['v7', '咖啡', '#5a3a28', '#f7ead2']].forEach((v) => vertical(...v));
  put('spdb', 860, 76, (w, h) => { g.fillStyle = '#23251f'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9b35c'; g.font = `800 54px ${FONT}`; [...'上海浦东发展银行'].forEach((ch, k) => g.fillText(ch, 60 + k * 106, h / 2 + 3)); });
  const board = (id, w, h, zh, bg, fg, size) => put(id, w, h, () => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `800 ${size}px ${FONT}`; const tall = h > w; [...zh].forEach((ch, k, a) => (tall ? g.fillText(ch, w / 2, (h * (k + 0.5)) / a.length) : g.fillText(ch, (w * (k + 0.5)) / a.length, h / 2 + 3))); });
  put('boc', 520, 98, (w, h) => { g.fillStyle = '#b59c7e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a3262c'; g.lineWidth = 9; g.beginPath(); g.arc(50, h / 2, 36, 0, 7); g.stroke(); g.strokeRect(37, h / 2 - 11, 26, 22); g.fillStyle = '#22262a'; g.font = `800 76px ${FONT}`; [...'中国银行'].forEach((ch, k) => g.fillText(ch, 160 + k * 100, h / 2 + 4)); }); board('bocstone', 480, 80, '行银国中', '#b59c7e', '#8d7759', 58);
  wide('t1', '1号航站楼', 'TERMINAL 1', '#28323a', '#f4f6f6'); wide('t2', '2号航站楼', 'TERMINAL 2', '#28323a', '#f4f6f6');
  board('nanxiang', 460, 80, '南翔馒头店', '#2a1712', '#e2b95c', 62); board('baozhang', 335, 80, '保障海隅', '#2b1712', '#e2b95c', 60); board('chenghuang', 80, 122, '城隍庙', '#1d3f8f', '#ecc562', 36); board('walk', 460, 96, '南京路步行街', '#7c2b23', '#e3b758', 66);
  // Nanjing Road: the two old department stores, and an invented watch maker's advertisement
  board('fashion', 820, 130, '上海时装商店', '#2c1c12', '#ffc53a', 104); board('wingon', 700, 125, '永安百货', '#20160f', '#fff3dc', 104);
  put('watchad', 660, 200, (w, h) => { g.fillStyle = '#15161a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b2e'; g.font = `800 96px ${FONT}`; g.fillText('申时', 150, 78); g.font = `800 84px ${FONT}`; g.fillText('SHENSHI', 440, 80); g.font = `700 36px ${FONT}`; g.fillText('SHANGHAI WATCHES', w / 2, 160); });
  put('watch', 320, 320, (w) => { const c = w / 2; g.fillStyle = '#dcebe4'; g.fillRect(0, 0, w, w); const q = g.createRadialGradient(c, c, 10, c, c, c); q.addColorStop(0, '#2fbf5b'); q.addColorStop(1, '#0a5b2a'); g.fillStyle = q; g.beginPath(); g.arc(c, c, c - 6, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283; g.lineWidth = i % 5 ? 2.5 : 10; g.beginPath(); g.moveTo(c + Math.sin(a) * 140, c - Math.cos(a) * 140); g.lineTo(c + Math.sin(a) * (i % 5 ? 131 : 108), c - Math.cos(a) * (i % 5 ? 131 : 108)); g.stroke(); } for (const [a, l, t] of [[-1.05, 70, 13], [1.05, 105, 9]]) { g.lineWidth = t; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); g.stroke(); } g.beginPath(); g.arc(c, c, 11, 0, 7); g.fill(); });
  put('bike', 100, 160, (w, h) => { g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(24, 100, 18, 0, 7); g.moveTo(94, 100); g.arc(76, 100, 18, 0, 7); g.stroke(); g.beginPath(); g.moveTo(24, 100); g.lineTo(38, 62); g.lineTo(68, 62); g.lineTo(48, 100); g.lineTo(24, 100); g.moveTo(48, 100); g.lineTo(34, 54); g.moveTo(76, 100); g.lineTo(64, 48); g.lineTo(76, 46); g.stroke(); });
  return { map: toTexture(c, { repeat: false }), uv };
}


/** Blue plates for east-west streets, green for north-south, with the real street names. */
export function plateAtlas(names) {
  const list = Object.entries(names), CW = 256, CH = 84, cols = 8, rows = Math.ceil((list.length * 2) / cols), W = cols * CW, H = rows * CH, k = TEX < 1 ? 0.75 : 1, c = document.createElement('canvas'), uv = {};
  c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
  list.forEach(([zh, en], n) => ['#0b4ea2', '#0a7a4b'].forEach((bg, t) => {
    const i = n * 2 + t, x = (i % cols) * CW, y = Math.floor(i / cols) * CH; g.fillStyle = bg; g.fillRect(x, y, CW, CH); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(x + 5, y + 5, CW - 10, CH - 10);
    g.fillStyle = '#fff'; g.font = `700 36px ${FONT}`; g.fillText(zh, x + CW / 2, y + (en ? 34 : 44), CW - 26); g.font = `700 17px ${FONT}`; g.fillText(en.toUpperCase(), x + CW / 2, y + 65, CW - 26);
    uv[zh + t] = [(x + 1) / W, 1 - (y + CH - 1) / H, (x + CW - 1) / W, 1 - (y + 1) / H];
  }));
  return { map: toTexture(c, { repeat: false }), uv };
}

/** One plain, uniform board per hotel. Real names from the map, no logos. */
export function hotelAtlas(hotels) {
  const CW = 512, CH = 104, cols = 4, rows = Math.ceil(hotels.length / cols), W = cols * CW, H = rows * CH, k = TEX < 1 ? 0.6 : 1, c = document.createElement('canvas');
  c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
  const uv = hotels.map(([, , zh, en], i) => { const x = (i % cols) * CW, y = Math.floor(i / cols) * CH; g.fillStyle = '#5d1420'; g.fillRect(x, y, CW, CH); g.strokeStyle = '#f6d98d'; g.lineWidth = 4; g.strokeRect(x + 7, y + 7, CW - 14, CH - 14); g.fillStyle = '#f6d98d'; const both = zh && en && zh !== en;
    g.font = `800 ${both ? 42 : 46}px ${FONT}`; g.fillText(zh || en, x + CW / 2, y + (both ? 40 : 54), CW - 50); if (both) { g.font = `700 23px ${FONT}`; g.fillText(en, x + CW / 2, y + 78, CW - 50); }
    return [(x + 1) / W, 1 - (y + CH - 1) / H, (x + CW - 1) / W, 1 - (y + 1) / H]; });
  return { map: toTexture(c, { repeat: false }), uv };
}

export function waterNormals() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), T = Math.PI * 2 / S;
  const h = (x, y) => Math.sin((x * 3 + y * 2) * T) + 0.7 * Math.sin((x * -5 + y * 4) * T + 1) + 0.5 * Math.sin((x * 9 + y * 7) * T + 2) + 0.35 * Math.sin((x * 6 - y * 13) * T) + 0.25 * Math.sin((x * 17 + y * 5) * T);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1); im.data[i] = 128 - dx * 150; im.data[i + 1] = 128 + dy * 150; im.data[i + 2] = 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return toTexture(c, { srgb: false });
}

/** Line diagram used above the carriage doors. */
export function lineStrip({ colour, stops }, from, to) {
  const W = 2048, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), [a, b] = [Math.min(from, to), Math.max(from, to)], list = stops.slice(a, b + 1); if (from > to) list.reverse();
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = colour; g.fillRect(50, 76, W - 100, 12); g.textAlign = 'center'; const gap = (W - 140) / Math.max(1, list.length - 1);
  list.forEach(([, zh], i) => { const x = 70 + i * gap; g.fillStyle = '#fff'; g.strokeStyle = '#26323c'; g.lineWidth = 5; g.beginPath(); g.arc(x, 82, 10, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#26323c'; g.font = `700 25px ${FONT}`; g.fillText(zh, x, i % 2 ? 122 : 54, gap * 1.85); });
  return toTexture(c, { repeat: false });
}
/** Name board on a platform. */
export function stationBoard(zh, en, colour) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#16212b'; g.fillRect(0, 0, 768, 160); g.fillStyle = colour; g.fillRect(0, 138, 768, 22); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 66px ${FONT}`; g.fillText(zh, 384, 52, 730); g.font = `700 32px ${FONT}`; g.fillText(en, 384, 110, 730); return toTexture(c, { repeat: false });
}
