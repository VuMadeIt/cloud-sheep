// Little modelling kit: stack primitives with colours, get back one merged mesh per finish.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { patch, U, GLSL_NOISE, rng } from '../core/util.js'

// bump from any height value 'gH' the colour code leaves behind
const BUMP = (k) => `{ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float hx=dFdx(gH),hy=dFdy(gH); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2)*${k}); }`
const INST = `vO=position; vG=grain;
#ifdef USE_INSTANCING
 vO=position*length(instanceMatrix[0].xyz)+instanceMatrix[3].xyz*7.;
#endif`
const base = (key, color, bump, extra = '') => ({ key, uniforms: {}, pars: 'attribute vec4 grain; varying vec3 vO; varying vec4 vG;', begin: INST, fpars: `varying vec3 vO; varying vec4 vG; ${GLSL_NOISE} float gH;`, color, fnormal: bump ? BUMP(bump) : '', end: extra })
const FADE = 'float fw=length(fwidth(vO)); float f1=1.-smoothstep(.2,.7,fw*60.), f2=1.-smoothstep(.2,.7,fw*190.);'
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
export const MATS = {
  matte: patch(std({ roughness: 0.84, envMapIntensity: 0.5 }), base('matte', `{ ${FADE} float n=fbm(vO*6.), m=mix(.5,vnoise(vO*60.),f1), k=mix(.5,vnoise(vO*190.),f2); diffuseColor.rgb*=.80+.22*n+.12*m+.10*k; gH=n*.3+m*.18+k*.08; }`, '.010')),
  // boards: long fibres, a few knots, worn lighter edges, each plank its own shade
  wood: patch(std({ roughness: 0.74, envMapIntensity: 0.5 }), base('wood', `{ ${FADE} vec3 q=vG.xyz+vG.w*17.; float wob=vnoise(q*vec3(3.,1.1,3.))*2.2; float rr=(q.x*15.+q.z*9.+wob*2.4+vnoise(q*vec3(9.,.6,9.))*2.); float rings=.5+.5*sin(rr*3.1416); rings=mix(rings,vnoise(vec3(q.x*22.,q.y*1.1,q.z*22.)),.45);
      float fib=mix(.5,vnoise(vec3(q.x*95.,q.y*3.2,q.z*95.)),f1), fine=mix(.5,vnoise(vec3(q.x*240.,q.y*9.,q.z*240.)),f2); float kn=smoothstep(.16,.03,length(vec2(fract(q.y*.55+vG.w*3.)-.5,(q.x+q.z)*2.2-.1)));
      vec3 c=diffuseColor.rgb; float l=dot(c,vec3(.33)); float g=rings*.55+fib*.32+fine*.13; c*=.56+.84*g; c=mix(c,c*vec3(.60,.52,.50),kn*.75); c=mix(c,c*vec3(1.12,1.02,.88),smoothstep(.55,.8,rings)*.35); diffuseColor.rgb=c; gH=fib*.42+rings*.25+fine*.16-kn*.2; }`, '.012')),
  plaster: patch(std({ roughness: 0.92, envMapIntensity: 0.4 }), base('plaster', `{ ${FADE} float n=fbm(vO*1.7), m=fbm(vO*9.), s=mix(.5,vnoise(vO*48.),f1); vec3 c=diffuseColor.rgb; c*=.80+.20*n+.12*m; c=mix(c,c*vec3(.93,.86,.74),smoothstep(.45,.7,n)*.6); diffuseColor.rgb=c; gH=m*1.1+s*.30; }`, '.030')),
  stone: patch(std({ roughness: 0.88, envMapIntensity: 0.45 }), base('stone', `{ ${FADE} float n=fbm(vO*3.2), m=fbm(vO*14.), s=mix(.5,vnoise(vO*60.),f1), t=mix(.5,vnoise(vO*190.),f2); vec3 c=diffuseColor.rgb; c*=.60+.42*n+.26*m+.18*s+.10*t; c=mix(c,c*vec3(.52,.50,.48),smoothstep(.66,.74,s)*.45*f1); c=mix(c,min(c*1.45,vec3(.9)),smoothstep(.70,.80,t)*.4*f2); c=mix(c,c*vec3(1.08,1.0,.86),smoothstep(.5,.7,n)*.5); diffuseColor.rgb=c; gH=n*.9+m*.65+s*.22+t*.10; }`, '.022')),
  gloss: patch(std({ roughness: 0.22, metalness: 0.0, envMapIntensity: 1.15 }), base('gloss', `{ float n=fbm(vO*4.); diffuseColor.rgb*=.93+.14*n; gH=0.; }`, '')),
  satin: patch(std({ roughness: 0.46, envMapIntensity: 0.8 }), base('satin', `{ ${FADE} float n=fbm(vO*7.), m=mix(.5,vnoise(vO*60.),f1); diffuseColor.rgb*=.86+.18*n+.09*m; gH=n*.2+m*.08; }`, '.006')),
  metal: patch(std({ roughness: 0.28, metalness: 0.8, envMapIntensity: 1.4 }), base('metal', `{ float n=fbm(vO*9.); diffuseColor.rgb*=.88+.24*n; gH=0.; }`, '')),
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
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'grain'].includes(k)) g.deleteAttribute(k)
    if (!g.attributes.grain) { // xyz: own coordinates with y along the longest side, w: a random per part
      g.computeBoundingBox(); const bb = g.boundingBox, P = g.attributes.position, sx = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z], L = sx.indexOf(Math.max(...sx)), o = L === 1 ? [0, 1, 2] : L === 0 ? [1, 0, 2] : [0, 2, 1], a = new Float32Array(P.count * 4), id = r(), sc = Array.isArray(s) ? 1 : s
      for (let i = 0; i < P.count; i++) { const v = [P.getX(i) * sc, P.getY(i) * sc, P.getZ(i) * sc]; a[i * 4] = v[o[0]]; a[i * 4 + 1] = v[o[1]]; a[i * 4 + 2] = v[o[2]]; a[i * 4 + 3] = id } g.setAttribute('grain', new THREE.BufferAttribute(a, 4)) }
    const m = this.top.clone().multiply(mtx(p, rot, s)); g.applyMatrix4(m)
    if (m.determinant() < 0) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i += 3) for (const A of [P, N]) for (const f of ['X', 'Y', 'Z']) { const t = A['get' + f](i); A['set' + f](i, A['get' + f](i + 1)); A['set' + f](i + 1, t) } }
    if (!g.attributes.color) {
      _c.set(color); if (vary) _c.multiplyScalar(1 + (r() * 2 - 1) * vary)
      const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    }
    (this.b[mat] ||= []).push(g); return this
  }
  box(w, h, d, color, p, rot, mat = 'matte', rad = 0.03, vary = 0) { if (mat === 'matte') mat = 'wood'; return this.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w * .49, h * .49, d * .49)), color, p, rot, 1, mat, vary) }
  cyl(r1, r2, h, color, p, rot, mat = 'matte', seg = 28, vary = 0) { if (mat === 'matte') mat = 'wood'; return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, p, rot, 1, mat, vary) }
  ball(rad, color, p, s = 1, mat = 'matte', seg = 20) { seg = Math.max(seg, rad > .08 ? 28 : rad > .03 ? 18 : 10); return this.add(new THREE.SphereGeometry(rad, seg, Math.ceil(seg * .7)), color, p, [0, 0, 0], s, mat) }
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
