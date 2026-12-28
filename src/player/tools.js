// What you hold: the wool vacuum (red dome, spinning fan, cloth bag), a watering can, and a handful of feed
import * as THREE from 'three'
import { V3, clamp, damp, lerp } from '../core/util.js'
import { Kit } from '../world/kit.js'

const GLOVE = '#ecd7b0', SLEEVE = '#dd9a78', RED = '#d4715e', CREAM = '#f7e9cc', STEEL = '#a9b3bd'
function hand(k, p, rot, s = 1, open = false, len = .34) { // chunky garden glove
  k.push(p, rot, s); k.ball(.06, GLOVE, [0, 0, 0], [1.02, .72, 1.12], 'matte', 28)
  for (let i = 0; i < 4; i++) { const x = -.042 + i * .028; if (open) k.tube([[x, .01, -.04], [x * 1.1, .02, -.085], [x * 1.15, .045, -.115]], .0165, GLOVE, 'matte', 14, 14); else k.tube([[x, .028, -.030], [x, .034, -.068], [x, -.002, -.086], [x, -.030, -.064]], .0175, GLOVE, 'matte', 16, 14) }
  k.tube(open ? [[-.05, 0, .0], [-.085, .02, -.03], [-.095, .045, -.055]] : [[-.048, .0, .01], [-.066, .022, -.03], [-.045, .032, -.065]], .019, GLOVE, 'matte', 14, 14)
  k.torus(.052, .016, '#c4a56f', [0, 0, .062], [0, 0, 0], 'matte'); k.cyl(.052, .085, len, SLEEVE, [0, -.012, .065 + len / 2], [Math.PI / 2 - .08, 0, 0], 'satin', 30); k.pop()
}
// squeeze depth so hands never poke through a sheep that wanders into your face
const tops = new Map()
function onTop(m) {
  if (tops.has(m)) return tops.get(m); const c = m.clone(), prev = m.onBeforeCompile, key = m.customProgramCacheKey?.call(m) || ''
  c.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z=mix(-gl_Position.w,gl_Position.z,.08);') }
  c.customProgramCacheKey = () => 'top' + key + m.uuid; tops.set(m, c); return c
}
export class Tools {
  constructor(cam) {
    this.root = new THREE.Group(); cam.add(this.root); this.cur = 'hand'; this.swap = 1; this.fire = 0; this.snip = 0; this.sway = new V3(); this.kick = 0
    // --- vacuum
    const v = this.vac = new THREE.Group(), k = new Kit()
    k.lathe([[0, -.115], [.10, -.112], [.138, -.07], [.142, -.01], [.128, .05], [.095, .09], [.05, .105], [0, .105]], RED, [0, 0, 0], undefined, [1, 1, 1.22], 'gloss', 34)
    k.box(.058, .012, .30, CREAM, [0, .098, -.0], [0, 0, 0], 'satin', .006); k.lathe([[.148, -.028], [.155, -.015], [.148, 0]], '#f7efe0', [0, 0, 0], undefined, [1, 1, 1.21], 'satin', 34)
    for (let i = 0; i < 4; i++) k.torus(.072 - i * .001, .009, '#7d8794', [0, .108 + i * .013, .01], [Math.PI / 2, 0, 0], 'satin', 6.2832, 26); k.lathe([[.0, 0], [.086, 0], [.096, .03], [.088, .055], [.07, .062]], RED, [0, .155, .01], undefined, 1, 'gloss', 30); k.torus(.078, .011, '#fbf4e6', [0, .220, .01], [Math.PI / 2, 0, 0], 'satin'); k.cyl(.066, .066, .008, '#8a5048', [0, .211, .01], [0, 0, 0], 'satin', 26)
    k.cyl(.014, .014, .09, STEEL, [.085, .20, .055], [0, 0, 0], 'metal', 10); k.cyl(.021, .021, .022, '#6b6f7a', [.085, .25, .055], [0, 0, 0], 'satin', 12); k.ball(.024, '#f0c667', [-.088, .165, .06], [1.3, .8, 1], 'gloss', 14)
    // neck, ribbed hose, wide mouth
    k.cyl(.052, .062, .1, '#76808c', [0, .0, -.20], [Math.PI / 2, 0, 0], 'satin', 20); k.tube([[0, 0, -.22], [0, .008, -.36], [0, .012, -.50]], .037, STEEL, 'metal', 14, 18); for (let i = 0; i < 6; i++) k.torus(.041, .0085, '#8f9aa6', [0, .003 + i * .0016, -.26 - i * .034], [0, 0, 0], 'metal', 6.2832, 22)
    k.lathe([[.040, 0], [.050, .03], [.085, .10], [.105, .15], [.108, .17], [.098, .17], [.075, .10], [.03, .02]], RED, [0, .012, -.49], [-Math.PI / 2, 0, 0], [1.18, 1, .92], 'gloss', 32); k.torus(.104, .012, '#fbf4e6', [0, .012, -.662], [0, 0, 0], 'satin'); k.lathe([[0, .02], [.075, .10], [.097, .165]], '#7a4a42', [0, .012, -.49], [-Math.PI / 2, 0, 0], [1.17, 1, .91], 'matte', 28)
    // gauge and grip
    k.box(.12, .05, .075, RED, [0, .118, .165], [.35, 0, 0], 'gloss', .018); k.cyl(.034, .034, .012, '#fdfdf8', [0, .146, .172], [.35, 0, 0], 'satin', 24); k.torus(.034, .005, '#d9dde2', [0, .150, .173], [Math.PI / 2 + .35, 0, 0], 'metal')
    k.tube([[-.105, .03, .06], [-.125, .11, .17], [-.10, .13, .27], [0, .135, .295], [.10, .13, .27], [.125, .11, .17], [.105, .03, .06]], .0135, STEEL, 'metal', 34, 10); hand(k, [.095, .118, .285], [.25, .25, -.15], .92); hand(k, [-.092, .03, -.30], [.35, -.35, 1.15], .88)
    v.add(k.build())
    const fk = new Kit(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; fk.box(.056, .006, .012, '#e39a86', [Math.cos(a) * .034, 0, Math.sin(a) * .034], [.5, -a, 0], 'satin', .002) } fk.cyl(.015, .015, .016, '#f0c667', [0, .004, 0], [0, 0, 0], 'gloss', 14); this.fan = fk.build(); this.fan.position.set(0, .220, .01); v.add(this.fan)
    const nk = new Kit(); nk.box(.005, .004, .03, '#d3261f', [0, 0, -.011], [0, 0, 0], 'satin', .001); this.needle = nk.build(); this.needle.position.set(0, .155, .174); v.add(this.needle)
    const bk = new Kit(); bk.lathe([[0, 0], [.075, .008], [.112, .06], [.118, .15], [.095, .24], [.05, .285], [0, .29]], CREAM, undefined, [Math.PI / 2, 0, 0], [1.05, 1, .9], 'matte', 28); bk.box(.008, .012, .24, '#a08a70', [0, .104, .14], [0, 0, 0], 'satin', .003); for (const z of [.07, .19]) bk.torus(.112, .0045, '#c98a76', [0, .0, z], [0, 0, 0], 'satin'); this.bag = bk.build(); this.bag.position.set(0, -.045, .125); v.add(this.bag)
    // --- watering can
    const w = this.can = new THREE.Group(), ck = new Kit(), TEAL = '#7fb8b2', PALE = '#f4e6c6'; ck.lathe([[0, -.095], [.098, -.093], [.106, -.08], [.098, .06], [.088, .078], [.078, .080]], TEAL, [0, 0, 0], undefined, 1, 'matte', 40); ck.lathe([[.078, .080], [.074, .074], [.074, .05], [0, .05]], '#5f9a98', [0, 0, 0], undefined, 1, 'matte', 40); for (const y of [-.055, .035]) ck.torus(.1015 - (y > 0 ? .003 : 0), .006, PALE, [0, y, 0], [Math.PI / 2, 0, 0], 'matte')
    ck.tube([[0, -.045, -.09], [0, -.02, -.16], [0, .055, -.235], [0, .085, -.265]], .019, TEAL, 'matte', 20, 14); ck.push([0, .093, -.275], [-.85, 0, 0]); ck.lathe([[.02, -.02], [.048, .022], [.046, .030], [0, .034]], PALE, undefined, undefined, 1, 'matte', 28); for (let i = 0; i < 7; i++) { const a = i / 6 * 6.283; ck.ball(.0055, '#6b8f8c', i === 6 ? [0, .034, 0] : [Math.cos(a) * .025, .033, Math.sin(a) * .025]) } ck.pop()
    ck.tube([[0, .06, .075], [0, .135, .085], [0, .165, .02], [0, .125, -.055], [0, .07, -.07]], .0125, PALE, 'matte', 26, 12); hand(ck, [0, .165, .055], [1.12, .50, 0], .84, false, .85); w.add(ck.build()); this.rose = new THREE.Object3D(); this.rose.position.set(0, .115, -.295); w.add(this.rose); w.scale.setScalar(.72)
    // --- feed
    const f = this.feed = new THREE.Group(), fk2 = new Kit(); hand(fk2, [0, 0, 0], [.25, .1, 0], 1.12, true); f.add(fk2.build()); this.foods = {}
    { const h = new Kit(); for (let i = 0; i < 34; i++) h.box(.006, .006, .13, i % 2 ? '#e9c84f' : '#c9a02f', [(Math.random() - .5) * .07, .062 + Math.random() * .035, -.03 + (Math.random() - .5) * .04], [(Math.random() - .5) * .9, Math.random() * 3, 0], 'matte', .002); this.foods.hay = h.build()
      const a = new Kit(); a.lathe([[0, 0], [.03, .002], [.046, .03], [.044, .058], [.024, .073], [0, .066]], '#e23a34', [0, .048, -.03], undefined, 1, 'gloss', 22); a.cyl(.003, .003, .03, '#6b452a', [0, .128, -.03], [0, 0, .2], 'matte', 6); a.ball(.016, '#6cc04a', [.016, .133, -.03], [1.3, .3, .7], 'satin', 8); this.foods.apple = a.build()
      const c = new Kit(); c.cyl(.052, .044, .035, '#e6b877', [0, .066, -.03], [0, 0, 0], 'matte', 20); c.lathe([[.055, 0], [.052, .02], [.03, .038], [0, .044]], '#fff4e2', [0, .082, -.03], undefined, 1, 'satin', 20); for (let i = 0; i < 3; i++) c.ball(.012, '#58c04a', [Math.cos(i * 2.09) * .012, .13, -.03 + Math.sin(i * 2.09) * .012], [1, .5, 1], 'satin', 8); this.foods.cake = c.build() }
    for (const o of Object.values(this.foods)) f.add(o)
    this.items = { vac: v, can: w, feed: f, hand: new THREE.Group() }; this.rest = { vac: [.235, -.250, -.50], can: [.20, -.185, -.52], feed: [.16, -.215, -.46], hand: [0, -.4, -.5] }; this.base = { vac: [.17, .20, .05], can: [.05, .42, 0], feed: [.1, -.1, 0], hand: [0, 0, 0] }
    for (const o of Object.values(this.items)) { this.root.add(o); o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.frustumCulled = false; m.material = onTop(m.material) } }) }
    v.scale.setScalar(.47); this.nozzle = new THREE.Object3D(); this.nozzle.position.set(0, .012, -.64); v.add(this.nozzle)
  }
  select(n) { if (n === this.cur) return false; this.next = n; this.swap = Math.min(this.swap, 1); this.dir = -1; return true }
  nozzleAt(o = new V3()) { return this.nozzle.getWorldPosition(o) }
  update(dt, t, p, { fire = 0, fill = 0, food = 'hay', dx = 0, dy = 0 } = {}) {
    if (this.dir === -1) { this.swap -= dt * 7; if (this.swap <= 0) { this.cur = this.next; this.dir = 1; this.swap = 0 } } else this.swap = Math.min(1, this.swap + dt * 5.5)
    for (const [k, o] of Object.entries(this.items)) o.visible = k === this.cur; for (const [k, o] of Object.entries(this.foods)) o.visible = k === food
    this.fire = damp(this.fire, fire, 10, dt); this.kick = damp(this.kick, 0, 8, dt)
    this.sway.x = damp(this.sway.x, clamp(-dx * .9, -.05, .05), 8, dt); this.sway.y = damp(this.sway.y, clamp(dy * .9, -.04, .04), 8, dt)
    const o = this.items[this.cur], r = this.rest[this.cur], b = this.base[this.cur], w = clamp(p.speed / 4), e = 1 - (1 - this.swap) ** 3
    o.position.set(r[0] + this.sway.x + Math.cos(p.bob) * .011 * w, r[1] + this.sway.y - (1 - e) * .42 - Math.abs(Math.sin(p.bob)) * .012 * w - p.land * .4 + clamp(p.vy * .006, -.03, .03) + Math.sin(t * 1.6) * .002, r[2] + this.kick * .1)
    o.rotation.set(b[0] - (1 - e) * .7 + this.sway.y * 1.2, b[1] + this.sway.x * 1.4, b[2] - this.sway.x * 1.5)
    if (this.cur === 'vac') { const j = this.fire * .0022; o.position.x += Math.sin(t * 91) * j; o.position.y += Math.sin(t * 77) * j; this.spin = (this.spin || 0) + dt * (1.2 + Math.abs(this.fire) * 34); this.fan.rotation.y = this.spin; this.needle.rotation.set(.35, 0, 0); this.needle.rotateY(2.1 - fill * 4.2)
      const s = .78 + fill * .55 + this.fire * .03 * Math.sin(t * 40); this.bag.scale.set(s, s, .85 + fill * .35) }
    if (this.cur === 'can') { this.pour = damp(this.pour || 0, fire > 0 ? 1 : 0, 8, dt); o.rotation.x -= this.pour * .50; o.position.y += this.pour * .05; o.position.x -= this.pour * .05 }
    if (this.cur === 'feed') { o.position.z -= this.kick * .25 }
  }
}
