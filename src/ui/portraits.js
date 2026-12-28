// Renders each sheep (and Bramble) once into a small transparent picture for the book and menus
import * as THREE from 'three'
import { SheepRig } from '../sheep/rig.js'
import { bramble } from '../world/homestead.js'
import { LEAF, PETAL } from '../world/flora-kit.js'
export class Portraits {
  constructor(r, env) { this.r = r; this.c = {}; const s = this.s = new THREE.Scene(); const k = new THREE.DirectionalLight('#fff0d4', 2.4); k.position.set(2.5, 4, 3); s.add(k, new THREE.HemisphereLight('#c9d2f4', '#d8c99a', 1.5)); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 30); this.rt = new THREE.WebGLRenderTarget(320, 320, { type: THREE.FloatType, samples: 4 }) }
  /** a plant for the lab: framed by its own size */
  plant(id, geo) { const key = 'plant:' + id; if (this.c[key]) return this.c[key]; const g = typeof geo === 'function' ? geo() : geo, m = new THREE.Mesh(g, id.startsWith('flower') ? PETAL : LEAF); g.computeBoundingBox(); const b = g.boundingBox, fl = id.startsWith('flower'), h = b.max.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), cx = (b.max.x + b.min.x) / 2, s = Math.max(h, w * 1.02) * 1.12, d = s / 2 / Math.tan(12 * Math.PI / 180); if (fl) { const D = Math.max(w * 1.35, .11) / 2 / Math.tan(12 * Math.PI / 180); this.cam.position.set(cx, h - .02 + D * .72, D * .72); this.cam.lookAt(cx, h - .03, 0) } else { this.cam.position.set(cx, h * .5 + d * .22, d); this.cam.lookAt(cx, h * .5, 0) } const url = this.shot(m); if (typeof geo === 'function') g.dispose(); return this.c[key] = url }
  /** any small object, framed by its own size */
  thing(key, make, yaw = .5, pitch = .42) { const K = 'thing:' + key; if (this.c[K]) return this.c[K]; const o = make(); o.rotation.y = yaw; o.updateMatrixWorld(true); const b = new THREE.Box3(), q = new THREE.Box3(); o.traverse(m => { let v = m.isMesh; for (let a = m; a; a = a.parent) if (!a.visible) v = false; if (v) b.union(q.setFromObject(m)) }); const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), r = Math.max(s.y * 1.02 + s.z * .3, Math.hypot(s.x, s.z) * .86) * .56, d = r / Math.sin(12 * Math.PI / 180); this.cam.position.set(c.x, c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch)); this.cam.near = d * .05; this.cam.updateProjectionMatrix(); this.cam.lookAt(c); const u = this.shot(o); this.cam.near = .1; this.cam.updateProjectionMatrix(); return this.c[K] = u }
  get(id, dye) {
    const key = id + (dye || ''); if (this.c[key]) return this.c[key]
    let o, rig; if (id === 'bramble') { o = bramble(); o.userData.head.rotation.y = .12; this.cam.position.set(.5, 1.25, 3.1); this.cam.lookAt(0, 1.08, 0) } else { rig = new SheepRig(id); rig.set(.8); rig.pose({ graze: 0, seed: 1, look: .1 }, .4); if (dye) rig.dye(dye); o = rig.root; o.rotation.y = .5; const top = rig.sp.acc === 'cloud' ? 1.15 : 1; this.cam.position.set(0, 1.1 * top, 4.15 * top); this.cam.lookAt(.05, .66 * top, 0) }
    const url = this.shot(o); rig?.dispose(); return this.c[key] = url
  }
  shot(o) {
    this.s.add(o); const r = this.r, N = 320, old = r.getRenderTarget(), ca = r.getClearAlpha(), sh = r.shadowMap.enabled; r.setRenderTarget(this.rt); r.setClearAlpha(0); r.clear(); r.render(this.s, this.cam); const px = new Float32Array(N * N * 4); r.readRenderTargetPixels(this.rt, 0, 0, N, N, px); r.setRenderTarget(old); r.setClearAlpha(ca); this.s.remove(o)
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N), f = (v) => { v = v < .6 ? v : .6 + .4 * (1 - Math.exp(-(v - .6) / .4)); return 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055) }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, b = (j * N + i) * 4, al = Math.min(1, Math.max(0, px[a + 3])) || 0; for (let k = 0; k < 3; k++) im.data[b + k] = al > .003 ? f(Math.max(0, px[a + k]) / al) : 0; im.data[b + 3] = al * 255 }
    x.putImageData(im, 0, 0); return cv.toDataURL('image/png')
  }
}
