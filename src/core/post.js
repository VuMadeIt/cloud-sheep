// MSAA scene -> gentle bloom -> filmic grade (bright, saturated, soft vignette)
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

export function makePost(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2())
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 })
  const c = new EffectComposer(renderer, rt); c.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.12, 0.55, 1.25); c.addPass(bloom)
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uSat: { value: 1.10 }, uBlur: { value: 0 }, uAspect: { value: 1.7 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D tDiffuse; uniform float uExp,uSat,uBlur,uAspect;
      vec3 tm(vec3 x){ // filmic with a long clean mid section so greens stay juicy
        const float a=2.35,b=.10,c=2.05,d=.55,e=.16; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
      void main(){ vec3 c=texture2D(tDiffuse,v).rgb;
        if(uBlur>.001){ vec3 s=c; float w=1.; for(int i=0;i<20;i++){ float a=float(i)*2.4, r=sqrt(float(i)+.5)/4.5*uBlur*.012; s+=textureLod(tDiffuse,v+vec2(cos(a),sin(a)*uAspect)*r,0.).rgb; w+=1.; } c=s/w; }
        c=tm(c*uExp); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat),0.);
        vec2 q=(v-.5)*vec2(1.05,1.); c*=1.-dot(q,q)*.22;
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }` })
  c.addPass(grade)
  return { composer: c, bloom, grade, setSize(w, h, pr) { c.setPixelRatio(pr); c.setSize(w, h); grade.uniforms.uAspect.value = w / h } }
}
