import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CollisionWorld } from '../src/core/collision.js';
import { Navigator, follow } from '../src/core/nav.js';
import { newBikeState, stepBike } from '../src/entities/bikePhysics.js';

const city = JSON.parse(readFileSync(new URL('../src/data/city.json', import.meta.url)));
const dt = 1 / 60, ride = (s, input, seconds, w) => { for (let i = 0; i < seconds / dt; i++) stepBike(s, { throttle: 0, brake: 0, steer: 0, ...input }, dt, w); return s; };
const world = new CollisionWorld(), buildings = Object.values(city.chunks).flatMap((c) => c.b ?? []); for (const b of buildings) world.addPolygon(b[0].map((v) => v / 10), { h: b[1] / 10 });

test('a circle is pushed out of boxes and polygons', () => {
  for (const rot of [0, 0.6, Math.PI / 2]) { const w = new CollisionWorld(); w.addBox(0, 0, 10, 4, { rot }); const p = w.resolve(0.1, 0.2, 0.3); assert.ok(p.hit); assert.ok(w.isFree(p.x, p.z, 0.299)); }
  for (const ring of [[0, 0, 10, 0, 10, 10, 5, 4, 0, 10], [0, 10, 5, 4, 10, 10, 10, 0, 0, 0]]) { const w = new CollisionWorld(); w.addPolygon(ring); assert.ok(w.isFree(5, 8, 0.3), 'the notch is open'); const p = w.resolve(1, 5, 0.3); assert.ok(p.hit); assert.ok(w.isFree(p.x, p.z, 0.299)); }
});
test('the camera ray stops at a tall building and passes over a low one', () => {
  const w = new CollisionWorld(); w.addPolygon([-5, 4, 5, 4, 5, 6, -5, 6], { h: 8 }); w.addPolygon([-5, -6, 5, -6, 5, -4, -5, -4], { h: 1 });
  assert.ok(w.clearFraction(0, 1.5, 0, 0, 2, 10) < 0.45); assert.equal(w.clearFraction(0, 1.5, 0, 0, 2, -10), 1);
});
test('the bike tops out at 40 km/h, with or without Shift, and brakes to a stop', () => {
  const s = ride(newBikeState(0, 0, 0), { throttle: 1 }, 15); assert.equal(Math.round(s.speed * 3.6), 40); ride(s, { throttle: 1, boost: true }, 10); assert.ok(s.speed * 3.6 <= 40.001);
  const z = s.z; let t = 0; while (s.speed > 0 && t < 5) { ride(s, { brake: 1 }, dt); t += dt; } assert.ok(t < 1.5); assert.ok(s.z - z < 9);
});
test('steering right turns right and leans right', () => { const s = ride(newBikeState(0, 0, 0), { throttle: 1 }, 3); ride(s, { throttle: 1, steer: 1 }, 1); assert.ok(s.heading < 0 && s.x < 0 && s.lean > 0); });
test('the bike never passes through a wall at full speed', () => {
  for (const angle of [0, 0.3, 0.8, 1.2]) { const w = new CollisionWorld(); w.addPolygon([-100, 19, 100, 19, 100, 21, -100, 21]); const s = ride(newBikeState(0, 0, angle), { throttle: 1 }, 15, w); assert.ok(s.z < 19.01, `angle ${angle}`); }
});
test('the map data is complete', () => {
  assert.ok(buildings.length > 2000); assert.ok(city.hotels.length > 40); assert.ok(city.names['南京东路']); assert.match(city.meta.source, /OpenStreetMap/);
  for (const b of buildings) { assert.ok(b[0].length >= 6 && b[1] > 20); assert.ok(b[4].every((k) => k < b[0].length / 2)); }
});
test('hotel doors are clear of buildings', () => { for (const h of city.hotels) assert.ok(world.isFree(h[0] / 10, h[1] / 10, 0.35), h[2] || h[3]); });
test('routes connect the landmarks and never cut through a building', () => {
  const nav = new Navigator(city.graph), stops = [[-432, -76], [6, -204], [50, -634], [246, 1108], [-1337, 905], [700, 1030]];
  for (const a of stops) for (const b of stops) { if (a === b) continue; const r = nav.route(...a, ...b), crow = Math.hypot(a[0] - b[0], a[1] - b[1]); assert.ok(r.length < crow * 2.2 + 150, `${a} to ${b}: ${Math.round(r.length)} m for ${Math.round(crow)} m`);
    for (let i = 2; i < r.points.length - 2; i++) { const [p, q] = [r.points[i - 1], r.points[i]]; for (let t = 0; t <= 1; t += 0.25) { const hit = world.resolve(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0.05); assert.ok(Math.hypot(hit.x - p[0] - (q[0] - p[0]) * t, hit.z - p[1] - (q[1] - p[1]) * t) < 0.9); } } }
  const f = follow([[0, 0], [100, 0], [100, 100]], 90, 3, 20); assert.ok(Math.abs(f.left - 110) < 0.1); assert.ok(f.aim[0] === 100 && Math.abs(f.aim[1] - 10) < 0.1);
});
test('metro line 2 really links the airport to the city', () => {
  const m = JSON.parse(readFileSync(new URL('../src/data/metro.json', import.meta.url))), two = m['2'].stops, at = (n) => two.findIndex((s) => s[2] === n);
  assert.ok(at('Pudong Airport Terminal 1&2') === 0 && at('East Nanjing Road') > 10 && at("People's Square") === at('East Nanjing Road') + 1); for (const l of Object.values(m)) for (let i = 1; i < l.stops.length; i++) assert.ok(l.stops[i][0] > l.stops[i - 1][0]);
});
test('airport routes stay clear of buildings', () => {
  const a = JSON.parse(readFileSync(new URL('../src/data/airport.json', import.meta.url))), w = new CollisionWorld(); for (const c of Object.values(a.chunks)) for (const b of c.b ?? []) w.addPolygon(b[0].map((v) => v / 10));
  const nav = new Navigator(a.graph); for (const [x, z] of [[150, 215], [-290, -140], [-130, -330]]) { const r = nav.route(58, 222, x, z); assert.ok(r.length < 1500); for (const [px, pz] of r.points.slice(2, -2)) assert.ok(w.isFree(px, pz, 0.5)); }
});

import { buy, fareFor, ITEMS, openWallet, packWallet, patience, reach, spec, stars, tipFor, topKmh } from '../src/game/economy.js';
import { LINES, line, number, PEOPLE } from '../src/game/speech.js';
import { newBikeState as freshBike, stepBike as moveBike } from '../src/entities/bikePhysics.js';
test('upgrades must be bought in order, and only with enough coins', () => {
  const w = openWallet({ coins: 300 }); assert.equal(buy(w, 'engine1'), false); assert.equal(buy(w, 'moto'), true); assert.equal(w.coins, 20); assert.equal(buy(w, 'moto'), false); assert.equal(buy(w, 'engine1'), false); assert.equal(topKmh(w.owned, 'moto'), 60); assert.equal(topKmh(w.owned, 'bike'), 40);
});
test('faster vehicles always reach farther and pay more', () => {
  const w = openWallet({ coins: 1e5 }); let last = 0, fare = 0; for (const i of ITEMS) { buy(w, i.id); if (!/moto|engine/.test(i.id)) continue; const k = topKmh(w.owned, 'moto'); assert.ok(k > last && reach(k) > (last ? reach(last) : 0)); last = k; } for (const m of [300, 900, 1600, 2400]) { const f = fareFor(m); assert.ok(f > fare); fare = f; } assert.equal(last, 90);
});
test('a damaged save cannot break the wallet', () => {
  for (const bad of [undefined, {}, { coins: 'x', owned: 3, vehicle: 'moto' }, { coins: -5, owned: ['engine3', 'nope'], trips: NaN }]) { const w = openWallet(bad); assert.ok(w.coins >= 0 && w.vehicle === 'bike' && !w.owned.has('engine3')); } const w = openWallet({ coins: 9, owned: ['moto', 'seat'], vehicle: 'moto', trips: 2, starSum: 9 }); assert.deepEqual(openWallet(JSON.parse(JSON.stringify(packWallet(w)))), w);
});
test('good rides earn tips and stars, rough ones do not', () => { const none = new Set(); assert.ok(tipFor(30, 1, none) > 8 && tipFor(30, 0.2, none) === 0 && tipFor(30, 1, new Set(['seat'])) > tipFor(30, 1, none)); assert.equal(stars(1), 5); assert.equal(stars(0), 1); assert.ok(patience(900, 40) > 900 / 11); });
test('numbers read correctly in Mandarin', () => { for (const [n, py, zh] of [[2, 'liǎng', '两'], [10, 'shí', '十'], [12, 'shí’èr', '十二'], [28, 'èrshíbā', '二十八'], [100, 'yìbǎi', '一百'], [105, 'yìbǎi líng wǔ', '一百零五'], [115, 'yìbǎi yīshíwǔ', '一百一十五'], [260, 'liǎngbǎi liùshí', '两百六十']]) assert.deepEqual(number(n), [py, zh]); });
test('every line has pinyin, characters and English, with nothing left blank', () => { for (const k of Object.keys(LINES)) for (let i = 0; i < LINES[k].length; i++) { const l = line(k, { py: 'Wàitān', zh: '外滩', en: 'the Bund', n: 'shí', nz: '十', num: 10 }, () => i / LINES[k].length); assert.ok(l.py && /[\u4e00-\u9fff]/.test(l.zh) && !/[\u4e00-\u9fff{}]/.test(l.py + l.en)); } assert.equal(new Set(PEOPLE.map((p) => p.en)).size, PEOPLE.length); });
test('the fastest motorbike reaches 90 km/h and stops', () => { const s = freshBike(0, 0, 0), sp = spec(new Set(['moto', 'engine1', 'engine2', 'engine3']), 'moto'); let t = 0; while (s.speed * 3.6 < 86 && t < 30) { moveBike(s, { throttle: 1, brake: 0, steer: 0 }, 1 / 60, null, sp); t += 1 / 60; } assert.ok(t < 14, `took ${t}`); for (let i = 0; i < 600; i++) moveBike(s, { throttle: 1, brake: 0, steer: 0 }, 1 / 60, null, sp); assert.ok(s.speed * 3.6 <= 90.01); });

import { effectiveKmh, kerbWear, repair, repairQuote, wearFor } from '../src/game/economy.js';
test('harder crashes wear the motorbike more, and light touches cost nothing', () => { assert.equal(wearFor(1), 0); assert.equal(kerbWear(5), 0); let last = 0; for (const v of [3, 8, 16.7, 25]) { assert.ok(wearFor(v) > last); last = wearFor(v); } assert.ok(last > 14 && last < 25); });
test('a worn motorbike slows down but always moves, and the bicycle never wears', () => { const o = new Set(['moto', 'engine1']); assert.equal(effectiveKmh(o, 'moto', 40), 70); let last = 71; for (const c of [30, 15, 1, 0]) { const k = effectiveKmh(o, 'moto', c); assert.ok(k < last && k >= 20); last = k; } assert.equal(effectiveKmh(o, 'bike', 0), 40); });
test('repairs cost what they should, and part repairs work with few coins', () => {
  const w = openWallet({ coins: 100, owned: ['moto'], condition: 50 }); assert.equal(repairQuote(w).cost, 18); assert.ok(repair(w)); assert.equal(w.condition, 100); assert.equal(w.coins, 82); assert.equal(repair(w), false);
  const p = openWallet({ coins: 7, owned: ['moto'], condition: 0 }); assert.ok(repair(p)); assert.equal(p.coins, 0); assert.ok(Math.abs(p.condition - 20) < 1e-9); assert.equal(repair(p), false);
  assert.equal(openWallet({ owned: ['moto'] }).condition, 100); assert.equal(openWallet({ condition: -4 }).condition, 0); assert.equal(openWallet(packWallet(p)).condition, p.condition);
});

import { existsSync } from 'node:fs';
import { PLACES as EVERY } from '../src/world/places.js';
import { PHOTO_INFO } from '../src/world/photoInfo.js';
test('every landmark has a picture with a credit', () => { for (const p of EVERY) { assert.ok(existsSync(new URL(`../src/photos/${p.id}.jpg`, import.meta.url)), `${p.en} has no picture`); const i = PHOTO_INFO[p.id]; assert.ok(i?.credit && i.licence && i.page.startsWith('https://'), p.en); } });

import { alike, choicesFor, Deck, LOCALS, reward, WORDS } from '../src/game/talk.js';
test('every flashcard makes a fair question with three different answers', () => {
  assert.equal(WORDS.length, 185); assert.ok(LOCALS.length >= 7);
  for (const w of WORDS) { assert.ok(/[\u4e00-\u9fff]/.test(w.zh) && w.py && w.en && !/[\u4e00-\u9fff]/.test(w.py + w.en), w.zh); assert.ok([1, 2].includes(reward(w))); assert.equal(w.py.replace(/[,.?!]/g, '').trim().split(/\s+/).length, w.zh.replace(/[，。？！]/g, '').length, `${w.zh} ${w.py}`);
    for (let k = 0; k < 20; k++) { const c = choicesFor(w); assert.equal(c.length, 3); assert.equal(c.filter((q) => q === w).length, 1); for (const a of c) for (const b of c) if (a !== b) assert.ok(!alike(a, b) && a.kind === w.kind, `${a.en} / ${b.en}`); } }
});
test('every word comes up once before any repeats, and a missed one returns soon', () => {
  const d = new Deck(), seen = new Set(WORDS.map(() => d.draw())); assert.equal(seen.size, WORDS.length); const w = d.draw(); d.again(w); assert.ok(Array.from({ length: 8 }, () => d.draw()).includes(w));
});

test('nobody speaks with the northern -r ending', () => {
  for (const f of ['game/talk.js', 'data/flashcards.json', 'game/speech.js', 'game/destinations.js', 'data/hotelPinyin.json']) { const s = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); assert.ok(!s.includes('儿'), f); assert.deepEqual((s.match(/[\p{L}’]*[āáǎàēéěèīíǐìōóǒòūúǔù][a-z]*r(?!\p{L})/gu) ?? []).filter((w) => !/èr$/.test(w)), [], f); }
});

import { clock, DAY, lightAt, NIGHT, tick } from '../src/world/daylight.js';
test('a full day takes the planned time and comes back round', () => { let h = 12, t = 0, wrapped = false; while (!(wrapped && h >= 12) && t < 3000) { const n = tick(h, 0.1); assert.ok(n >= 0 && n < 24); if (n < h) wrapped = true; h = n; t += 0.1; } assert.ok(Math.abs(t - (DAY + NIGHT)) < 2, String(t)); assert.equal(clock(14.5), '14:30'); assert.equal(clock(23.99), '23:50'); });
test('light changes smoothly, bright at noon and lamps on at night', () => { const noon = lightAt(12), midnight = lightAt(0); assert.ok(noon.sunlight > 0.99 && noon.night === 0); assert.ok(midnight.sunlight === 0 && midnight.night === 1 && midnight.moonlight > 0.9); let last = lightAt(0); for (let h = 0.02; h <= 24; h += 0.02) { const l = lightAt(h); for (const k of ['day', 'glow', 'sunlight', 'moonlight', 'night', 'dark']) assert.ok(l[k] >= 0 && l[k] <= 1 && Math.abs(l[k] - last[k]) < 0.13, `${k} at ${h}`); assert.ok(!(l.sunlight > 0 && l.moonlight > 0)); last = l; } });

test('hand-placed paths join the street network', () => {
  const nav = new Navigator({ p: [0, 0, 100, 0], e: [0, 1] }, { points: [[10, 10]], links: [[0, [10, 0]]] });
  assert.deepEqual(nav.route(0, 0, 10, 10).points.at(-2), [10, 10]);
});
