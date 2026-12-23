/** Money, upgrades and fares. Pure functions, so they can be tested without a browser. */
export const ITEMS = [
  { id: 'wheels', name: 'Light wheels', note: 'Your bicycle gets up to speed 40% sooner', price: 60, icon: 'wheel' },
  { id: 'seat', name: 'Soft passenger seat', note: 'Padded, with a backrest. Tips grow by 30%', price: 90, icon: 'seat' },
  { id: 'phone', name: 'Ride phone', note: 'More people book you, and the map shows them from farther away', price: 130, icon: 'phone' },
  { id: 'moto', name: 'Motorbike', note: '60 km/h, trips up to 1.6 km', price: 280, icon: 'moto' },
  { id: 'engine1', needs: 'moto', name: 'Tuned engine', note: '70 km/h, trips up to 2.4 km', price: 380, icon: 'engine' },
  { id: 'engine2', needs: 'engine1', name: 'Big engine', note: '80 km/h, trips anywhere in central Shanghai', price: 700, icon: 'engine' },
  { id: 'engine3', needs: 'engine2', name: 'Racing engine', note: '90 km/h, and airport trips on the elevated road', price: 1200, icon: 'engine' },
];
export const item = (id) => ITEMS.find((i) => i.id === id);
/** Top speed in km/h, and the longest trip people will book at that speed (metres). */
const REACH = [[90, 1e9], [80, 9000], [70, 2400], [60, 1600], [0, 900]];
export const topKmh = (owned, vehicle) => (vehicle !== 'moto' ? 40 : owned.has('engine3') ? 90 : owned.has('engine2') ? 80 : owned.has('engine1') ? 70 : 60);
export const reach = (kmh) => REACH.find(([k]) => kmh >= k)[1];
export const speedFor = (metres) => [...REACH].reverse().find(([, m]) => metres <= m)?.[0] || 40;
export function spec(owned, vehicle) { const top = topKmh(owned, vehicle) / 3.6; return vehicle === 'moto' ? { top, accel: 4.6 + (top - 16) * 0.22, wheelbase: 1.24 } : { top, accel: owned.has('wheels') ? 5 : 3.6, wheelbase: 1.06 }; }

export const canBuy = (w, id) => { const i = item(id); return !!i && !w.owned.has(id) && (!i.needs || w.owned.has(i.needs)) && w.coins >= i.price; };
export function buy(w, id) { if (!canBuy(w, id)) return false; w.coins -= item(id).price; w.owned.add(id); return true; }

export const AIRPORT_FARE = 260;
export const fareFor = (metres, highway = false) => Math.round(8 + metres * 0.021 + (highway ? AIRPORT_FARE : 0));
/** Seconds a passenger thinks the trip should take. */
export const patience = (metres, kmh) => 18 + metres / ((kmh / 3.6) * 0.52);
/** `mood` runs from 0 to 1. Good rides earn up to 40% on top. */
export const tipFor = (fare, mood, owned) => Math.round(Math.min(fare, 120) * Math.max(0, mood - 0.35) * 0.62 * (owned.has('seat') ? 1.3 : 1));
export const stars = (mood) => Math.max(1, Math.min(5, Math.round(1 + mood * 4)));

export function openWallet(s = {}) {
  const n = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d), owned = new Set((Array.isArray(s.owned) ? s.owned : []).filter(item)); for (const i of ITEMS) if (i.needs && !owned.has(i.needs)) owned.delete(i.id);
  return { coins: n(s.coins), earned: n(s.earned), trips: n(s.trips), starSum: n(s.starSum), owned, vehicle: s.vehicle === 'moto' && owned.has('moto') ? 'moto' : 'bike' };
}
export const packWallet = (w) => ({ ...w, owned: [...w.owned] });
export const rating = (w) => (w.trips ? w.starSum / w.trips : 0);
