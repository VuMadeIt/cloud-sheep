// Trees, bushes, flowers, stepping stones, boulders, reeds: everything scattered over the planet
import * as THREE from 'three'
import { V3, rng, noise3, clamp } from '../core/util.js'
import { R, WATER, terrain, terrainTex, plant, PATHS, YARDS, REGIONS, WINDMILL, PASTURE, BRIDGES, offset, arc, addSolid, SOLIDS, basisAt, normalAt, riverPoint, riverWidth, bridgeAt, heightAt, regionAt } from './terrain.js'
import { Kit, MATS, mergeGeometries } from './kit.js'
import { Scatter, LEAF, PETAL, colorAttr, swayAttr } from './flora-kit.js'
// up close the fine plant is drawn but its light version throws the shadow
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
import { TREES, BUSHES, offList, pool } from './plants.js'
export { LEAF, PETAL }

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
export const FLOWERS = [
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
  // most things gather around the heart of each region, where you actually walk
  const wander = (q = 21) => { if (r() < .3) return rnd(); const g = REGIONS[1 + Math.floor(r() * 5)], a = r() * 6.283, l = 4 + Math.sqrt(r()) * q; return offset(g.d, Math.cos(a) * l, Math.sin(a) * l) }
  const ok = (d, dirt, river) => { const t = terrain(d.x, d.y, d.z); return t.dirt > dirt && t.river > river }
  const keep = []; const free = (d, m) => keep.every(k => arc(k.d, d) > k.r + m)
  for (let i = SOLIDS.length; i--;) if (SOLIDS[i].wild) SOLIDS.splice(i, 1) // rebuilt after a visit to the lab
  const wild = (d, q) => { addSolid(d, q); SOLIDS[SOLIDS.length - 1].wild = true }
  const plantTree = (d, rad) => { keep.push({ d, r: rad }); wild(d, .30) }
  for (const y of YARDS) keep.push({ d: y.d, r: Math.max(0, y.r) + .4 }); keep.push({ d: PASTURE.d, r: PASTURE.r + .4 }, { d: offset(REGIONS[0].d, .5, -.5), r: 9.4 }, { d: WINDMILL, r: 3.4 }); for (const b of BRIDGES) { keep.push({ d: b.a, r: 1.6 }, { d: b.b, r: 1.6 }) }

  // --- trees: a hand-placed frame around home, then each region draws from its own part of the catalogue
  const off = offList(), H = REGIONS[0].d, L = {}, tree = (id, d, s = 1) => { (L[id] ||= []).push({ d, m: plant(d, r() * 6.28, s, .05) }); plantTree(d, 1.5) }
  const pickOne = (id, alt, reg = 'home', list = TREES) => !off.has(id) ? id : !off.has(alt) ? alt : pool(list, reg, off)[0]?.id
  for (const [id, alt, x, z, s] of [['cherry', 'oak', 12.4, -8.6, 1.1], ['wisteria', 'jacaranda', 13.6, -3.0, 1.1], ['bigoak', 'oak', 1.6, -12.8, 1], ['apple', 'oak', -6.4, -10.8, 1], ['apple', 'oak', 13.2, 3.9, .95], ['oak', 'linden', 10.4, 12.6, 1], ['cypress', 'poplar', 9.6, -12.4, 1], ['cypress', 'poplar', 11.2, -12.0, .86], ['cypress', 'poplar', 12.9, -12.3, .94], ['birch', 'linden', -11.8, -4.4, .9], ['birch', 'linden', -13.2, -2.6, 1], ['cherry', 'oak', -8.4, 17.0, .95], ['bigoak', 'oak', -21.5, 4.0, 1], ['wisteria', 'cherry', -9.4, 4.4, .82], ['linden', 'oak', 16.8, 9.0, 1.05], ['poplar', 'cypress', -17.4, 15.4, .9], ['poplar', 'cypress', -19.0, 14.0, 1]]) { const t = pickOne(id, alt); if (t) tree(t, offset(H, x, z), s) }
  const want = { home: 10, rise: 34, clover: 40, blossom: 46, moor: 44, star: 38 }, n = {}, groves = []
  for (let i = 0; i < 16000; i++) {
    let d = wander(24); const near = groves.length && r() < .55 ? groves[Math.floor(r() * groves.length)] : null; if (near) d = offset(near.d, (r() - .5) * 9, (r() - .5) * 9) // most trees stand in small groves of one or two kinds
    const g = regionAt(d).id; if ((n[g] || 0) >= want[g] || !ok(d, .9, 1.5) || !free(d, near ? .9 : 1.6)) continue; const pl = pool(TREES, g, off); if (!pl.length) break; n[g] = (n[g] || 0) + 1
    const t = near && near.g === g && r() < .7 ? near.t : pl[Math.floor(r() * pl.length)].id; if (!near) groves.push({ d, g, t }); tree(t, d, .82 + r() * .4) }
  for (const [id, list] of Object.entries(L)) { const T = TREES.find(t => t.id === id); const lite = T.make(true); add(new Scatter(T.make(false), LEAF, list, { range: 11 })).hi = true; add(new Scatter(lite, GHOST, list, { shadow: true, range: 11 })).hi = true; add(new Scatter(lite, LEAF, list, { shadow: true, range: 42, from: 11 })) }

  // --- bushes: you can push straight through all of them
  const BL = {}, bushes = [], shrub = (id, d, s) => { (BL[id] ||= []).push({ d, m: plant(d, r() * 6.28, s, .06) }); bushes.push({ d, r: .62 * s, id }) }
  for (const [id, alt, x, z, s] of [['hydrblue', 'round', 3.0, -8.6, 1.1], ['hydrpink', 'round', 10.7, -7.0, 1.15], ['lime', 'round', 9.9, -4.2, .8], ['lavender', 'round', 3.0, -6.2, .9], ['lavender', 'round', 2.4, -5.5, .8], ['rose', 'round', -8.6, -5.2, 1.1], ['dark', 'round', -8.4, -3.4, .8], ['lime', 'round', -4.6, -7.0, .8], ['round', 'dark', -.6, -8.9, .9], ['lavender', 'round', -18.9, 6.6, 1], ['lavender', 'round', -18.3, 6.1, .9], ['hydrblue', 'dark', -15.4, 11.0, 1], ['gorse', 'round', 7.6, 9.4, .9], ['rose', 'round', -6.4, 10.2, 1], ['ballbox', 'round', 4.75, 1.6, .7], ['ballbox', 'round', -3.6, -4.9, .7], ['hydrpink', 'round', -9.0, 1.2, .8], ['cone', 'ballbox', 3.2, -4.3, .8], ['tall', 'fern', -9.0, 3.3, .8], ['tall', 'fern', 6.4, 5.7, .8]]) { const t = pickOne(id, alt, 'home', BUSHES); if (t) shrub(t, offset(H, x, z), s) }
  for (let i = 0, c = 0; i < 9000 && c < 760; i++) { const d = r() < .3 ? offset(H, (r() - .5) * 46, (r() - .5) * 46) : wander(); if (!ok(d, .5, .9) || !free(d, .5)) continue; const pl = pool(BUSHES, regionAt(d).id, off).filter(b => b.id !== 'hedge' && b.id !== 'cone'); if (!pl.length) break; const B = pl[Math.floor(r() * pl.length)], k = B.soft ? 3 + Math.floor(r() * 5) : r() < .4 ? 2 : 1
    for (let j = 0; j < k; j++) { const e = j ? offset(d, (r() - .5) * 2.2, (r() - .5) * 2.2) : d; if (j && (!ok(e, .4, .8) || !free(e, .1))) continue; shrub(B.id, e, (B.soft ? .75 : .8) + r() * .65); c++ } keep.push({ d, r: .8 }) }
  for (const [id, list] of Object.entries(BL)) { const B = BUSHES.find(t => t.id === id); const lite = B.make(true); add(new Scatter(B.make(false), LEAF, list, { range: 8 })).hi = true; add(new Scatter(lite, GHOST, list, { shadow: true, range: 8 })).hi = true; add(new Scatter(lite, LEAF, list, { shadow: true, range: 30, from: 8 })) }

  // --- boulders
  const Bo = [boulder(1), boulder(6)], bl = [[], []]
  for (let i = 0, c = 0; i < 3000 && c < 62; i++) { const d = rnd(); if (!ok(d, .7, .5) || !free(d, .4)) continue; const s = .22 + r() ** 2 * .85; bl[c % 2].push({ d, m: plant(d, r() * 6, s, s * .2, .7) }); if (s > .35) wild(d, s * .95); keep.push({ d, r: s }); c++ }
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
  for (let i = 0, c = 0; i < 60000 && c < 5200 * quality; i++) {
    const d = i < 2600 ? offset(H, (r() - .5) * 52, (r() - .5) * 52) : wander(22); if (noise3(d.x * 7 + 5, d.y * 7, d.z * 7) < -.28 + r() * .2 || !ok(d, .5, 1.2) || arc(d, SPOTS_BARN) < 4.4) continue; c++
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
  root.userData = { update: (up, all) => sc.forEach(s => s.update(up, all)), keep, bushes }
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
