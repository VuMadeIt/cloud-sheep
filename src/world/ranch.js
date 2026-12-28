// Things on the ranch you use: spinning machine, pasture with gate and troughs, toys, bed, well, barn doors
import * as THREE from 'three'
import { V3, rng } from '../core/util.js'
import { R, REGIONS, PASTURE, offset, plant, yawTo, addSolid, addWall, arc } from './terrain.js'
import { Kit, at } from './kit.js'
const H = REGIONS[0].d, W1 = '#c79a68', W2 = '#b88a5c', PALE = '#f3e6cb', CORAL = '#d0705b', TEAL = '#7fb8b2', GOLD = '#efc163', DARK = '#6b5a52'

/** a ball of yarn: wound strands over a round core */
export function yarnBall(col = '#fff3df', r = .15) { const k = new Kit(); k.ball(r * .96, col, [0, 0, 0], 1, 'matte', 28); const q = rng(3); for (let i = 0; i < 15; i++) k.torus(r * (.90 + (i % 3) * .035), r * .085, i % 3 ? col : '#f0dcc0', [0, 0, 0], [q() * 3.1, q() * 3.1, 0], 'matte', Math.PI * 2, 30); k.tube([[r * .7, -r * .7, 0], [r * 1.4, -r * .95, r * .3], [r * 2, -r * .95, -r * .1], [r * 2.5, -r * .96, r * .35]], r * .06, col, 'matte', 16, 7); return k.build() }

export function spinner() { // raw wool in the basket, spun on the big wheel, out as balls of yarn
  const g = new THREE.Group(), k = new Kit()
  k.box(2.9, .16, 1.5, W1, [0, .30, 0], [0, 0, 0], 'matte', .05); for (const x of [-1.25, 1.25]) for (const z of [-.55, .55]) k.box(.16, .5, .16, W2, [x, .12, z], [0, 0, 0], 'matte', .05)
  // basket hopper heaped with fleece
  k.lathe([[.0, 0], [.34, 0], [.46, .52], [.50, .56], [.43, .56], [.40, .50]], '#d9b27c', [-.95, .38, .05], undefined, 1, 'matte', 32); for (const y of [.12, .27, .42]) k.torus(.365 + y * .22, .022, '#b88a5c', [-.95, .38 + y, .05], [Math.PI / 2, 0, 0], 'matte'); for (const [x, y, z, r] of [[-.95, .98, .05, .30], [-1.14, .94, .16, .2], [-.76, .95, -.06, .22], [-.92, .97, .28, .19], [-1.05, .96, -.16, .2]]) k.ball(r, '#fff6e6', [x, y, z], [1, .8, 1])
  // wheel posts, spindle head and the shelf of finished yarn
  for (const z of [-.24, .24]) k.box(.13, 1.62, .11, W2, [.18, 1.12, z], [0, 0, z * .22], 'matte', .04); k.box(.12, .95, .12, W2, [1.08, .82, 0], [0, 0, 0], 'matte', .04); k.box(.36, .13, .3, CORAL, [1.08, 1.32, 0], [0, 0, 0], 'matte', .05); k.cyl(.02, .035, .42, GOLD, [1.08, 1.37, .22], [Math.PI / 2, 0, 0], 'satin', 12)
  k.tube([[-.72, 1.0, .05], [-.3, 1.45, .1], [.2, 2.10, .0]], .018, '#fff3df', 'matte', 18, 7)
  k.box(.62, .30, .46, '#d9b27c', [1.04, .52, .42], [0, 0, 0], 'matte', .04); const r = rng(5), C = ['#fff3df', '#f0b8a8', '#a9cfe0', '#f3d68f']; for (let i = 0; i < 5; i++) k.ball(.125, C[i % 4], [.86 + (i % 3) * .18, .70 + (i > 2 ? .13 : 0), .36 + (i > 2 ? .07 : (i % 2) * .12)], 1, 'matte')
  // sign: a ball of yarn
  k.box(.09, 1.0, .09, W2, [-1.28, 1.35, -.45], [0, 0, 0], 'matte', .03); k.box(.62, .5, .08, PALE, [-1.28, 1.98, -.42], [0, 0, -.04], 'satin', .07); k.ball(.15, CORAL, [-1.30, 1.99, -.37], [1, 1, .35]); for (const a of [-.5, 0, .5]) k.torus(.11, .014, '#eaa090', [-1.30, 1.99, -.33], [.2, a, .5 + a], 'matte'); g.add(k.build())
  const w = new Kit(); w.torus(.70, .052, CORAL, [0, 0, 0], [0, 0, 0], 'matte', Math.PI * 2, 56); w.torus(.70, .03, '#f7e9cc', [0, 0, .035], [0, 0, 0], 'matte', Math.PI * 2, 56); w.cyl(.10, .10, .26, GOLD, [0, 0, 0], [Math.PI / 2, 0, 0], 'satin', 22); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; w.lathe([[.018, .08], [.032, .22], [.018, .36], [.030, .52], [.02, .67]], W1, [0, 0, 0], [0, 0, a], 1, 'matte', 10) }
  const wheel = w.build(); wheel.position.set(.18, 1.42, 0); g.add(wheel); const y = yarnBall('#fff3df', .17); y.position.set(1.08, 1.37, .34); g.add(y); g.userData = { wheel, yarn: y }; return g
}

export function barnLeaf(s) { const k = new Kit(), dw = .84; for (let i = 0; i < 4; i++) k.box(dw / 4 * .96, 2.05, .07, CORAL, [-s * (i + .5) * dw / 4, 1.02, 0], [0, 0, 0], 'matte', .025, .08)
  for (const z of [.05, -.05]) { for (const y of [.25, 1.8]) k.box(dw, .14, .04, '#fbf2df', [-s * dw / 2, y, z], [0, 0, 0], 'matte', .02); k.box(.12, 1.62, .04, '#fbf2df', [-s * dw / 2, 1.02, z], [0, 0, -s * .46], 'matte', .02) } k.torus(.05, .012, '#8a6a4c', [-s * (dw - .1), 1.0, .09], [0, 0, 0], 'matte'); return k.build() }

export function bed() { const k = new Kit(); for (const x of [-.48, .48]) for (const z of [-.95, .95]) k.box(.09, z < 0 ? .85 : .55, .09, W2, [x, z < 0 ? .42 : .27, z], [0, 0, 0], 'matte', .03); k.box(1.0, .42, .07, W1, [0, .60, -.95], [0, 0, 0], 'matte', .05); k.box(1.0, .2, .07, W1, [0, .36, .95], [0, 0, 0], 'matte', .05); k.box(.98, .14, 1.86, W2, [0, .26, 0], [0, 0, 0], 'matte', .04); k.box(.92, .20, 1.78, '#fbf1de', [0, .40, 0], [0, 0, 0], 'satin', .09); k.box(.66, .15, .38, '#fff8ea', [0, .54, -.66], [.12, 0, 0], 'satin', .07)
  const C = ['#8fc0b4', '#f0b8a8', '#f3d68f', '#b9b0de']; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) k.box(.252, .07, .252, C[(i * 3 + j) % 4], [-.375 + i * .25, .515, -.30 + j * .25], [0, 0, 0], 'satin', .03); return k.build() }

export function well() { const k = new Kit(); for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = (i + r * .5) / 12 * 6.283; k.box(.36, .24, .22, ['#cfc3ae', '#ddd2bd', '#c2b59e'][(i + r) % 3], [Math.sin(a) * .62, .10 + r * .235, Math.cos(a) * .62], [0, a, 0], 'stone', .07) } k.cyl(.55, .55, .03, '#7cc0be', [0, .52, 0], [0, 0, 0], 'satin', 30)
  for (const x of [-.68, .68]) k.box(.11, 1.9, .11, W2, [x, .95, 0], [0, 0, 0], 'matte', .03); k.cyl(.05, .05, 1.36, W1, [0, 1.45, 0], [0, 0, Math.PI / 2], 'satin', 12); k.cyl(.012, .012, .5, '#e6d3ae', [.05, 1.2, 0], [0, 0, 0], 'satin', 6); k.lathe([[0, 0], [.11, 0], [.14, .2], [.125, .2], [.1, .02]], W2, [.05, .78, 0], undefined, 1, 'satin', 20); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(1.75, .05, .20, i % 2 ? '#c9705c' : '#d47f69', [0, 2.12 - i * .115, s * (.08 + i * .145)], [s * .68, 0, 0], 'matte', .02); return k.build() }

function trough(kind) { const g = new THREE.Group(), k = new Kit(), L = 1.9; k.box(L, .12, .62, W2, [0, .14, 0], [0, 0, 0], 'matte', .03); for (const z of [-.29, .29]) k.box(L, .36, .08, W1, [0, .32, z], [z * .5, 0, 0], 'matte', .035); for (const x of [-L / 2, L / 2]) { k.box(.09, .42, .66, W2, [x, .30, 0], [0, 0, 0], 'matte', .035); for (const z of [-.24, .24]) k.box(.09, .22, .09, W2, [x, .07, z], [0, 0, 0], 'matte', .02) }
  const c = kind === 'water' ? TEAL : GOLD; k.box(.07, .9, .07, W2, [-L / 2 - .12, .7, -.2], [0, 0, 0], 'matte', .02); k.box(.40, .32, .06, PALE, [-L / 2 - .12, 1.16, -.18], [0, 0, 0], 'satin', .05); if (kind === 'water') { k.ball(.075, c, [-L / 2 - .12, 1.13, -.14], [1, 1, .4]); k.add(new THREE.ConeGeometry(.062, .10, 18), c, [-L / 2 - .12, 1.215, -.14], [0, 0, 0], [1, 1, .4]) } else for (const a of [-.5, 0, .5]) k.cyl(.012, .012, .2, c, [-L / 2 - .12 + a * .1, 1.16, -.14], [0, 0, -a], 'satin', 6)
  g.add(k.build()); const f = new Kit(); if (kind === 'water') f.box(L - .1, .03, .52, '#86c6c0', [0, 0, 0], [0, 0, 0], 'satin', .01); else { const r = rng(2); f.box(L - .14, .10, .48, '#dcb45c', [0, -.03, 0], [0, 0, 0], 'satin', .05); for (let i = 0; i < 90; i++) f.box(.26, .018, .018, r() < .5 ? '#ecca78' : '#d2a54e', [(r() - .5) * (L - .3), .02 + r() * .05, (r() - .5) * .42], [r() * .5, r() * 6, r() * .4], 'satin', .004) }
  const fill = f.build(); g.add(fill); g.userData.fill = fill; return g }

export const TOYS = {
  ball: { name: 'Bouncy Ball', cost: 60, joy: 1, say: 'They nudge it, chase it, and act surprised every time.' },
  brush: { name: 'Scratching Post', cost: 160, joy: 1.4, say: 'For the itch that hooves cannot reach.' },
  chime: { name: 'Wind Chime', cost: 380, joy: 1.2, say: 'Soft bells on the breeze. Everyone naps better.' },
  swing: { name: 'Seesaw', cost: 750, joy: 2, say: 'Two sheep minimum. Arguments guaranteed.' },
}
export function eggModel() { const k = new Kit(); k.lathe([[0, 0], [.14, .02], [.21, .13], [.2, .26], [.12, .40], [0, .46]], '#f2f5f2', undefined, undefined, 1, 'matte', 28); for (const [a, y, q] of [[.4, .2, .075], [.8, .23, .06], [2.6, .14, .07], [3.0, .18, .055], [4.6, .27, .06], [5.0, .24, .05]]) k.ball(q, '#a9cbe6', [Math.cos(a) * .175, y, Math.sin(a) * .175], [1, .7, 1], 'matte', 12); return k.build() }
export function toy(id) {
  const k = new Kit(), g = new THREE.Group()
  if (id === 'ball') { const G = new THREE.SphereGeometry(.30, 36, 26), p = G.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(), C = ['#ee9483', '#fdf1da', '#86c2ba', '#fdf1da', '#f4cd74', '#fdf1da'].map(x => new THREE.Color(x)); for (let i = 0; i < p.count; i++) { c.copy(Math.abs(p.getY(i)) > .275 ? C[1] : C[Math.floor((Math.atan2(p.getZ(i), p.getX(i)) / 6.2832 + .5) * 5.999)]); a.set([c.r, c.g, c.b], i * 3) } G.setAttribute('color', new THREE.BufferAttribute(a, 3)); k.add(G, '#fff') }
  if (id === 'brush') { k.cyl(.36, .42, .14, W2, [0, .07, 0], [0, 0, 0], 'matte', 30); k.cyl(.10, .11, 1.25, W1, [0, .72, 0], [0, 0, 0], 'matte', 20); for (let j = 0; j < 6; j++) k.torus(.155, .055, j % 2 ? '#f0b8a8' : '#fbf1de', [0, .36 + j * .115, 0], [Math.PI / 2, 0, 0], 'matte'); k.ball(.15, CORAL, [0, 1.40, 0], [1, .8, 1]) }
  if (id === 'chime') { k.tube([[0, 0, 0], [0, 1.4, 0], [.12, 1.85, 0], [.5, 1.98, 0]], .055, W2, 'matte', 26, 12); k.cyl(.19, .19, .04, W1, [.5, 1.82, 0], [0, 0, 0], 'matte', 26); k.cyl(.008, .008, .16, DARK, [.5, 1.9, 0], [0, 0, 0], 'satin', 6); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, h = .34 + i * .07; k.cyl(.026, .026, h, ['#f4cd74', '#a9cfe0', '#f0b8a8', '#b9dcc0', '#cdbce8'][i], [.5 + Math.cos(a) * .13, 1.74 - h / 2, Math.sin(a) * .13], [0, 0, 0], 'satin', 12) } k.ball(.05, CORAL, [.5, 1.36, 0]) }
  if (id === 'swing') { k.box(.34, .42, .5, W2, [0, .2, 0], [0, 0, 0], 'matte', .08); g.userData.plank = (() => { const p = new Kit(); p.box(2.6, .09, .46, '#ecc874', [0, 0, 0], [0, 0, 0], 'matte', .04); for (const s of [-1, 1]) { p.box(.6, .06, .44, s > 0 ? '#ee9483' : '#86c2ba', [s * .95, .06, 0], [0, 0, 0], 'satin', .03) } const m = p.build(); m.position.y = .46; g.add(m); return m })() }
  if (Object.keys(k.b).length) g.add(k.build()); return g
}

/** round pasture fence with a gate facing the house, two troughs, and four spots for toys */
export function pasture(root, SPOT, DOORS) {
  const P = PASTURE, m = plant(P.d, yawTo(P.d, H)), k = new Kit(), n = 24, a0 = Math.asin(.95 / P.r), span = Math.PI * 2 - a0 * 2, at2 = (a) => new V3(Math.sin(a) * P.r, 0, Math.cos(a) * P.r).applyMatrix4(m).normalize()
  for (let i = 0; i <= n; i++) { const d = at2(a0 + span * i / n), gp = i === 0 || i === n; k.pushM(plant(d, yawTo(d, P.d))); k.box(gp ? .2 : .14, gp ? 1.35 : 1.05, gp ? .2 : .14, PALE, [0, gp ? .55 : .42, 0], [0, 0, 0], 'matte', .05); k.ball(gp ? .14 : .10, PALE, [0, gp ? 1.25 : .96, 0], [1, .8, 1]); k.pop()
    if (i < n) { const e = at2(a0 + span * (i + 1) / n), mid = d.clone().add(e).normalize(), L = arc(d, e), mm = plant(mid, yawTo(mid, P.d)); k.pushM(mm); for (const [y, t] of [[.36, .02], [.72, -.015]]) k.box(L * 1.02, .115, .06, PALE, [0, y, 0], [0, 0, t], 'matte', .03, .04); k.pop(); addWall(mm, 0, 0, L / 2, .06) } }
  root.add(k.build())
  const gd = at2(0), gm = plant(gd, yawTo(gd, H)), lf = new Kit(), w = 1.72, G = '#e7cfa4'; for (const y of [.22, .50, .78]) lf.box(w, .10, .055, G, [w / 2, y, 0], [0, 0, 0], 'matte', .028); for (const x of [.06, w - .06]) lf.box(.10, .80, .06, G, [x, .50, 0], [0, 0, 0], 'matte', .03); lf.box(.08, 1.62, .04, G, [w / 2, .50, .035], [0, 0, 1.22], 'matte', .02); lf.torus(.055, .013, '#8a6a4c', [w - .05, .86, 0], [0, 0, 0], 'matte')
  const g = new THREE.Group(), leaf = lf.build(); leaf.position.x = -w / 2; g.add(leaf); at(g, gm); root.add(g); DOORS.gate = { open: true, k: 1, leaves: [{ o: leaf, sign: 1, max: 1.7 }], walls: [addWall(gm, 0, 0, w / 2, .07)] }; SPOT.gate = { d: gd }
  const T = (name, o, x, z, yaw, r) => { const d = new V3(x, 0, z).applyMatrix4(m).normalize(); at(o, plant(d, yaw, 1, .02)); root.add(o); SPOT[name] = { d, g: o }; if (r) addSolid(d, r); return o }
  const pm = Math.atan2; T('feed', trough('feed'), -3.4, -2.2, .9, .62); T('water', trough('water'), 3.5, -1.9, -.9, .62)
  SPOT.toys = {}; for (const [id, x, z] of [['ball', 0, .6], ['brush', -3.3, 2.0], ['chime', 3.7, 2.3], ['swing', .2, -3.7]]) { const o = toy(id), d = new V3(x, 0, z).applyMatrix4(m).normalize(); if (id === 'ball') { root.add(o) } else { at(o, plant(d, yawTo(d, P.d))); root.add(o) } o.visible = false; SPOT.toys[id] = { d, g: o, v: new V3(), r: { brush: .4, chime: .2, swing: .5 }[id] } }
}
