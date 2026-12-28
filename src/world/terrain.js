// The little planet: height, river, paths and yards, all as functions of a unit direction.
// Everything else (player, sheep, grass, props) asks this file where the ground is.
import * as THREE from 'three'
import { V3, clamp, lerp, smooth, noise3, rng, patch, U, GLSL_NOISE, glsl } from '../core/util.js'

export const R = 54
export const WATER = -0.42          // water level relative to R
const HOME = new V3(0, 1, 0)

// ---- river frame: the river is a wobbling "equator" around axis Q, so it always closes on itself
const HOME_LAT = 0.41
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
/** six landmarks shape the hills and paths, but the world reads as three regions: meadow, blossom, ridge */
export const PLACES = [
  { id: 'home', in: 'home', d: HOME.clone() },
  { id: 'rise', in: 'home', d: fromLatPhi(0.72, 1.75) },
  { id: 'clover', in: 'home', d: fromLatPhi(0.66, -1.75) },
  { id: 'blossom', in: 'blossom', d: fromLatPhi(-0.62, 0.35) },
  { id: 'moor', in: 'ridge', d: fromLatPhi(-0.66, 2.35) },
  { id: 'star', in: 'ridge', d: fromLatPhi(-0.68, -1.75) },
]
const byId = Object.fromEntries(PLACES.map(r => [r.id, r]))
export const REGIONS = [{ id: 'home', name: 'Home Meadow', d: HOME.clone() }, { id: 'blossom', name: 'Blossom Hollow', d: byId.blossom.d }, { id: 'ridge', name: 'Starfall Ridge', d: byId.star.d }]
const regionOf = Object.fromEntries(PLACES.map(p => [p.id, REGIONS.find(r => r.id === p.in)]))
export const regionAt = (d) => { let b = 'home', m = -9; const w = noise3(d.x * 3.2, d.y * 3.2, d.z * 3.2) * .05; for (const r of PLACES) { const k = r.d.dot(d) + (r.in === 'home' ? w : -w); if (k > m) { m = k; b = r.id } } return regionOf[b] }

export const WINDMILL = offset(HOME, -16.5, 8.5)
// the fenced meadow by the house: centre, radius, and where its gate stands
export const PASTURE = { d: offset(HOME, .6, 13.6), r: 6.2 }
export const DOOR_BARN = offset(HOME, 4.75, -4.7)
// a = the home side of the river, b = the far side
function ends(phi, m) { const p = riverPoint(phi, m), q = riverPoint(phi, -m), f = p.dot(Q) > q.dot(Q); const a = f ? p : q, b = f ? q : p; a.straight = b.straight = true; return { a, b } }
export const BRIDGES = [0.12, 2.12, -1.95].map((phi, i) => {
  const c = riverPoint(phi), a = riverPoint(phi, 1), across = a.clone().sub(c).normalize()
  const half = riverHalf(phi) + 1.55
  return { phi, d: c, across, half, width: 1.05, rise: 0.62, kind: i, ...ends(phi, half + 0.7) }
})

// flat, dirt-floored spots: [direction, dirt radius, flat radius, height]
export const YARDS = [
  { d: offset(HOME, .3, -.4), r: 1.9, flat: 15, h: 0.35 },
  { d: PASTURE.d, r: -3, flat: 8, h: 0.35 },
  { d: offset(HOME, 5.4, 4.6), r: 1.7, flat: 2, h: 0.35 },
  { d: WINDMILL, r: 2.3, flat: 5.5, h: 1.1 },
  { d: byId.star.d, r: 1.7, flat: 2.6, h: 3.6 },
  { d: byId.blossom.d, r: 2.1, flat: 4, h: 0.6 },
  { d: byId.moor.d, r: -3, flat: 3.5, h: 0.45 },
  { d: byId.rise.d, r: -3, flat: 2.6, h: 2.5 },
  { d: byId.clover.d, r: -3, flat: 3.5, h: 0.5 },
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
    const near = f(3.6, 0), side = arc(f(4, 1.5), P('rise')) < arc(f(4, -1.5), P('rise')) ? 1 : -1; link(HOME, near, f(4, 1.35 * side), P('rise')) }
  // short garden paths around the house
  const lane = (x, z) => PATHS.push(wob(HOME, offset(HOME, x, z), .5, x + z)); lane(4.75, -4.7); lane(-4.4, -2.9); lane(1.2, -5.2); lane(.35, 7.2); lane(4.4, 3.8); lane(-6.2, 2.2)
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
    const wob = noise3(x * 14, y * 14, z * 14 + 9) * 1.3 * Math.min(1, Math.abs(o.r) / 3)
    dirt = Math.min(dirt, r - o.r + wob)
  }
  const pd = pathDist(x, y, z)
  if (pd < 2.4) dirt = Math.min(dirt, pd - 0.70 + noise3(x * 26, y * 26, z * 26) * 0.24)
  const river = riverSD(x, y, z)
  if (river < 6) {
    h = lerp(0.12, h, smooth(0.2, 6, river))
    if (river < 1.1) h -= 1.75 * smooth(1.1, -1.6, river)
  }
  if (dirt < 0.6) h -= 0.05 * smooth(0.6, -0.35, dirt)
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
    const c = d.dot(b.d); if (c < 0.99) continue
    _v.copy(d).addScaledVector(b.d, -c); const u = _v.dot(b.across) * R
    const side = _v.crossVectors(b.d, b.across).dot(d) * R
    if (Math.abs(u) < b.half + pad && Math.abs(side) < b.width + pad) return { b, u, side }
  }
  return null
}
export const bridgeHeight = (b, u) => 0.12 + b.rise * Math.cos(clamp(u / b.half, -1, 1) * Math.PI / 2) ** 0.85 + 0.1
/** flat floors inside buildings: {d, m (matrix), hw, hd or r, y} in the building's own metres */
export const FLOORS = []
export const addFloor = (m, o) => { const c = new V3().setFromMatrixPosition(m); FLOORS.push({ ...o, m, inv: m.clone().invert(), len: c.length(), d: c.clone().normalize() }) }
export function floorAt(d) { for (const f of FLOORS) { if (d.dot(f.d) < .985) continue; _v.copy(d).multiplyScalar(f.len).applyMatrix4(f.inv); if (f.r ? Math.hypot(_v.x, _v.z) < f.r : Math.abs(_v.x - (f.x || 0)) < f.hw && Math.abs(_v.z - (f.z || 0)) < f.hd) { _v.y = f.y; return _v.applyMatrix4(f.m).length() - R } } return null }
export function standHeight(d) { const h = heightAt(d), b = bridgeAt(d), f = floorAt(d); return Math.max(h, b ? bridgeHeight(b.b, b.u) : -9, f ?? -9) }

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
/** straight walls, fence runs and doors: boxes in a building's own frame. Flip .on to open one */
export const WALLS = []
export function addWall(m, x, z, hw, hd) { const c = new V3(x, 0, z).applyMatrix4(m), w = { m, inv: m.clone().invert(), len: new V3().setFromMatrixPosition(m).length(), d: c.normalize(), x, z, hw, hd, reach: Math.cos((Math.hypot(hw, hd) * 1.5 + 1.5) / R), on: true }; WALLS.push(w); return w }
/** round towers with a doorway on their +z side */
export const RINGS = []
export function addRing(m, ri, ro, gap) { const c = new V3().setFromMatrixPosition(m), w = { m, inv: m.clone().invert(), len: c.length(), d: c.clone().normalize(), ri, ro, gap, open: false }; RINGS.push(w); return w }
/** pushes a unit direction out of solids and water; returns true when something was hit */
const _p = new V3()
export function resolve(d, rad, water = true) {
  let hit = false
  for (const s of SOLIDS) {
    const c = d.dot(s.d); if (c < 0.97) continue
    const m = s.r + rad, dist = Math.sqrt(Math.max(1e-9, 2 * (1 - c))) * R
    if (dist < m) { _p.copy(d).addScaledVector(s.d, -c).normalize(); d.copy(s.d).addScaledVector(_p, m / R).normalize(); hit = true }
  }
  for (const w of WALLS) { if (!w.on || d.dot(w.d) < w.reach) continue; _p.copy(d).multiplyScalar(w.len).applyMatrix4(w.inv); const dx = _p.x - w.x, dz = _p.z - w.z, px = w.hw + rad - Math.abs(dx), pz = w.hd + rad - Math.abs(dz)
    if (px > 0 && pz > 0) { if (px < pz) _p.x += px * Math.sign(dx || 1); else _p.z += pz * Math.sign(dz || 1); d.copy(_p.applyMatrix4(w.m)).normalize(); hit = true } }
  for (const w of RINGS) { if (d.dot(w.d) < .99) continue; _p.copy(d).multiplyScalar(w.len).applyMatrix4(w.inv); const r = Math.hypot(_p.x, _p.z); if (r < w.ri - rad || r > w.ro + rad) continue
    if (w.open && _p.z > 0 && Math.abs(_p.x) < w.gap) { const lim = w.gap - rad; if (Math.abs(_p.x) > lim) { _p.x = lim * Math.sign(_p.x); d.copy(_p.applyMatrix4(w.m)).normalize(); hit = true } continue }
    const to = r < (w.ri + w.ro) / 2 ? w.ri - rad : w.ro + rad; _p.x *= to / r; _p.z *= to / r; d.copy(_p.applyMatrix4(w.m)).normalize(); hit = true }
  if (water) {
    const br = bridgeAt(d, -0.02)
    const sd = riverSD(d.x, d.y, d.z)
    if (br && !(water === 'wade' && d.under)) { // stay between the rails while over water
      const lim = br.b.width - rad * 0.55
      if (sd < 0.6 && Math.abs(br.side) > lim) { _p.crossVectors(br.b.d, br.b.across); d.addScaledVector(_p, (Math.sign(br.side) * lim - br.side) / R).normalize(); hit = true }
    } else if (sd < 0.35 && water !== 'wade') {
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

export const GRAZE = 208
export const terrainTex = { map: { value: null }, graze: { value: null } }
let grazeData = []
export async function bakeTerrain(progress, N = 416) {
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
uniform float uNight;
vec3 grassTone(vec3 d, float graze){ // broad, brushy patches of three meadow greens
  float big=vnoise(d*8.+4.), mid=vnoise(d*23.), br=vnoise(d*vec3(90.,60.,90.));
  vec3 deep=${glsl('#86b82c')}, fresh=${glsl('#b2d836')}, sunny=${glsl('#e2ea4e')};
  vec3 c=mix(deep,fresh,smoothstep(.25,.58,big+(mid-.5)*.4)); c=mix(c,sunny,smoothstep(.50,.86,big*.7+mid*.42)*.85); c*=.94+.12*br;
  c=mix(mix(c,${glsl('#ddcf7e')},.6),c,smoothstep(.05,.75,graze)); return mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.42,.92,.86),uNight*.62); // moonlit teal
}`

export function buildTerrainMesh(N = 200) {
  const group = new THREE.Group(); group.name = 'terrain'
  const mat = patch(new THREE.MeshLambertMaterial(), {
    key: 'terrain', uniforms: { uMap: terrainTex.map, uGraze: terrainTex.graze, ...U }, pars: 'varying vec3 vDir;', begin: 'vDir=normalize(position);',
    fpars: `varying vec3 vDir; uniform samplerCube uMap,uGraze; ${GLSL_NOISE} ${GRASS_COLOR}`,
    color: /* glsl */`
      vec3 D=normalize(vDir); vec4 M=textureLod(uMap,D,0.); float gz=textureLod(uGraze,D,0.).r;
      // dabs of paint, not a hard line, where meadow turns to path or shore
      float dab=(vnoise(D*150.)-.5)*.55+(vnoise(D*390.)-.5)*.35+(vnoise(D*900.)-.5)*.16;
      float dirt=smoothstep(.34,-.30,M.g+dab*.75), bank=smoothstep(1.05,.05,M.b+dab*.9);
      vec3 g=grassTone(D,gz)*mix(1.,.90,gz);
      float n1=vnoise(D*30.)*.6+vnoise(D*88.)*.4, n2=vnoise(D*vec3(260.,170.,260.));
      vec3 e=mix(${glsl('#c08d4a')},${glsl('#e2b864')},smoothstep(.28,.70,n1)); e=mix(e,${glsl('#f0d087')},smoothstep(.62,.84,n2)*.45); e=mix(e,${glsl('#a87640')},smoothstep(.36,.16,n2)*.35);
      vec3 sand=mix(${glsl('#cdb98a')},${glsl('#ecdcb2')},smoothstep(.3,.7,n1*.6+n2*.4)); sand=mix(sand,${glsl('#7fb3a2')},smoothstep(-.1,-1.2,M.b)*.8);
      vec3 col=mix(g,e,dirt); col=mix(col,sand,bank); diffuseColor.rgb=col;` })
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
