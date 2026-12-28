// Trees, bushes, flowers, stepping stones, boulders, reeds: everything scattered over the planet
import * as THREE from 'three'
import { V3, rng, patch, U, GLSL_NOISE, noise3, clamp, lerp } from '../core/util.js'
import { R, WATER, terrain, terrainTex, plant, PATHS, YARDS, REGIONS, WINDMILL, PASTURE, BRIDGES, offset, arc, addSolid, basisAt, normalAt, riverPoint, riverWidth, bridgeAt, heightAt, regionAt } from './terrain.js'
import { Kit, MATS, mergeGeometries } from './kit.js'

/** InstancedMesh that only submits what is on this side of the planet */
export class Scatter {
  constructor(geo, mat, list, { shadow = false, range = 32, from = 0 } = {}) { this.near = from ? Math.cos(from / R) : 2;
    this.list = list; this.range = Math.cos(range / R)
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false
    if (list[0]?.c) list.forEach((e, i) => m.setColorAt(i, e.c)); this.update(new V3(0, 1, 0))
  }
  update(up, all) { let n = 0; const m = this.mesh, lim = all ? (this.hi ? 2 : -.15) : this.range, near = all ? 2 : this.near
    for (const e of this.list) { const k = e.d.dot(up); if (k <= lim || k > near) continue; m.setMatrixAt(n, e.m); if (e.c) m.setColorAt(n, e.c); n++ }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = n > 0 }
}

const leafMat = (key, sway, glow) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  key: 'leaf' + key, uniforms: U, pars: 'uniform float uTime,uWind; attribute float sway; varying float vS; varying vec3 vL;',
  begin: `vS=sway; vL=position; { vec4 o=vec4(0.,0.,0.,1.);
    #ifdef USE_INSTANCING
      o=instanceMatrix*o;
    #endif
    float ph=dot(o.xyz,vec3(.7,.9,.5)); float a=sin(uTime*1.25+ph)*.6+sin(uTime*2.3+ph*1.7)*.3; float f=sin(uTime*5.+position.x*9.+position.y*7.+ph)*.35;
    transformed+=vec3(a+f*.35,f*.2,a*.6-f*.3)*sway*${sway.toFixed(3)}*uWind; }`,
  color: `gH=0.; if(vS<.01){ float fw=length(fwidth(vL)); float f1=1.-smoothstep(.2,.7,fw*70.); float w=vnoise(vL*vec3(4.,1.5,4.))*2.; float cr=vnoise(vec3(vL.x*17.+w,vL.y*2.6,vL.z*17.+w)), fi=mix(.5,vnoise(vec3(vL.x*62.,vL.y*8.,vL.z*62.)),f1); diffuseColor.rgb*=.90+.14*smoothstep(.40,.62,cr); gH=0.; }`,
  fnormal: 'normal=normalize(vNormal);', fpars: `uniform vec3 uSunCol,uSunDir; varying float vS; varying vec3 vL; float gH; ${GLSL_NOISE}`, end: `if(vS>.01){ vec3 sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float back=pow(max(dot(normalize(vViewPosition),-sv),0.),3.); outgoingLight+=diffuseColor.rgb*uSunCol*(${(glow*.6).toFixed(2)}+back*.26)*mix(vec3(1.),vec3(1.12,1.05,.7),back); }` })
export const LEAF = leafMat('tree', 0.075, 0.09), PETAL = leafMat('flower', 0.05, 0.10)

const colorAttr = (g, fn) => { const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i), i); a.set([c.r, c.g, c.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const swayAttr = (g, fn) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = fn(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('sway', new THREE.BufferAttribute(a, 1)); return g }

/** fluffy leaf-card crown on a set of blobs: [x,y,z,r] */
export function crown(blobs, n, size, pal, r, lite = false) {
  const P = [], N = [], C = [], S = [], c = new THREE.Color(), dark = new THREE.Color(pal[0]), mid = new THREE.Color(pal[1]), hi = new THREE.Color(pal[2])
  const tot = blobs.reduce((s, b) => s + b[3] ** 2, 0), cy = blobs.reduce((s, b) => s + b[1] * b[3], 0) / blobs.reduce((s, b) => s + b[3], 0), ctr = new V3(0, cy, 0)
  const y0 = Math.min(...blobs.map(b => b[1] - b[3])), y1 = Math.max(...blobs.map(b => b[1] + b[3]))
  const d = new V3(), p = new V3(), a = new V3(), b2 = new V3(), nn = new V3(), q = new V3()
  for (const b of blobs) {
    const cnt = Math.round(n * b[3] ** 2 / tot)
    for (let i = 0; i < cnt; i++) {
      const u = (i + .5) / cnt * 2 - 1, th = i * 2.399963 + r() * .5, s = Math.sqrt(1 - u * u); d.set(s * Math.cos(th), u, s * Math.sin(th))
      const k = b[3] * (0.90 + r() * .2); p.set(b[0], b[1], b[2]).addScaledVector(d, k)
      if (blobs.some(o => o !== b && p.distanceToSquared(q.set(o[0], o[1], o[2])) < (o[3] * .82) ** 2)) continue
      nn.copy(p).sub(ctr).normalize().multiplyScalar(.9).add(d).normalize()
      a.set(r() - .5, r() - .5, r() - .5).cross(d).normalize(); b2.crossVectors(d, a).normalize().addScaledVector(d, r() * .9 - .1).normalize()
      const sz = size * (.75 + r() * .6), t = clamp((p.y - y0) / (y1 - y0)); c.copy(dark).lerp(mid, clamp(t * 1.35 + d.y * .3 + .05)).lerp(hi, clamp(t * 1.1 + d.y * .55 - .66 + (r() - .5) * .16)).multiplyScalar((.965 + r() * .07) * (.84 + .16 * clamp(d.y * .8 + .75)))
      // a cupped oval leaf: base, two pairs of sides, tip
      const cup = .16 * sz, v = [[0, -.52, 0], [-.46, -.22, .6], [.46, -.22, .6], [-.44, .30, .6], [.44, .30, .6], [0, .60, 0]].map(([x, y, h]) => p.clone().addScaledVector(a, x * sz).addScaledVector(b2, y * sz).addScaledVector(d, h * cup))
      const tipc = c.clone().multiplyScalar(1.03), bc = c.clone().multiplyScalar(.95), cs = [bc, c, c, c, c, tipc]
      for (const k of lite ? [0, 2, 1, 1, 2, 5] : [0, 2, 1, 1, 2, 3, 3, 2, 4, 3, 4, 5]) { const o = v[k], q2 = cs[k]; P.push(o.x, o.y, o.z); N.push(nn.x, nn.y, nn.z); C.push(q2.r, q2.g, q2.b); S.push(1) }
    }
    // dark heart so you can't see straight through
    const g = new THREE.IcosahedronGeometry(b[3] * .87, 2), gp = g.attributes.position, gn = g.attributes.normal
    for (let i = 0; i < gp.count; i++) { P.push(gp.getX(i) + b[0], gp.getY(i) + b[1], gp.getZ(i) + b[2]); N.push(gn.getX(i), gn.getY(i), gn.getZ(i)); c.copy(dark).lerp(mid, .25); C.push(c.r, c.g, c.b); S.push(.6) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(S, 1)); return g
}
const GREEN = ['#4d8f5c', '#7fb863', '#bcd57a'], PINK = ['#c4809c', '#eeb2c2', '#ffe6e2'], DEEP = ['#41805f', '#659f6c', '#9fc67d'], LILAC = ['#8577b4', '#b8a6db', '#ebdff6']

function trunk(pts, r0, r1, col, thick = true) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), nu = thick ? 18 : 8, nv = thick ? 20 : 9, g = new THREE.TubeGeometry(cv, nu, 1, nv), p = g.attributes.position, uv = g.attributes.uv, c = new V3(), D = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) { const t = uv.getX(i); cv.getPointAt(clamp(t), c); const low = Math.max(0, .22 - t) / .22, a = uv.getY(i) * 6.2831853, ridge = Math.sin(a * 5 + Math.sin(t * 6) * 1.2), k = lerp(r0, r1, t ** .8) * (1 + 1.15 * low * low) * (1 + (thick ? .055 : .02) * ridge + .16 * low * Math.sin(a * 3 + 1)); D[i] = .72 + .28 * clamp(ridge * .6 + .6); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k) }
  g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i <= nu; i++) { const q = i * (nv + 1), e = q + nv, x = n.getX(q) + n.getX(e), y = n.getY(q) + n.getY(e), z = n.getZ(q) + n.getZ(e), l = Math.hypot(x, y, z); n.setXYZ(q, x / l, y / l, z / l); n.setXYZ(e, x / l, y / l, z / l) } } // close the seam
  swayAttr(g, () => 0); const a = new THREE.Color(col); colorAttr(g, (c, x, y, z, i) => c.copy(a).multiplyScalar(D[i] * (.86 + noise3(x * 5, y * 2, z * 5) * .25))); g.deleteAttribute('uv'); return g.toNonIndexed()
}
export function treeGeo(seed, pal, big = 1, lite = false) {
  const r = rng(seed), H = 1.9 * big, lx = (r() - .5) * .7, lz = (r() - .5) * .5
  const blobs = [[lx, H + .95, lz, 1.02]]; const n = 6; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), q = .72 + r() * .28; blobs.push([lx + Math.cos(a) * q, H + .55 + r() * .65, lz + Math.sin(a) * q, .58 + r() * .22]) } blobs.push([lx + .1, H + 1.65, lz - .1, .66])
  const parts = [trunk([[0, -.25, 0], [lx * .1, H * .35, lz * .1], [lx * .7, H * .75, lz * .6], [lx, H + .5, lz]], .19 * big, .10, '#a98262')]
  for (let i = 0; i < 3; i++) { const b = blobs[1 + i * 2]; parts.push(trunk([[lx * .5, H * .62, lz * .4], [(lx + b[0]) / 2, H * .85, (lz + b[2]) / 2], [b[0], b[1], b[2]]], .085, .04, '#a07a5b', !lite)) }
  parts.push(lite ? crown(blobs, 1900, .27, pal, r, true) : crown(blobs, 7200, .150, pal, r)); return mergeGeometries(parts)
}
const bushGeo = (seed, pal, lite) => { const r = rng(seed), b = [[0, .42, 0, .55]]; for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(); b.push([Math.cos(a) * .45, .28 + r() * .15, Math.sin(a) * .45, .34 + r() * .1]) } return lite ? crown(b, 900, .17, pal, r, true) : crown(b, 3200, .092, pal, r) }

// flowers ------------------------------------------------------------
function flower({ petals, len, wid, cup, col, col2, eye, eyeR, h, rows = 1 }) {
  const P = [], C = [], c1 = new THREE.Color(col), c2 = new THREE.Color(col2 || col), green = new THREE.Color('#7bab5e'), ce = new THREE.Color(eye)
  const tri = (a, b, c, ca, cb, cc) => { P.push(...a, ...b, ...c); for (const q of [ca, cb, cc]) C.push(q.r, q.g, q.b) }
  const w = .006; for (let i = 0; i < 3; i++) { const a = i * 2.094, b = a + 2.094; tri([Math.cos(a) * w, 0, Math.sin(a) * w], [.02, h, 0], [Math.cos(b) * w, 0, Math.sin(b) * w], green, green, green) }
  tri([0, h * .3, 0], [.07, h * .55, .02], [.02, h * .38, .03], green, green, green)
  for (let q = 0; q < rows; q++) for (let i = 0; i < petals; i++) {
    const a = (i + q * .5) / petals * 6.283, L = len * (1 - q * .3), ca = Math.cos(a), sa = Math.sin(a), y = h + q * .008, pt = (l, s, up) => [.02 + ca * l - sa * s, y + up, sa * l + ca * s]
    const A = pt(.004, 0, 0), B = pt(L * .62, wid, L * cup * .55), D = pt(L * .62, -wid, L * cup * .55), E = pt(L, 0, L * cup)
    tri(A, B, E, c2, c1, c1); tri(A, E, D, c2, c1, c1)
  }
  const n = 7; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; tri([.02 + Math.cos(a) * eyeR, h + .008, Math.sin(a) * eyeR], [.02, h + .022, 0], [.02 + Math.cos(b) * eyeR, h + .008, Math.sin(b) * eyeR], ce, ce, ce) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3))
  return swayAttr(g, (x, y) => clamp(y / h) ** 1.5)
}
const FLOWERS = [
  flower({ petals: 6, len: .050, wid: .027, cup: .16, col: '#6ea8f5', col2: '#3f78da', eye: '#fbe9a4', eyeR: .015, h: .225 }),
  flower({ petals: 6, len: .054, wid: .030, cup: .30, col: '#f7809c', col2: '#e0557a', eye: '#fbe3a0', eyeR: .014, h: .235 }),
  flower({ petals: 7, len: .050, wid: .023, cup: .10, col: '#fffaf0', col2: '#ece3da', eye: '#f7cb5c', eyeR: .017, h: .215 }),
  flower({ petals: 5, len: .042, wid: .025, cup: .45, col: '#ffe066', col2: '#f7bd3c', eye: '#e9a848', eyeR: .013, h: .205 }),
  flower({ petals: 6, len: .048, wid: .027, cup: .18, col: '#fbb4c8', col2: '#ef86a6', eye: '#fdeab0', eyeR: .014, h: .215 }),
]
// region -> how likely each flower is
const MIX = { home: [5, 1, 4, 1, 4], rise: [1, 1, 3, 7, 1], clover: [2, 0, 7, 1, 3], blossom: [1, 0, 3, 0, 8], moor: [7, 0, 2, 0, 2], star: [5, 4, 2, 1, 1] }

export const stoneSlab = (seed, th = .11) => {
  const g = new THREE.LatheGeometry([[.99, -.12], [1, th * .25], [.93, th * .72], [.80, th * .95], [.55, th], [0, th]].map(p => new THREE.Vector2(...p)), 30), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .10 * Math.sin(a * 2 + seed) + .07 * Math.sin(a * 3 + seed * 2.3) + .035 * Math.sin(a * 5 + seed * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) }
  const n = g.toNonIndexed(); n.deleteAttribute('uv'); n.deleteAttribute('normal'); g.computeVertexNormals(); const o = g.toNonIndexed(); o.deleteAttribute('uv'); return colorAttr(o, (c) => c.set('#d9cdb8'))
}
const boulder = (seed, det = 9) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + noise3(v.x * 1.1 + seed, v.y * 1.1, v.z * 1.1) * .45 + noise3(v.x * 3 + seed, v.y * 3, v.z * 3) * .08; v.multiplyScalar(n); v.y *= .72; p.setXYZ(i, v.x, v.y, v.z) } g.deleteAttribute('uv'); g.computeVertexNormals(); const m = mergeWeld(g); return colorAttr(m, (c, x, y) => c.set('#cfc4b2').lerp(new THREE.Color('#a3b981'), clamp(noise3(x * 2, y * 2 + seed, 1) * 1.6 - .1) * clamp(y + .3))) }
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const mergeWeld = (g) => { g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); return m }

const SPOTS_BARN = offset(REGIONS[0].d, 6.9, -6.9)
export function buildFlora(quality = 1) {
  const root = new THREE.Group(), sc = [], r = rng(2024), add = (s) => { sc.push(s); root.add(s.mesh); return s }
  const rnd = () => { const y = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - y * y); return new V3(s * Math.cos(a), y, s * Math.sin(a)) }
  const ok = (d, dirt, river) => { const t = terrain(d.x, d.y, d.z); return t.dirt > dirt && t.river > river }
  const keep = []; const free = (d, m) => keep.every(k => arc(k.d, d) > k.r + m)
  const plantTree = (d, rad) => { keep.push({ d, r: rad }); addSolid(d, .34) }
  for (const y of YARDS) keep.push({ d: y.d, r: Math.max(0, y.r) + .4 }); keep.push({ d: PASTURE.d, r: PASTURE.r + .4 }, { d: offset(REGIONS[0].d, .5, -.5), r: 9.4 }, { d: WINDMILL, r: 3.4 }); for (const b of BRIDGES) { keep.push({ d: b.a, r: 1.6 }, { d: b.b, r: 1.6 }) }

  // --- trees: hand-placed frame around home, then scattered by region
  const G = [treeGeo(3, GREEN), treeGeo(8, GREEN, 1.18), treeGeo(21, DEEP), treeGeo(5, PINK, 1.12), treeGeo(14, PINK), treeGeo(31, LILAC)]
  const L = G.map(() => [])
  const put = (k, d, s = 1) => { L[k].push({ d, m: plant(d, r() * 6.28, s, .05) }); plantTree(d, 1.5) }
  const H = REGIONS[0].d
  put(3, offset(H, 12.4, -8.6), 1.15); put(4, offset(H, 13.4, -3.4), 1.05); put(1, offset(H, 1.6, -12.4)); put(0, offset(H, -6.4, -10.8)); put(0, offset(H, 13.0, 4.0), .95)
  put(1, offset(H, 10.0, 12.4)); put(2, offset(H, -11.6, -3.4)); put(3, offset(H, -8.4, 17.0), .95); put(1, offset(H, -21.5, 4.0)); put(4, offset(H, -9.2, 3.8), .8)
  const want = { home: [[0, 1, 2], 7], rise: [[0, 1], 9], clover: [[0, 2, 1], 13], blossom: [[3, 4, 3, 4, 0], 20], moor: [[2, 5, 2], 13], star: [[2, 5, 1], 10] }, n = {}
  for (let i = 0; i < 6000; i++) { const d = rnd(), g = regionAt(d).id; if ((n[g] || 0) >= want[g][1] || !ok(d, .9, 1.5) || !free(d, 1.6)) continue; n[g] = (n[g] || 0) + 1; const v = want[g][0]; put(v[Math.floor(r() * v.length)], d, .82 + r() * .4) }
  const GL = [[3, GREEN], [8, GREEN, 1.18], [21, DEEP], [5, PINK, 1.12], [14, PINK], [31, LILAC]].map(([s, p, b]) => treeGeo(s, p, b || 1, true))
  G.forEach((g, i) => { add(new Scatter(g, LEAF, L[i], { shadow: true, range: 15 })).hi = true; add(new Scatter(GL[i], LEAF, L[i], { shadow: true, range: 40, from: 15 })) })

  // --- bushes
  const B = [bushGeo(2, GREEN), bushGeo(9, DEEP), bushGeo(6, PINK)], BL = B.map(() => [])
  for (let i = 0, c = 0; i < 4000 && c < 125; i++) { const d = rnd(); if (!ok(d, .6, 1.2) || !free(d, .6)) continue; const g = regionAt(d).id, k = g === 'blossom' && r() < .4 ? 2 : r() < .6 ? 0 : 1, s = .8 + r() * .8; BL[k].push({ d, m: plant(d, r() * 6, s, .06) }); addSolid(d, .5 * s); keep.push({ d, r: s * .8 }); c++ }
  const BLo = [bushGeo(2, GREEN, true), bushGeo(9, DEEP, true), bushGeo(6, PINK, true)]
  // shrubs tucked against the buildings so nothing looks dropped onto the lawn
  for (const [x, z, s, k] of [[3.0, -8.6, 1.1, 0], [10.7, -7.0, 1.2, 1], [9.9, -4.2, .8, 0], [3.0, -6.2, .7, 0], [-8.6, -5.2, 1.1, 0], [-8.4, -3.4, .8, 1], [-4.6, -7.0, .8, 0], [-.6, -8.6, .9, 1], [-18.8, 6.9, 1.1, 0], [-15.4, 11.0, 1, 1], [7.6, 9.4, .9, 0], [-6.4, 10.2, 1, 0], [8.2, 3.2, .8, 0], [-9.0, 1.4, .7, 1]]) { const d = offset(H, x, z); BL[k].push({ d, m: plant(d, r() * 6, s, .08) }); addSolid(d, .45 * s) }
  B.forEach((g, i) => { add(new Scatter(g, LEAF, BL[i], { shadow: true, range: 11 })).hi = true; add(new Scatter(BLo[i], LEAF, BL[i], { shadow: true, range: 30, from: 11 })) })

  // --- boulders
  const Bo = [boulder(1), boulder(6)], bl = [[], []]
  for (let i = 0, c = 0; i < 3000 && c < 62; i++) { const d = rnd(); if (!ok(d, .7, .5) || !free(d, .4)) continue; const s = .22 + r() ** 2 * .85; bl[c % 2].push({ d, m: plant(d, r() * 6, s, s * .2, .7) }); if (s > .35) addSolid(d, s * .95); keep.push({ d, r: s }); c++ }
  Bo.forEach((g, i) => add(new Scatter(g, MATS.stone, bl[i], { shadow: true })))

  // --- stepping stones along every path
  const S = [1, 4, 9].map(s => stoneSlab(s)), sl = S.map(() => []); let seen = []
  for (const path of PATHS) for (let i = 2; i < path.length - 2; i += 1) for (let n = 0; n < 3; n++) {
    // flat stones tumbled two or three abreast, edges nearly touching
    const d = path[i], nrm = new V3().crossVectors(d, path[i + 2].clone().sub(path[i - 2]).normalize()), e = d.clone().addScaledVector(nrm, (r() - .5) * .80 / R).normalize(), s = n < 2 ? .34 + r() * .20 : .17 + r() * .1
    const t = terrain(e.x, e.y, e.z); if (t.river < .6 || t.dirt > -s * .35 || bridgeAt(e, .3) || arc(e, H) < 1.0 || YARDS.slice(1).some(y => arc(e, y.d) < y.r - .2) || r() < .12) continue
    if (seen.some(q => arc(q.d, e) < (q.s + s) * .93)) continue; seen.push({ d: e, s })
    sl[Math.floor(r() * 3)].push({ d: e, m: plant(e, r() * 6.28, 1, .03 - r() * .02, .95).scale(new V3(s * 1.1, .8 + r() * .25, s)), c: new THREE.Color().setScalar(.84 + r() * .2) }) }
  S.forEach((g, i) => add(new Scatter(g, MATS.stone, sl[i], { shadow: true, range: 34 })))

  // --- loose pebbles on bare earth and the river shore
  const pg = colorAttr(mergeWeld(new THREE.IcosahedronGeometry(1, 1)), c => c.set('#cfc6b8')), pl = []
  for (let i = 0; i < 90000 && pl.length < 260; i++) { const near = r() < .65 ? offset(YARDS[Math.floor(r() * YARDS.length)].d, (r() - .5) * 17, (r() - .5) * 17) : rnd(), t = terrain(near.x, near.y, near.z); if (!(t.dirt < -.02 && t.river > .5) && !(t.river > -.1 && t.river < .45)) continue; const s = .010 + r() ** 4 * .045; pl.push({ d: near, m: plant(near, r() * 6, 1, 0).scale(new V3(s * 1.3, s * .8, s)), c: new THREE.Color().setHSL(.08, .12, .45 + r() * .3) }) }
  add(new Scatter(pg, MATS.stone, pl, { range: 20 }))

  // --- water-worn rocks along both banks
  const rl2 = [[], []]; for (let i = 0; i < 5200 && rl2[0].length + rl2[1].length < 1150; i++) { const phi = r() * 6.2832, side = r() < .5 ? -1 : 1; if (noise3(phi * 9, side * 4, 1) + r() * .5 < .02) continue; const q = r(), d = riverPoint(phi, side * (riverWidth(phi) - .30 + q * .62)); if (BRIDGES.some(b => arc(b.d, d) < 1.7)) continue
    const s = .05 + r() ** 2.4 * .24, w = q < .45; rl2[i % 2].push({ d, m: plant(d, r() * 6.28, 1, s * .3, .5).scale(new V3(s * (1.1 + r() * .5), s * .8, s)), c: new THREE.Color().setHSL(.09, .10, (w ? .62 : .82) + r() * .14) }) }
  const rg = [boulder(1, 3), boulder(6, 3)].map(g => colorAttr(g, c => c.set('#d3c8b6'))); rg.forEach((g, i) => add(new Scatter(g, MATS.stone, rl2[i], { shadow: true, range: 24 })))

  // --- flowers in little bunches: a handful of one colour, sometimes with a second mixed in
  const F = FLOWERS.map(() => [])
  for (let i = 0, c = 0; i < 40000 && c < 2300 * quality; i++) {
    const d = i < 2600 ? offset(H, (r() - .5) * 52, (r() - .5) * 52) : rnd(); if (noise3(d.x * 7 + 5, d.y * 7, d.z * 7) < -.28 + r() * .2 || !ok(d, .5, 1.2) || arc(d, SPOTS_BARN) < 4.4) continue; c++
    const mx = MIX[regionAt(d).id], draw = () => { let q = r() * mx.reduce((a, b) => a + b, 0), k = 0; while ((q -= mx[k]) > 0) k++; return Math.min(k, 4) }, k1 = draw(), k2 = draw(), n = 3 + Math.floor(r() * 7), w = .20 + n * .035
    for (let j = 0; j < n; j++) { const a = r() * 6.28, q = Math.sqrt(r()) * w, e = offset(d, Math.cos(a) * q, Math.sin(a) * q); if (!ok(e, .34, 1.1)) continue; const M = plant(e, r() * 6.28, .85 + r() * .5); M.multiply(new THREE.Matrix4().makeRotationX((r() - .5) * .35)); F[r() < .78 ? k1 : k2].push({ d: e, m: M }) } }
  FLOWERS.forEach((g, i) => add(new Scatter(g, PETAL, F[i], { range: 28 })))

  // --- reeds and lily pads
  const rk = []; { const q = rng(4), P = [], N = [], C = [], Sw = [], c = new THREE.Color(); for (let i = 0; i < 16; i++) { const a = q() * 6.28, d = q() * .22, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .55 + q() * .5, lx = (q() - .5) * .35, lz = (q() - .5) * .35, w = .016; for (const v of [[x - w, 0, z], [x + w, 0, z], [x + lx, h, z + lz]]) { P.push(...v); N.push(0, .8, .6); c.set('#7fae66').lerp(new THREE.Color('#c3d685'), v[1] / h); C.push(c.r, c.g, c.b); Sw.push(v[1] / h) } }
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['sway', Sw, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s))
    const parts = [g]; for (let i = 0; i < 4; i++) { const h = .8 + q() * .35, x = (q() - .5) * .3, z = (q() - .5) * .3; const s = new THREE.CylinderGeometry(.007, .009, h, 5).toNonIndexed(); s.translate(x, h / 2, z); const t = new THREE.CapsuleGeometry(.03, .13, 3, 8).toNonIndexed(); t.translate(x, h, z); for (const [o, k] of [[s, '#8bb36c'], [t, '#a5765a']]) { o.deleteAttribute('uv'); colorAttr(o, c => c.set(k)); swayAttr(o, (_, y) => clamp(y / 1.1)); parts.push(o) } } rk.push(mergeGeometries(parts)) }
  const rl = [], ll = []
  for (let i = 0; i < 330; i++) { const phi = r() * 6.283, s = r() < .5 ? -1 : 1, cl = noise3(phi * 3, 2, s) > -.05; if (!cl) continue; const d = riverPoint(phi, s * (riverWidth(phi) + .02 + r() * .3)); if (BRIDGES.some(b => arc(b.d, d) < 3.6)) continue; rl.push({ d, m: plant(d, r() * 6, .8 + r() * .5, .05) }) }
  add(new Scatter(rk[0], PETAL, rl, { shadow: true }))
  const lp = new Kit(); { const g = new THREE.CircleGeometry(.24, 22, .25, 5.8); g.rotateX(-Math.PI / 2); lp.add(g, '#7dbb85', [0, .012, 0], undefined, 1, 'satin'); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; lp.ball(.045, i % 2 ? '#ffd0e6' : '#fff', [.1 + Math.cos(a) * .045, .055, Math.sin(a) * .045], [1, .6, 1], 'satin', 8) } lp.ball(.028, '#ffd23f', [.1, .075, 0], 1, 'satin', 8) }
  for (let i = 0; i < 90; i++) { const phi = r() * 6.283; if (noise3(phi * 2, 8, 0) < 0) continue; const d = riverPoint(phi, (r() - .5) * 2 * (riverWidth(phi) - .55)), M = new THREE.Matrix4(), b = basisAt(d), s = .7 + r() * .7; M.makeBasis(b.x, d, b.z).setPosition(d.clone().multiplyScalar(R + WATER)); M.multiply(new THREE.Matrix4().makeRotationY(r() * 6)).scale(new V3(s, s, s)); if (BRIDGES.some(b => arc(b.d, d) < 2)) continue; ll.push({ d, m: M }) }
  const pads = lp.geo().satin; add(new Scatter(pads, MATS.satin, ll))
  root.userData = { update: (up, all) => sc.forEach(s => s.update(up, all)), keep }
  return root
}

/** flowers that spring up where you water; they are kept in the save */
export class Garden {
  constructor(saved = [], max = 260) { this.root = new THREE.Group(); this.max = max; this.l = FLOWERS.map(g => { const m = new THREE.InstancedMesh(g, PETAL, max); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.root.add(m); return { m, items: [] } }); this.data = []; for (const f of saved) this.put(new V3(f[0], f[1], f[2]), f[3], 1) }
  put(d, k, g = 0) { const L = this.l[k]; if (this.data.length >= this.max) return; L.items.push({ d, g, y: Math.random() * 6.28, s: 1.0 + Math.random() * .5 }); this.data.push([+d.x.toFixed(4), +d.y.toFixed(4), +d.z.toFixed(4), k]); this.dirty = true }
  sprout(d) { if (this.l.some(L => L.items.some(f => arc(f.d, d) < .28)) || !(terrain(d.x, d.y, d.z).dirt > .25)) return false; const mx = MIX[regionAt(d).id]; let r = Math.random() * mx.reduce((a, b) => a + b, 0), k = 0; while ((r -= mx[k]) > 0) k++; this.put(d.clone(), k); return true }
  update(dt) { let live = this.dirty; for (const L of this.l) for (const f of L.items) if (f.g < 1) { f.g = Math.min(1, f.g + dt / 2.2); live = true } if (!live) return; this.dirty = false
    for (const L of this.l) { L.items.forEach((f, i) => { const e = f.g < 1 ? 1 - (1 - f.g) ** 3 * Math.cos(f.g * 7) : 1; L.m.setMatrixAt(i, plant(f.d, f.y, Math.max(.01, f.s * e))) }); L.m.count = L.items.length; L.m.instanceMatrix.needsUpdate = true } }
}
