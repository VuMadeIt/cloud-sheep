// pasted into the page by tools/shoot.mjs when ?test is on
window.go = (d, look, pitch = -.1) => { const g = game, p = g.player; g.mode = 'play'; g.tools.root.visible = true; g.tools.swap = 1; g.ui.begin(); g.ui.play(); if (g.sky.wide) g.sky.shadows(false); p.d.copy(d).normalize(); p.f.copy(look).sub(p.d); p.fixF(); p.gh = T.standHeight(p.d); p.h = 0; p.v.set(0, 0, 0); p.pitch = pitch; g.sky.rot.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.d); g.sceneT = -1; run(.05); return g }
window.run = (s, dt = 1 / 30) => { for (let i = 0; i < s / dt; i++) game.step(dt) }
window.snap = () => { const t = performance.now(); game.render(); game.r.getContext().finish(); return [Math.round(performance.now() - t), game.r.info.render.triangles, game.r.info.render.calls] }
window.hour = (h) => { game.frozen = true; game.state.hour = h; game.sky.setHour(h) }
window.at = (x, z) => T.offset(T.REGIONS[0].d, x, z)

document.head.append(Object.assign(document.createElement('style'), { textContent: '*{animation:none!important;transition:none!important}#title.off{display:none!important}' }))
// plays the whole loop with no rendering and reports what broke
window.playtest = async () => {
  const g = game, s = g.state, K = g.player.keys, out = {}, S = H.SPOT
  var near = (sh, r = 1.9) => { const d = sh.d.clone(); go(T.offset(d, 0, r), d, -.2); g.look = null; run(.1); face(sh.d) }, face = (d) => { g.player.f.copy(d).sub(g.player.d); g.player.fixF(); run(.05) }
  const use = (n, from, r = 1.9) => { const d = S[n].d; go(from ? d.clone().addScaledVector(from.clone().sub(d).normalize(), r / T.R).normalize() : T.offset(d, 0, r), d, -.25); run(.1); return g.at }, tap = () => { g.interact(); run(.1); K.KeyE = false; g.letGo() }
  g.frozen = true; s.hour = 10; out.hands = g.tools.cur
  // 0 push through a bush, wade across the river and climb out, pet with bare hands, read a stone
  { const b = g.flora.userData.bushes.find(b => T.arc(b.d, at(0, 0)) < 30 && T.arc(b.d, at(0, 0)) > 12 && !T.SOLIDS.some(q => T.arc(q.d, b.d) < q.r + 1.6)), a = T.offset(b.d, 0, 1.6); go(a, b.d); K.KeyW = true; let mn = 9; for (let i = 0; i < 40; i++) { run(.05); mn = Math.min(mn, T.arc(g.player.d, b.d)) } K.KeyW = false; out.bush = [+mn.toFixed(2), +T.arc(g.player.d, a).toFixed(1)] }
  out.wade = [.7, 1.4, 3.0, -2.6].map(phi => { const a = T.riverPoint(phi, -1 * (T.riverWidth(phi) + 1.5)), b = T.riverPoint(phi, T.riverWidth(phi) + 1.5); go(a, b); K.KeyW = true; let ok = 0, dp = 0; for (let i = 0; i < 260 && !ok; i++) { face(b); run(.05); dp = Math.max(dp, g.player.wade); if (T.arc(g.player.d, b) < 1) ok = i } K.KeyW = false; return [ok, +dp.toFixed(2)] })
  { const r = T.REGIONS[1], d = S['cairn_' + r.id].d; go(T.offset(d, 0, 1.8), d, -.25); run(.1); out.stone = g.at; tap() }
  // 0b one pair of hands: pick up, swap, put down; then a bigger belt. Water puts the fire out and a match lights it
  { const I = (n) => { const d = S['item_' + n].d; go(T.offset(d, 0, 1.2), d, -.6); run(.1); return g.at }; out.slot = [I('vac')]; tap(); out.slot.push([...s.held].join()); out.slot.push(I('bucket')); tap(); out.slot.push([...s.held].join(), 'item_vac' in S); go(at(2, 2), at(2, 0)); g.putDown(); run(1); out.slot.push(s.held.length, +T.arc(S.item_bucket.d, g.player.d).toFixed(1), g.tools.cur)
    s.coins = 800; g.upgrade('pack'); g.upgrade('pack'); s.coins = 0; for (const n of ['vac', 'bucket', 'basket']) { I(n); tap() } out.held = s.held.join()
    s.can = 1; g.tool('bucket'); go(T.offset(S.fire.d, 0, 1.9), S.fire.d, -.4); run(.6); g.lmb = true; run(2); g.lmb = false; out.fire = [s.fire, +S.fire.g.userData.k.toFixed(1)]; use('fire', at(0, 0), 1.7); tap(); run(1); out.fire.push(s.fire); run(26); use('fire', at(0, 0), 1.7); tap(); run(3); out.fire.push(s.fire, +S.fire.g.userData.k.toFixed(1)) }
  // 1 vacuum, spin, sell
  const c = g.flock.list.find(q => q.id === 'cotton'); c.wool = 1.2; c.hearts = .1; c.state = 'idle'; c.t = 20; near(c); g.tool('vac'); run(.5); g.lmb = true; for (let i = 0; i < 40 && c.wool > .1; i++) { face(c.d); run(.1) } g.lmb = false; run(1); out.vacuumed = [+c.wool.toFixed(2), +bagN().toFixed(1)]
  out.spinAt = use('spin', at(.9, 0), 2.2); g.interact(); K.KeyE = true; run(4); K.KeyE = false; out.spun = [+bagN().toFixed(2), JSON.stringify(s.yarn)]; out.stallAt = use('bramble', at(0, 0), 2.6); tap(); out.panel = g.ui.panel; g.ui.close(); const pr = g.prices(); g.sell('yarn'); out.sold = [pr, s.coins]
  // 2 food, luring, friends
  s.coins += 400; s.can = 1; g.buyFood('hay', 10); g.buyFood('hay', 5); g.tool('basket'); const w = g.flock.add('buttercup', at(-12, 13), { wool: .8, hearts: .1 }); go(at(-12, 18), at(-12, 13)); run(.8); const d0 = T.arc(w.d, g.player.d); const log = []; for (let i = 0; i < 10; i++) { run(.5); log.push([+T.arc(w.d, at(-12, 13)).toFixed(1), +T.arc(g.player.d, at(-12, 18)).toFixed(1), g.luring, w.state].join()) } out.log = log.join(' | '); out.lured = [+d0.toFixed(1), +T.arc(w.d, g.player.d).toFixed(1)]
  for (const q of [c, w]) for (let i = 0; i < 6 && !q.friend; i++) { near(q, 1.5); g.click(); run(.7) } out.friends = [c.friend, w.friend, s.food.hay, g.flock.friends.map(f => Math.round(f.love))]
  for (let i = 0; i < 90; i++) { K.KeyW = true; run(.1); g.player.look(.02, 0) } K.KeyW = false; run(3); out.followDist = [c, w].map(q => +(T.arc(q.d, g.player.d)).toFixed(1))
  // 3 pasture: walk in, tell them to stay, shut the gate
  for (const q of [c, w]) { q.follow = false; q.d.copy(T.offset(T.PASTURE.d, Math.random() * 2, 1)); q.gh = undefined } out.gateAt = use('gate', at(0, 0), 1.6); tap(); run(1.5); out.gate = [H.DOORS.gate.open, s.penned]; run(60); out.stillIn = [c, w].map(q => g.flock.inPasture(q))
  go(T.offset(S.gate.d, 0, -1.6), S.gate.d); K.KeyW = true; run(2); K.KeyW = false; out.gateBlocks = !(T.arc(g.player.d, T.PASTURE.d) < T.PASTURE.r - .3); 
  g.setGate(true); for (const n of ['feed', 'water']) { out[n + 'At'] = use(n, T.PASTURE.d, 1.5); for (let i = 0; i < 3; i++) tap() } out.stock = JSON.stringify(s.stock); g.setGate(false); c.food = w.food = .1; c.water = w.water = .1; run(50); out.ate = [[c, w].map(q => +q.food.toFixed(2)), [c, w].map(q => +q.water.toFixed(2)), JSON.stringify(s.stock)]
  // 4 pairing
  c.cd = w.cd = 0; c.love = w.love = 80; c.state = w.state = 'idle'; s.food.hay = 9; const n0 = g.flock.friends.length; go(T.offset(T.PASTURE.d, 0, 1), T.PASTURE.d); for (const q of [c, w]) { q.d.copy(T.offset(T.PASTURE.d, q === c ? 1 : -1, 0)); near(q, 1.4); g.tool('basket'); run(.5); g.click(); run(.4) } out.eager = [c.eager, w.eager].map(Math.round); run(12); out.bred = [s.bred, g.flock.friends.length - n0]; run(131); out.grown = g.flock.friends.map(f => +f.age.toFixed(2))
  // 5 toys, water, doors
  s.coins = 2000; for (const k of ['ball', 'brush', 'chime', 'swing']) g.buyToy(k); c.love = 50; run(60); out.toyLove = +c.love.toFixed(0); g.tool('bucket'); s.can = 1; go(at(-9, 8), at(-9, 3), -.4); run(.5); const f0 = g.garden.data.length; g.lmb = true; run(5); g.lmb = false; out.watered = [+s.can.toFixed(2), g.garden.data.length - f0]; out.wellAt = use('well', at(0, 0), 1.7); tap(); out.can = s.can
  out.millAt = use('door_mill', at(0, 0), 1.5); tap(); out.millLocked = H.DOORS.mill.open; s.key = true; use('door_mill', at(0, 0), 1.5); tap(); run(1.5); out.mill = [H.DOORS.mill.open, s.mill]; K.KeyW = true; run(1.2); K.KeyW = false; out.inMill = [g.at, +T.arc(g.player.d, T.WINDMILL).toFixed(1)]
  const inB = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(S.barn.m).normalize(); go(inB(0, 5), inB(0, 0)); K.KeyW = true; run(1.6); K.KeyW = false; out.inBarn = +T.arc(g.player.d, inB(0, 0)).toFixed(1); for (const n of ['bench', 'nest', 'bed']) out[n] = use(n, inB(.2, .3), 1.3)
  s.hour = 21; use('bed', inB(.2, .3), 1.3); tap(); run(3); out.slept = [s.hour, s.day]; g.buyEgg(); use('nest', inB(.2, .3), 1.3); tap(); run(30); out.hatched = s.hatched
  { const q = g.flock.friends[0]; g.setGate(false); q.follow = false; q.d.copy(T.offset(T.PASTURE.d, 1, 1)); q.food = q.water = .1; q.love = 60; s.stock.feed = s.stock.water = 1; go(T.PLACES[4].d, T.offset(T.PLACES[4].d, 0, 3)); run(400, 1 / 10); out.awayFed = [+q.food.toFixed(2), +q.water.toFixed(2), +q.love.toFixed(0), +s.stock.feed.toFixed(2)]; g.setGate(true) }
  { const m = g.mode, n = T.SOLIDS.length; await g.openLab(); run(1); g.lab.walk(true); K.KeyW = true; run(1); K.KeyW = false; g.lab.close(); run(.3); out.lab = [g.mode === m, T.SOLIDS.length - n, !!g.lab] }
  // 6 neglect
  const n = g.flock.friends[0]; s.stock.feed = s.stock.water = 0; n.food = n.water = 0; n.love = 30; const nm = n.name; n.d.copy(at(3, 1)); go(at(0, 0), at(0, -5)); for (let i = 0; i < 200 && n.friend; i++) { n.food = n.water = 0; run(1, 1 / 15) } out.neglected = [nm, n.friend]
  for (const k in s.up) g.upgrade(k); g.buyDye('sky'); g.whistle(); s.hour = 22; run(4); g.store(); out.save = JSON.parse(localStorage.getItem('cloud-sheep-save-v1'))?.flock.length
  let stuck = 0; const p = g.player; go(at(0, 0), at(0, -5)); for (let i = 0; i < 600; i++) { K.KeyW = K.ShiftLeft = true; if (i % 40 === 0) p.look(Math.random() * 1.6 - .8, 0); run(.1); if (T.riverSD(p.d.x, p.d.y, p.d.z) < .2 && !T.bridgeAt(p.d, .1)) stuck++ } K.KeyW = K.ShiftLeft = false; out.inWater = stuck; out.nan = g.flock.list.filter(q => !isFinite(q.d.x + q.y)).length; out.sheepInWater = g.flock.list.filter(q => !q.friend && T.riverSD(q.d.x, q.d.y, q.d.z) < 0 && !T.bridgeAt(q.d)).length; out.step = s.step
  out.bridges = T.BRIDGES.map(b => { go(b.a, b.b); K.KeyW = true; let ok = false; for (let i = 0; i < 80; i++) { run(.05); if (T.arc(p.d, b.b) < .5) ok = true } K.KeyW = false; return ok }); g.frozen = false; s.hour = 7; const h0 = s.hour; run(20); out.clock = +(s.hour - h0).toFixed(2); return out
}
window.bagN = () => Object.values(game.state.bag).reduce((a, b) => a + b.n, 0)

// a row of sheep standing in front of you: line(['cotton','blush'], x, z)
window.line = (ids, x = -8, z = 1.5, o = {}) => { game.flock.list.forEach(s => { if (s.rig) s.rig.root.visible = false; game.scene.remove(s.rig?.root) }); game.flock.list = []; const l = ids.map((id, i) => { const s = game.flock.add(id, at(x + (i - (ids.length - 1) / 2) * (o.gap || 1.7), z), { wool: .9, ...o }); s.t = 99; s.f.copy(at(x + 1.5, z + 6)).sub(s.d).normalize(); return s }); return l }
window.hud = (v) => { document.querySelector('#hud').style.display = v ? '' : 'none'; game.tools.root.visible = !!v }
