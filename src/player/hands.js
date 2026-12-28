// Hands and forearms. The hand is a real scanned-style mesh (MIT, see hand-data.js); fingers are posed joint by joint, once, when an item is built.
// Hand space: fingers point to -z, the palm faces -y, the thumb is on -x, the origin is the middle of the palm. Metres.
import * as THREE from 'three'
import { V3, clamp, lerp, noise3 } from '../core/util.js'
import { JOINTS, POS, JO, WE, IDX } from './hand-data.js'

const un = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer) }
const FING = ['index', 'middle', 'ring', 'pinky'], J = (n) => new V3(...JOINTS[n].slice(1)), DEG = Math.PI / 180
const SKIN = '#eab791', BLUSH = '#dd8d6f', NAIL = '#f1c3ae', PALE = '#f3c9a8'

/** mesh once more divided, so silhouettes are round: { p, j, w, idx } */
let M; function mesh() {
  if (M) return M; const p = [...un(POS, Int16Array)].map(v => v / 2e5), jo = [...un(JO, Uint8Array)], we = [...un(WE, Uint8Array)].map(v => v / 255), idx = un(IDX, Uint16Array), n = p.length / 3, W = Array.from({ length: n }, (_, i) => { const o = {}; for (let k = 0; k < 4; k++) if (we[i * 4 + k] > 0) o[jo[i * 4 + k]] = (o[jo[i * 4 + k]] || 0) + we[i * 4 + k]; return o })
  const V = Array.from({ length: n }, (_, i) => new V3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])), E = new Map(), op = new Map(), nb = V.map(() => new Set()), out = [], k = (a, b) => a < b ? a * 65536 + b : b * 65536 + a
  for (let i = 0; i < idx.length; i += 3) for (let q = 0; q < 3; q++) { const a = idx[i + q], b = idx[i + (q + 1) % 3], c = idx[i + (q + 2) % 3]; nb[a].add(b); nb[b].add(a); const e = k(a, b); (op.get(e) || op.set(e, []).get(e)).push(c) }
  const V2 = V.map((v, i) => { const N = [...nb[i]], rim = N.some(q => op.get(k(i, q)).length < 2); if (rim) return v.clone(); const B = N.length === 3 ? 3 / 16 : 3 / (8 * N.length), s = new V3(); for (const q of N) s.add(V[q]); return v.clone().multiplyScalar(1 - B * N.length).addScaledVector(s, B) }), W2 = [...W]
  const mid = (a, b) => { const e = k(a, b); if (E.has(e)) return E.get(e); const o = op.get(e), v = o.length < 2 ? V[a].clone().add(V[b]).multiplyScalar(.5) : V[a].clone().add(V[b]).multiplyScalar(3 / 8).addScaledVector(V[o[0]], 1 / 8).addScaledVector(V[o[1]], 1 / 8), w = {}; for (const s of [W[a], W[b]]) for (const q in s) w[q] = (w[q] || 0) + s[q] / 2; V2.push(v); W2.push(w); E.set(e, V2.length - 1); return V2.length - 1 }
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a); out.push(a, x, z, b, y, x, c, z, y, x, y, z) }
  return M = { V: V2, W: W2, idx: out }
}

/** degrees of bend at the knuckle, middle and last joint for index, middle, ring, little finger; thumb: [swing across the palm, bend, bend]; spread fans the fingers */
export const POSE = {
  grip: { f: [[58, 78, 42], [64, 80, 44], [68, 80, 44], [70, 78, 42]], thumb: [34, 26, 30], spread: 0 },
  wide: { f: [[34, 52, 30], [38, 54, 32], [42, 54, 32], [44, 52, 30]], thumb: [30, 14, 18], spread: 2 },
  offer: { f: [[10, 20, 12], [13, 22, 14], [17, 25, 16], [21, 28, 18]], thumb: [4, 8, 10], spread: 3 },
  rest: { f: [[12, 18, 10], [15, 22, 12], [19, 26, 14], [22, 28, 16]], thumb: [12, 10, 12], spread: 2 },
}
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4()
const about = (p, ax, a) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(_r.makeRotationAxis(ax, a)).multiply(_m.makeTranslation(-p.x, -p.y, -p.z))
function bones(pose) {
  const B = {}, id = new THREE.Matrix4(), dn = new V3(0, -1, 0); for (const n in JOINTS) B[JOINTS[n][0]] = id
  FING.forEach((f, i) => { const a = J(`${f}-finger-phalanx-proximal`), b = J(`${f}-finger-phalanx-intermediate`), c = J(`${f}-finger-phalanx-distal`), ax = b.clone().sub(a).normalize().cross(dn).normalize(), [x, y, z] = pose.f[i]
    const m1 = about(a, new V3(0, 1, 0), (1.5 - i) * -(pose.spread || 0) * DEG).multiply(about(a, ax, x * DEG)), m2 = m1.clone().multiply(about(b, ax, y * DEG)), m3 = m2.clone().multiply(about(c, ax, z * DEG))
    B[JOINTS[`${f}-finger-phalanx-proximal`][0]] = m1; B[JOINTS[`${f}-finger-phalanx-intermediate`][0]] = m2; B[JOINTS[`${f}-finger-phalanx-distal`][0]] = m3; B[JOINTS[`${f}-finger-tip`][0]] = m3 })
  { const a = J('thumb-metacarpal'), b = J('thumb-phalanx-proximal'), c = J('thumb-phalanx-distal'), d = J('thumb-tip'), [x, y, z] = pose.thumb, dir = c.clone().sub(b).normalize(), across = new V3(.62, -.72, -.1).normalize(), ax = dir.clone().cross(across).normalize()
    const m1 = about(a, ax, x * DEG), m2 = m1.clone().multiply(about(b, ax, y * DEG)), m3 = m2.clone().multiply(about(c, ax, z * DEG)); B[JOINTS['thumb-metacarpal'][0]] = m1; B[JOINTS['thumb-phalanx-proximal'][0]] = m2; B[JOINTS['thumb-phalanx-distal'][0]] = B[JOINTS['thumb-tip'][0]] = m3; void d }
  return B
}
/** one posed hand as a coloured geometry; left hands are the mirror image */
export function handGeo(pose = 'grip', left = false) {
  const { V, W, idx } = mesh(), B = bones(typeof pose === 'string' ? POSE[pose] : pose), P = new Float32Array(V.length * 3), C = new Float32Array(V.length * 3), v = new V3(), o = new V3(), c = new THREE.Color(), s = new THREE.Color(SKIN), bl = new THREE.Color(BLUSH), nl = new THREE.Color(NAIL), pa = new THREE.Color(PALE)
  const id = (n) => JOINTS[n][0], tips = [...FING.map(f => [`${f}-finger-phalanx-distal`, `${f}-finger-tip`]), ['thumb-phalanx-distal', 'thumb-tip']], kn = FING.flatMap(f => [J(`${f}-finger-phalanx-proximal`), J(`${f}-finger-phalanx-intermediate`)]), nails = tips.map(([a, b]) => { const A = J(a), T = J(b), d = T.clone().sub(A).normalize(), up = new V3(0, 1, 0); if (a[0] === 't') up.set(-.55, .80, .2).normalize(); up.addScaledVector(d, -up.dot(d)).normalize(); return { c: A.lerp(T, a[0] === 't' ? .92 : .80), d, up, sd: d.clone().cross(up) } })
  V.forEach((q, i) => {
    v.set(0, 0, 0); for (const k in W[i]) v.addScaledVector(o.copy(q).applyMatrix4(B[k]), W[i][k]); P.set([left ? -v.x : v.x, v.y, v.z], i * 3)
    let w = 0; for (const [a, b] of tips) w += (W[i][id(a)] || 0) * .45 + (W[i][id(b)] || 0); let r = clamp(w) * .55; for (const K of kn) { const d = o.copy(q).sub(K); if (d.y > 0) r = Math.max(r, .42 * clamp(1 - d.length() / .017)) }
    c.copy(s).lerp(pa, clamp(-q.y * 26 - .35) * .6).lerp(bl, clamp(r + noise3(q.x * 60, q.y * 60, q.z * 60) * .10)); for (const n of nails) { o.copy(q).sub(n.c); const x = o.dot(n.sd) / .0056, z = o.dot(n.d) / .0074, h = o.dot(n.up); if (h > .002 && x * x + z * z < 1) c.lerp(nl, .8) } C.set([c.r, c.g, c.b], i * 3) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); const I = [...idx]; if (left) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.setIndex(I); g.computeVertexNormals(); return g
}

/** a tube through points with its own width, flatness and colour at every step; folds adds soft creases */
function limb(rows, seg = 30, folds = 0, seed = 1) {
  const cv = new THREE.CatmullRomCurve3(rows.map(r => r.p)), n = (rows.length - 1) * 8, P = [], C = [], I = [], c = new THREE.Color(), a = new THREE.Color(), t = new V3(), x = new V3(), y = new V3()
  for (let i = 0; i <= n; i++) { const u = i / n, f = u * (rows.length - 1), k = Math.min(rows.length - 2, Math.floor(f)), q = f - k, A = rows[k], Z = rows[k + 1], c0 = cv.getPoint(u), rx = lerp(A.r, Z.r, q), ry = rx * lerp(A.sq ?? 1, Z.sq ?? 1, q); cv.getTangent(u, t); x.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); y.crossVectors(t, x)
    c.set(A.c).lerp(a.set(Z.c), q); for (let j = 0; j <= seg; j++) { const g = j / seg * Math.PI * 2, fold = folds ? 1 + folds * noise3(Math.cos(g) * 1.6 + seed, Math.sin(g) * 1.6, u * 9 + Math.sin(g + seed) * 1.4) : 1; P.push(c0.x + (x.x * Math.cos(g) * rx + y.x * Math.sin(g) * ry) * fold, c0.y + (x.y * Math.cos(g) * rx + y.y * Math.sin(g) * ry) * fold, c0.z + (x.z * Math.cos(g) * rx + y.z * Math.sin(g) * ry) * fold); const m = folds ? .90 + .22 * clamp((fold - 1) / folds * .8 + .45) : 1; C.push(c.r * m, c.g * m, c.b * m) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const q = i * (seg + 1) + j; I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g
}
/** where a held bar sits in hand space */
export const GRIP = new V3(.012, -.030, -.040)
/**
 * Adds a hand and forearm to a Kit.  at: the thing held (a bar's centre), f: where the fingers point, n: where the palm faces,
 * elbow: a point the forearm runs to. All in the kit's space; s scales the hand to it.
 */
export function hand(k, { at, f, n, pose = 'grip', left = false, s = 1, elbow, hold = GRIP }) {
  const Z = new V3(...f).normalize().negate(), Y = new V3(...n).negate(); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); const X = new V3().crossVectors(Y, Z), G = new V3(left ? -hold.x : hold.x, hold.y, hold.z).multiplyScalar(s), m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(0, 0, 0); m.setPosition(new V3(...at).sub(G.applyMatrix4(m))); m.scale(new V3(s, s, s))
  const inv = m.clone().invert(), E = new V3(...elbow).applyMatrix4(inv), w = J('wrist'); if (left) w.x *= -1; w.y -= .003; const d = E.clone().sub(w), L = d.length(); d.normalize(); const back = new V3(0, 0, 1), at2 = (t) => { const q = w.clone().addScaledVector(back, Math.min(t, .05) * .75).addScaledVector(d, Math.max(0, t - .02)); return q }
  const cuff = '#e9dcc0', cloth = '#7fa39c', fold = '#91b3aa', len = Math.min(L, .95)
  k.pushM(m); k.add(handGeo(pose, left), '#fff', undefined, undefined, 1, 'satin')
  k.add(limb([{ p: at2(-.012), r: .019, sq: .74, c: SKIN }, { p: at2(.010), r: .0238, sq: .76, c: SKIN }, { p: at2(.035), r: .0262, sq: .80, c: SKIN }, { p: at2(.075), r: .0300, sq: .85, c: SKIN }, { p: at2(.12), r: .0350, sq: .9, c: SKIN }, { p: at2(.17), r: .038, sq: .92, c: SKIN }]), '#fff', undefined, undefined, 1, 'satin')
  // a rolled sleeve: pale lining turned out, then the cloth, creased
  k.add(limb([{ p: at2(.108), r: .036, sq: .92, c: cloth }, { p: at2(.106), r: .046, sq: .94, c: fold }, { p: at2(.118), r: .0505, sq: .95, c: fold }, { p: at2(.142), r: .0505, sq: .95, c: fold }, { p: at2(.150), r: .046, sq: .95, c: cloth }], 34, .035, 2), '#fff', undefined, undefined, 1, 'satin')
  k.add(limb([{ p: at2(.138), r: .0475, sq: .95, c: cuff }, { p: at2(.146), r: .0515, sq: .95, c: cuff }, { p: at2(.156), r: .0505, sq: .95, c: cuff }, { p: at2(.160), r: .046, sq: .95, c: cloth }], 34, .02, 4), '#fff', undefined, undefined, 1, 'satin')
  k.add(limb([{ p: at2(.15), r: .0465, sq: .95, c: cloth }, { p: at2(.20), r: .051, sq: .96, c: cloth }, { p: at2(.28), r: .056, sq: .96, c: cloth }, { p: at2(.38), r: .060, sq: .97, c: cloth }, { p: at2(Math.max(.45, len)), r: .070, sq: .97, c: cloth }], 34, .075, 7), '#fff', undefined, undefined, 1, 'satin'); k.pop()
}
