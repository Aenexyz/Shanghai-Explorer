import * as THREE from 'three';
import { PHOTO_INFO } from './photoInfo.js';
import { clamp } from '../core/math.js';

// Vite bundles every picture in src/photos; the file name matches the place id.
const FILES = import.meta.glob('../photos/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default', query: '?url' });
const PHOTOS = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));

/** How far away a picture opens: farther for big places. It stays a little longer on the way out, so it never flickers. */
const reachOf = (place) => Math.min(60, Math.max(28, place.r + 12)), STAY = 3, PRELOAD = 45;
const W = 2.1, H = 1.68, HEIGHT = 2.9;

/** Floating pictures that appear beside a landmark while the player is near. They are drawn larger from afar, so they stay readable. */
export class Landmarks {
  constructor(scene, city) {
    this.scene = scene;
    this.near = null; this.time = 0; this.ray = new THREE.Raycaster();
    this.panels = city.district.places.filter((p) => PHOTOS[p.id]).map((place) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false }));
      mesh.visible = false; mesh.renderOrder = 5; mesh.position.set(place.x, HEIGHT, place.z); mesh.userData.place = place; scene.add(mesh);
      return { place, mesh, reach: reachOf(place), base: city.heightAt(place.x, place.z), grow: 0, open: false, loaded: false };
    });
  }
  dispose() { for (const { mesh } of this.panels) { this.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); } }
  source(place) { return PHOTOS[place.id]; }
  /** What the picture shows: the real landmark if there is a photo of one, else the place itself. */
  info(place) { return PHOTO_INFO[place.id] ?? place; }

  update(dt, player, camera) {
    this.time += dt; this.near = null; let best = Infinity;
    for (const p of this.panels) {
      const d = Math.hypot(p.place.x - player.x, p.place.z - player.z);
      if (d < p.reach) p.open = true; else if (d > p.reach + STAY) p.open = false;
      if (d < p.reach + PRELOAD && !p.loaded) this.#load(p);
      p.grow = clamp(p.grow + (p.open && p.ready ? dt : -dt) / 0.28, 0, 1); p.mesh.visible = p.grow > 0;
      if (!p.mesh.visible) continue;
      if (p.open && d < best) { best = d; this.near = p.place; }
      const e = 1 - Math.pow(1 - p.grow, 3), size = clamp(Math.hypot(camera.position.x - p.place.x, camera.position.z - p.place.z) / 8.5, 1, 6); p.mesh.scale.setScalar(Math.max(0.001, e * size));
      p.mesh.position.y = p.base + HEIGHT + (size - 1) * H * 0.5 + Math.sin(this.time * 1.7 + p.place.x) * 0.06;
      p.mesh.rotation.y = Math.atan2(camera.position.x - p.mesh.position.x, camera.position.z - p.mesh.position.z);
    }
  }

  /** Which picture is under a screen point, if any. */
  pick(x, y, camera) {
    camera.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return this.ray.intersectObjects(this.panels.filter((p) => p.mesh.visible && p.open).map((p) => p.mesh))[0]?.object.userData.place ?? null;
  }

  /** Pictures load the first time you come near, then get a white frame, a title and an enlarge mark. */
  #load(p) {
    p.loaded = true; const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), w = (c.width = 800), h = (c.height = 640), g = c.getContext('2d'), m = 24, ph = 496;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, w, h, 34); g.fill();
      const k = Math.max((w - m * 2) / img.width, ph / img.height), sw = (w - m * 2) / k, sh = ph / k;
      g.save(); g.beginPath(); g.roundRect(m, m, w - m * 2, ph, 16); g.clip(); g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, m, m, w - m * 2, ph); g.restore();
      g.fillStyle = '#12233a'; g.textBaseline = 'middle'; const f = '"Overpass Variable","PingFang SC","Noto Sans SC",sans-serif'; g.font = `800 46px ${f}`; const label = this.info(p.place); g.fillText(label.zh, m + 6, 582); const x = m + 26 + g.measureText(label.zh).width; g.font = `700 34px ${f}`; g.fillText(label.en, x, 584, w - x - 110);
      g.fillStyle = '#ffc629'; g.beginPath(); g.arc(w - 66, 580, 38, 0, 7); g.fill(); g.strokeStyle = '#12233a'; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(w - 62, 562); g.lineTo(w - 48, 562); g.lineTo(w - 48, 576); g.moveTo(w - 48, 562); g.lineTo(w - 63, 577); g.moveTo(w - 70, 598); g.lineTo(w - 84, 598); g.lineTo(w - 84, 584); g.moveTo(w - 84, 598); g.lineTo(w - 69, 583); g.stroke();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; p.mesh.material.map = t; p.mesh.material.needsUpdate = true; p.ready = true;
    };
    img.src = PHOTOS[p.place.id];
  }
}
