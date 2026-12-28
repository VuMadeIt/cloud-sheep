// The Plant Lab: every tree, bush and flower standing in the real meadow under the real light.
// Turn one around, walk among them, and choose which ones grow in the world.
import * as THREE from 'three'
import { V3, clamp, damp, rng } from '../core/util.js'
import { R, REGIONS, SOLIDS, offset, plant, heightAt, arc, addSolid } from '../world/terrain.js'
import { TREES, BUSHES, offList, saveOff } from '../world/plants.js'
import { buildFlora, FLOWERS, LEAF, PETAL } from '../world/flora.js'
import { clock, partOfDay } from '../world/sky.js'

const SITE = offset(REGIONS[2].d, 4, 9), FLOWER_NAMES = ['Bluebell star', 'Pink cosmos', 'Daisy', 'Buttercup', 'Blossom pink'], regionName = (id) => REGIONS.find(r => r.id === id).name.replace('Home Meadow', 'home')
const $ = (s) => document.querySelector(s)
export class Lab {
  constructor(g) { this.g = g; this.off = offList(); this.start = [...this.off].sort().join() }
  open() {
    const g = this.g; this.was = { mode: g.mode, hour: g.state.hour, d: g.player.d.clone(), f: g.player.f.clone(), rot: g.sky.rot.clone(), tool: g.tools.cur }; g.mode = 'lab'; g.sky.shadows(false); g.sky.uniforms.uHz.value = .2; g.tools.root.visible = false
    this.hidden = [g.flora, g.home, g.garden.root].filter(o => o.visible); this.hidden.forEach(o => { o.visible = false }); for (const s of g.flock.list) if (s.rig) s.rig.root.visible = false
    for (let i = SOLIDS.length; i--;) if (SOLIDS[i].wild) SOLIDS.splice(i, 1)
    g.player.d.copy(SITE); g.sky.rot.setFromUnitVectors(new V3(0, 1, 0), SITE); this.root = new THREE.Group(); g.scene.add(this.root); this.items = {}
    const row = (list, z0, per, gap, dz, kind) => list.forEach((p, i) => { const n = Math.min(per, list.length - Math.floor(i / per) * per), d = offset(SITE, (i % per - (n - 1) / 2) * gap, z0 - Math.floor(i / per) * dz), m = new THREE.Mesh(kind === 'flower' ? p.geo : p.make(false), kind === 'flower' ? PETAL : LEAF); m.castShadow = m.receiveShadow = true; m.applyMatrix4(plant(d, i * 1.7, 1, .05)); m.frustumCulled = false
      if (kind === 'flower') { const r = rng(i + 3), G = new THREE.Group(); for (let k = 0; k < 16; k++) { const e = offset(d, (r() - .5) * 1.0, (r() - .5) * 1.0), q = new THREE.Mesh(p.geo, PETAL); q.applyMatrix4(plant(e, r() * 6, .9 + r() * .5)); q.receiveShadow = true; G.add(q) } this.root.add(G) } else this.root.add(m)
      m.geometry.computeBoundingBox(); const h = m.geometry.boundingBox.max.y; this.items[p.id] = { p, d, h: kind === 'flower' ? .4 : h, kind }; if (kind === 'tree') { addSolid(d, .3); SOLIDS[SOLIDS.length - 1].wild = true } })
    row(TREES, -4, 7, 4.3, 5.2, 'tree'); row(BUSHES, 6.4, 10, 2.1, 2.3, 'bush'); row(FLOWERS.map((geo, i) => ({ id: 'flower' + i, name: FLOWER_NAMES[i], geo, where: [] })), 9.4, 5, 1.8, 2, 'flower')
    g.lab = this; this.tab = 'tree'; this.yaw = .5; this.el = .28; this.zoom = 1; this.c = SITE.clone(); this.hh = 2; this.ui(); this.pick('cherry'); history.replaceState?.(null, '', '#lab')
  }
  ui() {
    const e = this.box = document.createElement('div'); e.id = 'lab'; e.innerHTML = `<aside class="labp"><h2>Plant Lab</h2><p>Every plant in Woolworld. Untick one and it stops growing in the world.</p><div class="seg">${[['tree', 'Trees'], ['bush', 'Bushes'], ['flower', 'Flowers']].map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join('')}</div><div class="labl"></div></aside>
      <div class="labt pill"><b></b><input type="range" min="5" max="23.900" step=".05" aria-label="Time of day"><span class="labc"></span></div><div class="labn pill"></div><div class="labb"><button class="btn alt" data-walk>Walk around</button><button class="btn" data-back>Back to the game</button></div>`
    document.body.append(e); const g = this.g, t = e.querySelector('input'); t.value = g.state.hour; t.oninput = () => { g.state.hour = +t.value; t.blur() }
    e.querySelector('[data-back]').onclick = () => this.close(); e.querySelector('[data-walk]').onclick = () => this.walk(!this.walking); e.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.list(); this.pick(Object.values(this.items).find(i => i.kind === this.tab).p.id) }); this.list()
    const c = g.canvas; this.ev = [['pointerdown', q => { if (this.walking) { g.capture(); return } this.drag = [q.clientX, q.clientY]; c.setPointerCapture?.(q.pointerId) }], ['pointermove', q => { if (!this.drag) return; this.yaw -= (q.clientX - this.drag[0]) * .008; this.el = clamp(this.el + (q.clientY - this.drag[1]) * .005, -.05, 1.35); this.drag = [q.clientX, q.clientY] }], ['pointerup', () => { this.drag = null }], ['wheel', q => { this.zoom = clamp(this.zoom * Math.exp(q.deltaY * .0012), .45, 6) }]]; this.ev.forEach(([n, f]) => c.addEventListener(n, f, { passive: true }))
  }
  list() { const L = this.box.querySelector('.labl'), its = Object.values(this.items).filter(i => i.kind === this.tab); this.box.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab))
    L.innerHTML = its.map(({ p, kind }) => `<div class="labi ${this.cur === p.id ? 'on' : ''}"><button data-id="${p.id}"><img src="${this.g.pics.plant(p.id, kind === 'flower' ? p.geo : () => p.make(false))}" alt=""><span>${p.name}</span></button>${kind === 'flower' ? '' : `<label title="Grows in the world"><input type="checkbox" data-on="${p.id}" ${this.off.has(p.id) ? '' : 'checked'}></label>`}</div>`).join('')
    L.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { this.walk(false); this.pick(b.dataset.id) }); L.querySelectorAll('[data-on]').forEach(b => b.onchange = () => { b.checked ? this.off.delete(b.dataset.on) : this.off.add(b.dataset.on); saveOff(this.off) }) }
  pick(id) { this.cur = id; const { p } = this.items[id]; this.box.querySelectorAll('.labi').forEach(e => e.classList.toggle('on', !!e.querySelector(`[data-id="${id}"]`))); this.box.querySelector('.labn').innerHTML = `<b>${p.name}</b>${p.where.length ? `<span>Grows in ${p.where.map(regionName).join(', ')}</span>` : ''}`; this.zoom = 1 }
  walk(v) { if (!!this.walking === v) return; this.walking = v; const g = this.g, P = g.player; this.box.classList.toggle('walk', v); this.box.querySelector('[data-walk]').textContent = v ? 'Stop walking' : 'Walk around'; if (v) { P.d.copy(offset(SITE, 0, 14)); P.f.copy(SITE).sub(P.d); P.fixF(); P.pitch = .05; P.gh = heightAt(P.d); P.h = 0; P.v.set(0, 0, 0); g.sky.rot.setFromUnitVectors(new V3(0, 1, 0), P.d); g.capture() } else { g.release(); g.sky.rot.setFromUnitVectors(new V3(0, 1, 0), SITE) } }
  step(dt) {
    const g = this.g, P = g.player, C = g.cam; this.box.querySelector('.labt b').textContent = clock(g.state.hour); this.box.querySelector('.labc').textContent = partOfDay(g.state.hour)
    if (this.walking) { P.update(dt, true); if (!document.pointerLockElement && !g.test && this.locked) { this.locked = false; this.walk(false) } this.locked = !!document.pointerLockElement; return P.pos }
    const it = this.items[this.cur], k = 1 - Math.exp(-5 * dt); this.c.lerp(it.d, k).normalize(); this.hh = damp(this.hh, it.h, 5, dt); this.zz = damp(this.zz ?? 1, this.zoom, 8, dt); if (!this.drag) this.yaw += dt * .10
    const up = this.c, base = R + heightAt(up), dist = (this.hh * 1.55 + .9) * this.zz, x = _x.crossVectors(up, _t.set(.2, .1, .97)).normalize(), z = _z.crossVectors(x, up), aim = _a.copy(up).multiplyScalar(base + this.hh * .52)
    C.position.copy(aim).addScaledVector(x, Math.sin(this.yaw) * Math.cos(this.el) * dist).addScaledVector(z, Math.cos(this.yaw) * Math.cos(this.el) * dist).addScaledVector(up, Math.sin(this.el) * dist)
    const cd = _t.copy(C.position).normalize(), mn = R + heightAt(cd) + .35; if (C.position.length() < mn) C.position.setLength(mn); C.up.copy(up); C.lookAt(aim); if (C.fov !== 42) { C.fov = 42; C.updateProjectionMatrix() } C.updateMatrixWorld(); P.d.copy(up); return _t.copy(up).multiplyScalar(base)
  }
  close() {
    const g = this.g; this.walk(false); this.ev.forEach(([n, f]) => g.canvas.removeEventListener(n, f)); this.box.remove(); g.scene.remove(this.root); this.root.traverse(o => { if (o.isMesh && o.material === LEAF) o.geometry.dispose() }); g.lab = null
    this.hidden.forEach(o => { o.visible = true }); g.replant(); const w = this.was; g.mode = w.mode; g.state.hour = w.hour; g.player.d.copy(w.d); g.player.f.copy(w.f); g.player.gh = heightAt(w.d); g.sky.rot.copy(w.rot); g.sky.shadows(w.mode === 'title'); if (w.mode === 'title') $('#title').classList.remove('off'); g.cam.fov = 41; history.replaceState?.(null, '', location.pathname + location.search)
  }
}
const _x = new V3(), _z = new V3(), _a = new V3(), _t = new V3()
