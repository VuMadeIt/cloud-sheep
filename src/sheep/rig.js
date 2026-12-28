// One sheep, drawn like a storybook: a smooth woolly loaf with gently scalloped edges and brushed-on strokes of wool,
// a hood of the same wool over a peach egg of a face, big soft eyes, painted blush, stubby legs.
import * as THREE from 'three'
import { V3, rng, patch, U, GLSL_NOISE, lerp, clamp, smooth } from '../core/util.js'
import { Kit, MATS } from '../world/kit.js'
import { BY } from './species.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** a cloud: n even round puffs melted together on a ball */
function cloudGeo(n, detail, depth, seed) {
  const g0 = new THREE.IcosahedronGeometry(1, detail); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0, 1e-4), r = rng(seed), pts = []
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, a = i * 2.39996 + r() * .35, s = Math.sqrt(1 - y * y); pts.push([new V3(Math.cos(a) * s, y, Math.sin(a) * s), .9 + r() * .25]) }
  const R = 1.16 * Math.sqrt(4 * Math.PI / n) * .74, p = g.attributes.position, v = new V3(), puff = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let sum = 0, mx = 0; for (const [q, k] of pts) { const h = Math.max(0, 1 - (v.distanceTo(q) / (R * k)) ** 2), w = Math.sqrt(h) * (.9 + k * .1); sum += Math.exp(w * 13); mx = Math.max(mx, w) } const h = Math.log(sum / 1) / 13 - Math.log(n) / 13 * .35; puff[i] = clamp(mx); v.multiplyScalar(1 - depth + depth * clamp(h, 0, 1.12)); p.setXYZ(i, v.x, v.y, v.z) }
  g.setAttribute('puff', new THREE.BufferAttribute(puff, 1)); g.computeVertexNormals(); return g
}
let BODY, TUFT
const PATTERN = /* glsl */`
  vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
  vec3 woolColor(vec3 p, float puff){
    vec3 n=normalize(p); float deep=1.-smoothstep(.0,.72,puff), low=smoothstep(.35,-.85,n.y); vec3 c;
    if(uPat<.5) c=mix(uC1,uC2,clamp(deep*.62+low*.45,0.,1.));
    else if(uPat<1.5){ c=mix(uC2,uC1,smoothstep(-.6,.55,n.y+(vnoise(n*3.)-.5)*.4)); c*=1.-.10*deep; }
    else if(uPat<2.5){ c=mix(uC1,uC2,smoothstep(.40,.54,abs(fract(n.z*1.35+.1+(vnoise(n*4.)-.5)*.16)-.5)*2.)); c*=1.-.13*deep-.10*low; }
    else if(uPat<3.5){ c=mix(uC1,uC2,clamp(deep*.55+low*.4,0.,1.)); c=mix(c,vec3(1.,.90,.62),smoothstep(.965,.985,puff)); }
    else if(uPat<4.5){ c=mix(uC1,uC2,smoothstep(.47,.57,vnoise(n*1.9+2.3)*.85+vnoise(n*5.)*.15)); c*=1.-.12*deep-.10*low; }
    else if(uPat<5.5){ float h=clamp(n.z*.52+.5+(vnoise(n*2.5)-.5)*.12,0.,1.)*.83; c=mix(hue(h),vec3(1.,.97,.92),.58); c*=1.-.12*deep-.08*low; }
    else if(uPat<6.5) c=mix(uC2,uC1,smoothstep(.35,.75,vnoise(n*2.2+uTime*.03)*.6+puff*.3));
    else if(uPat<7.5){ float w=vnoise(vec3(n.x*1.5,n.y*.7,n.z*1.5)+uTime*.10); c=mix(uC1,uC2,smoothstep(.3,.7,w)); c=mix(c,vec3(1.,.66,.86),smoothstep(.62,.85,w)*.6); }
    else { c=mix(uC1,uC2,clamp(deep*.5+low*.3,0.,1.)); c=mix(c,uC2,smoothstep(.60,.66,vnoise(n*6.))*.8); }
    return mix(c,uDye*(1.-.16*deep-.12*low),uDyeAmt*.85); }`
function woolMat(sp) {
  const c = sp.c.map(x => new THREE.Color(x)), u = { uC1: { value: c[0] }, uC2: { value: c[1] }, uPat: { value: sp.pat || 0 }, uGlow: { value: sp.glow || 0 }, uDye: { value: new THREE.Color() }, uDyeAmt: { value: 0 }, uJig: { value: 0 }, uTime: U.uTime, uNight: U.uNight, uSunCol: U.uSunCol, uRim: U.uRim }
  const m = patch(new THREE.MeshLambertMaterial(), { key: 'wool', uniforms: u,
    pars: 'attribute float puff; uniform float uJig,uTime; varying float vP; varying vec3 vO;', begin: 'vP=puff; vO=position; transformed*=1.+uJig*.03*sin(uTime*15.+position.x*4.+position.y*7.);',
    fpars: `varying float vP; varying vec3 vO; uniform vec3 uC1,uC2,uDye,uSunCol,uRim; uniform float uPat,uGlow,uDyeAmt,uTime,uNight; ${GLSL_NOISE} ${PATTERN} vec3 wc;`,
    color: `wc=woolColor(vO,vP); { vec3 q=normalize(vO); float sw=vnoise(q*3.1)*2.2; float st=vnoise(vec3(q.x*34.+sw,q.y*9.-q.z*4.,q.z*34.+sw)), s2=vnoise(vec3(q.x*70.+sw*2.,q.y*20.,q.z*70.)); wc*=.90+.13*smoothstep(.3,.7,st)+.07*s2; } diffuseColor.rgb=wc;`,
    // a soft downy edge, and light sinking into the wool a little
    end: `{ float f=1.-max(dot(normalize(vViewPosition),normal),0.); outgoingLight+=wc*(f*f*.30*uRim+.05*uSunCol); outgoingLight+=wc*uGlow*(.08+uNight*.42);
      if(uPat>5.5&&uPat<6.5){ vec3 g=vO*13., i=floor(g); float k=h31(i); outgoingLight+=step(.88,k)*smoothstep(.30,.0,length(fract(g)-.5))*(.5+.4*sin(uTime*1.6+k*60.))*vec3(1.,.94,.8)*(.5+uNight*.7); } }` })
  m.userData.u = u; return m
}

const INK = new THREE.Color('#2a1c1b'), cache = {}
/** the face is one smooth painted egg with a soft muzzle; surf() finds a point on it to sit things on */
const surf = (x, y) => { const v = new V3(x, y, Math.sqrt(Math.max(.05, 1 - x * x - y * y))).normalize(), m = smooth(.72, 1, v.dot(MUZ)); return { p: new V3(v.x * .262, v.y * .262, v.z * .240).addScaledVector(MUZ, m * .058), n: new V3(v.x / .262, v.y / .262, v.z / .240).normalize() } }
const MUZ = new V3(0, -.36, .93).normalize()
function faceGeo(sp) {
  const g = new THREE.SphereGeometry(1, 48, 34), p = g.attributes.position, v = new V3(), a = new Float32Array(p.count * 3), c = new THREE.Color(), F = new THREE.Color(sp.face), pink = new THREE.Color(sp.blush || '#f3a196'), light = F.clone().lerp(new THREE.Color('#fff4e2'), .55), mask = new THREE.Color(sp.mask || sp.face)
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const m = smooth(.72, 1, v.dot(MUZ))
    c.copy(F); if (sp.mask) c.lerp(mask, smooth(.38, .62, v.z - Math.abs(v.x) * .25 - Math.max(0, v.y) * .35)); c.lerp(light, m * (sp.mask ? .25 : .6)); c.multiplyScalar(.90 + .12 * smooth(-.8, .5, v.y)); for (const s of [-1, 1]) { const d = Math.hypot(v.x - s * .60, (v.y + .20) * 1.25, (v.z - .76) * .8); c.lerp(pink, .72 * smooth(.32, .03, d)) }
    v.set(v.x * .262, v.y * .262, v.z * .240).addScaledVector(MUZ, m * .058); p.setXYZ(i, v.x, v.y, v.z); a.set([c.r, c.g, c.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g
}
function parts(sp) {
  if (cache[sp.id]) return cache[sp.id]
  const F = sp.mask ? sp.face : sp.face, k = new Kit(), open = new Kit(), shut = new Kit(), Q = new THREE.Quaternion(), E = new THREE.Euler()
  k.add(faceGeo(sp), '#fff')
  const sit = (kit, geo, col, x, y, s, lift = 0, mat = 'matte') => { const { p, n } = surf(x, y); E.setFromQuaternion(Q.setFromUnitVectors(new V3(0, 0, 1), n)); kit.add(geo, col, p.addScaledVector(n, lift).toArray(), [E.x, E.y, E.z], s, mat) }
  for (const s of [-1, 1]) {
    sit(open, new THREE.SphereGeometry(1, 24, 16), INK, s * .43, .03, [.040, .056, .016], .001, 'ink'); sit(open, new THREE.SphereGeometry(1, 14, 10), new THREE.Color('#f7efe2'), s * .43 - .050, .125, [.0150, .0185, .006], .0135, 'ink'); sit(open, new THREE.SphereGeometry(1, 10, 8), new THREE.Color('#8d7f86'), s * .43 + .055, -.055, [.0085, .0085, .004], .0128, 'ink')
    { const a = surf(s * .52, .045), b = surf(s * .40, -.005), c = surf(s * .28, .045); shut.tube([a, b, c].map(q => q.p.addScaledVector(q.n, .003).toArray()), .0062, INK, 'matte', 12, 7) }
    // soft drooping ears
    const e = new THREE.SphereGeometry(1, 20, 14); { const P = e.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), t = (x + 1) / 2; P.setXYZ(i, x * .088 + .085, P.getY(i) * .028 - t * t * .030, P.getZ(i) * .060 * (.55 + .75 * Math.sin(Math.PI * Math.min(1, t * .85 + .12)))) } e.computeVertexNormals() }
    k.push([s * .205, .045, .0], [0, s > 0 ? -.25 : Math.PI + .25, 0]).push([0, 0, 0], [0, 0, -.42]); k.add(e, F); const e2 = e.clone(); k.add(e2, '#f2b3a6', [.012, .010, .008], [0, 0, 0], [.72, .75, .62]); k.pop().pop()
  }
  { const t = surf(0, -.27), n = new THREE.SphereGeometry(1, 16, 10); k.add(n, '#c98478', t.p.addScaledVector(t.n, .002).toArray(), [-.3, 0, 0], [.022, .014, .009]) }
  k.tube([[-.10, -.43], [-.05, -.475], [0, -.435], [.05, -.475], [.10, -.43]].map(([x, y]) => { const q = surf(x, y); return q.p.addScaledVector(q.n, .001).toArray() }), .0042, '#8a5a50', 'matte', 16, 6)
  const b = new Kit(), acc = sp.acc
  if (acc === 'horns') for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 4.5; p.push([s * (.20 + i * .006), .13 + Math.sin(a) * .088, -.05 - Math.cos(a) * .088]) } k.tube(p, .036, '#ead7b0', 'matte', 30, 11) }
  if (acc === 'bell') { b.torus(.19, .02, '#e07a7a', [0, -.19, -.03], [1.35, 0, 0], 'matte'); k.lathe([[0, 0], [.055, 0], [.040, .03], [.027, .075], [0, .08]], '#f3c860', [0, -.31, .15], undefined, 1, 'matte', 20) }
  if (acc === 'leaf') { k.cyl(.010, .013, .09, '#94704f', [0, .40, 0], [0, 0, .15], 'satin', 8); const l = new THREE.SphereGeometry(.09, 14, 9); l.scale(1.2, .16, .6); l.translate(.09, 0, 0); k.add(l, '#8cc06a', [0, .43, 0], [0, .4, .35]) }
  if (acc === 'clover') { k.cyl(.009, .010, .12, '#76ad5c', [0, .40, 0], [0, 0, 0], 'satin', 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; for (const o of [-.35, .35]) k.ball(.046, '#86c56a', [Math.cos(a + o) * .07, .465, Math.sin(a + o) * .07], [1, .4, 1]) } }
  if (acc === 'strawberry') { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, l = new THREE.SphereGeometry(1, 10, 8); l.scale(.032, .012, .085); l.translate(0, 0, .075); k.add(l, '#86bd66', [0, .365, 0], [.25, a, 0]) } k.tube([[0, .36, 0], [.01, .43, 0], [.04, .47, 0]], .011, '#9ccb74', 'matte', 8, 7) }
  if (acc === 'bee') for (const s of [-1, 1]) { k.tube([[s * .06, .30, .05], [s * .09, .41, .08], [s * .14, .47, .12]], .009, '#7a5a44', 'matte', 12, 8); k.ball(.027, '#7a5a44', [s * .14, .475, .12]) }
  if (acc === 'sun') for (let i = 0; i < 9; i++) { const a = -.3 + i / 8 * (Math.PI + .6), l = new THREE.SphereGeometry(1, 10, 8); l.scale(.026, .055, .018); k.add(l, i % 2 ? '#ffd97a' : '#f9b766', [Math.cos(a) * .36, .05 + Math.sin(a) * .35, -.1], [0, 0, a - Math.PI / 2], 1, 'glow') }
  if (acc === 'ice') for (const [x, h, z, t] of [[0, .16, 0, 0], [-.085, .11, .02, .35], [.085, .12, -.01, -.35]]) { const c = new THREE.SphereGeometry(1, 10, 8); c.scale(.030, h * .6, .030); k.add(c, '#d2eef6', [x, .36 + h * .35, z], [0, 0, t]) }
  if (acc === 'bolt') { const s = new THREE.Shape([[0, .15], [.07, .15], [.04, .06], [.085, .06], [-.015, -.09], [.012, .022], [-.04, .022]].map(p => new THREE.Vector2(...p))); k.add(new THREE.ExtrudeGeometry(s, { depth: .022, bevelSize: .012, bevelThickness: .012, bevelSegments: 4 }), '#ffdc78', [-.015, .43, -.02], undefined, 1, 'glow') }
  if (acc === 'blossom') for (let q = 0; q < 6; q++) { const A = q / 6 * 6.283, x = Math.cos(A) * .17, z = Math.sin(A) * .15 - .02; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.ball(.027, q % 2 ? '#f7c3d2' : '#fff6ec', [x + Math.cos(a) * .030, .285, z + Math.sin(a) * .030], [1, .5, 1]) } k.ball(.016, '#f6cf72', [x, .30, z]) }
  const star = (r, d) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, q = i % 2 ? r * .56 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: r * .2, bevelThickness: r * .2, bevelSegments: 5 }) }
  if (acc === 'star') { k.tube([[0, .32, 0], [.02, .41, .02], [0, .47, .05]], .009, '#b9b2ea', 'matte', 8, 7); k.add(star(.055, .012), '#ffe59a', [0, .52, .045], undefined, 1, 'glow') }
  if (acc === 'crown') { k.torus(.13, .015, '#f3dfa8', [0, .31, -.02], [Math.PI / 2, 0, 0], 'matte'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.ball(.027, ['#a9ecd2', '#cdbcf6', '#f8bfe0'][i % 3], [Math.cos(a) * .13, .345, -.02 + Math.sin(a) * .13], [1, 1.3, 1], 'glow') } }
  if (acc === 'ring') { k.torus(.36, .017, '#f6cf95', [0, .1, -.05], [1.25, .25, 0], 'glow'); k.torus(.41, .009, '#f3a9d4', [0, .1, -.05], [1.25, .25, 0], 'glow') }
  if (acc === 'rainhorn') { const c = new THREE.ConeGeometry(.036, .19, 16); k.add(c, '#fff0cc', [0, .42, .08], [.3, 0, 0]); for (let i = 0; i < 3; i++) k.torus(.031 - i * .008, .0065, ['#f4a3bb', '#f6d680', '#a5d5ec'][i], [0, .375 + i * .044, .066 + i * .014], [Math.PI / 2 + .3, 0, 0], 'matte') }
  const leg = new Kit(), lc = '#f4bd9b'; leg.add(new THREE.CapsuleGeometry(.082, .13, 8, 20), lc, [0, -.09, 0]); leg.add(new THREE.SphereGeometry(1, 18, 12), '#e39f82', [0, -.195, .012], [0, 0, 0], [.090, .052, .098])
  return cache[sp.id] = { head: k.geo(), open: open.geo(), shut: shut.geo(), body: b.geo(), leg: leg.geo() }
}
const meshes = (geo) => { const g = new THREE.Group(); for (const [k, v] of Object.entries(geo)) { const m = new THREE.Mesh(v, MATS[k]); m.castShadow = true; m.receiveShadow = true; g.add(m) } return g }

export class SheepRig {
  constructor(id) {
    BODY ||= cloudGeo(24, 24, .115, 9); TUFT ||= cloudGeo(15, 16, .13, 4)
    const sp = this.sp = BY[id], P = parts(sp); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body)
    const mesh = (g) => { const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; return m }
    this.mat = woolMat(sp); this.wool = mesh(BODY); this.body.add(this.wool)
    this.head = new THREE.Group(); this.head.add(meshes(P.head)); if (Object.keys(P.body).length) this.head.add(meshes(P.body)); this.eyes = meshes(P.open); this.lids = meshes(P.shut); this.lids.visible = false; this.head.add(this.eyes, this.lids); this.body.add(this.head)
    this.tuft = mesh(TUFT); this.tuft.scale.set(.305, .235, .300); this.tuft.position.set(0, .118, -.088); this.head.add(this.tuft)
    this.tail = mesh(TUFT); this.body.add(this.tail)
    this.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const l = meshes(P.leg); l.position.set(x * .19, .25, z * .21); l.userData = { x, z }; this.root.add(l); return l })
    if (sp.acc === 'bee') this.wings = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(.24, 18, 10), new THREE.MeshLambertMaterial({ color: '#f6f3ea', transparent: true, opacity: .85 })); m.scale.set(1, .10, .66); m.userData.s = s; this.body.add(m); return m })
    if (sp.acc === 'cloud') { this.cloud = new THREE.Group(); const cm = woolMat({ c: ['#e6ebf6', '#a9b6d4'] }); for (const [x, y, z, q] of [[0, 0, 0, .19], [.2, -.03, .03, .14], [-.2, -.03, 0, .15]]) { const m = new THREE.Mesh(TUFT, cm); m.position.set(x, y, z); m.scale.set(q * 1.2, q * .85, q * 1.1); m.castShadow = true; this.cloud.add(m) } this.body.add(this.cloud) }
    this.set(1)
  }
  dye(hex) { const u = this.mat.userData.u; u.uDyeAmt.value = hex ? 1 : 0; if (hex) u.uDye.value.set(hex) }
  /** wool: 0 shorn .. 1 fluffy .. 1.6 great big cloud */
  set(w) {
    const e = clamp(w / 1.6) ** .85; this.w = w; this.rx = lerp(.30, .74, e); this.ry = lerp(.27, .68, e); this.rz = lerp(.40, .90, e)
    const y = this.cy = .20 + this.ry * .86; this.wool.position.y = y; this.wool.scale.set(this.rx, this.ry, this.rz).multiplyScalar(1.08)
    this.headPos = [y + this.ry * .22 + .05, this.rz * .80 + .135]; this.tail.scale.setScalar(.10 + e * .045); this.tail.position.set(0, y + this.ry * .12, -this.rz * 1.03)
    this.wings?.forEach(m => m.position.set(m.userData.s * (this.rx * .72 + .13), y + this.ry * .78, -.05)); if (this.cloud) this.cloud.position.set(0, y + this.ry + .55, 0); this.radius = Math.max(this.rx, this.rz)
  }
  /** s: { squash, graze, look, sleep, air, lamb, ... } all 0..1 unless noted */
  pose(s, t) {
    const q = s.squash || 0, z = s.sleep || 0, breathe = Math.sin(t * (z > .5 ? 1.3 : 2.1) + s.seed) * .012; this.body.scale.set(1 + q * .45 - breathe * .4, 1 - q + breathe, 1 + q * .45 - breathe * .4); this.body.position.y = -z * .15
    this.head.scale.setScalar(1 + (s.lamb || 0) * .38)
    this.head.position.set(0, lerp(lerp(this.headPos[0], .27, s.graze), this.headPos[0] - .13, z), this.headPos[1] + s.graze * .06); this.head.rotation.set(s.graze * .8 + z * .28 + Math.sin(t * 1.5 + s.seed) * .025 + (s.graze > .8 ? Math.sin(t * 8) * .06 : 0), (s.look || 0) * (1 - z), Math.sin(t * .8 + s.seed) * .04 + (s.tilt || 0) + z * .12)
    const blink = z > .4 || ((t + s.seed * 7) % 4.3) < .13 || s.happy; this.eyes.visible = !blink; this.lids.visible = blink
    this.body.rotation.z = Math.sin(t * 1.1 + s.seed) * .012
    for (const l of this.legs) { const d = l.userData, k = s.air || 0; l.rotation.x = k * d.z * -.7; l.position.y = .25 + k * .03 - z * .16; l.visible = z < .8 }
    this.mat.userData.u.uJig.value = s.jig || 0; this.wings?.forEach(m => { m.rotation.z = m.userData.s * (.45 + Math.sin(t * (z > .5 ? 2 : 34)) * .3) }); if (this.cloud) this.cloud.rotation.y = Math.sin(t * .4) * .2
  }
  dispose() { this.mat.dispose() }
}
