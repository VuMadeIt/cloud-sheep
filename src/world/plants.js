// The plant catalogue: every tree and bush in the game, one entry each. The world and the Plant Lab both read from here.
// make(lite) returns one merged geometry (position, normal, color, sway) drawn with the shared LEAF material.
import * as THREE from 'three'
import { V3, rng, clamp, lerp } from '../core/util.js'
import { mergeGeometries } from './kit.js'
import { crown, trunk } from './flora-kit.js'

const TAU = Math.PI * 2, P3 = (x, y, z) => new V3(x, y, z)
const G = { green: ['#4d8f5c', '#7fb863', '#bcd57a'], deep: ['#41805f', '#659f6c', '#9fc67d'], lime: ['#6a9e45', '#a2c94f', '#dbe778'], pine: ['#2f6b5a', '#4c8d6c', '#8dbd84'], blue: ['#3f7a78', '#69a396', '#a9d0b4'], pink: ['#c4809c', '#eeb2c2', '#ffe6e2'], white: ['#c9b7c0', '#f1e4e2', '#fffaf2'], lilac: ['#8577b4', '#b8a6db', '#ebdff6'], amber: ['#b8683d', '#e39a4b', '#f8cf72'], rust: ['#a34f45', '#d3735a', '#f2a97a'], olive: ['#6d8a5c', '#96ad75', '#cdd9a0'], sky: ['#5d7fc2', '#8fb0e8', '#d5e4fb'], rose: ['#b9506f', '#e67f98', '#fbc3cd'], sun: ['#c9963a', '#f2c94f', '#fff0a0'], violet: ['#6a5bab', '#9a86d6', '#d9c8f5'] }

/** single painted leaves: each entry is { p, n (facing), a (long axis), s (size), t (0 dark .. 1 light) } */
function dabs(list, pal, lite, { wide = .46, sway = 1 } = {}) {
  const P = [], N = [], C = [], S = [], cs = pal.map(x => new THREE.Color(x)), c = new THREE.Color(), b = new V3(), v = new V3()
  for (const l of list) {
    b.crossVectors(l.n, l.a).normalize(); const t = clamp(l.t); c.copy(cs[0]).lerp(cs[1], clamp(t * 2)).lerp(cs[2], clamp(t * 2 - 1))
    const q = [[0, -.52, 0], [-wide, -.2, .1], [wide, -.2, .1], [-wide * .95, .28, .1], [wide * .95, .28, .1], [0, .60, 0]], sw = (l.w ?? 1) * sway
    for (const k of lite ? [0, 2, 1, 1, 2, 5] : [0, 2, 1, 1, 2, 3, 3, 2, 4, 3, 4, 5]) { const [x, y, h] = q[k]; v.copy(l.p).addScaledVector(b, x * l.s).addScaledVector(l.a, y * l.s).addScaledVector(l.n, h * l.s); P.push(v.x, v.y, v.z); N.push(l.n.x, l.n.y, l.n.z); C.push(c.r, c.g, c.b); S.push(sw) }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['sway', S, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g
}
/** smooth coloured solid (fruit, clipped hedges, dark hearts) */
function solid(geo, col, m, sway = .6, shade = .25) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); if (m) g.applyMatrix4(m); const n = g.attributes.normal, c0 = new THREE.Color(col), a = new Float32Array(n.count * 3), s = new Float32Array(n.count).fill(sway); for (let i = 0; i < n.count; i++) { const k = 1 - shade * (.5 - n.getY(i) * .5); a.set([c0.r * k, c0.g * k, c0.b * k], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('sway', new THREE.BufferAttribute(s, 1)); return g }
const ball = (x, y, z, r, col, lite, sy = 1) => solid(new THREE.IcosahedronGeometry(1, lite ? 1 : 2), col, new THREE.Matrix4().compose(P3(x, y, z), new THREE.Quaternion(), P3(r, r * sy, r)))
/** points on the skin of a set of blobs, for flowers and fruit */
function skin(blobs, n, r, up = -.2) { const out = [], q = new V3(); for (let i = 0; i < n * 30 && out.length < n; i++) { const b = blobs[Math.floor(r() * blobs.length)], u = lerp(up, 1, r()), a = r() * TAU, s = Math.sqrt(Math.max(0, 1 - u * u)), d = P3(s * Math.cos(a), u, s * Math.sin(a)), p = P3(b[0], b[1], b[2]).addScaledVector(d, b[3] * 1.0); if (blobs.some(o => o !== b && p.distanceTo(q.set(o[0], o[1], o[2])) < o[3] * .92)) continue; out.push({ p, d }) } return out }
const N = (lite, a, b) => lite ? b : a

/** a round-headed tree on a bent trunk */
function leafy(seed, pal, { big = 1, bark = '#a98262', H = 1.9, w = 1, tall = 1, lean = .7, extra, n = 6000, size = .158, thick = .19 } = {}) {
  return (lite) => { const r = rng(seed); H *= 1; const h = H * big, lx = (r() - .5) * lean, lz = (r() - .5) * lean * .7, bl = [[lx, h + .95 * tall, lz, 1.02 * w]]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r(), q = (.72 + r() * .28) * w; bl.push([lx + Math.cos(a) * q, h + (.55 + r() * .65) * tall, lz + Math.sin(a) * q, (.58 + r() * .22) * w]) } bl.push([lx + .1, h + 1.65 * tall, lz - .1, .66 * w])
    const parts = [trunk([[0, -.25, 0], [lx * .1, h * .35, lz * .1], [lx * .7, h * .75, lz * .6], [lx, h + .5, lz]], thick * big, .10, bark, !lite)]; for (let i = 0; i < 3; i++) { const b = bl[1 + i * 2]; parts.push(trunk([[lx * .5, h * .62, lz * .4], [(lx + b[0]) / 2, h * .85, (lz + b[2]) / 2], [b[0], b[1], b[2]]], .085, .04, bark, false)) }
    parts.push(crown(bl, N(lite, n, 1900), N(lite, size, size * 1.8), pal, r, lite)); extra?.(parts, bl, r, lite); return mergeGeometries(parts) } }

/** strands that hang from a canopy (willow, wisteria) */
function strands(bl, count, len, pal, r, lite, { s = .13, from = -.35, flower } = {}) { const list = []; for (const { p, d } of skin(bl, count, r, from)) { const L = len * (.55 + r() * .6), k = lite ? 5 : 11, out = P3(d.x, 0, d.z).normalize(); if (p.y - L < .35 && p.y > .4) { /* stop short of the ground */ } for (let i = 0; i < k; i++) { const t = i / (k - 1), y = p.y - L * t; if (y < .3) break; const q = P3(p.x + out.x * .30 * Math.sin(t * 1.6), y, p.z + out.z * .30 * Math.sin(t * 1.6)); q.x += (r() - .5) * .07; q.z += (r() - .5) * .07; const a = P3(out.x * .25 + (r() - .5) * .5, -1, out.z * .25 + (r() - .5) * .5).normalize(), n = out.clone().addScaledVector(P3(r() - .5, .5, r() - .5), .8).normalize(); list.push({ p: q, n, a, s: s * (flower ? 1.15 - t * .75 : 1) * (lite ? 1.9 : 1), t: flower ? .15 + t * .85 : .35 + (1 - t) * .4 + r() * .2, w: .7 + t }) } } return dabs(list, pal, lite) }

/** conifers: skirts of drooping needles */
function conifer(seed, pal, { H = 4.4, w = 1.25, tiers = 6, bark = '#8f6b52', snow = 0 } = {}) {
  return (lite) => { const r = rng(seed), list = [], per = N(lite, 420, 100), parts = [trunk([[0, -.25, 0], [.02, H * .3, 0], [0, H * .8, .02]], .17, .05, bark, !lite)]
    for (let k = 0; k < tiers; k++) { const u = k / (tiers - 1), y0 = lerp(.75, H - .55, u ** .92), rad = w * (1 - u) ** .85 + .20, hh = lerp(.95, .72, u), m = Math.round(per * (rad / w) * 1.1); parts.push(solid(new THREE.ConeGeometry(rad * .80, hh * 1.05, lite ? 9 : 18, 1, true), pal[0], new THREE.Matrix4().makeTranslation(0, y0 + hh * .42, 0), .4, .4))
      for (let i = 0; i < m; i++) { const a = i * 2.39996 + r() * .3, t = Math.sqrt((i + .5) / m), wob = 1 + .10 * Math.sin(a * 7 + k * 2), rr = rad * t * wob, y = y0 + hh * (1 - t) - .10 * t * t, o = P3(Math.cos(a), 0, Math.sin(a)); list.push({ p: P3(o.x * rr, y, o.z * rr), n: P3(o.x * .75, .85, o.z * .75).normalize(), a: P3(o.x, -.72 - r() * .3, o.z).normalize(), s: N(lite, .20, .42) * (.8 + r() * .5), t: snow && t < .72 + r() * .2 ? 1 : .12 + t * .62 + r() * .18 + (y / H) * .12, w: .35 + t * .5 }) } }
    parts.push(dabs(list, pal, lite, { wide: .30 })); return mergeGeometries(parts) } }

/** tall flames: cypress, poplar */
function flame(seed, pal, { H = 4.2, w = .52, base = .35, bark = '#9a7658', p = 1.0 } = {}) {
  return (lite) => { const r = rng(seed), bl = [], n = 17; for (let i = 0; i < n; i++) { const u = i / (n - 1), q = w * Math.sin(Math.PI * clamp(.14 + u * .84)) ** .72 * (1 - u * .35); bl.push([(r() - .5) * .07, base + q * .8 + u * (H - base - q * 1.1), (r() - .5) * .07, Math.max(.10, q)]) } return mergeGeometries([trunk([[0, -.25, 0], [0, .6, 0], [0, H * .6, 0]], .13, .04, bark, false), crown(bl, N(lite, 5200 * p, 1300), N(lite, .115, .22), pal, r, lite)]) } }

export const TREES = [
  { id: 'oak', name: 'Meadow oak', where: ['home', 'rise', 'clover'], make: leafy(3, G.green) },
  { id: 'bigoak', name: 'Old oak', where: ['home', 'clover'], make: leafy(8, G.green, { big: 1.18, w: 1.12, thick: .25 }) },
  { id: 'linden', name: 'Linden', where: ['rise', 'clover', 'home'], make: leafy(12, G.lime, { w: .92, tall: 1.15, bark: '#9b7f66' }) },
  { id: 'shade', name: 'Shade tree', where: ['moor', 'clover', 'star'], make: leafy(21, G.deep) },
  { id: 'cherry', name: 'Cherry blossom', where: ['blossom', 'home'], make: leafy(5, G.pink, { big: 1.1, w: 1.08, bark: '#8d6656' }) },
  { id: 'pear', name: 'White pear', where: ['blossom'], make: leafy(14, G.white, { bark: '#8a6a5a' }) },
  { id: 'jacaranda', name: 'Jacaranda', where: ['star', 'blossom'], make: leafy(31, G.lilac, { w: 1.1, tall: .85 }) },
  { id: 'apple', name: 'Apple tree', where: ['home', 'clover'], make: leafy(17, G.green, { big: .86, w: 1.05, tall: .9, extra: (parts, bl, r, lite) => { for (const { p, d } of skin(bl, lite ? 16 : 26, r, -.5)) { p.addScaledVector(d, .07); parts.push(ball(p.x, p.y, p.z, .085, '#de6250', lite, .92)) } } }) },
  { id: 'lemon', name: 'Lemon tree', where: ['rise'], make: leafy(26, G.deep, { big: .78, w: .86, extra: (parts, bl, r, lite) => { for (const { p, d } of skin(bl, lite ? 16 : 28, r, -.5)) { p.addScaledVector(d, .06); parts.push(ball(p.x, p.y, p.z, .065, '#f6d34f', lite, 1.35)) } } }) },
  { id: 'maple', name: 'Amber maple', where: ['rise'], make: leafy(9, G.amber, { w: 1.05, bark: '#8b6a55' }) },
  { id: 'redmaple', name: 'Rust maple', where: ['rise', 'moor'], make: leafy(37, G.rust, { big: .95, bark: '#7f6052' }) },
  { id: 'birch', name: 'Silver birch', where: ['clover', 'star', 'moor'], make: leafy(44, G.lime, { big: 1.35, w: .72, tall: 1.35, bark: '#efe6da', thick: .115, lean: .5 }) },
  { id: 'umbrella', name: 'Umbrella tree', where: ['rise'], make: (lite) => { const r = rng(6), bl = [[0, 3.1, 0, .62]]; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; bl.push([Math.cos(a) * 1.15, 2.98 + r() * .12, Math.sin(a) * 1.15, .50 + r() * .08]) } const parts = [trunk([[0, -.25, 0], [.18, 1.0, 0], [-.05, 2.0, .05], [0, 3.0, 0]], .17, .09, '#a07d61', !lite)]; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; parts.push(trunk([[0, 1.9, 0], [Math.cos(a) * .55, 2.5, Math.sin(a) * .55], [Math.cos(a) * 1.1, 2.95, Math.sin(a) * 1.1]], .07, .035, '#a07d61', false)) } parts.push(crown(bl, N(lite, 6200, 1700), N(lite, .14, .26), G.olive, r, lite)); return mergeGeometries(parts) } },
  { id: 'willow', name: 'Weeping willow', where: ['moor', 'clover'], make: (lite) => { const r = rng(4), bl = [[0, 3.0, 0, 1.0]]; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; bl.push([Math.cos(a) * .95, 2.75 + r() * .3, Math.sin(a) * .95, .58]) } return mergeGeometries([trunk([[0, -.25, 0], [.12, .9, .05], [-.06, 1.9, 0], [0, 3.0, 0]], .27, .13, '#9a7d63', !lite), crown(bl, N(lite, 3600, 900), N(lite, .15, .28), G.lime, r, lite), strands(bl, N(lite, 210, 120), 2.3, G.lime, r, lite, { s: .17 })]) } },
  { id: 'wisteria', name: 'Wisteria', where: ['blossom', 'star', 'home'], make: (lite) => { const r = rng(23), bl = [[0, 2.55, 0, .72]]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; bl.push([Math.cos(a) * .98, 2.42 + r() * .2, Math.sin(a) * .98, .48]) } const parts = [trunk([[0, -.25, 0], [.22, .7, .1], [-.18, 1.5, -.05], [.05, 2.5, 0]], .22, .11, '#93735f', !lite)]; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; parts.push(trunk([[0, 1.7, 0], [Math.cos(a) * .5, 2.3, Math.sin(a) * .5], [Math.cos(a) * 1.0, 2.4, Math.sin(a) * 1.0]], .08, .04, '#93735f', false)) } parts.push(crown(bl, N(lite, 2600, 700), N(lite, .14, .27), G.green, r, lite), strands(bl, N(lite, 230, 120), 1.05, G.violet, r, lite, { s: .20, from: -.6, flower: true })); return mergeGeometries(parts) } },
  { id: 'cypress', name: 'Cypress', where: ['star', 'home', 'rise'], make: flame(2, G.deep, { H: 4.6, w: .50 }) },
  { id: 'poplar', name: 'Poplar', where: ['clover', 'rise'], make: flame(11, G.green, { H: 5.0, w: .74, base: .9, p: 1.25 }) },
  { id: 'pine', name: 'Pine', where: ['moor', 'star'], make: conifer(7, G.pine) },
  { id: 'spruce', name: 'Blue spruce', where: ['moor', 'star'], make: conifer(15, G.blue, { H: 3.7, w: 1.05, tiers: 5 }) },
  { id: 'topiary', name: 'Clipped ball tree', where: ['home'], make: (lite) => { const r = rng(3); return mergeGeometries([trunk([[0, -.2, 0], [0, 1, 0], [0, 2.1, 0]], .08, .06, '#a98262', false), crown([[0, 1.05, 0, .50]], N(lite, 1500, 420), N(lite, .085, .17), G.deep, r, lite), crown([[0, 1.95, 0, .36]], N(lite, 900, 260), N(lite, .080, .16), G.deep, r, lite)]) } },
]

const mound = (seed, k = 1, n = 5) => { const r = rng(seed), b = [[0, .42 * k, 0, .55 * k]]; for (let i = 0; i < n; i++) { const a = i * TAU / n + r(); b.push([Math.cos(a) * .45 * k, (.28 + r() * .15) * k, Math.sin(a) * .45 * k, (.34 + r() * .1) * k]) } return b }
const bush = (seed, pal, extra, k = 1) => (lite) => { const r = rng(seed), bl = mound(seed, k), parts = [crown(bl, N(lite, 3200, 900), N(lite, .092, .17), pal, r, lite)]; extra?.(parts, bl, r, lite); return mergeGeometries(parts) }
const heads = (pal, n, s) => (parts, bl, r, lite) => { const h = skin(bl, n, r, .02).map(({ p, d }) => [p.x + d.x * s * .3, p.y + d.y * s * .3, p.z + d.z * s * .3, s * (.85 + r() * .3)]); for (const b of h) parts.push(crown([b], N(lite, 90, 26), N(lite, .062, .12), pal, r, lite)) }
const berries = (cols, n, s) => (parts, bl, r, lite) => { for (const { p, d } of skin(bl, lite ? n >> 1 : n, r, -.1)) p.addScaledVector(d, .03), parts.push(ball(p.x, p.y, p.z, s * (.8 + r() * .4), cols[Math.floor(r() * cols.length)], true)) }
/** blades or spikes fanning out of the ground */
const spray = (seed, n, { h = .7, w = .35, s = .16, pal, leaf = G.green, bloom = 0, lean = .55, steps = 5 }) => (lite) => { const r = rng(seed), A = [], B = []; for (let i = 0; i < N(lite, n, n * .45); i++) { const a = r() * TAU, q = Math.sqrt(r()) * w, o = P3(Math.cos(a), 0, Math.sin(a)), H = h * (.7 + r() * .5), L = lean * (.3 + q / w), k = lite ? 3 : steps; for (let j = 0; j < k; j++) { const t = (j + .5) / k, p = P3(o.x * (q + L * H * t * t), H * t, o.z * (q + L * H * t * t)), ax = P3(o.x * L * 2 * t, 1, o.z * L * 2 * t).normalize(), nn = P3(o.x, .6, o.z).addScaledVector(P3(r() - .5, 0, r() - .5), .8).normalize(), fl = t > 1 - bloom; (fl ? B : A).push({ p, n: nn, a: fl ? P3(r() - .5, 1, r() - .5).normalize() : ax, s: (fl ? s * .8 : H / k * 1.7) * (lite ? 1.35 : 1), t: fl ? (t - 1 + bloom) / bloom * .7 + r() * .3 : .15 + t * .6 + r() * .2, w: t }) } } const parts = [dabs(A, leaf, lite, { wide: .16 })]; if (B.length) parts.push(dabs(B, pal, lite, { wide: .34 })); return mergeGeometries(parts) }
const fern = (lite) => { const r = rng(8), list = []; for (let i = 0; i < 13; i++) { const a = i * 2.39996, o = P3(Math.cos(a), 0, Math.sin(a)), sd = P3(-o.z, 0, o.x), L = .62 + r() * .3, k = lite ? 6 : 12, rise = .55 + r() * .5; for (let j = 1; j < k; j++) { const t = j / k, p = P3(o.x * L * t, rise * L * Math.sin(t * 2.3) + .03, o.z * L * t), w = (1 - t) * .20 + .04; for (const s of [-1, 1]) list.push({ p: p.clone().addScaledVector(sd, s * w * .55), n: P3(o.x * -.2, 1, o.z * -.2).normalize(), a: sd.clone().multiplyScalar(s).addScaledVector(o, .5).normalize(), s: w * 1.7 * (lite ? 1.3 : 1), t: .25 + t * .6 + r() * .15, w: .4 + t * .6 }) } } return dabs(list, G.lime, lite, { wide: .24 }) }
const hedge = (sx, sy, sz, pal) => (lite) => { const r = rng(5), list = [], n = N(lite, 2600, 700), dims = [sx, sy, sz]; for (let i = 0; i < n; i++) { const f = Math.floor(r() * 5), ax = [0, 0, 1, 2, 2][f], sg = [1, -1, 1, 1, -1][f], v = [r() - .5, r() - .5, r() - .5]; v[ax] = sg * .5; const nn = P3(...[0, 1, 2].map(k => Math.sign(v[k]) * Math.abs(v[k] * 2) ** 6)).normalize(), p = P3(v[0] * sx, (v[1] + .5) * sy, v[2] * sz).addScaledVector(nn, (r() - .3) * .035), a = P3(r() - .5, r() - .5, r() - .5).cross(nn).normalize(); list.push({ p, n: nn, a, s: N(lite, .095, .18) * (.8 + r() * .5), t: .2 + (v[1] + .5) * .45 + (ax === 1 ? .25 : 0) + r() * .15, w: .35 }) } return mergeGeometries([solid(new THREE.BoxGeometry(sx * .96, sy * .97, sz * .96), pal[0], new THREE.Matrix4().makeTranslation(0, sy * .485, 0), .3), dabs(list, pal, lite)]) }

export const BUSHES = [
  { id: 'round', name: 'Round bush', where: ['home', 'rise', 'clover', 'moor'], make: bush(2, G.green) },
  { id: 'dark', name: 'Laurel', where: ['clover', 'moor', 'star'], make: bush(9, G.deep) },
  { id: 'lime', name: 'Spirea', where: ['home', 'rise', 'clover'], make: bush(13, G.lime, null, .85) },
  { id: 'azalea', name: 'Azalea', where: ['blossom'], make: bush(6, G.pink) },
  { id: 'hydrblue', name: 'Blue hydrangea', where: ['home', 'moor', 'clover'], make: bush(16, G.deep, heads(G.sky, 17, .15), .95) },
  { id: 'hydrpink', name: 'Pink hydrangea', where: ['home', 'blossom'], make: bush(18, G.green, heads(G.rose, 16, .15), .95) },
  { id: 'rose', name: 'Rose bush', where: ['home', 'blossom'], make: bush(22, G.deep, heads(['#b23f55', '#e0647a', '#f7a4ad'], 26, .085)) },
  { id: 'gardenia', name: 'Gardenia', where: ['star', 'blossom'], make: bush(24, G.deep, heads(G.white, 24, .085)) },
  { id: 'gorse', name: 'Golden gorse', where: ['rise', 'moor'], make: bush(27, G.olive, heads(G.sun, 30, .08), .9) },
  { id: 'berry', name: 'Berry bush', where: ['clover', 'moor'], make: bush(29, G.deep, berries(['#d85a56', '#c14350', '#ee8b74'], 60, .040)) },
  { id: 'blueberry', name: 'Blueberry', where: ['moor', 'star'], make: bush(33, G.green, berries(['#5a6fc0', '#7489d6', '#8d6fc4'], 60, .036), .8) },
  { id: 'maplebush', name: 'Burning bush', where: ['rise'], make: bush(35, G.rust, null, .9) },
  { id: 'lavender', name: 'Lavender', where: ['star', 'rise', 'home', 'blossom'], soft: true, make: spray(4, 90, { h: .72, w: .34, s: .10, pal: G.violet, leaf: G.olive, bloom: .48, lean: .42, steps: 9 }) },
  { id: 'heather', name: 'Heather', where: ['moor'], soft: true, make: spray(6, 110, { h: .42, w: .42, s: .10, pal: G.rose, leaf: G.deep, bloom: .55, lean: .35, steps: 6 }) },
  { id: 'tall', name: 'Tall grass', where: ['rise', 'clover', 'star', 'moor'], soft: true, make: spray(10, 85, { h: .95, w: .26, s: .11, pal: ['#c9a766', '#e8cf93', '#fbf0c9'], leaf: G.lime, bloom: .22, lean: .75, steps: 7 }) },
  { id: 'fern', name: 'Fern', where: ['moor', 'clover'], soft: true, make: fern },
  { id: 'hedge', name: 'Box hedge', where: ['home'], make: hedge(1.5, .85, .6, G.deep) },
  { id: 'ballbox', name: 'Clipped ball', where: ['home', 'star'], make: (lite) => crown([[0, .48, 0, .52]], N(lite, 1900, 520), N(lite, .078, .16), G.green, rng(4), lite) },
  { id: 'cone', name: 'Clipped cone', where: ['home', 'blossom'], make: (lite) => { const bl = []; for (let i = 0; i < 6; i++) bl.push([0, .30 + i * .20, 0, .40 - i * .058]); return crown(bl, N(lite, 2200, 600), N(lite, .078, .15), G.deep, rng(7), lite) } },
]
const KEY = 'woolworld-plants'
export const offList = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []) } catch { return new Set() } }
export const saveOff = (s) => { try { localStorage.setItem(KEY, JSON.stringify([...s])) } catch { /* private window */ } }
/** plants of a list that may grow in a region, respecting what was switched off in the lab */
export const pool = (list, region, off) => { const a = list.filter(p => p.where.includes(region) && !off.has(p.id)); return a.length ? a : list.filter(p => !off.has(p.id)).slice(0, 3) }
