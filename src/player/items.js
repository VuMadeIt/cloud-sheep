// The things you can carry: a wool vacuum, a water bucket and a food basket. One model each, used in your hands, on the ground and as the hotbar picture.
import * as THREE from 'three'
import { rng } from '../core/util.js'
import { Kit } from '../world/kit.js'
import { hand } from './hands.js'

const RED = '#d4715e', CREAM = '#f7e9cc', STEEL = '#a9b3bd', IRON = '#5d5f68', STAVE = ['#b98652', '#c69561', '#ad7a48', '#bf8d59', '#b58150']
export const ITEMS = {
  vac: { name: 'Wool vacuum', scale: .47, ground: .80, lift: .118 },
  bucket: { name: 'Bucket', scale: .62, ground: 1, lift: 0 },
  basket: { name: 'Food basket', scale: .62, ground: 1, lift: 0 },
}

function vac(held) {
  const g = new THREE.Group(), k = new Kit()
  k.lathe([[0, -.115], [.10, -.112], [.138, -.07], [.142, -.01], [.128, .05], [.095, .09], [.05, .105], [0, .105]], RED, [0, 0, 0], undefined, [1, 1, 1.22], 'gloss', 40)
  k.box(.058, .012, .30, CREAM, [0, .098, -.0], [0, 0, 0], 'satin', .006); k.lathe([[.148, -.028], [.155, -.015], [.148, 0]], '#f7efe0', [0, 0, 0], undefined, [1, 1, 1.21], 'satin', 40)
  for (let i = 0; i < 4; i++) k.torus(.072 - i * .001, .009, '#7d8794', [0, .108 + i * .013, .01], [Math.PI / 2, 0, 0], 'satin', 6.2832, 26); k.lathe([[.0, 0], [.086, 0], [.096, .03], [.088, .055], [.07, .062]], RED, [0, .155, .01], undefined, 1, 'gloss', 30); k.torus(.078, .011, '#fbf4e6', [0, .220, .01], [Math.PI / 2, 0, 0], 'satin'); k.cyl(.066, .066, .008, '#8a5048', [0, .211, .01], [0, 0, 0], 'satin', 26)
  k.cyl(.014, .014, .09, STEEL, [.085, .20, .055], [0, 0, 0], 'metal', 10); k.cyl(.021, .021, .022, '#6b6f7a', [.085, .25, .055], [0, 0, 0], 'satin', 12); k.ball(.024, '#f0c667', [-.088, .165, .06], [1.3, .8, 1], 'gloss', 14)
  // rivets and a seam, so it looks put together
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.ball(.0055, '#f3dcb0', [Math.cos(a) * .1545, -.014, Math.sin(a) * .187], 1, 'metal', 8) }
  k.cyl(.052, .062, .1, '#76808c', [0, .0, -.20], [Math.PI / 2, 0, 0], 'satin', 20); k.tube([[0, 0, -.22], [0, .008, -.36], [0, .012, -.50]], .037, STEEL, 'metal', 14, 18); for (let i = 0; i < 7; i++) k.torus(.041, .0085, '#8f9aa6', [0, .003 + i * .0014, -.25 - i * .032], [0, 0, 0], 'metal', 6.2832, 22)
  k.lathe([[.040, 0], [.050, .03], [.085, .10], [.105, .15], [.108, .17], [.098, .17], [.075, .10], [.03, .02]], RED, [0, .012, -.49], [-Math.PI / 2, 0, 0], [1.18, 1, .92], 'gloss', 36); k.torus(.104, .012, '#fbf4e6', [0, .012, -.662], [0, 0, 0], 'satin'); k.lathe([[0, .02], [.075, .10], [.097, .165]], '#7a4a42', [0, .012, -.49], [-Math.PI / 2, 0, 0], [1.17, 1, .91], 'matte', 28)
  k.box(.12, .05, .075, RED, [0, .118, .165], [.35, 0, 0], 'gloss', .018); k.cyl(.034, .034, .012, '#fdfdf8', [0, .146, .172], [.35, 0, 0], 'satin', 24); k.torus(.034, .005, '#d9dde2', [0, .150, .173], [Math.PI / 2 + .35, 0, 0], 'metal')
  // push bar with leather wrap
  k.tube([[-.105, .03, .06], [-.135, .11, .17], [-.13, .15, .27], [0, .155, .30], [.13, .15, .27], [.135, .11, .17], [.105, .03, .06]], .0135, STEEL, 'metal', 40, 12); k.tube([[-.095, .1525, .285], [0, .155, .300], [.095, .1525, .285]], .019, '#9a6647', 'matte', 20, 14); for (let i = -4; i <= 4; i++) k.torus(.0195, .0022, '#80523a', [i * .02, .1545, .2995 - Math.abs(i) * .0026], [0, Math.PI / 2, 0], 'matte', 6.2832, 16)
  if (held) { hand(k, { at: [.030, .155, .299], f: [-.12, -.35, -1], n: [0, -1, .35], s: 1.22, elbow: [.34, -.30, .86] }); hand(k, { at: [0, -.012, -.335], f: [1, .10, -.12], n: [-.1, 1, 0], pose: 'wide', left: true, s: 1.22, hold: { x: .006, y: -.050, z: -.030 }, elbow: [-.52, -.36, .10] }) }
  g.add(k.build())
  const fk = new Kit(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; fk.box(.056, .006, .012, '#e39a86', [Math.cos(a) * .034, 0, Math.sin(a) * .034], [.5, -a, 0], 'satin', .002) } fk.cyl(.015, .015, .016, '#f0c667', [0, .004, 0], [0, 0, 0], 'gloss', 14); const fan = fk.build(); fan.position.set(0, .220, .01); g.add(fan)
  const nk = new Kit(); nk.box(.005, .004, .03, '#d3261f', [0, 0, -.011], [0, 0, 0], 'satin', .001); const needle = nk.build(); needle.position.set(0, .155, .174); g.add(needle)
  const bk = new Kit(); bk.lathe([[0, 0], [.075, .008], [.112, .06], [.118, .15], [.095, .24], [.05, .285], [0, .29]], CREAM, undefined, [Math.PI / 2, 0, 0], [1.05, 1, .9], 'matte', 32); bk.box(.008, .012, .24, '#a08a70', [0, .104, .14], [0, 0, 0], 'satin', .003); for (const z of [.07, .19]) bk.add(new THREE.TorusGeometry(z < .1 ? .1135 : .1125, .0045, 8, 40), '#c98a76', [0, 0, z], [0, 0, 0], [1.05, .9, 1], 'satin'); const bag = bk.build(); bag.position.set(0, -.045, .125); g.add(bag)
  const nozzle = new THREE.Object3D(); nozzle.position.set(0, .012, -.64); g.add(nozzle)
  g.userData = { fan, needle, bag, nozzle, fill(v) { needle.rotation.set(.35, 0, 0); needle.rotateY(2.1 - v * 4.2); const s = .78 + v * .55; bag.scale.set(s, s, .85 + v * .35) } }; return g
}

/** a cooper's pail: staves, two iron hoops, a wire bail with a turned grip. The pail hangs from the bail, so it can tip on its own */
function bucket(held) {
  const g = new THREE.Group(), body = new THREE.Group(), k = new Kit(), n = 15, H = .25, r0 = .112, r1 = .142, r = rng(8)
  for (let i = 0; i < n; i++) { const w = 6.2832 / n, L = (pts, a, b) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 3, a, b), dy = (r() - .5) * .007, c = STAVE[i % 5]; k.add(L([[r0, 0], [r0 + (r1 - r0) * .5, H * .5], [r1, H + dy - .004], [r1 - .003, H + dy], [r1 - .013, H + dy], [r1 - .016, H + dy - .005]], i * w + .003, w - .006), c, [0, 0, 0], undefined, 1, 'wood', .10); k.add(L([[r1 - .016, H + dy - .005], [r0 - .012, .016]], i * w, w), '#9a6b42', [0, 0, 0], undefined, 1, 'wood', .08) }
  k.lathe([[r0 - .004, .004], [r1 - .006, H - .01]], '#7d5533', undefined, undefined, 1, 'matte', 40); k.cyl(r0 - .010, r0 - .010, .012, '#8f6239', [0, .014, 0], [0, 0, 0], 'matte', 30); k.cyl(r0 - .002, r0 - .002, .006, '#8f6239', [0, .004, 0], [0, 0, 0], 'matte', 30)
  for (const y of [.045, .195]) { const q = r0 + (r1 - r0) * y / H + .0012; k.lathe([[q, y - .011], [q + .0045, y - .010], [q + .0055, y + .010], [q + .0015, y + .011]], IRON, undefined, undefined, 1, 'metal', 44); k.ball(.0052, '#83858f', [Math.cos(.7) * (q + .005), y, Math.sin(.7) * (q + .005)], 1, 'metal', 8) }
  for (const s of [-1, 1]) { k.box(.012, .052, .034, IRON, [s * (r1 + .003), H - .018, 0], [0, 0, 0], 'metal', .004); k.torus(.010, .0036, '#83858f', [s * (r1 + .012), H - .010, 0], [0, 0, 0], 'metal', 6.2832, 16) }
  body.add(k.build())
  const w = new Kit(); w.cyl(1, 1, .004, '#8fd0d2', [0, 0, 0], [0, 0, 0], 'satin', 40); w.torus(.985, .012, '#d9f1ee', [0, .002, 0], [Math.PI / 2, 0, 0], 'satin', 6.2832, 40); const water = w.build(false); body.add(water)
  const hinge = new THREE.Group(); hinge.position.y = H - .010; body.position.y = -(H - .010); hinge.add(body); g.add(hinge)
  if (held) { const h = new Kit(); hand(h, { at: [-.030, .004, .02], f: [.62, -.12, -.40], n: [.05, 1, .12], pose: 'offer', left: true, hold: { x: 0, y: -.022, z: -.02 }, elbow: [-.52, -.62, .02] }); const help = h.build(); help.position.y = 0; help.visible = false; body.add(help); g.userData.help = help }
  const bail = new THREE.Group(), b = new Kit(), A = r1 + .012, pts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; pts.push([Math.cos(a) * A, Math.sin(a) ** .8 * .150, 0]) } b.tube(pts, .0042, '#83858f', 'metal', 44, 10); b.lathe([[.0, -.050], [.0125, -.050], [.0165, -.036], [.0145, 0], [.0165, .036], [.0125, .050], [0, .050]], '#c08a55', [0, .150, 0], [0, 0, Math.PI / 2], 1, 'matte', 22)
  if (held) hand(b, { at: [.004, .150, 0], f: [-.10, -.42, -1], n: [0, -1, .42], elbow: [.30, -.22, .85] })
  bail.add(b.build()); bail.position.y = H - .010; g.add(bail); g.userData = { ...g.userData, body: hinge, bail, water, H, tip(v) { hinge.rotation.x = -v }, fill(v, t = 0) { water.visible = v > .015; const y = .03 + (H - .055) * v, q = r0 - .012 + (r1 - r0) * y / H; water.position.y = y; water.scale.set(q, 1, q); water.rotation.set(Math.sin(t * 2.3) * .025, 0, Math.cos(t * 1.9) * .025) } }
  g.userData.fill(1); const lip = new THREE.Object3D(); lip.position.set(0, 0, -r1); hinge.add(lip); g.userData.lip = lip; if (!held) { bail.rotation.x = 1.36; bail.position.z = .002 } return g
}

/** one bite of each food */
export function food(id) {
  const k = new Kit(), r = rng(id.length * 7)
  if (id === 'hay') { for (let i = 0; i < 46; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * .020; k.cyl(.0016, .0020, .13 + r() * .05, ['#e3c15c', '#cfa642', '#eed484', '#b9a24a'][i % 4], [(r() - .5) * .01, .020 + Math.sin(a) * q, Math.cos(a) * q], [0, (r() - .5) * .5, Math.PI / 2 + (r() - .5) * .35], 'satin', 5) } k.torus(.0215, .003, '#a9774b', [0, .020, 0], [0, Math.PI / 2, 0], 'matte', 6.2832, 20) }
  if (id === 'apple') { k.lathe([[0, .010], [.012, .002], [.024, .003], [.034, .018], [.037, .036], [.031, .055], [.018, .064], [.007, .058], [0, .054]], '#d9473c', undefined, undefined, 1, 'satin', 30); k.tube([[0, .054, 0], [.002, .068, 0], [.008, .080, .002]], .0018, '#6b452a', 'matte', 8, 6); k.lathe([[0, 0], [.009, .012], [.008, .024], [0, .034]], '#7db556', [.008, .074, .001], [0, 0, -1.1], [1, 1, .22], 'satin', 12) }
  if (id === 'cake') { k.lathe([[0, 0], [.026, 0], [.034, .030], [.033, .033], [0, .033]], '#d9a66a', undefined, undefined, 1, 'matte', 28); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.cyl(.0022, .0026, .031, '#c08b50', [Math.cos(a) * .0305, .016, Math.sin(a) * .0305], [Math.sin(a) * .25, 0, -Math.cos(a) * .25], 'matte', 6) } k.lathe([[.036, .031], [.037, .038], [.030, .048], [.016, .056], [0, .058]], '#fbf0db', undefined, undefined, 1, 'satin', 28); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4; k.ball(.0075, '#6fae52', [Math.cos(a) * .0085, .0585, Math.sin(a) * .0085], [1, .35, 1], 'satin', 12) } }
  return k.build()
}

/** a willow basket: woven bands over uprights, a braided rim and a tall handle; what is inside shows how much food you have */
function basket(held) {
  const g = new THREE.Group(), k = new Kit(), rows = 9, n = 22, W = ['#cfa066', '#bd8b52', '#d9ae76'], R0 = (y) => .115 + y * .22
  for (let j = 0; j < rows; j++) { const y = .014 + j * .0155, q = R0(y), pts = []; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * 6.2832; pts.push([Math.cos(a) * (q + (i % 2 ? 1 : -1) * (j % 2 ? 1 : -1) * .0042) * 1.12, y, Math.sin(a) * (q + (i % 2 ? 1 : -1) * (j % 2 ? 1 : -1) * .0042) * .88]) } k.tube(pts, .0086, W[j % 3], 'matte', n * 4, 6) }
  for (let i = 0; i < n; i++) { const a = (i + .25) / n * 6.2832, q = R0(.07); k.cyl(.0042, .0042, .145, '#a87848', [Math.cos(a) * q * 1.12, .072, Math.sin(a) * q * .88], [Math.sin(a) * .22, 0, -Math.cos(a) * .22], 'matte', 6) }
  const rim = R0(.158); for (const s of [0, 1]) { const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, w = a * 13 + s * Math.PI; pts.push([Math.cos(a) * (rim + Math.cos(w) * .006) * 1.12, .158 + Math.sin(w) * .006, Math.sin(a) * (rim + Math.cos(w) * .006) * .88]) } k.tube(pts, .0075, s ? '#b98650' : '#d6a86e', 'matte', 150, 7) }
  k.add(new THREE.CylinderGeometry(R0(.0) - .004, R0(0) - .004, .012, 30).scale(1.12, 1, .88), '#a87848', [0, .010, 0]); k.lathe([[R0(.01) - .006, .012], [R0(.15) - .008, .150]], '#8f653c', undefined, undefined, [1.12, 1, .88], 'matte', 34)
  for (const s of [0, 1]) { const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40, w = i * .75 + s * Math.PI; pts.push([Math.cos(a) * (rim * 1.12) + Math.cos(w) * .0055 * Math.cos(a), .12 + Math.sin(a) ** .75 * .215 + Math.cos(w) * .0055 * Math.sin(a), Math.sin(w) * .0055]) } k.tube(pts, .0066, s ? '#b98650' : '#d6a86e', 'matte', 100, 7) }
  if (held) hand(k, { at: [0, .335, 0], f: [.14, -.42, -1], n: [0, -1, .42], left: true, elbow: [-.26, .02, .85] })
  g.add(k.build()); const heap = {}
  for (const id of ['hay', 'apple', 'cake']) { const o = new THREE.Group(), r = rng(5); const bits = []; for (let i = 0; i < (id === 'hay' ? 9 : 8); i++) { const m = food(id), a = i * 2.4, q = Math.sqrt(i / 8) * (id === 'hay' ? .042 : .074); m.position.set(Math.cos(a) * q * 1.1, id === 'hay' ? .118 + (8 - i) * .006 : .090 + (i < 3 ? .035 : 0), Math.sin(a) * q * .85); m.rotation.set((r() - .5) * .5, r() * 6, (r() - .5) * .5); if (id === 'hay') m.scale.setScalar(.92); o.add(m); bits.push(m) } o.visible = false; o.userData.bits = bits; g.add(o); heap[id] = o }
  g.userData = { heap, fill(F, cur) { let id = F[cur] > 0 ? cur : Object.keys(F).find(q => F[q] > 0); for (const q in heap) { heap[q].visible = q === id; if (q === id) heap[q].userData.bits.forEach((b, i) => { b.visible = i < Math.min(9, F[q]) }) } } }; return g
}

const MAKE = { vac, bucket, basket }
export const makeItem = (id, held = false) => MAKE[id](held)
/** the right hand holding out a piece of food */
export function offering() { const g = new THREE.Group(), k = new Kit(); hand(k, { at: [0, 0, 0], f: [-.28, .10, -1], n: [0, 1, .10], pose: 'offer', hold: { x: .008, y: -.018, z: -.045 }, elbow: [.20, -.16, .52] }); g.add(k.build()); return g }
/** an open hand reaching out to pat or to take something */
export function reaching() { const g = new THREE.Group(), k = new Kit(); hand(k, { at: [0, 0, 0], f: [-.25, .05, -1], n: [-.15, -1, 0], pose: 'rest', hold: { x: 0, y: -.02, z: -.04 }, elbow: [.22, -.20, .52] }); g.add(k.build()); return g }
