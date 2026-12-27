// Lean picture pipeline, tuned for laptop GPUs:
// multisampled scene (compact HDR) -> half-res contact shading -> small bloom pyramid -> filmic grade -> edge smoothing + sharpen
import * as THREE from 'three'

const VS = 'out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'
const pass = (uniforms, fs) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: 'in vec3 position;' + VS, fragmentShader: 'precision highp float; precision highp sampler2D; in vec2 v; out vec4 o;\n' + fs })
const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o })
// 32-bit HDR: half the memory traffic of 16-bit float, which is what integrated GPUs run out of first
const HDR = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type }
const hdr = (w, h, o = {}) => { const t = target(w, h, { ...HDR, ...o }); t.texture.internalFormat = 'R11F_G11F_B10F'; return t }

export function makePost(renderer, scene, camera, { samples = 4, ao = true } = {}) {
  const S = new THREE.Scene(), C = new THREE.Camera(), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false; S.add(quad)
  const draw = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(S, C) }
  const T = {}, px = { value: new THREE.Vector2() }, half = { value: new THREE.Vector2() }

  const lin = pass({ tD: { value: null }, uZ: { value: new THREE.Vector2() } }, `uniform sampler2D tD; uniform vec2 uZ; void main(){ float d=textureLod(tD,v,0.).r; o=vec4(min(uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x)),60.)); }`)
  const aoMat = pass({ tD: { value: null }, uP: { value: new THREE.Vector4() }, uZ: { value: new THREE.Vector2() }, uPx: half }, /* glsl */`
    uniform sampler2D tD; uniform vec4 uP; uniform vec2 uZ,uPx;
    float lz(vec2 u){ return textureLod(tD,u,0.).r; }
    vec3 pos(vec2 u,float z){ return vec3((u*2.-1.)*uP.xy*z,z); }
    void main(){ float z=lz(v); if(z>26.||z<.75){ o=vec4(1.,min(z,60.)/60.,0.,1.); return; }
      vec3 p=pos(v,z); vec2 e=uPx; float zl=lz(v-vec2(e.x,0.)),zr=lz(v+vec2(e.x,0.)),zd=lz(v-vec2(0.,e.y)),zu=lz(v+vec2(0.,e.y));
      vec3 dx=abs(zl-z)<abs(zr-z)?p-pos(v-vec2(e.x,0.),zl):pos(v+vec2(e.x,0.),zr)-p, dy=abs(zd-z)<abs(zu-z)?p-pos(v-vec2(0.,e.y),zd):pos(v+vec2(0.,e.y),zu)-p;
      vec3 n=normalize(cross(dy,dx)); if(n.z>0.) n=-n;
      float R=.55, sr=min(R/(z*uP.y)*.5,.16); float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, oc=0.;
      for(int i=0;i<8;i++){ float k=(float(i)+.5)/8.; float t=a+float(i)*2.3999632; vec2 u=v+vec2(cos(t)*uP.y/uP.x,sin(t))*sr*k; float s=lz(u); vec3 d=pos(u,s)-p; float l=dot(d,d); float r=max(0.,dot(d,n)-.012*z*.35-.01); oc+=r*r/(l+.004)*smoothstep(R*R,R*R*.12,l); }
      o=vec4(clamp(1.-oc/8.*3.4,0.,1.)*1.,min(z,60.)/60.,0.,1.); }`)
  const blurMat = pass({ tA: { value: null }, uD: { value: new THREE.Vector2() } }, /* glsl */`uniform sampler2D tA; uniform vec2 uD;
    void main(){ vec2 c=textureLod(tA,v,0.).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=textureLod(tA,v+uD*float(i),0.).rg; float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.g-c.g)*60./(.12+c.g*2.4)); s+=q.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`)
  const down = pass({ t: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } }, /* glsl */`uniform sampler2D t; uniform vec2 uPx; uniform float uCut; vec3 g(vec2 q){ return min(textureLod(t,q,0.).rgb,vec3(24.)); }
    void main(){ vec3 c=g(v)*4.+g(v+uPx*vec2(1.,1.))+g(v+uPx*vec2(-1.,1.))+g(v+uPx*vec2(1.,-1.))+g(v-uPx); c/=8.; if(uCut>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-uCut)/max(l,.001); } o=vec4(c,1.); }`)
  const up = pass({ t: { value: null }, b: { value: null }, uPx: { value: new THREE.Vector2() } }, /* glsl */`uniform sampler2D t,b; uniform vec2 uPx;
    void main(){ vec3 c=vec3(0.); c+=textureLod(t,v+uPx*vec2(-2.,0.),0.).rgb+textureLod(t,v+uPx*vec2(2.,0.),0.).rgb+textureLod(t,v+uPx*vec2(0.,2.),0.).rgb+textureLod(t,v+uPx*vec2(0.,-2.),0.).rgb; c+=2.*(textureLod(t,v+uPx,0.).rgb+textureLod(t,v-uPx,0.).rgb+textureLod(t,v+uPx*vec2(1.,-1.),0.).rgb+textureLod(t,v+uPx*vec2(-1.,1.),0.).rgb); o=vec4(c/12.*.85+textureLod(b,v,0.).rgb,1.); }`)
  const grade = pass({ tC: { value: null }, tA: { value: null }, tB: { value: null }, uExp: { value: 1 }, uSat: { value: 1.08 }, uBlur: { value: 0 }, uAspect: { value: 1.7 }, uBloom: { value: .1 }, uAO: { value: 1 } }, /* glsl */`
    uniform sampler2D tC,tA,tB; uniform float uExp,uSat,uBlur,uAspect,uBloom,uAO;
    vec3 tm(vec3 x){ const float a=2.35,b=.10,c=2.05,d=.55,e=.16; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
    void main(){ vec3 c; if(uBlur>.001){ vec3 s=vec3(0.); for(int i=0;i<32;i++){ float a=float(i)*2.3999632, r=sqrt(float(i)+.5)/5.66*uBlur*.012; s+=textureLod(tC,v+vec2(cos(a),sin(a)*uAspect)*r,0.).rgb; } c=s/32.; } else c=textureLod(tC,v,0.).rgb;
      if(uAO>0.){ float a=textureLod(tA,v,0.).r; c*=mix(vec3(1.),mix(vec3(.10,.13,.24),vec3(1.),a),uAO); }   // shade leans cool, never black
      c+=textureLod(tB,v,0.).rgb*uBloom; c=tm(c*uExp); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat),0.);
      vec2 q=(v-.5)*vec2(1.05,1.); c*=1.-dot(q,q)*.20;
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); o=vec4(c,1.); }`)
  // short-range FXAA, then contrast-aware sharpening so a scaled-down picture still looks crisp
  const fin = pass({ t: { value: null }, uPx: px, uSharp: { value: .35 } }, /* glsl */`uniform sampler2D t; uniform vec2 uPx; uniform float uSharp; vec3 g(vec2 q){ return textureLod(t,q,0.).rgb; } float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
    void main(){ vec3 m=g(v), N=g(v+vec2(0.,uPx.y)),Sx=g(v-vec2(0.,uPx.y)),E=g(v+vec2(uPx.x,0.)),W=g(v-vec2(uPx.x,0.)); float lm=L(m),ln=L(N),ls=L(Sx),le=L(E),lw=L(W); float mn=min(lm,min(min(ln,ls),min(le,lw))),mx=max(lm,max(max(ln,ls),max(le,lw))),r=mx-mn; vec3 c=m;
      if(r>max(.045,mx*.11)){ float nw=L(g(v+uPx*vec2(-1.,1.))),ne=L(g(v+uPx)),sw=L(g(v-uPx)),se=L(g(v+uPx*vec2(1.,-1.))); vec2 d=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se))); float rd=max((nw+ne+sw+se)*.03,.0078); d=clamp(d/(min(abs(d.x),abs(d.y))+rd),-6.,6.)*uPx;
        vec3 a=.5*(g(v+d*(1./3.-.5))+g(v+d*(2./3.-.5))), b=a*.5+.25*(g(v-d*.5)+g(v+d*.5)); float lb=L(b); c=lb<mn||lb>mx?a:b; }
      else { vec3 lo=min(m,min(min(N,Sx),min(E,W))),hi=max(m,max(max(N,Sx),max(E,W))); vec3 w=sqrt(clamp(min(lo,1.-hi)/max(hi,vec3(.001)),0.,1.))*(-.2*uSharp); c=clamp((m+(N+Sx+E+W)*w)/(1.+4.*w),0.,1.); }
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(c,1.); }`)

  const api = { ao, samples, grade, bloom: { strength: .1 }, fin,
    setSize(w, h, pr) {
      const W = Math.floor(w * pr), H = Math.floor(h * pr); for (const k in T) T[k].forEach ? T[k].forEach(t => t.dispose()) : (T[k].depthTexture?.dispose(), T[k].dispose())
      const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); T.main = hdr(W, H, { samples: api.samples, depthBuffer: true, depthTexture: depth }); T.ldr = target(W, H)
      const r8 = { format: THREE.RGFormat }; T.z = target(W / 2, H / 2, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); T.a = target(W / 2, H / 2, r8); T.b = target(W / 2, H / 2, r8); T.d = []; T.u = []; for (let i = 1; i <= 5; i++) { T.d.push(hdr(W >> i, H >> i)); T.u.push(hdr(W >> i, H >> i)) }
      px.value.set(1 / W, 1 / H); half.value.set(2 / W, 2 / H); grade.uniforms.uAspect.value = w / h },
    render() {
      renderer.setRenderTarget(T.main); renderer.clear(); renderer.render(scene, camera)
      if (api.ao) { const u = aoMat.uniforms, t = Math.tan(camera.fov * Math.PI / 360) / camera.zoom; lin.uniforms.tD.value = T.main.depthTexture; lin.uniforms.uZ.value.set(camera.near, camera.far); draw(lin, T.z); u.tD.value = T.z.texture; u.uP.value.set(t * camera.aspect, t, 0, 0); u.uZ.value.set(camera.near, camera.far); draw(aoMat, T.a); blurMat.uniforms.tA.value = T.a.texture; blurMat.uniforms.uD.value.set(half.value.x, 0); draw(blurMat, T.b); blurMat.uniforms.tA.value = T.b.texture; blurMat.uniforms.uD.value.set(0, half.value.y); draw(blurMat, T.a) }
      let src = T.main.texture, w = px.value.x, h = px.value.y; T.d.forEach((d, i) => { down.uniforms.t.value = src; down.uniforms.uPx.value.set(w, h); down.uniforms.uCut.value = i ? 0 : 1.05; draw(down, d); src = d.texture; w = 1 / d.width; h = 1 / d.height })
      for (let i = 3; i >= 0; i--) { const s = i === 3 ? T.d[4] : T.u[i + 1]; up.uniforms.t.value = s.texture; up.uniforms.b.value = T.d[i].texture; up.uniforms.uPx.value.set(.5 / T.d[i].width, .5 / T.d[i].height); draw(up, T.u[i]) }
      const g = grade.uniforms; g.tC.value = T.main.texture; g.tA.value = T.a.texture; g.tB.value = T.u[0].texture; g.uBloom.value = api.bloom.strength; g.uAO.value = api.ao ? .85 : 0; draw(grade, T.ldr); fin.uniforms.t.value = T.ldr.texture; draw(fin, null)} }
  return api
}
