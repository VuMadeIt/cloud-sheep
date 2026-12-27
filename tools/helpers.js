// pasted into the page by tools/shoot.mjs when ?test is on
window.go = (d, look, pitch = -.1) => { const g = game, p = g.player; g.mode = 'play'; g.tools.root.visible = true; g.tools.swap = 1; g.ui.begin(); if (g.sky.wide) g.sky.shadows(false); p.d.copy(d).normalize(); p.f.copy(look).sub(p.d); p.fixF(); p.gh = T.standHeight(p.d); p.h = 0; p.v.set(0, 0, 0); p.pitch = pitch; g.sky.rot.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.d); g.sceneT = -1; run(.05); return g }
window.run = (s, dt = 1 / 30) => { for (let i = 0; i < s / dt; i++) game.step(dt) }
window.snap = () => { const t = performance.now(); game.render(); game.r.getContext().finish(); return [Math.round(performance.now() - t), game.r.info.render.triangles, game.r.info.render.calls] }
window.at = (x, z) => T.offset(T.REGIONS[0].d, x, z)

document.head.append(Object.assign(document.createElement('style'), { textContent: '*{animation:none!important;transition:none!important}#title.off{display:none!important}' }))
// plays the whole loop with no rendering and reports what broke
window.playtest = () => {
  const g = game, s = g.state, out = {}, V = THREE.Vector3, near = (sh, r = 2.2) => { const d = sh.d.clone(), away = T.offset(d, 0, r); go(away, d, -.2); g.look = null; run(.1) }
  const c = g.flock.list.find(q => q.id === 'cotton'); c.wool = 1.2; near(c); g.tool('vac'); run(.5); g.lmb = true; for (let i = 0; i < 40 && c.wool > .1; i++) { g.player.f.copy(c.d).sub(g.player.d); g.player.fixF(); run(.1) } g.lmb = false; run(1); out.vacuumed = [+c.wool.toFixed(2), JSON.stringify(s.bag)]
  const pr = H.SPOT.press.d; go(pr.clone().lerp(new V(0, 1, 0), .4).normalize(), pr); run(.1); out.at = g.at; g.player.keys.KeyE = true; run(1.6); g.player.keys.KeyE = false; run(3); out.sold = [s.coins, bagN()]
  c.wool = 1; near(c, 1.7); g.tool('shears'); run(.6); g.player.f.copy(c.d).sub(g.player.d); g.player.fixF(); run(.05); out.aim = g.look?.id; const w0 = c.wool; g.click(); run(.5); out.snip = [w0, +c.wool.toFixed(2)]
  g.tool('feed'); run(.8); for (let i = 0; i < 3; i++) { near(c, 1.7); g.player.f.copy(c.d).sub(g.player.d); g.player.fixF(); run(.05); g.click(); run(.4) } out.friend = [c.friend, c.follow, s.food.hay]
  for (let i = 0; i < 90; i++) { g.player.keys.KeyW = true; run(.1); g.player.look(.02, 0) } g.player.keys.KeyW = false; run(3); out.followDist = +(T.arc(c.d, g.player.d)).toFixed(2)
  const b = g.flock.add('buttercup', at(1, 1), { friend: true, wool: .7 }); g.flock.add('cotton', at(2, 1), { friend: true }); go(at(0, 3), at(-.8, 7.6)); run(.2); s.food.hay = 9; g.breed(c, b); const n0 = g.flock.list.length; run(8); out.bred = [s.bred, g.flock.friends.map(f => f.id + ':' + f.age.toFixed(2)).join(), g.breeding]
  s.coins = 999; g.buyEgg(); go(at(5, 2.5), at(6.7, 3.6)); run(.2); out.nest = g.at; g.interact(); run(30); out.hatched = [s.hatched, Object.keys(s.book).join()]
  const f = g.flock.friends[1]; f.follow = false; f.wool = 1.2; f.pen = false; f.d.copy(H.SPOT.pad.d); f.y = 0; const c0 = s.coins; run(2.5); out.pad = [+f.wool.toFixed(2), s.coins - c0]
  g.upgrade('radius'); g.upgrade('bag'); g.buyDye('sky'); out.up = JSON.stringify(s.up); g.fillOrder(); g.whistle(); g.setPhase('night'); run(4); g.store(); out.save = JSON.parse(localStorage.getItem('cloud-sheep-save-v1'))?.flock.length
  let stuck = 0; const p = g.player; go(at(0, 0), at(0, -5)); for (let i = 0; i < 600; i++) { p.keys.KeyW = p.keys.ShiftLeft = true; if (i % 40 === 0) p.look(Math.random() * 1.6 - .8, 0); run(.1); if (T.riverSD(p.d.x, p.d.y, p.d.z) < .2 && !T.bridgeAt(p.d, .1)) stuck++ } p.keys.KeyW = p.keys.ShiftLeft = false; out.inWater = stuck; out.nan = g.flock.list.filter(q => !isFinite(q.d.x + q.y)).length; out.sheepInWater = g.flock.list.filter(q => !q.friend && T.riverSD(q.d.x, q.d.y, q.d.z) < 0 && !T.bridgeAt(q.d)).length; out.step = s.step
  // each bridge can be crossed
  out.bridges = T.BRIDGES.map(b => { go(b.a, b.b); p.keys.KeyW = true; let ok = false; for (let i = 0; i < 80; i++) { run(.05); if (T.arc(p.d, b.b) < .5) ok = true } p.keys.KeyW = false; return ok }); return out
}
window.bagN = () => Object.values(game.state.bag).reduce((a, b) => a + b.n, 0)
