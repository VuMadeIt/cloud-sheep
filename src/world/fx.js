// Particles and small life: wool puffs, sparkles, embers, fireflies, petals, bees, butterflies, the neighbour planet
import * as THREE from 'three'
import { V3, U, rng, clamp, lerp, damp, noise3 } from '../core/util.js'
import { R, REGIONS, terrain, heightAt, basisAt, offset, arc, standHeight, plant } from './terrain.js'
import { Kit, MATS } from './kit.js'

const KIND = { dot: 0, heart: 1, petal: 2, streak: 3, star: 4, smoke: 5, zed: 6, flake: 7, glow: 8, leaf: 9 }
export class Motes {
  constructor(max = 1400) {
    this.max = max; this.n = 0; this.i = 0; this.p = []; const g = this.g = new THREE.BufferGeometry()
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.dat = new Float32Array(max * 3)
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aD', new THREE.BufferAttribute(this.dat, 3).setUsage(THREE.DynamicDrawUsage))
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } },
      vertexShader: 'attribute vec4 aC; attribute vec3 aD; varying vec4 c; varying vec3 d; uniform float uH; void main(){ c=aC; d=aD; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(320.,aD.x*uH*projectionMatrix[1][1]/max(.05,-m.z)*.5); if(aC.a<=0.) gl_Position=vec4(2.); }',
      fragmentShader: /* glsl */`varying vec4 c; varying vec3 d; void main(){ vec2 p=gl_PointCoord*2.-1.; float s=sin(d.z),k=cos(d.z); vec2 q=mat2(k,-s,s,k)*p; float r=length(p),a=0.; vec3 col=c.rgb; int t=int(d.y+.5);
        if(t==0) a=smoothstep(1.,.75,r); else if(t==1){ q.y=-q.y; q*=1.15; q.y+=.18; float x=abs(q.x); float h=length(vec2(x-.38,q.y-.28))-.42; float b=max(x+abs(q.y-.02)*.0+(-q.y)*.78-.62,-q.y-.92); a=smoothstep(.06,-.02,min(h,max(b,q.y-.32))); col+=.25*smoothstep(.3,0.,length(q-vec2(-.35,.45))); }
        else if(t==2) a=smoothstep(1.,.85,length(q*vec2(1.7,1.)+vec2(0.,.2*q.x*q.x))); else if(t==3) a=smoothstep(.12,.03,abs(p.x))*smoothstep(1.,.2,abs(p.y))*.8;
        else if(t==4){ float x=max(0.,1.-(abs(q.x)*abs(q.y)*26.+r)); a=x*x*2.2; } else if(t==5){ a=smoothstep(1.,.1,r)*.55; } else if(t==6){ vec2 z=p; float l=min(min(abs(z.y-.6),abs(z.y+.6))+max(0.,abs(z.x)-.5),abs(z.y*.64+z.x)*.8+max(0.,abs(z.y)-.6)); a=smoothstep(.2,.08,l); }
        else if(t==7){ float an=atan(q.y,q.x); a=smoothstep(.9,.5,r+.35*abs(sin(an*3.))); } else if(t==8){ a=pow(max(0.,1.-r),2.2)*1.4; col*=1.+2.*smoothstep(.35,0.,r); } else a=smoothstep(1.,.85,length(q*vec2(2.4,1.)));
        a*=c.a; if(a<.01) discard; gl_FragColor=vec4(col,a); }` })
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8
    for (let i = 0; i < max; i++) this.p.push({ life: 0, x: new V3(), v: new V3(), c: new THREE.Color() })
  }
  /** o: { kind, size, life, color, vel, grav, drag, spin, glow, wob, fade } */
  emit(pos, o) {
    const p = this.p[this.i]; this.i = (this.i + 1) % this.max; p.x.copy(pos); p.v.copy(o.vel || ZERO); p.life = p.max = o.life || 1; p.kind = KIND[o.kind || 'dot']; p.size = o.size || .1; p.c.set(o.color || '#fff'); if (o.glow) p.c.multiplyScalar(o.glow)
    p.grav = o.grav || 0; p.drag = o.drag || 0; p.rot = Math.random() * 6; p.spin = o.spin || 0; p.wob = o.wob || 0; p.grow = o.grow || 0; p.a = o.alpha ?? 1; if (p.kind === 3 || p.kind === 6 || p.kind === 1) p.rot = 0; return p
  }
  burst(pos, n, o) { const up = pos.clone().normalize(); for (let i = 0; i < n; i++) { const v = new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar((o.spread || 2)).addScaledVector(up, o.up || 1); this.emit(pos, { ...o, vel: v, life: (o.life || 1) * (.6 + Math.random() * .6), size: (o.size || .1) * (.6 + Math.random() * .8), color: Array.isArray(o.color) ? o.color[i % o.color.length] : o.color }) } }
  update(dt) {
    const { pos, col, dat } = this
    for (let i = 0; i < this.max; i++) { const p = this.p[i]; if (p.life <= 0) { col[i * 4 + 3] = 0; continue } p.life -= dt; const k = clamp(p.life / p.max)
      _u.copy(p.x).normalize(); p.v.addScaledVector(_u, -p.grav * dt); if (p.drag) p.v.multiplyScalar(Math.exp(-p.drag * dt)); p.x.addScaledVector(p.v, dt); if (p.wob) { const t = U.uTime.value; p.x.x += Math.sin(t * 2.1 + i) * p.wob * dt; p.x.y += Math.sin(t * 1.7 + i * 2) * p.wob * dt; p.x.z += Math.cos(t * 1.9 + i * 3) * p.wob * dt } p.rot += p.spin * dt
      pos.set([p.x.x, p.x.y, p.x.z], i * 3); col.set([p.c.r, p.c.g, p.c.b, p.a * Math.min(1, k * 3) * Math.min(1, (1 - k) * 12 + .1)], i * 4); dat.set([p.size * (1 + p.grow * (1 - k)), p.kind, p.rot], i * 3) }
    for (const k of ['position', 'aC', 'aD']) this.g.attributes[k].needsUpdate = true
  }
}
const ZERO = new V3(), _u = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _v = new V3()

/** solid little tufts that fly from sheep to nozzle, or press to sky */
export class Puffs {
  constructor(max = 180) {
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); const n = 1 + noise3(_v.x * 2.3, _v.y * 2.3, _v.z * 2.3) * .55; p.setXYZ(i, _v.x * n, _v.y * n, _v.z * n) } g.computeVertexNormals()
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .9 }), max); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.l = []; this.max = max; this.mesh.count = 0
  }
  /** fly from a point to a (moving) target, then call done */
  fly(from, target, color, size = .1, T = .4, arcUp = .3, done) { if (this.l.length >= this.max) { done?.(); return } this.l.push({ from: from.clone(), target, c: new THREE.Color(color), size, t: 0, T, up: arcUp, side: new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.7), done, r: Math.random() * 6 }) }
  update(dt) {
    let n = 0; this.l = this.l.filter(p => { p.t += dt / p.T; if (p.t >= 1) { p.done?.(); return false } return true })
    for (const p of this.l) { const k = p.t * p.t * (1.6 - .6 * p.t), to = typeof p.target === 'function' ? p.target() : p.target, b = Math.sin(p.t * Math.PI); _v.lerpVectors(p.from, to, k).addScaledVector(p.side, b * .5).addScaledVector(_u.copy(p.from).normalize(), b * p.up)
      _s.setScalar(p.size * lerp(1, .35, k)); _m.compose(_v, _q.setFromAxisAngle(_u.set(.6, .5, .6).normalize(), p.r + p.t * 7), _s); this.mesh.setMatrixAt(n, _m); this.mesh.setColorAt(n, p.c); n++ }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true
  }
}

export function neighbourPlanet(sky) {
  const g = new THREE.Group(), k = new Kit(), r = rng(41), G = new THREE.SphereGeometry(16, 64, 40), p = G.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(), pink = new THREE.Color('#f08cc8'), teal = new THREE.Color('#3fcfd8')
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).normalize(); const n = noise3(_v.x * 1.5 + 4, _v.y * 1.5, _v.z * 1.5) + noise3(_v.x * 4, _v.y * 4, _v.z * 4) * .25, land = n > .0; c.copy(land ? pink : teal); if (!land) c.lerp(new THREE.Color('#a9f0ee'), clamp(.25 + n) * 1.2); _v.multiplyScalar(land ? 16.6 : 16); p.setXYZ(i, _v.x, _v.y, _v.z); a.set([c.r, c.g, c.b], i * 3) }
  G.computeVertexNormals(); G.setAttribute('color', new THREE.BufferAttribute(a, 3)); k.add(G, '#fff', undefined, undefined, 1, 'satin')
  for (let i = 0; i < 70; i++) { const y = r() * 2 - 1, t = r() * 6.28, s = Math.sqrt(1 - y * y); _v.set(s * Math.cos(t), y, s * Math.sin(t)); if (noise3(_v.x * 1.5 + 4, _v.y * 1.5, _v.z * 1.5) < .1) continue; k.ball(.8 + r() * .8, r() < .5 ? '#e777ba' : '#ffb3dc', _v.clone().multiplyScalar(17.3).toArray(), 1, 'satin', 10) }
  k.torus(25, .55, '#ffe3b8', [0, 0, 0], [1.25, .3, 0], 'satin', Math.PI * 2, 90); k.torus(27.5, .28, '#ffc6e2', [0, 0, 0], [1.25, .3, 0], 'satin', Math.PI * 2, 90)
  const m = k.build(false); m.traverse(o => { o.receiveShadow = false; o.frustumCulled = false; if (o.isMesh) { o.material = o.material.clone(); o.material.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.42;') }; o.material.customProgramCacheKey = () => 'neighbour' } }); g.add(m); const dir = new V3(.62, .50, -.60).normalize()
  g.userData.update = (dt, p) => { _v.copy(dir).applyQuaternion(sky.rot); g.position.copy(p).addScaledVector(_v, 290); m.rotation.y += dt * .02 }
  return g
}

export class Critters {
  constructor(scene, motes) {
    this.motes = motes; const r = rng(88), B = new Kit(); this.t = 0
    B.ball(.115, '#ffca2e', [0, 0, 0], [.95, .9, 1.2], 'matte', 18); for (const z of [-.05, .045]) B.add(new THREE.TorusGeometry(.098, .02, 8, 22), '#3a2a22', [0, 0, z], undefined, [1, .95, 1], 'matte'); B.ball(.03, '#3a2a22', [0, 0, -.14], [1, 1, 1.2], 'matte', 8)
    for (const s of [-1, 1]) { B.ball(.022, '#17121a', [s * .045, .02, .118], 1, 'gloss', 10); B.ball(.014, '#ff8f9c', [s * .07, -.018, .105], 1, 'matte', 8); B.tube([[s * .03, .08, .09], [s * .045, .14, .12], [s * .06, .155, .15]], .006, '#3a2a22', 'matte', 6, 5) }
    const wing = new THREE.SphereGeometry(.085, 10, 6); wing.scale(1.2, .08, .7); wing.translate(.1, 0, 0); const wm = new THREE.MeshStandardMaterial({ color: '#f0f8ff', transparent: true, opacity: .75, roughness: .2 })
    this.bees = []; for (let i = 0; i < 16; i++) { const g = B.build(); const W = [1, -1].map(s => { const w = new THREE.Mesh(wing, wm); w.scale.x = s; w.position.set(s * .03, .085, .0); g.add(w); return w }); scene.add(g)
      const reg = REGIONS[i % 6], d = offset(reg.d, (r() - .5) * 18, (r() - .5) * 18); this.bees.push({ g, W, d, home: d.clone(), to: d.clone(), h: .6, vy: 0, s: r() * 9, wait: r() * 3, f: new V3(1, 0, 0), size: .85 + r() * .7 }) }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .02, .11, 0, .10, .12, 0, .0, 0, 0, .02, .12, 0, 0, .0, 0, -.02, 0, 0, -.02, .11, 0, -.01, .07, 0, -.09], 3)); wg.computeVertexNormals()
    this.flies = []; const cols = ['#ffffff', '#ffd84d', '#8fc7ff', '#ffb0d5', '#c9a7ff']; for (let i = 0; i < 18; i++) { const g = new THREE.Group(), mt = new THREE.MeshLambertMaterial({ color: cols[i % 5], side: THREE.DoubleSide }), W = [1, -1].map(s => { const w = new THREE.Mesh(wg, mt); w.scale.x = s; g.add(w); return w }); scene.add(g); const d = offset(REGIONS[i % 6].d, (r() - .5) * 22, (r() - .5) * 22); this.flies.push({ g, W, home: d, s: r() * 99, rad: 1.5 + r() * 2.5 }) }
  }
  update(dt, player, firePos, onBee) {
    this.t += dt; const t = this.t, up = player.d
    for (const b of this.bees) { const far = b.d.dot(up) < .62; b.g.visible = !far; if (far) continue
      const near = arc(b.d, up); b.wait -= dt; if (near < 1.35 && !b.dodge) { b.dodge = 1; b.vy = 2.6; const away = b.d.clone().sub(up); b.to = offset(b.d, 0, 0).addScaledVector(away.normalize(), 2.6 / R).normalize(); b.wait = 2; onBee?.(b) } if (near > 2.4) b.dodge = 0
      else if (b.wait < 0) { b.wait = 2 + Math.random() * 4; b.to = offset(b.home, (Math.random() - .5) * 7, (Math.random() - .5) * 7) }
      _v.copy(b.to).sub(b.d); const l = _v.length() * R; if (l > .06) { b.d.addScaledVector(_v, Math.min(1, dt * (b.dodge ? 3 : .9))).normalize(); _v.normalize(); b.f.lerp(_v, 1 - Math.exp(-5 * dt)) }
      b.f.addScaledVector(b.d, -b.f.dot(b.d)).normalize(); b.vy -= 7 * dt; b.h += b.vy * dt; const base = .55 + Math.sin(t * 1.6 + b.s) * .12; if (b.h < base) { b.h = damp(b.h, base, 8, dt); b.vy = Math.max(b.vy, 0) }
      frame(b.g, b.d, b.f, R + Math.max(standHeight(b.d), -.3) + b.h, b.size); b.g.rotateZ(Math.sin(t * 3 + b.s) * .12); b.W.forEach((w, i) => w.rotation.z = (i ? -1 : 1) * (.5 + Math.sin(t * 60 + b.s) * .6)) }
    for (const f of this.flies) { const vis = f.home.dot(up) > .62 && U.uNight.value < .6; f.g.visible = vis; if (!vis) continue; const a = t * .5 + f.s, d = offset(f.home, Math.sin(a) * f.rad + Math.sin(a * 2.3) * .6, Math.cos(a * .8) * f.rad), d2 = offset(f.home, Math.sin(a + .06) * f.rad + Math.sin((a + .06) * 2.3) * .6, Math.cos((a + .06) * .8) * f.rad)
      const h = d2.sub(d); h.addScaledVector(d, -h.dot(d)).normalize(); frame(f.g, d, h, R + Math.max(heightAt(d), -.3) + .75 + Math.sin(a * 3) * .25 + Math.sin(t * 9 + f.s) * .03, 1); const w = Math.sin(t * 13 + f.s) * .95; f.W[0].rotation.z = w; f.W[1].rotation.z = -w }
    // drifting life around the player
    const M = this.motes, near = (r) => offset(up, (Math.random() - .5) * r, (Math.random() - .5) * r), P = (d, h) => d.clone().multiplyScalar(R + Math.max(heightAt(d), -.3) + h), n = U.uNight.value
    if (n > .4 && Math.random() < dt * 11 * n) { const d = near(24); if (terrain(d.x, d.y, d.z).dirt > 0) M.emit(P(d, .3 + Math.random() * 1.2), { kind: 'glow', size: .13, life: 4 + Math.random() * 3, color: '#d8ff6a', glow: 1.7, wob: .55, vel: d.clone().multiplyScalar(.06) }) }
    if (n < .5 && Math.random() < dt * 4) M.emit(P(near(22), .5 + Math.random() * 2.5), { kind: 'dot', size: .028, life: 6, color: '#fffbe0', wob: .3, vel: up.clone().multiplyScalar(.05), alpha: .8 })
    const inBl = arc(up, REGIONS[3].d); if (inBl < 17 && Math.random() < dt * 14) { const d = near(20); M.emit(P(d, 2.4 + Math.random() * 1.6), { kind: 'petal', size: .075, life: 6, color: Math.random() < .5 ? '#ffc6e0' : '#ff9ecb', spin: 2, wob: .8, grav: .06, vel: d.clone().multiplyScalar(-.42) }) }
    if (arc(up, firePos.d) < 26) { this.em = (this.em || 0) + dt * (9 + n * 12); while (this.em > 1) { this.em--; const o = offset(firePos.d, (Math.random() - .5) * .4, (Math.random() - .5) * .4); M.emit(P(o, .45), { kind: 'glow', size: .035 + Math.random() * .05, life: 1.6 + Math.random() * 2, color: Math.random() < .6 ? '#ff9a3a' : '#ffd070', glow: 2.6, wob: .75, vel: o.clone().multiplyScalar(.7 + Math.random() * .6), drag: .25 }) } if (Math.random() < dt * 4) M.emit(P(firePos.d, 1.1), { kind: 'smoke', size: .35, life: 3, color: '#cfd3dc', alpha: .22, grow: 2.5, vel: firePos.d.clone().multiplyScalar(.55), wob: .2 }) }
  }
}
const _x = new V3(), _z = new V3()
export function frame(obj, d, f, r, s = 1) { _z.copy(f).addScaledVector(d, -f.dot(d)).normalize(); _x.crossVectors(d, _z); _m.makeBasis(_x, d, _z); obj.quaternion.setFromRotationMatrix(_m); obj.position.copy(d).multiplyScalar(r); obj.scale.setScalar(s) }
