// Every living sheep: growing wool, grazing, hopping about, following, making friends
import * as THREE from 'three'
import { V3, clamp, lerp, damp, pick, U } from '../core/util.js'
import { R, WATER, REGIONS, PASTURE, terrain, standHeight, offset, arc, basisAt, resolve, paintGrass, grassAt, riverSD, bridgeAt } from '../world/terrain.js'
import { SheepRig } from './rig.js'
import { SPECIES, BY, RARITY, NAMES, offspring, roll } from './species.js'
import { SPOT, DOORS } from '../world/homestead.js'
import { frame } from '../world/fx.js'

export const UNITS = 10 // wool units on a fluffy (1.0) sheep
const HOME = REGIONS[0].d, _a = new V3(), _b = new V3()
let uid = 1

export class Flock {
  constructor(game) { this.g = game; this.list = []; this.spawnT = 0; this.wildMax = 24 }
  get friends() { return this.list.filter(s => s.friend) }
  get followers() { return this.list.filter(s => s.follow) }
  add(id, d, o = {}) {
    const f = basisAt(d).z.clone().applyAxisAngle(d, Math.random() * 6.28)
    const s = { uid: uid++, id, sp: BY[id], d: d.clone().normalize(), f, v: new V3(), y: 0, vy: 0, wool: .4 + Math.random() * .8, fed: .5, age: 1, friend: false, hearts: 0, follow: false, name: this.newName(), dye: null, state: 'idle', t: Math.random() * 3, graze: 0, squash: 0, look: 0, seed: Math.random() * 99, jig: 0, cd: 30, love: 0, food: .7, water: .7, eager: 0, slp: 0, home: d.clone(), fxT: 0, ...o }
    uid = Math.max(uid, s.uid + 1); this.list.push(s); return s
  }
  newName() { const used = new Set(this.list.filter(s => s.friend).map(s => s.name)), free = NAMES.filter(n => !used.has(n)); return pick(free.length ? free : NAMES) }
  remove(s) { if (s.rig) { this.g.scene.remove(s.rig.root); s.rig.dispose() } this.list.splice(this.list.indexOf(s), 1) }
  spawnWild(anywhere = false) {
    const phase = this.g.sky.phase, reg = pick(REGIONS), opts = []
    for (const sp of SPECIES) { let w = sp.where?.[reg.id]; if (!w) continue; if (sp.when && sp.when !== phase) continue; if (sp.when === phase) w *= 2.5; opts.push([sp.id, w]) }
    if (!opts.length) return; let r = Math.random() * opts.reduce((a, o) => a + o[1], 0), id = opts[0][0]; for (const o of opts) if ((r -= o[1]) <= 0) { id = o[0]; break }
    for (let i = 0; i < 20; i++) { const d = offset(reg.d, (Math.random() - .5) * 26, (Math.random() - .5) * 26), t = terrain(d.x, d.y, d.z); if (t.river < 1.2 || t.dirt < .4 || arc(d, HOME) < 12.5 || arc(d, PASTURE.d) < 9) continue; if (!anywhere && arc(d, this.g.player.d) < 21) continue; if (this.list.some(s => arc(s.d, d) < 2.5)) continue; return this.add(id, d) }
  }
  populate() { for (let i = 0; i < 200 && this.list.filter(s => !s.friend).length < this.wildMax; i++) this.spawnWild(true)
    // always something fluffy to meet right outside the gate
    for (const [id, x, z, w] of [['cotton', -4.6, -8.8, 1.2], ['cotton', 9.8, 1.2, 1.0], ['buttercup', -11.4, 3.6, 1.1]]) this.add(id, offset(HOME, x, z), { wool: w }) }
  has(id) { return this.followers.some(s => s.id === id) }

  /** take up to n units off; returns what came off */
  shear(s, n) { const got = Math.min(n, s.wool * UNITS); s.wool = Math.max(0, s.wool - got / UNITS); s.jig = 1; return got }
  inPasture(s) { return arc(s.d, PASTURE.d) < PASTURE.r - .1 }
  hearts(s) { return Math.min(5, Math.ceil(s.love / 20 - .01)) }
  mood(s) { return s.food < .12 && s.water < .12 ? 'hungry and thirsty' : s.food < .12 ? 'hungry' : s.water < .12 ? 'thirsty' : s.love > 79 ? 'adores you' : s.love > 55 ? 'happy' : s.love > 25 ? 'content' : 'feeling forgotten' }
  cheer(s, n) { s.love = clamp(s.love + n * (this.has('petal') ? 2 : 1), 0, 100) }
  /** hand feeding: wild sheep warm to you, friends grow fonder and may pair up */
  feed(s, f) {
    s.fed = 1; s.food = 1; if (s.friend) { this.cheer(s, f.love); s.wool = Math.min(1.6, s.wool + .1); if (s.age >= 1) s.eager = 90; return 'happy' }
    const need = RARITY[s.sp.rar].hearts; s.hearts += f.hearts * (this.has('petal') ? 2 : 1)
    if (s.hearts >= need) { if (this.friends.some(o => o.name === s.name)) s.name = this.newName(); s.friend = true; s.follow = true; s.hearts = need; s.love = 45; s.water = .8; return 'friend' } return 'heart'
  }
  /** food, water, company and toys lift a sheep; empty troughs wear it down until it goes wild again */
  care(s, dt) {
    const g = this.g, st = g.state.stock, home = this.inPasture(s); s.food = Math.max(0, s.food - dt / 520); s.water = Math.max(0, s.water - dt / 460); s.eager = Math.max(0, s.eager - dt); s.cd = Math.max(0, s.cd - dt)
    if (riverSD(s.d.x, s.d.y, s.d.z) < 1.4) s.water = Math.min(1, s.water + dt * .3)
    // out of sight they still look after themselves: troughs in the pasture, wild grass and puddles outside it
    if (arc(s.d, g.player.d) > 34) { if (home) { if (s.food < .4 && st.feed > .02) { st.feed = Math.max(0, st.feed - this.portion); s.food = 1 } if (s.water < .4 && st.water > .02) { st.water = Math.max(0, st.water - this.portion); s.water = 1 } } else { s.food = Math.max(s.food, .2); s.water = Math.max(s.water, .2) } }
    if (home && s.id === 'raincloud') st.water = Math.min(1, st.water + dt / 500) // a raincloud keeps its own trough topped up
    const need = s.food < .12 || s.water < .12, joy = home ? Object.keys(g.state.toys).reduce((a, k) => a + (g.toyJoy[k] || 0), 0) : 0
    if (need) s.love = Math.max(0, s.love - dt * (s.food < .02 && s.water < .02 ? .20 : .11)); else if (s.love < 60 + joy * 8) s.love = Math.min(100, s.love + dt * (.018 + joy * .02 + (s.follow ? .02 : 0)))
    if (need && s.love < 25 && !s.warned) { s.warned = true; g.ui.toast(`<b>${s.name}</b> is ${this.mood(s)}. Better see to that soon.`, 4200); g.sound.baa(1.1) } if (s.love > 35) s.warned = false
    if (s.love < 12 && s.follow) { s.follow = false; g.ui.toast(`${s.name} does not feel like following you`) }
    if (s.love <= 0) { s.friend = s.follow = false; s.hearts = 0; s.home = offset(REGIONS[1 + Math.floor(Math.random() * 5)].d, 0, 0); g.ui.toast(`<b>${s.name}</b> felt forgotten and has gone back to the wild`, 5200); g.store() }
  }
  /** two happy, grown, hand-fed friends near each other */
  pairUp(dt) {
    const g = this.g; if (this.pair) { const { a, b } = this.pair; this.pair.t -= dt; a.state = b.state = 'idle'; a.t = b.t = 1; const gap = arc(a.d, b.d); if (gap > (a.rad + b.rad) * .95) { this.face(a, b.d, dt, 6); this.face(b, a.d, dt, 6); a.want = b.want = 1.3 } if (Math.random() < dt * 5) g.hearts(Math.random() < .5 ? a : b, 1)
      if (!this.list.includes(a) || !this.list.includes(b) || a.follow && arc(a.d, b.d) > 9) { this.pair = null; return } if (this.pair.t <= 0) { const p = this.pair; this.pair = null; g.born(p.a, p.b, roll(offspring(p.a.id, p.b.id, g.luck()))) } return }
    if ((this.pt = (this.pt || 0) - dt) > 0) return; this.pt = 1; if (this.friends.length >= g.maxFlock) return
    const ok = this.friends.filter(s => s.age >= 1 && s.love >= 55 && s.cd <= 0 && s.rig && s.state !== 'sleep'); for (const a of ok) for (const b of ok) if (a.uid < b.uid && arc(a.d, b.d) < 7 && ((a.eager > 0 && b.eager > 0) || (this.inPasture(a) && this.inPasture(b) && Math.random() < .0005))) { this.pair = { a, b, t: 5.5 }; a.cd = b.cd = 150; a.eager = b.eager = 0; g.ui.toast(`${a.name} and ${b.name} are getting close`, 3200); g.sound.baa(1); return }
  }
  update(dt, t) {
    const g = this.g, P = g.player, phase = U.uNight.value, wool = 1 + g.state.up.care * .25
    this.spawnT -= dt; if (this.spawnT < 0) { this.spawnT = 6; const wild = this.list.filter(s => !s.friend); if (wild.length < this.wildMax) this.spawnWild()
      const gone = wild.find(s => s.sp.when && s.sp.when !== g.sky.phase && arc(s.d, P.d) > 24) || (wild.length >= this.wildMax && Math.random() < .3 && wild.find(s => arc(s.d, P.d) > 45 && s.hearts === 0)); if (gone) this.remove(gone) }
    this.pairUp(dt); const suns = this.list.filter(s => s.id === 'sunny'), fol = this.followers; let made = 0
    for (const s of [...this.list]) {
      const dist = arc(s.d, P.d), lamb = s.age < 1
      if (lamb) s.age = Math.min(1, s.age + dt / 130 * (s.food > .1 ? 1 : .4)); if (s.friend) this.care(s, dt); if (!this.list.includes(s)) continue
      const sunny = suns.some(q => arc(q.d, s.d) < 7) ? 2 : 1
      s.wool = Math.min(1.6, s.wool + dt * .0105 * wool * (s.friend ? .35 + s.love / 75 : .55 + s.fed) * sunny * (s.wool > 1 ? .45 : 1) * (lamb ? .4 : 1)); s.fed = Math.max(0, s.fed - dt / 110)
      if (dist > 40) { if (s.rig) s.rig.root.visible = false; if (s.follow) this.recall(s); continue }
      if (!s.rig) { if (made++) continue; s.rig = new SheepRig(s.id); if (s.dye) s.rig.dye(s.dye); g.scene.add(s.rig.root) }
      s.rig.root.visible = true
      this.think(s, dt, t, dist, fol); this.move(s, dt, P)
      // looks
      const size = lerp(.45, 1, s.age); s.rig.set(s.wool); s.rad = s.rig.radius * size; s.squash = damp(s.squash, 0, 9, dt); s.jig = damp(s.jig, 0, 7, dt); s.slp = damp(s.slp, s.state === 'sleep' && !s.follow ? 1 : 0, 2.5, dt)
      const eat = s.state === 'graze' && s.y < .02 ? 1 : 0; s.graze = damp(s.graze, eat, 6, dt)
      _a.copy(P.d).sub(s.d); const cx = _b.crossVectors(s.d, s.f).dot(_a), cz = s.f.dot(_a), want = dist < 6 && !eat && cz > -.02 ? clamp(Math.atan2(cx, cz), -.75, .75) : 0; s.look = damp(s.look, want, 5, dt)
      frame(s.rig.root, s.d, s.f, R + s.gh + s.y, size); s.rig.pose({ squash: s.squash, graze: s.graze, look: s.look, seed: s.seed, jig: s.jig, air: clamp(s.y * 5), sleep: s.slp, lamb: 1 - s.age, happy: s.glad > 0, tilt: s.glad > 0 ? Math.sin(t * 8) * .13 : 0 }, t); s.glad = Math.max(0, (s.glad || 0) - dt)
      if (dist < 26) this.weather(s, dt, size)
    }
  }
  recall(s) { const P = this.g.player; s.d.copy(P.d).addScaledVector(P.f, -(2.6 + Math.random()) / R).normalize(); resolve(s.d, .5); s.y = 1.2; s.vy = 0; s.v.set(0, 0, 0); this.g.motes.burst(this.at(s, .6), 14, { kind: 'smoke', color: '#ffffff', size: .4, life: .8, spread: 1.6 }) }
  at(s, h = .5) { return s.d.clone().multiplyScalar(R + (s.gh ?? 0) + s.y + h) }

  think(s, dt, t, dist, fol) {
    s.t -= dt; s.want = 0; const P = this.g.player
    s.f.addScaledVector(s.d, -s.f.dot(s.d)).normalize(); if (s.y > .02) { if (s.aim) { this.face(s, s.aim, dt, 6); const v = s.v.length(); s.v.lerp(_b.copy(s.f).multiplyScalar(v), Math.min(1, dt * 7)) } return } s.aim = null
    if (this.pair && (this.pair.a === s || this.pair.b === s)) return
    // anyone awake will trot over to a hand holding food
    if (this.g.luring && dist < 8.5 && !s.act && !(s.friend && s.eager <= 0 && this.peckish(s)) && !(s.follow && dist < 3) && s.state !== 'sleep') { this.face(s, P.d, dt, 5); s.want = dist > 1.35 + s.rad ? clamp((dist - 1) * .8, 1.2, 2.8) : 0; s.state = 'idle'; s.t = .5; return }
    if (s.follow) {
      const i = fol.indexOf(s), gap = 2.0 + s.rad + (i % 3) * .5, side = ((i % 3) - 1) * 1.5, back = 1.6 + Math.floor(i / 3) * 1.8
      _a.copy(P.d).addScaledVector(P.f, -back / R).addScaledVector(_b.crossVectors(P.d, P.f), side / R).normalize()
      s.lag = dist > gap + 2 ? (s.lag || 0) + dt : 0; if (dist > 17 || s.lag > 4.5) { s.lag = 0; return this.recall(s) } if (dist > gap + .6) { this.face(s, _a, dt, 7); s.want = clamp((dist - gap) * 1.7, 1.2, 6.2); s.state = 'idle' } else { if (s.t < 0) { s.state = s.state === 'graze' ? 'idle' : 'graze'; s.t = 2 + Math.random() * 4 } if (s.state === 'graze') this.eat(s, dt) } return
    }
    if (s.state === 'graze') this.eat(s, dt)
    if (s.state === 'walk') { this.face(s, s.goal, dt, 3); s.want = 1.35; if (arc(s.d, s.goal) < .6 || (s.act && arc(s.d, s.act.d) < s.act.r)) { s.t = -1; if (s.act) { this.arrive(s); return } } }
    if (s.t < 0) { s.act = null
      const sleepy = U.uNight.value > .6 && !s.sp.when; const r = Math.random()
      if (sleepy && r < .6) { s.state = 'sleep'; s.t = 6 + Math.random() * 6 } else if (this.peckish(s) && this.errand(s)) { /* straight to the trough */ } else if (r < .5) { s.state = 'graze'; s.t = 3 + Math.random() * 5 } else if (s.friend && this.errand(s)) { /* off to a trough or a toy */ } else if (r < .66) { s.state = 'idle'; s.t = 1 + Math.random() * 2 }
      else if (s.friend && this.inPasture(s)) { if (DOORS.gate.open && Math.random() < .22) { s.goal = offset(SPOT.gate.d, 0, 0).lerp(HOME, .22).normalize(); s.state = 'walk'; s.t = 9 } else { s.goal = offset(PASTURE.d, (Math.random() - .5) * 7.5, (Math.random() - .5) * 7.5); s.state = 'walk'; s.t = 6 } }
      else { const c = s.friend ? HOME : s.home, reach = s.friend ? 26 : 15; for (let i = 0; i < 8; i++) { const g = offset(c, (Math.random() - .5) * reach, (Math.random() - .5) * reach), q = terrain(g.x, g.y, g.z); if (q.river > 1 && q.dirt > .2) { s.goal = g; s.state = 'walk'; s.t = 7; break } } }
    }
    if (s.state === 'sleep' && dist < 18 && Math.random() < dt * .4) this.g.motes.emit(this.at(s, s.rig.cy + s.rig.ry + .1), { kind: 'zed', size: .13, life: 3.4, color: '#ffefc4', alpha: .5, wob: .22, vel: s.d.clone().multiplyScalar(.26), grow: .7 })
  }
  /** how much of a trough one meal takes */
  get portion() { return .04 / (1 + this.g.state.up.trough * .6) }
  peckish(s) { const st = this.g.state.stock; return s.friend && this.inPasture(s) && ((s.water < .45 && st.water > .02) || (s.food < .45 && st.feed > .02)) }
  /** hungry -> hay trough, thirsty -> water trough, bored -> a toy */
  errand(s) {
    if (!this.inPasture(s)) return false; const st = this.g.state.stock, toys = Object.keys(this.g.state.toys), go = (d, r, act) => { const a = s.d.clone().sub(d).normalize(); s.goal = d.clone().addScaledVector(a, r / R).normalize(); s.state = 'walk'; s.t = 8; s.act = { d, r: r + .9, ...act } }
    if (s.water < .55 && st.water > .02) { go(SPOT.water.d, .85 + s.rad, { k: 'water' }); return true } if (s.food < .55 && st.feed > .02) { go(SPOT.feed.d, .85 + s.rad, { k: 'feed' }); return true }
    if (toys.length && Math.random() < .4) { const id = pick(toys), T = SPOT.toys[id]; go(T.d, .5 + s.rad, { k: 'toy', id }); return true } return false
  }
  arrive(s) { const a = s.act, g = this.g; s.act = null; if (!a || arc(s.d, a.d) > a.r + s.rad) return; const st = g.state.stock; this.face(s, a.d, 1, 9)
    if (a.k === 'toy') { this.cheer(s, 2.5 * (g.toyJoy[a.id] || 1)); s.glad = 1.6; s.hopNow = true; g.playToy(a.id, s); s.state = 'idle'; s.t = 1.6 } else { st[a.k] = Math.max(0, st[a.k] - this.portion); s[a.k === 'water' ? 'water' : 'food'] = 1; this.cheer(s, 1.5); s.state = 'graze'; s.sip = 1; s.t = 2.4; if (arc(s.d, g.player.d) < 12) g.sound.munch(a.k) } }
  eat(s, dt) { if (s.sip) { if (s.t < .1) s.sip = 0; return } _a.copy(s.d).addScaledVector(s.f, (s.rad + .1) / R).normalize(); const q = grassAt(_a); if (q > .12) { paintGrass(_a, .85, 0, dt * .5); s.fed = Math.min(1.4, s.fed + dt * .16); s.food = Math.min(1, s.food + dt * .05) } else if (s.t > .4) s.t = .3 }
  face(s, to, dt, k) { s.aim = (s.aimV ||= new V3()).copy(to); _a.copy(to).sub(s.d); _a.addScaledVector(s.d, -_a.dot(s.d)); if (_a.lengthSq() < 1e-9) return; _a.normalize(); const a = Math.atan2(_b.crossVectors(s.f, _a).dot(s.d), s.f.dot(_a)); s.f.applyAxisAngle(s.d, a * (1 - Math.exp(-k * dt))) }

  move(s, dt, P) {
    const rad = s.rad || .5
    // step politely aside when walked into
    _a.copy(s.d).sub(P.d); const gap = _a.length() * R, need = rad + .36
    if (gap < need && P.h < 1.4) { _a.addScaledVector(s.d, -_a.dot(s.d)).normalize(); s.d.addScaledVector(_a, (need - gap) / R * Math.min(1, dt * 9)).normalize(); P.crowd = Math.max(P.crowd || 0, 1 - gap / need) }
    for (const o of this.list) if (o !== s && o.uid > s.uid && o.rig) { const l = s.d.distanceTo(o.d) * R, m = rad + (o.rad || .5); if (l < m && l > .001) { _b.copy(s.d).sub(o.d).normalize(); s.d.addScaledVector(_b, (m - l) * .5 / R * .5).normalize(); o.d.addScaledVector(_b, -(m - l) * .5 / R * .5).normalize() } }
    // hop along
    if (s.y <= 0 && s.want > 0) { s.y = .001; s.vy = 1.9 + s.want * .16; s.v.multiplyScalar(.12).addScaledVector(s.f, s.want * 1.25) } else if (s.hopNow && s.y <= 0) { s.hopNow = false; s.y = .001; s.vy = 2 }
    const over = !!bridgeAt(s.d), wet = riverSD(s.d.x, s.d.y, s.d.z) < .1 && !over
    if (s.y > 0) { s.vy -= 10.5 * dt; s.y += s.vy * dt } else s.v.multiplyScalar(Math.exp(-(wet ? 2 : 11) * dt))
    if (s.v.lengthSq() > 1e-5) { s.v.addScaledVector(s.d, -s.v.dot(s.d)); s.d.addScaledVector(s.v, dt / R).normalize(); { if (resolve(s.d, rad * .75, !s.friend) && s.state === 'walk') s.t = Math.min(s.t, .2) } }
    const gh = wet ? WATER - .12 + Math.sin(U.uTime.value * 2 + s.seed) * .05 : Math.max(standHeight(s.d), WATER - .1)
    const prev = s.gh ?? gh; s.gh = gh; if (s.y > 0) s.y = Math.max(0, s.y + (prev - gh)); else s.gh = damp(prev, gh, 18, dt)
    if (s.y <= 0 && s.vy < 0) { const hit = -s.vy; s.y = 0; s.squash = Math.min(.24, hit * .055); s.vy = 0; if (wet) this.g.motes.burst(this.at(s, .1), 6, { kind: 'dot', color: '#dff6ff', size: .07, life: .5, spread: 1.6, up: 1.6, grav: 6 }) }
  }
  weather(s, dt, size) {
    const fx = s.sp.fx; if (!fx) return; const M = this.g.motes, top = (s.rig.cy + s.rig.ry) * size; s.fxT -= dt; if (s.fxT > 0) return
    const rnd = (r) => (Math.random() - .5) * r, side = (h, r) => offset(s.d, rnd(r), rnd(r)).multiplyScalar(R + s.gh + s.y + h)
    if (fx === 'rain') { s.fxT = .035; M.emit(side(top + .55, .75), { kind: 'streak', size: .15, life: .42, color: '#bfe2ff', vel: s.d.clone().multiplyScalar(-4.6) }); s.wet = (s.wet || 0) - .035; if (s.wet <= 0) { s.wet = .25; paintGrass(s.d, 1.9, 1, .16) } }
    else if (fx === 'snow') { s.fxT = .13; M.emit(side(top + .5, 1.6), { kind: 'flake', size: .06, life: 1.9, color: '#ffffff', wob: .5, spin: 1.5, vel: s.d.clone().multiplyScalar(-.75) }) }
    else if (fx === 'petal') { s.fxT = .24; M.emit(side(top * .9, 1.4), { kind: 'petal', size: .07, life: 2.4, color: '#ffb7d6', wob: .7, spin: 2, vel: s.d.clone().multiplyScalar(-.45) }) }
    else if (fx === 'sun') { s.fxT = .16; M.emit(side(Math.random() * top, 1.8), { kind: 'glow', size: .1, life: 1.5, color: '#ffd34a', glow: 1.7, vel: s.d.clone().multiplyScalar(.35) }) }
    else if (fx === 'bolt') { s.fxT = .5 + Math.random() * 1.2; M.burst(side(top * .8, 1.2), 5, { kind: 'star', color: '#ffee66', glow: 2.4, size: .22, life: .28, spread: 2.6 }) }
    else if (fx === 'star') { s.fxT = .15; M.emit(side(Math.random() * top * 1.2, 2), { kind: 'star', size: .15, life: 1.3, color: pick(['#cfc8ff', '#fff2b0', '#a8fff0']), glow: 1.6, vel: s.d.clone().multiplyScalar(.2) }) }
    else { s.fxT = .12; M.emit(side(Math.random() * top, 2), { kind: 'star', size: .13, life: 1, color: pick(['#ff8fb0', '#ffe27a', '#8fe3a8', '#8fc7ff', '#c9a7ff']), glow: 1.4, vel: s.d.clone().multiplyScalar(.3) }) }
  }
}
