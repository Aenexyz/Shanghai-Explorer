import { PLACES as ALL } from '../world/places.js';
import { DISTRICTS, HOTEL_COUNT } from '../world/districts.js';
import { MapView } from './MapView.js';
import { canBuy, effectiveKmh, ITEMS, rating, repairQuote, topKmh, WORN } from '../game/economy.js';

const $ = (id) => document.getElementById(id);
const meters = (d) => (d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 5) * 5} m`);
const HELP = {
  desktop: [['W A S D', 'Walk, or pedal and steer'], ['Shift', 'Run, or pedal harder'], ['B', 'Get on or off the bicycle'], ['E', 'Pick up a passenger, open a picture, or enter the metro'], ['S or Space', 'Brake'], ['1 / 2', 'Answer someone who talks to you'], ['R', 'Ring the bell'], ['Mouse', 'Look around; scroll to zoom'], ['G', 'Garage, upgrades and repairs'], ['M / P', 'Map / pause']],
  touch: [['Orange people', 'Ride up, stop, and take them along'], ['People walking', 'Go close and tap the English for what they said, to earn ¥1 or ¥2'], ['¥ button', 'Garage, upgrades and repairs'], ['Left stick', 'Walk, or steer the bicycle'], ['Drag the view', 'Look around'], ['Landmark pictures', 'Go right up to one, then tap it to enlarge'], ['Run', 'Switch running on or off'], ['Ride', 'Get on or off the bicycle'], ['Pedal, Brake', 'Hold to speed up or slow down']],
};

const tone = (v) => (v >= WORN ? 'var(--green)' : v > 15 ? '#b86e00' : 'var(--red)');

/** Everything drawn over the 3D view. Knows nothing about rendering or physics. */
export class HUD {
  constructor(on, data) {
    this.on = on; this.data = data; $('metroBtn').onclick = on.metro; $('jobBtn').onclick = on.job; [...$('chat').children].forEach((b, i) => { b.onclick = () => { b.blur(); on.answer(i); }; }); $('coins').onclick = on.garage; $('garageClose').onclick = on.resume; $('fareDrop').onclick = on.dropOff; $('stationClose').onclick = on.resume; $('rideSkip').onclick = on.skip; $('toAirport').onclick = on.airport; this.map = new MapView($('miniCanvas'), $('bigMap'), data, (hit) => on.target(hit)); this.t = 0; this.last = {}; $('zoomIn').onclick = () => this.map.zoom(1.5); $('zoomOut').onclick = () => this.map.zoom(1 / 1.5);
    $('start').onclick = on.start; $('resume').onclick = on.resume; $('reset').onclick = on.reset; $('pauseBtn').onclick = on.pause;
    $('mini').onclick = $('nav').onclick = on.openMap; $('mapClose').onclick = on.closeMap; $('bikeBtn').onclick = on.bike; $('bell').onclick = on.bell;
    $('photoBtn').onclick = on.photo; $('photoClose').onclick = on.resume;
    for (const id of ['map', 'pause', 'photo', 'station', 'garage']) $(id).addEventListener('pointerdown', (e) => { if (e.target.id === id) on.resume(); });
    $('quality').onclick = (e) => e.target.dataset.q && on.setting('quality', e.target.dataset.q);
    $('daytime').onclick = (e) => e.target.dataset.t && on.setting('daytime', e.target.dataset.t);
    for (const [id, key] of [['adaptive', 'adaptive'], ['showFps', 'showFps'], ['invert', 'invertY'], ['sound', 'sound'], ['voices', 'voices'], ['english', 'english']]) $(id).onchange = (e) => on.setting(key, e.target.checked);
    $('sens').oninput = (e) => on.setting('sensitivity', +e.target.value);
  }
  get controls() { return { stick: $('stick'), knob: $('knob'), pedal: $('pedal'), brake: $('brake'), run: $('run') }; }

  ready() { $('start').disabled = false; $('start').textContent = 'Start exploring'; }
  fail(msg) { $('start').textContent = msg; }
  progress(msg) { $('start').textContent = msg; }

  show(state, settings, game) {
    $('title').hidden = state !== 'title'; $('hud').hidden = state === 'title'; $('pause').hidden = state !== 'paused'; $('map').hidden = state !== 'map'; $('photo').hidden = state !== 'photo'; $('station').hidden = state !== 'station'; $('garage').hidden = state !== 'garage'; if (state === 'garage') { this.fillGarage(game); $('garageClose').focus({ preventScroll: true }); } $('ride').hidden = state !== 'ride'; document.body.classList.toggle('onTrain', state === 'ride'); document.body.classList.toggle('playing', state === 'playing');
    if (state === 'paused') { const list = document.body.classList.contains('touch') ? HELP.touch : HELP.desktop; $('help').replaceChildren(...list.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })])); $('pause').firstElementChild.scrollTop = 0; $('resume').focus({ preventScroll: true }); }
    if (state === 'map') { this.map.open(game.player); this.renderMap(game); $('mapClose').focus({ preventScroll: true }); }
    if (state === 'playing') { document.activeElement?.blur?.(); if (!this.hinted) { this.hinted = true; setTimeout(() => $('keys').classList.add('gone'), 14000); if (!game.wallet.trips) this.hint('People marked orange on the map want a ride. Go and say hello!', 7000); } }
    if (state === 'photo') $('photoClose').focus({ preventScroll: true });
    this.settings(settings);
  }
  setDistrict(id, data, places, doors) { this.id = id; this.data = data; this.map.setDistrict(data, places, doors); this.last = {}; }
  metroPrompt(on) { if (this.last.metro !== on) { this.last.metro = on; $('metroBtn').hidden = !on; } }
  fillStation(station, list, go) {
    $('stationName').textContent = station.en; $('stationZh').textContent = station.zh;
    $('trips').replaceChildren(...list.map((t) => { const li = document.createElement('li'), b = document.createElement('button'), mk = (tag, text) => Object.assign(document.createElement(tag), { textContent: text }), line = mk('em', t.name); line.style.background = t.colour; b.append(line, mk('b', t.to.en), mk('small', t.to.district === station.district ? t.to.zh : `${t.to.zh}, ${DISTRICTS[t.to.district].name}`), mk('i', `${t.stops} ${t.stops === 1 ? 'stop' : 'stops'}\n${t.km < 10 ? t.km.toFixed(1) : Math.round(t.km)} km`)); b.onclick = () => go(t); li.append(b); return li; }));
  }
  rideStart(ride) {
    const { trip, stops } = ride; $('ride').style.setProperty('--line', trip.colour); $('rideFrom').textContent = trip.from.en; $('rideTo').textContent = trip.to.en; $('rideStops').replaceChildren(...stops.map((s) => { const b = document.createElement('b'); b.style.left = `${s.at * 100}%`; return b; })); this.rideNext = -1;
  }
  rideUpdate(ride) {
    $('rideBar').style.width = `${ride.progress * 100}%`; if (this.rideNext === ride.next && !ride.done) return; this.rideNext = ride.next; [...$('rideStops').children].forEach((b, i) => b.classList.toggle('on', i < ride.next || ride.done)); const s = ride.stops[ride.next], last = ride.next === ride.stops.length - 1;
    $('rideSay').textContent = last ? 'Arriving at' : 'Next station:'; $('rideNext').textContent = s.en; $('rideZh').textContent = s.zh;
  }
  // ------------------------------------------------------------------ rides
  jobPrompt(p, riding, price) {
    const key = p ? p.who.py + p.offer.to.id + riding : ''; if (this.last.job === key) return; this.last.job = key; $('jobBtn').hidden = !p; if (!p) return; const o = p.offer, [a, b] = $('jobBtn').querySelectorAll('span > *');
    a.textContent = !riding ? 'Get on to give a ride' : o.locked ? `Needs ${o.locked} km/h` : `Take ${p.who.en}`; b.textContent = `${o.to.py}, ${o.highway ? '40 km' : meters(o.metres)}, ¥${price}`; $('jobBtn').classList.toggle('locked', !!o.locked && riding);
  }
  /** Two answers to choose from, or null to put them away. */
  /** Three English meanings to choose from, or null to hide them. */
  chat(options, who) { const el = $('chat'); el.hidden = !options; if (!options) return; el.setAttribute('aria-label', `What did ${who.en} say?`); [...el.children].forEach((b, i) => { b.className = ''; b.disabled = false; b.querySelector('b').textContent = options[i]; b.querySelector('i').textContent = ''; }); }
  /** Mark the right answer, and the wrong one if that was picked. */
  chatResult(picked, right, pay) { [...$('chat').children].forEach((b, i) => { b.disabled = true; b.className = i === right ? 'right' : i === picked ? 'wrong' : 'rest'; b.querySelector('i').textContent = i === right ? (pay ? `+¥${pay}` : '✓') : i === picked ? '✗' : ''; }); }
  bubble(l) { const el = $('bubble'); el.hidden = !l; if (!l) return; const [a, h, b, c] = el.children; a.textContent = l.person.who.py; h.textContent = l.han ?? ''; h.hidden = !l.han; b.textContent = l.py; c.textContent = l.en; }
  bubbleAt(v) { const el = $('bubble'); el.style.visibility = v ? '' : 'hidden'; if (!v) return; const w = el.offsetWidth / 2 + 8, x = Math.max(w, Math.min(innerWidth - w, (v.x * 0.5 + 0.5) * innerWidth)), top = innerHeight < 481 ? 62 : innerWidth < 760 ? 196 : 90, low = $('chat').hidden ? innerHeight * 0.72 : $('chat').getBoundingClientRect().top - 12, y = Math.max(top + el.offsetHeight, Math.min(low, (-v.y * 0.5 + 0.5) * innerHeight)); el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`; }
  fare(f) { $('fare').hidden = !f; if (!f) return; const [a, b] = $('fare').querySelectorAll('.who > *'); a.textContent = f.person.who.py; b.textContent = `${f.to.py}, ¥${f.price}`; this.last.mood = null; }
  mood(f) { if (!f) return; const n = Math.round(f.mood * 20); if (this.last.mood === n) return; this.last.mood = n; $('moodBar').style.width = `${n * 5}%`; $('moodBar').style.background = n > 11 ? 'var(--green)' : n > 6 ? '#d98a00' : 'var(--red)'; $('fare').querySelector('.mood').setAttribute('aria-label', `Passenger mood ${n * 5}%`); }
  wallet(w) { $('coins').querySelector('b').textContent = `¥${w.coins}`; const can = ITEMS.some((i) => canBuy(w, i.id)); $('coins').classList.toggle('can', can); }
  paid({ total, tip, stars, name }) { const [a, b, c] = $('paid').children; a.textContent = `+¥${total}`; b.textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars); b.setAttribute('aria-label', `${stars} of 5 stars`); c.textContent = tip ? `${name} tipped you ¥${tip}` : `${name} paid, no tip`; $('paid').classList.add('on'); clearTimeout(this.pt); this.pt = setTimeout(() => $('paid').classList.remove('on'), 3400); }
  fillGarage(game) {
    const w = game.wallet, r = rating(w), busy = !!game.passengers.fare, mk = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' }), icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('viewBox', '0 0 24 24'); u.setAttribute('href', '#i-' + id); s.append(u); return s; };
    $('garageCoins').textContent = `¥${w.coins}`; $('garageStats').textContent = w.trips ? `${w.trips} ${w.trips === 1 ? 'trip' : 'trips'}, ¥${w.earned} earned, rating ${r.toFixed(1)}` : 'Give someone a ride to earn your first coins';
    $('fleet').replaceChildren(...['bike', 'moto'].map((id) => { const own = id === 'bike' || w.owned.has('moto'), on = w.vehicle === id, b = mk('button', '', on ? 'on' : ''); b.append(icon(id), mk('b', id === 'bike' ? 'Bicycle' : 'Motorbike'), mk('small', own ? `${Math.round(effectiveKmh(w.owned, id, w.condition))} km/h${id === 'moto' ? `, ${Math.ceil(w.condition)}%` : ''}` : 'Not bought yet')); b.disabled = !own || (busy && !on); b.setAttribute('aria-pressed', on); b.onclick = () => this.on.vehicle(id); return b; }));
    const q = repairQuote(w), now = Math.ceil(w.condition), fine = now >= 100; $('repairs').hidden = !w.owned.has('moto');
    if (!$('repairs').hidden) {
      const li = mk('li', '', fine ? 'own' : ''), t = mk('div'), m = mk('i'), b = mk('button', fine ? 'Good' : `¥${q.cost || q.full}`, 'go'), part = !fine && q.cost && q.to < 100; m.append(mk('u')); m.firstChild.style.cssText = `width:${now}%;background:${tone(now)}`;
      t.append(mk('b', part ? `Repair to ${Math.floor(q.to)}%` : 'Repair motorbike'), mk('small', fine ? 'Like new. Crashes and fast kerbs wear it down' : `${now ? `Condition ${now}%` : 'Broken down'}${now < WORN && now ? `, top speed down to ${Math.round(effectiveKmh(w.owned, 'moto', w.condition))} km/h` : ''}${part ? `. Full repair ¥${q.full}` : ''}`), m);
      b.disabled = fine || !q.cost; b.setAttribute('aria-label', fine ? 'Motorbike is in good condition' : `Repair the motorbike to ${Math.floor(q.to)}% for ¥${q.cost}`); b.onclick = () => this.on.repair(); li.append(icon('wrench'), t, b); $('repair').replaceChildren(li);
    }
    $('shop').replaceChildren(...ITEMS.map((i) => { const own = w.owned.has(i.id), need = i.needs && !w.owned.has(i.needs), li = mk('li', '', own ? 'own' : ''), b = mk('button', own ? 'Owned' : `¥${i.price}`, 'go'), t = mk('div'); t.append(mk('b', i.name), mk('small', need ? `Buy ${ITEMS.find((q) => q.id === i.needs).name} first` : i.note)); if (!own && !need && w.coins < i.price) { const m = mk('i'); m.append(mk('u')); m.firstChild.style.width = `${(w.coins / i.price) * 100}%`; t.append(m); } b.disabled = own || !canBuy(w, i.id); b.setAttribute('aria-label', own ? `${i.name}, owned` : `Buy ${i.name} for ¥${i.price}`); b.onclick = () => this.on.buy(i.id); li.append(icon(i.icon), t, b); return li; }));
  }
  damaged() { const el = $('cond'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
  fade(on) { $('fade').classList.toggle('on', on); }
  photoPrompt(on) { if (this.last.prompt !== on) { this.last.prompt = on; $('photoBtn').hidden = !on; } }
  fillPhoto(p, src) { const [head, note, credit] = $('photo').querySelector('figcaption').children; $('photoImg').src = src; $('photoImg').alt = `${p.en}. ${p.note}`; head.children[0].textContent = p.zh; head.children[1].textContent = p.en; note.textContent = p.note; credit.replaceChildren();
    if (p.supplied) { credit.textContent = 'Picture supplied by the maker of this game'; return; }
    if (!p.credit) { credit.textContent = 'Picture taken in the game'; return; }
    const link = (text, href) => Object.assign(document.createElement('a'), { textContent: text, href, target: '_blank', rel: 'noopener' });
    credit.append('Photo: ', link(p.credit, p.page), ', ', p.licenceUrl ? link(p.licence, p.licenceUrl) : p.licence, ', via Wikimedia Commons, resized');
  }
  clock(t) { if (this.last.clock !== t) { this.last.clock = t; $('clock').textContent = t; } }
  settings(s) {
    for (const b of $('daytime').children) { b.classList.toggle('on', b.dataset.t === s.daytime); b.setAttribute('aria-pressed', b.dataset.t === s.daytime); }
    for (const b of $('quality').children) { b.classList.toggle('on', b.dataset.q === s.quality); b.setAttribute('aria-pressed', b.dataset.q === s.quality); }
    $('adaptive').checked = s.adaptive; $('showFps').checked = s.showFps; $('invert').checked = s.invertY; $('sound').checked = s.sound; $('voices').checked = s.voices; $('english').checked = s.english; $('sens').value = s.sensitivity; $('fps').hidden = !s.showFps;
  }
  renderMap(game) {
    const { player, target, found, hotelsFound, isHotelFound } = game, PLACES = game.city.district.places, others = Object.entries(DISTRICTS).filter(([id]) => id !== game.city.id), away = (x, z) => Math.hypot(x - player.x, z - player.z); this.map.drawBig(game); $('tally').textContent = `${found.size} of ${ALL.length} landmarks, ${hotelsFound.size} of ${HOTEL_COUNT} hotels`;
    const row = (title, zh, dist, got, on, hit) => { const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), d = document.createElement('i'); n.textContent = title; s.textContent = zh; s.lang = 'zh'; d.textContent = dist === null ? (got ? 'Found' : '') : `${got ? 'Found, ' : ''}${meters(dist)}`; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); b.append(n, d, s); b.onclick = () => this.on.target(hit); li.append(b); return li; };
    const heading = document.createElement('li'); heading.className = 'sub'; heading.textContent = 'Nearest hotels';
    const hotels = this.data.hotels.map((h, i) => ({ h, i, d: away(h[0] / 10, h[1] / 10) })).sort((a, b) => a.d - b.d).slice(0, 8);
    $('places').replaceChildren(...PLACES.map((p, i) => row(`${i + 1}. ${p.en}`, p.zh, away(p.x, p.z), found.has(p.id), p === target, { place: p })), ...others.flatMap(([, d]) => { const h = document.createElement('li'); h.className = 'sub'; h.textContent = `${d.name}, by metro`; return [h, ...d.places.map((p) => row(p.en, p.zh, null, found.has(p.id), p === target, { place: p }))]; }), heading, ...hotels.map(({ h, i, d }) => row(h[3] || h[2], h[3] ? h[2] : '', d, isHotelFound(i), target?.hotel === i && target.district === game.city.id, { hotel: i })));
  }
  #set(id, key, value, fn) { if (this.last[key] !== value) { this.last[key] = value; fn($(id), value); } }

  update(dt, game) {
    const { player, city, target, yaw, route } = game;
    const kmh = Math.round(player.speed * 3.6), text = (el, v) => (el.textContent = v);
    this.#set('speed', 'speed', kmh, (el, v) => (el.firstElementChild.textContent = v));
    this.mood(game.fare); const mode = player.riding ? (game.moto ? 'Riding' : 'Cycling') : player.speed > 3 ? 'Running' : 'Walking';
    this.#set('mode', 'mode', mode, (el, v) => { el.lastElementChild.textContent = v; el.querySelector('use').setAttribute('href', { Cycling: '#i-bike', Riding: '#i-moto', Running: '#i-run', Walking: '#i-walk' }[v]); });
    this.#set('cond', 'cond', game.moto && player.riding ? Math.ceil(game.condition) : -1, (el, v) => { el.hidden = v < 0; el.style.color = tone(v); el.lastElementChild.textContent = `${v}%`; el.setAttribute('aria-label', `Motorbike condition ${v}%`); });
    this.#set('pedal', 'moto', !!game.moto, (el, v) => { el.textContent = v ? 'Gas' : 'Pedal'; this.last.riding = null; });
    this.#set('bikeBtn', 'riding', player.riding, (el, v) => { el.lastElementChild.textContent = v ? 'Get off' : 'Ride'; el.querySelector('use').setAttribute('href', v ? '#i-walk' : game.moto ? '#i-moto' : '#i-bike'); document.body.classList.toggle('riding', v); document.body.classList.toggle('walking', !v); });
    if (target) { const aim = route?.aim ?? [target.x, target.z], a = Math.atan2(aim[0] - player.x, aim[1] - player.z); $('navArrow').firstElementChild.style.cssText = `transform-origin:12px 12px;transform:rotate(${yaw - a}rad)`; this.#set('navName', 'nav', game.goal?.label ?? (game.goal?.via ? `Metro to ${game.goal.via}` : target.en), text); this.#set('navDist', 'dist', meters(route?.left ?? Math.hypot(target.x - player.x, target.z - player.z)), text); }
    else { this.#set('navName', 'nav', 'Everything found', text); this.#set('navDist', 'dist', 'Pick any place on the map', text); }
    this.t += dt; if (this.t < 0.04) return; this.t = 0;
    const w = city.locate(player.x, player.z); this.#set('where', 'where', w.en, (el) => { el.className = 'plate ' + w.kind; el.firstElementChild.textContent = w.zh; el.lastElementChild.textContent = w.en; });
    const rot = this.map.drawMini(player, yaw, game), r = 44; $('mini').lastElementChild.style.transform = `translate(${Math.sin(rot) * r * ($('mini').clientWidth / 100)}px,${-Math.cos(rot) * r * ($('mini').clientWidth / 100)}px)`;
  }
  hint(msg, ms = 2600) { const el = $('hint'); el.textContent = msg; el.hidden = !msg; clearTimeout(this.ht); if (msg) this.ht = setTimeout(() => (el.hidden = true), ms); }
  fps(v) { $('fps').textContent = v; }
}
