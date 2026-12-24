import { Character } from '../entities/Character.js';
import { angleDelta, damp, lerp } from '../core/math.js';
import { choicesFor, Deck, LOCALS, reward } from './talk.js';

const NEAR = 3.1, PART = 5.6, SEEN = 58, GONE = 88, HEARD = 20, AGAIN = 20;

/**
 * People out for a walk. They stroll along the pavements near the player, now and then saying a Mandarin
 * word or phrase. Come close and one stops, and the player picks what it means from three English answers.
 * A right answer earns a coin or two.
 */
export class Bystanders {
  constructor(scene, lib, game) { Object.assign(this, { scene, lib, game, people: LOCALS.map((who) => ({ who, state: 'away', x: 0, z: 0, heading: 0, body: null, rest: 0, met: -99, wave: 0, word: null, apart: true })), talk: null, spawnIn: 0, mutter: 2, deck: new Deck(), count: 5 }); }

  enter() { this.#close(); for (const p of this.people) { this.#hide(p); p.met = -99; p.apart = true; } this.spawnIn = 0; this.pause = 0; this.first = true; }
  #hide(p) { p.state = 'away'; if (p.body) p.body.root.visible = false; }
  #body(p) { if (!p.body) { p.body = new Character(this.scene, this.lib, { ...p.who.look, bag: false }); p.body.root.traverse((o) => { o.castShadow = o.isMesh; }); } return p.body; }
  /** Pavement, with room for a person. */
  #clear(x, z) { const { city } = this.game; return city.heightAt(x, z) > 0.13 && city.collision.isFree(x, z, 0.34); }
  #path(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.6); for (let i = 1; i <= n; i++) if (!this.#clear(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }

  #spawn() {
    const { player, nav, passengers, city } = this.game, p = this.people.filter((q) => q.state === 'away').sort((a, b) => a.met - b.met || Math.random() - 0.5)[0]; if (!p) return;
    const lo = this.first ? 9 : 24;
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * 6.283, r = lo + Math.random() * (SEEN - lo) * (this.first ? 0.6 : 1), x = player.x + Math.sin(a) * r, z = player.z + Math.cos(a) * r;
      if (!this.#clear(x, z) || this.people.some((q) => q.state !== 'away' && Math.hypot(q.x - x, q.z - z) < 9) || passengers.waiting.some((q) => Math.hypot(q.x - x, q.z - z) < 9) || city.doors.some((d) => Math.hypot(d.x - x, d.z - z) < 6)) continue;
      const n = nav.nearest(x, z); if (Math.hypot(nav.x[n] - x, nav.z[n] - z) > 16) continue; // not in closed yards
      Object.assign(p, { state: 'stroll', x, z, heading: Math.random() * 6.283, goal: null, rest: Math.random() * 2, wave: 0 }); return;
    }
  }
  /** Choose the next stretch of pavement: straight on if possible, turning back last. */
  #next(p) {
    for (const turn of [0, 0.25, 0.5, 0.8, 1.2, 1.6, 2.2, 2.8, 3.14]) { const side = Math.random() < 0.5 ? 1 : -1; for (const s of turn ? [side, -side] : [1]) for (const L of [14, 7]) { const a = p.heading + s * turn, x = p.x + Math.sin(a) * L, z = p.z + Math.cos(a) * L; if (this.#path(p.x, p.z, x, z)) { p.goal = { x, z }; return; } } }
    p.rest = 5 + Math.random() * 8;
  }

  // ------------------------------------------------------------------ talking
  /** Show a word in characters and pinyin over someone's head and read it aloud. The meaning stays out until it is answered. */
  #say(p, secs, en = '') { const { word } = p; this.game.passengers.speak(p, { py: word.py, zh: word.zh, han: word.zh, en }, secs * 1000); }
  #hush(p) { const { passengers, hud } = this.game; if (passengers.bubble?.person === p) { passengers.bubble = null; hud.bubble(null); } }
  #start(p) { p.word ??= this.deck.draw(); p.state = 'talk'; p.met = this.game.time; p.apart = false; this.talk = { p, step: 'answer', at: 0, idle: 0, options: choicesFor(p.word) }; this.#say(p, 60); this.game.hud.chat(this.talk.options.map((w) => w.en), p.who); }
  /** The player's choice, counted from 0. */
  answer(i) {
    const t = this.talk, g = this.game; if (t?.step !== 'answer' || !t.options[i]) return; const { word } = t.p, right = t.options[i] === word, pay = right ? reward(word) : 0;
    t.step = 'told'; t.at = g.time + (right ? 2.4 : 3.8) + word.zh.length * 0.08; g.hud.chatResult(i, t.options.indexOf(word), pay); this.#say(t.p, 9, word.en);
    if (right) { g.wallet.coins += pay; g.wallet.earned += pay; g.hud.wallet(g.wallet); g.persist(); g.sound.coins(); t.p.wave = 0.01; } else { this.deck.again(word); g.sound.click(); }
    t.done = true;
  }
  get waiting() { return this.talk?.step === 'answer'; }
  #close() { const t = this.talk; if (!t) return; this.talk = null; this.pause = this.game.time + 4; this.#hush(t.p); if (t.done) t.p.word = null; t.p.state = 'stroll'; t.p.goal = null; t.p.rest = 1.6; t.p.met = this.game.time; this.game.hud.chat(null); }
  /** Stop when the player walks off, a passenger gets on, or nobody answers. The same word is asked next time. */
  leave() { this.#close(); }
  #converse() {
    const t = this.talk, { player, time, passengers } = this.game, d = Math.hypot(t.p.x - player.x, t.p.z - player.z);
    if (d > PART || passengers.fare) this.leave(); else if (t.step === 'told') { if (time >= t.at) this.#close(); } else if ((t.idle += this.dt) > 40) this.leave();
  }
  /** Now and then someone in earshot says their word to themselves. */
  #murmur() {
    const { player, passengers } = this.game; if ((this.mutter -= this.dt) > 0) return; this.mutter = 1; if (this.talk || passengers.bubble || passengers.fare || passengers.near) return;
    const near = this.people.filter((p) => p.state === 'stroll' && p.body?.root.visible && Math.hypot(p.x - player.x, p.z - player.z) < HEARD); if (!near.length) return; const p = near[Math.floor(Math.random() * near.length)]; p.word ??= this.deck.draw(); this.#say(p, 3.4 + p.word.zh.length * 0.12); this.mutter = 7 + Math.random() * 6;
  }

  update(dt) {
    const g = this.game, { player, passengers } = g; this.dt = dt; this.spawnIn -= dt;
    if (this.spawnIn <= 0) { const n = this.people.filter((p) => p.state !== 'away').length; if (n < this.count) this.#spawn(); else this.first = false; this.spawnIn = this.first ? 0.05 : 1.2; if (this.first && (this.tries = (this.tries ?? 0) + 1) > 30) { this.first = false; this.tries = 0; } }
    if (this.talk) this.#converse(); this.#murmur();
    const free = !this.talk && !(g.time < this.pause) && !passengers.fare && !passengers.near && player.speed < 3.4; let best = null, bd = NEAR;
    for (const p of this.people) {
      if (p.state === 'away') continue; const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz); if (d > GONE) { this.#hide(p); continue; }
      const b = this.#body(p); b.root.visible = d < SEEN + 12; let v = 0; if (d > PART + 1) p.apart = true; const fresh = p.apart && g.time - p.met > AGAIN, greet = p.state === 'talk' || g.time - p.met < 3;
      if (p.state === 'talk' || (d < 6 && fresh && !this.talk) || greet) { p.heading += angleDelta(p.heading, Math.atan2(dx, dz)) * damp(6, dt); }
      else if (p.rest > 0) { p.rest -= dt; }
      else if (!p.goal) { if (Math.random() < 0.14) p.rest = 3 + Math.random() * 7; else this.#next(p); }
      else { const gx = p.goal.x - p.x, gz = p.goal.z - p.z, L = Math.hypot(gx, gz); if (L < 0.35) p.goal = null; else { v = p.pace ??= 0.95 + Math.random() * 0.4; p.heading += angleDelta(p.heading, Math.atan2(gx, gz)) * damp(5, dt); p.x += (gx / L) * v * dt; p.z += (gz / L) * v * dt; } }
      // Step aside rather than being walked or ridden through
      const room = player.riding ? 1.05 : 0.7; if (d < room && d > 0.01) { const x = p.x - (dx / d) * (room - d), z = p.z - (dz / d) * (room - d); if (g.city.collision.isFree(x, z, 0.3)) { p.x = x; p.z = z; } }
      p.wave = lerp(p.wave, (g.time - p.met < 2.4 && p.state !== 'talk') || (d < 9 && d > NEAR && fresh && !this.talk) ? 1 : 0, damp(6, dt));
      const y = g.city.heightAt(p.x, p.z); b.root.position.set(p.x, y, p.z); b.root.rotation.set(0, p.heading, 0); b.apply(b.walkPose(v, dt)); b.arms[1].fore.rotation.z = 0; b.wave(p.wave, g.time);
      if (free && fresh && d < bd) { bd = d; best = p; }
    }
    if (best) this.#start(best);
  }
}
