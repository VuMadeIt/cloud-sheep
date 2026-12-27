// Short lawn. No per-blade data: each draw covers N tiles x M blades and the vertex shader
// works out where every blade goes from gl_InstanceID, so the whole planet can be covered for free.
import * as THREE from 'three'
import { V3, patch, U, GLSL_NOISE } from '../core/util.js'
import { R, terrainTex, FACE_GLSL, faceDir, GRASS_COLOR } from './terrain.js'

const TILES = 14, MAXT = 90
const LODS = [ // blades per tile, vertical segments, distance range
  { n: 13500, seg: 4, near: 0, far: 9 },
  { n: 5200, seg: 2, near: 9, far: 20 },
  { n: 1700, seg: 1, near: 20, far: 40 },
]
export const HEIGHT = 0.17

export function buildGrass(quality = 1) {
  const tiles = [], c = new V3()
  for (let f = 0; f < 6; f++) for (let j = 0; j < TILES; j++) for (let i = 0; i < TILES; i++) {
    const w = (t) => Math.tan((t / TILES * 2 - 1) * Math.PI / 4)
    tiles.push({ f, i, j, c: faceDir(f, w(i + .5), w(j + .5), c).clone().multiplyScalar(R + 0.8) })
  }
  const group = new THREE.Group(); group.name = 'grass'
  const lods = LODS.map((L, li) => {
    const n = Math.round(L.n * quality), g = new THREE.InstancedBufferGeometry(), v = [], idx = []
    for (let s = 0; s <= L.seg; s++) { const y = s / L.seg; if (s === L.seg) v.push(0, 1, 0); else v.push(-1, y, 0, 1, y, 0) }
    for (let s = 0; s < L.seg - 1; s++) { const a = s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    idx.push(L.seg * 2 - 2, L.seg * 2 - 1, L.seg * 2)
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(v.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx)
    const uTiles = { value: [...Array(MAXT)].map(() => new V3()) }
    const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
      key: 'grass' + li, uniforms: { ...U, uMap: terrainTex.map, uGraze: terrainTex.graze, uTiles, uFull: { value: LODS[0].n * quality } },
      pars: /* glsl */`uniform vec3 uTiles[${MAXT}]; uniform samplerCube uMap,uGraze; uniform float uTime,uWind,uFull; uniform vec3 uPlayer;
        varying vec3 vCol; varying float vY; ${GLSL_NOISE} ${FACE_GLSL} ${GRASS_COLOR} vec3 gP,gN;
        float dens(float d){ return d<5.?1.:d<20.?mix(1.,.36,smoothstep(5.,19.,d)):mix(.36,.08,smoothstep(19.,38.,d)); }`,
      normal: /* glsl */`{
        int t=gl_InstanceID/${n}, b=gl_InstanceID-t*${n}; vec3 T=uTiles[t]; float fb=float(b);
        float s0=T.x*961.+T.y*31.+T.z;
        vec2 r=fract(vec2(.5+fb*.7548776662,.5+fb*.5698402910)+vec2(h11(s0+.3),h11(s0+7.7)));
        vec4 h=vec4(h11(fb*1.31+s0),h11(fb*2.17+s0+3.),h11(fb*.73+s0+9.),h11(fb*3.7+s0+5.));
        r+=(h.xy-.5)*.012;
        vec2 cc=tan(((T.yz+r)/${TILES}.*2.-1.)*.7853981634);
        vec3 D=faceDir(int(T.x),cc); vec4 M=textureLod(uMap,D,0.); float gz=textureLod(uGraze,D,0.).r;
        vec3 root=D*(${R}.+M.r-.015); float dist=distance(root,cameraPosition);
        float rank=fb/uFull, dn=dens(dist);
        float keep=smoothstep(dn,dn*.86,rank);
        float edge=(vnoise(D*210.)-.5)*.22;
        keep*=smoothstep(.0,.12,M.g+edge)*smoothstep(.28,.55,M.b);
        float clump=vnoise(D*34.);
        float H=${HEIGHT}*(.62+.55*h.z)*(.72+.62*clump)*mix(.26,1.,gz)*keep*(1.+.35*smoothstep(12.,34.,dist));
        float W=.0098*(.75+.5*h.w)*inversesqrt(max(dn,.05))*keep;
        // blades lie in combed drifts that curl slowly across the hills
        vec3 e1=normalize(cross(D,vec3(.21,.13,.97))), e2=cross(D,e1); float an=vnoise(D*11.)*9.5+vnoise(D*31.+5.)*2.6+(h.x-.5)*2.5; vec3 fwd=e1*cos(an)+e2*sin(an); vec3 side=cross(fwd,D);
        float y=position.y;
        // wind: slow travelling gusts plus a little flutter
        float gust=vnoise(D*9.+vec3(uTime*.35,0.,uTime*.22)); float fl=sin(uTime*2.6+h.x*6.28+dot(D,vec3(90.,70.,110.)))*.5;
        float lean=(.35+.55*h.y)+ (gust*1.1+fl*.18)*uWind*.75;
        vec3 wdir=normalize(cross(D,vec3(.3,.2,.9)));
        vec3 bend=(fwd*(.62+.55*h.y)+wdir*(gust*.9+fl*.22)*uWind)*y*y*H;
        vec3 away=root-uPlayer; float pr=length(away); bend+=(away/max(pr,.01))*smoothstep(.6,.05,pr)*H*y*.7;
        gP=root+side*position.x*W*(1.-y*y*.8)+bend+D*(H*y*(1.-.18*lean*y));
        gN=normalize(D+side*position.x*.16-fwd*.30*y+fwd*.10);
        objectNormal=gN; vY=y;
        vec3 gt=grassTone(D,gz);
        float far=smoothstep(6.,26.,dist); vCol=mix(gt*mix(.34,.70,far),gt*1.22+vec3(.070,.078,.022),pow(y,1.25))*(.90+.2*h.w)*(.86+gust*.30*uWind);
      }`,
      begin: 'transformed=gP;',
      fpars: 'varying vec3 vCol; varying float vY; uniform vec3 uSunCol,uSunDir;',
      color: 'diffuseColor.rgb=vCol;', fnormal: 'normal=normalize(vNormal);',
      // light glowing through the tips
      end: '{ vec3 sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz), vv=normalize(vViewPosition); float back=pow(max(dot(vv,-sv),0.),4.); float sh=pow(max(dot(reflect(-sv,normal),vv),0.),14.); outgoingLight+=uSunCol*vY*vY*(vCol*(.05+back*.45)+vec3(.10,.12,.05)*sh*.35); }',
    })
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = .1 + li * .02; group.add(m)
    return { m, g, n, uTiles, L }
  })
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(new V3(), 4.1), up = new V3()
  group.userData.update = (cam) => {
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    up.copy(cam.position).normalize(); const count = [0, 0, 0], pickd = []
    const horizon = Math.acos(Math.min(1, R / cam.position.length())) + 0.34 // hills can peek over
    for (const t of tiles) {
      const d = t.c.distanceTo(cam.position); if (d > 36) continue
      if (Math.acos(Math.min(1, t.c.dot(up) / (R + 0.8))) > horizon) continue
      sph.center.copy(t.c); if (!fr.intersectsSphere(sph)) continue
      t.dist = d; pickd.push(t)
    }
    pickd.sort((a, b) => a.dist - b.dist) // near tiles first hide what is behind them
    for (const t of pickd) { const li = t.dist < 9 ? 0 : t.dist < 20 ? 1 : 2, k = count[li]; if (k < MAXT) { lods[li].uTiles.value[k].set(t.f, t.i, t.j); count[li]++ } }
    lods.forEach((l, i) => { l.g.instanceCount = count[i] * l.n; l.m.visible = count[i] > 0 })
  }
  return group
}
