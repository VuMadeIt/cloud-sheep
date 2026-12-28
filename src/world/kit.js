// Little modelling kit: stack primitives with colours, get back one merged mesh per finish.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { patch, U, GLSL_NOISE, rng, harmonize } from '../core/util.js'

// Finishes are all matte. Each surface gets a slow warm-cool wash like gouache, and wood gets a few brushed grain lines.
const INST = `vO=position; vG=grain;
#ifdef USE_INSTANCING
 vO=position*length(instanceMatrix[0].xyz)+instanceMatrix[3].xyz*7.;
#endif`
const RIM = '{ float rm=1.-max(dot(normalize(vViewPosition),normal),0.); outgoingLight+=diffuseColor.rgb*uRim*rm*rm*rm*.38; }'
const paint = (key, extra = '') => ({ key, uniforms: { uRim: U.uRim }, pars: 'attribute vec4 grain; varying vec3 vO; varying vec4 vG;', begin: INST, fpars: `varying vec3 vO; varying vec4 vG; uniform vec3 uRim; ${GLSL_NOISE}`, end: RIM,
  color: `{ float wa=vnoise(vO*1.9)*.6+vnoise(vO*5.3+3.)*.4; vec3 c=diffuseColor.rgb; c=mix(c*vec3(.86,.87,.97),c*vec3(1.09,1.05,.97),smoothstep(.25,.75,wa)); ${extra} diffuseColor.rgb=c; }` })
const lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o })
const matte = patch(lam(), paint('matte'))
export const MATS = { matte, plaster: matte, gloss: matte, satin: matte, metal: matte,
  wood: patch(lam(), paint('wood', `vec3 q=vG.xyz+vG.w*17.; float g=vnoise(vec3(q.x*15.+vnoise(q*vec3(3.,1.,3.))*1.6,q.y*1.0,q.z*15.)); float fd=1.-smoothstep(.035,.16,length(fwidth(vO))); c*=1.-.17*smoothstep(.52,.74,g)*fd; c*=.95+.10*vG.w;`)),
  stone: patch(lam(), paint('stone', `float m=vnoise(vO*7.); c*=.93+.13*smoothstep(.35,.65,m); c=mix(c,c*vec3(.90,1.02,.84),smoothstep(.55,.8,vnoise(vO*3.1+9.))*.6);`)),
  glow: lam(),
  ink: new THREE.MeshBasicMaterial({ vertexColors: true }), // eyes: the same soft black in any light
}
// windows and lanterns wake up at night
MATS.glow.onBeforeCompile = (s) => { s.uniforms.uNight = U.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.45,1.0,.52)*(.12+uNight*1.9);') }

const _c = new THREE.Color(), r = rng(5)
export class Kit {
  constructor() { this.b = {}; this.stack = [new THREE.Matrix4()] }
  get top() { return this.stack[this.stack.length - 1] }
  push(p = [0, 0, 0], rot = [0, 0, 0], s = 1) { this.stack.push(this.top.clone().multiply(mtx(p, rot, s))); return this }
  pushM(m) { this.stack.push(this.top.clone().multiply(m)); return this }
  pop() { this.stack.pop(); return this }
  add(g, color, p = [0, 0, 0], rot = [0, 0, 0], s = 1, mat = 'matte', vary = 0) {
    g = g.index ? g.toNonIndexed() : g.clone()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'grain'].includes(k)) g.deleteAttribute(k)
    if (!g.attributes.grain) { // xyz: own coordinates with y along the longest side, w: a random per part
      g.computeBoundingBox(); const bb = g.boundingBox, P = g.attributes.position, sx = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z], L = sx.indexOf(Math.max(...sx)), o = L === 1 ? [0, 1, 2] : L === 0 ? [1, 0, 2] : [0, 2, 1], a = new Float32Array(P.count * 4), id = r(), sc = Array.isArray(s) ? 1 : s
      for (let i = 0; i < P.count; i++) { const v = [P.getX(i) * sc, P.getY(i) * sc, P.getZ(i) * sc]; a[i * 4] = v[o[0]]; a[i * 4 + 1] = v[o[1]]; a[i * 4 + 2] = v[o[2]]; a[i * 4 + 3] = id } g.setAttribute('grain', new THREE.BufferAttribute(a, 4)) }
    const m = this.top.clone().multiply(mtx(p, rot, s)); g.applyMatrix4(m)
    if (m.determinant() < 0) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i += 3) for (const A of [P, N]) for (const f of ['X', 'Y', 'Z']) { const t = A['get' + f](i); A['set' + f](i, A['get' + f](i + 1)); A['set' + f](i + 1, t) } }
    if (!g.attributes.color) {
      _c.copy(harmonize(color)); if (vary) _c.multiplyScalar(1 + (r() * 2 - 1) * vary)
      const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    }
    (this.b[mat] ||= []).push(g); return this
  }
  box(w, h, d, color, p, rot, mat = 'matte', rad = 0.03, vary = 0) { if (mat === 'matte') mat = 'wood'; return this.add(new RoundedBoxGeometry(w, h, d, rad > .045 ? 3 : rad > .018 ? 2 : 1, Math.min(rad, w * .49, h * .49, d * .49)), color, p, rot, 1, mat, vary) }
  cyl(r1, r2, h, color, p, rot, mat = 'matte', seg = 28, vary = 0) { if (mat === 'matte') mat = 'wood'; return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, p, rot, 1, mat, vary) }
  ball(rad, color, p, s = 1, mat = 'matte', seg = 20) { seg = Math.max(seg, rad > .16 ? 28 : rad > .07 ? 20 : rad > .03 ? 14 : 9); return this.add(new THREE.SphereGeometry(rad, seg, Math.ceil(seg * .7)), color, p, [0, 0, 0], s, mat) }
  torus(R, t, color, p, rot, mat = 'gloss', arc = Math.PI * 2, seg = 40) { return this.add(new THREE.TorusGeometry(R, t, 10, seg, arc), color, p, rot, 1, mat) }
  tube(pts, rad, color, mat = 'matte', seg = 24, rs = 8) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, rad, rs), color, undefined, undefined, 1, mat) }
  lathe(pts, color, p, rot, s = 1, mat = 'matte', seg = 36) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg), color, p, rot, s, mat) }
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
