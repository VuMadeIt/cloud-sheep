import * as THREE from 'three'

// Every surface in the game shares one soft, hand-painted light response: a broad lit side, a gentle
// turn, a coloured shade side. No shiny highlights anywhere.
THREE.ShaderChunk.lights_lambert_pars_fragment = THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = smoothstep( -.12, .78, dot( geometryNormal, directLight.direction ) );')

export const V3 = THREE.Vector3
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))
export const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)]

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const P = new Uint8Array(512)
{ const r = rng(1337); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 512; i++) P[i] = p[i & 255] }
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v) }
/** Classic 3D Perlin noise, about -1..1 */
export function noise3(x, y, z) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z)
  const X = fx & 255, Y = fy & 255, Z = fz & 255
  x -= fx; y -= fy; z -= fz
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10)
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z
  const l = (a, b, t) => a + (b - a) * t
  return l(l(l(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), l(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
    l(l(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), l(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w)
}

// One 64^3 random texture stands in for all shader noise: a single lookup instead of eight hashes
const noiseTex = (() => { const N = 64, d = new Uint8Array(N ** 3 * 4), r = rng(99); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t })()
export const NOISE_U = { uVN: { value: noiseTex } }
export const GLSL_NOISE = /* glsl */`
uniform highp sampler3D uVN;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float vnoise(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uVN,(i+f+.5)*(1./64.),0.).r; }
float fbm(vec3 p){ return vnoise(p)*.5+vnoise(p*2.03+7.1)*.27+vnoise(p*4.1+3.3)*.15+vnoise(p*8.2+1.7)*.08; }
`

/**
 * Extend a built-in lit material without losing shadows/lights/fog.
 *  pars / fpars : declarations   normal : sets objectNormal   begin : sets transformed
 *  color : edits diffuseColor     end : edits outgoingLight (after lighting)
 */
export function patch(mat, o) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, NOISE_U, o.uniforms || {})
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (o.pars || ''))
    if (o.normal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.normal)
    // depth materials never run beginnormal, so both parts go in begin there
    if (o.begin) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.depth ? (o.depthPre || '') : '') + o.begin)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (o.fpars || ''))
    if (o.color) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color)
    if (o.fnormal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fnormal)
    if (o.end) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', o.end + '\n#include <opaque_fragment>')
  }
  const key = o.key || Math.random().toString(36)
  mat.customProgramCacheKey = () => key
  return mat
}

/** pull any colour into the shared storybook palette: calmer, a touch lighter, a little warm */
const _h = {}, _hc = new THREE.Color()
export function harmonize(col) {
  _hc.set(col).getHSL(_h, THREE.SRGBColorSpace); let { h, s, l } = _h
  if (s > .5 && (h < .035 || h > .965)) h = ((h + .018) % 1)          // fire-engine red -> warm coral red
  if (h > .5 && h < .62) h = lerp(h, .535, .35)                       // toy blue -> soft teal
  s = Math.min(.70, s * .84); l = l > .9 ? lerp(l, .93, .6) : lerp(l, .58, .13)
  const o = new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace); return o.lerp(_hc.set('#ffe6c2'), l > .9 ? .16 : .07)
}
/** sRGB hex as a GLSL linear colour */
export const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})` }

/** Shared uniforms every shader can read */
export const U = {
  uTime: { value: 0 }, uPlayer: { value: new V3(0, 42, 0) }, uSunDir: { value: new V3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uNight: { value: 0 }, uWind: { value: 1 }, uSkyCol: { value: new THREE.Color(.6, .8, .9) }, uRim: { value: new THREE.Color(.7, .75, .9) },
}
