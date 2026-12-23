import * as THREE from 'three';
import { GeometryBucket } from '../core/GeometryBucket.js';
import { unpack, farBuilding } from './polyBuildings.js';
import { boats, riverbank, riverside } from './lujiazui.js';
import { surface } from './surface.js';
import { lightAt } from './daylight.js';

const HAZE = '#d3e4ea', tmp = new THREE.Color();

/** Sky, sun, reflections and the far skyline. */
export class Sky {
  constructor(scene, renderer, lib, skyline) {
    this.scene = scene;
    scene.fog = new THREE.FogExp2(HAZE, 0.00105);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5200, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: new THREE.Vector3(-0.62, 0.86, 0.36).normalize() }, moon: { value: new THREE.Vector3(0, 1, 0) }, day: { value: 1 }, glow: { value: 1 }, night: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 sun, moon; uniform float day, glow, night;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.14+n(p*9.)*.07; }
        float star(vec3 v){ vec3 a = abs(v); vec2 q = a.y > a.x && a.y > a.z ? v.xz/a.y : a.x > a.z ? v.yz/a.x + 7. : v.xy/a.z + 13.; q *= 75.; vec2 c = floor(q); float r = h(c); vec2 o = vec2(h(c+3.1), h(c+8.7))*.6 + .2; return step(.93, r) * smoothstep(.13, .02, distance(fract(q), o)) * (.35 + 9.*(r-.93)); }
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.), side = dot(normalize(v.xz + 1e-4), normalize(sun.xz + 1e-4))*.5 + .5;
          vec3 noon = mix(vec3(.66,.79,.84), vec3(.13,.39,.70), pow(smoothstep(0.,.75,y), .7));
          vec3 dusk = mix(mix(vec3(.72,.56,.60), vec3(1.,.60,.32), side*side), vec3(.20,.29,.52), pow(smoothstep(0.,.62,y), .55));
          vec3 dark = mix(vec3(.13,.16,.27), vec3(.03,.05,.12), pow(smoothstep(0.,.55,y), .5)) + vec3(.20,.12,.05)*exp(-y*11.);
          vec3 c = mix(mix(dark, dusk, glow), noon, day);
          vec2 p = v.xz/(y+.16)*1.25; float f = fbm(p), k = smoothstep(.47,.78,f)*smoothstep(.03,.25,y);
          vec3 cloud = mix(mix(vec3(.11,.13,.20), mix(vec3(.52,.42,.52), vec3(1.,.62,.44), side), glow), mix(vec3(.98,.95,.91), vec3(.80,.86,.91), fbm(p+.35)), day);
          c += vec3(.9,.94,1.) * star(v) * night * (1.-k) * smoothstep(.04,.3,y); c = mix(c, cloud, k*.88);
          float s = max(dot(v, sun), 0.), up = smoothstep(-.02,.03,v.y); c += mix(vec3(1.,.55,.22), vec3(1.,.82,.55), day)*(pow(s,900.)*3.*up + pow(s,14.)*mix(.30,.16,day))*max(day, glow);
          float m = dot(v, moon); c += vec3(.93,.95,1.) * night * (smoothstep(.99955,.99975,m)*(.75 + .25*n(v.xz*160.)) + pow(max(m,0.),260.)*.18 + pow(max(m,0.),18.)*.05) * (1.-k*.7);
          gl_FragColor = vec4(pow(max(c, 0.), vec3(2.2)), 1.);
          #include <colorspace_fragment>
        }`,
    }));
    dome.renderOrder = -1; scene.add(dome); this.dome = dome;

    this.sun = new THREE.DirectionalLight('#ffe4c0', 4.4);
    this.offset = new THREE.Vector3(-0.62, 0.86, 0.36).normalize().multiplyScalar(140);
    this.sun.shadow.camera.near = 10; this.sun.shadow.camera.far = 330; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    scene.add(this.sun, this.sun.target, (this.hemi = new THREE.HemisphereLight('#dbe4ec', '#a3988a', 2.45)));

    const pmrem = new THREE.PMREMGenerator(renderer), env = new THREE.Scene(), copy = dome.clone(); copy.scale.setScalar(0.015); env.add(copy);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 24), new THREE.MeshBasicMaterial({ color: '#8d8a84' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -4; env.add(floor);
    for (let i = 0; i < 46; i++) { const t = (i / 46) * 6.283, k = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, d = 24 + k * 18, h = 5 + ((k * 7.3) % 1) * 15, b = new THREE.Mesh(new THREE.BoxGeometry(3 + k * 3, h, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.09 + k * 0.03, 0.12, 0.26 + ((k * 3.7) % 1) * 0.3) })); b.position.set(Math.cos(t) * d, h / 2 - 4, Math.sin(t) * d); b.lookAt(0, h / 2 - 4, 0); env.add(b); } // rooftops for windows to reflect
    scene.environment = pmrem.fromScene(env, 0.004, 0.1, 200).texture; scene.environmentIntensity = 0.9; lib.mats.water.envMap = scene.environment; this.mats = lib.mats; pmrem.dispose();
    this.#skyline(lib, skyline);
  }

  /** Set the whole sky and every light for an hour of the day. */
  setTime(hour) {
    const l = lightAt(hour), u = this.dome.material.uniforms, mix3 = (out, n, d, k) => out.set(n).lerp(tmp.set(d), l.glow * (1 - l.day)).lerp(tmp.set(k), l.day); this.light = l;
    u.sun.value.set(...l.sun); u.moon.value.set(-l.sun[0] * 0.8, Math.max(0.12, -l.sun[1]), -0.45).normalize(); u.day.value = l.day; u.glow.value = l.glow; u.night.value = 1 - l.glow; surface.night.value = l.night; surface.flood.value = this.lujiazui.visible ? l.night : 0;
    const moon = l.sunlight <= 0, dir = this.offset.copy(moon ? u.moon.value : u.sun.value); dir.y = Math.max(dir.y, 0.2); dir.normalize(); surface.sun.value.copy(dir); dir.multiplyScalar(140);
    if (moon) { this.sun.color.set('#9db4ea'); this.sun.intensity = 0.85 * l.moonlight; } else { this.sun.color.set('#ffe4c0').lerp(tmp.set('#ff9148'), l.warm); this.sun.intensity = 4.4 * l.sunlight; }
    mix3(this.hemi.color, '#7488bd', '#e3b9ae', '#dbe4ec'); mix3(this.hemi.groundColor, '#4a4653', '#8f7a78', '#a3988a'); this.hemi.intensity = 2.45 - 1.38 * l.dark; mix3(this.scene.fog.color, '#1c2539', '#cf9c86', HAZE);
    this.scene.environmentIntensity = 0.9 - 0.74 * l.dark; const m = this.mats; m.water.envMapIntensity = 0.32 - 0.27 * l.dark; m.signs.emissiveIntensity = 0.75 * l.night; m.hotels.emissiveIntensity = 0.9 * l.night; m.plates.emissiveIntensity = 0.28 * l.night;
  }

  setShadows(size, radius) {
    const s = this.sun.shadow; this.sun.castShadow = size > 0; this.radius = radius; if (!size) return;
    if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }
    Object.assign(s.camera, { left: -radius, right: radius, top: radius, bottom: -radius }); s.camera.updateProjectionMatrix();
  }

  /** Shadow frustum follows the player in whole-texel steps to stop edges crawling. */
  follow(x, z, cam) {
    const step = ((this.radius ?? 60) * 2 / (this.sun.shadow.mapSize.x || 1024)) * 8;
    this.sun.target.position.set(Math.round(x / step) * step, 0, Math.round(z / step) * step);
    this.sun.position.copy(this.sun.target.position).add(this.offset); this.dome.position.set(cam.x, 0, cam.z); if (this.lujiazui.visible) this.sail(performance.now() / 1000);
  }

  setHaze(density) { this.scene.fog.density = density; }

  /** Lujiazui across the river: real footprints and heights, with its four icons modelled by hand. */
  #skyline({ lib, mats }, records) {
    const B = new GeometryBucket(lib), g = new THREE.Group(), custom = /东方明珠|上海环球金融|上海中心大厦|金茂大厦/; records.forEach((r, i) => { if (!custom.test(r[4]) && !riverside(B, r, i)) farBuilding(B, unpack([r[0], r[1], r[2], r[3], []])); }); riverbank(B); this.sail = boats(lib, mats, g); this.sail(0);
    // Oriental Pearl: three columns, leaning legs, and spheres of red and silver panels
    B.setFrame(977, 0, -321); const pale = '#b9bcba', reds = ['#a23c55', '#8d2f49', '#b4536a', '#b9b4b3'], sphere = (r, y, n) => { const g0 = new THREE.IcosahedronGeometry(r, n); g0.computeVertexNormals(); const P = g0.attributes.position, parts = reds.map(() => []); for (let k = 0; k < P.count; k += 3) { const h = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 1, v = (P.getY(k) + P.getY(k + 1) + P.getY(k + 2)) / 3 / r, band = r === 25 ? Math.abs(v) > 0.4 || Math.abs(v) < 0.05 : r > 20 ? v < -0.5 || Math.abs(v + 0.12) < 0.05 : Math.abs(v) < 0.13; parts[band ? 3 : h < 0.5 ? 0 : h < 0.8 ? 1 : 2].push(k); } parts.forEach((list, c) => { const q = new THREE.BufferGeometry(), a = [], m = []; for (const k of list) for (let e = 0; e < 3; e++) { a.push(P.getX(k + e), P.getY(k + e), P.getZ(k + e)); m.push(g0.attributes.normal.getX(k + e), g0.attributes.normal.getY(k + e), g0.attributes.normal.getZ(k + e)); } if (!a.length) return; q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); B.add(c === 3 ? 'metal' : 'paint', q, { y, color: reds[c] }); }); };
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, c = Math.cos(a), s = Math.sin(a); B.cyl('solid', 4.5, 4.5, 252, c * 10, 0, s * 10, pale, { seg: 16 }); B.tube('solid', 3.5, [c * 60, 0, s * 60], [c * 9, 90, s * 9], pale, 14); B.ball('paint', 6, c * 60, 5, s * 60, reds[0]); } for (let y = 24; y < 245; y += 22) B.cyl('solid', 14.6, 14.6, 1.4, 0, y, 0, '#a5a9a8', { seg: 24 });
    B.cyl('solid', 62, 66, 9, 0, 0, 0, '#a7a59c', { seg: 40 }); B.cyl('glass', 58, 58, 7, 0, 9, 0, '#5f7f8a', { seg: 40 }); sphere(25, 93, 6); sphere(22.5, 272, 6); for (let i = 0; i < 5; i++) sphere(6, 142 + i * 21.5, 3); B.cyl('solid', 4.6, 6.5, 40, 0, 291, 0, pale, { seg: 16 }); for (const y of [296, 303, 310]) B.cyl('solid', 7.4, 7.4, 1.2, 0, y, 0, '#a5a9a8', { seg: 20 }); sphere(7, 337, 3); B.cyl('solid', 2.2, 3.2, 40, 0, 343, 0, pale, { seg: 10 }); B.cyl('solid', 1.1, 1.9, 45, 0, 383, 0, '#a7514f', { seg: 8 }); B.cyl('solid', 0.3, 0.9, 40, 0, 428, 0, pale, { seg: 6 });
    /** Skin a tower from a stack of outlines. */
    const skin = (name, n, levels, H, ring, color, per = 6) => { for (let j = 0; j < levels; j++) { const t0 = j / levels, t1 = (j + 1) / levels, a = ring(t0), b = ring(t1); if (!a || !b) continue; let u = 0; for (let i = 0; i < n; i++) { const p = a[i], q = a[(i + 1) % n], r = b[(i + 1) % n], s = b[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]) / 14.4; const w = ([x, z], y) => [x + B.e[12], y, z + B.e[14]]; B.face(name, w(q, t0 * H), w(p, t0 * H), w(s, t1 * H), w(r, t1 * H), color, [u + L, (t0 * H) / 14.4, u, (t0 * H) / 14.4, u, (t1 * H) / 14.4, u + L, (t1 * H) / 14.4]); u += L; } } };
    // Shanghai Tower: a rounded triangle that twists and narrows, with a groove running up it
    B.setFrame(1549, 0, 385); skin('f_glass', 36, 44, 632, (t) => Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * 6.28319, r = 46 * (1 - 0.52 * t) * (1 + 0.1 * Math.cos(3 * a)) * (1 - 0.16 * Math.exp(-(((a - 3.6) / 0.16) ** 2))), w = a + t * 2.1, cut = t > 0.94 ? 1 - (t - 0.94) * 4 * (0.5 + 0.5 * Math.sin(a)) : 1; return [Math.cos(w) * r * cut, Math.sin(w) * r * cut]; }), '#b7cbd1');
    // World Financial Center: a square that sharpens to a blade, with the famous opening
    B.setFrame(1717, 0, 269); const blade = (lo, hi) => (t) => { const k = 0.7071, D = 41, w = Math.max(5, D * (1 - Math.pow(t, 1.25) * 0.93)), pts = [[D, 0], [D - w, w], [-(D - w), w], [-D, 0], [-(D - w), -w], [D - w, -w]].map(([u, v]) => [Math.max(lo, Math.min(hi, u)), v]); return pts.map(([u, v]) => [u * k - v * k, u * k + v * k]); }; const full = blade(-99, 99); skin('f_glass', 6, 34, 492, (t) => (t > 0.895 && t < 0.97 ? null : full(t)), '#a9c0cc'); { const s0 = blade(-99, -22), s1 = blade(22, 99); for (const f of [s0, s1]) skin('f_glass', 6, 34, 492, (t) => (t >= 0.88 && t <= 0.98 ? f(t) : null), '#a9c0cc'); const o = [1717, 269], r = full(1).map(([x, z]) => new THREE.Vector2(x + o[0], z + o[1])); B.flat('metal', r, [], 492, 1, '#8c9ba2'); }
    // Jin Mao: pagoda tiers with fins
    B.setFrame(1561, 0, 194); let y = 0; for (let i = 0; i < 14; i++) { const h = 48 - i * 3, r = 27.5 - i * 1.55; B.add('f_glass', (() => { const c = new THREE.CylinderGeometry(r * 1.05, r, h, 8, 1, true), U = c.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) * 12, (U.getY(k) * h) / 14.4); return c; })(), { y: y + h / 2, ry: 0.39, color: '#cfd4cc' }); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; B.box('metal', 0.9, h + 2.4, 1.6, Math.sin(a) * r * 0.99, y, Math.cos(a) * r * 0.99, '#a7ada6', { ry: a }); } B.cyl('metal', r * 1.09, r * 1.06, 1.6, 0, y + h - 1.4, 0, '#b9beb6', { seg: 8, ry: 0.39 }); y += h; } B.cyl('metal', 0.4, 5, 42, 0, y, 0, '#a9afa9');
    B.build(mats, g, { cast: false, receive: false }); g.visible = false; this.lujiazui = g; this.scene.add(g);
  }
}
