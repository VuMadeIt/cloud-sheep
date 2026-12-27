// The river ribbon that loops the planet, and the bridges over it
import * as THREE from 'three'
import { patch, U, V3, GLSL_NOISE, clamp } from '../core/util.js'
import { R, WATER, terrainTex, riverPoint, riverWidth, BRIDGES, bridgeHeight, basisAt } from './terrain.js'
import { Kit } from './kit.js'

export function buildRiver() {
  const N = 420, S = 6, P = [], T = [], Nn = [], I = []; let len = 0, last = null
  for (let i = 0; i <= N; i++) {
    const phi = i / N * Math.PI * 2, c = riverPoint(phi); if (last) len += c.distanceTo(last) * R; last = c
    for (let j = 0; j <= S; j++) { const s = (j / S * 2 - 1) * (riverWidth(phi) + 0.45), d = riverPoint(phi, s); P.push(...d.clone().multiplyScalar(R + WATER).toArray()); Nn.push(...d.toArray()); T.push(len, s) }
    if (i < N) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j; I.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I)
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.13, metalness: 0, transparent: true, side: THREE.DoubleSide, envMapIntensity: 0.30 }), {
    key: 'river', uniforms: { ...U, uMap: terrainTex.map }, pars: 'attribute vec2 flow; varying vec2 vF; varying vec3 vD;', begin: 'vF=flow; vD=normalize(position);',
    fpars: `varying vec2 vF; varying vec3 vD; uniform samplerCube uMap; uniform float uTime,uNight; uniform vec3 uSunCol; ${GLSL_NOISE} vec2 wv; float foam;
      float wave(vec2 p){ return vnoise(vec3(p.x*1.3-uTime*.95,p.y*2.6,uTime*.25))*.6+vnoise(vec3(p.x*3.1-uTime*1.5,p.y*5.2,uTime*.4+9.))*.4; }`,
    color: /* glsl */`
      vec4 M=textureLod(uMap,normalize(vD),0.); float depth=clamp((${WATER.toFixed(2)}-M.r)/1.05,0.,1.);
      vec2 e=vec2(.035,0.); float w0=wave(vF); wv=vec2(wave(vF+e)-w0,wave(vF+e.yx)-w0)*2.6;
      // clear turquoise shallows over a sandy bed, deep blue-green in the middle
      vec3 bed=mix(vec3(.30,.36,.22),vec3(.10,.24,.20),vnoise(vec3(vF*3.,2.))); vec3 sh=vec3(.04,.62,.56), dp=vec3(.006,.27,.36);
      vec3 c=mix(mix(bed,sh,smoothstep(.0,.30,depth)),dp,smoothstep(.22,1.,depth)); c*=.86+.30*w0;
      // drifting light net
      vec2 cp=vF*1.9+wv*1.4; float ca=abs(vnoise(vec3(cp-vec2(uTime*.42,0.),uTime*.35))-.5)+abs(vnoise(vec3(cp*1.7+vec2(-uTime*.3,4.),uTime*.4+7.))-.5); ca=pow(1.-min(ca*2.1,1.),5.); c+=vec3(.10,.30,.25)*ca*(1.-smoothstep(.45,1.,depth))*(1.-uNight*.6);
      float ed=1.-smoothstep(.0,.13,depth), n=vnoise(vec3(vF.x*5.2-uTime*.5,vF.y*9.,uTime*.3))*.6+vnoise(vec3(vF.x*13.-uTime*.7,vF.y*20.,3.))*.4;
      foam=smoothstep(.50,.62,ed*.70+n*.40)*.9; float line=smoothstep(.035,.0,abs(depth-.17-.05*sin(uTime*.8+vF.x*1.3)-(n-.5)*.10))*.45*smoothstep(.35,.6,n); foam=max(foam,line);
      diffuseColor.rgb=mix(c,vec3(.80,.90,.90),foam); diffuseColor.a=mix(.45,.94,smoothstep(.0,.55,depth)); diffuseColor.a=max(diffuseColor.a,foam)*smoothstep(-.02,.03,depth);`,
    fnormal: 'normal=normalize(normal+vec3(wv,0.)*.75*(1.-foam));',
    end: 'float gl=smoothstep(.86,.97,vnoise(vec3(vF*vec2(10.,14.)-vec2(uTime*1.1,0.),uTime*1.5))); outgoingLight+=uSunCol*gl*.30*(1.-foam); float fr=pow(1.-max(dot(normalize(vViewPosition),normal),0.),4.); outgoingLight-=reflectedLight.indirectSpecular*(1.-.10-.24*fr); diffuseColor.a=mix(diffuseColor.a,1.,fr*.5);',
  })
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 2; m.name = 'river'; return m
}

export function buildBridges() {
  const out = new THREE.Group()
  const looks = [{ plank: '#b9773f', post: '#8c5228', rail: '#a5672f' }, { plank: '#a9a59a', post: '#8f8b81', rail: '#bdb8ab', stone: true }, { plank: '#c9965a', post: '#b8322b', rail: '#c93d33' }]
  for (const b of BRIDGES) {
    const L = looks[b.kind], k = new Kit(), side = new V3().crossVectors(b.d, b.across).normalize()
    // local frame at distance u along the crossing, following the planet's curve
    const fr = (u, y = 0) => { const a = u / R, up = b.d.clone().multiplyScalar(Math.cos(a)).addScaledVector(b.across, Math.sin(a)), z = b.across.clone().multiplyScalar(Math.cos(a)).addScaledVector(b.d, -Math.sin(a)); return new THREE.Matrix4().makeBasis(new V3().crossVectors(up, z), up, z).setPosition(up.clone().multiplyScalar(R + bridgeHeight(b, u) + y)) }
    const slope = (u) => Math.atan((bridgeHeight(b, u + .05) - bridgeHeight(b, u - .05)) / .1)
    const n = L.stone ? 13 : 19, st = b.half * 2 / n
    for (let i = 0; i < n; i++) { const u = -b.half + (i + .5) * st; k.pushM(fr(u)).push([0, -0.05, 0], [-slope(u), 0, 0]).box(b.width * 2 + .12, L.stone ? .2 : .1, st * (L.stone ? .97 : .88), L.plank, [0, L.stone ? -.05 : 0, 0], [0, (i * 7 % 5 - 2) * .008, 0], L.stone ? 'stone' : 'matte', .03, .14).pop().pop() }
    for (const s of [-1, 1]) {
      const X = s * (b.width + .03), P = [], P2 = []
      if (L.stone) { for (let i = 0; i < 15; i++) { const u = -b.half + (i + .5) * b.half * 2 / 15; k.pushM(fr(u)).push([X, .17, 0], [-slope(u), 0, 0]).box(.24, .4 + (i % 7 === 0 ? .22 : 0), b.half * 2 / 15 * .98, L.rail, [0, (i % 7 === 0 ? .1 : 0), 0], [0, 0, 0], 'stone', .06, .12).pop().pop() } }
      else for (let i = 0; i < 6; i++) { const u = -b.half + i * b.half * 2 / 5; k.pushM(fr(u)).box(.13, 1.0, .13, L.post, [X, .36, 0], [0, 0, 0], 'satin', .03, .08).ball(.095, L.rail, [X, .90, 0], 1, 'satin', 12).pop()
        P.push(new V3(X, .74, 0).applyMatrix4(fr(u)).toArray()); P2.push(new V3(X, .40, 0).applyMatrix4(fr(u)).toArray()) }
      if (!L.stone) { k.tube(P, .055, L.rail, 'satin', 30); k.tube(P2, .04, L.rail, 'satin', 30) }
      const B = []; for (let i = 0; i <= 8; i++) { const u = (i / 8 * 2 - 1) * b.half; B.push(new V3(s * b.width * .8, -.24, 0).applyMatrix4(fr(u)).toArray()) } k.tube(B, L.stone ? .16 : .1, L.post, 'matte', 24)
    }
    out.add(k.build())
  }
  return out
}
