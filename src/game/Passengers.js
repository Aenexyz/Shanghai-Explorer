import { Character } from '../entities/Character.js';
import { angleDelta, clamp, damp, lerp } from '../core/math.js';
import { destinations, HIGHWAY } from './destinations.js';
import { fareFor, patience, reach, speedFor, stars, tipFor, topKmh } from './economy.js';
import { line, number, PEOPLE } from './speech.js';

const HAIL = 34, STOP = 5.2, DROP = 11;

/**
 * Locals who want a lift. Each one waits on the pavement and waves, walks to the bike, rides pillion,
 * pays, and strolls off. `game` supplies the player, bike, wallet, HUD and sound.
 */
export class Passengers {
  constructor(scene, lib, game) { Object.assign(this, { scene, lib, game, people: PEOPLE.map((who) => ({ who, state: 'away', x: 0, z: 0, heading: 0, vx: 0, body: null })), fare: null, near: null, spawnIn: 0, talk: 0, bubble: null }); }

  /** Called whenever a district is loaded. The current passenger comes along; everyone else is new. */
  enter() {
    const { city, nav } = this.game; this.list = destinations(city.id, city.district, nav); this.near = null; this.spawnIn = 0; for (const p of this.people) if (p !== this.fare?.person) this.#hide(p);
    const h = HIGHWAY[city.id], n = nav.nearest(h.x, h.z); this.gate = { x: nav.x[n], z: nav.z[n], label: `Go to ${h.name}`, gate: true };
    this.other = null; // destinations in the other district are worked out when someone needs one
  }
  #hide(p) { p.state = 'away'; p.offer = null; if (p.body) p.body.root.visible = false; }
  #body(p) { if (!p.body) { p.body = new Character(this.scene, this.lib, { ...p.who.look, bag: false }); p.body.root.traverse((o) => { o.castShadow = o.isMesh; }); } p.body.root.visible = true; return p.body; }
  get waiting() { return this.people.filter((p) => p.state === 'wait'); }

  /** Choose somewhere this person wants to go from (x, z). Now and then it is beyond the bike's reach. */
  #offer(x, z) {
    const { wallet, city, nav } = this.game, kmh = topKmh(wallet.owned, wallet.vehicle), max = reach(kmh), others = kmh >= 90 && Math.random() < 0.3, dream = !others && wallet.trips > 1 && kmh < 80 && Math.random() < 0.16;
    if (others) { const far = this.#elsewhere(); return { to: far[Math.floor(Math.random() * far.length)], metres: Math.max(300, nav.route(x, z, this.gate.x, this.gate.z).length), highway: true, fare: 0 }; }
    const all = this.list.map((d) => ({ d, m: Math.hypot(d.x - x, d.z - z) * 1.22 })).filter(({ m }) => m > 190), ok = all.filter(({ m }) => (dream ? m > max * 1.15 : m <= max * 0.92)), pool = ok.length ? ok : all.sort((a, b) => a.m - b.m).slice(0, 2); if (!pool.length) return null;
    const wide = pool.filter(({ m }) => m > Math.min(max, 2600) * 0.4), from = wide.length && Math.random() < 0.62 ? wide : pool, to = from[Math.floor(Math.random() * from.length)].d, metres = nav.route(x, z, to.x, to.z).length; return { to, metres, locked: metres > max * 1.08 ? speedFor(metres) : 0 };
  }
  #elsewhere() { return (this.other ??= this.game.otherDestinations()); }

  /** Put someone on the pavement near the player, looking at the street. */
  #spawn(first) {
    const { player, city, nav } = this.game, p = this.people.filter((q) => q.state === 'away').sort(() => Math.random() - 0.5)[0]; if (!p) return; const phone = this.game.wallet.owned.has('phone'), lo = first ? 16 : 45, hi = first ? 60 : phone ? 340 : 190;
    const [x0, z0, x1, z1] = city.data.meta.play, spots = []; for (let i = 0; i < nav.x.length; i++) { const x = nav.x[i], z = nav.z[i], d = Math.hypot(x - player.x, z - player.z); if (d > lo && d < hi && nav.links[i].length && x > x0 + 8 && x < x1 - 8 && z > z0 + 8 && z < z1 - 8) spots.push(i); }
    for (let k = 0; k < 12 && spots.length; k++) {
      const i = spots[Math.floor(Math.random() * spots.length)];
      for (let t = 0; t < 7; t++) { const a = Math.random() * 6.283, r = 1.6 + Math.random() * 3.2, x = nav.x[i] + Math.sin(a) * r, z = nav.z[i] + Math.cos(a) * r; if (city.heightAt(x, z) < 0.13 || !city.collision.isFree(x, z, 0.5) || this.waiting.some((q) => Math.hypot(q.x - x, q.z - z) < 28) || !this.#open(x, z, nav.x[i], nav.z[i])) continue; const offer = this.#offer(x, z); if (!offer) return; Object.assign(p, { state: 'wait', x, z, vx: 0, heading: Math.atan2(nav.x[i] - x, nav.z[i] - z), offer, called: 0, wave: 0 }); return; }
    }
  }
  /** Nothing solid between the person and the path, so the bike can get to them. */
  #open(x, z, nx, nz) { const n = Math.ceil(Math.hypot(nx - x, nz - z) / 0.5); for (let i = 1; i <= n; i++) if (!this.game.city.collision.isFree(x + ((nx - x) * i) / n, z + ((nz - z) * i) / n, 0.32)) return false; return true; }

  say(p, kind, vars, ms = 4200, voice = true) { this.speak(p, line(kind, vars), ms, voice); }
  /** Show one line over someone's head, and read it aloud. */
  speak(p, l, ms, voice = true) { this.bubble = { person: p, ...l, until: this.game.time + ms / 1000 }; this.game.hud.bubble(this.bubble); if (voice) this.game.sound.speak(l.zh, p.who.voice); }
  #vars(o) { return { py: o.to.py, zh: o.to.zh, en: o.to.en }; }
  price(o) { return fareFor(o.metres, o.highway); }

  accept() {
    const p = this.near, { player, bike, wallet, hud, sound } = this.game; if (!p || this.fare || !player.riding) return false; if (p.offer.locked) { this.say(p, 'far', this.#vars(p.offer)); hud.hint(`This trip needs ${p.offer.locked} km/h. See the garage.`, 3600); return false; }
    if (wallet.vehicle === 'moto' && wallet.condition <= 0) { hud.hint('Your motorbike has broken down. Repair it in the garage, or use your bicycle.', 4600); return false; }
    const o = p.offer; this.fare = { person: p, ...o, price: this.price(o), mood: 0.92, time: 0, allow: patience(o.metres, Math.min(topKmh(wallet.owned, wallet.vehicle), 80)), aboard: false, chatAt: 9, last: 0, bumps: 0 }; p.state = 'board'; p.blend = 0; p.offer = null; bike.state.speed = 0; this.near = null; sound.click(); this.game.fareChanged(); return true;
  }
  cancel() { const f = this.fare; if (!f) return; const p = f.person; this.say(p, 'cancel'); this.#off(p); this.fare = null; this.game.fareChanged(); }
  #off(p) { const s = this.game.bike.state, c = this.game.city.collision; for (const [side, along] of [[-1, -0.3], [1, -0.3], [-1, -1], [1, -1], [0, -1.6], [0, 0]]) { const x = s.x + Math.cos(s.heading) * side * 0.85 + Math.sin(s.heading) * along, z = s.z - Math.sin(s.heading) * side * 0.85 + Math.cos(s.heading) * along; if (!c.isFree(x, z, 0.3) && side + along) continue; Object.assign(p, { x, z, state: 'leave', t: 0, blend: 0, heading: s.heading + side * 1.2, vx: 0 }); break; } this.game.player.character.showPack(true); }

  #finish() {
    const f = this.fare, { wallet, hud, sound } = this.game, tip = tipFor(f.price, f.mood, wallet.owned), total = f.price + tip, n = stars(f.mood), [py, zh] = number(total); this.#off(f.person); this.fare = null; wallet.coins += total; wallet.earned += total; wallet.trips++; wallet.starSum += n; this.say(f.person, f.mood > 0.45 ? 'good' : 'bad', { n: py, nz: zh, num: total }, 5200); hud.paid({ total, tip, stars: n, name: f.person.who.en }); sound.coins(); this.game.fareChanged(true);
  }

  update(dt) {
    const g = this.game, { player, bike, city, camera } = g, kmh = player.speed * 3.6; this.spawnIn -= dt;
    if (this.spawnIn <= 0) { const want = g.wallet.owned.has('phone') ? 5 : 4, n = this.waiting.length; this.spawnIn = n ? 1.6 : 0.3; if (n < want) this.#spawn(!n && !this.fare); }
    let best = null, bd = STOP;
    for (const p of this.people) {
      if (p.state === 'away') continue; const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (p.state === 'wait') {
        if (d > (g.wallet.owned.has('phone') ? 460 : 280)) { this.#hide(p); continue; } const show = d < 75, talk = this.game.bystanders.talk; if (p.body) p.body.root.visible = show; if (!show) continue; const b = this.#body(p), look = d < HAIL && !this.fare && !talk;
        if (look) { p.heading += angleDelta(p.heading, Math.atan2(player.x - p.x, player.z - p.z)) * damp(5, dt); if (d < 26 && g.time > p.called) { p.called = g.time + 14; this.say(p, 'hail', {}, 3600, d < 22); } } p.wave = lerp(p.wave, look && d > 2.5 ? 1 : 0, damp(6, dt));
        this.#stand(p, b, 0, dt); b.wave(p.wave, g.time); if (d < bd && !this.fare && !talk) { bd = d; best = p; }
      } else if (p.state === 'board') {
        const b = this.#body(p), s = bike.state, tx = s.x - Math.sin(s.heading) * 0.6 - Math.cos(s.heading) * 0.62, tz = s.z - Math.cos(s.heading) * 0.6 + Math.sin(s.heading) * 0.62, gx = tx - p.x, gz = tz - p.z, L = Math.hypot(gx, gz);
        if (!p.blend && L > 0.22 && (p.walked = (p.walked ?? 0) + dt) < 3.5) { const v = Math.min(3.2, L / dt); p.x += (gx / L) * v * dt; p.z += (gz / L) * v * dt; p.heading += angleDelta(p.heading, Math.atan2(gx, gz)) * damp(12, dt); this.#stand(p, b, v, dt); }
        else { if (!p.blend) g.player.character.showPack(false); p.blend = Math.min(1, (p.blend || 0) + dt / 0.55); this.#seat(p, b, dt); if (p.blend === 1) { p.walked = 0; p.state = 'ride'; this.fare.aboard = true; this.say(p, 'board'); } }
      } else if (p.state === 'ride') { this.#seat(p, this.#body(p), dt); this.#trip(dt, kmh); }
      else if (p.state === 'leave') {
        const b = this.#body(p); p.t += dt; const v = p.t < 2.6 ? 0 : 1.3; if (p.t < 2.6) p.heading += angleDelta(p.heading, Math.atan2(player.x - p.x, player.z - p.z)) * damp(6, dt); else { const q = city.collision.resolve(p.x + Math.sin(p.heading) * v * dt, p.z + Math.cos(p.heading) * v * dt, 0.3); p.x = q.x; p.z = q.z; if (q.hit) p.heading += dt * 2.4; } this.#stand(p, b, v, dt); b.wave(p.t < 2.6 ? clamp(p.t * 3, 0, 1) : 0, g.time); if (p.t > 16 || (p.t > 6 && d > 30)) this.#hide(p);
      }
    }
    if (best !== this.near) { this.near = best; if (best) this.say(best, 'ask', this.#vars(best.offer), 6000); }
    if (this.bubble && (g.time > this.bubble.until || this.bubble.person.state === 'away')) { this.bubble = null; g.hud.bubble(null); }
    if (this.bubble) { const b = this.bubble.person.body; if (b) { b.head.getWorldPosition(this.v ??= camera.position.clone()); this.v.y += 0.46; const w = Math.hypot(this.v.x - camera.position.x, this.v.z - camera.position.z); this.v.project(camera); g.hud.bubbleAt(this.v.z < 1 && w < 60 ? this.v : null); } else g.hud.bubbleAt(null); }
  }
  #trip(dt, kmh) {
    const f = this.fare, g = this.game; if (!f?.aboard) return; const p = f.person, { player, bike } = g; f.time += dt; f.chatAt -= dt; p.x = player.x; p.z = player.z; const quiet = !this.bubble;
    if (bike.state.impact > 1.6 && g.time > f.last) { f.last = g.time + 1.5; f.bumps++; f.mood = Math.max(0, f.mood - 0.13); this.say(p, 'bump', {}, 2600); }
    if (f.time > f.allow) f.mood = Math.max(0.12, f.mood - dt * 0.006); else if (kmh > 24) f.mood = Math.min(1, f.mood + dt * 0.0016);
    const goal = f.to.district === g.city.id ? f.to : this.gate, d = Math.hypot(goal.x - player.x, goal.z - player.z);
    if (d < DROP) { if (goal.gate) { if (player.speed < 40) g.highway(f.to.district); return; } if (player.speed < 1.6) { this.#finish(); return; } if (!f.told) { f.told = true; g.hud.hint('Stop here to drop off your passenger', 3500); } } else if (d > DROP * 3) f.told = false;
    if (quiet && f.chatAt <= 0) { const left = g.route?.left ?? d; f.chatAt = 13 + Math.random() * 8; if (f.time > f.allow) this.say(p, 'late'); else if (left < 130 && !goal.gate && !f.close) { f.close = true; this.say(p, 'near'); } else this.say(p, kmh > 52 && Math.random() < 0.5 ? 'fast' : 'chat'); }
  }
  #stand(p, b, v, dt) { const y = this.game.city.heightAt(p.x, p.z); b.root.position.set(p.x, y, p.z); b.root.rotation.set(0, p.heading, 0); b.legs.forEach((l) => (l.thigh.rotation.z = 0)); b.apply(b.walkPose(v, dt)); }
  #seat(p, b, dt) { b.pillion(this.game.bike, p.blend ?? 1, p, dt, this.game.city.heightAt(p.x, p.z)); }

  /** For the maps: who is waiting, and whether the bike can manage their trip. */
  get marks() { const r = this.game.wallet.owned.has('phone') ? 460 : 170, { player } = this.game; return this.fare ? [] : this.waiting.filter((p) => Math.hypot(p.x - player.x, p.z - player.z) < r).map((p) => ({ x: p.x, z: p.z, locked: !!p.offer.locked })); }
}
