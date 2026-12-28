// The Design Lab: seven versions of one plant standing side by side in the real meadow, under the real light.
// Look closely at one, change the time of day, walk among them, and pick which versions grow in the world.
import * as THREE from 'three'
import { V3, clamp, damp, rng } from '../core/util.js'
import { R, REGIONS, SOLIDS, offset, plant, heightAt, addSolid } from '../world/terrain.js'
import { KINDS, KIND, loadPicks, savePicks } from '../world/plants.js'
import { LEAF, PETAL } from '../world/flora-kit.js'
import { clock, partOfDay } from '../world/sky.js'

const SITE = offset(REGIONS[2].d, 4, 9), GAP = { tree: 4.1, bush: 1.95, flower: .56 }, GROUP = [['tree', 'Trees'], ['bush', 'Bushes'], ['flower', 'Flowers']]
const $ = (s) => document.querySelector(s)
export class Lab {
  constructor(g) { this.g = g; this.picks = loadPicks() }
  open() {
    const g = this.g; this.was = { mode: g.mode, hour: g.state.hour, d: g.player.d.clone(), f: g.player.f.clone(), rot: g.sky.rot.clone() }; g.mode = 'lab'; g.sky.shadows(false); g.sky.uniforms.uHz.value = .2; g.tools.root.visible = false; if (g.state.hour < 6.5 || g.state.hour > 19) g.state.hour = 10
    this.hidden = [g.flora, g.home, g.garden.root].filter(o => o.visible); this.hidden.forEach(o => { o.visible = false }); for (const s of g.flock.list) if (s.rig) s.rig.root.visible = false
    this.clear(); g.player.d.copy(SITE); g.sky.rot.setFromUnitVectors(new V3(0, 1, 0), SITE); this.root = new THREE.Group(); g.scene.add(this.root); g.lab = this; this.yaw = 0; this.el = .16; this.zoom = 1; this.c = SITE.clone(); this.hh = 2; this.dd = 9; this.ui(); this.show('oak'); history.replaceState?.(null, '', '#lab')
  }
  clear() { for (let i = SOLIDS.length; i--;) if (SOLIDS[i].wild) SOLIDS.splice(i, 1) }
  /** stand the seven versions of a kind in a row */
  show(id) {
    this.root.traverse(o => { if (o.isMesh) o.geometry.dispose() }); this.root.clear(); this.clear(); const K = this.kind = KIND[id], gap = GAP[K.kind]; this.sel = null
    this.items = K.v.map((v, i) => { const D = gap * 4.4, X = (i - 3) * gap * .97, d = offset(SITE, X, (D - Math.sqrt(D * D - X * X)) * .4), G = new THREE.Group(), geo = v.make(false), mat = K.kind === 'flower' ? PETAL : LEAF, add = (q, y, s) => { const m = new THREE.Mesh(geo, mat); m.castShadow = K.kind !== 'flower'; m.receiveShadow = true; m.frustumCulled = false; m.applyMatrix4(plant(q, y, s, .04)); G.add(m) }
      if (K.kind === 'flower') { const r = rng(i + 3); for (let k = 0; k < 8; k++) { const a = k * 2.4 + i, l = Math.sqrt(k / 8) * .20; add(offset(d, Math.cos(a) * l, Math.sin(a) * l), r() * 6, .95 + r() * .4) } } else add(d, .6, 1)
      this.root.add(G); geo.computeBoundingBox(); if (K.kind === 'tree') { addSolid(d, .3); SOLIDS[SOLIDS.length - 1].wild = true } return { d, kind: K.kind, h: K.kind === 'flower' ? .34 : geo.boundingBox.max.y } })
    this.top = Math.max(...this.items.map(i => i.h)); this.look(null); this.list(); this.cards()
  }
  look(i) { this.sel = i; this.zoom = 1; if (i === null) { this.yaw = 0; this.el = { tree: .10, bush: .24, flower: .42 }[this.kind.kind] } else if (this.kind.kind === 'flower') this.el = .42; else this.el = .16; this.cards(true) }
  ui() {
    const e = this.box = document.createElement('div'); e.id = 'lab'; e.innerHTML = `<aside class="labp"><h2>Design Lab</h2><p>Seven versions of each plant. The ones marked ✓ grow in your world, mixed together.</p><div class="labl"></div><button class="btn quiet" data-copy>Copy my picks</button></aside>
      <div class="labt pill"><b></b><input type="range" min="5" max="23.900" step=".05" aria-label="Time of day"><span class="labc"></span></div><div class="tags"></div>
      <div class="labb"><button class="btn alt" data-walk>Walk around</button><button class="btn" data-back>Back to the game</button></div><div class="labv"></div>`
    document.body.append(e); this.panelW = e.querySelector('.labp').getBoundingClientRect().right; const g = this.g, t = e.querySelector('input'); t.value = g.state.hour; t.oninput = () => { g.state.hour = +t.value; t.blur() }
    this.tags = [...Array(7)].map((_, i) => { const b = document.createElement('button'); b.className = 'tag7'; b.textContent = i + 1; b.onclick = () => this.look(this.sel === i ? null : i); e.querySelector('.tags').append(b); return b })
    e.querySelector('[data-back]').onclick = () => this.close(); e.querySelector('[data-walk]').onclick = () => this.walk(!this.walking); e.querySelector('[data-copy]').onclick = (q) => this.copy(q.target)
    const c = g.canvas; this.ev = [['pointerdown', q => { if (this.walking) { g.capture(); return } this.drag = [q.clientX, q.clientY]; c.setPointerCapture?.(q.pointerId) }], ['pointermove', q => { if (!this.drag) return; this.yaw -= (q.clientX - this.drag[0]) * .008; this.el = clamp(this.el + (q.clientY - this.drag[1]) * .005, -.05, 1.35); this.drag = [q.clientX, q.clientY] }], ['pointerup', () => { this.drag = null }], ['wheel', q => { this.zoom = clamp(this.zoom * Math.exp(q.deltaY * .0012), .35, 3) }]]; this.ev.forEach(([n, f]) => c.addEventListener(n, f, { passive: true }))
    this.key = (q) => { if (this.walking || q.repeat) return; if (q.key >= '1' && q.key <= '7') this.look(+q.key - 1); if (q.key === 'Escape' || q.key === '0') this.look(null); const d = { ArrowRight: 1, ArrowLeft: -1 }[q.key]; if (d) this.look(((this.sel ?? (d > 0 ? -1 : 7)) + d + 7) % 7) }; addEventListener('keydown', this.key)
  }
  pic(k, i) { return this.g.pics.plant(`${k.kind === 'flower' ? 'flower:' : ''}${k.id}:${i}`, () => k.v[i].make(k.kind === 'tree')) }
  list() {
    const L = this.box.querySelector('.labl'), at = L.scrollTop; L.innerHTML = GROUP.map(([k, n]) => `<h3>${n}</h3><div class="labg">${KINDS.filter(q => q.kind === k).map(q => `<button class="${q === this.kind ? 'on' : ''}" data-id="${q.id}"><img alt="" data-pic="${q.id}"><span>${q.name}</span></button>`).join('')}</div>`).join(''); L.scrollTop = at
    L.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { this.walk(false); this.show(b.dataset.id) }); this.todo = KINDS.map(k => k.id) }
  cards(only) {
    const V = this.box.querySelector('.labv'), K = this.kind, P = this.picks[K.id]; V.classList.toggle('fl', K.kind === 'flower'); if (only && this.shown === K.id) { V.querySelectorAll('.v7').forEach((e, i) => { e.classList.toggle('on', i === this.sel); e.classList.toggle('in', P.includes(i)); const b = e.querySelector('[data-use]'); b.textContent = P.includes(i) ? '✓ In your world' : 'Use this' }); this.tags.forEach((b, i) => { b.classList.toggle('on', i === this.sel); b.classList.toggle('in', P.includes(i)) }); return }
    this.shown = K.id; V.innerHTML = K.v.map((v, i) => `<div class="v7"><button data-v="${i}"><img alt="" data-ver="${i}"><b>${i + 1}. ${v.n}</b></button><button data-use="${i}"></button></div>`).join(''); this.vtodo = K.v.map((_, i) => i)
    V.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { this.walk(false); this.look(this.sel === +b.dataset.v ? null : +b.dataset.v) }); V.querySelectorAll('[data-use]').forEach(b => b.onclick = () => this.use(+b.dataset.use)); this.cards(true) }
  /** pick or drop a version; one always stays. Several picks grow mixed together */
  use(i) { const id = this.kind.id, P = this.picks[id]; if (!P.includes(i)) P.push(i); else if (P.length > 1) P.splice(P.indexOf(i), 1); else { this.g.ui.toast('One has to stay. Pick another first.'); return } P.sort(); this.changed = true; savePicks(this.picks); this.g.sound.pop(); this.cards(true); const q = this.box.querySelector(`[data-pic="${id}"]`); if (q) q.src = this.pic(KIND[id], P[0]) }
  text() { return 'My Woolworld picks: ' + KINDS.map(k => `${k.name} ${this.picks[k.id].map(i => i + 1).join(' and ')}`).join(', ') + '.' }
  async copy(b) { const t = this.text(); try { await navigator.clipboard.writeText(t); b.textContent = 'Copied. Paste it in the chat' } catch { const a = document.createElement('textarea'); a.value = t; a.readOnly = true; a.className = 'labx'; b.replaceWith(a); a.focus(); a.select() } setTimeout(() => { if (b.isConnected) b.textContent = 'Copy my picks' }, 3500) }
  walk(v) { if (!!this.walking === v) return; this.walking = v; const g = this.g, P = g.player; this.box.classList.toggle('walk', v); this.box.querySelector('[data-walk]').textContent = v ? 'Stop walking' : 'Walk around'; if (v) { P.d.copy(offset(SITE, 0, { tree: 8, bush: 3.4, flower: 1.9 }[this.kind.kind])); P.f.copy(SITE).sub(P.d); P.fixF(); P.pitch = this.kind.kind === 'tree' ? .1 : -.35; P.gh = heightAt(P.d); P.h = 0; P.v.set(0, 0, 0); g.sky.rot.setFromUnitVectors(new V3(0, 1, 0), P.d); g.capture() } else { g.release(); g.sky.rot.setFromUnitVectors(new V3(0, 1, 0), SITE) } }
  step(dt) {
    const g = this.g, P = g.player, C = g.cam; this.box.querySelector('.labt b').textContent = clock(g.state.hour); this.box.querySelector('.labc').textContent = partOfDay(g.state.hour)
    // little pictures fill in one at a time so nothing stutters
    if (this.vtodo?.length) { const i = this.vtodo.shift(), m = this.box.querySelector(`[data-ver="${i}"]`); if (m) m.src = this.pic(this.kind, i) } else if (this.todo?.length) { const id = this.todo.shift(), m = this.box.querySelector(`[data-pic="${id}"]`); if (m) m.src = this.pic(KIND[id], this.picks[id][0]) }
    if (this.walking) { P.update(dt, true); if (!document.pointerLockElement && !g.test && this.locked) { this.locked = false; this.walk(false) } this.locked = !!document.pointerLockElement; this.place(); return P.pos }
    const all = this.sel === null, it = all ? { d: SITE, h: this.top } : this.items[this.sel], k = 1 - Math.exp(-5 * dt), gap = GAP[this.kind.kind], wide = gap * 6 + (this.kind.kind === 'tree' ? 4.2 : gap * 1.1), asp = Math.min(2.2, C.aspect), hv = Math.tan(21 * Math.PI / 180)
    const want = all ? Math.max(wide * .5 / (hv * asp * (innerWidth > 1000 ? .755 : .95)) + gap * .44, it.h * .8 / hv) : Math.max(it.h * 1.85, gap * .9) + (this.kind.kind === 'flower' ? .22 : .8); this.c.lerp(it.d, k).normalize(); this.hh = damp(this.hh, it.h, 5, dt); this.dd = damp(this.dd, want, 5, dt); this.zz = damp(this.zz ?? 1, this.zoom, 8, dt); if (!all && !this.drag) this.yaw += dt * .12
    const up = this.c, base = R + heightAt(up), dist = this.dd * this.zz, z = _z.copy(offset(up, 0, 1)).sub(up), x = _x.crossVectors(up, z.normalize()).normalize(), aim = _a.copy(up).multiplyScalar(base + this.hh * (all ? (this.kind.kind === 'tree' ? .20 : -.10) : this.kind.kind === 'flower' ? .55 : .36)); z.crossVectors(x, up); if (all && innerWidth > 1000) aim.addScaledVector(x, -dist * hv * asp * .218) // leave room for the panel
    C.position.copy(aim).addScaledVector(x, Math.sin(this.yaw) * Math.cos(this.el) * dist).addScaledVector(z, Math.cos(this.yaw) * Math.cos(this.el) * dist).addScaledVector(up, Math.sin(this.el) * dist)
    const cd = _t.copy(C.position).normalize(), mn = R + heightAt(cd) + .22; if (C.position.length() < mn) C.position.setLength(mn); C.up.copy(up); C.lookAt(aim); if (C.fov !== 42) { C.fov = 42; C.updateProjectionMatrix() } C.updateMatrixWorld(); P.d.copy(up); this.place(); return _t.copy(up).multiplyScalar(base)
  }
  /** numbers float over each version */
  place() { const C = this.g.cam; this.items.forEach((it, i) => { const v = _t.copy(it.d).multiplyScalar(R + heightAt(it.d) + it.h + (it.kind === 'tree' ? .45 : it.kind === 'bush' ? .28 : .12)).project(C), b = this.tags[i], ok = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < .97 && (this.walking || (v.x + 1) / 2 * innerWidth > this.panelW + 24); b.style.display = ok ? '' : 'none'; if (ok) b.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px)` }) }
  close() {
    const g = this.g; this.walk(false); this.ev.forEach(([n, f]) => g.canvas.removeEventListener(n, f)); removeEventListener('keydown', this.key); this.box.remove(); g.scene.remove(this.root); this.root.traverse(o => { if (o.isMesh) o.geometry.dispose() }); g.lab = null
    this.hidden.forEach(o => { o.visible = true }); g.replant(); const w = this.was; g.mode = w.mode; g.state.hour = w.hour; g.player.d.copy(w.d); g.player.f.copy(w.f); g.player.gh = heightAt(w.d); g.sky.rot.copy(w.rot); g.sky.shadows(w.mode === 'title'); if (w.mode === 'title') $('#title').classList.remove('off'); else { g.tools.root.visible = true; if (this.changed) g.ui.toast('Your picks are growing', 2600) } g.cam.fov = 41; history.replaceState?.(null, '', location.pathname + location.search)
  }
}
const _x = new V3(), _z = new V3(), _a = new V3(), _t = new V3()
