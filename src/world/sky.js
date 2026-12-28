// A painted sky on a 24-hour clock.
// Day clouds are sculpted from round puffs and baked once as shape (normal + thickness), then lit live by
// whatever the sun is doing. As evening comes they thin out into streaky cirrus; nights are nearly clear.
import * as THREE from 'three'
import { V3, lerp, damp, rng, U, clamp, smooth } from '../core/util.js'

const C = (h) => new THREE.Color(h)
// one row per moment of the day; everything in between is blended
const KEYS = [
  { h: 0,    zenith: '#0d1535', mid: '#1b2650', horizon: '#33447a', lit: '#7382b8', shade: '#27325f', sun: '#9fb6f0', sunI: 1.05, sky: '#6277c4', ground: '#2f4f5c', hemiI: 1.15, fog: '#2c3a6b', night: 1, cu: .0, ci: .22, mist: .35, warm: 0 },
  { h: 4.6,  zenith: '#141e45', mid: '#2b3768', horizon: '#54598f', lit: '#8088bb', shade: '#303a6a', sun: '#a5b6ee', sunI: .85, sky: '#6b7cc6', ground: '#34525e', hemiI: 1.15, fog: '#41497c', night: .95, cu: .0, ci: .35, mist: .5, warm: 0 },
  { h: 6.0,  zenith: '#5d80bd', mid: '#d3a9bd', horizon: '#ffd2ab', lit: '#ffdcc4', shade: '#a48dbd', sun: '#ffc39a', sunI: 1.25, sky: '#b3a4dc', ground: '#cfa98e', hemiI: 1.45, fog: '#f0c4b3', night: .15, cu: .25, ci: .6, mist: .8, warm: .5 },
  { h: 7.6,  zenith: '#5aa0d6', mid: '#a5d2e4', horizon: '#fdeacb', lit: '#fff6e6', shade: '#b3bfe0', sun: '#ffe0b2', sunI: 2.15, sky: '#cdd6f2', ground: '#d8c793', hemiI: 1.83, fog: '#e9e6d6', night: 0, cu: .8, ci: .15, mist: .45, warm: .2 },
  { h: 11,   zenith: '#4797d3', mid: '#86c8e6', horizon: '#dcf0ea', lit: '#fffdf4', shade: '#adc2e4', sun: '#fff0d0', sunI: 2.45, sky: '#cfdcf4', ground: '#d3cd97', hemiI: 1.77, fog: '#d3e8ea', night: 0, cu: 1, ci: 0, mist: .25, warm: 0 },
  { h: 15,   zenith: '#4c98d0', mid: '#90cae2', horizon: '#eef0dc', lit: '#fffaea', shade: '#b0bfe2', sun: '#ffe9c0', sunI: 2.40, sky: '#ced8f2', ground: '#d8c98f', hemiI: 1.77, fog: '#dde8e2', night: 0, cu: 1, ci: .05, mist: .3, warm: .05 },
  { h: 17.4, zenith: '#6590cc', mid: '#e8c3a8', horizon: '#ffdc9c', lit: '#ffeabf', shade: '#bba6d0', sun: '#ffcb88', sunI: 2.45, sky: '#aea3e0', ground: '#dcb27c', hemiI: 1.77, fog: '#f6d8ab', night: 0, cu: .42, ci: .6, mist: .6, warm: .7 },
  { h: 18.8, zenith: '#5a72b8', mid: '#eba38e', horizon: '#ffc077', lit: '#ffcf98', shade: '#a57fb4', sun: '#ffab66', sunI: 2.15, sky: '#a08fd8', ground: '#cf9470', hemiI: 1.45, fog: '#f3b98f', night: .05, cu: .06, ci: 1, mist: .85, warm: 1 },
  { h: 19.9, zenith: '#33437f', mid: '#9a6ca4', horizon: '#ee9a86', lit: '#e59aa2', shade: '#5f5290', sun: '#e88f86', sunI: .75, sky: '#8a82cc', ground: '#7f6f80', hemiI: 1.35, fog: '#a97a9c', night: .45, cu: 0, ci: .85, mist: .8, warm: .6 },
  { h: 21,   zenith: '#121b42', mid: '#26346a', horizon: '#46548f', lit: '#8390c4', shade: '#2d3868', sun: '#9fb6f0', sunI: .95, sky: '#6579c6', ground: '#31515d', hemiI: 1.15, fog: '#35437a', night: 1, cu: .0, ci: .3, mist: .5, warm: 0 },
].map(k => { const o = { ...k }; for (const c of ['zenith', 'mid', 'horizon', 'lit', 'shade', 'sun', 'sky', 'ground', 'fog']) o[c] = C(k[c]); return o })
KEYS.push({ ...KEYS[0], h: 24 })
const COLS = ['zenith', 'mid', 'horizon', 'lit', 'shade', 'sun', 'sky', 'ground', 'fog'], NUMS = ['sunI', 'hemiI', 'night', 'cu', 'ci', 'mist', 'warm']
const AZ0 = 126 * Math.PI / 180

export const partOfDay = (h) => h < 5 ? 'Night' : h < 7 ? 'Dawn' : h < 11.5 ? 'Morning' : h < 13.5 ? 'Midday' : h < 17 ? 'Afternoon' : h < 19.3 ? 'Golden hour' : h < 20.7 ? 'Dusk' : 'Night'
export const clock = (h) => { const m = Math.floor(h * 6) * 10, H = Math.floor(m / 60) % 24; return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}` }

function noiseTexture(N = 48) { // R soft value noise, G round cells
  const r = rng(77), data = new Uint8Array(N ** 3 * 2)
  const worley = (f) => { const pts = new Float32Array(f ** 3 * 3).map(() => r()); return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = (((i + a + f) % f) * f * f + ((j + b + f) % f) * f + (k + c + f) % f) * 3, dx = i + a + pts[q] - x, dy = j + b + pts[q + 1] - y, dz = k + c + pts[q + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d } return 1 - Math.min(1, Math.sqrt(m)) } }
  const value = (f) => { const v = new Float32Array(f ** 3).map(() => r()), s = (t) => t * t * (3 - 2 * t), at = (i, j, k) => v[(i % f) * f * f + (j % f) * f + k % f]
    return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = s(x - i), w = s(y - j), t = s(z - k)
      return lerp(lerp(lerp(at(i, j, k), at(i + 1, j, k), u), lerp(at(i, j + 1, k), at(i + 1, j + 1, k), u), w), lerp(lerp(at(i, j, k + 1), at(i + 1, j, k + 1), u), lerp(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), w), t) } }
  const w = [worley(5), worley(10)], v = [value(4), value(8), value(16)]
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / N, b = y / N, c = z / N; data[o++] = 255 * (v[0](a, b, c) * .55 + v[1](a, b, c) * .3 + v[2](a, b, c) * .15); data[o++] = 255 * (w[0](a, b, c) * .68 + w[1](a, b, c) * .32) }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t
}

/** a flock of cumulus: flat-bottomed heaps of round puffs, big ones low on the horizon, small ones overhead */
const PUFFS = 26
function cloudField() {
  const r = rng(31), out = [], D = Math.PI / 180
  const add = (az, el, w, h) => {
    const dir = new V3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)), puffs = [], lump = r() * 9
    const top = (x) => h * Math.max(0, 1 - Math.abs(x) ** 2.4) * (.62 + .38 * Math.sin(x * 3.1 + lump) + .18 * Math.sin(x * 7 + lump * 2))
    for (let i = 0; i < PUFFS; i++) {
      const base = i < 9, x = base ? (i / 8 * 2 - 1) * .92 : (r() * 2 - 1) * .78, H = top(x), y = base ? .02 * h : (.25 + r() * .75) * H, R = (base ? .30 : lerp(.33, .17, y / h)) * h * (.8 + r() * .5) * (1 - .35 * Math.abs(x) ** 2)
      puffs.push([x * w * .5, y + R * (base ? .35 : 0), Math.max(R, h * .09), (r() - .25) * R * 1.3])
    } out.push({ dir, bound: Math.cos(Math.min(1.2, Math.hypot(w * .5, h) * 1.25)), base: 0, h, puffs })
  }
  for (let i = 0; i < 9; i++) add((i + r() * .5) / 9 * 6.2832, (-9 + r() * 5) * D, (30 + r() * 20) * D, (11 + r() * 12) * D)
  for (let i = 0; i < 7; i++) add((i + r() * .7) / 7 * 6.2832 + .3, (12 + r() * 14) * D, (17 + r() * 12) * D, (6 + r() * 5) * D)
  for (let i = 0; i < 4; i++) add((i + r() * .7) / 4 * 6.2832, (42 + r() * 16) * D, (12 + r() * 9) * D, (5 + r() * 3) * D)
  return out
}

export class Sky {
  constructor(renderer, scene, size = 1024) {
    this.r = renderer; this.scene = scene; this.rot = new THREE.Quaternion(); this.hour = 7.5; this.queue = [0, 1, 2, 3, 4, 5]
    this.now = {}; for (const c of COLS) this.now[c] = C(0); this.noise = noiseTexture()
    const F = cloudField(), n = F.length, data = new Float32Array(PUFFS * n * 4); F.forEach((c, i) => c.puffs.forEach((p, j) => data.set(p, (i * PUFFS + j) * 4)))
    const tex = new THREE.DataTexture(data, PUFFS, n, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true
    this.rt = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, type: THREE.UnsignedByteType })
    this.bakeMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uP: { value: tex }, uN: { value: this.noise }, uFace: { value: 0 }, uC: { value: F.map(c => new THREE.Vector4(c.dir.x, c.dir.y, c.dir.z, c.bound)) }, uH: { value: F.map(c => c.h) } },
      vertexShader: 'out vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`precision highp float; precision highp sampler3D; in vec2 v; out vec4 o; uniform sampler2D uP; uniform sampler3D uN; uniform int uFace; uniform vec4 uC[${n}]; uniform float uH[${n}];
        vec3 faceDir(int f, vec2 c){ if(f==0) return vec3(1.,-c.y,-c.x); if(f==1) return vec3(-1.,-c.y,c.x); if(f==2) return vec3(c.x,1.,c.y); if(f==3) return vec3(c.x,-1.,-c.y); if(f==4) return vec3(c.x,-c.y,1.); return vec3(-c.x,-c.y,-1.); }
        float cell(vec2 p,float z){ return textureLod(uN,vec3(p,z),0.).g; }
        void main(){ vec3 d=normalize(faceDir(uFace,v)); vec3 N=vec3(0.); float T=0.,A=0.,AO=1.;
          for(int c=0;c<${n};c++){ vec3 cd=uC[c].xyz; float k=dot(d,cd); if(k<uC[c].w) continue;
            vec3 rt=normalize(cross(vec3(0.,1.,0.),cd)), up=cross(cd,rt); vec2 p=vec2(dot(d,rt),dot(d,up))/k; float h=uH[c], z0=float(c)*.37;
            // small lumps ride on the big ones, like cauliflower
            vec2 q=p/h; float e=.02; float w0=cell(q*.42,z0),wx=cell((q+vec2(e,0.))*.42,z0),wy=cell((q+vec2(0.,e))*.42,z0); vec2 bump=vec2(w0-wx,w0-wy)/e; p+=(vec2(cell(q*.3+3.,z0),cell(q*.3+7.,z0+.5))-.45)*h*.10;
            float K=9./h, sw=0., mx=-9., th=0.; vec3 nn=vec3(0.);
            for(int i=0;i<${PUFFS};i++){ vec4 b=texelFetch(uP,ivec2(i,c),0); float R=b.z*(1.+(w0-.45)*.30); vec2 g=(p-b.xy)/R; float rr=dot(g,g); if(rr>=1.) continue; float s=sqrt(1.-rr), H=b.w+R*s; float w=exp(H*K*1.6)*smoothstep(1.,.75,rr); sw+=w; mx=max(mx,w); nn+=w*vec3(g,s); th=max(th,1.-rr); }
            if(sw<=0.) continue; nn/=sw; nn.xy+=bump*.16; nn=normalize(nn);
            float flat_=smoothstep(-.05*h,.10*h,p.y); th*=flat_; float ao=1.-.30*clamp(sw/mx-1.,0.,1.); ao*=mix(.62,1.,smoothstep(-.02*h,.55*h,p.y)); ao*=.82+.28*w0;
            float a=smoothstep(.0,.10,th); vec3 wn=rt*nn.x+up*nn.y-cd*nn.z; N=mix(N,wn*ao,a); T=max(T,th); }
          o=vec4(N*.5+.5,clamp(T,0.,1.)); }` })
    this.bakeScene = new THREE.Scene(); this.bakeCam = new THREE.Camera()
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(tri, this.bakeMat); q.frustumCulled = false; this.bakeScene.add(q)

    const V = () => ({ value: C(0) }), F0 = () => ({ value: 0 }), n0 = this.now
    const u = this.uniforms = { uA: { value: this.rt.texture }, uN: { value: this.noise }, uInv: { value: new THREE.Matrix3() }, uSun: { value: new V3() }, uDisc: { value: new V3() }, uMoon: { value: new V3() }, zenith: V(), mid: V(), horizon: V(), lit: V(), shade: V(), sun: V(), fog: V(), uHz: { value: .85 }, uNight: U.uNight, uTime: U.uTime, uDrift: F0(), uCu: F0(), uCi: F0(), uMist: F0(), uWarm: F0() }
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, toneMapped: false, fog: false,
      vertexShader: 'varying vec3 v; void main(){ v=(modelMatrix*vec4(position,0.)).xyz; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*v,1.)).xyww; }',
      fragmentShader: /* glsl */`varying vec3 v; uniform samplerCube uA; uniform highp sampler3D uN; uniform mat3 uInv; uniform float uHz,uNight,uTime,uDrift,uCu,uCi,uMist,uWarm; uniform vec3 uSun,uDisc,uMoon,zenith,mid,horizon,lit,shade,sun,fog;
        float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){ vec3 d=normalize(uInv*normalize(v)); float y=d.y, g_=(y+uHz)*.86; // the horizon of a small planet sits well below eye level
          float wash=(textureLod(uN,d*.9+vec3(uDrift*.2),0.).r-.5)*.10; // uneven watercolour edges between bands
          vec3 c=mix(horizon,mid,smoothstep(-.02,.34,g_+wash)); c=mix(c,zenith,smoothstep(.22,.92,g_+wash));
          float s=max(dot(d,uDisc),0.), up=smoothstep(-.12,.10,uDisc.y); c+=sun*(pow(s,5.)*.16+pow(s,32.)*.30)*(up*(1.-uNight)); c=mix(c,mix(sun,vec3(1.),.55)*1.5,smoothstep(.99885,.99925,s)*up);
          if(uNight>.05){ for(int l=0;l<2;l++){ float sc=l==0?85.:190.; vec3 g=d*sc, i=floor(g); float k=h(i+float(l)*7.); vec3 f=fract(g)-.5-(vec3(h(i+3.),h(i+5.),h(i+9.))-.5)*.6; float tw=.62+.38*sin(uTime*(.7+k*2.2)+k*90.); float on=step(l==0?.972:.955,k); float r=length(f); c+=on*(smoothstep(.13,.0,r)+.25*smoothstep(.34,.0,r))*tw*uNight*uNight*(l==0?1.25:.6)*mix(vec3(1.,.93,.78),vec3(.80,.88,1.),h(i+11.))*smoothstep(-.20,.05,y); }
            float m=dot(d,uMoon); vec3 mc=vec3(1.,.95,.82); c+=mc*(pow(max(m,0.),90.)*.22+pow(max(m,0.),900.)*.35)*uNight; float dm=smoothstep(.99872,.99898,m); vec3 a1=normalize(cross(uMoon,vec3(0.,1.,.01))),b1=cross(a1,uMoon); vec2 mp=vec2(dot(d,a1),dot(d,b1))*19.; float cr=textureLod(uN,vec3(mp*.33,.3),0.).r; c=mix(c,mc*(.92+.22*smoothstep(.35,.6,cr)),dm*uNight); }
          // cirrus: long combed streaks high up
          if(uCi>.01&&y>-.12){ vec2 p=d.xz/(y+.34); p+=vec2(uDrift*2.2,0.); vec3 w=textureLod(uN,vec3(p*.10,.2),0.).rrr; p.y+=w.x*1.1; float n=textureLod(uN,vec3(p.x*.055,p.y*.34,.5),0.).r*.62+textureLod(uN,vec3(p.x*.15,p.y*1.15,.8),0.).r*.38; float b=textureLod(uN,vec3(p*.06,.9),0.).r; float a=smoothstep(.47,.74,n)*smoothstep(.36,.60,b)*uCi*smoothstep(-.10,.16,y)*smoothstep(1.,.7,y);
            vec3 cc=mix(lit*1.10,horizon,.12)+sun*pow(s,4.)*.35; c=mix(c,cc,a*.88); }
          // cumulus: sculpted puffs, lit live
          if(uCu>.01){ float a=uDrift; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 q=d; q.xz=R*q.xz; vec3 sn=uSun; sn.xz=R*sn.xz; vec4 k=textureLod(uA,q,0.);
            float w=textureLod(uN,q*7.,0.).g; float th=(1.-uCu)*.50, t=k.a+(w-.45)*(.22+.5*(1.-uCu))*smoothstep(.0,.25,k.a)*smoothstep(.7,.1,k.a); float al=smoothstep(th+.015,th+.085+.30*th,t);
            if(al>.002){ vec3 m=k.xyz*2.-1.; float ao=clamp(length(m),.35,1.); m/=max(length(m),.001); float l=dot(m,sn)*.5+.5; l=smoothstep(.22,.80,l+(w-.45)*.10); float tone=l*mix(.55,1.,ao);
              vec3 cl=mix(shade,lit,smoothstep(.12,.86,tone)); cl=mix(cl,mix(shade,horizon,.5),(1.-smoothstep(-.22,.08,y))*.40); cl+=sun*pow(s,6.)*.45*(1.-k.a*.7)*(1.-uNight); c=mix(c,cl,al*smoothstep(.0,.45,uCu)); } }
          c=mix(c,fog,(.35+uMist)*smoothstep(.22-uHz,-.07-uHz,y)*.80);
          gl_FragColor=vec4(c,1.); }` })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = .5; scene.add(this.dome)

    this.light = new THREE.DirectionalLight(0xffffff, 2); this.light.castShadow = true; const s = this.light.shadow; s.mapSize.set(2048, 2048); s.bias = -.0004; s.normalBias = .035; s.radius = 4.5
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.light, this.light.target, this.hemi); scene.fog = new THREE.FogExp2(0xffffff, .012); this.shadows(false)
    this.setHour(7.5)
  }
  bakeNow() { while (this.queue.length) this.bakeFace(this.queue.shift()) }
  bakeFace(f) { this.bakeMat.uniforms.uFace.value = f; const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt, f); this.r.render(this.bakeScene, this.bakeCam); this.r.setRenderTarget(old) }
  /** broad moods used by spawning rules and music */
  get phase() { const h = this.hour; return h >= 17 && h < 20 ? 'golden' : h >= 20 || h < 5.5 ? 'night' : 'morning' }
  shadows(wide) { this.wide = wide; const S = wide ? 62 : 17, c = this.light.shadow.camera; Object.assign(c, { left: -S, right: S, top: S, bottom: -S, near: 1, far: wide ? 260 : 90 }); c.updateProjectionMatrix() }
  carry(q) { this.rot.premultiply(q).normalize() }
  setHour(h) {
    this.hour = h = ((h % 24) + 24) % 24; let i = 0; while (KEYS[i + 1].h <= h) i++
    const a = KEYS[i], b = KEYS[i + 1], k = (h - a.h) / (b.h - a.h), n = this.now; for (const c of COLS) n[c].lerpColors(a[c], b[c], k); for (const c of NUMS) n[c] = lerp(a[c], b[c], k)
    // the sun climbs from one side to the other; the moon takes over once it has set
    const day = (h - 5.6) / 14.2, el = Math.sin(Math.PI * clamp(day, -.1, 1.1)), az = AZ0 + (day - .5) * 2.35, dir = (e, z) => new V3(Math.cos(e) * Math.cos(z), Math.sin(e), Math.cos(e) * Math.sin(z))
    this.disc = dir((el * 62 - 5) * Math.PI / 180, az); const nt = (((h + 24 - 19.8) % 24) / 10), maz = AZ0 + (nt - .5) * 1.9, moon = dir((24 + 24 * Math.sin(Math.PI * clamp(nt))) * Math.PI / 180, maz); this.moon = moon
    const isDay = h > 5.4 && h < 20.05; n.dir = isDay ? dir(Math.max(15, el * 60) * Math.PI / 180, az) : moon
    const dip = Math.min(smooth(0, .42, Math.abs(h - 20.05)), smooth(0, .42, Math.abs(h - 5.4))); n.sunI *= .12 + .88 * dip // hand-over between sun and moon happens in the dark
  }
  update(dt, pos) {
    if (this.queue.length) this.bakeFace(this.queue.shift())
    const n = this.now, u = this.uniforms; for (const c of ['zenith', 'mid', 'horizon', 'lit', 'shade', 'sun', 'fog']) u[c].value.copy(n[c]); u.uHz.value = damp(u.uHz.value, this.wide ? .85 : .2, 2.5, dt); u.uCu.value = n.cu; u.uCi.value = n.ci; u.uMist.value = n.mist; u.uWarm.value = n.warm; u.uSun.value.copy(n.dir); u.uDisc.value.copy(this.disc); u.uMoon.value.copy(this.moon); u.uDrift.value += dt * .0028
    u.uInv.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.rot.clone().invert()))
    const w = U.uSunDir.value.copy(n.dir).applyQuaternion(this.rot), L = this.light, sh = this.wide ? [ZERO, 130] : [pos, 45]
    L.color.copy(n.sun); L.intensity = n.sunI; L.target.position.copy(sh[0]); L.position.copy(sh[0]).addScaledVector(w, sh[1])
    this.hemi.color.copy(n.sky); this.hemi.groundColor.copy(n.ground); this.hemi.intensity = n.hemiI; this.hemi.position.copy(pos).normalize()
    this.scene.fog.color.copy(n.fog); this.scene.fog.density = this.wide ? .0009 : .0105 + n.mist * .010
    U.uNight.value = n.night; U.uSunCol.value.copy(n.sun).multiplyScalar(n.sunI / 2.4); U.uSkyCol.value.copy(n.mid).lerp(n.horizon, .35); U.uRim.value.copy(n.sky).lerp(n.sun, .35).multiplyScalar(n.hemiI * .5)
    this.dome.position.copy(pos)
  }
}
const ZERO = new V3()
