// Sky dome with real ray-marched clouds. The march is baked once per time of day into a cube map
// (a slice per frame), so at run time the sky costs one texture lookup.
import * as THREE from 'three'
import { V3, lerp, rng, U, clamp } from '../core/util.js'

const C = (h) => new THREE.Color(h)
// everything that changes between Morning / Golden Hour / Night
export const PHASES = {
  morning: { label: 'Morning', sun: [-0.44, 0.66, 0.60], sunCol: C('#fff1d6'), sunI: 3.45, sky: C('#a9d4ff'), ground: C('#a3a56e'), hemiI: .80,
    zenith: C('#1866b6'), mid: C('#3a9ade'), horizon: C('#a9d6ee'), lit: C('#f7fafd'), shade: C('#7e9ac2'), night: 0, env: 0.66, exposure: 1.0, bloom: 0.10 },
  golden: { label: 'Golden Hour', sun: [0.80, 0.36, 0.30], sunCol: C('#ffb163'), sunI: 3.9, sky: C('#e7b7c6'), ground: C('#a58448'), hemiI: 0.95,
    zenith: C('#2f63b4'), mid: C('#d98f86'), horizon: C('#ffb566'), lit: C('#ffc98f'), shade: C('#84619c'), night: 0.12, env: 0.7, exposure: 1.0, bloom: 0.22 },
  night: { label: 'Night', sun: [-0.42, 0.72, 0.38], sunCol: C('#a9c2ff'), sunI: 1.15, sky: C('#4a63b8'), ground: C('#27406a'), hemiI: 0.85,
    zenith: C('#0a1440'), mid: C('#1b2f74'), horizon: C('#44569e'), lit: C('#8798d6'), shade: C('#2c3a78'), night: 1, env: 0.35, exposure: 1.15, bloom: 0.38 },
}
for (const p of Object.values(PHASES)) p.sunV = new V3(...p.sun).normalize()

function noiseTexture(N = 64) {
  const r = rng(77), data = new Uint8Array(N ** 3 * 2)
  const worley = (f) => { const pts = new Float32Array(f ** 3 * 3).map(() => r()); return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = (((i + a + f) % f) * f * f + ((j + b + f) % f) * f + (k + c + f) % f) * 3, dx = i + a + pts[q] - x, dy = j + b + pts[q + 1] - y, dz = k + c + pts[q + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d } return 1 - Math.min(1, Math.sqrt(m)) } }
  const value = (f) => { const v = new Float32Array(f ** 3).map(() => r()), s = (t) => t * t * (3 - 2 * t), at = (i, j, k) => v[(i % f) * f * f + (j % f) * f + k % f]
    return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = s(x - i), w = s(y - j), t = s(z - k)
      return lerp(lerp(lerp(at(i, j, k), at(i + 1, j, k), u), lerp(at(i, j + 1, k), at(i + 1, j + 1, k), u), w), lerp(lerp(at(i, j, k + 1), at(i + 1, j, k + 1), u), lerp(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), w), t) } }
  const w = [worley(4), worley(8), worley(16)], v = [value(3), value(6), value(12)]
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N
    data[o++] = 255 * (v[0](a, b, c) * .55 + v[1](a, b, c) * .3 + v[2](a, b, c) * .15)
    data[o++] = 255 * (w[0](a, b, c) * .6 + w[1](a, b, c) * .27 + w[2](a, b, c) * .13)
  }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

export class Sky {
  constructor(renderer, scene, size = 1024) {
    this.r = renderer; this.scene = scene; this.size = size
    this.rot = new THREE.Quaternion()        // sky frame -> world; it follows the player around the planet
    this.phase = 'morning'; this.t = 1
    this.now = clonePhase(PHASES.morning); this.from = clonePhase(PHASES.morning)
    this.cubes = {}; this.queue = []
    this.noise = noiseTexture()
    this.bakeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uN: { value: this.noise }, uSun: { value: new V3() }, uFace: { value: 0 }, uRes: { value: size } },
      vertexShader: 'out vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`precision highp float; precision highp sampler3D; in vec2 v; out vec4 o; uniform sampler3D uN; uniform vec3 uSun; uniform int uFace;
        vec3 faceDir(int f, vec2 c){ if(f==0) return vec3(1.,-c.y,-c.x); if(f==1) return vec3(-1.,-c.y,c.x); if(f==2) return vec3(c.x,1.,c.y); if(f==3) return vec3(c.x,-1.,-c.y); if(f==4) return vec3(c.x,-c.y,1.); return vec3(-c.x,-c.y,-1.); }
        #define N3(q) textureLod(uN,q,0.)
        float dens(vec3 p, bool fine){
          float r=length(p); vec3 d=p/r; float el=d.y;
          // more, taller cloud toward the horizon, broken puffs overhead
          float band=exp(-pow((el-.10)/.30,2.));
          float cov=N3(p*.66+vec3(.13,.4,.7)).r*.6+N3(p*vec3(1.6,1.3,1.6)+.31).r*.4;
          float hgt=(r-1.)/.55; float prof=smoothstep(0.,.25,hgt)*smoothstep(1.,.45,hgt);
          float b=(cov-mix(.60,.545,band))*7.*prof-(1.-prof)*.5;
          if(b<-.55) return 0.;
          float w=N3(p*1.7).g; b+=(w-.56)*1.25;
          if(fine){ float w2=N3(p*3.7+.2).g; b+=(w2-.52)*.55; float w3=N3(p*9.5).g; b+=(w3-.5)*.24; }
          return clamp(b*4.5,0.,1.); }
        void main(){ vec3 d=normalize(faceDir(uFace,v)); float T=1.,L=0.,A=0.; const int N=56; float dt=.55/float(N);
          float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
          for(int i=0;i<N;i++){ vec3 p=d*(1.+dt*(float(i)+j)); float q=dens(p,true); if(q>.004){
              float od=0.; for(int k=1;k<=6;k++){ float s=.012*float(k)*float(k)*.55+.01; od+=dens(p+uSun*s,k<3)*(.011*float(k)+.006); }
              float sun=exp(-od*22.)*.75+exp(-od*4.5)*.25; float amb=.55+.45*clamp(dot(normalize(p),uSun)*.5+.5,0.,1.);
              float a=1.-exp(-q*dt*120.); L+=T*a*sun; A+=T*a*amb*(1.-q*.25); T*=1.-a; if(T<.015) break; } }
          float al=1.-T; o=vec4(al>0.?L/al:0.,al>0.?A/al:0.,smoothstep(.02,.95,al),1.); }`,
    })
    this.bakeScene = new THREE.Scene(); this.bakeCam = new THREE.Camera()
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    const q = new THREE.Mesh(tri, this.bakeMat); q.frustumCulled = false; this.bakeScene.add(q)

    const u = this.uniforms = { uN: { value: this.noise }, uA: { value: null }, uB: { value: null }, uMix: { value: 1 }, uInv: { value: new THREE.Matrix3() }, uSun: { value: new V3() }, zenith: { value: C(0) }, mid: { value: C(0) }, horizon: { value: C(0) }, lit: { value: C(0) }, shade: { value: C(0) }, sunCol: { value: C(0) }, uNight: U.uNight, uTime: U.uTime, uDrift: { value: 0 } }
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: u, toneMapped: false,
      vertexShader: 'varying vec3 v; void main(){ v=(modelMatrix*vec4(position,0.)).xyz; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*v,1.)).xyww; }',
      fragmentShader: /* glsl */`varying vec3 v; uniform samplerCube uA,uB; uniform highp sampler3D uN; uniform mat3 uInv; uniform float uMix,uNight,uTime,uDrift; uniform vec3 uSun,zenith,mid,horizon,lit,shade,sunCol;
        float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){ vec3 d=normalize(uInv*normalize(v)); float y=d.y;
          vec3 c=mix(horizon,mid,smoothstep(-.05,.30,y)); c=mix(c,zenith,smoothstep(.22,.95,y)); c=mix(c,mix(horizon,mid,.35),smoothstep(.0,-.6,y));
          float s=max(dot(d,uSun),0.); c+=sunCol*(pow(s,6.)*.10+pow(s,60.)*.22)*(1.-uNight*.6);
          // stars, only where it is dark
          if(uNight>.05){ vec3 g=d*150.; vec3 i=floor(g); float k=h(i); vec3 f=fract(g)-.5-(vec3(h(i+3.),h(i+5.),h(i+9.))-.5)*.5; float tw=.6+.4*sin(uTime*(1.+k*3.)+k*60.); c+=step(.955,k)*smoothstep(.10+.16*h(i+1.),.0,length(f))*tw*uNight*uNight*vec3(1.5,1.6,2.); }
          float disc=smoothstep(.99965,.99985,s)*(1.-uNight)+smoothstep(.9988,.9991,s)*uNight*.75; c+=sunCol*disc*mix(9.,1.5,uNight);
          float a=uDrift; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 q=d; q.xz=R*q.xz; q.x=-q.x; q.x=-q.x;
          vec4 k=mix(textureLod(uA,q,0.),textureLod(uB,q,0.),uMix);
          if(k.b>.004&&k.b<.998){ float w=textureLod(uN,q*5.5,0.).g*.6+textureLod(uN,q*14.,0.).g*.4; k.b=clamp(k.b+(w-.5)*1.5*k.b*(1.-k.b)*2.4,0.,1.); k.b=smoothstep(.06,.94,k.b); }
          { float w=textureLod(uN,q*7.,0.).g; k.r=clamp(k.r+(w-.5)*.09*k.b,0.,1.); }
          vec3 cl=mix(shade,lit,clamp(k.r*1.15+(k.g-.72)*.5,0.,1.)); cl+=sunCol*pow(s,7.)*.30*(1.-k.b*.6)*(1.-uNight*.7);
          float haze=smoothstep(.16,-.10,y)*.38; cl=mix(cl,horizon,haze);
          c=mix(c,cl,k.b); gl_FragColor=vec4(c,1.); }` })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 0.5
    scene.add(this.dome)

    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0004; s.normalBias = 0.035; s.radius = 2.6
    const S = 19; Object.assign(s.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 90 })
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.sun, this.sun.target, this.hemi)
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envs = {}
  }
  target() { const t = new THREE.WebGLCubeRenderTarget(this.size, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, type: THREE.UnsignedByteType }); return t }
  bakeFace(name, f) {
    const c = this.cubes[name] ||= { rt: this.target(), done: 0 }
    this.bakeMat.uniforms.uSun.value.copy(PHASES[name].sunV); this.bakeMat.uniforms.uFace.value = f
    const old = this.r.getRenderTarget(); this.r.setRenderTarget(c.rt, f); this.r.render(this.bakeScene, this.bakeCam); this.r.setRenderTarget(old); c.done++
  }
  bakeNow(name) { for (let f = 0; f < 6; f++) this.bakeFace(name, f) }
  prebake() { for (const n of Object.keys(PHASES)) if (!this.cubes[n]) for (let f = 0; f < 6; f++) this.queue.push([n, f]) }
  /** soft reflections for shiny paint: a tiny blurred copy of the sky per phase */
  envFor(name) {
    if (this.envs[name]) return this.envs[name]
    const p = PHASES[name], s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { k: { value: this.cubes[name].rt.texture }, a: { value: p.zenith }, b: { value: p.horizon }, md: { value: p.mid }, g: { value: p.ground }, s: { value: p.sunV }, c: { value: p.sunCol }, lit: { value: p.lit }, shade: { value: p.shade } },
      vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 v; uniform samplerCube k; uniform vec3 a,b,md,g,s,c,lit,shade; void main(){ vec3 d=normalize(v); vec3 q=mix(b,md,smoothstep(-.05,.3,d.y)); q=mix(q,a,smoothstep(.22,.95,d.y)); vec4 t=textureLod(k,d,0.); q=mix(q,mix(shade,lit,clamp(t.r*1.15+(t.g-.72)*.5,0.,1.))*1.1,t.b); q=mix(g*.40,q,smoothstep(-.10,.02,d.y)); q+=c*pow(max(dot(d,s),0.),220.)*22.; gl_FragColor=vec4(q,1.); }' })
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), m)); return this.envs[name] = this.pmrem.fromScene(s, 0.008).texture
  }
  set(name, instant = false) {
    if (!this.cubes[name]) { this.bakeNow(name); this.queue = this.queue.filter(q => q[0] !== name) }
    while (this.cubes[name].done < 6) { const i = this.queue.findIndex(q => q[0] === name); this.bakeFace(...this.queue.splice(i, 1)[0]) }
    this.uniforms.uA.value = this.uniforms.uB.value || this.cubes[name].rt.texture; this.uniforms.uB.value = this.cubes[name].rt.texture
    this.from = clonePhase(this.now); this.phase = name; this.t = instant ? 1 : 0
    this.scene.environment = this.envFor(name)
    if (instant) this.now = clonePhase(PHASES[name])
  }
  /** whole-planet shadows for the title view, tight ones for play */
  shadows(wide, res) { this.wide = wide; const S = wide ? 50 : 17, c = this.sun.shadow.camera; Object.assign(c, { left: -S, right: S, top: S, bottom: -S, far: wide ? 220 : 90 }); c.updateProjectionMatrix(); if (res && res !== this.sun.shadow.mapSize.x) { this.sun.shadow.mapSize.set(res, res); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null } }
  /** turn the sky with the player so up is always up */
  carry(q) { this.rot.premultiply(q).normalize() }
  update(dt, playerPos) {
    if (this.queue.length) this.bakeFace(...this.queue.shift())
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / 3.5); const k = this.t * this.t * (3 - 2 * this.t), a = this.from, b = PHASES[this.phase], n = this.now
      for (const c of ['sunCol', 'sky', 'ground', 'zenith', 'mid', 'horizon', 'lit', 'shade']) n[c].lerpColors(a[c], b[c], k)
      for (const c of ['sunI', 'hemiI', 'night', 'env', 'exposure', 'bloom']) n[c] = lerp(a[c], b[c], k)
      n.sunV.copy(a.sunV).lerp(b.sunV, k).normalize() }
    const n = this.now, u = this.uniforms
    u.uMix.value = this.t; for (const c of ['zenith', 'mid', 'horizon', 'lit', 'shade', 'sunCol']) u[c].value.copy(n[c])
    u.uSun.value.copy(n.sunV); u.uDrift.value += dt * 0.0022
    u.uInv.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.rot.clone().invert()))
    const w = U.uSunDir.value.copy(n.sunV).applyQuaternion(this.rot)
    this.sun.color.copy(n.sunCol); this.sun.intensity = n.sunI; const sh = this.wide ? [ZERO, 110] : [playerPos, 45]; this.sun.target.position.copy(sh[0]); this.sun.position.copy(sh[0]).addScaledVector(w, sh[1])
    this.hemi.color.copy(n.sky); this.hemi.groundColor.copy(n.ground); this.hemi.intensity = n.hemiI; this.hemi.position.copy(playerPos).normalize()
    this.scene.environmentIntensity = n.env; this.scene.environmentRotation.setFromQuaternion(this.rot.clone())
    U.uNight.value = n.night; U.uSunCol.value.copy(n.sunCol).multiplyScalar(n.sunI / 3.2)
    this.dome.position.copy(playerPos)
  }
}
const ZERO = new V3()
const clonePhase = (p) => { const o = { ...p }; for (const k in o) if (o[k]?.isColor) o[k] = o[k].clone(); o.sunV = p.sunV.clone(); return o }
