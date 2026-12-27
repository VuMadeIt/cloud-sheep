// Little modelling kit: stack primitives with colours, get back one merged mesh per finish.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { patch, U, GLSL_NOISE, rng } from '../core/util.js'

const grain = (amt, scale) => ({ key: 'grain' + amt + scale, uniforms: {}, pars: 'varying vec3 vO;', begin: 'vO=position;', fpars: `varying vec3 vO; ${GLSL_NOISE}`,
  color: `{ float n=fbm(vO*${scale.toFixed(1)}); float m=vnoise(vO*vec3(38.,3.5,38.)); diffuseColor.rgb*=${(1 - amt).toFixed(2)}+${(amt * 2).toFixed(2)}*(n*.7+m*.3); }` })
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
export const MATS = {
  matte: patch(std({ roughness: 0.82, envMapIntensity: 0.55 }), grain(0.16, 5)),
  stone: patch(std({ roughness: 0.9, envMapIntensity: 0.45 }), grain(0.22, 9)),
  gloss: std({ roughness: 0.26, metalness: 0.0, envMapIntensity: 1.0 }),
  satin: std({ roughness: 0.5, envMapIntensity: 0.8 }),
  metal: std({ roughness: 0.3, metalness: 0.75, envMapIntensity: 1.3 }),
  glow: std({ roughness: 0.6 }),
}
// windows and lanterns wake up at night
MATS.glow.onBeforeCompile = (s) => { s.uniforms.uNight = U.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.5,1.0,.45)*(.10+uNight*2.6);') }

const _c = new THREE.Color(), r = rng(5)
export class Kit {
  constructor() { this.b = {}; this.stack = [new THREE.Matrix4()] }
  get top() { return this.stack[this.stack.length - 1] }
  push(p = [0, 0, 0], rot = [0, 0, 0], s = 1) { this.stack.push(this.top.clone().multiply(mtx(p, rot, s))); return this }
  pushM(m) { this.stack.push(this.top.clone().multiply(m)); return this }
  pop() { this.stack.pop(); return this }
  add(g, color, p = [0, 0, 0], rot = [0, 0, 0], s = 1, mat = 'matte', vary = 0) {
    g = g.index ? g.toNonIndexed() : g.clone()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k)
    const m = this.top.clone().multiply(mtx(p, rot, s)); g.applyMatrix4(m)
    if (m.determinant() < 0) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i += 3) for (const A of [P, N]) for (const f of ['X', 'Y', 'Z']) { const t = A['get' + f](i); A['set' + f](i, A['get' + f](i + 1)); A['set' + f](i + 1, t) } }
    if (!g.attributes.color) {
      _c.set(color); if (vary) _c.multiplyScalar(1 + (r() * 2 - 1) * vary)
      const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    }
    (this.b[mat] ||= []).push(g); return this
  }
  box(w, h, d, color, p, rot, mat = 'matte', rad = 0.03, vary = 0) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(rad, w * .49, h * .49, d * .49)), color, p, rot, 1, mat, vary) }
  cyl(r1, r2, h, color, p, rot, mat = 'matte', seg = 20, vary = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, p, rot, 1, mat, vary) }
  ball(rad, color, p, s = 1, mat = 'matte', seg = 20) { return this.add(new THREE.SphereGeometry(rad, seg, Math.ceil(seg * .7)), color, p, [0, 0, 0], s, mat) }
  torus(R, t, color, p, rot, mat = 'gloss', arc = Math.PI * 2, seg = 40) { return this.add(new THREE.TorusGeometry(R, t, 10, seg, arc), color, p, rot, 1, mat) }
  tube(pts, rad, color, mat = 'matte', seg = 24, rs = 8) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, rad, rs), color, undefined, undefined, 1, mat) }
  lathe(pts, color, p, rot, s = 1, mat = 'matte', seg = 28) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg), color, p, rot, s, mat) }
  geo() { const o = {}; for (const k in this.b) o[k] = mergeGeometries(this.b[k]); return o }
  build(shadow = true) {
    const g = new THREE.Group()
    for (const [k, geo] of Object.entries(this.geo())) { const m = new THREE.Mesh(geo, MATS[k]); m.castShadow = shadow; m.receiveShadow = true; g.add(m) }
    return g
  }
}
const e = new THREE.Euler(), q = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3()
export const mtx = (p, rot, s) => new THREE.Matrix4().compose(v1.set(...p), q.setFromEuler(e.set(...rot)), Array.isArray(s) ? v2.set(...s) : v2.setScalar(s))
export const at = (obj, m) => { obj.applyMatrix4(m); obj.updateMatrixWorld(true); return obj }
export { mergeGeometries, RoundedBoxGeometry }
