import * as THREE from 'three';
import { FACADES, TEX, signAtlas, plateAtlas, hotelAtlas, waterNormals } from './textures.js';
import { facade, grounds, leaves, noise, pack, shops } from './paint.js';
import { coverOf } from './photoSurfaces.js';
import { lampMaterial, leafMaterial, poolMaterial, shopMaterial, surface, worldMaterial } from './surface.js';

/**
 * Nearly everything is drawn with one material backed by two texture arrays: each wall style and
 * ground surface is a layer of colour and a layer of shape, plain colours use blank layers.
 * One material means one draw call per city chunk.
 */
const FLAT = { solid: 255, foliageFlat: 255, glow: 235, paint: 110, metal: 80, glass: 10 };

function finish(t, srgb) { t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }

export function createMaterials(city, photos) {
  surface.photoC.value = photos.colour; surface.photoN.value = photos.shape; surface.photoInfo.value = photos.info;
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o }), signs = signAtlas(), plates = plateAtlas(city.names), hotels = hotelAtlas(city.hotels), hotelUV = {}; let first = 0; for (const [id, n] of city.hotelCounts) { hotelUV[id] = hotels.uv.slice(first, first + n); first += n; }
  const lit = (map) => ({ emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0 }); // turned up after dark
  const lib = {}, flat = Object.entries(FLAT), S = TEX < 1 ? 512 : 1024, block = S * S * 4; flat.forEach(([name, a], layer) => { lib[name] = { key: 'world', layer }; });
  const surfaces = [...Object.keys(FACADES).map((k) => ['f_' + k, () => facade(k)]), ...Object.entries(grounds()).map(([k, v]) => [k, () => v])], names = surfaces.map(([k]) => k), meta = [];
  const colour = new Uint8Array(block * (flat.length + surfaces.length)), relief = new Uint8Array(block * surfaces.length); flat.forEach(([, a], n) => { for (let i = n * block; i < (n + 1) * block; i += 4) { colour[i] = colour[i + 1] = colour[i + 2] = 255; colour[i + 3] = a; } });
  surfaces.forEach(([name, make], n) => { const s = make(); lib[name] = { key: 'world', layer: flat.length + n }; meta.push(new THREE.Vector3(...s.size, s.depth)); pack(s, S, colour.subarray((flat.length + n) * block, (flat.length + n + 1) * block), relief.subarray(n * block, (n + 1) * block), 0); });
  const array = finish(new THREE.DataArrayTexture(colour, S, S, flat.length + surfaces.length), true), shape = finish(new THREE.DataArrayTexture(relief, S, S, surfaces.length), false);
  const nz = noise(); surface.noise.value = finish(new THREE.DataTexture(nz.data, nz.S, nz.S), false); surface.noise.value.anisotropy = 1;
  const sh = shops(), SS = S * 2, sc = new Uint8Array(SS * SS * 4), sr = new Uint8Array(SS * SS * 4); pack(sh, SS, sc, sr, 0, 0.03); const atlas = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  lib.marking = lib.solid;
  for (const k of ['foliage', 'shops', 'signs', 'plates', 'hotels', 'decal', 'water']) lib[k] = { key: k, layer: 0 };
  const mats = {
    world: worldMaterial({ array, relief: shape, meta, cover: names.map(coverOf), flat: flat.length, walls: Object.keys(FACADES).length, names, glow: Object.keys(FLAT).indexOf('glow') }),
    foliage: leafMaterial(atlas(leaves(photos.bark))), prop: std({ roughness: 0.6, metalness: 0.1 }), lamp: lampMaterial(), pool: poolMaterial(),
    shops: shopMaterial({ map: finish(new THREE.DataTexture(sc, SS, SS), true), relief: finish(new THREE.DataTexture(sr, SS, SS), false), stock: atlas(sh.stock), show: atlas(sh.show) }), signs: std({ map: signs.map, roughness: 0.5, ...lit(signs.map) }), plates: std({ map: plates.map, roughness: 0.5, ...lit(plates.map) }), hotels: std({ map: hotels.map, roughness: 0.5, ...lit(hotels.map) }),
    decal: std({ map: signs.map, transparent: true, alphaTest: 0.3, roughness: 0.95 }),
    water: std({ vertexColors: false, color: '#3c554c', envMapIntensity: 0.28, roughness: 0.22, metalness: 0.1, normalMap: waterNormals(), normalScale: new THREE.Vector2(0.35, 0.35) }),
  };
  mats.decal.userData.noShadow = mats.water.userData.noShadow = true;
  const clean = { ...lib, solid: lib.foliageFlat }; // for things that move, so dirt does not slide over them
  return { mats, lib, clean, signUV: signs.uv, plateUV: plates.uv, hotelUV };
}
