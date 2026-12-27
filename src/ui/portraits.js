// Renders each sheep (and Bramble) once into a small transparent picture for the book and menus
import * as THREE from 'three'
import { SheepRig } from '../sheep/rig.js'
import { bramble } from '../world/homestead.js'
export class Portraits {
  constructor(r, env) { this.r = r; this.c = {}; const s = this.s = new THREE.Scene(); s.environment = env; s.environmentIntensity = .8; const k = new THREE.DirectionalLight('#fff1d8', 3.4); k.position.set(2.5, 4, 3); s.add(k, new THREE.HemisphereLight('#cfe6ff', '#9fbf7a', 1.5)); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 30); this.rt = new THREE.WebGLRenderTarget(320, 320, { type: THREE.FloatType, samples: 4 }) }
  get(id, dye) {
    const key = id + (dye || ''); if (this.c[key]) return this.c[key]
    let o, rig; if (id === 'bramble') { o = bramble(); o.userData.head.rotation.y = .12; this.cam.position.set(.5, 1.25, 3.1); this.cam.lookAt(0, 1.08, 0) } else { rig = new SheepRig(id); rig.set(.72); rig.pose({ graze: 0, seed: 1, look: .1 }, .4); if (dye) rig.dye(dye); o = rig.root; o.rotation.y = .5; const top = rig.sp.acc === 'cloud' ? 1.15 : 1; this.cam.position.set(0, 1.35 * top, 6.4 * top); this.cam.lookAt(.06, .80 * top, 0) }
    this.s.add(o); const r = this.r, N = 320, old = r.getRenderTarget(), ca = r.getClearAlpha(), sh = r.shadowMap.enabled; r.setRenderTarget(this.rt); r.setClearAlpha(0); r.clear(); r.render(this.s, this.cam); const px = new Float32Array(N * N * 4); r.readRenderTargetPixels(this.rt, 0, 0, N, N, px); r.setRenderTarget(old); r.setClearAlpha(ca); this.s.remove(o); rig?.dispose()
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N), f = (v) => { v = (v * (2.35 * v + .10)) / (v * (2.05 * v + .55) + .16); return 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055) }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, b = (j * N + i) * 4, al = Math.min(1, Math.max(0, px[a + 3])) || 0; for (let k = 0; k < 3; k++) im.data[b + k] = al > .003 ? f(Math.max(0, px[a + k]) / al) : 0; im.data[b + 3] = al * 255 }
    x.putImageData(im, 0, 0); return this.c[key] = cv.toDataURL('image/png')
  }
}
