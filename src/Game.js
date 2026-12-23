import * as THREE from 'three';
import { loadPhotoSurfaces } from './world/photoSurfaces.js';
import { surface } from './world/surface.js';
import { createMaterials } from './world/materials.js';
import { setTextureScale } from './world/textures.js';
import { DECK_PATHS } from './world/chenyi.js';
import { City } from './world/City.js';
import { Sky } from './world/Sky.js';
import { clock, tick } from './world/daylight.js';
import { PLACES } from './world/places.js';
import { DISTRICTS, STATIONS, hotelId } from './world/districts.js';
import { Ride, trips } from './metro/Ride.js';
import { Navigator, follow as along } from './core/nav.js';
import { Motorbike } from './entities/Motorbike.js';
import { Passengers } from './game/Passengers.js';
import { Bystanders } from './game/Bystanders.js';
import { destinations, HIGHWAY } from './game/destinations.js';
import { buy, ITEMS, kerbWear, openWallet, packWallet, repair, spec, wearFor, WORN } from './game/economy.js';
import { Bicycle } from './entities/Bicycle.js';
import { Player } from './entities/Player.js';
import { FollowCamera } from './core/FollowCamera.js';
import { Input } from './core/Input.js';
import { Sound } from './core/Sound.js';
import { QUALITY } from './core/quality.js';
import { load, save } from './core/storage.js';
import { clamp, smoothstep } from './core/math.js';
import { Landmarks, SHOW } from './world/Landmarks.js';
import { HUD } from './ui/HUD.js';

const pause = () => new Promise((r) => setTimeout(r, 0)), wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.state = 'title'; this.time = 0;
    const saved = load(), phone = matchMedia('(pointer: coarse)').matches;
    this.settings = { quality: phone ? 'medium' : 'high', adaptive: true, showFps: false, daytime: 'cycle', sensitivity: 1, invertY: false, sound: true, voices: true, english: true, ...saved.settings }; this.wallet = openWallet(saved.wallet);
    if (!QUALITY[this.settings.quality]) this.settings.quality = 'medium';
    this.found = new Set((saved.found ?? []).filter((id) => PLACES.some((p) => p.id === id)));
    this.hotelsFound = new Set(saved.hotels ?? []); this.isHotelFound = (i) => this.hotelsFound.has(hotelId(this.city.id, i)); this.saved = saved; this.saveTimer = 0; this.navTimer = 0; this.route = null; this.perChunk = { last: null };
    this.hour = Number.isFinite(saved.hour) ? saved.hour % 24 : 14.5; this.phone = phone; this.scale = 1; this.perf = { t: 0, n: 0 }; this.lodTimer = 0;
  }

  async init() {
    this.hud = new HUD({
      start: () => this.setState('playing'), resume: () => this.setState('playing'), pause: () => this.setState('paused'), openMap: () => this.setState('map'), closeMap: () => this.setState('playing'),
      reset: () => { this.#placeAt(this.city.district.spawn, this.city.district.bike); this.setState('playing'); },
      airport: async () => { this.hud.fade(true); await wait(480); this.enter('airport'); this.#placeAt(this.city.district.spawn, this.city.district.bike); await this.settle(this.player.x, this.player.z); this.pickTarget(); this.persist(); this.setState('playing'); this.hud.fade(false); },
      job: () => this.action('use'), answer: (i) => this.bystanders.answer(i), garage: () => this.setState('garage'), buy: (id) => this.buy(id), repair: () => this.repair(), vehicle: (v) => this.useVehicle(v), dropOff: () => this.dropOff(),
      metro: () => this.action('use'), skip: () => { if (this.state === 'ride' && !this.arriving) this.#arrive(); },
      photo: () => this.openPhoto(), bike: () => this.action('bike'), bell: () => this.action('bell'),
      target: (hit) => { this.setTarget(hit); this.setState('playing'); this.hud.hint(this.goal?.via ? `Take the metro to ${this.goal.via}` : `Follow the blue line to ${this.target.en}`); },
      setting: (k, v) => { this.settings[k] = v; this.applySettings(); this.persist(); },
    }, DISTRICTS.airport.data);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(56, 1, 0.25, 6000);
    this.hud.progress('Painting shopfronts…'); await Promise.race([document.fonts?.load('800 40px "Overpass Variable"') ?? 0, new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); await pause();
    setTextureScale(this.phone ? 0.5 : 1); const photos = await loadPhotoSurfaces(this.phone); const D = Object.entries(DISTRICTS), lib = (this.lib = createMaterials({ names: Object.assign({}, ...D.map(([, d]) => d.data.names)), hotels: D.flatMap(([, d]) => d.data.hotels), hotelCounts: D.map(([id, d]) => [id, d.data.hotels.length]) }, photos));
    this.hud.progress('Laying out streets…'); await pause();
    // People who played before the airport existed carry on in the city
    const first = DISTRICTS[this.saved.district] ? this.saved.district : this.saved.at ? 'bund' : 'airport'; this.sky = new Sky(this.scene, this.renderer, lib, DISTRICTS.bund.data.sky); this.water = lib.mats.water.normalMap; this.sound = new Sound(); this.#beacon();
    this.vehicles = { bike: new Bicycle(this.scene, lib, DISTRICTS[first].bike), moto: new Motorbike(this.scene, lib, DISTRICTS[first].bike) }; this.bike = this.vehicles[this.wallet.vehicle]; this.fitVehicles(); this.passengers = new Passengers(this.scene, lib, this); this.bystanders = new Bystanders(this.scene, lib, this); this.enter(first); const { spawn, bike } = this.city.district; this.player = new Player(this.scene, lib, this.city, this.bike, spawn); this.#placeAt(spawn, bike, false);
    this.follow = new FollowCamera(this.camera, this.city.collision, spawn.heading); this.hud.progress('Calling the train…'); await pause(); this.ride = new Ride(lib, this.sky);
    this.input = new Input(this.canvas, this.hud.controls, { onLook: (x, y) => (this.state === 'ride' ? this.ride.rotate(x, y, 0.0026 * this.settings.sensitivity) : this.follow.rotate(x, y)), onZoom: (d) => this.follow.wheel(d), onAction: (a) => this.action(a), onTap: (x, y) => { const p = this.landmarks.pick(x, y, this.camera); if (p) this.openPhoto(p); return !!p; }, isPlaying: () => this.state === 'playing', isRiding: () => this.state === 'ride' });
    const at = this.saved.at; if (at?.length === 3 && at.every(Number.isFinite)) { const f = this.city.freeSpot(at[0], at[1], 0.34); this.player.teleport(f.x, f.z, at[2]); this.follow.yaw = at[2]; const b = this.saved.bike; if (b?.every(Number.isFinite)) this.bike.place(...b); }
    this.pickTarget(); this.applySettings(); this.resize(); addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.setState('paused'); this.hud.hint('The graphics driver reset. Reload the page to continue.', 1e7); });
    await this.settle(this.titleAt.x, this.titleAt.z, true); this.hud.progress('Switching on the lights…'); await pause();
    this.hud.wallet(this.wallet); this.hud.show(this.state, this.settings, this); this.player.update(0.016, this.input.read(), 0); this.#navigate(0); this.hud.update(1, { ...this, yaw: 0 }); this.update(0.016); this.render(); this.hud.ready(); // the first frame compiles the shaders
  }

  /** Swap the loaded part of the city. Only one district is ever in memory as 3D. */
  enter(id) {
    if (this.city?.id === id) return; this.city?.dispose(); this.landmarks?.dispose(); const d = DISTRICTS[id]; this.city = new City(this.scene, d, id, this.lib); this.nav = new Navigator(d.data.graph, id === 'bund' ? DECK_PATHS : null); this.sky.lujiazui.visible = id === 'bund'; this.route = null; this.lodTimer = 0; this.perChunk.last = null;
    if (!d.ready) { d.ready = true; if (id === 'airport') { const e = this.city.doors[0], s = Math.sin(e.ry), c = Math.cos(e.ry); Object.assign(d.spawn, { x: e.x + s * 10, z: e.z + c * 10, heading: e.ry + Math.PI }); Object.assign(d.bike, { x: e.x + s * 9 + c * 3, z: e.z + c * 9 - s * 3, heading: e.ry + Math.PI + 0.4 }); Object.assign(d.title, { x: e.x + s * 15 - c * 4, z: e.z + c * 15 + s * 4, y: 4.2, a: e.ry + Math.PI - 0.16 }); } for (const p of [...d.places, d.spawn, d.bike]) Object.assign(p, this.city.freeSpot(p.x, p.z, 0.55)); } this.landmarks = new Landmarks(this.scene, this.city); if (this.q) this.city.configure(this.q); this.titleAt = d.spawn;
    this.passengers?.enter(); this.bystanders?.enter(); if (this.player) { this.player.city = this.city; this.follow.collision = this.city.collision; } this.hud.setDistrict(id, d.data, d.places, this.city.doors);
  }
  #placeAt(p, bike, camera = true) { this.perChunk.last = null; if (this.player.riding) { this.bike.ridden = false; this.player.mode = 'walk'; this.player.blend = 0; } if (bike) this.bike.place(bike.x, bike.z, bike.heading); this.player.teleport(p.x, p.z, p.heading); if (camera) { this.follow.yaw = p.heading; this.follow.started = false; this.follow.idle = 0; } }

  /** Station entrance the player is standing at, if any. */
  #doorNear() { const { x, z } = this.player; return this.city.doors.find((d) => Math.hypot(d.x - x, d.z - z) < 4.2) ?? null; }
  openStation(door = this.door) { if (!door || this.state !== 'playing') return; this.hud.fillStation(door.station, trips(door.station, STATIONS), (t) => this.takeTrain(t)); this.sound.click(); this.setState('station'); }
  async takeTrain(trip) {
    if (this.boarding || this.passengers.fare) return; this.sound.engine(-1); this.boarding = true; this.hud.fade(true); await wait(this.fast ? 0 : 480); if (this.player.riding) { this.bike.ridden = false; this.player.mode = 'walk'; this.player.blend = 0; } this.beam.visible = this.ring.visible = false; this.ride.start(trip, this.player.character); this.hud.rideStart(this.ride); this.hud.rideUpdate(this.ride); this.resize(); this.setState('ride'); this.sound.chime(); this.arriving = false;
    await pause(); this.enter(trip.to.district); const from = this.city.district.places.find((p) => !this.found.has(p.id)) ?? this.city.district.spawn, door = this.city.doors.filter((d) => d.station === trip.to).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0] ?? this.city.district.spawn; const out = door.ry === undefined ? door : this.city.freeSpot(door.x + Math.sin(door.ry) * 2.6, door.z + Math.cos(door.ry) * 2.6, 0.5); this.exit = { x: out.x, z: out.z, heading: door.ry ?? door.heading }; this.city.plan(door.x, door.z); this.perChunk.last = [door.x, door.z]; this.boarding = false; this.hud.fade(false);
  }
  async #arrive() {
    this.arriving = true; this.hud.fade(true); await wait(this.fast ? 0 : 480); this.sound.train(-1); this.ride.end(); const e = this.exit, side = { x: e.x + Math.cos(e.heading) * 2.2, z: e.z - Math.sin(e.heading) * 2.2 }, b = this.city.freeSpot(side.x, side.z, 0.7); this.#placeAt(e, { x: b.x, z: b.z, heading: e.heading }); await this.settle(e.x, e.z); this.setState('playing'); this.sound.chime(false);
    if (!this.target || this.target.district === this.city.id || !this.manualTarget) this.pickTarget(); this.navTimer = 0; this.persist(); this.hud.hint(`Welcome to ${this.ride.trip.to.en}. Your ${this.wallet.vehicle === 'moto' ? 'motorbike' : 'bicycle'} is beside you.`, 4200); this.hud.fade(false); this.arriving = false;
  }

  /** Build everything needed around a point before showing it. */
  async settle(x, z, report = false) {
    this.city.configure(this.q); this.city.plan(x, z); const total = this.city.queue.length || 1; let left = total;
    while (left && this.city.queue.length && this.city.queue[0][0] < 260) { left = this.city.work(40); if (report) this.hud.progress(`Building the city… ${Math.min(99, Math.round((1 - left / total) * 130))}%`); await pause(); }
    this.perChunk.last = [x, z];
  }

  #beacon() {
    const g = new THREE.CylinderGeometry(0.75, 0.75, 26, 24, 1, true); g.translate(0, 13, 0);
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying float h; void main(){ h = position.y/26.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; uniform float t, k; void main(){ float a = pow(1.-h,2.2)*(.42+.1*sin(t*3.-h*22.)); gl_FragColor = vec4(1.,.78,.18,a*k); }' }));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.95, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc629', transparent: true, opacity: 0.95, depthWrite: false })); this.scene.add(this.beam, this.ring);
  }

  applySettings() {
    const s = this.settings, q = (this.q = QUALITY[s.quality]); if (!s.adaptive) this.scale = 1;
    this.sky.setShadows(q.shadow, q.shadowRadius); this.sky.setHaze(q.haze); surface.reach.value = q.reach; this.city.configure(q); this.perChunk.last = null; this.follow.sensitivity = s.sensitivity; this.follow.invertY = s.invertY; this.sound.on = s.sound; this.sound.voices = s.voices; this.bystanders.count = { low: 4, medium: 5 }[s.quality] ?? 7; document.body.classList.toggle('noEnglish', !s.english); this.lodTimer = 0; this.resize(); this.hud.settings(s);
  }
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.pixelRatio) * this.scale); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.ride) { const c = this.ride.camera; c.aspect = w / h; c.fov = w < h ? 82 : 66; c.updateProjectionMatrix(); }
    this.dirty = null; // redraw once even while paused
    if (this.state === 'map') this.hud.renderMap(this);
  }
  persist() { const p = this.player, b = this.bike.state, r = (v) => Math.round(v * 100) / 100; if (this.state === 'ride') return; save({ hour: Math.round(this.hour * 100) / 100, district: this.city.id, settings: this.settings, found: [...this.found], hotels: [...this.hotelsFound], at: [r(p.x), r(p.z), r(p.heading)], bike: [r(b.x), r(b.z), r(b.heading)], wallet: packWallet(this.wallet) }); }

  setState(s) {
    if (s === this.state) return; this.state = s; this.input.clear(); if (s !== 'playing') this.sound?.engine(-1); if (s !== 'playing' && document.pointerLockElement) document.exitPointerLock();
    if (s === 'playing' && this.wasTitle !== false) { this.wasTitle = false; this.follow.started = false; } this.hud.show(s, this.settings, this);
  }
  action(a) {
    if (a === 'pause') { if (this.state === 'ride') return; if (this.state !== 'title') this.setState(this.state === 'playing' ? 'paused' : 'playing'); return; }
    if (a === 'map') { if (this.state === 'playing' || this.state === 'map') this.setState(this.state === 'map' ? 'playing' : 'map'); return; }
    if (this.state === 'ride') return;
    if (a === 'garage') { if (this.state === 'playing' || this.state === 'garage') this.setState(this.state === 'garage' ? 'playing' : 'garage'); return; }
    if (a === 'use') { if (this.state === 'photo' || this.state === 'station' || this.state === 'garage') this.setState('playing'); else if (this.state === 'playing') { if (this.bystanders.waiting) return; if (this.passengers.near) { if (this.player.riding) this.passengers.accept(); else this.action('bike'); } else if (this.door && !this.passengers.fare) this.openStation(); else this.openPhoto(); } return; }
    if (this.state !== 'playing') return;
    if (a === 'say1' || a === 'say2') { this.bystanders.answer(a === 'say1' ? 0 : 1); return; }
    if (a === 'bell') { if (this.player.riding) this.sound[this.wallet.vehicle === 'moto' ? 'horn' : 'bell'](); return; }
    if (this.player.riding && this.passengers.fare) { this.hud.hint('Drop off your passenger first, or cancel the trip'); return; }
    const r = this.player.toggleBike(); if (!r) return; this.input.pedal = this.input.brake = false; this.sound.click();
    if (r === 'fetched') this.hud.hint(`Your ${this.wallet.vehicle === 'moto' ? 'motorbike' : 'bicycle'} was brought over`); if (r === 'blocked') this.hud.hint('Not enough room here. Move a little and try again.');
  }

  openPhoto(p = this.landmarks.near) { if (!p || this.state !== 'playing') return; this.hud.fillPhoto(this.landmarks.info(p), this.landmarks.source(p)); this.sound.click(); this.setState('photo'); }

  // ------------------------------------------------------------------ rides and garage
  fitVehicles() { for (const [id, v] of Object.entries(this.vehicles)) { v.spec = spec(this.wallet.owned, id, this.wallet.condition); v.fit(this.wallet.owned); v.root.visible = v === this.bike; } }
  otherDestinations() { return Object.entries(DISTRICTS).filter(([id]) => id !== this.city.id).flatMap(([id, d]) => destinations(id, d, new Navigator(d.data.graph))); }
  buy(id) {
    if (!buy(this.wallet, id)) return; this.sound.upgrade(); if (id === 'moto') { if (this.passengers.fare) this.motoNext = true; else this.useVehicle('moto'); } this.fitVehicles(); this.passengers.enter(); this.persist(); this.hud.show(this.state, this.settings, this); this.hud.wallet(this.wallet);
  }
  repair() { if (!repair(this.wallet)) return; this.warned = false; this.sound.upgrade(); this.fitVehicles(); this.persist(); this.hud.wallet(this.wallet); this.hud.show(this.state, this.settings, this); }
  /** Crashes and kerbs wear the motorbike down. One crash counts once, by its hardest moment. */
  #wear(dt) {
    const w = this.wallet, s = this.bike.state, on = w.vehicle === 'moto' && this.player.riding; this.vehicles.moto.smoke(w.vehicle === 'moto' && w.condition < 30 ? 1 - w.condition / 30 : 0, dt); this.kerbIn = Math.max(0, (this.kerbIn ?? 0) - dt);
    const c = (this.crash ??= { left: 0, worst: 0, lost: 0 }); c.left -= dt; if (c.left <= 0) c.worst = c.lost = 0; if (!on || w.condition <= 0) return;
    let loss = wearFor(s.impact); if (loss > c.worst) { const more = loss - c.worst; if (!c.worst) c.left = 0.9; c.worst = loss; loss = more; if (c.worst > 3) this.sound.crash(Math.min(1, c.worst / 20)); } else loss = 0;
    const hit = loss; if (!this.kerbIn && kerbWear(s.kerb)) { loss += kerbWear(s.kerb); this.kerbIn = 0.6; this.sound.bump(); } if (!loss) return;
    c.lost += Math.min(loss, w.condition); w.condition = Math.max(0, w.condition - loss); this.fitVehicles(); this.hud.damaged();
    const now = Math.ceil(w.condition); if (!now) { this.hud.hint('Your motorbike broke down! Open the garage to repair it.', 5200); this.persist(); } else if (w.condition < WORN && !this.warned) { this.warned = true; this.hud.hint(`Motorbike at ${now}% and losing speed. Repair it in the garage.`, 4600); } else if (hit && c.lost >= 3) this.hud.hint(`Crash! Motorbike −${Math.round(c.lost)}%`, 2200);
  }
  useVehicle(id) {
    if (id === this.wallet.vehicle || (id === 'moto' && !this.wallet.owned.has('moto')) || this.passengers.fare) return; const from = this.bike, to = this.vehicles[id], p = this.player, s = from.state; to.place(s.x, s.z, s.heading); to.ridden = from.ridden; to.stand = from.stand; from.ridden = false; this.wallet.vehicle = id; this.bike = p.bike = to; this.fitVehicles(); to.sync(0, this.city); if (p.blend === 1) p.update(0.0001, { throttle: 0, brake: 0, steer: 0, moveX: 0, moveY: 0 }, 0); this.sound.engine(-1); this.passengers.enter(); this.hud.wallet(this.wallet); this.persist(); if (this.state === 'garage') this.hud.show(this.state, this.settings, this);
  }
  dropOff() { if (this.passengers.fare?.aboard && this.player.speed < 3) this.passengers.cancel(); else this.hud.hint('Slow down first'); }
  /** The passenger's stop becomes the destination; afterwards the old one returns. */
  fareChanged(paid = false) {
    const f = this.passengers.fare; if (f) { if (!f.back) f.back = this.manualTarget ? this.target : null; this.back = f.back; this.target = { ...f.to, id: 'ride', r: 0, ride: true }; } else { this.target = null; if (this.back) { this.target = this.back; this.back = null; } else this.pickTarget(); if (this.motoNext) { this.motoNext = false; this.useVehicle('moto'); this.hud.hint('Your new motorbike is here!', 3600); } }
    this.route = null; this.navTimer = 0; this.#navigate(0); this.hud.fare(f); this.hud.wallet(this.wallet); this.persist(); if (paid) { const next = ITEMS.find((i) => !this.wallet.owned.has(i.id) && (!i.needs || this.wallet.owned.has(i.needs)) && i.price <= this.wallet.coins && !(this.told ??= new Set()).has(i.id)); if (next) { this.told.add(next.id); setTimeout(() => this.state === 'playing' && this.hud.hint(`You can afford: ${next.name}. Open the garage.`, 4200), 3200); } }
  }
  /** The elevated road between the city and the airport, taken as a jump cut. */
  async highway(to) {
    if (this.jumping) return; this.jumping = true; this.hud.fade(true); await wait(this.fast ? 0 : 480); this.setState('jump'); const at = HIGHWAY[to]; this.enter(to); const n = this.nav.nearest(at.x, at.z), goal = this.passengers.fare.to, spot = this.city.freeSpot(this.nav.x[n], this.nav.z[n], 0.7), r = this.nav.route(spot.x, spot.z, goal.x, goal.z).points, k = r.find((p) => Math.hypot(p[0] - spot.x, p[1] - spot.z) > 8) ?? [goal.x, goal.z], heading = Math.atan2(k[0] - spot.x, k[1] - spot.z), speed = 6;
    this.bike.place(spot.x, spot.z, heading); this.bike.state.speed = speed; Object.assign(this.player, { x: spot.x, z: spot.z, heading }); this.follow.yaw = heading; this.follow.started = false; await this.settle(spot.x, spot.z); this.passengers.fare.time = Math.min(this.passengers.fare.time, this.passengers.fare.allow * 0.4); this.route = null; this.navTimer = 0; this.setState('playing'); this.persist(); this.hud.fade(false); this.hud.hint(to === 'airport' ? '40 km later: Pudong Airport' : '40 km later: central Shanghai', 3600); this.jumping = false;
  }

  setTarget(hit) {
    if (this.passengers.fare) { this.hud.hint('Finish this trip first'); return; }
    if (hit.place) this.target = hit.place; else { const h = this.city.data.hotels[hit.hotel]; this.target = { id: 'hotel-' + hit.hotel, district: this.city.id, hotel: hit.hotel, zh: h[2], en: h[3] || h[2], x: h[0] / 10, z: h[1] / 10, r: 9 }; }
    this.manualTarget = true; this.navTimer = 0; this.route = null; this.#navigate(0);
  }
  /** Keep the route current, and plan again after a wrong turn. */
  #navigate(dt) {
    const { player } = this, away = this.target && this.target.district !== this.city.id; let target = (this.goal = this.target); if (!target) { this.route = null; return; }
    if (away && this.passengers.fare) target = this.goal = this.passengers.gate; else if (away) { const line = trips(this.city.doors[0]?.station ?? {lines: []}, STATIONS), usable = this.city.doors.filter((d) => trips(d.station, STATIONS).some((t) => t.to.district === this.target.district)); if (!this.awayDoor || !usable.includes(this.awayDoor) || this.navTimer <= 0) this.awayDoor = usable.sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0]; if (!this.awayDoor) { this.route = null; return; } target = this.goal = Object.assign(this.awayDoor, { via: DISTRICTS[this.target.district].name }); }
    this.navTimer -= dt; if (!this.route || this.route.target !== target || (this.navTimer <= 0 && this.route.off > 22)) { this.route = { ...this.nav.route(player.x, player.z, target.x, target.z), target }; this.navTimer = 1.5; }
    Object.assign(this.route, along(this.route.points, player.x, player.z, player.riding ? 18 : 12));
  }

  pickTarget() { if (this.passengers.fare) return; this.manualTarget = false; this.route = null; const { x, z } = this.player; const open = PLACES.filter((p) => !this.found.has(p.id)), here = open.filter((p) => p.district === this.city.id); this.target = (here.length ? here : open).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? null; }
  #discover() {
    const { x, z } = this.player;
    for (const p of this.city.district.places) { if (Math.hypot(p.x - x, p.z - z) > Math.min(p.r, SHOW - 1)) continue; // reached once its picture is up
      if (!this.found.has(p.id)) { this.found.add(p.id); this.sound.discover(); this.persist(); if (this.target === p || !this.manualTarget) this.pickTarget(); }
      else if (this.target === p) { this.hud.hint(`You are at ${p.en}`); this.pickTarget(); } }
    this.city.data.hotels.forEach((h, i) => { if (Math.abs(h[0] / 10 - x) > 9 || Math.abs(h[1] / 10 - z) > 9) return; const name = h[3] || h[2], mine = this.target?.hotel === i && this.target.district === this.city.id; if (!this.isHotelFound(i)) { this.hotelsFound.add(hotelId(this.city.id, i)); this.hud.hint(`Hotel found: ${name}`, 3400); this.sound.discover(); this.persist(); if (mine) this.pickTarget(); } else if (mine) { this.hud.hint(`You are at ${name}`); this.pickTarget(); } });
  }

  /** Advance the simulation. Kept separate from render() so it can be tested without a GPU. */
  update(dt) {
    this.time += dt; const { player, follow, camera } = this; this.#daylight(this.state === 'playing' || this.state === 'ride' ? dt : 0);
    if (this.state === 'title') { const tall = camera.aspect < 1, q = this.city.district.title, a = q.a - (tall ? 0.06 : 0) + Math.sin(this.time * 0.07) * (tall ? 0.03 : 0.07); camera.position.set(q.x + Math.sin(this.time * 0.05) * 2, q.y, q.z); camera.lookAt(camera.position.x + Math.sin(a) * 30, q.y + 6.5, camera.position.z + Math.cos(a) * 30); player.update(dt, { moveX: 0, moveY: 0 }, 0); }
    else if (this.state === 'playing') { const input = this.input.read(); if (this.passengers.fare && !this.passengers.fare.aboard) Object.assign(input, { throttle: 0, brake: 0, steer: 0 }); player.update(dt, input, follow.yaw); this.#wear(dt); follow.update(dt, player); this.passengers.update(dt); this.bystanders.update(dt); if (this.state !== 'playing') return; this.sound.engine(player.riding && this.wallet.vehicle === 'moto' ? player.speed : -1, input.throttle); this.#navigate(dt); this.saveTimer += dt; if (this.saveTimer > 5) { this.saveTimer = 0; this.persist(); } this.#discover(); this.landmarks.update(dt, player, camera); this.door = this.#doorNear(); if (this.door && this.landmarks.near && this.landmarks.nearAt < Math.hypot(this.door.x - player.x, this.door.z - player.z)) this.door = null; /* the picture is closer */ const job = this.passengers.near, talk = this.bystanders.waiting; this.hud.jobPrompt(job, player.riding, job && this.passengers.price(job.offer)); this.hud.metroPrompt(!!this.door && !job && !talk && !this.passengers.fare); this.hud.photoPrompt(!!this.landmarks.near && !this.door && !job && !talk); if (this.bike.state.impact > 1.6) this.sound.bump(); this.hud.update(dt, { player, city: this.city, target: this.target, goal: this.goal, found: this.found, isHotelFound: this.isHotelFound, route: this.route, yaw: follow.yaw, people: this.passengers.marks, fare: this.passengers.fare, moto: this.wallet.vehicle === 'moto', condition: this.wallet.condition }); }
    else if (this.state === 'ride') { this.ride.update(dt, this.input.read()); this.hud.rideUpdate(this.ride); this.sound.train(clamp(this.ride.speed / 44, 0, 1)); if (this.ride.done && !this.arriving) this.#arrive(); return; }
    const cx = this.state === 'title' ? camera.position.x + 14 : player.x, cz = this.state === 'title' ? camera.position.z : player.z; this.sky.follow(cx, cz, camera.position);
    this.lodTimer -= dt; if (this.lodTimer <= 0) { this.lodTimer = 0.4; this.city.updateProps(cx, cz); const l = this.perChunk.last; if (!l || Math.hypot(l[0] - cx, l[1] - cz) > 18) { this.perChunk.last = [cx, cz]; this.city.plan(cx, cz); } }
    this.water.offset.set(this.time * 0.006, this.time * 0.004);
    const spot = this.goal ?? this.target, show = !!spot && this.state !== 'title' && (!this.target?.district || !!this.goal); this.beam.visible = this.ring.visible = show; if (show) { const y = this.city.heightAt(spot.x, spot.z); this.beam.position.set(spot.x, y, spot.z); this.ring.position.set(spot.x, y + 0.04, spot.z); this.ring.scale.setScalar(1 + Math.sin(this.time * 3) * 0.08); const u = this.beam.material.uniforms; u.t.value = this.time; u.k.value = smoothstep(5, 13, Math.hypot(spot.x - camera.position.x, spot.z - camera.position.z)); }
  }
  /** Move the clock on and light the scene for it. The pause menu can hold it at day or night. */
  #daylight(dt) {
    const mode = this.settings.daytime, h = mode === 'day' ? 14.5 : mode === 'night' ? 21.5 : (this.hour = tick(this.hour, dt)); this.now = h; this.sky.setTime(h); this.hud.clock(clock(h));
    if (this.state === 'ride') surface.flood.value = 0; const p = this.player, n = surface.night.value, on = this.state !== 'ride' && n > 0.01, v = surface.head.value; this.city.pool.visible = on; if (!on) { surface.lamps.value.forEach((l) => (l.w = 0)); v.w = 0; return; }
    const title = this.state === 'title', c = this.camera.position, x = title ? c.x : p.x, z = title ? c.z : p.z; this.city.lampsNear(x, z);
    const b = this.bike.state, s = Math.sin(b.heading), k = Math.cos(b.heading); v.set(b.x + s * 0.75, this.bike.y + 0.85, b.z + k * 0.75, p.riding ? n * (this.wallet.vehicle === 'moto' ? 3.2 : 1.9) : 0); surface.headDir.value.set(s, -0.13, k).normalize();
  }
  render() { surface.wear.value = this.state === 'ride' ? 0 : 1; if (this.state === 'ride') this.renderer.render(this.ride.scene, this.ride.camera); else this.renderer.render(this.scene, this.camera); }

  start() {
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const raw = (now - last) / 1000; last = now; if (!['playing', 'title', 'ride'].includes(this.state)) { if (this.dirty !== this.state) { this.dirty = this.state; this.render(); } return; } this.dirty = null;
      const dt = clamp(raw, 0.001, 0.1), n = Math.ceil(dt / 0.034); for (let i = 0; i < n; i++) this.update(dt / n); this.city.work((this.phone ? 3.5 : 5) * (this.player.speed > 13 ? 1.7 : 1)); this.#measure(raw); this.render(); // resizing clears the picture, so measure first
    });
  }
  #measure(raw) {
    const p = this.perf; if (raw > 0.5) { p.t = p.n = 0; return; } p.t += raw; p.n++; if (p.t < 1.5) return; const fps = p.n / p.t; p.t = p.n = 0; this.hud.fps(`${Math.round(fps)} fps, ${this.renderer.info.render.calls} draws, ${Math.round(this.renderer.info.render.triangles / 1000)}k triangles`);
    if (!this.settings.adaptive) return; const before = this.scale; if (fps < 34) this.scale = Math.max(0.55, this.scale * 0.86); else if (fps > 57 && this.scale < 1) this.scale = Math.min(1, this.scale * 1.05); if (this.scale !== before) this.resize();
  }
}
