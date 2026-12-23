import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { addBund, useCollision } from './bund3d.js';
import { bankOfChina, greatWorld, museum, parkHotel, theatre, tram, waibaidu, walkStone } from './icons3d.js';
import { burner, gardens, nanxiang, teahouse, templeGate } from './oldcity3d.js';
import { bund18, palaceHotel, promenade, streetSigns } from './chenyi.js';
import { bollards, saucerTower, sincere, wingOn } from './nanjing3d.js';
import { spray } from './props.js';
import { curvedRoof } from './polyBuildings.js';

/** The heading along a building's long side that points it south. */
const southward = (r) => (Math.cos(r) > 0 ? r : r + Math.PI);

/** Hand-made details on top of the real footprints, so the famous buildings read at a glance. */
export function addLandmarks(root, lib, city) {
  const B = new GeometryBucket(lib.lib), all = [...city.chunks.values()].flatMap((c) => c.buildings), find = (n) => all.find((b) => b.name === n), COPPER = '#3f8f7c', STONE = '#e9dfca', TRIM = '#fbf5e8', group = new THREE.Group();
  /** Point on the river (east) side of a building, moved inwards. */
  const eastSide = (b, inset) => { const p = b.pts.filter((q) => q.x > Math.max(...b.pts.map((r) => r.x)) - 8), z = p.reduce((s, q) => s + q.y, 0) / p.length; return [Math.max(...b.pts.map((q) => q.x)) - inset, z]; };

  addBund(root, lib, all, city); let b;
useCollision(city.collision); const own = (n, fn) => { const q = find(n); if (!q) return; q.modelled = true; const O = new GeometryBucket(lib.lib), g = new THREE.Group(); fn(O, q); O.build(lib.mats, g); root.add(g); city.sets.push([g, q.cx, q.cz, q.h > 40 || n === '国际饭店' || n === '和平饭店南楼' || n === '时装公司' || n === '永安百货' ? 1400 : 700]); };
  own('中国银行大楼', (O, q) => bankOfChina(O, q, lib.signUV)); own('时装公司', (O, q) => sincere(O, q, lib.signUV)); own('永安百货', (O, q) => { wingOn(O, q, lib.signUV); bollards(O, city.collision); }); { const q = all.filter((r) => r.name === '上海新世界丽笙大酒店').sort((r, s) => r.cz - s.cz)[0]; if (q) { q.modelled = true; const O = new GeometryBucket(lib.lib), g = new THREE.Group(); saucerTower(O, q); O.build(lib.mats, g); root.add(g); city.sets.push([g, q.cx, q.cz, 1600]); } }
  own('和平饭店南楼', (O, q) => palaceHotel(O, q, lib.signUV)); own('外滩18号', bund18); { const O = new GeometryBucket(lib.lib), g = new THREE.Group(); promenade(O, city); streetSigns(O, lib.signUV); O.build(lib.mats, g); root.add(g); city.sets.push([g, 60, -200, 700]); }
  own('上海博物馆', museum); own('上海大剧院', theatre); own('国际饭店', parkHotel); own('大世界', (O, q) => greatWorld(O, q, [-1009, 944], 0)); walkStone(B, -432.5, -88.5, 0.36, lib.signUV, city.collision); tram(B, -378.5, -80, 1.93, city.collision); waibaidu(B, [62, -648], [90.5, -751.6], city.collision);
  b = find('外滩中心'); if (b) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; B.setFrame(b.cx + Math.sin(a) * 13, b.h, b.cz + Math.cos(a) * 13, a); B.add('metal', new THREE.BoxGeometry(5, 15, 0.7), { y: 7, rx: 0.3, color: '#e9edf0' }); }
  b = find('上海世茂广场'); if (b) { B.setFrame(b.cx, b.h, b.cz, b.obb.rot); for (const s of [-1, 1]) { B.cyl('metal', 0.5, 1.8, 48, s * 9, 0, 0, '#dfe5e8'); } B.box('glass', 26, 14, 20, 0, 0, 0, '#a9c4cf'); }
  // Old city, in its own group so it can be skipped when out of sight
  { const O = new GeometryBucket(lib.lib), g = new THREE.Group(), near = (x, z) => all.filter((q) => q.style === 'temple').sort((p, q) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z))[0], take = (q) => { q.modelled = true; return q; };
    teahouse(O, take(find('湖心亭'))); nanxiang(O, take(near(187, 1173)), lib.signUV); const gate = take(near(297, 1284)); templeGate(O, { ...gate.obb, rot: southward(gate.obb.rot) }, lib.signUV); burner(O, 297.5, 1273); city.collision.addCircle(297.5, 1273, 1.3); gardens(O, city, spray); O.build(lib.mats, g); root.add(g); city.sets.push([g, 250, 1150, 420]); }

  B.setFrame(197, 0.15, -566); for (let i = 0; i < 3; i++) { const a = i * 2.094; B.tube('solid', 1.5, [Math.sin(a) * 6.5, 0, Math.cos(a) * 6.5], [Math.sin(a) * 1.3, 58, Math.cos(a) * 1.3], '#d9d4c8', 6); } B.cyl('solid', 9, 9.6, 0.6, 0, 0, 0, '#c8c1b2', { seg: 24 }); for (let i = 0; i < 3; i++) city.collision.addCircle(197 + Math.sin(i * 2.094) * 6.4, -566 + Math.cos(i * 2.094) * 6.4, 1.7);
  B.setFrame(91.7, 0.15, -224.9, Math.PI / 2); B.box('solid', 2.6, 3.4, 2.6, 0, 0, 0, '#9b6f5d'); B.cyl('metal', 0.42, 0.62, 3.6, 0, 3.4, 0, '#5c4a35'); B.ball('metal', 0.42, 0, 7.4, 0, '#5c4a35'); city.collision.addBox(91.7, -224.9, 2.6, 2.6, { rot: Math.PI / 2, h: 6 });
  B.build(lib.mats, group); root.add(group);
}
