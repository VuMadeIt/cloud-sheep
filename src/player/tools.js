// What is in your hands right now: one of the items, or nothing. Items themselves are modelled in items.js, hands in hands.js.
import * as THREE from 'three'
import { V3, clamp, damp } from '../core/util.js'
import { ITEMS, makeItem, food, offering, reaching } from './items.js'

// squeeze depth so hands never poke through a sheep that wanders into your face
const tops = new Map()
function onTop(m) {
  if (tops.has(m)) return tops.get(m); const c = m.clone(), prev = m.onBeforeCompile, key = m.customProgramCacheKey?.call(m) || ''
  c.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z=mix(-gl_Position.w,gl_Position.z,.08);') }
  c.customProgramCacheKey = () => 'top' + key + m.uuid; tops.set(m, c); return c
}
const REST = { vac: [.215, -.255, -.52], bucket: [.205, -.415, -.62], basket: [-.225, -.36, -.60], hand: [.16, -.24, -.50] }, TURN = { vac: [.17, .20, .05], bucket: [.02, .12, 0], basket: [.06, .30, 0], hand: [0, 0, 0] }
export class Tools {
  constructor(cam) {
    this.root = new THREE.Group(); cam.add(this.root); this.cur = 'hand'; this.swap = 1; this.fire = 0; this.sway = new V3(); this.kick = 0; this.reach = 0; this.items = {}
    for (const id in ITEMS) { const o = makeItem(id, true); o.scale.setScalar(ITEMS[id].scale); this.items[id] = o }
    const h = this.items.hand = new THREE.Group(), q = reaching(); q.scale.setScalar(.70); h.add(q); this.palm = q
    this.give = offering(); this.give.scale.setScalar(.70); this.foods = {}; for (const id of ['hay', 'apple', 'cake']) { const f = this.foods[id] = food(id); f.position.set(0, .012, 0); if (id === 'hay') f.rotation.y = .5; this.give.add(f) } this.root.add(this.give)
    for (const o of [...Object.values(this.items), this.give]) { this.root.add(o); o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.frustumCulled = false; m.material = onTop(m.material) } }) }
    this.nozzle = this.items.vac.userData.nozzle; this.lip = this.items.bucket.userData.lip
  }
  select(n) { if (n === (this.next || this.cur)) return false; this.next = n; this.swap = Math.min(this.swap, 1); this.dir = -1; return true }
  nozzleAt(o = new V3()) { return this.nozzle.getWorldPosition(o) }
  update(dt, t, p, { fire = 0, fill = 0, water = 0, food = 'hay', foods = {}, dx = 0, dy = 0 } = {}) {
    if (this.dir === -1) { this.swap -= dt * 7; if (this.swap <= 0) { this.cur = this.next; this.dir = 1; this.swap = 0 } } else this.swap = Math.min(1, this.swap + dt * 4.5)
    const cur = this.cur; for (const [k, o] of Object.entries(this.items)) o.visible = k === cur
    this.fire = damp(this.fire, fire, 10, dt); this.kick = damp(this.kick, 0, 7, dt); this.reach = damp(this.reach, 0, 5, dt)
    this.sway.x = damp(this.sway.x, clamp(-dx * .9, -.05, .05), 8, dt); this.sway.y = damp(this.sway.y, clamp(dy * .9, -.04, .04), 8, dt)
    const w = clamp(p.speed / 4), e = 1 - (1 - this.swap) ** 3, low = (1 - e) * .46, put = (o, r, b, lag = 1) => {
      o.position.set(r[0] + this.sway.x * lag + Math.cos(p.bob) * .011 * w, r[1] + this.sway.y * lag - low - Math.abs(Math.sin(p.bob)) * .012 * w - p.land * .4 + clamp(p.vy * .006, -.03, .03) + Math.sin(t * 1.6) * .002, r[2]); o.rotation.set(b[0] - (1 - e) * .5 + this.sway.y * 1.2, b[1] + this.sway.x * 1.4, b[2] - this.sway.x * 1.5) }
    const o = this.items[cur]; put(o, REST[cur], TURN[cur])
    if (cur === 'vac') { const j = this.fire * .0022, U = o.userData; o.position.x += Math.sin(t * 91) * j; o.position.y += Math.sin(t * 77) * j; o.position.z += this.kick * .1; this.spin = (this.spin || 0) + dt * (1.2 + Math.abs(this.fire) * 34); U.fan.rotation.y = this.spin; U.fill(clamp(fill + this.fire * .03 * Math.sin(t * 40))) }
    // the pail swings from its bail as you walk, and a second hand comes under it to pour
    if (cur === 'bucket') { const U = o.userData; this.pour = damp(this.pour || 0, fire > 0 ? 1 : 0, 6, dt); this.sw = damp(this.sw || 0, clamp(this.sway.y * 3 + Math.sin(p.bob) * .10 * w, -.3, .3), 5, dt); const q = this.pour; U.tip(q * 1.28 + this.sw * (1 - q)); U.body.rotation.z = this.sway.x * 2.2 * (1 - q); U.fill(water, t); U.water.rotation.x += q * 1.05; U.help.visible = q > .12; o.position.x -= q * .12; o.position.y += q * .13; o.rotation.y *= 1 - q }
    this.give.visible = cur === 'basket' && e > .02; if (this.give.visible) { o.userData.fill(foods, food); put(this.give, [.20, -.235, -.50], [.10, 0, 0], 1.2); this.give.position.z -= this.kick * .16; this.give.position.y += this.kick * .05; for (const k in this.foods) this.foods[k].visible = k === food && foods[k] > 0; this.give.visible = foods[food] > 0 }
    if (cur === 'hand') { const q = this.reach; this.palm.visible = q > .02; o.position.y -= (1 - Math.min(1, q * 1.6)) * .30; o.position.z -= q * .10; this.palm.rotation.set(-.15 + Math.sin(t * 9) * .10 * q, .12, Math.sin(t * 9 + 1) * .06 * q) }
  }
}
