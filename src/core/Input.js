import { clamp } from './math.js';

const ACTIONS = { KeyB: 'bike', KeyM: 'map', KeyP: 'pause', Escape: 'pause', KeyR: 'bell', KeyE: 'use', KeyG: 'garage', Digit1: 'say1', Digit2: 'say2', Digit3: 'say3', Numpad1: 'say1', Numpad2: 'say2', Numpad3: 'say3' };

/** Keyboard, mouse and multi-touch, merged into one state the game reads each frame. */
export class Input {
  constructor(canvas, ui, { onLook, onZoom, onAction, onTap, isPlaying, isRiding = () => false }) {
    this.keys = new Set(); this.stick = { x: 0, y: 0 }; this.pedal = false; this.brake = false; this.runLock = false; this.locked = false;
    this.touch = matchMedia('(pointer: coarse)').matches; this.setTouch(this.touch);
    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input,select') && e.code !== 'Escape') return;
      if (ACTIONS[e.code]) { onAction(ACTIONS[e.code]); e.preventDefault(); return; }
      if (isPlaying() && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.clear(); if (isPlaying()) onAction('pause'); } });

    // Look: drag anywhere on the view, or click once with a mouse to capture it
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (!isPlaying() && !isRiding()) return; this.setTouch(e.pointerType !== 'mouse');
      if (!isRiding() && e.pointerType === 'mouse' && onTap(...(document.pointerLockElement ? [innerWidth / 2, innerHeight / 2] : [e.clientX, e.clientY]))) return;
      if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp }; try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (e.pointerType === 'mouse' && !document.pointerLockElement) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === canvas) { if (isPlaying() || isRiding()) onLook(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250)); return; }
      if (drag?.id !== e.pointerId) return; const s = e.pointerType === 'mouse' ? 1 : 1.9; onLook((e.clientX - drag.x) * s, (e.clientY - drag.y) * s); drag.x = e.clientX; drag.y = e.clientY;
    });
    const end = (e) => { if (drag?.id !== e.pointerId) return; const d = drag; drag = null; if (e.type === 'pointerup' && e.pointerType !== 'mouse' && e.timeStamp - d.t < 400 && !isRiding() && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) onTap(e.clientX, e.clientY); }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { onZoom(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = !!document.pointerLockElement; if (was && !this.locked && isPlaying()) onAction('pause'); });

    // Joystick
    const { stick, knob, pedal, brake, run } = ui; let sid = null;
    const move = (e) => { const r = stick.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.72), y = (e.clientY - r.top - R) / (R * 0.72); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } knob.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`; const dead = 0.14, k = d < dead ? 0 : 1; this.stick.x = x * k; this.stick.y = -y * k; };
    const drop = (e) => { if (e && e.pointerId !== sid) return; sid = null; knob.style.transform = ''; this.stick.x = this.stick.y = 0; }; this.dropStick = drop;
    stick.addEventListener('pointerdown', (e) => { if (sid !== null) return; this.setTouch(true); sid = e.pointerId; try { stick.setPointerCapture(sid); } catch { /* ignore */ } move(e); e.preventDefault(); }); stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) move(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(t, drop);
    const hold = (el, key) => { const set = (on) => (e) => { this[key] = on; el.classList.toggle('on', on); e.preventDefault(); }; el.addEventListener('pointerdown', (e) => { try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ } set(true)(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, set(false)); el.addEventListener('contextmenu', (e) => e.preventDefault()); };
    hold(pedal, 'pedal'); hold(brake, 'brake'); run.addEventListener('click', () => { this.runLock = !this.runLock; run.setAttribute('aria-pressed', this.runLock); });
    this.ui = ui;
  }
  setTouch(on) { this.touch = on; document.body.classList.toggle('touch', on); }
  clear() { this.keys.clear(); this.dropStick?.(); this.pedal = this.brake = false; }
  read() {
    const k = (...c) => c.some((x) => this.keys.has(x)), n = (b) => (b ? 1 : 0);
    const moveX = clamp(n(k('KeyD', 'ArrowRight')) - n(k('KeyA', 'ArrowLeft')) + this.stick.x, -1, 1), moveY = clamp(n(k('KeyW', 'ArrowUp')) - n(k('KeyS', 'ArrowDown')) + this.stick.y, -1, 1), run = k('ShiftLeft', 'ShiftRight') || this.runLock;
    return { moveX, moveY, run, steer: moveX, throttle: this.pedal || moveY > 0.3 ? 1 : 0, brake: this.brake || k('Space') || moveY < -0.45 ? 1 : 0, boost: run };
  }
}
