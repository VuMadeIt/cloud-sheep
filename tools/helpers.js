// pasted into the page by tools/shoot.mjs when ?test is on
window.go = (d, look, pitch = -.1) => { const g = game, p = g.player; g.mode = 'play'; g.tools.root.visible = true; g.tools.swap = 1; g.ui.begin(); if (g.sky.wide) g.sky.shadows(false); p.d.copy(d).normalize(); p.f.copy(look).sub(p.d); p.fixF(); p.gh = T.standHeight(p.d); p.h = 0; p.v.set(0, 0, 0); p.pitch = pitch; g.sky.rot.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.d); g.sceneT = -1; run(.05); return g }
window.run = (s, dt = 1 / 30) => { for (let i = 0; i < s / dt; i++) game.step(dt) }
window.snap = () => { const t = performance.now(); game.render(); game.r.getContext().finish(); return [Math.round(performance.now() - t), game.r.info.render.triangles, game.r.info.render.calls] }
window.at = (x, z) => T.offset(T.REGIONS[0].d, x, z)
