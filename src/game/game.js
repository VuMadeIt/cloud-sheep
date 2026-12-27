// Ties the world, the player, the flock and the interface together
import * as THREE from 'three'
import { V3, U, clamp, damp, lerp, pick } from '../core/util.js'
import * as T from '../world/terrain.js'
import { bakeTerrain, buildTerrainMesh, R, REGIONS, offset, arc, terrain, regionAt, riverSD, bridgeAt, standHeight, basisAt } from '../world/terrain.js'
import { buildGrass } from '../world/grass.js'
import { Sky, PHASES } from '../world/sky.js'
import { buildRiver, buildBridges } from '../world/river.js'
import { buildFlora } from '../world/flora.js'
import { buildHomestead, SPOT } from '../world/homestead.js'
import { Motes, Puffs, Critters, neighbourPlanet } from '../world/fx.js'
import { makePost } from '../core/post.js'
import { Player } from '../player/player.js'
import { Tools } from '../player/tools.js'
import { Flock, UNITS } from '../sheep/flock.js'
import { SPECIES, BY, RARITY, valueOf, offspring, roll } from '../sheep/species.js'
import { UI } from '../ui/ui.js'
import { Portraits } from '../ui/portraits.js'
import { Sound } from '../audio/audio.js'
import { Kit } from '../world/kit.js'
import { UP, FOOD, DYES, EGG_COST, bagCount, bagWorth, bagSize, load, save, wipe, seen } from './state.js'

const Q = { low: { pr: 1, grass: .35, flora: .6, fuzz: false, sky: 512, shadow: 1024 }, mid: { pr: 1.3, grass: .7, flora: 1, fuzz: true, sky: 1024, shadow: 2048 }, high: { pr: 1.65, grass: 1, flora: 1, fuzz: true, sky: 1536, shadow: 2048 } }
const PH = ['morning', 'golden', 'night'], HOME = REGIONS[0].d, _a = new V3(), _b = new V3(), _c = new THREE.Color()
const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r() } }; requestAnimationFrame(f); setTimeout(f, 60) })

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.state = load(); this.test = location.search.includes('test'); this.quality = Q[this.state.set.q] || Q.high; if (this.test) this.quality = { ...Q.high, pr: 1, sky: 512 }
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: this.test }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .04, 900); this.scene.add(this.cam)
    this.sound = new Sound(); this.ui = new UI(this); this.food = 'hay'; this.t = 0; this.hold = 0; this.mode = 'title'; this.dx = this.dy = 0; this.maxFlock = 24; this.region = REGIONS[0]; this.scale = 1; this.fpsT = 0; this.fpsN = 0; this.tickers = []; this.gaze = {}
  }
  async boot() {
    const ui = this.ui, S = this.scene; ui.loading(.05); await nextFrame()
    await bakeTerrain(async p => { ui.loading(.05 + p * .3); await nextFrame() }); S.add(buildTerrainMesh()); ui.loading(.45); await nextFrame()
    this.grass = buildGrass(this.quality.grass); S.add(this.grass, buildRiver(), buildBridges()); this.home = buildHomestead(); S.add(this.home); ui.loading(.6); await nextFrame()
    this.flora = buildFlora(this.quality.flora); S.add(this.flora); ui.loading(.75); await nextFrame()
    this.sky = new Sky(this.r, S, this.quality.sky); this.sky.set(PH.includes(this.state.phase) ? this.state.phase : 'morning', true); this.sound.phase = this.sky.phase; this.sky.shadows(true, this.quality.shadow)
    this.motes = new Motes(); this.puffs = new Puffs(); this.planet = neighbourPlanet(this.sky); S.add(this.motes.mesh, this.puffs.mesh, this.planet); this.critters = new Critters(S, this.motes)
    this.player = new Player(this.cam, this.sky); this.player.boots = this.state.up.boots; if (this.state.at) this.place(this.state.at); this.tools = new Tools(this.cam); this.tools.root.visible = false; this.flock = new Flock(this)
    for (const f of this.state.flock) this.flock.add(f.id, new V3(...f.d), { ...f, d: new V3(...f.d), friend: true, home: HOME.clone(), rig: null }); this.flock.populate(); this.makeBale(); this.makeEgg()
    this.pics = new Portraits(this.r, this.sky.envFor('morning')); this.post = makePost(this.r, S, this.cam, { ao: this.state.set.q !== 'low' }); this.resize(); addEventListener('resize', () => this.resize()); this.input(); this.applySettings(); ui.loading(.9); await nextFrame()
    this.step(0.016); if (!this.test) { this.render(); this.warm = ['bramble', ...SPECIES.map(s => s.id)] } ui.loading(1); this.last = performance.now(); if (!this.test) this.r.setAnimationLoop(() => this.loop()); ui.ready(() => this.begin()); window.ready = true; if (this.hot?.play) this.resume()
  }
  place(a) { const p = this.player; p.d.fromArray(a.d).normalize(); p.f.fromArray(a.f); p.fixF(); p.pitch = a.p; p.gh = standHeight(p.d); this.sky.rot.fromArray(a.r).normalize() }
  spotNow() { const p = this.player, r = (v) => v.toArray().map(n => +n.toFixed(5)); return { d: r(p.d), f: r(p.f), p: +p.pitch.toFixed(3), r: r(this.sky.rot) } }
  /** a new version of the page was published while playing: carry on without the title */
  resume() { this.ui.begin(); this.sky.shadows(false); this.mode = 'play'; this.tools.root.visible = true; this.sky.prebake(); addEventListener('pointerdown', () => this.sound.start(), { once: true }); this.ui.toast('Graphics updated', 1800) }
  begin() { this.sound.start(); this.sound.fanfare(3); this.ui.begin(); this.capture(); this.mode = 'fly'; this.flyT = 0; this.flyFrom = { p: this.cam.position.clone(), q: this.cam.quaternion.clone() }; this.sky.prebake() }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.quality.pr) * this.scale; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.post.setSize(w, h, pr); this.motes.mat.uniforms.uH.value = h * pr }

  // ---- input
  input() {
    const k = this.player.keys, c = this.canvas
    addEventListener('keydown', e => { if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return } if (this.mode !== 'play') return
      if (this.ui.isOpen) { if (e.code === 'Escape' || (e.code === 'KeyB' && this.ui.panel === 'book') || (e.code === 'KeyF' && this.ui.panel === 'flock') || e.code === 'KeyE') { e.preventDefault(); this.ui.close() } return }
      k[e.code] = true; if (['Space', 'Tab'].includes(e.code)) e.preventDefault()
      const m = { Digit1: () => this.tool('vac'), Digit2: () => this.tool('shears'), Digit3: () => this.tool('feed'), KeyQ: () => this.tool({ vac: 'shears', shears: 'vac', feed: 'vac' }[this.tools.cur]), KeyB: () => { this.sound.page(); this.ui.show('book') }, KeyF: () => this.ui.show('flock'), KeyT: () => this.setPhase(PH[(PH.indexOf(this.sky.phase) + 1) % 3]), KeyG: () => this.whistle(), KeyE: () => this.interact(), KeyM: () => { const s = this.state.set; s.music = s.music ? 0 : .55; this.applySettings() }, Escape: () => this.ui.show('pause'), KeyP: () => this.ui.show('pause') }; m[e.code]?.() })
    addEventListener('keyup', e => { k[e.code] = false }); addEventListener('blur', () => { for (const q in k) k[q] = false; this.lmb = this.rmb = false })
    addEventListener('mousemove', e => { if (this.mode !== 'play' || this.ui.isOpen) return; if (this.locked || this.drag) { const s = .0021 * this.state.set.sens; this.player.look(e.movementX * s, e.movementY * s); this.dx += e.movementX * s; this.dy += e.movementY * s } })
    c.addEventListener('mousedown', e => { if (this.mode !== 'play') return; if (!this.locked) { this.capture(); this.drag = true; if (!this.noLock) return } if (e.button === 0) { this.lmb = true; this.click() } if (e.button === 2) { this.rmb = true; if (this.tools.cur === 'feed') this.nextFood() } })
    addEventListener('mouseup', e => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; this.drag = false }); addEventListener('contextmenu', e => e.preventDefault())
    addEventListener('wheel', e => { if (this.mode !== 'play' || this.ui.isOpen || performance.now() - (this.wh || 0) < 180) return; this.wh = performance.now(); const l = ['vac', 'shears', 'feed'], i = l.indexOf(this.tools.next || this.tools.cur); this.tool(l[(i + (e.deltaY > 0 ? 1 : 2)) % 3]) }, { passive: true })
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === c; if (was && !this.locked && !this.ui.isOpen && this.mode === 'play' && !this.releasing) this.ui.show('pause'); this.releasing = false }); document.addEventListener('pointerlockerror', () => { this.noLock = true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.store(); this.sound.cur?.pause() } else if (this.sound.on) this.sound.cur?.play().catch(() => {}) })
  }
  capture() { if (this.test) return; try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => { this.noLock = !this.everLocked }); p?.then?.(() => { this.everLocked = true }) } catch { this.noLock = true } }
  release() { this.lmb = this.rmb = false; for (const q in this.player.keys) this.player.keys[q] = false; if (document.pointerLockElement) { this.releasing = true; document.exitPointerLock() } }
  tool(n) { if (this.tools.select(n)) this.sound.ui() }
  nextFood() { const l = Object.keys(FOOD), i = l.indexOf(this.food); for (let j = 1; j <= 3; j++) { const f = l[(i + j) % 3]; if (this.state.food[f] > 0 || j === 3) { this.food = f; break } } this.sound.ui() }
  setPhase(p) { if (p === this.sky.phase) return; this.sky.set(p); this.state.phase = p; this.sound.music(p); this.sound.bell({ morning: 1046, golden: 880, night: 659 }[p], .07); this.ui.toast(PHASES[p].label, 1500) }
  applySettings() { const s = this.state.set; this.sound.setVol('music', s.music); this.sound.setVol('sfx', s.sfx) }
  applyQuality() { this.quality = Q[this.state.set.q]; this.post.ao = this.state.set.q !== 'low'; this.scale = 1; this.scene.remove(this.grass); this.grass.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); this.grass = buildGrass(this.quality.grass); this.scene.add(this.grass); this.sky.shadows(false, this.quality.shadow); for (const s of this.flock.list) if (s.rig) { this.scene.remove(s.rig.root); s.rig.dispose(); s.rig = null } this.resize() }
  store() { const s = this.state; if (this.wiped) return; if (this.mode === 'play') s.at = this.spotNow(); s.flock = this.flock.friends.map(f => ({ id: f.id, name: f.name, dye: f.dye, wool: +f.wool.toFixed(2), age: f.age, follow: f.follow, hearts: f.hearts, d: f.d.toArray().map(v => +v.toFixed(5)) })); save(s) }
  reset() { this.wiped = true; wipe(); location.reload() }

  // ---- economy
  earn(n) { n = Math.round(n); this.state.coins += n; this.ui.gain(n) }
  pay(n) { if (this.state.coins < n) { this.sound.no(); return false } this.state.coins -= n; this.sound.coin(2); return true }
  addWool(s, n, mult = 1) { const b = this.state.bag[s.id] ||= { n: 0, v: 0 }; b.n += n; b.v += n * valueOf(s.id) * mult * (s.dye ? 1.25 : 1); const k = this.state.book[s.id]; if (k) k.wool = (k.wool || 0) + n }
  buyFood(k) { if (this.pay(FOOD[k].cost)) { this.state.food[k]++; this.state.bought = true; this.food = k } }
  buyEgg() { if (this.pay(EGG_COST)) this.state.eggs++ }
  buyDye(k) { if (this.pay(DYES[k][2])) this.state.dyes[k] = true }
  upgrade(k) { const l = this.state.up[k]; if (this.pay(UP[k].cost[l])) { this.state.up[k]++; this.sound.fanfare(3); this.player.boots = this.state.up.boots } }
  dye(s, hex) { s.dye = hex; s.rig?.dye(hex); this.sound.pop() }
  setFree(s) { s.friend = s.follow = false; s.hearts = 0; s.home = s.d.clone(); this.store() }
  toggleFollow(s) { if (!s.follow && this.flock.followers.length >= 6) { this.ui.toast('Six followers is a full parade'); this.sound.no(); return } s.follow = !s.follow; s.state = 'idle'; s.love = 1; this.sound.baa(s.age < 1 ? .6 : 1); this.hearts(s, 3) }
  order() { const s = this.state; if (!s.order) { const known = SPECIES.filter(x => s.book[x.id] && x.rar !== 'legendary'), id = (known.length ? pick(known.slice(-6)) : SPECIES[0]).id, n = Math.min(bagSize(s.up.bag), 8 + 2 * Math.floor(Math.random() * 5)); s.order = { id, n, pay: Math.round(n * valueOf(id) * 2.4) } } return s.order }
  fillOrder() { const s = this.state, o = s.order, b = o && s.bag[o.id]; if (!b || b.n < o.n) return; b.v *= 1 - o.n / b.n; b.n -= o.n; if (b.n < .01) delete s.bag[o.id]; this.earn(o.pay); this.sound.fanfare(4); s.order = null; s.orders++ }
  discover(id) { const b = this.state.book; if (b[id]) return; b[id] = { at: Date.now(), friend: 0, wool: 0 }; this.ui.found(id); this.sound.fanfare(5); this.store(); if (seen(this.state) === SPECIES.length) setTimeout(() => this.ui.toast('<b>The book is complete.</b> Every sheep on the planet knows your name.', 8000), 5000) }
  luck() { return this.flock.has('clover') ? .12 : 0 }
  setTalk(v) { SPOT.bramble.g.userData.talk = v }
  hearts(s, n = 4) { this.motes.burst(this.flock.at(s, (s.rig?.cy || .6) + (s.rig?.ry || .4) + .1), n, { kind: 'heart', color: ['#ff5f8a', '#ff8fb0'], size: .17, life: 1.4, spread: .9, up: .9, drag: 1 }) }
  woolColor(s) { if (s.dye) return s.dye; if (s.id === 'rainbow') return _c.setHSL(Math.random(), .8, .75).getStyle(); return s.sp.c[Math.random() < .7 ? 0 : 1] }

  // ---- press
  makeBale() { const k = new Kit(); k.box(.5, .4, .4, '#fffaf0', [0, 0, 0], [0, 0, 0], 'matte', .15); for (const x of [-.12, .12]) k.box(.05, .42, .42, '#c93d33', [x, 0, 0], [0, 0, 0], 'satin', .02); this.bale = k.build(); this.bale.visible = false; this.scene.add(this.bale); this.press = { kick: 0, spin: 0, q: [] } }
  hopper(o = new V3()) { return o.set(.2, 2.15, 0).applyMatrix4(SPOT.press.m) }
  fireBale() { const c = SPOT.press.g.userData.cannon; c.updateWorldMatrix(true, false); const p = _a.set(0, 1.5, 0).applyMatrix4(c.matrixWorld).clone(), v = _b.set(0, 1, 0).transformDirection(c.matrixWorld).multiplyScalar(26).clone(); Object.assign(this.press, { kick: 1, ball: { p, v, t: 0 } }); this.sound.thump(); this.motes.burst(p, 22, { kind: 'smoke', color: ['#fff', '#ffe3ee', '#e8f2ff'], size: .75, life: 1.5, spread: 3, up: 1.4, drag: 2.4, grow: 1.4 }); this.motes.burst(p, 14, { kind: 'dot', color: '#fff', size: .09, life: 1, spread: 5, up: 3, grav: 6 }) }
  sell() { const s = this.state; let v = bagWorth(s); if (!v) return; if (this.flock.has('frosty')) v *= 1.2; s.bag = {}; s.sold = true; this.fireBale(); this.earn(v); for (let i = 0; i < Math.min(10, 2 + v / 12); i++) setTimeout(() => this.sound.coin(i), 200 + i * 75); this.store() }
  padCheck(s) { if ((s.padT || 0) > this.t || arc(s.d, SPOT.pad.d) > .8 + (s.rad || .5) * .35) return; s.padT = this.t + 5; const n = s.wool * UNITS, v = n * valueOf(s.id) * 1.5 * (s.dye ? 1.25 : 1), from = this.flock.at(s, .8); s.wool = .06; s.jig = 1; s.y = .01; s.vy = 6.4; this.sound.boing(); this.sound.baa(.9)
    for (let i = 0; i < 26; i++) this.puffs.fly(_a.copy(from).add(_b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5)), this.hopper(), this.woolColor(s), .13 + Math.random() * .08, .5 + Math.random() * .4, 1.2); const k = this.state.book[s.id]; if (k) k.wool += n; this.after(.95, () => { this.fireBale(); this.earn(v); this.state.sold = true; this.sound.coin(3) }); this.ui.toast('Bounce bonus! Half as much again.', 1900) }
  after(t, fn) { this.tickers.push({ t, fn }) }

  // ---- nest, pen
  makeEgg() { const k = new Kit(); k.lathe([[0, 0], [.14, .02], [.21, .13], [.2, .26], [.12, .40], [0, .46]], '#eaf4ff', undefined, undefined, 1, 'gloss', 28); for (const [a, y, q] of [[.4, .2, .075], [.8, .23, .06], [2.6, .14, .07], [3.0, .18, .055], [4.6, .27, .06], [5.0, .24, .05]]) k.ball(q, '#9cc8f5', [Math.cos(a) * .175, y, Math.sin(a) * .175], [1, .7, 1], 'satin', 12); this.egg = k.build(); this.egg.visible = false; const h = new THREE.Group(); h.add(this.egg); h.applyMatrix4(SPOT.nest.m); this.scene.add(h); this.egg.position.y = .16 }
  hatch() { const s = this.state, l = SPECIES.filter(x => x.egg); let r = Math.random() * l.reduce((a, b) => a + b.egg, 0), id = l[0].id; const fresh = l.filter(x => !s.book[x.id]); for (const x of l) if ((r -= x.egg) <= 0) { id = x.id; break } if (fresh.length && Math.random() < .6) id = pick(fresh).id; s.egg = null; s.hatched = true
    const d = SPOT.nest.d.clone().lerp(HOME, .22).normalize(), q = this.flock.add(id, d, { friend: true, follow: this.flock.followers.length < 6, age: .15, wool: .5, hearts: 99, y: .4, vy: 3, home: HOME.clone() }); this.motes.burst(SPOT.nest.d.clone().multiplyScalar(R + 1), 40, { kind: 'star', color: ['#fff2b0', '#bfe2ff', '#ffc6e0'], glow: 1.6, size: .3, life: 1.3, spread: 4, up: 2 }); this.sound.pop(); this.sound.fanfare(5); this.discover(id); this.state.book[id].friend++; this.hearts(q) }
  breedCost(a, b) { const o = ['common', 'uncommon', 'rare', 'epic', 'legendary'], t = Math.max(o.indexOf(a.sp.rar), o.indexOf(b.sp.rar)); return [{ k: 'hay', n: 3 }, { k: 'apple', n: 2 }, { k: 'cake', n: 1 }, { k: 'cake', n: 2 }, { k: 'cake', n: 3 }][t] }
  breed(a, b) { const c = this.breedCost(a, b); if (this.breeding || this.state.food[c.k] < c.n) return; this.state.food[c.k] -= c.n; const P = SPOT.pen, id = roll(offspring(a.id, b.id, this.luck())); [a, b].forEach((s, i) => { s.wasF = s.follow; s.follow = false; s.pen = true; s.state = 'idle'; s.v.set(0, 0, 0); s.wool = Math.min(s.wool, .8); s.d.copy(offset(P.d, i ? .62 : -.62, 0)); s.f.copy(P.d).sub(s.d).normalize(); s.y = .8; s.vy = 0; s.t = Math.random() }); this.breeding = { a, b, id, t: 7 }; this.sound.baa(1); this.after(.4, () => this.sound.baa(.85)); this.ui.toast(`${a.name} and ${b.name} are getting acquainted`, 3200) }
  born() { const { a, b, id } = this.breeding, P = SPOT.pen, out = (i) => offset(P.d, 0, 0).lerp(HOME, .34 + i * .10).normalize(); this.breeding = null; this.state.bred = true;[a, b].forEach((s, i) => { s.pen = false; s.d.copy(offset(out(i), i ? .9 : -.9, 0)); s.y = .6; s.vy = 1; s.follow = s.wasF; s.love = 2 }); const l = this.flock.add(id, out(.5), { friend: true, follow: this.flock.followers.length < 6, age: 0, wool: .5, hearts: 99, y: .5, vy: 3, home: HOME.clone() }); this.hearts(l, 14); this.sound.fanfare(4); this.sound.baa(.55); if (this.state.book[id]) this.ui.toast(`<b>${l.name}</b> the ${BY[id].name} lamb is here`, 3400); this.discover(id); this.state.book[id].friend++; this.store() }
  whistle() { this.sound.tone(900, 1500, .16, .06); this.sound.tone(1500, 1150, .22, .06, 'sine', .17); const f = this.flock.followers; if (f.length) { f.forEach(s => { if (arc(s.d, this.player.d) > 5) this.flock.recall(s) }); return } const l = this.flock.friends.filter(s => !s.pen).sort((a, b) => arc(a.d, this.player.d) - arc(b.d, this.player.d)).slice(0, 3); l.forEach(s => { s.follow = true; if (arc(s.d, this.player.d) > 12) this.flock.recall(s) }); if (!l.length) this.ui.toast('No friends in earshot yet') }

  // ---- looking at things
  aim(range, cone) { let best = null, m = -9; const C = this.cam.position, D = this.player.dir; for (const s of this.flock.list) { if (!s.rig?.root.visible) continue; this.flock.at(s, s.rig.cy * .8).sub(C); const v = this.flock.at(s, s.rig.cy * .8).sub(C), l = v.length(), dot = v.dot(D) / l, near = l - s.rad; if (near > range) continue; const k = dot + Math.atan2(s.rad, l) * .35 - near * .03; if (dot + Math.atan2(s.rad, l) * .6 > cone && k > m) { m = k; best = s } } return best }
  spot() { const p = this.player, f = (n, r) => { const d = SPOT[n].d; if (arc(d, p.d) > r) return false; _a.copy(d).sub(p.d); return _a.dot(p.f) > -.004 }; return f('bramble', 3.3) ? 'bramble' : f('bench', 2.4) ? 'bench' : f('press', 2.9) ? 'press' : f('pen', 3.0) ? 'pen' : f('nest', 2.2) ? 'nest' : null }
  interact() { if (this.at === 'bramble') this.ui.show('shop'); else if (this.at === 'bench') { this.sound.ui(); this.ui.show('bench') } else if (this.at === 'pen') { this.sound.ui(); this.ui.show('pen') } else if (this.at === 'nest' && !this.state.egg && this.state.eggs) { this.state.eggs--; this.state.egg = { t: 28 }; this.sound.pop() } else if (!this.at && this.look?.friend) this.toggleFollow(this.look) }
  click() { const s = this.look, t = this.tools; if (t.cur === 'shears' && t.snip <= 0 && t.swap > .6) { t.snip = 1; this.sound.snip(); if (s) this.after(.12, () => this.snip(s)) } if (t.cur === 'feed') this.giveFood(s) }
  snip(s) { const n = this.flock.shear(s, Math.min(3 + this.state.up.shears * 1.5, this.room())); if (n < .05) { if (this.room() < .1) this.full(); return } this.addWool(s, n, 1.5); this.sound.pluck(3); s.squash = .16; this.spray(s, 5 + n, .16); if (Math.random() < .3) this.sound.baa(1) }
  room() { return bagSize(this.state.up.bag) - bagCount(this.state) }
  full() { if ((this.fullT || 0) > this.t) return; this.fullT = this.t + 3; this.sound.no(); this.ui.toast('Your bag is full. The Wool Press is by the barn.', 2400) }
  spray(s, n, size) { for (let i = 0; i < n; i++) { const from = this.flock.at(s, s.rig.cy).add(_b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(s.rad * 1.7)); this.puffs.fly(from, () => this.tools.cur === 'vac' ? this.tools.nozzleAt(_b) : _b.copy(this.cam.position).addScaledVector(this.player.dir, .4).addScaledVector(this.player.d, -.4), this.woolColor(s), size * (.6 + Math.random() * .7), .32 + Math.random() * .22, .25) } }
  giveFood(s) { const F = this.state.food; if (!s) return; if (!F[this.food]) { const o = Object.keys(F).find(k => F[k] > 0); if (o) this.food = o; else { this.sound.no(); this.ui.toast('Out of food. Bramble sells more at the striped stall.'); return } } F[this.food]--; this.tools.kick = 1; const r = this.flock.feed(s, FOOD[this.food].hearts); this.sound.hit(1800, .08, .14); this.sound.hit(1500, .08, .12, .16); this.hearts(s, r === 'friend' ? 16 : 4); s.love = 1.2; s.jig = .6; this.discover(s.id)
    if (r === 'friend') { this.state.book[s.id].friend++; if (this.flock.friends.length > this.maxFlock) { s.friend = s.follow = false; this.ui.toast('Your flock is full. Set someone free to make room.') } else { if (this.flock.followers.length > 6) s.follow = false; this.sound.fanfare(4); this.ui.toast(`<b>${s.name}</b> the ${s.sp.name} is your friend now`, 3600) } this.store() } else this.sound.baa(1.05) }
  onNudge(s) { if ((s.nT || 0) > this.t) return; s.nT = this.t + 1.4; this.sound.baa(s.age < 1 ? .6 : 1 / (.85 + s.wool * .2)); if (s.wool > 1) this.sound.boing() }

  vacuum(dt, dir) {
    const up = this.state.up, range = 2.5 + up.radius * .55, cone = .86 - up.radius * .045, power = (7 + up.power * 4) * (this.flock.has('thunder') ? 1.4 : 1), C = this.cam.position, D = this.player.dir; let hit = 0
    for (const s of this.flock.list) { if (!s.rig?.root.visible || s.pen) continue; const v = this.flock.at(s, s.rig.cy).sub(C), l = v.length(), near = l - s.rad; if (near > range || v.dot(D) / l + Math.atan2(s.rad, l) * .45 < cone) continue; const fall = 1 - clamp(near / range) * .6
      if (dir < 0) { _a.copy(s.d).sub(this.player.d); _a.addScaledVector(s.d, -_a.dot(s.d)).normalize(); s.v.addScaledVector(_a, dt * 13 * fall); if (s.y <= 0 && Math.random() < dt * 7) { s.y = .01; s.vy = 1.6 + s.wool } s.jig = .7; s.state = 'idle'; s.t = 1; continue }
      if (this.room() < .05) { this.full(); break } const n = this.flock.shear(s, Math.min(power * fall * dt, this.room())); if (n <= 0) continue; hit += n; s.v.multiplyScalar(Math.exp(-7 * dt)); s.state = 'idle'; s.t = Math.max(s.t, .7); this.addWool(s, n); s.pf = (s.pf || 0) + n * 1.9; if (s.pf > 1) { this.spray(s, Math.floor(s.pf), .12); s.pf %= 1; this.sound.pluck(Math.floor(bagCount(this.state) / 8)) } }
    if (dir > 0 && Math.random() < dt * 26) { const n = this.tools.nozzleAt(new V3()), p = n.clone().addScaledVector(D, .6 + Math.random() * range * .8).add(_b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.9)); this.motes.emit(p, { kind: 'dot', size: .022, life: .26, color: '#ffffff', alpha: .7, vel: n.sub(p).multiplyScalar(3.4) }) }
    if (dir < 0 && Math.random() < dt * 30) { const n = this.tools.nozzleAt(new V3()); this.motes.emit(n, { kind: 'smoke', size: .14, life: .55, color: '#ffffff', alpha: .35, grow: 3, vel: D.clone().multiplyScalar(5.5).add(_b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5)) }) }
    return hit
  }
  homeDir() { const p = this.player; if (this.mode === 'title' || arc(p.d, HOME) < 14) return null; _a.copy(HOME).addScaledVector(p.d, -HOME.dot(p.d)).normalize(); return Math.round(Math.atan2(_b.crossVectors(p.f, p.d).dot(_a), p.f.dot(_a)) * 180 / Math.PI) }

  // ---- frame
  loop() {
    const n = performance.now(), dt = Math.min(.05, (n - this.last) / 1000), raw = (n - this.last) / 1000; this.last = n; this.step(dt); this.render(); if (this.warm?.length && this.mode === 'title') this.pics.get(this.warm.shift())
    // keep it smooth: trade a little sharpness when frames run long
    if (raw < .5 && this.mode === 'play') { this.fpsT += raw; this.fpsN++; if (this.fpsT > 2.5) { const f = this.fpsN / this.fpsT; this.fpsT = this.fpsN = 0; const s = f < 38 ? Math.max(.78, this.scale * .92) : f > 57 && this.scale < 1 ? Math.min(1, this.scale * 1.07) : this.scale; if (Math.abs(s - this.scale) > .02 && !(s > this.scale && this.floor > this.t)) { if (s < this.scale) this.floor = this.t + 45; this.scale = s; this.resize() } } }
  }
  step(dt) {
    this.t += dt; const t = U.uTime.value = this.t, p = this.player, ui = this.ui, play = this.mode === 'play' && !ui.isOpen
    if (this.mode === 'title') { const a = t * .055 + .6; this.cam.position.set(Math.sin(a) * 62, 66, Math.cos(a) * 62); this.cam.up.set(0, 1, 0); this.cam.lookAt(0, 45, 0); this.cam.updateMatrixWorld(); if (this.cam.fov !== 40) { this.cam.fov = 40; this.cam.updateProjectionMatrix() } }
    else { p.update(dt, play)
      if (this.mode === 'fly') { this.flyT += dt / 3.4; const k = clamp(this.flyT), e = k * k * k * (k * (k * 6 - 15) + 10), q = this.cam.quaternion.clone(), to = this.cam.position.clone(), l = lerp(this.flyFrom.p.length(), to.length(), e); this.cam.position.lerpVectors(this.flyFrom.p, to, Math.min(1, e * 1.0)).setLength(Math.max(l, to.length())); this.cam.quaternion.slerpQuaternions(this.flyFrom.q, q, e ** 1.4); this.cam.fov = lerp(40, 68, e); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); if (e > .6 && this.sky.wide) this.sky.shadows(false); if (k >= 1) { this.mode = 'play'; this.tools.root.visible = true; this.tools.swap = 0; if (!this.state.met) ui.toast('Welcome to Fleecewick. Those fluffballs need a trim.', 4200) } } }
    const pos = p.pos; U.uPlayer.value.copy(this.mode === 'title' ? _a.set(0, 999, 0) : pos); this.sky.update(dt, this.mode === 'title' ? this.cam.position : pos); U.uWind.value = .75 + .35 * Math.sin(t * .31) * Math.sin(t * .17 + 2)
    // tools and targets
    this.at = play ? this.spot() : null; const reach = this.tools.cur === 'vac' ? 2.5 + this.state.up.radius * .55 : 2.3; this.look = play ? this.aim(reach, .93) : null
    if (this.look && this.tools.cur === 'feed' && !this.look.follow && this.look.state !== 'sleep') { this.look.state = 'idle'; this.look.t = Math.max(this.look.t, .6) }
    let vac = 0; if (play && this.tools.cur === 'vac' && this.tools.swap > .7) { if (this.lmb) vac = 1; else if (this.rmb) vac = -1; if (vac) this.vacuum(dt, vac) } this.vacS = damp(this.vacS || 0, vac, 9, dt)
    this.tools.update(dt, t, p, { fire: vac, fill: clamp(bagCount(this.state) / bagSize(this.state.up.bag)), food: this.food, dx: this.dx, dy: this.dy }); this.dx = this.dy = 0
    this.flock.update(dt, t); this.home.userData.update(dt, t, pos); this.critters.update(dt, p, SPOT.fire, b => this.sound.pop()); this.planet.userData.update(dt, this.mode === 'title' ? this.cam.position : pos)
    for (const q of this.tickers) q.t -= dt; const due = this.tickers.filter(q => q.t <= 0); this.tickers = this.tickers.filter(q => q.t > 0); due.forEach(q => q.fn())
    // press
    const P = this.press, G = SPOT.press.g.userData; const at = this.at === 'press' && p.keys.KeyE && bagCount(this.state) > 0; this.hold = at ? this.hold + dt / 1.1 : 0; if (at) { P.spin = 9; if (Math.random() < dt * 24) { const ids = Object.keys(this.state.bag), id = pick(ids); this.puffs.fly(this.tools.nozzleAt(new V3()), this.hopper(), BY[id].sp?.c[0] || BY[id].c[0], .11, .5, 1); if (Math.random() < .4) this.sound.pluck(2) } if (this.hold >= 1) { this.hold = 0; this.sell() } }
    P.spin = damp(P.spin, 0, 1.6, dt); G.wheel.rotation.z -= P.spin * dt; P.kick = damp(P.kick, 0, 5, dt); G.cannon.scale.set(1 + P.kick * .14, 1 - P.kick * .22, 1 + P.kick * .14); G.pad.scale.y = 1 + Math.sin(t * 2.4) * .05
    if (P.ball) { const b = P.ball; b.t += dt; b.v.addScaledVector(_a.copy(b.p).normalize(), -9 * dt); b.p.addScaledVector(b.v, dt); this.bale.visible = true; this.bale.position.copy(b.p); this.bale.rotation.set(b.t * 5, b.t * 3, 0); this.bale.scale.setScalar(Math.max(.05, 1.2 - b.t * .32)); if (Math.random() < dt * 50) this.motes.emit(b.p, { kind: 'smoke', size: .3, life: .8, color: '#fff', alpha: .5, grow: 1 }); if (b.t > 2.1) { this.motes.burst(b.p, 8, { kind: 'star', color: '#fff6c0', glow: 2, size: 1.1, life: .7, spread: 2 }); P.ball = null; this.bale.visible = false } }
    // nest and pen
    const E = this.state.egg; this.egg.visible = !!E; if (E) { E.t -= dt; const w = clamp(1 - E.t / 28); this.egg.rotation.z = Math.sin(t * (4 + w * 16)) * .16 * w * (Math.sin(t * 1.7) > -.2 ? 1 : .1); if (E.t <= 0) this.hatch() }
    if (this.breeding) { const b = this.breeding; b.t -= dt; if (Math.random() < dt * 5) this.motes.emit(offset(SPOT.pen.d, (Math.random() - .5) * 1.4, (Math.random() - .5) * 1).multiplyScalar(R + 1.6), { kind: 'heart', color: Math.random() < .5 ? '#ff5f8a' : '#ffa3bf', size: .2, life: 1.8, vel: SPOT.pen.d.clone().multiplyScalar(.7), wob: .3 }); if (b.t <= 0) this.born() }
    // discovery by looking
    if (play) for (const s of this.flock.list) { if (this.state.book[s.id] || !s.rig?.root.visible) continue; const v = this.flock.at(s, .7).sub(this.cam.position), l = v.length(); if (l < 9.5 && v.dot(p.dir) / l > .86) { this.gaze[s.uid] = (this.gaze[s.uid] || 0) + dt; if (this.gaze[s.uid] > .45) { this.discover(s.id); break } } }
    this.region = regionAt(p.d); this.sceneT = (this.sceneT || 0) - dt; if (this.sceneT < 0) { this.sceneT = .35; const v = this.mode === 'title' ? _a.copy(this.cam.position).normalize() : p.d; this.flora.userData.update(v, this.mode !== 'play'); T.regrow(1) }
    this.saveT = (this.saveT || 0) + dt; if (this.saveT > 12 && this.mode === 'play') { this.saveT = 0; this.store() }
    // sound world
    const rv = clamp(1 - Math.max(0, riverSD(p.d.x, p.d.y, p.d.z)) / 9); this.sound.update(dt, { river: this.mode === 'title' ? 0 : rv, fire: this.mode === 'title' ? 0 : clamp(1 - arc(p.d, SPOT.fire.d) / 7), vac: this.vacS, height: clamp(p.gh / 4) })
    if (p.step) this.sound.step(bridgeAt(p.d) ? 'wood' : terrain(p.d.x, p.d.y, p.d.z).dirt < .1 ? 'dirt' : 'grass'); if (p.jumped) { p.jumped = false; this.sound.jump() } if (p.landed) { p.landed = false; this.sound.land() }
    if (this.mode === 'play' && (this.baaT = (this.baaT ?? 3) - dt) < 0) { this.baaT = 4 + Math.random() * 7; const l = this.flock.list.filter(s => s.rig?.root.visible && s.state !== 'sleep'); if (l.length) { const s = pick(l); this.sound.baa(s.age < 1 ? .6 : 1, arc(s.d, p.d)) } }
    this.motes.update(dt); this.puffs.update(dt)
    if (this.mode === 'play') { ui.tick(dt); this.hints() }
    const u = this.post.grade.uniforms; u.uExp.value = this.sky.now.exposure; this.post.bloom.strength = this.sky.now.bloom; u.uBlur.value = damp(u.uBlur.value, ui.isOpen ? 1 : 0, 10, dt)
  }
  hints() {
    const ui = this.ui, s = this.look, b = this.state, n = bagCount(b); if (ui.isOpen) { ui.hint('', ''); ui.sheep(null); return } ui.sheep(this.at ? null : s)
    if (this.at === 'bramble') ui.hint('E', 'Talk to Bramble'); else if (this.at === 'bench') ui.hint('E', 'Open the workbench'); else if (this.at === 'press') ui.hint(n > .5 ? 'E' : '', n > .5 ? `Hold to press the wool  +${Math.round(bagWorth(b) * (this.flock.has('frosty') ? 1.2 : 1))}` : 'Bring wool here to sell it, or bounce a fluffy sheep onto the red pad', this.hold); else if (this.at === 'pen') ui.hint('E', 'Pair two friends'); else if (this.at === 'nest') ui.hint(!b.egg && b.eggs ? 'E' : '', b.egg ? `Hatching in ${Math.ceil(b.egg.t)}` : b.eggs ? 'Tuck in the Cloud Egg' : 'A cosy nest. Bramble sells Cloud Eggs.')
    else if (s && this.tools.cur === 'feed') ui.hint('Click', `Feed ${FOOD[this.food].name}`); else if (s?.friend) ui.hint('E', s.follow ? 'Stay here' : 'Follow me'); else if (s && s.wool < .1) ui.hint('', 'Freshly shorn. Give it a minute.')
    else if (!this.locked && !this.test && !this.drag) ui.hint('Click', this.noLock ? 'Hold and drag to look around' : 'Click to look around'); else ui.hint('', this.t < 40 && b.step < 2 ? 'WASD to walk, mouse to look.  Shift hurry  Space jump  Q swap tool' : '')
  }
  render() { this.r.info.reset(); this.odd = !this.odd; this.r.shadowMap.autoUpdate = false; if (this.odd || this.mode !== 'play' || this.test) this.r.shadowMap.needsUpdate = true; if (this.mode !== 'title') this.grass.userData.update(this.cam); this.grass.visible = this.mode !== 'title'; this.post.render() }
}
