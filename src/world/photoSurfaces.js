import * as THREE from 'three';

/**
 * Photographed materials from ambientCG (CC0). `size` is how many metres one picture covers and
 * `mean` its average colour, which is divided out so every building keeps its own colour.
 */
export const PHOTOS = [
  { id: 'brick', asset: 'Bricks101', size: 1.8, mean: [0.362, 0.1755, 0.114] },
  { id: 'granite', asset: 'Concrete025', size: 0.95, mean: [0.4823, 0.4735, 0.4684] },
  { id: 'plaster', asset: 'Plaster007', size: 3.2, mean: [0.5223, 0.5164, 0.473] },
  { id: 'concrete', asset: 'Concrete046', size: 3.4, mean: [0.6087, 0.6159, 0.4865] },
  { id: 'asphalt', asset: 'Asphalt031', size: 2.4, mean: [0.19, 0.19, 0.1899] },
  { id: 'grass', asset: 'Ground037', size: 2.3, mean: [0.3196, 0.2945, 0.1021] },
  { id: 'earth', asset: 'Ground103', size: 2.6, mean: [0.2002, 0.142, 0.084] },
];
const FILES = import.meta.glob('../surfaces/*.webp', { eager: true, import: 'default', query: '?url' }), url = (n) => FILES[`../surfaces/${n}.webp`];
const load = (n) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = url(n); });

/** Which material covers each surface: main area, then trim. -1 leaves the drawn surface alone. */
const at = (n) => PHOTOS.findIndex((p) => p.id === n);
const COVER = { f_ashlar: ['granite', 'granite'], f_brick: ['brick', 'granite'], f_deco: ['plaster', 'granite'], f_stone: ['granite', 'granite'], f_modern: ['concrete', 'granite'], f_flats: ['plaster', 'concrete'], asphalt: ['asphalt'], paving: ['granite'], lane: ['granite'], granite: ['granite'], concrete: ['concrete'], earth: ['earth'], grass: ['grass'], tiles: ['concrete'], tactile: ['concrete'] };
export const coverOf = (name) => { const [a, b = a] = COVER[name] ?? []; return new THREE.Vector2(at(a), at(b)); };

export async function loadPhotoSurfaces(phone) {
  const S = phone ? 512 : 1024, N = PHOTOS.length, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), [bark, ...pics] = await Promise.all([load('bark'), ...PHOTOS.flatMap((p) => [load(p.id), load(p.id + '_shape')])]);
  const stack = (size, pick, blank, srgb) => { c.width = c.height = size; g.imageSmoothingQuality = 'high'; const data = new Uint8Array(size * size * 4 * N); for (let n = 0; n < N; n++) { g.setTransform(1, 0, 0, -1, 0, size); const im = pics[n * 2 + pick]; if (im) g.drawImage(im, 0, 0, size, size); else { g.fillStyle = blank(PHOTOS[n]); g.fillRect(0, 0, size, size); } data.set(g.getImageData(0, 0, size, size).data, n * size * size * 4); }
    const t = new THREE.DataArrayTexture(data, size, size, N); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { bark, colour: stack(S, 0, (p) => '#' + new THREE.Color(...p.mean).getHexString(), true), shape: stack(512, 1, () => 'rgb(128,128,255)', false), info: PHOTOS.map((p) => new THREE.Vector4(...p.mean, p.size)) };
}
