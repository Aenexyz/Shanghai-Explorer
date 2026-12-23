import * as THREE from 'three';

/**
 * Turns flat walls into believable ones on the graphics card, only where the player is close:
 * hollows are traced against a height picture, the sun casts shadows inside them, windows show
 * a furnished room behind the glass, and dirt follows real positions so walls never repeat exactly.
 */
export const surface = { sun: { value: new THREE.Vector3(-0.62, 0.86, 0.36).normalize() }, reach: { value: 60 }, wear: { value: 1 }, noise: { value: null }, photoC: { value: null }, photoN: { value: null }, photoInfo: { value: [] },
  night: { value: 0 }, flood: { value: 0 }, lamps: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, head: { value: new THREE.Vector4() }, headDir: { value: new THREE.Vector3(0, 0, 1) } }; // lamps: position and strength of the nearest street lamps; head: the bike's lamp

const VERT = `varying vec3 vWP; varying vec3 vWN;`;
const VERT_MAIN = `#include <begin_vertex>
  #ifdef USE_INSTANCING
    mat4 toWorld = modelMatrix * instanceMatrix;
  #else
    mat4 toWorld = modelMatrix;
  #endif
  vWP = (toWorld * vec4(transformed, 1.)).xyz; vWN = mat3(toWorld) * objectNormal;`;

const COMMON = `
  precision highp sampler2DArray; uniform sampler2DArray photoC, photoN; uniform vec4 photoInfo[NPHOTO];
  varying vec3 vWP; varying vec3 vWN; uniform vec3 sunDir; uniform float reach, wear, night, flood; uniform vec4 lamps[8], head; uniform vec3 headDir; uniform sampler2D noiseMap;
  float sunVis = 1., cavity = 1., glassy = 0., wet = 0.; vec3 emit = vec3(0.), nTS = vec3(0., 0., 1.), glassF = vec3(.1), Tw, Bw, Nw;
  float h1(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  void frame() { Nw = normalize(vWN); Tw = abs(Nw.y) > .98 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), Nw)); Bw = cross(Nw, Tw); }
  /** Real photographed material, placed by position so it runs on across a wall. Its own average colour is
      divided out; grey surfaces take only its light and dark, so mortar does not turn blue. */
  vec3 photo(vec3 c, float id, float weight, vec2 q, vec2 gx, vec2 gy) {
    vec4 inf = photoInfo[int(id + .5)]; vec2 u = q / inf.w; gx /= inf.w; gy /= inf.w; vec3 t = textureGrad(photoC, vec3(u, id), gx, gy).rgb, n = textureGrad(photoN, vec3(u, id), gx, gy).rgb;
    if (abs(Nw.y) > .6) { float m = smoothstep(.44, .58, texture2D(noiseMap, q / 9.).g); mat2 r = mat2(.8, .6, -.6, .8); vec2 v = r * u * .73 + .37; t = mix(t, textureGrad(photoC, vec3(v, id), r * gx * .73, r * gy * .73).rgb, m); n = mix(n, textureGrad(photoN, vec3(v, id), r * gx * .73, r * gy * .73).rgb, m); }
    vec3 ratio = t / inf.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = clamp((hi - lo) / max(hi, .001) * 2.4 - .5, 0., 1.); ratio = mix(vec3(dot(t, vec3(.3, .6, .1)) / dot(inf.rgb, vec3(.3, .6, .1))), ratio, sat);
    nTS.xy += (n.rg * 2. - 1.) * weight; cavity *= mix(1., n.b, weight); return c * mix(vec3(1.), min(ratio, vec3(3.)), weight);
  }
  /** Dirt, rain streaks and grain from real positions. */
  vec3 age(vec3 c, float dist) {
    bool up = abs(Nw.y) > .6; vec2 q = up ? vWP.xz : vec2(dot(vWP, Tw), vWP.y); float big = texture2D(noiseMap, q / 27.).r, med = texture2D(noiseMap, q / 6.1).g, k;
    if (up) { k = .84 + big * .36; k *= 1. - .16 * smoothstep(.55, .72, med); wet = big; }
    else { float streak = texture2D(noiseMap, vec2(q.x / 5.7, q.y / 74.)).g; k = 1.06 - .22 * smoothstep(.44, .72, streak) - .20 * smoothstep(.42, .7, big); k *= 1. - .34 * smoothstep(1.7, 0., q.y) * smoothstep(.2, .7, med); }
    float near = 1. - smoothstep(9., 24., dist); if (near > 0.) { vec2 g = q / 1.25; float a = texture2D(noiseMap, g).b; k *= 1. + (a - .5) * .16 * near; float e = .004; nTS.xy += near * .22 * vec2(a - texture2D(noiseMap, g + vec2(e, 0.)).b, a - texture2D(noiseMap, g + vec2(0., e)).b); }
    return mix(c, c * k * mix(vec3(1.), vec3(1.02, .985, .93), big), wear);
  }
  /** Floodlights after dark: gold along the Bund, colour on the towers across the river. */
  vec3 floodLight(vec3 P, vec3 N, float glass) {
    if (P.x > 880.) { float t = clamp(P.y / 632., 0., 1.); if (distance(P.xz, vec2(977., -321.)) < 90.) return mix(vec3(1.5, .35, .95), vec3(.55, .45, 1.6), .5 + .5 * sin(P.y * .035)) * 1.1; return P.y > 30. ? vec3(.35, .5, .8) * (.12 + .5 * t * t) : vec3(0.); }
    // Nanjing Road's two old stores: peach light on Wing On, lilac above amber and blue on the Sincere building
    if (P.x < -1024. && P.x > -1204. && P.z > 92. && P.z < 286. && P.y > .5) {
      float line = 191. - (P.x + 1114.5) * .23; if (P.z > line - 6. && P.x > -1118. + (P.z - 196.) * .26 && P.x < -1043. + max(P.z - 193., -14.) * .285) return (1. - glass) * (P.y < 6. ? vec3(1., .62, .26) * .42 : vec3(1., .47, .22) * (.62 + .2 * cos((P.y - 6.) * .67)));
      if (P.z < line - 6. && P.x < -1077. + min(P.z - 156., 4.) * .56) return (1. - glass) * (P.y < 5.4 ? vec3(.02, .07, .95) : mix(vec3(1., .52, .10) * (.35 + .6 * exp(-(P.y - 6.) * .2)), vec3(.66, .46, .78) * (.6 + .15 * cos(P.y * .52)), max(smoothstep(11., 16., P.y), 1. - smoothstep(150., 154., P.z)))); }
    float bund = smoothstep(20., 50., P.x) * (1. - smoothstep(150., 175., P.x)) * smoothstep(-420., -380., P.z) * (1. - smoothstep(500., 540., P.z)); if (bund <= 0. || abs(N.y) > .7 || P.y < 1.) return vec3(0.);
    return vec3(1., .60, .24) * bund * (1. - glass) * (.45 + .55 * exp(-mod(P.y, 14.) * .16)) * smoothstep(1., 7., P.y) * 1.7;
  }
  /** The three tallest towers shine by themselves, brightest at the crown. */
  vec3 towerGlow(vec3 P) { float top = distance(P.xz, vec2(1549., 385.)) < 60. ? 632. : distance(P.xz, vec2(1717., 269.)) < 60. ? 492. : distance(P.xz, vec2(1561., 194.)) < 45. ? 420. : 0.; if (top < 1.) return vec3(0.); float t = P.y / top; return top > 430. ? mix(vec3(.05, .09, .19), vec3(.42, .55, .80), smoothstep(.55, 1., t)) : mix(vec3(.16, .10, .04), vec3(.95, .66, .30), smoothstep(.45, 1., t)); }
  /** Street lamps nearby and the bike's own lamp. */
  vec3 lampLight(vec3 N, vec3 P) {
    vec3 s = vec3(0.); if (night < .01) return s;
    for (int i = 0; i < 8; i++) { if (lamps[i].w <= 0.) continue; vec3 d = lamps[i].xyz - P; float q = length(d); if (q < 17.) s += (.12 + .88 * max(dot(N, d) / q, 0.)) * lamps[i].w * (1. - smoothstep(10., 17., q)) / (1. + q * q * .045); }
    s *= vec3(1., .72, .40) * 2.6 * night;
    if (head.w > 0.) { vec3 d = P - head.xyz; float q = length(d); d /= q; s += vec3(1., .92, .76) * head.w * smoothstep(.90, .985, dot(d, headDir)) * (.3 + .7 * max(dot(N, -d), 0.)) / (1. + q * q * .012); }
    return s;
  }
  vec3 fresnelSpec(float tint) { return mix(vec3(.13, .145, .15), vec3(.40, .46, .49), tint); }
`;
const NORMAL = `#include <normal_fragment_maps>
  normal = normalize((viewMatrix * vec4(normalize(Tw * nTS.x + Bw * nTS.y + Nw * nTS.z), 0.)).xyz);`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunVis;');
const PHYS = `#include <lights_physical_fragment>
  material.diffuseContribution *= 1. - glassy; material.specularColorBlended = mix(material.specularColorBlended, glassF, glassy);`;
const AO = `#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= cavity; reflectedLight.indirectSpecular *= mix(cavity, 1., glassy * .7);`;

function patch(m, s, { decl, map, vert = '', vertMain = '', rough, metal }) {
  Object.assign(s.uniforms, { sunDir: surface.sun, reach: surface.reach, wear: surface.wear, noiseMap: surface.noise, photoC: surface.photoC, photoN: surface.photoN, photoInfo: surface.photoInfo, night: surface.night, flood: surface.flood, lamps: surface.lamps, head: surface.head, headDir: surface.headDir });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT + vert).replace('#include <begin_vertex>', VERT_MAIN + vertMain);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + decl + COMMON.replace('NPHOTO', surface.photoInfo.value.length)).replace('#include <map_fragment>', map)
    .replace('#include <roughnessmap_fragment>', rough).replace('#include <metalnessmap_fragment>', metal).replace('#include <normal_fragment_maps>', NORMAL)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += emit + (flood > 0. ? (diffuseColor.rgb * floodLight(vWP, Nw, glassy) * cavity + (vWP.x > 880. ? towerGlow(vWP) : vec3(0.))) * flood : vec3(0.)) + diffuseColor.rgb * cavity * lampLight(inverseTransformDirection(normal, viewMatrix), vWP);').replace('#include <lights_physical_fragment>', PHYS).replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <aomap_fragment>', AO);
}

/** Trace into the height picture. HEIGHT(uv) has to be defined by the caller. */
const TRACE = `

  { vec3 Vt = vec3(dot(V3, Tw), dot(V3, Bw), max(dot(V3, Nw), .2)); vec2 s = Vt.xy / Vt.z * depthM * near * smoothstep(.02, .3, dot(V3, Nw)) / span; float n = floor(mix(18., 9., Vt.z)), dh = 1. / n, z = 1., k = HEIGHT(uvp);
    for (int i = 0; i < 18; i++) { if (k >= z || z <= 0.) break; z -= dh; uvp -= s * dh; k = HEIGHT(uvp); }
    if (z < 1.) { vec2 a = uvp + s * dh, b = uvp; float za = z + dh, zb = z; for (int i = 0; i < 4; i++) { vec2 c = (a + b) * .5; float zc = (za + zb) * .5; if (HEIGHT(c) >= zc) { b = c; zb = zc; } else { a = c; za = zc; } } uvp = b; z = zb; }
    vec3 St = vec3(dot(sunDir, Tw), dot(sunDir, Bw), dot(sunDir, Nw));
    if (St.z > .02) { vec2 g = St.xy / max(St.z, .16) * depthM * near / span; float lit = 1.; for (int i = 1; i <= 7; i++) { float t = float(i) / 7., zz = z + (1. - z) * t; lit = min(lit, 1. - smoothstep(.015, .06, HEIGHT(uvp + g * (zz - z)) - zz)); } sunVis = mix(1., lit, near); }
  }`;

const WORLD_DECL = `precision highp sampler2DArray; uniform sampler2DArray layers, relief; uniform vec3 meta[NSURF]; uniform vec2 cover[NSURF]; varying float vLayer; varying vec2 vTile; float vMatte; bool surf = false;
  #define HEIGHT(u) textureGrad(relief, vec3(u, sl), dx, dy).b
  `;
const WORLD_MAP = `
  float L0 = floor(vLayer + .5), sl = L0 - NFLAT; surf = sl > -.5; bool wall = surf && sl < NWALL - .5; vec2 dx = dFdx(vTile), dy = dFdy(vTile), uvp = vTile; vec3 V3 = cameraPosition - vWP; float dist = length(V3); V3 /= dist; frame(); vec2 wq = abs(Nw.y) > .6 ? vec2(vWP.x, -vWP.z) : vec2(dot(vWP, Tw), vWP.y), wx = dFdx(wq), wy = dFdy(wq);
  float depthM = .03; vec2 span = vec2(1.);
  if (surf) { vec3 mt = meta[int(sl)]; span = mt.xy; depthM = mt.z; }
  float near = 1. - smoothstep(reach * .55, reach, dist);
  if (wall && near > 0.) ${TRACE}
  vec4 tile = textureGrad(layers, vec3(uvp, L0), dx, dy); vMatte = tile.a; vec3 base = tile.rgb;
  if (surf) { vec4 r = textureGrad(relief, vec3(uvp, sl), dx, dy); nTS = vec3(r.rg * 2. - 1., 1.); cavity = r.a; }
  if (wall) {
    glassy = 1. - smoothstep(.1, .34, vMatte);
    if (glassy > .01) {
      bool curtain = sl == CURTAIN || sl == TERMINAL; float tint = curtain ? 1. : 0.; glassF = fresnelSpec(tint); vec2 bay = uvp * 4.; vec2 cells = curtain ? vec2(1., 4.) : vec2(4., 4.), rs = span / cells, f = fract(uvp * cells); vec3 rid = vec3(floor(uvp * cells), floor(dot(vWP, Nw) + .5) + Nw.x * 17.); float r1 = h1(rid), r2 = h1(rid + 13.7), r3 = h1(rid + 41.3), lamp = step(.62, r1);
      vec3 far = base * .22 * mix(1., .1, night) + night * mix(lamp, .34, smoothstep(500., 1700., dist)) * mix(vec3(.95, .60, .27), vec3(.72, .74, .70), step(.72, r3)) * (.3 + .45 * r2) * mix(1., .75, tint); emit = far;
      float inN = 1. - smoothstep(reach * 1.4, reach * 2.2, dist); vec3 id = vec3(floor(bay), floor(dot(vWP, Nw) + .5) + Nw.x * 17.); vec3 pane = vec3(floor(uvp * vec2(8., 12.)), id.z);
      nTS = normalize(vec3((h1(pane) - .5) * .05, (h1(pane + 7.) - .5) * .05, 1.) + vec3((texture2D(noiseMap, uvp * 1.7).rg - .5) * .03, 0.));
      if (inN > 0.) {
        float deep = curtain ? 7. : 3.6 + r2 * 2.;
        vec3 p = vec3(f * rs, 0.), d = -vec3(dot(V3, Tw), dot(V3, Bw), max(dot(V3, Nw), .02)); vec3 t = vec3(d.x > 0. ? (rs.x - p.x) / d.x : -p.x / min(d.x, -1e-4), d.y > 0. ? (rs.y - p.y) / d.y : -p.y / min(d.y, -1e-4), deep / -d.z); float tm = min(t.x, min(t.y, t.z)); vec3 q = p + d * tm; vec2 n = q.xy / rs; float in01 = -q.z / deep;
        vec3 paint = mix(vec3(.62, .55, .44), mix(vec3(.5, .56, .52), vec3(.66, .63, .58), r3), step(.4, r2)), c;
        if (tm == t.z) { c = paint * .8; if (n.y < .32 && n.x > .1 + r1 * .2 && n.x < .62 + r2 * .3) c = mix(vec3(.16, .09, .05), vec3(.3, .22, .15), r3) * (1. + .3 * step(.9, fract(n.x * 9.))); else if (abs(n.y - .62) < .13 && abs(n.x - .3 - r3 * .4) < .11) c = mix(vec3(.3, .2, .12), vec3(.35, .42, .45), step(abs(n.y - .62), .11) * step(abs(n.x - .3 - r3 * .4), .095)); else if (n.x > .84 && n.y < .72) c = vec3(.24, .16, .1); }
        else if (tm == t.y) { if (d.y > 0.) { c = vec3(.7); vec2 g = abs(vec2(n.x - .5, fract(in01 * (curtain ? 4. : 1.)) - .5)); if (g.x < (curtain ? .32 : .1) && g.y < (curtain ? .06 : .1)) c += vec3(2.6, 2.3, 1.8) * max(lamp, tint * step(.3, r1)); } else c = mix(vec3(.25, .16, .09), vec3(.33, .32, .3), step(.55, r2)) * (.85 + .25 * step(.06, fract(q.z * 2.2))); }
        else { c = paint * .68; if (n.y < .5 && in01 > .35 && in01 < .75) c = vec3(.2, .14, .1) * (1. + r2); }
        c *= (.05 + .30 * exp(-in01 * deep * .55)) * (1. - .93 * night) + vec3(.34, .27, .18) * (1. + 1.5 * night) * lamp * (1. - .35 * in01); c *= mix(1., .55, smoothstep(.12, 0., min(min(n.x, 1. - n.x), min(n.y, 1. - n.y))));
        if (!curtain) { vec3 cp = p + d * (.09 / -d.z); vec2 e = cp.xy / rs; float open = r2 < .22 ? 1.02 : r2 < .62 ? .55 + r1 * .3 : r2 < .72 ? .06 : 2., side = abs(e.x - .5) / .36; vec3 cloth = r3 < .4 ? vec3(.74, .71, .64) : r3 < .7 ? vec3(.55, .43, .32) : vec3(.42, .48, .47); float pleat = .66 + .34 * sin(cp.x * 62. + sin(cp.x * 21.) * 1.6);
          if (r2 >= .72 && r2 < .86) { float drop = .95 - r1 * .55; if (e.y > drop) c = vec3(.62, .6, .55) * (.5 + .5 * smoothstep(.1, .5, fract(cp.y * 17.))) * .42 * mix(vec3(1.), vec3(1.3, 1., .62) * (lamp + .05), night); } else if (side > open) c = cloth * pleat * .36 * mix(vec3(1.), vec3(1.5, 1.05, .6) * (lamp + .04), night); }
        c *= mix(.85, .5, tint) * mix(vec3(1.), vec3(.78, .95, 1.), tint); emit = mix(far, c, inN);
      }
      if (sl == TERMINAL) emit = mix(emit, mix(vec3(.24, .33, .37), vec3(.62, .47, .28), night), .42);
      emit *= glassy; float river = step(620., vWP.x) * float(sl == CURTAIN); /* towers across the river keep their own colour */ base = mix(base, vec3(.5 + .16 * sin(vWP.y * .021 + r1)) * river, glassy); glassy *= 1. - .46 * river;
    }
  }
  if (glassy < .5 && wear > 0.) {
    if (surf) { vec2 cv = cover[int(sl)], q = wall ? wq + (uvp - vTile) * span : wq; float a = smoothstep(.9, .945, vMatte), b = smoothstep(.82, .87, vMatte) * (1. - a); if (cv.x > -.5) { if (a > .01) base = photo(base, cv.x, a, q, wx, wy); if (b > .01) base = photo(base, cv.y, b, q, wx, wy); } }
    else if (L0 < .5) base = photo(base, 1., .55, wq, wx, wy);
    if (surf || L0 < .5) base = age(base, dist);
  }
  if (!surf && L0 > .5) nTS = vec3(0., 0., 1.); if (abs(L0 - GLOW) < .5) emit += vColor.rgb * vColor.rgb * night * 2.4;
  diffuseColor.rgb *= base;`;

/** `array` holds colours, `relief` holds shape for the surfaces that have any. */
export function worldMaterial({ array, relief, meta, cover, flat, walls, names, glow }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.layers = { value: array }; s.uniforms.relief = { value: relief }; s.uniforms.meta = { value: meta }; s.uniforms.cover = { value: cover };
    const fill = (t) => t.replaceAll('NSURF', meta.length).replaceAll('NFLAT', flat + '.').replaceAll('NWALL', walls + '.').replaceAll('GLOW', glow + '.').replaceAll('CURTAIN', names.indexOf('f_glass') + '.').replaceAll('TERMINAL', names.indexOf('f_terminal') + '.');
    patch(m, s, { decl: fill(WORLD_DECL), map: fill(WORLD_MAP), vert: 'attribute float layer; varying float vLayer; varying vec2 vTile;', vertMain: ' vLayer = layer; vTile = uv;',
      rough: 'float roughnessFactor = surf ? mix(mix(.3, .95, vMatte) - .12 * wet * wear, .045, glassy) : mix(.1, .93, vMatte);', metal: 'float metalnessFactor = surf ? 0. : .62 * (1. - smoothstep(0., .85, vMatte));' });
  };
  m.customProgramCacheKey = () => 'world-surface'; return m;
}

const SHOP_MAP = `
  vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv), uvp = vMapUv, cell = floor(vMapUv * 4.); vec3 V3 = cameraPosition - vWP; float dist = length(V3); V3 /= dist; frame(); vec2 wq = vec2(dot(vWP, Tw), vWP.y), wx = dFdx(wq), wy = dFdy(wq); float depthM = .34; vec2 span = vec2(20.8, 17.6); float near = 1. - smoothstep(reach * .55, reach, dist);
  #define HEIGHT(u) textureGrad(reliefMap, clamp(u, cell * .25 + .0015, cell * .25 + .2485), dx, dy).b
  if (near > 0.) ${TRACE}
  uvp = clamp(uvp, cell * .25 + .0015, cell * .25 + .2485);
  vec4 tile = textureGrad(map, uvp, dx, dy), rel = textureGrad(reliefMap, uvp, dx, dy); nTS = vec3(rel.rg * 2. - 1., 1.); cavity = rel.a; vec3 base = tile.rgb; float matte = tile.a; glassy = 1. - smoothstep(.1, .34, matte);
  if (glassy > .01) {
    glassF = fresnelSpec(0.) * .8; vec2 f = uvp * 4. - cell; vec3 rs = vec3(5.2, 4.4, 4.2), p = vec3(f * rs.xy, 0.), d = -vec3(dot(V3, Tw), dot(V3, Bw), max(dot(V3, Nw), .02)); float top = 3.25, floorY = .12;
    vec3 t = vec3(d.x > 0. ? (rs.x + .3 - p.x) / d.x : (-.3 - p.x) / min(d.x, -1e-4), d.y > 0. ? (top - p.y) / d.y : (floorY - p.y) / min(d.y, -1e-4), rs.z / -d.z); float tm = min(t.x, min(t.y, t.z)); vec3 q = p + d * tm; float k = -q.z / rs.z; vec3 c; float lod = clamp(log2(dist * .12), 0., 5.);
    #define ATLAS(tex, u, l) textureLod(tex, cell * .25 + clamp(u, .01, .99) * .25, l)
    if (tm == t.z) c = ATLAS(stockMap, vec2(q.x / 5.2, (q.y - floorY) / 3.13), lod).rgb; else if (tm == t.y) { if (d.y > 0.) { vec2 g = abs(fract(vec2(q.x * .58, q.z * .72)) - .5); c = vec3(.6) + vec3(3.4, 3., 2.3) * step(g.x, .09) * step(g.y, .2); } else c = vec3(.36, .31, .26) * (.8 + .3 * step(.04, fract(q.x * 1.6)) * step(.04, fract(q.z * 1.6))); } else c = ATLAS(stockMap, vec2(k * .8 + .1, (q.y - floorY) / 3.13), lod).rgb * .8;
    c *= vec3(.62, .54, .42) * (1. - .38 * k) + .10 * exp(-k * 6.); vec3 s = p + d * (.42 / -d.z); if (s.y > .55 && s.y < 2.2 && s.x > 0. && s.x < 5.2) { vec4 o = ATLAS(showMap, vec2(s.x / 5.2, (s.y - .55) / 1.65), max(lod - 1., 0.)); c = mix(c, o.rgb * vec3(.62, .57, .5), smoothstep(.3, .6, o.a)); }
    emit = c * glassy * (1. + .35 * night); nTS = normalize(vec3((texture2D(noiseMap, uvp * 9.).rg - .5) * .03, 1.)); base = mix(base, vec3(0.), glassy);
  } if (glassy < .5) base = age(photo(base, 1., .7 * smoothstep(.85, .95, matte), wq, wx, wy), dist);
  diffuseColor.rgb *= base;`;

export function shopMaterial({ map, relief, stock, show }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { reliefMap: { value: relief }, stockMap: { value: stock }, showMap: { value: show } });
    patch(m, s, { decl: 'uniform sampler2D reliefMap, stockMap, showMap;', map: SHOP_MAP, rough: 'float roughnessFactor = mix(mix(.3, .95, matte), .045, glassy);', metal: 'float metalnessFactor = 0.;' }); };
  m.customProgramCacheKey = () => 'shop-surface'; return m;
}

/** Leaves keep the rounded shading of the whole crown, and let some light through. */
export function leafMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.8, metalness: 0, alphaTest: 0.42, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.sunDir = surface.sun; s.uniforms.night = surface.night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sunDir; uniform float night;').replace('#include <map_fragment>', 'vec4 lf = texture2D(map, vMapUv); vec2 px = fwidth(vMapUv) * 512.; lf.a *= 1. + clamp(log2(max(px.x, px.y)), 0., 5.) * .32; diffuseColor *= lf;')
    .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', 'if (vMapUv.x > .5 || vMapUv.y > .5) { vec3 sv = (viewMatrix * vec4(sunDir, 0.)).xyz; totalEmissiveRadiance += diffuseColor.rgb * vec3(.95, 1., .45) * (1. - night) * (.04 + .15 * pow(max(dot(normalize(vViewPosition), -sv), 0.), 3.)); }'); };
  m.customProgramCacheKey = () => 'leaf'; return m;
}

/** Street lamps: painted iron by day, with globes that light up after sunset. */
export function lampMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  m.onBeforeCompile = (s) => { s.uniforms.night = surface.night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += step(.8, vColor.r) * vec3(1., .74, .40) * night * 3.;'); };
  m.customProgramCacheKey = () => 'lamp'; return m;
}

/** Pools of light under lamps too far away to light properly. They take over where `lamps` fades out. */
export const pools = { centre: { value: new THREE.Vector3() }, range: { value: 50 } };
export function poolMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { night: surface.night, centre: pools.centre, range: pools.range },
    vertexShader: `varying vec2 q; varying float k; uniform vec3 centre; uniform float range; void main() { vec4 o = instanceMatrix * vec4(0., 0., 0., 1.); float d = distance(o.xz, centre.xz); k = smoothstep(range * .7, range, d) * (1. - smoothstep(190., 300., d)); q = position.xz; gl_Position = k > 0. ? projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'varying vec2 q; varying float k; uniform float night; void main() { float d2 = dot(q, q) + 30., d = sqrt(d2); gl_FragColor = vec4(vec3(1., .66, .34) * night * k * (5.5 / d) * (1. - smoothstep(6., 12., d)) / (1. + d2 * .045) * .9, 1.); }' });
}
