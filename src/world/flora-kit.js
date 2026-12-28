// Shared builders for anything leafy: the swaying leaf material, leaf-card crowns, trunks and instanced scattering
import * as THREE from 'three'
import { V3, patch, U, GLSL_NOISE, noise3, clamp, lerp } from '../core/util.js'
import { R } from './terrain.js'

/** InstancedMesh that only submits what is on this side of the planet */
export class Scatter {
  constructor(geo, mat, list, { shadow = false, range = 32, from = 0 } = {}) { this.near = from ? Math.cos(from / R) : 2;
    this.list = list; this.range = Math.cos(range / R)
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false
    if (list[0]?.c) list.forEach((e, i) => m.setColorAt(i, e.c)); this.update(new V3(0, 1, 0))
  }
  update(up, all) { let n = 0; const m = this.mesh, lim = all ? -.15 : this.range, near = all ? (this.near < 2 ? 2 : -2) : this.near
    for (const e of this.list) { const k = e.d.dot(up); if (k <= lim || k > near) continue; m.setMatrixAt(n, e.m); if (e.c) m.setColorAt(n, e.c); n++ }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = n > 0 }
}

const leafMat = (key, sway, glow) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  key: 'leaf' + key, uniforms: U, pars: 'uniform float uTime,uWind; uniform vec3 uPlayer; attribute float sway; varying float vS; varying vec3 vL;',
  begin: `vS=sway; vL=position; { mat4 LM=modelMatrix;
    #ifdef USE_INSTANCING
      LM=modelMatrix*instanceMatrix;
    #endif
    vec4 o=LM*vec4(0.,0.,0.,1.);
    float ph=dot(o.xyz,vec3(.7,.9,.5)); float a=sin(uTime*1.25+ph)*.6+sin(uTime*2.3+ph*1.7)*.3; float f=sin(uTime*5.+position.x*9.+position.y*7.+ph)*.35;
    { vec3 wp=(LM*vec4(position,1.)).xyz, aw=wp-(uPlayer+normalize(uPlayer)*.75); float pr=length(aw); if(pr<1.15&&sway>.05) transformed+=(transpose(mat3(LM))*(aw/max(pr,.05)))/dot(LM[0].xyz,LM[0].xyz)*smoothstep(1.15,.25,pr)*.24*sway; }
    transformed+=vec3(a+f*.35,f*.2,a*.6-f*.3)*sway*${sway.toFixed(3)}*uWind; }`,
  color: `gH=0.; if(vS<.01){ float fw=length(fwidth(vL)); float f1=1.-smoothstep(.2,.7,fw*70.); float w=vnoise(vL*vec3(4.,1.5,4.))*2.; float cr=vnoise(vec3(vL.x*17.+w,vL.y*2.6,vL.z*17.+w)), fi=mix(.5,vnoise(vec3(vL.x*62.,vL.y*8.,vL.z*62.)),f1); diffuseColor.rgb*=.90+.14*smoothstep(.40,.62,cr); gH=0.; }`,
  fnormal: 'normal=normalize(vNormal);', fpars: `uniform vec3 uSunCol,uSunDir; varying float vS; varying vec3 vL; float gH; ${GLSL_NOISE}`, end: `if(vS>.01){ vec3 sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float back=pow(max(dot(normalize(vViewPosition),-sv),0.),3.); outgoingLight+=diffuseColor.rgb*uSunCol*(${(glow*.6).toFixed(2)}+back*.26)*mix(vec3(1.),vec3(1.12,1.05,.7),back); }` })
export const LEAF = leafMat('tree', 0.075, 0.09), PETAL = leafMat('flower', 0.05, 0.10)

export const colorAttr = (g, fn) => { const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i), i); a.set([c.r, c.g, c.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
export const swayAttr = (g, fn) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = fn(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('sway', new THREE.BufferAttribute(a, 1)); return g }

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

export function trunk(pts, r0, r1, col, thick = true) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), nu = thick ? 18 : 8, nv = thick ? 20 : 9, g = new THREE.TubeGeometry(cv, nu, 1, nv), p = g.attributes.position, uv = g.attributes.uv, c = new V3(), D = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) { const t = uv.getX(i); cv.getPointAt(clamp(t), c); const low = Math.max(0, .22 - t) / .22, a = uv.getY(i) * 6.2831853, ridge = Math.sin(a * 5 + Math.sin(t * 6) * 1.2), k = lerp(r0, r1, t ** .8) * (1 + 1.15 * low * low) * (1 + (thick ? .055 : .02) * ridge + .16 * low * Math.sin(a * 3 + 1)); D[i] = .72 + .28 * clamp(ridge * .6 + .6); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k) }
  g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i <= nu; i++) { const q = i * (nv + 1), e = q + nv, x = n.getX(q) + n.getX(e), y = n.getY(q) + n.getY(e), z = n.getZ(q) + n.getZ(e), l = Math.hypot(x, y, z); n.setXYZ(q, x / l, y / l, z / l); n.setXYZ(e, x / l, y / l, z / l) } } // close the seam
  swayAttr(g, () => 0); const a = new THREE.Color(col); colorAttr(g, (c, x, y, z, i) => c.copy(a).multiplyScalar(D[i] * (.86 + noise3(x * 5, y * 2, z * 5) * .25))); g.deleteAttribute('uv'); return g.toNonIndexed()
}
