// One chunky sheep: puffy wool ball (grows and shrinks), stubby legs, friendly face, species accessories
import * as THREE from 'three'
import { V3, rng, patch, U, GLSL_NOISE, lerp, clamp } from '../core/util.js'
import { Kit, MATS } from '../world/kit.js'
import { BY } from './species.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function woolGeo(detail) {
  const g0 = new THREE.IcosahedronGeometry(1, detail); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0, 1e-4)
  const pts = []; const N = 62, r = rng(9); for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, a = i * 2.39996 + r() * .5, s = Math.sqrt(1 - y * y); pts.push(new V3(Math.cos(a) * s, y, Math.sin(a) * s)) }
  const p = g.attributes.position, v = new V3(), puff = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let m = 9; for (const q of pts) { const d = v.distanceTo(q); if (d < m) m = d } const h = Math.sqrt(Math.max(0, 1 - (m / .34) ** 2)); puff[i] = h; v.multiplyScalar(.86 + h * .15); p.setXYZ(i, v.x, v.y, v.z) }
  g.setAttribute('puff', new THREE.BufferAttribute(puff, 1)); g.computeVertexNormals(); return g
}
let G0, G1, G2 // G2: fewer fuzz layers, for sheep a few steps away
const SHELLS = 11
function geos() {
  if (G0) return; G0 = woolGeo(20); const fuzz = (det, n) => { const s = woolGeo(det), g = new THREE.InstancedBufferGeometry(); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); g.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => (i + 1) / n), 1)); g.instanceCount = n; return g }
  G1 = fuzz(12, SHELLS); G2 = fuzz(11, 8)
}
const PATTERN = /* glsl */`
  vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
  vec3 woolColor(vec3 p, float puff){
    vec3 n=normalize(p); float deep=1.-puff; vec3 c;
    if(uPat<.5) c=mix(uC1,uC2,deep*.75+.25*smoothstep(.2,-1.,n.y));
    else if(uPat<1.5) c=mix(uC2,uC1,smoothstep(-.55,.6,n.y+(vnoise(n*4.)-.5)*.5));
    else if(uPat<2.5) c=mix(uC1,uC2,smoothstep(.42,.52,abs(fract(n.z*1.45+.1+(vnoise(n*5.)-.5)*.12)-.5)*2.));
    else if(uPat<3.5){ c=mix(uC1,uC2,deep*.6+.3*smoothstep(.3,-.8,n.y)); float s=smoothstep(.95,.99,puff); c=mix(c,vec3(1.,.86,.42),s); }
    else if(uPat<4.5) c=mix(uC1,uC2,smoothstep(.50,.56,vnoise(n*1.9+2.3)*.8+vnoise(n*5.)*.2));
    else if(uPat<5.5){ float h=clamp(n.z*.52+.5+(vnoise(n*3.)-.5)*.10,0.,1.)*.83; c=mix(hue(h),vec3(1.),.42); }
    else if(uPat<6.5) c=mix(uC2,uC1,smoothstep(.40,.72,vnoise(n*2.6+uTime*.03)*.65+puff*.25));
    else if(uPat<7.5){ float w=vnoise(vec3(n.x*1.7,n.y*.8,n.z*1.7)+uTime*.12); c=mix(uC1,uC2,smoothstep(.3,.7,w)); c=mix(c,vec3(1.,.55,.85),smoothstep(.66,.85,w)*.7); }
    else { float s=smoothstep(.60,.66,vnoise(n*6.5)); c=mix(uC1,uC2,max(s*.9,deep*.35)); }
    c=mix(c,uDye,uDyeAmt*.88); return c; }`
function woolMat(sp, shell) {
  const c = sp.c.map(x => new THREE.Color(x)), u = { uC1: { value: c[0] }, uC2: { value: c[1] }, uPat: { value: sp.pat || 0 }, uGlow: { value: sp.glow || 0 }, uDye: { value: new THREE.Color() }, uDyeAmt: { value: 0 }, uFuzz: { value: .1 }, uJig: { value: 0 }, uTime: U.uTime, uNight: U.uNight, uSunCol: U.uSunCol }
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .8, alphaToCoverage: shell }), {
    key: shell ? 'fuzz' : 'wool', uniforms: u,
    pars: `attribute float puff; ${shell ? 'attribute float shell; varying float vS;' : ''} uniform float uFuzz,uJig,uTime; varying float vP; varying vec3 vO;`,
    begin: `vP=puff; vO=position; transformed*=1.+uJig*.035*sin(uTime*16.+position.x*4.+position.y*7.); ${shell ? 'vS=shell; transformed+=objectNormal*shell*uFuzz; transformed.y-=shell*shell*uFuzz*.25;' : ''}`,
    fpars: `varying float vP; varying vec3 vO; ${shell ? 'varying float vS;' : ''} uniform vec3 uC1,uC2,uDye,uSunCol; uniform float uPat,uGlow,uDyeAmt,uTime,uNight; ${GLSL_NOISE} ${PATTERN} vec3 wc;`,
    color: `${shell ? 'vec3 cq=vO+vec3(sin(vO.y*31.+vO.z*17.),sin(vO.z*29.+vO.x*19.),sin(vO.x*33.+vO.y*15.))*.018*vS; float hs=vnoise(cq*64.)*.58+vnoise(cq*128.)*.42; float cv=smoothstep(-.045,.045,hs-(.26+vS*.44)); if(cv<.12) discard; diffuseColor.a=cv;' : ''}
      wc=woolColor(vO,vP); float ao=mix(.60,1.,smoothstep(.0,.75,vP)); ao*=mix(.74,1.,smoothstep(-1.,.1,normalize(vO).y)); ao*=.86+.10*vnoise(vO*26.)+.14*vnoise(vO*70.); diffuseColor.rgb=wc*ao*${shell ? '(.70+.13*vS)' : '.72'};`,
    end: `{ float f=1.-abs(dot(normalize(vViewPosition),normal)); outgoingLight+=wc*(pow(f,2.5)*.10*(uSunCol+.12)+.03*uSunCol); outgoingLight+=wc*uGlow*(.12+uNight*.55);
      if(uPat>5.5&&uPat<6.5){ vec3 g=vO*15.; vec3 i=floor(g); float k=h31(i); float s=step(.86,k)*smoothstep(.34,.0,length(fract(g)-.5)); outgoingLight+=s*(.6+.6*sin(uTime*2.+k*60.))*vec3(1.2,1.15,1.5)*(.8+uNight); } }`,
  }); m.userData.u = u; return m
}

const cache = {}
function parts(sp) {
  if (cache[sp.id]) return cache[sp.id]
  const F = sp.face, light = new THREE.Color(F).getHSL({}).l > .55, k = new Kit()
  k.ball(.235, F, [0, 0, 0], [.92, 1.0, 1.12], 'matte', 26); k.ball(.165, F, [0, -.085, .15], [1, .82, .9], 'matte', 22)
  for (const s of [-1, 1]) {
    k.ball(.062, light ? '#2a1f28' : '#fbf7f2', [s * .118, .035, .205], [.86, 1.18, .55], 'gloss', 16); k.ball(.045, '#16121a', [s * .120, .033, .228], [.86, 1.18, .5], 'gloss', 14); k.ball(.016, '#ffffff', [s * .112 + .012, .062, .250], 1, 'glow', 8); k.ball(.008, '#ffffff', [s * .125 - .008, .018, .252], 1, 'glow', 6)
    k.ball(.045, '#ff8f9c', [s * .17, -.065, .175], [1, .62, .4], 'matte', 12)
    const e = new THREE.SphereGeometry(.12, 16, 10); e.scale(1.25, .32, .62); e.translate(s * .13, 0, 0); k.add(e, F, [s * .19, .07, -.02], [0, s * -.15, s * -.38]); const e2 = new THREE.SphereGeometry(.08, 12, 8); e2.scale(1.25, .26, .55); e2.translate(s * .13, .016, .022); k.add(e2, '#f7a9ae', [s * .19, .075, 0], [.2, s * -.15, s * -.38])
  }
  k.ball(.026, light ? '#d9757f' : '#e8a7a5', [0, -.055, .305], [1.35, .8, .6], 'satin', 12); k.tube([[-.035, -.115, .283], [0, -.128, .291], [.035, -.115, .283]], .0065, light ? '#7a4a52' : '#1e171c', 'satin', 8, 5)
  const b = new Kit(), acc = sp.acc
  if (acc === 'horns') for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 4.6; p.push([s * (.17 + i * .006), .13 + Math.sin(a) * .105, -.05 - Math.cos(a) * .105]) } k.tube(p, .04, '#f0dfb8', 'satin', 26, 9) }
  if (acc === 'bell') { b.torus(.17, .022, '#c93d5a', [0, -.17, -.02], [1.35, 0, 0], 'satin'); k.lathe([[0, .09], [.03, .085], [.045, .03], [.065, 0], [0, 0]], '#ffcf3a', [0, -.29, .17], undefined, 1, 'metal', 18) }
  if (acc === 'leaf') { k.cyl(.012, .015, .1, '#7a4b28', [0, .43, 0], [0, 0, .15], 'matte', 7); const l = new THREE.SphereGeometry(.1, 12, 8); l.scale(1.2, .16, .6); l.translate(.1, 0, 0); k.add(l, '#58b83a', [0, .46, 0], [0, .4, .35], 1, 'satin') }
  if (acc === 'clover') { k.cyl(.012, .012, .16, '#3f9a35', [0, .42, 0], [0, 0, 0], 'matte', 7); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; for (const o of [-.35, .35]) k.ball(.052, '#48c23c', [Math.cos(a + o) * .08, .51, Math.sin(a + o) * .08], [1, .4, 1], 'satin', 10) } }
  if (acc === 'strawberry') { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, l = new THREE.ConeGeometry(.045, .2, 5); l.translate(0, .1, 0); k.add(l, '#46b03a', [0, .39, 0], [Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25], [1, 1, 1], 'satin') } k.tube([[0, .38, 0], [.01, .47, 0], [.05, .52, 0]], .014, '#6fc04a', 'matte', 8, 6) }
  if (acc === 'bee') for (const s of [-1, 1]) { k.tube([[s * .07, .32, .05], [s * .11, .46, .08], [s * .17, .53, .13]], .012, '#2e2018', 'satin', 10, 6); k.ball(.035, '#2e2018', [s * .17, .54, .13], 1, 'gloss', 10) }
  if (acc === 'sun') for (let i = 0; i < 9; i++) { const a = -.35 + i / 8 * (Math.PI + .7), l = new THREE.ConeGeometry(.036, .14, 6); k.add(l, i % 2 ? '#ffd23a' : '#ff9d2a', [Math.cos(a) * .36, .06 + Math.sin(a) * .36, -.1], [0, 0, a - Math.PI / 2], 1, 'glow') }
  if (acc === 'ice') for (const [x, h, z, t] of [[0, .24, 0, 0], [-.1, .17, .02, .35], [.1, .18, -.01, -.35], [.03, .13, .08, -.1]]) k.add(new THREE.ConeGeometry(.04, h, 6), '#c9f0ff', [x, .37 + h * .4, z], [0, 0, t], 1, 'gloss')
  if (acc === 'bolt') { const s = new THREE.Shape([[0, .2], [.09, .2], [.05, .08], [.11, .08], [-.02, -.12], [.015, .03], [-.05, .03]].map(p => new THREE.Vector2(...p))); k.add(new THREE.ExtrudeGeometry(s, { depth: .04, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), '#ffd92a', [-.02, .46, -.02], undefined, 1, 'glow') }
  if (acc === 'blossom') for (let q = 0; q < 6; q++) { const A = q / 6 * 6.283, x = Math.cos(A) * .2, z = Math.sin(A) * .17 - .02; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.ball(.032, q % 2 ? '#ffc1dc' : '#fff', [x + Math.cos(a) * .036, .315, z + Math.sin(a) * .036], [1, .5, 1], 'satin', 8) } k.ball(.02, '#ffcf3a', [x, .333, z], 1, 'satin', 8) }
  const star = (r, d) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, q = i % 2 ? r * .48 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: r * .12, bevelThickness: r * .12, bevelSegments: 3 }) }
  if (acc === 'star') { k.tube([[0, .34, 0], [.02, .46, .02], [0, .53, .06]], .011, '#8f8ae0', 'satin', 8, 6); k.add(star(.075, .02), '#ffe36a', [0, .59, .05], undefined, 1, 'glow') }
  if (acc === 'crown') { k.torus(.15, .02, '#fff0c0', [0, .33, -.02], [Math.PI / 2, 0, 0], 'metal'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.add(new THREE.OctahedronGeometry(.04), ['#7cf5cf', '#b69aff', '#ff9ad8'][i % 3], [Math.cos(a) * .15, .39, -.02 + Math.sin(a) * .15], undefined, [.8, 1.6, .8], 'glow') } }
  if (acc === 'ring') { k.torus(.34, .022, '#ffc37a', [0, .1, -.05], [1.25, .25, 0], 'glow'); k.torus(.40, .012, '#ff8ad0', [0, .1, -.05], [1.25, .25, 0], 'glow') }
  if (acc === 'rainhorn') { k.add(new THREE.ConeGeometry(.045, .24, 14), '#fff2c0', [0, .46, .09], [.3, 0, 0], 1, 'metal'); for (let i = 0; i < 3; i++) k.torus(.038 - i * .010, .008, ['#ff7aa8', '#ffd23a', '#6fd0ff'][i], [0, .40 + i * .055, .072 + i * .017], [Math.PI / 2 + .3, 0, 0], 'gloss') }
  const leg = new Kit(), lc = new THREE.Color(F).multiplyScalar(light ? .93 : 1.05); leg.add(new THREE.CapsuleGeometry(.068, .17, 4, 12), lc, [0, -.12, 0]); leg.cyl(.074, .082, .07, light ? '#6a5560' : '#241d22', [0, -.235, .006], [0, 0, 0], 'satin', 14)
  return cache[sp.id] = { head: k.geo(), body: b.geo(), leg: leg.geo() }
}
const meshes = (geo) => { const g = new THREE.Group(); for (const [k, v] of Object.entries(geo)) { const m = new THREE.Mesh(v, MATS[k]); m.castShadow = true; m.receiveShadow = true; g.add(m) } return g }

export class SheepRig {
  constructor(id, fuzz = true) {
    geos(); const sp = this.sp = BY[id], P = parts(sp); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body)
    this.mat = woolMat(sp, false); this.wool = new THREE.Mesh(G0, this.mat); this.wool.castShadow = true; this.wool.receiveShadow = true; this.body.add(this.wool)
    if (fuzz) { this.fmat = woolMat(sp, true); this.fuzz = new THREE.Mesh(G1, this.fmat); this.fuzz.frustumCulled = false; this.fuzz.receiveShadow = true; this.wool.add(this.fuzz) }
    this.head = new THREE.Group(); this.head.add(meshes(P.head)); if (Object.keys(P.body).length) this.head.add(meshes(P.body)); this.body.add(this.head)
    // a curl of wool between the ears
    this.tuft = new THREE.Mesh(G0, this.mat); this.tuft.scale.set(.17, .125, .16); this.tuft.position.set(0, .235, -.005); this.tuft.castShadow = true; this.head.add(this.tuft)
    this.tail = new THREE.Mesh(G0, this.mat); this.tail.castShadow = true; this.body.add(this.tail)
    this.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const l = meshes(P.leg); l.position.set(x * .19, .3, z * .22); l.userData = { x, z }; this.root.add(l); return l })
    if (sp.acc === 'bee') { this.wings = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 8), new THREE.MeshStandardMaterial({ color: '#eaf6ff', transparent: true, opacity: .72, roughness: .15 })); m.scale.set(1.1, .06, .62); m.userData.s = s; this.body.add(m); return m }) }
    if (sp.acc === 'cloud') { const k = new Kit(); for (const [x, y, z, q] of [[0, 0, 0, .2], [.2, -.03, .03, .15], [-.2, -.03, 0, .16], [.08, .06, -.1, .15], [-.08, .05, .1, .15]]) k.ball(q, '#cfd8ea', [x, y, z], [1, .8, 1], 'matte', 14); this.cloud = k.build(); this.body.add(this.cloud) }
    this.set(1)
  }
  far(v) { if (this.fuzz) this.fuzz.geometry = v ? G2 : G1 }
  dye(hex) { for (const m of [this.mat, this.fmat]) if (m) { m.userData.u.uDyeAmt.value = hex ? 1 : 0; if (hex) m.userData.u.uDye.value.set(hex) } }
  /** wool: 0 shorn .. 1 fluffy .. 1.6 rolling cotton ball */
  set(w) {
    const t = clamp(w / 1.6), e = t ** .8; this.w = w; this.rx = lerp(.31, 1.02, e); this.ry = lerp(.29, .98, e); this.rz = lerp(.40, 1.06, e)
    const y = this.cy = Math.max(.27 + this.ry * .62, this.ry * .94); this.wool.position.y = y; this.wool.scale.set(this.rx, this.ry, this.rz).multiplyScalar(1.04)
    if (this.fuzz) for (const u of [this.fmat.userData.u]) u.uFuzz.value = lerp(.05, .085, e) / 1
    this.headPos = [y + this.ry * .30 + .06, this.rz * .86 + .11]; this.head.position.set(0, this.headPos[0], this.headPos[1])
    this.tail.scale.setScalar(.11 + e * .05); this.tail.position.set(0, y + this.ry * .15, -this.rz * .98)
    this.wings?.forEach(m => m.position.set(m.userData.s * (this.rx * .75 + .15), y + this.ry * .72, -.05)); if (this.cloud) this.cloud.position.set(0, y + this.ry + .62, 0)
    this.radius = Math.max(this.rx, this.rz) * .92
  }
  /** s: { hop 0..1 squash, walk phase, graze 0..1, look yaw, jig } */
  pose(s, t) {
    const q = s.squash || 0; this.body.scale.set(1 + q * .5, 1 - q, 1 + q * .5)
    this.head.position.set(0, lerp(this.headPos[0], .30, s.graze), this.headPos[1] + s.graze * .08); this.head.rotation.set(s.graze * .75 + Math.sin(t * 1.7 + s.seed) * .03 + (s.graze > .8 ? Math.sin(t * 9) * .07 : 0), s.look || 0, Math.sin(t * .8 + s.seed) * .05 + (s.tilt || 0))
    this.body.rotation.z = Math.sin(t * 1.1 + s.seed) * .015; this.wool.rotation.x = s.roll || 0
    for (const l of this.legs) { const d = l.userData, k = s.air || 0; l.rotation.x = k * d.z * -.75 + (s.walk ? Math.sin(s.walk * 6.283 + (d.x * d.z > 0 ? 0 : Math.PI)) * .5 * (1 - k) : 0); l.position.y = .3 + k * .03; l.visible = this.cy - this.ry < .22 || this.w < 1.15 }
    for (const m of [this.mat, this.fmat]) if (m) m.userData.u.uJig.value = s.jig || 0
    this.wings?.forEach(m => { m.rotation.z = m.userData.s * (.45 + Math.sin(t * 38) * .35) }); if (this.cloud) this.cloud.rotation.y = t * .15
  }
  dispose() { this.mat.dispose(); this.fmat?.dispose() }
}
