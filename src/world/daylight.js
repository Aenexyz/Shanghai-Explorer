/** The game clock and what the light is like at each hour. Pure numbers, so it can be tested without a GPU. */
export const DAY = 660, NIGHT = 300; // real seconds that daytime and night take
const DAWN = 5.5, DUSK = 19;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Move the clock on. Nights pass quicker than days. */
export function tick(hour, dt) { const day = hour >= DAWN && hour < DUSK; return (hour + dt * (day ? (DUSK - DAWN) / DAY : (24 - DUSK + DAWN) / NIGHT)) % 24; }
export const clock = (hour) => { const m = Math.floor((hour * 60) / 10) * 10; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** Sun direction (x east, y up, z south) and the strength of everything that follows from it. */
export function lightAt(hour) {
  const a = ((hour - 6) / 12) * Math.PI, s = Math.sin(a), v = [Math.cos(a), s * 1.05, 0.12 + 0.32 * Math.max(0, s)], l = Math.hypot(...v), sun = v.map((k) => k / l), e = sun[1];
  return { sun, day: step(0.0, 0.32, e), glow: step(-0.3, -0.03, e), warm: 1 - step(0.06, 0.5, e), sunlight: step(0.02, 0.36, e), moonlight: step(0.0, -0.13, e) * (e < 0 ? 1 : 0), night: 1 - step(-0.16, 0.1, e), dark: 1 - step(-0.22, 0.3, e) };
}
