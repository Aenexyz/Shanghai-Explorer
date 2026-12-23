import * as THREE from 'three';
import { PHOTO_INFO } from './photoInfo.js';
import { PICTURES } from './places.js';
import { surface } from './surface.js';
import { clamp } from '../core/math.js';

// Vite bundles every picture in src/photos; the file name matches the place id.
const FILES = import.meta.glob('../photos/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default', query: '?url' });
const PHOTOS = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));

/** Metres from the player: the picture floats up at SHOW, and can be enlarged within EXPAND. */
export const SHOW = 10, EXPAND = 3;
const HIDE = SHOW + 1.5, PRELOAD = 60; // the small gap stops flicker at the edge
const W = 2.1, H = 1.68, HEIGHT = 2.9;

/** Floating pictures that appear beside a landmark while the player is within SHOW metres. The yellow enlarge mark joins them within EXPAND metres. */
export class Landmarks {
  constructor(scene, city) {
    this.scene = scene;
    this.near = null; this.time = 0; this.ray = new THREE.Raycaster();
    this.panels = [...city.district.places, ...PICTURES.filter((p) => p.district === city.id).map((p) => ({ ...p, ...city.freeSpot(p.x, p.z, 0.55) }))].filter((p) => PHOTOS[p.id]).map((place) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false }));
      mesh.visible = false; mesh.renderOrder = 5; mesh.position.set(place.x, HEIGHT, place.z); mesh.userData.place = place; scene.add(mesh);
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.21), new THREE.MeshBasicMaterial({ map: (this.markMap ??= enlargeMark()), transparent: true, toneMapped: false, fog: false })); mark.position.set(W / 2 - 0.175, -H / 2 + 0.16, 0.004); mark.renderOrder = 6; mark.visible = false; mesh.add(mark);
      return { place, mesh, mark, base: city.heightAt(place.x, place.z), grow: 0, open: false, loaded: false };
    });
  }
  dispose() { for (const { mesh } of this.panels) { this.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); mesh.children[0].geometry.dispose(); mesh.children[0].material.dispose(); } this.markMap?.dispose(); }
  source(place) { return PHOTOS[place.id]; }
  /** What the picture shows: the real landmark if there is a photo of one, else the place itself. */
  info(place) { return PHOTO_INFO[place.id] ?? place; }

  update(dt, player, camera) {
    this.time += dt; this.near = null; let best = Infinity;
    for (const p of this.panels) {
      const d = Math.hypot(p.place.x - player.x, p.place.z - player.z);
      if (p.place.night && surface.night.value < 0.35) p.open = false; else if (d < SHOW) p.open = true; else if (d > HIDE) p.open = false; p.close = p.open && d <= EXPAND; p.mark.visible = p.close;
      if (d < PRELOAD && !p.loaded) this.#load(p);
      p.grow = clamp(p.grow + (p.open && p.ready ? dt : -dt) / 0.28, 0, 1); p.mesh.visible = p.grow > 0;
      if (!p.mesh.visible) continue;
      if (p.close && d < best) { best = d; this.near = p.place; this.nearAt = d; }
      const e = 1 - Math.pow(1 - p.grow, 3), size = clamp(Math.hypot(camera.position.x - p.place.x, camera.position.z - p.place.z) / 8.5, 1, 6); p.mesh.scale.setScalar(Math.max(0.001, e * size));
      p.mesh.position.y = p.base + HEIGHT + (size - 1) * H * 0.5 + Math.sin(this.time * 1.7 + p.place.x) * 0.06;
      p.mesh.rotation.y = Math.atan2(camera.position.x - p.mesh.position.x, camera.position.z - p.mesh.position.z);
    }
  }

  /** Which picture close enough to enlarge is under a screen point, if any. */
  pick(x, y, camera) {
    camera.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return this.ray.intersectObjects(this.panels.filter((p) => p.mesh.visible && p.close).map((p) => p.mesh), false)[0]?.object.userData.place ?? null;
  }

  /** Pictures load the first time you come near, then get a white frame and a title. */
  #load(p) {
    p.loaded = true; const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), w = (c.width = 800), h = (c.height = 640), g = c.getContext('2d'), m = 24, ph = 496;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, w, h, 34); g.fill();
      const k = Math.max((w - m * 2) / img.width, ph / img.height), sw = (w - m * 2) / k, sh = ph / k;
      g.save(); g.beginPath(); g.roundRect(m, m, w - m * 2, ph, 16); g.clip(); g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * (p.place.focus ?? 0.5), sw, sh, m, m, w - m * 2, ph); g.restore();
      g.fillStyle = '#12233a'; g.textBaseline = 'middle'; const f = '"Overpass Variable","PingFang SC","Noto Sans SC",sans-serif'; g.font = `800 46px ${f}`; const label = this.info(p.place); g.fillText(label.zh, m + 6, 582); const x = m + 26 + g.measureText(label.zh).width; g.font = `700 34px ${f}`; g.fillText(label.en, x, 584, w - x - 110);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; p.mesh.material.map = t; p.mesh.material.needsUpdate = true; p.ready = true;
    };
    img.src = PHOTOS[p.place.id];
  }
}

function enlargeMark() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#ffc629'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.strokeStyle = '#12233a'; g.lineWidth = 10; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (const k of [1, -1]) { g.moveTo(64 + 6 * k, 64 - 30 * k); g.lineTo(64 + 30 * k, 64 - 30 * k); g.lineTo(64 + 30 * k, 64 - 6 * k); g.moveTo(64 + 30 * k, 64 - 30 * k); g.lineTo(64 + 7 * k, 64 - 7 * k); } g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
