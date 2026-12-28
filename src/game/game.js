// Ties the world, the player, the flock and the interface together
import * as THREE from 'three'
import { V3, U, clamp, damp, lerp, pick } from '../core/util.js'
import * as T from '../world/terrain.js'
import { bakeTerrain, buildTerrainMesh, R, REGIONS, PASTURE, offset, arc, terrain, regionAt, riverSD, bridgeAt, standHeight, heightAt, addSolid, paintGrass } from '../world/terrain.js'
import { buildGrass } from '../world/grass.js'
import { Sky } from '../world/sky.js'
import { buildRiver, buildBridges } from '../world/river.js'
import { buildFlora, Garden } from '../world/flora.js'
import { buildHomestead, SPOT, DOORS } from '../world/homestead.js'
import { Motes, Puffs, Critters } from '../world/fx.js'
import { makePost } from '../core/post.js'
import { Player } from '../player/player.js'
import { Tools } from '../player/tools.js'
import { Flock } from '../sheep/flock.js'
import { SPECIES, BY, valueOf } from '../sheep/species.js'
import { UI } from '../ui/ui.js'
import { Portraits } from '../ui/portraits.js'
import { Sound } from '../audio/audio.js'
import { ITEMS, makeItem, food as foodModel } from '../player/items.js'
import { toy, eggModel } from '../world/ranch.js'
import { UP, FOOD, DYES, TOYS, EGG_COST, RAW, slots, bagCount, bagWorth, yarnCount, yarnWorth, bagSize, load, save, wipe, seen } from './state.js'

const Q = { pr: 1.6, sky: 1024 }, HOME = REGIONS[0].d, _a = new V3(), _b = new V3(), _c = new THREE.Color(), _q = new THREE.Quaternion()
// where the things you carry start out, and where they are again every morning if you left them far away
const PEGS = { vac: [.75, -.9, 2.2], bucket: [-6.25, 3.7, .5], basket: [-3.9, -2.2, .9] }
const DAY = 15 / 600, NIGHT = 9 / 240 // game hours a second: ten minutes of daylight, four of dark
const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r() } }; requestAnimationFrame(f); setTimeout(f, 60) })
const rnd = (o, k) => o.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(k)

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.state = load(); this.test = location.search.includes('test'); this.quality = this.test ? { ...Q, pr: 1, sky: 512 } : Q
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: this.test }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .04, 900); this.scene.add(this.cam)
    this.sound = new Sound(); this.ui = new UI(this); this.food = 'hay'; this.t = 0; this.mode = 'title'; this.dx = this.dy = 0; this.maxFlock = 24; this.region = REGIONS[0]; this.scale = 1; this.fpsT = 0; this.fpsN = 0; this.tickers = []; this.gaze = {}
    this.toyJoy = Object.fromEntries(Object.entries(TOYS).map(([k, v]) => [k, v.joy])); this.spin = 0; this.wound = 0; this.fade = 0
  }
  async boot() {
    const ui = this.ui, S = this.scene, s = this.state; ui.loading(.05); await nextFrame()
    await bakeTerrain(async p => { ui.loading(.05 + p * .3); await nextFrame() }); S.add(buildTerrainMesh()); ui.loading(.45); await nextFrame()
    this.grass = buildGrass(1); S.add(this.grass, buildRiver(), buildBridges()); this.home = buildHomestead(); S.add(this.home); ui.loading(.6); await nextFrame()
    this.flora = buildFlora(1); this.garden = new Garden(s.garden); S.add(this.flora, this.garden.root); ui.loading(.75); await nextFrame()
    this.sky = new Sky(this.r, S, this.quality.sky); this.sky.setHour(s.hour); if (this.test) this.sky.bakeNow(); this.sound.phase = this.sky.phase; this.sky.shadows(true)
    this.motes = new Motes(); this.puffs = new Puffs(); S.add(this.motes.mesh, this.puffs.mesh); this.critters = new Critters(S, this.motes)
    this.player = new Player(this.cam, this.sky); this.player.boots = s.up.boots; if (s.at) this.place(s.at); this.tools = new Tools(this.cam); this.tools.root.visible = false; this.flock = new Flock(this)
    for (const f of s.flock) { const d = f.d ? new V3(...f.d) : offset(HOME, -2 + Math.random() * 6, 1 + Math.random() * 4); this.flock.add(f.id, d, { love: 60, ...f, d, friend: true, home: HOME.clone(), rig: null }) } this.flock.populate(); this.makeEgg()
    SPOT.fire.g.userData.lit = s.fire; this.setGate(s.gate, true); if (s.mill) DOORS.mill.locked = false; for (const k in s.toys) this.showToy(k)
    this.layOut(); this.pics = new Portraits(this.r); this.post = makePost(this.r, S, this.cam); this.resize(); addEventListener('resize', () => this.resize()); this.input(); this.applySettings(); ui.loading(.9); await nextFrame()
    this.step(0.016); if (!this.test) { this.render(); this.warm = ['bramble', ...SPECIES.map(x => x.id)] } ui.loading(1); this.last = performance.now(); if (!this.test) this.r.setAnimationLoop(() => this.loop()); ui.ready(() => this.begin()); window.ready = true; if (this.hot?.play) this.resume(); else if (location.hash === '#lab') this.openLab()
  }
  place(a) { const p = this.player; p.d.fromArray(a.d).normalize(); p.f.fromArray(a.f); p.fixF(); p.pitch = a.p; p.gh = standHeight(p.d); this.sky.rot.fromArray(a.r).normalize() }
  spotNow() { const p = this.player, r = (v) => v.toArray().map(n => +n.toFixed(5)); return { d: r(p.d), f: r(p.f), p: +p.pitch.toFixed(3), r: r(this.sky.rot) } }
  /** a new version of the page arrived while playing: carry on without the title */
  resume() { this.ui.begin(); this.ui.play(); this.sky.shadows(false); this.mode = 'play'; this.tools.root.visible = true; addEventListener('pointerdown', () => this.sound.start(), { once: true }); this.ui.toast('Game updated', 1800) }
  begin() { this.sound.start(); this.sound.fanfare(3); this.ui.begin(); this.capture(); this.mode = 'fly'; this.flyT = 0; this.flyFrom = { p: this.cam.position.clone(), q: this.cam.quaternion.clone() } }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.quality.pr) * this.scale; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.post.setSize(w, h, pr); this.motes.mat.uniforms.uH.value = h * pr }

  // ---- input
  input() {
    const k = this.player.keys, c = this.canvas
    addEventListener('keydown', e => { if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return } if (this.lab?.walking) { k[e.code] = true; if (e.code === 'Space') e.preventDefault(); if (e.code === 'Escape') this.lab.walk(false); return } if (this.mode !== 'play') return
      if (this.ui.isOpen) { if (e.code === 'Escape' || (e.code === 'KeyB' && this.ui.panel === 'book') || (e.code === 'KeyF' && this.ui.panel === 'flock') || e.code === 'KeyE') { e.preventDefault(); this.ui.close() } return }
      k[e.code] = true; if (['Space', 'Tab'].includes(e.code)) e.preventDefault()
      const m = { Digit1: () => this.slot(0), Digit2: () => this.slot(1), Digit3: () => this.slot(2), Digit4: () => this.tool('hand'), KeyX: () => this.tool('hand'), KeyR: () => this.putDown(), KeyQ: () => this.cycle(1), KeyB: () => { this.sound.page(); this.ui.show('book') }, KeyF: () => this.ui.show('flock'), KeyG: () => this.whistle(), KeyE: () => this.interact(), KeyM: () => { const s = this.state.set; s.music = s.music ? 0 : .55; this.applySettings() }, Escape: () => this.ui.show('pause'), KeyP: () => this.ui.show('pause') }; m[e.code]?.() })
    addEventListener('keyup', e => { k[e.code] = false; if (e.code === 'KeyE') this.letGo() }); addEventListener('blur', () => { for (const q in k) k[q] = false; this.lmb = false; this.petting = null })
    addEventListener('mousemove', e => { if (!this.lab?.walking && (this.mode !== 'play' || this.ui.isOpen)) return; if (this.locked || this.drag) { const s = .0021 * this.state.set.sens; this.player.look(e.movementX * s, e.movementY * s); this.dx += e.movementX * s; this.dy += e.movementY * s } })
    c.addEventListener('mousedown', e => { if (this.mode !== 'play') return; if (!this.locked) { this.capture(); this.drag = true; if (!this.noLock) return } if (e.button === 0) { this.lmb = true; this.click() } if (e.button === 2 && this.tools.cur === 'basket') this.nextFood() })
    addEventListener('mouseup', e => { if (e.button === 0) this.lmb = false; this.drag = false }); addEventListener('contextmenu', e => e.preventDefault())
    addEventListener('wheel', e => { if (this.mode !== 'play' || this.ui.isOpen || performance.now() - (this.wh || 0) < 180) return; this.wh = performance.now(); this.cycle(e.deltaY > 0 ? 1 : -1) }, { passive: true })
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === c; if (was && !this.locked && !this.ui.isOpen && this.mode === 'play' && !this.releasing) this.ui.show('pause'); this.releasing = false }); document.addEventListener('pointerlockerror', () => { this.noLock = true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.store(); this.sound.cur?.pause() } else if (this.sound.on) this.sound.cur?.play().catch(() => {}) })
  }
  capture() { if (this.test) return; try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => { this.noLock = !this.everLocked }); p?.then?.(() => { this.everLocked = true }) } catch { this.noLock = true } }
  release() { this.lmb = false; this.petting = null; for (const q in this.player.keys) this.player.keys[q] = false; if (document.pointerLockElement) { this.releasing = true; document.exitPointerLock() } }
  /** pressing the key of what you already hold puts it away */
  tool(n, toggle) { if (n !== 'hand' && !this.has(n)) return; if (toggle && (this.tools.next || this.tools.cur) === n) n = 'hand'; if (this.tools.select(n)) this.sound.ui() }
  slot(i) { const n = this.state.held[i]; if (n) this.tool(n, 1); else if (i < slots(this.state)) this.tool('hand') }
  cycle(by) { const l = ['hand', ...this.state.held], i = l.indexOf(this.tools.next || this.tools.cur); this.tool(l[(i + by + l.length) % l.length]) }
  has(n) { return this.state.held.includes(n) }
  // ---- things lie in the world until you pick them up, and stay where you put them down
  layOut() { this.lying = {}; for (const id in ITEMS) { const o = makeItem(id), h = new THREE.Group(); o.scale.setScalar(ITEMS[id].ground); h.add(o); this.scene.add(h); this.lying[id] = { h, o, drop: 0 }; if (this.has(id)) { h.visible = false; continue } const q = this.state.lying[id]; if (q) this.lay(id, new V3(q[0], q[1], q[2]).normalize(), q[3], true); else this.toPeg(id, true) } }
  toPeg(id, quiet) { const [x, z, a] = PEGS[id]; this.lay(id, offset(HOME, x, z), a, quiet) }
  lay(id, d, yaw = 0, quiet) { const L = this.lying[id], m = T.plant(d, yaw), y = standHeight(d); m.setPosition(d.clone().multiplyScalar(R + y - .004 + ITEMS[id].lift * ITEMS[id].ground)); L.h.matrix.copy(m); m.decompose(L.h.position, L.h.quaternion, L.h.scale); L.h.visible = true; L.drop = quiet ? 0 : 1; this.state.lying[id] = [...d.toArray().map(v => +v.toFixed(5)), +yaw.toFixed(2)]; SPOT['item_' + id] = { d: d.clone(), g: L.h, y } }
  lift(id) { const s = this.state, full = s.held.length >= slots(s); if (full) { const out = this.has(this.tools.cur) ? this.tools.cur : s.held[0], at = SPOT['item_' + id].d.clone(), yaw = s.lying[id][3]; s.held[s.held.indexOf(out)] = id; this.lay(out, at, yaw); this.sound.setDown(out); this.ui.toast(`Swapped the ${ITEMS[out].name.toLowerCase()} for the ${ITEMS[id].name.toLowerCase()}`, 2000) } else s.held.push(id); delete s.lying[id]; delete SPOT['item_' + id]; this.lying[id].h.visible = false; this.sound.pickUp(id); this.tools.select(id); this.store() }
  putDown() { const s = this.state, id = this.has(this.tools.next || this.tools.cur) ? this.tools.next || this.tools.cur : s.held[s.held.length - 1], p = this.player; if (!id) return this.ui.toast('Nothing to put down', 1400); if (p.wade > .05 || bridgeAt(p.d)) { this.sound.no(); return this.ui.toast('Find some dry ground first', 1600) }
    const d = p.d.clone().addScaledVector(p.f, .95 / R).normalize(); T.resolve(d, .26); if (riverSD(d.x, d.y, d.z) < .5 || arc(d, p.d) > 1.7) d.copy(p.d).addScaledVector(p.f, .45 / R).normalize(); s.held.splice(s.held.indexOf(id), 1); this.lay(id, d, T.yawTo(d, p.d) + .4); this.sound.setDown(id); this.tools.select(s.held[0] || 'hand'); this.store() }
  /** fetched back to its usual place when it was left far from home */
  tidy(far = 26) { for (const id in this.state.lying) if (arc(SPOT['item_' + id].d, HOME) > far) this.toPeg(id, true) }
  /** pictures of the real things, for the hotbar and the shop */
  pic(k) { const P = this.pics; if (ITEMS[k]) return P.thing(k + (k === 'basket' ? this.anyFood() || '' : ''), () => { const o = makeItem(k); if (k === 'basket') o.userData.fill({ [this.food]: this.anyFood() ? 9 : 0 }, this.food); if (k === 'bucket') { o.userData.bail.rotation.x = .25; o.userData.fill(.86) } return o }, k === 'vac' ? -.95 : .45, .5); if (FOOD[k]) return P.thing(k, () => foodModel(k), k === 'hay' ? .5 : .3, .35); if (TOYS[k]) return P.thing('toy' + k, () => toy(k), .6, .3); return P.thing('egg', eggModel, .4, .2) }
  nextFood() { const l = Object.keys(FOOD), i = l.indexOf(this.food); for (let j = 1; j <= 3; j++) { const f = l[(i + j) % 3]; if (this.state.food[f] > 0 || j === 3) { this.food = f; break } } this.sound.ui() }
  anyFood() { const F = this.state.food; if (F[this.food] > 0) return this.food; const o = Object.keys(F).find(k => F[k] > 0); if (o) this.food = o; return o }
  applySettings() { const s = this.state.set; this.sound.setVol('music', s.music); this.sound.setVol('sfx', s.sfx) }
  store() { const s = this.state; if (this.wiped) return; if (this.mode === 'play') s.at = this.spotNow(); s.garden = this.garden.data; const n = (v) => +v.toFixed(3); s.flock = this.flock.friends.map(f => ({ id: f.id, name: f.name, dye: f.dye, wool: n(f.wool), age: f.age, follow: f.follow, hearts: f.hearts, love: n(f.love), food: n(f.food), water: n(f.water), d: f.d.toArray().map(v => +v.toFixed(5)) })); save(s) }
  /** grow the whole planet again after a visit to the Plant Lab */
  replant() { this.scene.remove(this.flora); this.flora.traverse(o => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose() } }); this.flora = buildFlora(1); const G = this.garden; this.scene.remove(G.root); for (const l of G.all) { l.m.geometry.dispose(); l.m.dispose() } this.garden = new Garden(G.data); this.scene.add(this.flora, this.garden.root); this.sceneT = -1 }
  async openLab() { const { Lab } = await import('../ui/lab.js'); this.ui.title(false); new Lab(this).open() }
  reset() { this.wiped = true; wipe(); location.reload() }
  after(t, fn) { this.tickers.push({ t, fn }) }

  // ---- wool, yarn, coins
  earn(n) { n = Math.round(n); this.state.coins += n; this.ui.gain(n) }
  pay(n) { if (this.state.coins < n) { this.sound.no(); return false } this.state.coins -= n; this.sound.coin(2); return true }
  addWool(s, n) { const b = this.state.bag[s.id] ||= { n: 0, v: 0 }; b.n += n; b.v += n * valueOf(s.id) * (s.dye ? 1.25 : 1); const k = this.state.book[s.id]; if (k) k.wool = (k.wool || 0) + n }
  bonus() { return this.flock.has('frosty') ? 1.2 : 1 }
  prices() { const s = this.state, b = this.bonus(); return { yarn: Math.round(yarnWorth(s) * b), raw: Math.round(bagWorth(s) * RAW * b) } }
  /** raw wool in the bag becomes balls of yarn, a little every frame the wheel turns */
  windYarn(dt) {
    const s = this.state, n = bagCount(s), take = Math.min(1, dt * Math.max(14, this.spinFrom / 2.2) / n); let id
    for (id of Object.keys(s.bag)) { const b = s.bag[id], y = s.yarn[id] ||= { n: 0, v: 0 }, q = b.n * take, v = b.v * take; y.n += q; y.v += v; b.n -= q; b.v -= v; if (b.n < .02) delete s.bag[id] }
    this.wound += n * take; s.spun = s.spun || yarnCount(s) > 1; const G = SPOT.spin.g.userData
    if (Math.random() < dt * 26) this.puffs.fly(this.tools.nozzleAt(new V3()), _a.set(-.95, 1.05, .05).applyMatrix4(SPOT.spin.m).clone(), BY[id].c[0], .10, .45, .7); if (Math.random() < dt * 7) this.sound.pluck(Math.floor(this.wound / 5) % 8)
    if (this.wound > 6) { this.wound = 0; const at = G.yarn.getWorldPosition(new V3()); this.puffs.fly(at, () => this.tools.nozzleAt(_b), BY[id].c[0], .13, .55, .5); this.sound.bell(1174, .035, 0, .6) } if (n * (1 - take) < .05) { s.bag = {}; this.sound.fanfare(3); this.ui.toast(`<b>${Math.round(yarnCount(s))} yarn</b> ready. Bramble at the striped stall buys it.`, 3600); this.store() }
  }
  sell(kind) { const s = this.state, v = this.prices()[kind]; if (!v || kind === 'raw' && !this.has('vac')) return; if (kind === 'yarn') s.yarn = {}; else s.bag = {}; s.sold = true; this.earn(v); for (let i = 0; i < Math.min(10, 2 + v / 12); i++) setTimeout(() => this.sound.coin(i), i * 75); this.store() }
  buyFood(k, n = 1) { if (this.pay(FOOD[k].cost * n)) { if (!this.has('basket')) this.toPeg('basket', true); this.state.food[k] += n; this.state.bought = true; this.food = k } }
  buyEgg() { if (this.pay(EGG_COST)) this.state.eggs++ }
  buyDye(k) { if (this.pay(DYES[k][2])) this.state.dyes[k] = true }
  buyToy(k) { if (!this.state.toys[k] && this.pay(TOYS[k].cost)) { this.state.toys[k] = true; this.showToy(k); this.sound.fanfare(3); this.store() } }
  upgrade(k) { const l = this.state.up[k]; if (this.pay(UP[k].cost[l])) { this.state.up[k]++; this.sound.fanfare(3); this.player.boots = this.state.up.boots } }
  order() { const s = this.state; if (!s.order) { const known = SPECIES.filter(x => s.book[x.id] && x.rar !== 'legendary'), id = (known.length ? pick(known.slice(-6)) : SPECIES[0]).id, n = 8 + 2 * Math.floor(Math.random() * 5); s.order = { id, n, pay: Math.round(n * valueOf(id) * 2.2) } } return s.order }
  fillOrder() { const s = this.state, o = s.order, b = o && s.yarn[o.id]; if (!b || b.n < o.n) return; b.v *= 1 - o.n / b.n; b.n -= o.n; if (b.n < .05) delete s.yarn[o.id]; this.earn(o.pay); this.sound.fanfare(4); s.order = null; s.orders++ }
  discover(id) { const b = this.state.book; if (b[id]) return; b[id] = { at: Date.now(), friend: 0, wool: 0 }; this.ui.found(id); this.sound.fanfare(5); this.store(); if (seen(this.state) === SPECIES.length) setTimeout(() => this.ui.toast('<b>The book is complete.</b> Every sheep on the planet knows your name.', 8000), 5000) }
  luck() { return this.flock.has('clover') ? .12 : 0 }
  setTalk(v) { SPOT.bramble.g.userData.talk = v }

  // ---- friends
  dye(s, hex) { s.dye = hex; s.rig?.dye(hex); this.sound.pop() }
  setFree(s) { s.friend = s.follow = false; s.hearts = 0; s.home = s.d.clone(); this.store() }
  toggleFollow(s) { if (!s.follow && s.love < 20) { this.ui.toast(`${s.name} would rather not. Food, water and a pat might help.`); this.sound.baa(.9); return } if (!s.follow && this.flock.followers.length >= 6) { this.ui.toast('Six followers is a full parade'); this.sound.no(); return } s.follow = !s.follow; s.state = 'idle'; s.t = 1; s.glad = 1; this.sound.baa(s.age < 1 ? .6 : 1); if (s.follow) this.hearts(s, 3) }
  pet(s) { this.tools.reach = 1; s.glad = 1.4; s.jig = .5; s.squash = .07; this.sound.baa(s.age < 1 ? .6 : 1); this.hearts(s, 3); if ((s.petT || -99) + 25 < this.t) { s.petT = this.t; this.flock.cheer(s, 5) } if (s.state === 'sleep') { s.state = 'idle'; s.t = 2 } }
  letGo() { const s = this.petting; this.petting = null; if (s) this.pet(s) }
  hearts(s, n = 4) { this.motes.burst(this.flock.at(s, (s.rig?.cy || .6) + (s.rig?.ry || .4) + .1), n, { kind: 'heart', color: ['#ee7f92', '#f7a9b4'], size: .15, life: 1.5, spread: .8, up: .8, drag: 1 }) }
  woolColor(s) { if (s.dye) return s.dye; if (s.id === 'rainbow') return _c.setHSL(Math.random(), .7, .78).getStyle(); return s.sp.c[Math.random() < .75 ? 0 : 1] }
  born(a, b, id) {
    const d = a.d.clone().add(b.d).normalize(), l = this.flock.add(id, offset(d, .6, .5), { friend: true, follow: a.follow && b.follow && this.flock.followers.length < 6, age: 0, wool: .5, hearts: 99, love: 75, food: 1, water: 1, y: .3, vy: 2, home: HOME.clone() }); this.state.bred = true; for (const s of [a, b]) { this.flock.cheer(s, 25); s.glad = 2.5 }
    this.hearts(l, 14); this.sound.fanfare(4); this.sound.baa(.55); this.ui.toast(`<b>${l.name}</b> the ${BY[id].name} lamb is here`, 3600); this.discover(id); this.state.book[id].friend++; this.store()
  }
  whistle() { this.sound.tone(900, 1500, .16, .06); this.sound.tone(1500, 1150, .22, .06, 'sine', .17); const p = this.player, f = this.flock.followers; if (f.length) { f.forEach(s => { if (arc(s.d, p.d) > 5) this.flock.recall(s) }); return } const l = this.flock.friends.filter(s => s.love >= 20 && !(this.flock.inPasture(s) && !DOORS.gate.open)).sort((a, b) => arc(a.d, p.d) - arc(b.d, p.d)).slice(0, 3); l.forEach(s => { s.follow = true; if (arc(s.d, p.d) > 12) this.flock.recall(s) }); if (!l.length) this.ui.toast(this.flock.friends.length ? 'Everyone is in the pasture. Open the gate first.' : 'No friends in earshot yet') }
  giveFood(s) {
    if (!s || this.tools.kick > .25) return; const k = this.anyFood(); if (!k) { this.sound.no(); this.ui.toast('No food left. Bramble sells hay at the striped stall.'); return }
    this.state.food[k]--; this.tools.kick = 1; if (s.state === 'sleep') { s.state = 'idle'; s.t = 2 } const r = this.flock.feed(s, FOOD[k]); this.sound.munch('feed'); this.hearts(s, r === 'friend' ? 16 : 4); s.glad = 1.2; s.jig = .4; this.discover(s.id)
    if (r === 'friend') { this.state.book[s.id].friend++; if (this.flock.friends.length > this.maxFlock) { s.friend = s.follow = false; this.ui.toast('Your flock is full. Set someone free to make room.') } else { if (this.flock.followers.length > 6) s.follow = false; this.sound.fanfare(4); this.ui.toast(`<b>${s.name}</b> the ${s.sp.name} is your friend now`, 3600) } this.store() }
    else if (r === 'happy' && s.age >= 1 && s.love >= 55 && this.flock.friends.some(o => o !== s && o.age >= 1 && o.love >= 55 && o.eager <= 0 && arc(o.d, s.d) < 7)) this.ui.toast(`${s.name} is feeling sociable. Feed a friend nearby too.`, 3200)
  }

  // ---- the ranch: doors, troughs, toys, bed, nest
  setGate(open, quiet) { DOORS.gate.open = open; this.state.gate = open; if (quiet) DOORS.gate.k = open ? 1 : 0; else { this.sound.latch(); this.sound.door(open) } }
  useDoor(n) {
    const D = DOORS[n], s = this.state; if (n === 'gate') { this.setGate(!D.open); if (!D.open) { const m = this.flock.friends.filter(q => this.flock.inPasture(q)).length; if (m) { s.penned = true; this.ui.toast(m === 1 ? 'One friend safe in the pasture' : `${m} friends safe in the pasture`) } } this.store(); return }
    if (D.locked) { if (!s.key) { D.shake = .5; this.sound.rattle(); this.ui.toast(seen(s) >= 4 ? 'Locked. Bramble has something for you.' : 'Locked. Maybe Bramble knows who has the key.', 3000); return } D.locked = false; s.mill = true; this.sound.unlock(); this.ui.toast('The old key turns', 2200); this.after(.5, () => { D.open = true; this.sound.door(true) }); this.store(); return }
    D.open = !D.open; this.sound.door(D.open)
  }
  fillFeed() { const s = this.state, k = this.anyFood(); if (!this.has('basket')) { this.sound.no(); return this.ui.toast('Bring the food basket') } this.tool('basket'); if (s.stock.feed > .97) return this.ui.toast('The hay trough is full'); if (!k) { this.sound.no(); return this.ui.toast('No food to put in. Bramble sells hay.') } s.food[k]--; s.stock.feed = Math.min(1, s.stock.feed + FOOD[k].fill * 1.4); if (s.stock.feed > .15 && s.stock.water > .15) s.filled = true; this.sound.munch('feed'); if (this.tools.cur === 'basket') this.tools.kick = 1; const at = SPOT.feed.d.clone().multiplyScalar(R + heightAt(SPOT.feed.d) + .55); this.motes.burst(at, 12, { kind: 'dot', color: ['#ecca78', '#d2a54e'], size: .05, life: .7, spread: 1.4, up: 1.2, grav: 5 }) }
  capacity() { return 7 + this.state.up.can * 3 }
  fillWater(n) { const s = this.state, q = Math.min(1 - s.stock.water, n); s.stock.water += q; if (s.stock.feed > .15 && s.stock.water > .15) s.filled = true; return q }
  pourTrough() { const s = this.state; if (!this.has('bucket')) { this.sound.no(); return this.ui.toast('Bring a bucket of water') } this.tool('bucket'); if (s.stock.water > .97) return this.ui.toast('The water trough is full'); if (s.can < .03) { this.sound.no(); return this.ui.toast('The bucket is empty. Fill it at the well or the river.') } const per = this.capacity() / 11, q = this.fillWater(s.can * per); s.can = Math.max(0, s.can - q / per); this.sound.splash(); this.motes.burst(SPOT.water.d.clone().multiplyScalar(R + heightAt(SPOT.water.d) + .5), 14, { kind: 'dot', color: ['#dff6ff', '#a9dcdc'], size: .05, life: .6, spread: 1.4, up: 1.6, grav: 6 }) }
  refill() { if (!this.has('bucket')) { this.sound.no(); return this.ui.toast('You need the bucket') } this.tool('bucket'); this.state.can = 1; this.tools.kick = .6; this.sound.splash() }
  /** strike a match under the logs */
  light() { const s = this.state; if (s.fire) return; if ((this.soak || 0) > this.t) { this.sound.no(); return this.ui.toast('The logs are still soaking. Give them a minute.') } this.sound.match(); this.tools.reach = 1; this.after(.45, () => { s.fire = true; SPOT.fire.g.userData.lit = true; this.motes.burst(this.firePos(.3), 16, { kind: 'glow', color: ['#ff9a3a', '#ffd070'], glow: 2.4, size: .07, life: .9, spread: 1.4, up: 1.6 }); this.store() }) }
  firePos(h) { return SPOT.fire.d.clone().multiplyScalar(R + heightAt(SPOT.fire.d) + h) }
  douse() { const s = this.state; s.fire = false; this.soak = this.t + 25; SPOT.fire.g.userData.lit = false; this.sound.hiss(); this.steam = 4; this.motes.burst(this.firePos(.35), 26, { kind: 'smoke', color: ['#f3f4f6', '#d9dee6'], size: .55, life: 2.6, spread: 1.1, up: 1.3, drag: .6 }); this.ui.toast('The fire hisses out', 2200); this.store() }
  showToy(k) { const o = SPOT.toys[k]; if (!o || o.g.visible) return; o.g.visible = true; if (o.r) addSolid(o.d, o.r) }
  playToy(k, s) { const o = SPOT.toys[k], near = arc(s.d, this.player.d) < 16; if (k === 'ball') { _a.copy(o.d).sub(s.d); _a.addScaledVector(o.d, -_a.dot(o.d)).normalize(); o.v.copy(_a).multiplyScalar(3.4); if (near) this.sound.boing() } if (k === 'chime') { o.ring = 2; if (near) [1046, 1318, 1568, 1760].forEach((f, i) => this.sound.bell(f, .03, i * .16)) } if (k === 'swing') { o.tip = 3; if (near) this.sound.tone(300, 420, .2, .04, 'triangle') } if (k === 'brush') s.jig = 1; if (near) this.hearts(s, 2) }
  toys(dt, t) {
    const B = SPOT.toys.ball, W = SPOT.toys.swing; if (B.g.visible) { _a.copy(B.d).sub(this.player.d); const l = _a.length() * R; if (l < .62 && this.player.h < .6) { _a.addScaledVector(B.d, -_a.dot(B.d)).normalize(); B.v.addScaledVector(_a, 1.2 + this.player.speed * .5); if ((this.kickT || 0) < t) { this.kickT = t + .5; this.sound.boing() } }
      const sp = B.v.length(); if (sp > .02) { B.v.multiplyScalar(Math.exp(-.9 * dt)).clampLength(0, 7); _b.crossVectors(B.d, B.v).normalize(); B.d.addScaledVector(B.v, dt / R).normalize(); B.v.addScaledVector(B.d, -B.v.dot(B.d)); B.g.quaternion.premultiply(_q.setFromAxisAngle(_b, sp * dt / .3)); const off = arc(B.d, PASTURE.d); if (off > PASTURE.r - .55) { _a.copy(PASTURE.d).sub(B.d).normalize(); B.v.addScaledVector(_a, -1.7 * Math.min(0, B.v.dot(_a))); B.d.addScaledVector(_a, (off - PASTURE.r + .55) / R).normalize() } }
      B.g.position.copy(B.d).multiplyScalar(R + heightAt(B.d) + .29) }
    if (W.g.visible) { W.tip = Math.max(0, (W.tip || 0) - dt); W.k = damp(W.k ?? .2, W.tip > 0 ? Math.sin(t * 3.4) * .24 : .2, 6, dt); W.g.userData.plank.rotation.z = W.k }
    const st = this.state.stock; for (const [n, lo, hi] of [['feed', .22, .47], ['water', .20, .43]]) { const f = SPOT[n].g.userData.fill; f.visible = st[n] > .015; f.position.y = lerp(lo, hi, st[n]) }
  }
  sleepNow() { if (this.fade) return; this.fade = 1; this.ui.sleep(true); this.sound.page(); this.after(1.3, () => { const s = this.state; s.day += s.hour > 12 ? 1 : 0; s.hour = 6.4; this.tidy(); for (const q of this.flock.friends) { q.food = Math.max(.15, q.food - .3); q.water = Math.max(.15, q.water - .35); q.wool = Math.min(1.6, q.wool + .3); q.age = Math.min(1, q.age + .4); q.state = 'idle' } this.sky.setHour(s.hour); this.after(.7, () => { this.fade = 0; this.ui.sleep(false); this.ui.toast(`Good morning. Day ${s.day}.`, 3000); this.sound.fanfare(4); this.store() }) }) }
  milling() { const s = this.state; if (s.millDay === s.day) return this.ui.toast('The stones are still working. Come back tomorrow.'); s.millDay = s.day; s.food.hay += 3; s.food.apple += 1; this.sound.fanfare(3); this.ui.toast('<b>3 hay and an apple</b>, ground fresh. The mill makes more every day.', 3600); this.store() }
  makeEgg() { this.egg = eggModel(); this.egg.visible = false; const h = new THREE.Group(); h.add(this.egg); h.applyMatrix4(SPOT.nest.m); this.scene.add(h); this.egg.position.y = .16 }
  hatch() { const s = this.state, l = SPECIES.filter(x => x.egg); let r = Math.random() * l.reduce((a, b) => a + b.egg, 0), id = l[0].id; const nu = l.filter(x => !s.book[x.id]); for (const x of l) if ((r -= x.egg) <= 0) { id = x.id; break } if (nu.length && Math.random() < .6) id = pick(nu).id; s.egg = null; s.hatched = true
    const d = SPOT.nest.d.clone().lerp(SPOT.door_barn.d, .35).normalize(), q = this.flock.add(id, d, { friend: true, follow: this.flock.followers.length < 6, age: .15, wool: .5, hearts: 99, love: 80, food: 1, water: 1, y: .4, vy: 3, home: HOME.clone() }); this.motes.burst(SPOT.nest.d.clone().multiplyScalar(R + heightAt(SPOT.nest.d) + 1), 30, { kind: 'star', color: ['#fff2b0', '#cfe4f5', '#fbd3dd'], glow: 1.3, size: .24, life: 1.3, spread: 3, up: 2 }); this.sound.pop(); this.sound.fanfare(5); this.discover(id); this.state.book[id].friend++; this.hearts(q); this.store() }

  // ---- looking at things
  aim(range, cone) { let best = null, m = -9; const C = this.cam.position, D = this.player.dir; for (const s of this.flock.list) { if (!s.rig?.root.visible) continue; const v = this.flock.at(s, s.rig.cy * .8).sub(C), l = v.length(), dot = v.dot(D) / l, near = l - s.rad; if (near > range) continue; const k = dot + Math.atan2(s.rad, l) * .35 - near * .03; if (dot + Math.atan2(s.rad, l) * .6 > cone && k > m) { m = k; best = s } } return best }
  /** the usable thing in front of you, if any: nearest by angle within its reach */
  spot() {
    const p = this.player, C = this.cam.position, D = p.dir; let best = null, m = -9
    for (const [n, r, h] of [['bramble', 3.4, 1.3], ['spin', 3.0, 1.2], ['bench', 2.3, .9], ['bed', 2.1, .6], ['nest', 2.0, .4], ['well', 2.4, .7], ['feed', 2.3, .5], ['water', 2.3, .5], ['gate', 2.5, .8], ['fire', 2.1, .3], ...Object.keys(this.state.lying).map(i => ['item_' + i, 2.3, .15]), ['door_barn', 2.7, 1.3], ['door_mill', 2.5, 1.3], ['mill', 2.3, 1.0], ...REGIONS.slice(1).map(r => ['cairn_' + r.id, 2.6, .7])]) {
      const d = SPOT[n].d, l = arc(d, p.d); if (l > r) continue; if (n === 'mill' && !DOORS.mill.open) continue; const it = n.startsWith('item_'), base = it ? SPOT[n].y : n === 'nest' || n === 'bed' || n === 'bench' ? standHeight(d) : heightAt(d), v = _a.copy(d).multiplyScalar(R + base + h).sub(C), q = v.dot(D) / v.length(); if (q < (l < .9 ? .1 : .62)) continue
      const k = q - l * .06 - (n.startsWith('door') ? .12 : 0) + (it ? .10 : 0); if (k > m) { m = k; best = n } }
    if (!best && riverSD(p.d.x, p.d.y, p.d.z) < 1.5 && !bridgeAt(p.d) && this.state.can < .9 && this.tools.cur === 'bucket') best = 'river'; return best
  }
  interact() {
    const s = this.state, a = this.at; if (this.look?.friend && !a) { this.petting = this.look; this.petT = 0; return }
    if (a?.startsWith('item_')) return this.lift(a.slice(5)); if (a === 'fire') return this.light()
    if (a === 'bramble') { if (!s.key && seen(s) >= 4) { s.key = true; this.sound.unlock(); this.store(); return this.ui.show('shop', 'Four kinds of sheep already? Then you should have this. The key to the old mill, over the hill past my stall.') } this.ui.show('shop') }
    else if (a === 'bench') { this.sound.ui(); this.ui.show('bench') } else if (a === 'gate') this.useDoor('gate'); else if (a === 'door_barn') this.useDoor('barn'); else if (a === 'door_mill') this.useDoor('mill'); else if (a === 'mill') this.milling()
    else if (a === 'feed') this.fillFeed(); else if (a === 'water') this.pourTrough(); else if (a === 'well' || a === 'river') this.refill()
    else if (a === 'bed') { if (s.hour > 17.5 || s.hour < 5.5) this.sleepNow(); else this.ui.toast('Not tired yet. The bed will be here when the sun goes down.') }
    else if (a === 'nest' && !s.egg && s.eggs) { s.eggs--; s.egg = { t: 28 }; this.sound.pop() } else if (a === 'spin') { if (this.has('vac')) { this.tool('vac'); this.spinFrom = bagCount(s) } else { this.sound.no(); this.ui.toast('Your wool is in the vacuum. Bring it here.') } } else if (a?.startsWith('cairn_')) this.readStone(a.slice(6))
  }
  click() { if (this.tools.cur === 'hand') { if (this.look) this.pet(this.look); else if (this.at) this.interact(); return } if (this.tools.cur === 'basket') { if (this.look) this.giveFood(this.look); else if (this.at === 'feed') this.fillFeed() } }
  readStone(id) { const l = SPECIES.filter(x => x.where?.[id]), b = this.state.book, nm = (x) => b[x.id] ? x.name : 'someone new', dayT = l.filter(x => !x.when).map(nm), late = l.filter(x => x.when); this.sound.bell(784, .05); this.sound.bell(1174, .04, .14); this.ui.toast(`<b>${REGIONS.find(r => r.id === id).name}</b><br>Home of ${[...new Set(dayT)].join(', ') || 'nobody by day'}.${late.map(x => ` ${b[x.id] ? x.name : 'Someone shy'} comes out ${x.when === 'night' ? 'after dark' : 'at golden hour'}.`).join('')}`, 5200) }
  room() { return bagSize(this.state.up.bag) - bagCount(this.state) }
  full() { if ((this.fullT || 0) > this.t) return; this.fullT = this.t + 3; this.sound.no(); this.ui.toast('The vacuum bag is full. Take it to the spinning wheel by the barn.', 2400) }
  spray(s, n, size) { for (let i = 0; i < n; i++) this.puffs.fly(this.flock.at(s, s.rig.cy).add(rnd(_b, s.rad * 1.7)), () => this.tools.nozzleAt(_b), this.woolColor(s), size * (.6 + Math.random() * .7), .32 + Math.random() * .22, .25) }
  vacuum(dt) {
    const up = this.state.up, range = 2.5 + up.radius * .55, cone = .86 - up.radius * .045, power = (7 + up.power * 4) * (this.flock.has('thunder') ? 1.4 : 1), C = this.cam.position, D = this.player.dir
    for (const s of this.flock.list) { if (!s.rig?.root.visible) continue; const v = this.flock.at(s, s.rig.cy).sub(C), l = v.length(), near = l - s.rad; if (near > range || v.dot(D) / l + Math.atan2(s.rad, l) * .45 < cone) continue
      if (this.room() < .05) { this.full(); break } const n = this.flock.shear(s, Math.min(power * (1 - clamp(near / range) * .6) * dt, this.room())); if (n <= 0) continue; s.v.multiplyScalar(Math.exp(-7 * dt)); s.state = 'idle'; s.t = Math.max(s.t, .7); this.addWool(s, n); s.pf = (s.pf || 0) + n * 1.9; if (s.pf > 1) { this.spray(s, Math.floor(s.pf), .12); s.pf %= 1; this.sound.pluck(Math.floor(bagCount(this.state) / 8)) } }
    if (Math.random() < dt * 26) { const n = this.tools.nozzleAt(new V3()), p = n.clone().addScaledVector(D, .6 + Math.random() * range * .8).add(rnd(_b, .9)); this.motes.emit(p, { kind: 'dot', size: .02, life: .26, color: '#fffaf0', alpha: .6, vel: n.sub(p).multiplyScalar(3.4) }) }
  }
  /** water makes grass spring back, flowers come up, sheep happy and troughs full */
  water(dt) {
    const s = this.state, p = this.player; if (s.can <= 0) { if ((this.dryT || 0) < this.t) { this.dryT = this.t + 3; this.sound.no(); this.ui.toast('The bucket is empty. Fill it at the well or the river.') } return 0 }
    s.can = Math.max(0, s.can - dt / this.capacity()); const reach = clamp(1.7 + p.pitch * 1.5, .8, 2.3), d = p.d.clone().addScaledVector(p.f, reach / R).normalize(), from = this.tools.lip.getWorldPosition(new V3()), to = d.clone().multiplyScalar(R + standHeight(d)), v = to.clone().sub(from)
    if ((this.tools.pour || 0) < .7) return 0 // it takes a moment to tip
    // a tumbling sheet of water from the rim, not a sprinkle
    for (let i = dt * 420 + Math.random(); i > 1; i--) { const T = .40 + Math.random() * .05, side = _a.crossVectors(d, p.f).multiplyScalar((Math.random() - .5) * .16), vel = v.clone().add(rnd(_b, .22)).multiplyScalar(1 / T).addScaledVector(d, 3 * T); this.motes.emit(from.clone().add(side), { kind: 'dot', size: .012 + Math.random() ** 2 * .030, life: T, color: ['#f2fbfb', '#d5eef0', '#b5dde3'][i % 3 | 0], alpha: .8, vel, grav: 6 }) }
    if (Math.random() < dt * 30) this.motes.burst(to, 3, { kind: 'dot', color: '#dff6ff', size: .03, life: .3, spread: 1.2, up: 1, grav: 6 })
    paintGrass(d, 1.15, 1, dt * 1.4); if (Math.random() < dt * 5 && this.garden.sprout(offset(d, (Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5)) && Math.random() < .5) this.sound.pop(); if (arc(d, SPOT.water.d) < 1.1) this.fillWater(dt * .16)
    if (s.fire && arc(d, SPOT.fire.d) < 1.0) { this.wetF = (this.wetF || 0) + dt; if (Math.random() < dt * 14) this.motes.emit(this.firePos(.4), { kind: 'smoke', size: .4, life: 1.8, color: '#eef1f4', alpha: .5, grow: 2, vel: d.clone().multiplyScalar(.9) }); if (this.wetF > .4) { this.wetF = 0; this.douse() } }
    if (arc(d, SPOT.bramble.d) < 1.3 && (this.bathT || 0) < this.t) { this.bathT = this.t + 20; this.setTalk(true); this.after(1.4, () => this.setTalk(false)); for (let i = 0; i < 8; i++) this.after(i * .11, () => this.sound.talk()); this.ui.toast('<b>Bramble:</b> I had a bath on Tuesday, thank you.', 2800) }
    const q = this.look; if (q) { q.water = 1; q.glad = .6; if (q.friend && (q.showerT || -99) + 40 < this.t) { q.showerT = this.t; this.flock.cheer(q, 6); this.hearts(q, 3) } } return 1
  }
  nearPasture() { return arc(this.player.d, PASTURE.d) < PASTURE.r + 7 }
  homeDir() { const p = this.player; if (this.mode === 'title' || arc(p.d, HOME) < 22) return null; _a.copy(HOME).addScaledVector(p.d, -HOME.dot(p.d)).normalize(); return Math.round(Math.atan2(_b.crossVectors(p.f, p.d).dot(_a), p.f.dot(_a)) * 180 / Math.PI) }

  // ---- frame
  loop() {
    const n = performance.now(), dt = Math.min(.05, (n - this.last) / 1000), raw = (n - this.last) / 1000; this.last = n; this.step(dt); this.render(); if (this.warm?.length && this.mode === 'title') this.pics.get(this.warm.shift())
    // keep it smooth: trade a little sharpness when frames run long
    if (raw < .5 && this.mode === 'play') { this.fpsT += raw; this.fpsN++; if (this.fpsT > 2.5) { const f = this.fpsN / this.fpsT; this.fpsT = this.fpsN = 0; const s = f < 38 ? Math.max(.78, this.scale * .92) : f > 57 && this.scale < 1 ? Math.min(1, this.scale * 1.07) : this.scale; if (Math.abs(s - this.scale) > .02 && !(s > this.scale && this.floor > this.t)) { if (s < this.scale) this.floor = this.t + 45; this.scale = s; this.resize() } } }
  }
  step(dt) {
    this.t += dt; const t = U.uTime.value = this.t, p = this.player, ui = this.ui, s = this.state, play = this.mode === 'play' && !ui.isOpen && !this.fade
    if (this.lab) return this.labStep(dt)
    if (this.mode === 'title') { const a = t * .045 + .6; this.cam.position.set(Math.sin(a) * 66, 71, Math.cos(a) * 66); this.cam.up.set(0, 1, 0); this.cam.lookAt(0, 49, 0); this.cam.updateMatrixWorld(); if (this.cam.fov !== 40) { this.cam.fov = 40; this.cam.updateProjectionMatrix() } }
    else { p.crowd = 0; p.update(dt, play)
      if (this.mode === 'fly') { this.flyT += dt / 3.4; const k = clamp(this.flyT), e = k * k * k * (k * (k * 6 - 15) + 10), q = this.cam.quaternion.clone(), to = this.cam.position.clone(), l = lerp(this.flyFrom.p.length(), to.length(), e); this.cam.position.lerpVectors(this.flyFrom.p, to, e).setLength(Math.max(l, to.length())); this.cam.quaternion.slerpQuaternions(this.flyFrom.q, q, e ** 1.4); this.cam.fov = lerp(40, 68, e); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); if (e > .6 && this.sky.wide) this.sky.shadows(false); if (k >= 1) { this.mode = 'play'; ui.play(); this.tools.root.visible = true; this.tools.swap = 0; if (!s.met) ui.toast('Welcome to Woolworld', 3600) } } }
    // the day goes by, except in menus
    if (play && !this.frozen) { const h = s.hour + dt * (s.hour > 5.5 && s.hour < 20.5 ? DAY : NIGHT); if (h >= 24) s.day++; s.hour = h % 24 } this.sky.setHour(s.hour); if (this.sky.phase !== this.sound.phase) this.sound.music(this.sky.phase)
    const pos = p.pos; U.uPlayer.value.copy(this.mode === 'title' ? _a.set(0, 999, 0) : pos); this.sky.update(dt, this.mode === 'title' ? this.cam.position : pos); U.uWind.value = .75 + .35 * Math.sin(t * .31) * Math.sin(t * .17 + 2)
    // tools and targets
    const cur = this.tools.cur; this.look = play ? this.aim(cur === 'vac' ? 2.5 + s.up.radius * .55 : 2.3, .93) : null; this.at = play ? this.spot() : null; if (this.at && this.look && (arc(this.look.d, p.d) - this.look.rad < arc(SPOT[this.at]?.d || this.look.d, p.d) - .5)) this.at = null
    this.luring = play && cur === 'basket' && !!this.anyFood(); if (this.look && cur === 'basket' && !this.look.follow && this.look.state !== 'sleep') { this.look.state = 'idle'; this.look.t = Math.max(this.look.t, .6) }
    let fire = 0, pour = 0; if (play && this.lmb && this.tools.swap > .7) { if (cur === 'vac') { fire = 1; this.vacuum(dt) } else if (cur === 'bucket') { fire = s.can > 0 ? 1 : 0; pour = this.water(dt) } } this.vacS = damp(this.vacS || 0, cur === 'vac' ? fire : 0, 9, dt)
    if (this.petting) { const q = this.petting; if (q !== this.look) this.petting = null; else if ((this.petT += dt) > .42) { this.petting = null; this.toggleFollow(q) } }
    this.tools.update(dt, t, p, { fire, fill: clamp(bagCount(s) / bagSize(s.up.bag)), water: s.can, food: this.food, foods: s.food, dx: this.dx, dy: this.dy }); this.dx = this.dy = 0
    for (const id in this.lying) { const L = this.lying[id]; if (!L.h.visible) continue; if (L.drop > 0) { L.drop = Math.max(0, L.drop - dt * 4.5); L.o.position.y = L.drop * L.drop * .34; L.o.rotation.z = Math.sin(L.drop * 9) * .10 * L.drop } if (id === 'bucket') L.o.userData.fill(s.can, t); if (id === 'basket') L.o.userData.fill(s.food, this.food); if (id === 'vac') L.o.userData.fill(clamp(bagCount(s) / bagSize(s.up.bag))) }
    if (this.steam > 0) { this.steam -= dt; if (Math.random() < dt * 9) this.motes.emit(this.firePos(.2), { kind: 'smoke', size: .45, life: 2.8, color: '#e8ebef', alpha: .34, grow: 2.2, vel: SPOT.fire.d.clone().multiplyScalar(.6), wob: .2 }) }
    const spinning = this.at === 'spin' && p.keys.KeyE && this.has('vac') && bagCount(s) > .05; if (spinning) { this.spinFrom ||= bagCount(s); this.windYarn(dt) } this.spin = damp(this.spin, spinning ? 1 : 0, spinning ? 5 : 1.5, dt); { const G = SPOT.spin.g.userData; G.wheel.rotation.z -= this.spin * 7 * dt; G.yarn.rotation.z += this.spin * 9 * dt; G.yarn.scale.setScalar(.45 + clamp(this.wound / 6) * .6) }
    this.flock.update(dt, t); if (p.crowd) p.v.multiplyScalar(Math.exp(-p.crowd * 9 * dt)); if (this.mode === 'play') this.nature(dt); this.toys(dt, t); this.garden.update(dt); this.home.userData.update(dt, t, pos); this.critters.update(dt, p, s.fire ? SPOT.fire : null, () => this.sound.pop())
    // friends stay behind when you shut the gate on them
    if (!DOORS.gate.open && arc(p.d, PASTURE.d) > PASTURE.r + .3) for (const q of this.flock.followers) if (this.flock.inPasture(q)) { q.follow = false; q.state = 'idle'; q.t = 1; s.penned = true }
    for (const q of this.tickers) q.t -= dt; const due = this.tickers.filter(q => q.t <= 0); this.tickers = this.tickers.filter(q => q.t > 0); due.forEach(q => q.fn())
    const E = s.egg; this.egg.visible = !!E; if (E) { E.t -= dt; const w = clamp(1 - E.t / 28); this.egg.rotation.z = Math.sin(t * (4 + w * 16)) * .16 * w * (Math.sin(t * 1.7) > -.2 ? 1 : .1); if (E.t <= 0) this.hatch() }
    // discovery by looking
    if (play) for (const q of this.flock.list) { if (s.book[q.id] || !q.rig?.root.visible) continue; const v = this.flock.at(q, .7).sub(this.cam.position), l = v.length(); if (l < 9.5 && v.dot(p.dir) / l > .86) { this.gaze[q.uid] = (this.gaze[q.uid] || 0) + dt; if (this.gaze[q.uid] > .45) { this.discover(q.id); break } } }
    this.region = regionAt(p.d); this.sceneT = (this.sceneT || 0) - dt; if (this.sceneT < 0) { this.sceneT = .35; const v = this.mode === 'title' ? _a.copy(this.cam.position).normalize() : p.d; this.flora.userData.update(v, this.mode !== 'play'); T.regrow(1) }
    this.saveT = (this.saveT || 0) + dt; if (this.saveT > 12 && this.mode === 'play') { this.saveT = 0; this.store() }
    // sound world
    const rv = clamp(1 - Math.max(0, riverSD(p.d.x, p.d.y, p.d.z)) / 9), on = this.mode !== 'title'; this.sound.update(dt, { river: on ? rv : 0, fire: on ? clamp(1 - arc(p.d, SPOT.fire.d) / 7) * SPOT.fire.g.userData.k : 0, vac: this.vacS, pour, spin: this.spin, height: clamp(p.gh / 4), night: on ? U.uNight.value : 0 })
    if (p.step && p.wade < .15) this.sound.step(bridgeAt(p.d) || T.floorAt(p.d) !== null && T.floorAt(p.d) !== undefined ? 'wood' : terrain(p.d.x, p.d.y, p.d.z).dirt < .1 ? 'dirt' : 'grass'); if (p.jumped) { p.jumped = false; this.sound.jump() } if (p.landed) { p.landed = false; this.sound.land() }
    if (this.mode === 'play' && (this.baaT = (this.baaT ?? 3) - dt) < 0) { this.baaT = (4 + Math.random() * 7) * (1 + U.uNight.value * 2); const l = this.flock.list.filter(q => q.rig?.root.visible && q.state !== 'sleep'); if (l.length) { const q = pick(l); this.sound.baa(q.age < 1 ? .6 : 1, arc(q.d, p.d)) } }
    this.motes.update(dt); this.puffs.update(dt)
    if (this.mode === 'play') { ui.tick(dt); this.hints() }
    const u = this.post.grade.uniforms; u.uBlur.value = damp(u.uBlur.value, ui.isOpen ? 1 : 0, 10, dt)
  }
  labStep(dt) { const t = this.t, s = this.state, at = this.lab.step(dt); this.sky.setHour(s.hour); this.sky.update(dt, at); this.scene.fog.density *= .4; U.uPlayer.value.copy(this.lab.walking ? at : _a.set(0, 999, 0)); U.uWind.value = .75 + .35 * Math.sin(t * .31); this.critters.update(dt, this.player, null, null); this.motes.update(dt); if (this.lab.walking) this.nature(dt); T.regrow(1) }
  /** leaves you push through and water you wade through */
  nature(dt) {
    const p = this.player, moving = p.speed > .5; let deep = 0; if (!this.lab) for (const b of this.flora.userData.bushes) { if (b.d.dot(p.d) < .9996) continue; const l = arc(b.d, p.d); if (l < b.r + .2) deep = Math.max(deep, 1 - l / (b.r + .3)) } else for (const q of Object.values(this.lab.items)) if (q.kind === 'bush' && arc(q.d, p.d) < .75) deep = 1
    if (deep > .1 && moving && p.h < .5 && (this.rusT = (this.rusT || 0) - dt) < 0) { this.rusT = .24; this.sound.rustle(); this.motes.burst(p.pos.addScaledVector(p.d, .6).addScaledVector(p.f, .3), 3, { kind: 'petal', size: .06, color: ['#8fc060', '#b9d870', '#6fa04c'], life: 1.3, spread: 1.4, up: .7, grav: 1.2, spin: 3 }) } p.slow = damp(p.slow || 0, deep > .1 ? .28 : 0, 8, dt)
    if (p.wade > .05 && p.h <= 0) { this.wadeT = (this.wadeT || 0) - dt; if (moving && this.wadeT < 0) { this.wadeT = .34; this.sound.wade(p.wade); const at = p.d.clone().multiplyScalar(R + T.WATER + .03); this.motes.burst(at.addScaledVector(p.f, .25), 7, { kind: 'dot', color: ['#e4f6f4', '#b5e0dd'], size: .045, life: .55, spread: 1.5, up: 1.5, grav: 6 }) } if (!this.wet) { this.wet = true; if (p.wade > .3) this.sound.splash() } } else if (this.wet && p.wade <= .02) this.wet = false
  }
  hints() {
    const ui = this.ui, q = this.look, s = this.state, n = bagCount(s), a = this.at, cur = this.tools.cur, h = (...l) => ui.hint(l); if (ui.isOpen || this.fade) { h(); ui.sheep(null); return } ui.sheep(a ? null : q)
    const food = this.anyFood(), k = this.food
    if (a?.startsWith('item_')) { const id = a.slice(5), nm = ITEMS[id].name.toLowerCase(), full = s.held.length >= slots(s); return h(['E', full ? `Swap for the ${nm}` : `Pick up the ${nm}`]) }
    if (a === 'fire') return h(s.fire ? ['', cur === 'bucket' && s.can > .03 ? 'Pour to put the fire out' : 'Warm and crackling'] : ['E', 'Light the fire'])
    if (a?.startsWith('cairn_')) return h(['E', 'Read the old stone'])
    if (a === 'bramble') return h(['E', n + yarnCount(s) > .5 ? 'Sell to Bramble, or buy food and toys' : 'Talk to Bramble'])
    if (a === 'spin') return h(!this.has('vac') && n > .05 ? ['', 'Your wool is in the vacuum. Bring it here.'] : n > .05 ? ['E', 'Hold to spin your wool into yarn', this.spin] : ['', yarnCount(s) > .5 ? 'All spun. Bramble buys yarn at the striped stall.' : 'Bring wool here. Yarn sells for twice as much.'])
    if (a === 'bench') return h(['E', 'Open the workbench']); if (a === 'gate') return h(['E', DOORS.gate.open ? 'Shut the gate' : 'Open the gate']); if (a === 'door_barn') return h(['E', DOORS.barn.open ? 'Close the barn' : 'Open the barn'])
    if (a === 'door_mill') return h(['E', DOORS.mill.locked ? (s.key ? 'Unlock the mill' : 'Try the door') : DOORS.mill.open ? 'Close the door' : 'Open the door']); if (a === 'mill') return h(s.millDay === s.day ? ['', 'The stones are grinding tomorrow’s feed'] : ['E', 'Collect today’s feed'])
    if (a === 'feed') return h(s.stock.feed > .97 ? ['', 'The hay trough is full'] : !this.has('basket') ? ['', 'Hay trough. Bring the food basket.'] : food ? ['E', `Add ${FOOD[k].name} to the trough`] : ['', 'Hay trough. Bramble sells hay.']); if (a === 'water') return h(s.stock.water > .97 ? ['', 'The water trough is full'] : !this.has('bucket') ? ['', 'Water trough. Bring the bucket.'] : s.can > .03 ? ['E', 'Pour water in'] : ['', 'Fill your bucket at the well or the river first'])
    if (a === 'well' || a === 'river') return h(!this.has('bucket') ? ['', 'Bring the bucket to draw water'] : s.can > .97 ? ['', 'Your bucket is full'] : ['E', 'Fill the bucket']); if (a === 'bed') return h(s.hour > 17.5 || s.hour < 5.5 ? ['E', 'Sleep until morning'] : ['', 'Your bed. Sleep here after sundown.'])
    if (a === 'nest') return h(!s.egg && s.eggs ? ['E', 'Tuck in the Cloud Egg'] : ['', s.egg ? `Hatching in ${Math.ceil(s.egg.t)}` : 'A warm nest. Bramble sells Cloud Eggs.'])
    if (q && cur === 'basket' && food) return q.friend ? h(['Click', `Feed ${FOOD[k].name}`], ['E', 'Pet']) : h(['Click', `Feed ${FOOD[k].name}`]); if (q && cur === 'hand' && !q.friend) return h(['Click', 'Pet'], ['', q.hearts > 0 ? 'It is warming to you' : 'Hay makes friends faster']); if (q?.friend) return h(['E', 'Pet'], ['Hold E', q.follow ? 'Stay here' : 'Come along'])
    if (q && cur === 'vac' && q.wool < .1) return h(['', 'All tidy. The wool grows back.'])
    if (!this.locked && !this.test && !this.drag) return h(['Click', this.noLock ? 'Hold and drag to look around' : 'Look around']); h(this.t < 45 && s.step < 1 ? ['', 'WASD to walk, mouse to look, Shift to hurry'] : ['', ''])
  }
  render() { this.r.info.reset(); this.odd = !this.odd; this.r.shadowMap.autoUpdate = false; if (this.odd || this.mode !== 'play' || this.test) this.r.shadowMap.needsUpdate = true; if (this.mode !== 'title') this.grass.userData.update(this.cam); this.grass.visible = this.mode !== 'title'; this.post.render() }
}
