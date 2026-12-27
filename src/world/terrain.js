// The little planet: height, river, paths and yards, all as functions of a unit direction.
// Everything else (player, sheep, grass, props) asks this file where the ground is.
import * as THREE from 'three'
import { V3, clamp, lerp, smooth, noise3, rng, patch, U, GLSL_NOISE } from '../core/util.js'

export const R = 42
export const WATER = -0.42          // water level relative to R
const HOME = new V3(0, 1, 0)

// ---- river frame: the river is a wobbling "equator" around axis Q, so it always closes on itself
const HOME_LAT = 0.47
const Q = new V3(0, Math.sin(HOME_LAT), Math.cos(HOME_LAT))
const Ux = HOME.clone().addScaledVector(Q, -HOME.dot(Q)).normalize()
const Vx = new V3().crossVectors(Q, Ux).normalize()
const riverLat = (p) => 0.10 * Math.sin(2 * p + 0.5) + 0.065 * Math.sin(3 * p + 2.1) + 0.03 * Math.sin(5 * p) - 0.02
const riverDLat = (p) => 0.20 * Math.cos(2 * p + 0.5) + 0.195 * Math.cos(3 * p + 2.1) + 0.15 * Math.cos(5 * p)
const riverHalf = (p) => 1.75 + 0.4 * Math.sin(4 * p + 1)

export function fromLatPhi(lat, phi, out = new V3()) {
  const c = Math.cos(lat)
  return out.set(0, 0, 0).addScaledVector(Q, Math.sin(lat)).addScaledVector(Ux, c * Math.cos(phi)).addScaledVector(Vx, c * Math.sin(phi)).normalize()
}
export const riverPoint = (phi, side = 0) => {
  const lat = riverLat(phi), d = fromLatPhi(lat, phi)
  if (!side) return d
  const e = fromLatPhi(riverLat(phi + 0.01), phi + 0.01), t = e.sub(d).normalize(), n = new V3().crossVectors(d, t).normalize()
  return d.addScaledVector(n, side / R).normalize()
}
export const riverWidth = riverHalf

/** signed metres to the river bank: negative in the water */
export function riverSD(x, y, z) {
  const q = x * Q.x + y * Q.y + z * Q.z
  const lat = Math.asin(clamp(q, -1, 1))
  if (Math.abs(lat) > 0.75) return 9
  const phi = Math.atan2(x * Vx.x + y * Vx.y + z * Vx.z, x * Ux.x + y * Ux.y + z * Ux.z)
  const s = riverDLat(phi) / Math.cos(lat)
  return Math.abs(lat - riverLat(phi)) * R / Math.sqrt(1 + s * s) - riverHalf(phi)
}

// ---- helpers for laying things out in metres around a point
export function basisAt(d) {
  const ref = Math.abs(d.z) > 0.92 ? new V3(1, 0, 0) : new V3(0, 0, 1)
  const x = new V3().crossVectors(d, ref).normalize(), z = new V3().crossVectors(x, d).normalize()
  return { x, z }
}
export function offset(d, x, z, b = basisAt(d)) {
  const r = Math.hypot(x, z); if (r < 1e-6) return d.clone()
  const a = r / R
  return d.clone().multiplyScalar(Math.cos(a)).addScaledVector(b.x, Math.sin(a) * x / r).addScaledVector(b.z, Math.sin(a) * z / r).normalize()
}
export const arc = (a, b) => Math.acos(clamp(a.dot(b), -1, 1)) * R

// ---- places
export const REGIONS = [
  { id: 'home', name: 'Fleecewick', d: HOME.clone(), blurb: 'home sweet home' },
  { id: 'rise', name: 'Dandelion Rise', d: fromLatPhi(0.72, 1.75) },
  { id: 'clover', name: 'Clover Combe', d: fromLatPhi(0.66, -1.75) },
  { id: 'blossom', name: 'Blossom Hollow', d: fromLatPhi(-0.62, 0.35) },
  { id: 'moor', name: 'Drizzle Moor', d: fromLatPhi(-0.66, 2.35) },
  { id: 'star', name: 'Starfall Hill', d: fromLatPhi(-0.68, -1.75) },
]
const byId = Object.fromEntries(REGIONS.map(r => [r.id, r]))
export const regionAt = (d) => { let b = null, m = -9; for (const r of REGIONS) { const k = r.d.dot(d) + (r.id === 'home' ? -0.02 : 0); if (k > m) { m = k; b = r } } return b }

export const WINDMILL = offset(HOME, -13.5, 9.5)
// a = the home side of the river, b = the far side
function ends(phi, m) { const p = riverPoint(phi, m), q = riverPoint(phi, -m), f = p.dot(Q) > q.dot(Q); const a = f ? p : q, b = f ? q : p; a.straight = b.straight = true; return { a, b } }
export const BRIDGES = [0.12, 2.12, -1.95].map((phi, i) => {
  const c = riverPoint(phi), a = riverPoint(phi, 1), across = a.clone().sub(c).normalize()
  const half = riverHalf(phi) + 1.55
  return { phi, d: c, across, half, width: 1.05, rise: 0.62, kind: i, ...ends(phi, half + 0.7) }
})

// flat, dirt-floored spots: [direction, dirt radius, flat radius, height]
export const YARDS = [
  { d: HOME, r: 8.2, flat: 13, h: 0.35 },
  { d: WINDMILL, r: 2.9, flat: 5, h: 1.1 },
  { d: byId.star.d, r: 1.7, flat: 2.6, h: 3.6 },
  { d: byId.blossom.d, r: 2.1, flat: 4, h: 0.6 },
  { d: byId.moor.d, r: 1.6, flat: 3.5, h: 0.45 },
  { d: byId.rise.d, r: 1.4, flat: 2.6, h: 2.5 },
  { d: byId.clover.d, r: 1.6, flat: 3.5, h: 0.5 },
]

const HILLS = []
{
  const add = (d, rad, h) => HILLS.push({ d, rad, h })
  add(byId.star.d, 10, 3.6); add(byId.rise.d, 8.5, 2.4); add(offset(byId.rise.d, 11, 6), 6, 1.5)
  add(WINDMILL, 7.5, 1.0); add(offset(byId.clover.d, 9, -7), 6, 1.7); add(offset(byId.moor.d, -9, 8), 6.5, 1.5)
  add(offset(byId.blossom.d, -10, -6), 6.5, 1.6); add(offset(byId.star.d, 12, 9), 5, 1.4)
  add(fromLatPhi(1.25, 3.0), 8, 2.1); add(fromLatPhi(-1.35, 1.0), 8, 2.0); add(fromLatPhi(0.55, 2.9), 6, 1.4)
  add(fromLatPhi(-0.6, -2.9), 6.5, 1.8); add(fromLatPhi(-0.55, 1.3), 5.5, 1.3); add(fromLatPhi(0.75, -2.7), 6, 1.5)
}

// ---- stepping-stone paths (dense point samples)
export const PATHS = []
{
  const wob = (a, b, amp, seed) => {
    const L = arc(a, b), n = Math.max(4, Math.ceil(L / 0.25)), pts = []
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = Math.acos(clamp(a.dot(b), -1, 1)), s = Math.sin(w)
      const p = a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s).normalize()
      const side = new V3().crossVectors(a, b).normalize()
      const k = (noise3(t * L * 0.11, seed, 0.5) * 1.6 + Math.sin(t * Math.PI * 2 + seed) * 0.35) * amp * Math.sin(Math.PI * t)
      pts.push(p.addScaledVector(side, k / R).normalize())
    }
    return pts
  }
  const P = (id) => byId[id].d
  const [b0, b1, b2] = BRIDGES
  const link = (...pts) => { let o = []; for (let i = 0; i < pts.length - 1; i++) { const s = wob(pts[i], pts[i + 1], pts[i].straight && pts[i + 1].straight ? 0 : 2.6, i * 3.7 + PATHS.length * 9.1); o = o.concat(i ? s.slice(1) : s) } PATHS.push(o) }
  const bridge = (b) => [b.a, b.b]
  { const b = basisAt(WINDMILL), toH = HOME.clone().sub(WINDMILL), hx = toH.dot(b.x), hz = toH.dot(b.z), l = Math.hypot(hx, hz), f = (r, a) => offset(WINDMILL, r * (hx * Math.cos(a) - hz * Math.sin(a)) / l, r * (hz * Math.cos(a) + hx * Math.sin(a)) / l, b)
    const near = f(3.3, 0), side = arc(f(3.3, 1.5), P('rise')) < arc(f(3.3, -1.5), P('rise')) ? 1 : -1; link(HOME, near, f(3.3, 1.35 * side), P('rise')) }
  link(HOME, ...bridge(b0), P('blossom'))
  link(HOME, P('clover'))
  link(P('rise'), ...bridge(b1), P('moor'))
  link(P('clover'), ...bridge(b2), P('star'))
  link(P('blossom'), P('moor')); link(P('blossom'), P('star'))
}
const CELL = 2.4 / R, grid = new Map()
const key = (i, j, k) => (i + 64) * 16384 + (j + 64) * 128 + (k + 64)
for (const p of PATHS) for (const q of p) { const k = key(Math.floor(q.x / CELL), Math.floor(q.y / CELL), Math.floor(q.z / CELL)); (grid.get(k) || grid.set(k, []).get(k)).push(q) }
function pathDist(x, y, z) {
  const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = Math.floor(z / CELL); let m = 1
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const g = grid.get(key(i + a, j + b, k + c)); if (!g) continue
    for (const q of g) { const dx = q.x - x, dy = q.y - y, dz = q.z - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d }
  }
  return Math.min(2.4, Math.sqrt(m) * R)
}

const T = { h: 0, dirt: 0, river: 0 }
/** Full terrain sample. Returns a shared object: read it, don't keep it. */
export function terrain(x, y, z) {
  let h = noise3(x * 4 + 3, y * 4, z * 4) * 0.42 + noise3(x * 9, y * 9 + 5, z * 9) * 0.13 + 0.42
  for (const o of HILLS) { const c = x * o.d.x + y * o.d.y + z * o.d.z; if (c > 0.6) { const r = 2 * R * R * (1 - c) / (o.rad * o.rad); h += o.h * Math.exp(-r * 1.15) } }
  let dirt = 2.4
  for (const o of YARDS) {
    const c = x * o.d.x + y * o.d.y + z * o.d.z; if (c < 0.85) continue
    const r = Math.sqrt(Math.max(0, 2 * (1 - c))) * R
    h = lerp(o.h, h, smooth(o.r * 0.9, o.flat * 1.25, r))
    const wob = noise3(x * 11, y * 11, z * 11 + 9) * 1.5 * Math.min(1, o.r / 5)
    dirt = Math.min(dirt, r - o.r + wob)
  }
  const pd = pathDist(x, y, z)
  if (pd < 2.4) dirt = Math.min(dirt, pd - 0.86 + noise3(x * 26, y * 26, z * 26) * 0.2)
  const river = riverSD(x, y, z)
  if (river < 6) {
    h = lerp(0.12, h, smooth(0.2, 6, river))
    if (river < 0.7) h -= 1.75 * smooth(0.7, -1.5, river)
  }
  if (dirt < 0.35) h -= 0.075 * smooth(0.3, -0.12, dirt)
  T.h = h; T.dirt = dirt; T.river = river
  return T
}
export const heightAt = (d) => terrain(d.x, d.y, d.z).h
export function normalAt(d, e = 0.35 / R) {
  const b = basisAt(d), t = new V3(), h0 = heightAt(d)
  t.copy(d).addScaledVector(b.x, e).normalize(); const hx = heightAt(t)
  t.copy(d).addScaledVector(b.z, e).normalize(); const hz = heightAt(t)
  const s = 1 / (e * R)
  return d.clone().addScaledVector(b.x, -(hx - h0) * s).addScaledVector(b.z, -(hz - h0) * s).normalize()
}
/** height you can stand on, bridges included */
const _v = new V3()
export function bridgeAt(d, pad = 0) {
  for (const b of BRIDGES) {
    const c = d.dot(b.d); if (c < 0.985) continue
    _v.copy(d).addScaledVector(b.d, -c); const u = _v.dot(b.across) * R
    const side = _v.crossVectors(b.d, b.across).dot(d) * R
    if (Math.abs(u) < b.half + pad && Math.abs(side) < b.width + pad) return { b, u, side }
  }
  return null
}
export const bridgeHeight = (b, u) => 0.12 + b.rise * Math.cos(clamp(u / b.half, -1, 1) * Math.PI / 2) ** 0.85 + 0.1
export function standHeight(d) { const h = heightAt(d); const b = bridgeAt(d); return b ? Math.max(h, bridgeHeight(b.b, b.u)) : h }

/** Matrix that plants an object upright on the ground. yaw 0 faces the local +z basis. */
export function plant(d, yaw = 0, scale = 1, sink = 0, tilt = 0) {
  const up = tilt ? d.clone().lerp(normalAt(d), tilt).normalize() : d
  const b = basisAt(up), c = Math.cos(yaw), s = Math.sin(yaw)
  const z = b.z.clone().multiplyScalar(c).addScaledVector(b.x, s), x = new V3().crossVectors(up, z).normalize()
  const m = new THREE.Matrix4().makeBasis(x, up, z)
  if (scale !== 1) m.scale(new V3(scale, scale, scale))
  return m.setPosition(d.clone().multiplyScalar(R + heightAt(d) - sink))
}
/** yaw such that an object at d faces target */
export function yawTo(d, target) { const b = basisAt(d), t = target.clone().addScaledVector(d, -target.dot(d)); return Math.atan2(t.dot(b.x), t.dot(b.z)) }

// solid things the player and sheep bump into: {d, r}
export const SOLIDS = []
export const addSolid = (d, r) => SOLIDS.push({ d: d.clone().normalize(), r })
/** pushes a unit direction out of solids and water; returns true when something was hit */
const _p = new V3()
export function resolve(d, rad, water = true) {
  let hit = false
  for (const s of SOLIDS) {
    const c = d.dot(s.d); if (c < 0.97) continue
    const m = s.r + rad, dist = Math.sqrt(Math.max(1e-9, 2 * (1 - c))) * R
    if (dist < m) { _p.copy(d).addScaledVector(s.d, -c).normalize(); d.copy(s.d).addScaledVector(_p, m / R).normalize(); hit = true }
  }
  if (water) {
    const br = bridgeAt(d, -0.02)
    const sd = riverSD(d.x, d.y, d.z)
    if (br) { // stay between the rails while over water
      const lim = br.b.width - rad * 0.55
      if (sd < 0.6 && Math.abs(br.side) > lim) { _p.crossVectors(br.b.d, br.b.across); d.addScaledVector(_p, (Math.sign(br.side) * lim - br.side) / R).normalize(); hit = true }
    } else if (sd < 0.35) {
      const e = 0.2 / R, b = basisAt(d)
      _p.copy(d).addScaledVector(b.x, e); const gx = riverSD(_p.x, _p.y, _p.z) - sd
      _p.copy(d).addScaledVector(b.z, e); const gz = riverSD(_p.x, _p.y, _p.z) - sd
      const l = Math.hypot(gx, gz) || 1
      d.addScaledVector(b.x, gx / l * (0.35 - sd) / R).addScaledVector(b.z, gz / l * (0.35 - sd) / R).normalize(); hit = true
    }
  }
  return hit
}

// ---- cube-map bake so shaders see the same ground as the code above
export const FACE_GLSL = /* glsl */`
vec3 faceDir(int f, vec2 c){ // c in -1..1, WebGL cube face orientation
  if(f==0) return normalize(vec3(1.,-c.y,-c.x)); if(f==1) return normalize(vec3(-1.,-c.y,c.x));
  if(f==2) return normalize(vec3(c.x,1.,c.y));   if(f==3) return normalize(vec3(c.x,-1.,-c.y));
  if(f==4) return normalize(vec3(c.x,-c.y,1.));  return normalize(vec3(-c.x,-c.y,-1.)); }
`
export function faceDir(f, u, v, o) {
  if (f === 0) o.set(1, -v, -u); else if (f === 1) o.set(-1, -v, u); else if (f === 2) o.set(u, 1, v)
  else if (f === 3) o.set(u, -1, -v); else if (f === 4) o.set(u, -v, 1); else o.set(-u, -v, -1)
  return o.normalize()
}
export function dirToFace(d) {
  const ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z)
  if (ax >= ay && ax >= az) return d.x > 0 ? [0, -d.z / ax, -d.y / ax] : [1, d.z / ax, -d.y / ax]
  if (ay >= az) return d.y > 0 ? [2, d.x / ay, d.z / ay] : [3, d.x / ay, -d.z / ay]
  return d.z > 0 ? [4, d.x / az, -d.y / az] : [5, -d.x / az, -d.y / az]
}

export const GRAZE = 160
export const terrainTex = { map: { value: null }, graze: { value: null } }
let grazeData = []
export async function bakeTerrain(progress, N = 384) {
  const d = new V3(), faces = []
  for (let f = 0; f < 6; f++) {
    const a = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      faceDir(f, (i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1, d)
      const t = terrain(d.x, d.y, d.z), k = (j * N + i) * 4
      a[k] = H(t.h); a[k + 1] = H(t.dirt); a[k + 2] = H(t.river); a[k + 3] = H(1)
    }
    faces.push(new THREE.DataTexture(a, N, N, THREE.RGBAFormat, THREE.HalfFloatType))
    await progress?.((f + 1) / 6)
  }
  const mk = (imgs, fmt, type) => { const c = new THREE.CubeTexture(imgs); c.format = fmt; c.type = type; c.minFilter = c.magFilter = THREE.LinearFilter; c.generateMipmaps = false; c.flipY = false; c.unpackAlignment = 1; c.needsUpdate = true; return c }
  terrainTex.map.value = mk(faces, THREE.RGBAFormat, THREE.HalfFloatType)
  grazeData = [...Array(6)].map(() => new Uint8Array(GRAZE * GRAZE).fill(255))
  terrainTex.graze.value = mk(grazeData.map(g => new THREE.DataTexture(g, GRAZE, GRAZE, THREE.RedFormat, THREE.UnsignedByteType)), THREE.RedFormat, THREE.UnsignedByteType)
}
/** Paint grass growth (0 eaten .. 1 lush) in a soft disc */
export function paintGrass(d, radius, target, rate) {
  const [f, u, v] = dirToFace(d), G = GRAZE, px = (u + 1) / 2 * G, py = (v + 1) / 2 * G, rp = Math.ceil(radius / R * G / 2 * 1.3) + 1
  const q = new V3(), g = grazeData[f]; if (!g) return
  for (let j = Math.max(0, Math.floor(py - rp)); j <= Math.min(G - 1, py + rp); j++) for (let i = Math.max(0, Math.floor(px - rp)); i <= Math.min(G - 1, px + rp); i++) {
    const w = 1 - arc(faceDir(f, (i + .5) / G * 2 - 1, (j + .5) / G * 2 - 1, q), d) / radius
    if (w > 0) { const k = j * G + i; g[k] = Math.round(lerp(g[k], target * 255, Math.min(1, rate * Math.min(1, w * 2)))) }
  }
  terrainTex.graze.value.needsUpdate = true
}
export function grassAt(d) { const [f, u, v] = dirToFace(d), G = GRAZE; return (grazeData[f]?.[Math.min(G - 1, Math.floor((v + 1) / 2 * G)) * G + Math.min(G - 1, Math.floor((u + 1) / 2 * G))] ?? 255) / 255 }
export function regrow(n = 1) { let any = false; for (const g of grazeData) for (let i = 0; i < g.length; i++) if (g[i] < 255) { g[i] = Math.min(255, g[i] + n); any = true } if (any) terrainTex.graze.value.needsUpdate = true }

/** Colours shared by the ground and the blades growing out of it, so they blend */
export const GRASS_COLOR = /* glsl */`
vec3 grassTone(vec3 d, float graze){
  float big=vnoise(d*7.+4.), mid=vnoise(d*19.), sm=vnoise(d*70.);
  vec3 deep=vec3(.035,.215,.036), fresh=vec3(.105,.345,.045), sunny=vec3(.25,.44,.070);
  vec3 c=mix(deep,fresh,smoothstep(.22,.55,big+(mid-.5)*.35));
  c=mix(c,sunny,smoothstep(.5,.85,big*.75+mid*.35)*.8);
  c*=.88+.24*sm;
  return mix(mix(c,vec3(.30,.44,.07),.55),c,smoothstep(.1,.8,graze));
}`

export function buildTerrainMesh(N = 176) {
  const group = new THREE.Group(); group.name = 'terrain'
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.25 }), {
    key: 'terrain', uniforms: { uMap: terrainTex.map, uGraze: terrainTex.graze, ...U },
    pars: 'varying vec3 vDir; varying vec3 vUpV;', begin: 'vDir=normalize(position); vUpV=normalize(normalMatrix*vDir);',
    fpars: `varying vec3 vDir; varying vec3 vUpV; uniform samplerCube uMap,uGraze; uniform float uTime; ${GLSL_NOISE} ${GRASS_COLOR}
      float gH;
      vec2 cell(vec3 p){ vec3 i=floor(p-.5); float m=9.,id=0.; for(int k=0;k<8;k++){ vec3 g=i+vec3(k&1,(k>>1)&1,(k>>2)&1); vec4 r=texelFetch(uVN,ivec3(g)&63,0); float l=length(p-g-.25-r.xyz*.5); if(l<m){m=l;id=r.w;} } return vec2(m,id); }`,
    color: /* glsl */`
      vec3 D=normalize(vDir); vec4 M=textureLod(uMap,D,0.); float gz=textureLod(uGraze,D,0.).r;
      float px=length(fwidth(D)); float f1=1.-smoothstep(.15,.6,px*1500.), f2=1.-smoothstep(.15,.6,px*4600.); // drop grain before it can shimmer
      float edge=(vnoise(D*210.)-.5)*.22+(vnoise(D*620.)-.5)*.10+(vnoise(D*1500.)-.5)*.05*f1;
      float dirt=1.-smoothstep(-.03,.04,M.g+edge); float bank=1.-smoothstep(.16,.36,M.b+edge*1.3);
      vec3 g=grassTone(D,gz)*mix(.95,.52,gz)*(.72+.56*mix(.5,vnoise(D*1500.),f1));
      float ht=0.; vec3 e=vec3(0.), mud=vec3(0.);
      if(dirt+bank>.004){
        float n1=fbm(D*26.), n2=fbm(D*110.), n3=vnoise(D*640.), n4=mix(.5,vnoise(D*1500.),f1), n5=mix(.5,vnoise(D*4600.),f2);
        // packed earth: warm clay, damp blotches, crumbs, then pebbles of three sizes with lit tops
        e=mix(vec3(.155,.060,.022),vec3(.42,.215,.088),smoothstep(.27,.68,n1*.55+n2*.5));
        e=mix(e,vec3(.115,.045,.018),smoothstep(.55,.68,fbm(D*52.+9.))*.6); e*=.62+.26*n3+.30*n4+.26*n5;
        e=mix(e,vec3(.55,.33,.16),smoothstep(.70,.88,n4*.6+n5*.4)*.55);
        ht=n2*.5+n3*.30+n4*.22+n5*.10;
        vec2 c1=cell(D*200.), c2=cell(D*470.); vec2 c3=f1>.02?cell(D*1250.):vec2(9.,0.); float in1=step(M.g,-.02);
        float r1=.20+.16*fract(c1.y*37.), r2=.18+.17*fract(c2.y*53.), r3=.2+.15*fract(c3.y*71.);
        float p1=step(.92,c1.y)*smoothstep(r1,r1-.05,c1.x)*in1, p2=step(.86,c2.y)*smoothstep(r2,r2-.08,c2.x)*in1, p3=step(.80,c3.y)*smoothstep(r3,r3-.12,c3.x)*in1*f1;
        vec3 pc=mix(vec3(.40,.34,.28),vec3(.74,.70,.63),fract(c1.y*91.+c2.y*47.+c3.y*13.))*(.80+.3*n5);
        e*=1.-.35*(step(.92,c1.y)*smoothstep(r1+.12,r1,c1.x)+step(.86,c2.y)*smoothstep(r2+.14,r2,c2.x))*in1;
        e=mix(e,pc,max(p1,max(p2,p3*.9))); ht+=p1*(1.-c1.x*c1.x/(r1*r1))*.9+p2*(1.-c2.x*c2.x/(r2*r2))*.45+p3*.12;
        mud=mix(vec3(.15,.095,.05),vec3(.38,.30,.19),n2)*(.70+.35*n3+.25*n4); mud=mix(mud,vec3(.08,.15,.13),smoothstep(-.1,-1.1,M.b)); }
      vec3 col=mix(g,e,dirt); col=mix(col,mud,bank);
      col*=1.-.38*smoothstep(.02,-.10,M.g+edge)*smoothstep(-.42,-.10,M.g+edge); // shade under the grass lip
      diffuseColor.rgb=col; gH=ht*max(dirt,bank)+(1.-max(dirt,bank))*.12*vnoise(D*640.);`,
    // bump from the height we just built
    fnormal: `{ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float hx=dFdx(gH),hy=dFdy(gH); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 gr=sign(dt)*(hx*r1+hy*r2); normal=normalize(abs(dt)*normal-gr*.028); }`,
  })
  const pos = new V3(), M = N + 1
  // heights with a one-cell apron would be tidier, but analytic normals keep face seams invisible
  for (let f = 0; f < 6; f++) {
    const P = new Float32Array(M * M * 3), Nn = new Float32Array(M * M * 3), idx = []
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const k = (j * M + i) * 3, w = (t) => Math.tan((t / N * 2 - 1) * Math.PI / 4)
      faceDir(f, w(i), w(j), pos); const n = normalAt(pos), h = R + heightAt(pos)
      P[k] = pos.x * h; P[k + 1] = pos.y * h; P[k + 2] = pos.z * h; Nn[k] = n.x; Nn[k + 1] = n.y; Nn[k + 2] = n.z
      if (i < N && j < N) { const a = j * M + i; idx.push(a, a + M, a + 1, a + 1, a + M, a + M + 1) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setIndex(idx)
    // make sure triangles face outward
    const a = new V3().fromArray(P, idx[0] * 3), b = new V3().fromArray(P, idx[1] * 3), c = new V3().fromArray(P, idx[2] * 3)
    if (b.sub(a).cross(c.sub(a)).dot(a) < 0) { const x = g.index.array; for (let q = 0; q < x.length; q += 3) { const t = x[q]; x[q] = x[q + 1]; x[q + 1] = t } }
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.renderOrder = .3; group.add(m)
  }
  return group
}
