// Home base and landmarks: barn, wool press, Bramble's stall, workbench, cuddle pen, nest, campfire, windmill
import * as THREE from 'three'
import { V3, U, rng, patch, GLSL_NOISE, NOISE_U, damp } from '../core/util.js'
import { R, REGIONS, WINDMILL, offset, plant, yawTo, addSolid, terrain, arc, heightAt } from './terrain.js'
import { Kit, MATS, at } from './kit.js'
import { crown, LEAF } from './flora.js'

const H = REGIONS[0].d
export const SPOT = {} // name -> { d, matrix }
const RED = '#b3221d', RED2 = '#d23a2c', CREAM = '#f4ecdc', NAVY = '#2b3854', WOOD = '#a86a3a', DARK = '#1d1a1c', GOLD = '#f2b21c', BLUE = '#1a88d6'

/** place a built group facing the yard centre and remember it */
function place(root, name, g, x, z, { face = H, turn = 0, solid = 0, sink = 0.02 } = {}) {
  const d = offset(H, x, z), m = plant(d, yawTo(d, face) + turn, 1, sink); at(g, m); root.add(g); SPOT[name] = { d, m, g }; if (solid) addSolid(d, solid); return g
}
const solidLocal = (name, x, z, r) => { const p = new V3(x, 0, z).applyMatrix4(SPOT[name].m).normalize(); addSolid(p, r) }

function barn() {
  const k = new Kit(), W = 4.3, D = 4.4, h = 2.35, rh = 1.75, n = 13, pw = W / n
  k.box(W + .5, .5, D + .5, '#aaa69c', [0, .02, 0], [0, 0, 0], 'stone', .06)
  const top = (x) => h + rh * (1 - Math.abs(x) / (W / 2)) - .06
  for (const z of [D / 2, -D / 2]) for (let i = 0; i < n; i++) { const x = -W / 2 + (i + .5) * pw; if (z > 0 && Math.abs(x) < .82) { const y0 = 2.38, y1 = top(x); k.box(pw * .95, y1 - y0, .1, RED, [x, (y0 + y1) / 2, z], [0, 0, 0], 'matte', .025, .16); continue }
    const y1 = top(x); k.box(pw * .95, y1 - .2, .1, RED, [x, .2 + (y1 - .2) / 2, z], [0, 0, 0], 'matte', .025, .16) }
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) k.box(.1, h - .15, D / 13 * .95, RED, [s * W / 2, .2 + (h - .15) / 2, -D / 2 + (i + .5) * D / 13], [0, 0, 0], 'matte', .025, .16)
  // dark insides, straw floor, a peek of hay
  k.box(W - .2, h + 1.0, .1, '#3b2418', [0, 1.7, -1.1], [0, 0, 0], 'matte', .02); k.box(W - .2, .08, D - .2, '#241610', [0, h + .25, 0], [0, 0, 0], 'matte', .02); for (const s of [-1, 1]) k.box(.08, h, D - .2, '#4a2c1c', [s * (W / 2 - .12), .3 + h / 2, 0], [0, 0, 0], 'matte', .02); k.box(W - .3, .06, D - .2, '#a88440', [0, .30, 0], [0, 0, 0], 'matte', .02)
  for (const [x, y, z, a] of [[-.95, .58, -.55, .1], [-.2, .58, -.6, -.06], [.62, .58, -.5, .12], [-.55, 1.06, -.6, .04], [.3, 1.06, -.58, -.1], [1.35, .58, -.2, 1.5]]) { k.push([x, y, z], [0, a, 0]); k.box(.78, .48, .5, '#d9ae4a', [0, 0, 0], [0, 0, 0], 'matte', .07, .12); for (const q of [-.2, .2]) k.box(.035, .5, .52, '#8a5a2c', [q, 0, 0], [0, 0, 0], 'matte', .01); k.pop() }
  for (const s of [-1, 1]) { k.box(.2, h + .1, .2, CREAM, [s * W / 2, .25 + h / 2, D / 2 + .02], [0, 0, 0], 'matte', .03); k.box(.2, h + .1, .2, CREAM, [s * W / 2, .25 + h / 2, -D / 2 - .02], [0, 0, 0], 'matte', .03) }
  for (const s of [-1, 1]) k.box(.17, 2.25, .2, CREAM, [s * .86, 1.32, D / 2 + .05], [0, 0, 0], 'matte', .03); k.box(2.0, .2, .22, CREAM, [0, 2.45, D / 2 + .06], [0, 0, 0], 'matte', .04)
  // doors, swung open, with the classic Z brace
  for (const s of [-1, 1]) { k.push([s * .97, .3, D / 2 + .1], [0, s * -.42, 0]); const dw = .84; for (let i = 0; i < 4; i++) k.box(dw / 4 * .95, 2.05, .07, RED2, [s * (i + .5) * dw / 4, 1.05, 0], [0, 0, 0], 'matte', .02, .08)
    for (const y of [.25, 1.85]) k.box(dw, .14, .05, CREAM, [s * dw / 2, y, .055], [0, 0, 0], 'matte', .02); k.box(.13, 1.68, .05, CREAM, [s * dw / 2, 1.05, .055], [0, 0, s * .46], 'matte', .02); k.pop() }
  // roof: overlapping slate shingles, a bit wonky
  const len = Math.hypot(W / 2 + .45, rh + .34), ang = Math.atan2(rh, W / 2), r = rng(3)
  for (const s of [-1, 1]) { k.push([0, h + rh + .16, 0], [0, 0, -s * ang]); k.box(len, .09, D + .7, '#1f2940', [s * len / 2, -.04, 0], [0, 0, 0], 'matte', .02)
    const rows = 7, cols = 9; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const l = len / rows, w = (D + .8) / cols; k.box(l * 1.28, .075, w * .95, NAVY, [s * (i + .56) * l, .035 + (rows - i) * .002, -(D + .8) / 2 + (j + .5) * w + (r() - .5) * .03], [0, (r() - .5) * .05, s * -(.055 + r() * .035)], 'satin', .02, .28) } k.pop() }
  k.box(.2, .13, D + .9, '#39496b', [0, h + rh + .22, 0], [0, 0, 0], 'satin', .05)
  // round badge: a little cloud sheep
  k.push([0, 3.12, D / 2 + .09]); k.cyl(.36, .36, .07, '#6b4a2c', [0, 0, 0], [Math.PI / 2, 0, 0], 'matte', 32); k.torus(.36, .06, CREAM, [0, 0, .03], [0, 0, 0], 'matte')
  for (const [x, y, q] of [[-.13, 0, .12], [0, .07, .14], [.12, .02, .12], [-.04, -.07, .12], [.08, -.08, .1]]) k.ball(q, '#fffdf6', [x, y, .05], [1, 1, .5], 'matte', 14); k.ball(.075, '#3a3340', [.2, -.02, .1], [1, 1.1, .6], 'satin', 12); k.pop()
  // lantern
  k.box(.05, .05, .3, DARK, [1.35, 2.3, D / 2 + .18], [0, 0, 0], 'satin', .01); k.cyl(.07, .09, .2, '#ffd27a', [1.35, 2.13, D / 2 + .3], [0, 0, 0], 'glow', 10); k.cyl(.02, .12, .08, DARK, [1.35, 2.27, D / 2 + .3], [0, 0, 0], 'satin', 10)
  return k.build()
}

function press() { // the wool press: hopper in, bale out of the cannon
  const g = new THREE.Group(), k = new Kit()
  k.box(2.7, .24, 2.1, '#a3a29c', [0, .08, 0], [0, 0, 0], 'stone', .05)
  for (const x of [-.55, .55]) for (const z of [-.34, .34]) k.box(.17, .62, .17, '#1c1c20', [x, .42, z], [0, 0, 0], 'satin', .025)
  k.box(1.52, 1.06, 1.06, BLUE, [0, 1.14, 0], [0, 0, 0], 'gloss', .12); k.box(1.57, .15, 1.11, CREAM, [0, 1.25, 0], [0, 0, 0], 'gloss', .04)
  for (const x of [-.58, .58]) for (const y of [.80, 1.52]) k.cyl(.045, .045, .06, GOLD, [x, y, .54], [Math.PI / 2, 0, 0], 'metal', 6)
  // little cream cloud on the flank
  for (const [x, y, q] of [[-.12, 0, .1], [0, .05, .13], [.13, 0, .1]]) k.ball(q, '#fff', [.765, .92 + y, x], [.25, 1, 1], 'satin', 14)
  k.box(.62, .1, .5, '#2a2a30', [.2, 1.70, 0], [0, 0, 0], 'satin', .02)
  { const f = new THREE.CylinderGeometry(.92, .40, .46, 4, 1, true); f.rotateY(Math.PI / 4); k.add(f, '#f5bd2a', [.2, 1.96, 0], [0, 0, 0], [1.02, 1, .86], 'gloss'); const f2 = f.clone(); f2.scale(-.97, 1, .97); k.add(f2, '#c98d12', [.2, 1.965, 0], [0, 0, 0], [1.02, 1, .86], 'satin')
    for (const s of [-1, 1]) { k.box(1.40, .055, .07, '#ffcf45', [.2, 2.19, s * .56], [0, 0, 0], 'gloss', .02); k.box(.07, .055, 1.18, '#ffcf45', [.2 + s * .665, 2.19, 0], [0, 0, 0], 'gloss', .02) } }
  k.cyl(.055, .055, .55, '#8d98a8', [-.42, 1.92, -.3], [0, 0, 0], 'metal', 12); k.cyl(.10, .10, .1, DARK, [-.42, 2.22, -.3], [0, 0, 0], 'satin', 12)
  const cannon = new Kit(); cannon.lathe([[.0, -.3], [.30, -.28], [.36, 0], [.36, .55], [.37, 1.1], [.42, 1.42], [.45, 1.55]], BLUE, undefined, undefined, 1, 'gloss', 32); cannon.lathe([[.45, 1.55], [.36, 1.55], [.33, 1.2], [.30, .4], [0, .4]], '#0d3f63', undefined, undefined, 1, 'matte', 32); cannon.torus(.455, .035, GOLD, [0, 1.55, 0], [Math.PI / 2, 0, 0], 'metal'); for (const y of [.12, .82]) cannon.torus(.372, .032, CREAM, [0, y, 0], [Math.PI / 2, 0, 0])
  const c = cannon.build(); c.position.set(-.62, 1.62, 0); c.rotation.z = .52; g.add(c)
  const w = new Kit(); w.torus(.40, .05, GOLD, [0, 0, 0]); w.cyl(.09, .09, .12, '#23232a', [0, 0, 0], [Math.PI / 2, 0, 0], 'satin', 6); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; w.cyl(.022, .022, .36, '#e0a015', [Math.cos(a) * .22, Math.sin(a) * .22, 0], [0, 0, a - Math.PI / 2], 'gloss', 8) } w.ball(.05, RED2, [.4, 0, .1], 1, 'gloss', 12)
  const wheel = w.build(); wheel.position.set(-.02, 1.08, .64); g.add(wheel); g.add(k.build())
  // bounce pad: herd a fluffy sheep onto it for a free, better-paid shear
  const p = new Kit(); p.cyl(.78, .86, .16, '#e8504a', [0, .06, 0], [0, 0, 0], 'gloss', 36); p.torus(.78, .07, CREAM, [0, .14, 0], [Math.PI / 2, 0, 0]); for (const [x, z, q] of [[-.2, .02, .2], [.02, -.08, .24], [.24, .03, .19], [.02, .12, .2]]) p.cyl(q, q, .02, '#fff', [x, .15, z], [0, 0, 0], 'satin', 22)
  const pad = p.build(); pad.position.set(2.25, .0, .25); g.add(pad)
  g.userData = { cannon: c, wheel, pad }; return g
}

function stall() {
  const k = new Kit()
  for (const x of [-1.25, 1.25]) for (const z of [-.75, .75]) k.box(.13, z > 0 ? 2.35 : 2.8, .13, WOOD, [x, z > 0 ? 1.17 : 1.4, z], [0, 0, 0], 'matte', .02, .1)
  k.box(2.75, .1, .62, '#c58a4e', [0, 1.0, .72], [0, 0, 0], 'matte', .03); for (let i = 0; i < 11; i++) k.box(.225, .92, .07, i % 2 ? '#b9773f' : '#c98a50', [-1.15 + i * .23, .5, .92], [0, 0, 0], 'matte', .02, .08)
  for (let i = 0; i < 9; i++) { const x = -1.42 + (i + .5) * .316; k.box(.316, .05, 2.15, i % 2 ? '#fff6e6' : '#2aa79b', [x, 2.60, .12], [.34, 0, 0], 'satin', .02); k.cyl(.158, .158, .05, i % 2 ? '#fff6e6' : '#2aa79b', [x, 2.24, 1.19], [Math.PI / 2 + .1, 0, 0], 'satin', 18) }
  // goods
  k.push([-.95, 1.05, .72]); k.lathe([[0, 0], [.17, 0], [.2, .12], [.17, .3], [.12, .36], [.15, .42]], '#d9c19a', undefined, undefined, 1, 'matte', 16); for (let i = 0; i < 14; i++) k.cyl(.012, .012, .22, '#e8c44d', [(i % 4 - 1.5) * .05, .42, (i % 3 - 1) * .06], [(i % 5 - 2) * .2, 0, (i % 3 - 1) * .3], 'matte', 5); k.pop()
  for (let i = 0; i < 4; i++) k.ball(.075, ['#e8413a', '#f08a2c', '#e8413a', '#9fce3a'][i], [-.35 + (i % 2) * .15, 1.12, .66 + (i >> 1) * .15], 1, 'gloss', 14)
  k.lathe([[0, 0], [.13, .03], [.17, .16], [.12, .32], [0, .38]], '#cfe6ff', [.35, 1.05, .74], undefined, 1, 'gloss', 20); k.torus(.13, .035, '#caa066', [.35, 1.08, .74], [Math.PI / 2, 0, 0], 'matte')
  for (const [x, c] of [[.78, '#ff7eb0'], [.98, '#7cc6ff'], [1.16, '#ffd84d']]) { k.cyl(.065, .065, .2, c, [x, 1.15, .72], [0, 0, 0], 'gloss', 14); k.cyl(.04, .04, .06, '#fff', [x, 1.28, .72], [0, 0, 0], 'satin', 10) }
  // crates and sacks at the side
  for (const [x, y, z, a] of [[1.75, .28, .5, .2], [1.8, .28, -.25, -.15], [1.77, .82, .15, .3]]) { k.push([x, y, z], [0, a, 0]); k.box(.55, .5, .55, '#b87f48', [0, 0, 0], [0, 0, 0], 'matte', .02, .1); for (const s of [-1, 1]) { k.box(.58, .07, .58, '#8f5b2f', [0, s * .2, 0], [0, 0, 0], 'matte', .02) } k.pop() }
  for (const [x, z] of [[-1.75, .55], [-1.85, .0]]) { k.lathe([[0, 0], [.27, .02], [.31, .22], [.25, .52], [.12, .62], [.2, .70]], '#dcc49c', [x, .02, z], undefined, 1, 'matte', 18); k.torus(.13, .025, '#a4372e', [x, .63, z], [Math.PI / 2, 0, 0], 'matte') }
  // hanging sign with a wool ball
  k.box(1.1, .36, .06, '#7a4b28', [0, 2.02, 1.02], [0, 0, 0], 'matte', .04); for (const [x, y, q] of [[-.05, 0, .1], [.05, .02, .1], [0, .05, .1]]) k.ball(q, '#fff', [x, 2.02 + y, 1.06], [1, 1, .4], 'matte', 12); for (const s of [-1, 1]) k.ball(.035, GOLD, [s * .35, 2.02, 1.06], 1, 'gloss', 10)
  k.cyl(.06, .08, .18, '#ffd27a', [-1.25, 2.0, .92], [0, 0, 0], 'glow', 10); k.cyl(.02, .1, .07, DARK, [-1.25, 2.12, .92], [0, 0, 0], 'satin', 10)
  return k.build()
}

/** Bramble: a round, bespectacled badger who knows everything about sheep */
export function bramble() {
  const g = new THREE.Group(), b = new Kit(), FUR = '#8f8a90'
  b.lathe([[0, 0], [.30, .02], [.40, .2], [.42, .42], [.34, .70], [.22, .86], [0, .92]], '#d9982b', undefined, undefined, 1, 'matte', 26) // mustard jumper
  b.lathe([[.415, .16], [.435, .3], [.425, .44], [.40, .48]], '#3d6fa8', undefined, undefined, 1, 'matte', 26); b.box(.42, .34, .06, '#3d6fa8', [0, .5, .37], [-.16, 0, 0], 'matte', .04); for (const s of [-1, 1]) { b.tube([[s * .16, .62, .37], [s * .2, .8, .24], [s * .16, .87, .0]], .03, '#3d6fa8', 'matte', 10); b.ball(.03, GOLD, [s * .16, .62, .40], 1, 'gloss', 8); b.ball(.13, '#5a3a26', [s * .17, .04, .1], [1, .6, 1.4], 'satin', 14) }
  g.add(b.build())
  const h = new Kit(); h.ball(.36, FUR, [0, 0, 0], [1.06, .92, .96], 'matte', 26); h.ball(.2, '#f7f1e6', [0, -.08, .24], [1.05, .78, .95], 'matte', 20); h.ball(.19, '#f7f1e6', [0, .12, .20], [.42, 1.1, .85], 'matte', 16)
  for (const s of [-1, 1]) { h.ball(.15, '#37323a', [s * .16, .05, .235], [.72, 1.15, .55], 'matte', 16); h.ball(.036, '#0e0c10', [s * .15, .05, .335], 1, 'gloss', 12); h.ball(.012, '#fff', [s * .15 + .012, .066, .367], 1, 'glow', 8); h.torus(.085, .012, GOLD, [s * .15, .04, .345], [0, s * .12, 0], 'metal'); h.ball(.1, FUR, [s * .28, .24, -.02], [1, 1, .55], 'matte', 14); h.ball(.06, '#f0b8b0', [s * .28, .24, .03], [1, 1, .4], 'matte', 10); h.ball(.05, '#f2a79c', [s * .25, -.07, .27], [1, .7, .4], 'matte', 10) }
  h.box(.07, .012, .012, GOLD, [0, .045, .365], [0, 0, 0], 'metal', .004); h.ball(.05, '#2a2026', [0, -.035, .43], [1.25, .85, .8], 'gloss', 14)
  h.lathe([[.62, -.015], [.60, .015], [.33, .03], [.29, .22], [.2, .27], [0, .28]], '#e9c063', [0, .24, -.04], [-.12, 0, .05], 1, 'matte', 30); h.lathe([[.335, .03], [.325, .1]], '#c2372e', [0, .24, -.04], [-.12, 0, .05], 1.01, 'matte', 30); h.lathe([[.62, -.015], [.3, .02], [0, .02]], '#c79a45', [0, .235, -.04], [-.12, 0, .05], 1, 'matte', 30)
  const head = h.build(); head.position.y = 1.12; g.add(head)
  const arm = (s) => { const a = new Kit(); a.tube([[0, 0, 0], [s * .1, -.14, .06], [s * .08, -.28, .18]], .085, '#d9982b', 'matte', 10, 10); a.ball(.09, FUR, [s * .08, -.32, .22], 1, 'matte', 12); const m = a.build(); m.position.set(s * .32, .7, .04); g.add(m); return m }
  g.userData = { head, armL: arm(-1), armR: arm(1), name: 'Bramble' }; return g
}

function bench() {
  const k = new Kit(); k.box(2.0, .1, .85, '#c58a4e', [0, .92, 0], [0, 0, 0], 'matte', .03); for (const x of [-.85, .85]) for (const z of [-.32, .32]) k.box(.12, .9, .12, '#9a6234', [x, .45, z], [0, 0, 0], 'matte', .02, .1); k.box(1.8, .06, .7, '#a86a3a', [0, .3, 0], [0, 0, 0], 'matte', .02)
  k.box(2.0, 1.05, .07, '#a86a3a', [0, 1.5, -.4], [0, 0, 0], 'matte', .03); k.box(2.15, .1, .4, '#7a4b28', [0, 2.06, -.3], [.12, 0, 0], 'matte', .03)
  // tools on the board
  k.cyl(.02, .02, .42, WOOD, [-.6, 1.52, -.33], [0, 0, .2], 'matte', 8); k.box(.2, .1, .08, '#8d98a8', [-.64, 1.72, -.33], [0, 0, .2], 'metal', .02); k.torus(.11, .02, '#c93d33', [-.1, 1.42, -.34], [0, 0, 0], 'gloss'); k.torus(.11, .02, '#c93d33', [.13, 1.42, -.34], [0, 0, 0], 'gloss'); k.box(.05, .45, .015, '#c8d0da', [-.03, 1.72, -.34], [0, 0, .12], 'metal', .005); k.box(.05, .45, .015, '#c8d0da', [.06, 1.72, -.34], [0, 0, -.12], 'metal', .005)
  k.torus(.1, .025, GOLD, [.6, 1.7, -.33], [0, 0, 0], 'metal'); k.cyl(.02, .02, .3, '#8d98a8', [.6, 1.46, -.33], [0, 0, 0], 'metal', 8)
  // a spare vacuum drum, tins of dye
  k.lathe([[0, 0], [.2, 0], [.23, .1], [.2, .28], [.1, .36], [0, .37]], RED2, [.55, .97, .05], undefined, 1, 'gloss', 24); k.torus(.21, .02, CREAM, [.55, 1.09, .05], [Math.PI / 2, 0, 0]); for (const [x, c] of [[-.75, '#ff7eb0'], [-.55, '#6fd0ff'], [-.35, '#b68cff']]) { k.cyl(.085, .085, .17, '#d8dde4', [x, 1.06, .1], [0, 0, 0], 'metal', 16); k.cyl(.075, .075, .02, c, [x, 1.15, .1], [0, 0, 0], 'gloss', 16) }
  return k.build()
}

function pen() { // cuddle pen: ring fence, hay bed, heart sign
  const k = new Kit(), n = 15, rad = 1.75
  for (let i = 0; i < n; i++) { const a = (i + 1.5) / (n + 2) * 6.283, x = Math.sin(a) * rad, z = Math.cos(a) * rad; k.box(.11, .78, .11, '#f1e9d8', [x, .38, z], [0, a, 0], 'satin', .03); k.ball(.075, '#f1e9d8', [x, .80, z], 1, 'satin', 10)
    if (i < n - 1) { const b = (i + 2) / (n + 2) * 6.283; for (const y of [.3, .58]) k.box(.72, .08, .045, '#fff8ea', [Math.sin(b) * rad * .985, y, Math.cos(b) * rad * .985], [0, b, 0], 'satin', .02) } }
  const r = rng(8); for (let i = 0; i < 200; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 1.25; k.box(.3, .02, .02, r() < .5 ? '#e9c556' : '#cf9f38', [Math.cos(a) * d, .05 + r() * .09, Math.sin(a) * d], [r() * .4, r() * 6, r() * .3], 'matte', .004) } k.cyl(1.3, 1.4, .07, '#c99b3b', [0, .03, 0], [0, 0, 0], 'matte', 28)
  k.box(.09, 1.5, .09, WOOD, [-1.15, .75, 1.55], [0, 0, 0], 'matte', .02); k.box(.62, .5, .07, '#fff3e0', [-1.15, 1.45, 1.58], [0, 0, -.05], 'satin', .06)
  const s = new THREE.Shape(); s.moveTo(0, -.15); s.bezierCurveTo(-.28, .02, -.17, .22, 0, .09); s.bezierCurveTo(.17, .22, .28, .02, 0, -.15); k.add(new THREE.ExtrudeGeometry(s, { depth: .04, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 14 }), '#ff5f86', [-1.15, 1.45, 1.6], [0, 0, -.05], 1, 'gloss')
  return k.build()
}
function nest() {
  const k = new Kit(), r = rng(12); for (let i = 0; i < 90; i++) { const a = r() * 6.28; k.box(.42, .035, .035, ['#a9743c', '#c79450', '#8a5a2c'][i % 3], [Math.cos(a) * (.42 + r() * .1), .06 + r() * .2, Math.sin(a) * (.42 + r() * .1)], [(r() - .5) * .5, -a + Math.PI / 2 + (r() - .5) * .5, (r() - .5) * .4], 'matte', .012) } for (const [x, z, q] of [[0, 0, .26], [.16, .1, .2], [-.17, .06, .2], [.03, -.17, .2]]) k.ball(q, '#fff', [x, .08, z], [1, .5, 1], 'matte', 14); return k.build()
}
function campfire() {
  const g = new THREE.Group(), k = new Kit(), r = rng(6)
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; k.ball(.15, ['#9b988f', '#b3afa4', '#86837b'][i % 3], [Math.cos(a) * .56, .07, Math.sin(a) * .56], [1.1, .8 + r() * .3, .9], 'stone', 12) } k.cyl(.5, .5, .05, '#2a1d18', [0, .03, 0], [0, 0, 0], 'matte', 24)
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.cyl(.055, .065, .62, '#5f3a22', [Math.cos(a) * .15, .2, Math.sin(a) * .15], [Math.sin(a) * .85, 0, -Math.cos(a) * -.85], 'matte', 10) }
  for (const [a, l] of [[.6, 1.3], [2.5, 1.2], [4.4, 1.1]]) { const x = Math.cos(a) * 1.55, z = Math.sin(a) * 1.55; k.push([x, .2, z], [0, -a, 0]); k.cyl(.2, .2, l, '#8a5733', [0, 0, 0], [Math.PI / 2, 0, 0], 'matte', 16); for (const s of [-1, 1]) k.cyl(.165, .165, .02, '#e0b479', [0, 0, s * (l / 2 + .003)], [Math.PI / 2, 0, 0], 'matte', 16); k.pop() }
  g.add(k.build())
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...NOISE_U, uTime: U.uTime, uNight: U.uNight }, vertexShader: 'varying vec2 v; uniform float uTime; void main(){ v=uv; vec3 p=position; float s=uv.y*uv.y; p.x+=sin(uTime*5.+uv.y*5.+position.z*9.)*.06*s; p.z+=cos(uTime*4.3+uv.y*4.)*.05*s; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec2 v; uniform float uTime,uNight; ${GLSL_NOISE} void main(){ float n=vnoise(vec3(v.x*5.,v.y*3.-uTime*2.6,uTime*.8))*.65+vnoise(vec3(v.x*11.,v.y*7.-uTime*4.,2.))*.35; float w=1.-abs(v.x-.5)*2.; float a=smoothstep(.0,.5,w-(v.y*.95)+n*.62-.15)*(1.-smoothstep(.65,1.,v.y)); vec3 c=mix(vec3(1.,.22,.02),vec3(1.,.78,.25),smoothstep(.25,.95,a+n*.3-v.y*.35)); gl_FragColor=vec4(c*a*(1.5+uNight*.8),a); }` })
  for (let i = 0; i < 3; i++) { const p = new THREE.PlaneGeometry(.75, 1.0, 6, 10); p.translate(0, .58, 0); const m = new THREE.Mesh(p, fm); m.rotation.y = i * Math.PI / 3; m.renderOrder = 5; g.add(m) }
  const l = new THREE.PointLight('#ff9a3d', 6, 13, 1.8); l.position.y = .9; g.add(l); g.userData = { light: l }; return g
}

function sunflowers(seed = 1, n = 5) {
  const k = new Kit(), r = rng(seed)
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .42 + (r() - .5) * .1, z = (r() - .5) * .3, h = 1.5 + r() * .75, lean = .12 + r() * .15; k.tube([[x, 0, z], [x + .03, h * .5, z], [x, h, z + lean]], .032, '#4a9a2c', 'matte', 12, 7)
    for (let j = 0; j < 6; j++) { const y = .22 + j * h * .135, a = j * 2.4 + r(), q = (.30 - j * .022) * (.9 + r() * .25), droop = .25 + r() * .3, nU = 8, nV = 6, P = [], I = [] // broad heart-shaped leaves with a folded midrib
      for (let u = 0; u <= nU; u++) for (let v = 0; v <= nV; v++) { const t = u / nU, w = Math.sin(Math.PI * Math.min(1, t * .92 + .08)) ** .75 * (1 - t * .35) * .62, x = (v / nV * 2 - 1); P.push(x * w * q, Math.abs(x) * w * q * .38 - t * t * q * droop * 1.6 + .10 * q * Math.sin(t * 9) * Math.abs(x), t * q * 1.55) }
      for (let u = 0; u < nU; u++) for (let v = 0; v < nV; v++) { const c = u * (nV + 1) + v; I.push(c, c + nV + 1, c + 1, c + 1, c + nV + 1, c + nV + 2, c, c + 1, c + nV + 1, c + 1, c + nV + 2, c + nV + 1) }
      const lf = new THREE.BufferGeometry(); lf.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const top = I.filter((_, i) => i % 12 < 6), bot = I.filter((_, i) => i % 12 >= 6); lf.setIndex(top); lf.computeVertexNormals(); const lb = lf.clone(); lb.setIndex(bot); lb.computeVertexNormals()
      const col = ['#3a9c26', '#4fb535', '#46a82c'][j % 3], at = [x, y, z + lean * (y / h) ** 2]; k.add(lf, col, at, [.05, a, 0], 1, 'satin'); k.add(lb, '#6fc04a', at, [.05, a, 0], 1, 'satin') }
    k.push([x, h + .02, z + lean + .03], [-.12 + r() * .25, (r() - .5) * .5, 0]); k.cyl(.125, .125, .07, '#5a3216', [0, 0, 0], [Math.PI / 2, 0, 0], 'matte', 20); k.ball(.105, '#7b471c', [0, 0, .03], [1, 1, .35], 'matte', 16)
    for (let q = 0; q < 2; q++) for (let j = 0; j < 16; j++) { const a = (j + q * .5) / 16 * 6.283, p = new THREE.SphereGeometry(.09, 6, 4); p.scale(.36, 1.05, .12); p.translate(0, .19 - q * .02, 0); k.add(p, q ? '#ffb400' : '#ffd21f', [0, 0, q * .018 - .01], [.18 + q * .15, 0, a], 1, 'satin') } k.pop() }
  return k.build()
}
/** picket fence through a list of yard points */
function fence(root, pts) {
  const k = new Kit(); const up = []
  for (let s = 0; s < pts.length - 1; s++) { const a = offset(H, ...pts[s]), b = offset(H, ...pts[s + 1]), L = arc(a, b), n = Math.round(L / .21)
    for (let i = 0; i <= n; i++) { const d = a.clone().lerp(b, i / n).normalize(), yaw = yawTo(d, i < n / 2 ? b : a) + (i < n / 2 ? 0 : Math.PI) + Math.PI / 2, post = i === 0 || (s === pts.length - 2 && i === n); k.pushM(plant(d, yaw))
      if (post) { k.box(.15, 1.15, .15, '#f3efe4', [0, .5, 0], [0, 0, 0], 'satin', .03); k.ball(.105, '#fffaf0', [0, 1.13, 0], 1, 'satin', 14) } else { k.box(.12, .82, .045, '#fffaf0', [0, .42, .03], [0, 0, 0], 'satin', .02, .03); k.add(new THREE.ConeGeometry(.084, .11, 4), '#fffaf0', [0, .87, .03], [0, Math.PI / 4, 0], [1, 1, .37], 'satin') }
      if (i < n) for (const y of [.24, .62]) k.box(.24, .075, .04, '#e9e3d6', [.1, y, -.015], [0, 0, 0], 'satin', .01); k.pop(); if (i % 3 === 0) addSolid(d, .22) } }
  root.add(k.build())
}

function windmill() {
  const g = new THREE.Group(), k = new Kit(); k.cyl(1.75, 1.85, .4, '#a5a198', [0, .1, 0], [0, 0, 0], 'stone', 36)
  k.lathe([[1.55, .2], [1.38, 1.7], [1.2, 3.4], [1.02, 5.0], [1.0, 5.25]], '#f3eee2', undefined, undefined, 1, 'matte', 40)
  for (const [y, q] of [[1.95, 1.375], [3.7, 1.185], [5.15, 1.05]]) k.torus(q, .065, '#8c4b34', [0, y, 0], [Math.PI / 2, 0, 0], 'satin', 6.2832, 48)
  { const r = rng(4); for (let i = 0; i < 26; i++) { const a = r() * 6.28, y = .5 + r() * 4.2, q = 1.55 - y * .105; k.push([Math.sin(a) * q, y, Math.cos(a) * q], [-.1, a, 0]); k.box(.22 + r() * .16, .13, .05, ['#cfc8b8', '#ddd6c6', '#bdb6a8'][i % 3], [0, 0, 0], [0, 0, 0], 'stone', .025); k.pop() } }
  k.lathe([[1.28, 5.2], [1.2, 5.34], [.92, 5.95], [.5, 6.45], [0, 6.7]], '#a13a2b', undefined, undefined, 1, 'satin', 40); k.torus(1.27, .05, '#7d2a20', [0, 5.22, 0], [Math.PI / 2, 0, 0], 'satin'); k.ball(.1, GOLD, [0, 6.75, 0], 1, 'metal')
  // door
  k.push([0, .28, 1.50], [-.10, 0, 0]); k.box(.98, 1.95, .12, '#7a4b28', [0, .98, 0], [0, 0, 0], 'matte', .05); for (let i = 0; i < 4; i++) k.box(.19, 1.72, .08, '#138190', [-.3 + i * .2, .93, .05], [0, 0, 0], 'satin', .02, .1); k.ball(.045, GOLD, [.29, .9, .13], 1, 'metal', 12); k.box(1.2, .12, .4, '#a5a198', [0, -.1, .15], [0, 0, 0], 'stone', .04); k.pop()
  const win = (y, a, q) => { k.push([Math.sin(a) * q, y, Math.cos(a) * q], [0, a, 0]); k.push([0, 0, 0], [-.1, 0, 0]); k.box(.62, .74, .1, '#8c5a36', [0, 0, 0], [0, 0, 0], 'matte', .03); k.box(.48, .60, .06, '#4c7fb5', [0, 0, .04], [0, 0, 0], 'glow', .02); k.box(.045, .6, .05, '#f7f1e3', [0, 0, .07], [0, 0, 0], 'satin', .01); k.box(.48, .045, .05, '#f7f1e3', [0, 0, .07], [0, 0, 0], 'satin', .01); k.box(.7, .15, .22, '#8c4b34', [0, -.44, .1], [0, 0, 0], 'matte', .03); for (let i = 0; i < 6; i++) { k.ball(.065, '#3fae2a', [-.26 + i * .105, -.35, .12], 1, 'matte', 8); k.ball(.04, ['#ff5f86', '#fff', '#ffd21f'][i % 3], [-.26 + i * .105, -.29, .16], 1, 'satin', 8) } k.pop(); k.pop() }
  win(3.0, .42, 1.25); win(4.35, -.18, 1.11); win(2.9, -1.5, 1.25); win(3.6, 2.6, 1.2)
  g.add(k.build())
  const s = new Kit(); s.cyl(.13, .13, .7, '#5a3a26', [0, 0, -.2], [Math.PI / 2, 0, 0], 'satin', 16); s.ball(.2, '#8c4b34', [0, 0, .16], [1, 1, .7], 'satin', 16)
  for (let i = 0; i < 4; i++) { s.push([0, 0, .12], [0, 0, i * Math.PI / 2]); s.box(.1, 2.9, .08, '#8c5a36', [0, 1.45, 0], [0, 0, 0], 'matte', .02); s.box(.62, 2.15, .035, i % 2 ? '#c5302a' : '#fbf5e8', [.36, 1.75, .02], [0, .1, 0], 'matte', .015); for (let j = 0; j < 6; j++) s.box(.66, .045, .06, '#8c5a36', [.36, .75 + j * .4, .035], [0, .1, 0], 'matte', .01); s.box(.045, 2.2, .06, '#8c5a36', [.68, 1.75, .0], [0, 0, 0], 'matte', .01); s.pop() }
  const sails = s.build(); sails.position.set(0, 5.2, 1.5); g.add(sails); g.userData = { sails }; return g
}

function lamp() { const k = new Kit(); k.cyl(.045, .06, 1.7, '#6e4527', [0, .85, 0], [0, 0, 0], 'matte', 10); k.tube([[0, 1.62, 0], [.1, 1.8, 0], [.3, 1.78, 0]], .03, '#6e4527', 'matte', 10); k.cyl(.075, .095, .2, '#ffd27a', [.3, 1.58, 0], [0, 0, 0], 'glow', 12); k.cyl(.02, .13, .09, DARK, [.3, 1.71, 0], [0, 0, 0], 'satin', 12); k.cyl(.1, .1, .03, DARK, [.3, 1.47, 0], [0, 0, 0], 'satin', 12); return k.build() }

/** small landmark in every wild region: a signpost stone with a carved sheep */
function cairn(col) { const k = new Kit(); k.lathe([[0, 0], [.5, 0], [.46, .3], [.2, .36], [0, .36]], '#a8a69e', undefined, undefined, 1, 'stone', 20); k.box(.62, 1.05, .24, '#c2beb2', [0, .82, 0], [0, 0, 0], 'stone', .11); for (const [x, y, q] of [[-.1, 0, .1], [.0, .06, .12], [.11, .0, .1], [0, -.05, .11]]) k.ball(q, col, [x, .95 + y, .12], [1, 1, .4], 'satin', 12); k.ball(.055, '#3a3340', [.17, .92, .16], [1, 1.1, .6], 'satin', 10); return k.build() }

export function buildHomestead() {
  const root = new THREE.Group()
  place(root, 'barn', barn(), 5.6, -5.9); for (const [x, z] of [[-1.5, -1.3], [1.5, -1.3], [0, -1.3], [-1.5, 1], [1.5, 1], [0, .6]]) solidLocal('barn', x, z, 1.05)
  place(root, 'press', press(), 1.35, -6.1, { solid: 1.0 })
  place(root, 'stall', stall(), -5.9, -3.9); for (const x of [-1.6, -.8, 0, .8, 1.6]) solidLocal('stall', x, .5, .6)
  const br = bramble(); at(br, SPOT.stall.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, .40, .12))); root.add(br); SPOT.bramble = { d: SPOT.stall.d, g: br }
  place(root, 'bench', bench(), 7.7, -.2, { solid: .75 }); solidLocal('bench', -.7, 0, .55); solidLocal('bench', .7, 0, .55)
  place(root, 'pen', pen(), -.8, 7.6); for (let i = 1; i < 12; i++) { const a = (i + .5) / 13 * 6.283; solidLocal('pen', Math.sin(a) * 1.75, Math.cos(a) * 1.75, .3) }
  place(root, 'fire', campfire(), 4.1, 5.5, { solid: .66 }); place(root, 'nest', nest(), 6.7, 3.6, { solid: .5 })
  place(root, 'sun1', sunflowers(1, 5), 3.15, -7.6); place(root, 'sun2', sunflowers(4, 4), 8.8, -3.6); place(root, 'sun3', sunflowers(9, 3), -8.1, -1.9)
  place(root, 'lamp1', lamp(), -3.1, -6.9, { solid: .15 }); place(root, 'lamp2', lamp(), -6.8, 3.6, { solid: .15 }); place(root, 'lamp3', lamp(), 2.3, 7.6, { solid: .15 })
  fence(root, [[-.35, -8.0], [1.6, -8.7], [3.8, -9.3]]); fence(root, [[9.6, -4.4], [9.9, -1.8], [9.6, .5]]); fence(root, [[-3.9, -7.9], [-6.6, -6.7], [-8.6, -4.6]]); fence(root, [[-2.9, 9.6], [-5.2, 8.5]])
  const wm = windmill(), wd = WINDMILL, m = plant(wd, yawTo(wd, H) + .25, 1, .05); at(wm, m); root.add(wm); addSolid(wd, 1.85); SPOT.windmill = { d: wd, m, g: wm }
  { const k = sunflowers(17, 4); at(k, m.clone().multiply(new THREE.Matrix4().makeTranslation(-1.55, 0, 1.45))); root.add(k); const k2 = sunflowers(23, 3); at(k2, m.clone().multiply(new THREE.Matrix4().makeTranslation(1.6, 0, 1.3))); root.add(k2) }
  const cols = { rise: '#ffd84d', clover: '#9be08a', blossom: '#ffb3d6', moor: '#a7c4ef', star: '#c9b3ff' }
  for (const q of REGIONS.slice(1)) { const d = offset(q.d, .9, .4), c = cairn(cols[q.id]); at(c, plant(d, yawTo(d, H), 1, .05)); root.add(c); addSolid(d, .55); SPOT['cairn_' + q.id] = { d } }
  const pd = SPOT.press.g.userData.pad; pd.updateWorldMatrix(true, false); SPOT.pad = { d: new V3().setFromMatrixPosition(pd.matrixWorld).normalize() }
  let blink = 0
  root.userData.update = (dt, t, playerPos) => {
    wm.userData.sails.rotation.z -= dt * .42
    const f = SPOT.fire.g.userData.light; f.intensity = (2.2 + U.uNight.value * 9) * (.85 + .15 * Math.sin(t * 11) * Math.sin(t * 7.3) + .1 * Math.sin(t * 23))
    const b = br.userData; b.head.rotation.z = Math.sin(t * .9) * .05; b.head.position.y = 1.12 + Math.sin(t * 2) * .012; b.armR.rotation.x = b.talk ? Math.sin(t * 9) * .35 - .3 : Math.sin(t * 1.3) * .06; b.armL.rotation.x = Math.sin(t * 1.1 + 1) * .06
    const p = br.worldToLocal(playerPos.clone()); const want = p.length() < 7 ? Math.atan2(p.x, p.z) : 0; b.head.rotation.y = damp(b.head.rotation.y, Math.max(-.9, Math.min(.9, want)), 5, dt)
  }
  return root
}
