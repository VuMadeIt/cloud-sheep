// Every living sheep: growing wool, grazing, hopping about, following, making friends
import * as THREE from 'three'
import { V3, clamp, lerp, damp, pick, U } from '../core/util.js'
import { R, WATER, REGIONS, terrain, standHeight, offset, arc, basisAt, resolve, paintGrass, grassAt, riverSD, bridgeAt } from '../world/terrain.js'
import { SheepRig } from './rig.js'
import { SPECIES, BY, RARITY, NAMES } from './species.js'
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
    const s = { uid: uid++, id, sp: BY[id], d: d.clone().normalize(), f, v: new V3(), y: 0, vy: 0, wool: .4 + Math.random() * .8, fed: .5, age: 1, friend: false, hearts: 0, follow: false, name: this.newName(), dye: null, state: 'idle', t: Math.random() * 3, graze: 0, squash: 0, look: 0, seed: Math.random() * 99, jig: 0, cd: 0, home: d.clone(), fxT: 0, ...o }
    uid = Math.max(uid, s.uid + 1); this.list.push(s); return s
  }
  newName() { const used = new Set(this.list.filter(s => s.friend).map(s => s.name)), free = NAMES.filter(n => !used.has(n)); return pick(free.length ? free : NAMES) }
  remove(s) { if (s.rig) { this.g.scene.remove(s.rig.root); s.rig.dispose() } this.list.splice(this.list.indexOf(s), 1) }
  spawnWild(anywhere = false) {
    const phase = this.g.sky.phase, reg = pick(REGIONS), opts = []
    for (const sp of SPECIES) { let w = sp.where?.[reg.id]; if (!w) continue; if (sp.when && sp.when !== phase) continue; if (sp.when === phase) w *= 2.5; opts.push([sp.id, w]) }
    if (!opts.length) return; let r = Math.random() * opts.reduce((a, o) => a + o[1], 0), id = opts[0][0]; for (const o of opts) if ((r -= o[1]) <= 0) { id = o[0]; break }
    for (let i = 0; i < 20; i++) { const d = offset(reg.d, (Math.random() - .5) * 26, (Math.random() - .5) * 26), t = terrain(d.x, d.y, d.z); if (t.river < 1.2 || t.dirt < .4 || arc(d, HOME) < 11) continue; if (!anywhere && arc(d, this.g.player.d) < 21) continue; if (this.list.some(s => arc(s.d, d) < 2.5)) continue; return this.add(id, d) }
  }
  populate() { for (let i = 0; i < 200 && this.list.filter(s => !s.friend).length < this.wildMax; i++) this.spawnWild(true)
    // always something fluffy to meet right outside the gate
    for (const [id, x, z, w] of [['cotton', -7.6, -11.0, 1.25], ['cotton', 10.6, 7.2, 1.0], ['buttercup', -10.4, 2.6, 1.1]]) this.add(id, offset(HOME, x, z), { wool: w }) }
  has(id) { return this.followers.some(s => s.id === id) }

  /** take up to n units off; returns what came off */
  shear(s, n) { const got = Math.min(n, s.wool * UNITS); s.wool = Math.max(0, s.wool - got / UNITS); s.jig = 1; return got }
  bump(s, dir, power, hop = 2.6) { s.v.addScaledVector(dir, power); s.vy = Math.max(s.vy, hop); if (s.y < .01) s.y = .01; s.state = 'idle'; s.t = .8 + Math.random() }
  feed(s, hearts) {
    s.fed = 1; const need = RARITY[s.sp.rar].hearts; if (s.friend) { s.wool = Math.min(1.6, s.wool + .15); return 'happy' }
    s.hearts += hearts * (this.has('petal') ? 2 : 1); if (s.hearts >= need) { if (this.friends.some(o => o.name === s.name)) s.name = this.newName(); s.friend = true; s.follow = true; s.hearts = need; return 'friend' } return 'heart'
  }
  update(dt, t) {
    const g = this.g, P = g.player, phase = U.uNight.value, wool = 1 + g.state.up.care * .25
    this.spawnT -= dt; if (this.spawnT < 0) { this.spawnT = 6; const wild = this.list.filter(s => !s.friend); if (wild.length < this.wildMax) this.spawnWild()
      const gone = wild.find(s => s.sp.when && s.sp.when !== g.sky.phase && arc(s.d, P.d) > 24) || (wild.length >= this.wildMax && Math.random() < .3 && wild.find(s => arc(s.d, P.d) > 45 && s.hearts === 0)); if (gone) this.remove(gone) }
    const suns = this.list.filter(s => s.id === 'sunny'), fol = this.followers; let made = 0
    for (const s of [...this.list]) {
      const dist = arc(s.d, P.d), lamb = s.age < 1
      if (lamb) s.age = Math.min(1, s.age + dt / 75)
      const sunny = suns.some(q => arc(q.d, s.d) < 7) ? 2 : 1
      s.wool = Math.min(1.6, s.wool + dt * .0105 * wool * (.55 + s.fed) * sunny * (s.wool > 1 ? .45 : 1) * (lamb ? .4 : 1)); s.fed = Math.max(0, s.fed - dt / 110)
      if (dist > 40) { if (s.rig) s.rig.root.visible = false; if (s.follow) this.recall(s); continue }
      if (!s.rig) { if (made++) continue; s.rig = new SheepRig(s.id, g.quality.fuzz); if (s.dye) s.rig.dye(s.dye); g.scene.add(s.rig.root) }
      s.rig.root.visible = true; s.rig.far(dist > 6)
      this.think(s, dt, t, dist, fol); this.move(s, dt, P)
      // looks
      const size = lerp(.45, 1, s.age); s.rig.set(s.wool); s.rad = s.rig.radius * size; s.squash = damp(s.squash, 0, 9, dt); s.jig = damp(s.jig, 0, 7, dt)
      const eat = s.state === 'graze' && s.y < .02 ? 1 : 0; s.graze = damp(s.graze, eat, 6, dt)
      _a.copy(P.d).sub(s.d); const cx = _b.crossVectors(s.d, s.f).dot(_a), cz = s.f.dot(_a), want = dist < 6 && !eat && cz > -.02 ? clamp(Math.atan2(cx, cz), -.75, .75) : 0; s.look = damp(s.look, want, 5, dt)
      frame(s.rig.root, s.d, s.f, R + s.gh + s.y, size); s.rig.pose({ squash: s.squash, graze: s.graze, look: s.look, seed: s.seed, jig: s.jig, air: clamp(s.y * 5), walk: 0, tilt: s.love > 0 ? Math.sin(t * 9) * .16 : 0, roll: s.roll || 0 }, t); s.love = Math.max(0, (s.love || 0) - dt)
      if (dist < 26) this.weather(s, dt, size)
    }
  }
  recall(s) { const P = this.g.player; s.d.copy(P.d).addScaledVector(P.f, -(2.6 + Math.random()) / R).normalize(); resolve(s.d, .5); s.y = 1.2; s.vy = 0; s.v.set(0, 0, 0); this.g.motes.burst(this.at(s, .6), 14, { kind: 'smoke', color: '#ffffff', size: .4, life: .8, spread: 1.6 }) }
  at(s, h = .5) { return s.d.clone().multiplyScalar(R + (s.gh ?? 0) + s.y + h) }

  think(s, dt, t, dist, fol) {
    s.t -= dt; s.want = 0; const P = this.g.player
    if (s.y > .02) return
    if (s.pen) { if (s.t < 0) { s.t = 1 + Math.random() * 2; s.hopNow = Math.random() < .5 } return }
    if (s.follow) {
      const i = fol.indexOf(s), gap = 2.0 + s.rad + (i % 3) * .5, side = ((i % 3) - 1) * 1.5, back = 1.6 + Math.floor(i / 3) * 1.8
      _a.copy(P.d).addScaledVector(P.f, -back / R).addScaledVector(_b.crossVectors(P.d, P.f), side / R).normalize()
      s.lag = dist > gap + 2 ? (s.lag || 0) + dt : 0; if (dist > 17 || s.lag > 4.5) { s.lag = 0; return this.recall(s) } if (dist > gap + .6) { this.face(s, _a, dt, 7); s.want = clamp((dist - gap) * 1.7, 1.2, 6.2); s.state = 'idle' } else { if (s.t < 0) { s.state = s.state === 'graze' ? 'idle' : 'graze'; s.t = 2 + Math.random() * 4 } if (s.state === 'graze') this.eat(s, dt) } return
    }
    if (s.state === 'graze') this.eat(s, dt)
    if (s.state === 'walk') { this.face(s, s.goal, dt, 3); s.want = 1.35; if (arc(s.d, s.goal) < .6) s.t = -1 }
    if (s.t < 0) {
      const sleepy = U.uNight.value > .6 && !s.sp.when; const r = Math.random()
      if (sleepy && r < .6) { s.state = 'sleep'; s.t = 6 + Math.random() * 6 } else if (r < .5) { s.state = 'graze'; s.t = 3 + Math.random() * 5 } else if (r < .66) { s.state = 'idle'; s.t = 1 + Math.random() * 2 }
      else { const c = s.friend ? HOME : s.home, reach = s.friend ? 22 : 15; for (let i = 0; i < 8; i++) { const g = offset(c, (Math.random() - .5) * reach, (Math.random() - .5) * reach), q = terrain(g.x, g.y, g.z); if (q.river > 1 && q.dirt > .2) { s.goal = g; s.state = 'walk'; s.t = 7; break } } }
    }
    if (s.state === 'sleep' && dist < 18 && Math.random() < dt * .7) this.g.motes.emit(this.at(s, s.rig.cy + s.rig.ry + .1), { kind: 'zed', size: .2, life: 2.4, color: '#dfe6ff', wob: .3, vel: s.d.clone().multiplyScalar(.45), grow: .8 })
  }
  eat(s, dt) { _a.copy(s.d).addScaledVector(s.f, (s.rad + .1) / R).normalize(); const q = grassAt(_a); if (q > .12) { paintGrass(_a, .85, 0, dt * .5); s.fed = Math.min(1.4, s.fed + dt * .16) } else if (s.t > .4) s.t = .3 }
  face(s, to, dt, k) { _a.copy(to).sub(s.d); _a.addScaledVector(s.d, -_a.dot(s.d)); if (_a.lengthSq() < 1e-9) return; _a.normalize(); const a = Math.atan2(_b.crossVectors(s.f, _a).dot(s.d), s.f.dot(_a)); s.f.applyAxisAngle(s.d, a * (1 - Math.exp(-k * dt))) }

  move(s, dt, P) {
    const rad = s.rad || .5, fluffy = clamp(s.wool - .9)
    // step aside for the player
    _a.copy(s.d).sub(P.d); let gap = _a.length() * R; const need = rad + .38
    if (gap < need && P.h < 1.4) { _a.addScaledVector(s.d, -_a.dot(s.d)).normalize(); s.d.addScaledVector(_a, (need - gap) / R * .6).normalize(); if (s.y < .02) { const pw = 1.5 + P.speed * .55 + fluffy * 2.4; this.bump(s, _a, pw, 2.2 + fluffy * 1.8); this.g.onNudge(s) } }
    for (const o of this.list) if (o !== s && o.uid > s.uid && o.rig) { const l = s.d.distanceTo(o.d) * R, m = rad + (o.rad || .5); if (l < m && l > .001 && !(s.pen || o.pen)) { _b.copy(s.d).sub(o.d).normalize(); s.d.addScaledVector(_b, (m - l) * .5 / R * .5).normalize(); o.d.addScaledVector(_b, -(m - l) * .5 / R * .5).normalize() } }
    // hop along
    if (s.y <= 0 && s.want > 0) { s.y = .001; s.vy = 1.9 + s.want * .16; s.v.addScaledVector(s.f, s.want * 1.12) } else if (s.hopNow && s.y <= 0) { s.hopNow = false; s.y = .001; s.vy = 2 }
    const over = !!bridgeAt(s.d), wet = riverSD(s.d.x, s.d.y, s.d.z) < .1 && !over
    if (s.y > 0) { s.vy -= 10.5 * dt; s.y += s.vy * dt } else s.v.multiplyScalar(Math.exp(-(wet ? 2 : 11) * dt))
    if (s.v.lengthSq() > 1e-5) { s.v.addScaledVector(s.d, -s.v.dot(s.d)); s.d.addScaledVector(s.v, dt / R).normalize(); if (!s.pen) { if (resolve(s.d, rad * .75, !s.friend) && s.state === 'walk') s.t = Math.min(s.t, .2) }
      s.roll = fluffy > .1 && !s.follow ? (s.roll || 0) + s.f.dot(s.v) * dt * fluffy * .8 : damp(s.roll || 0, 0, 4, dt) } else s.roll = damp(s.roll || 0, Math.round((s.roll || 0) / 6.283) * 6.283, 3, dt)
    const gh = wet ? WATER - .12 + Math.sin(U.uTime.value * 2 + s.seed) * .05 : Math.max(standHeight(s.d), WATER - .1)
    const prev = s.gh ?? gh; s.gh = gh; if (s.y > 0) s.y = Math.max(0, s.y + (prev - gh)); else s.gh = damp(prev, gh, 18, dt)
    if (s.y <= 0 && s.vy < 0) { const hit = -s.vy; s.y = 0; s.squash = Math.min(.32, hit * .055 + fluffy * .08); s.vy = 0; if (fluffy > .1 && hit > 2.4 && s.v.length() > 1) { s.vy = hit * .5; s.y = .001; s.v.multiplyScalar(.5) } if (wet) this.g.motes.burst(this.at(s, .1), 6, { kind: 'dot', color: '#dff6ff', size: .07, life: .5, spread: 1.6, up: 1.6, grav: 6 }) }
    if (this.g.padCheck && s.wool > .5 && !s.pen && s.y < .4) this.g.padCheck(s)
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
