import * as THREE from 'three'
import { standHeight, bakeTerrain, buildTerrainMesh, R, heightAt, offset } from './world/terrain.js'
import { buildGrass } from './world/grass.js'
import { Sky } from './world/sky.js'
import { makePost } from './core/post.js'
import { buildRiver, buildBridges } from './world/river.js'
import { buildFlora } from './world/flora.js'
import { buildHomestead, SPOT } from './world/homestead.js'
import { U, V3 } from './core/util.js'
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); document.body.append(renderer.domElement)
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 900)
renderer.setSize(innerWidth, innerHeight)
const t0 = performance.now()
await bakeTerrain(); console.log('bake', performance.now() - t0)
scene.add(buildTerrainMesh()); console.log('mesh', performance.now() - t0)
const grass = buildGrass(); scene.add(grass)
scene.add(buildRiver(), buildBridges()); const home = buildHomestead(); scene.add(home); const flora = buildFlora(); scene.add(flora); console.log('props', performance.now() - t0); renderer.info.autoReset = false; window.PATHS = (await import('./world/terrain.js')).PATHS
const sky = new Sky(renderer, scene, 512); sky.set('morning', true)
const post = makePost(renderer, scene, cam); post.setSize(innerWidth, innerHeight, 1)
window.shot = (x, z, yaw, pitch, eye = 1.6, phase) => {
  if (phase) sky.set(phase, true)
  const d = offset(new V3(0, 1, 0), x, z), p = d.clone().multiplyScalar(R + heightAt(d))
  const f = new V3(Math.sin(yaw), 0, Math.cos(yaw)); f.addScaledVector(d, -f.dot(d)).normalize()
  sky.rot.setFromUnitVectors(new V3(0, 1, 0), d)
  cam.position.copy(p).addScaledVector(d, eye); cam.up.copy(d); cam.lookAt(cam.position.clone().addScaledVector(f, Math.cos(pitch)).addScaledVector(d, Math.sin(pitch))); cam.updateMatrixWorld()
  U.uPlayer.value.copy(p); sky.update(0, p); grass.userData.update(cam); flora.userData.update(d); home.userData.update(.016, 1, p); renderer.info.reset()
  const t = performance.now(); post.composer.render(); renderer.getContext().finish(); return [performance.now() - t, renderer.info.render.triangles, renderer.info.render.calls]
}
window.shotAt=(d,look,eye=1.6,pitch=0,phase)=>{ if(phase) sky.set(phase,true); d=d.clone(); const p=d.clone().multiplyScalar(R+Math.max(standHeight(d),-.4)); const f=look.clone().sub(d); f.addScaledVector(d,-f.dot(d)).normalize(); sky.rot.setFromUnitVectors(new V3(0,1,0),d); cam.position.copy(p).addScaledVector(d,eye); cam.up.copy(d); cam.lookAt(cam.position.clone().addScaledVector(f,Math.cos(pitch)).addScaledVector(d,Math.sin(pitch))); cam.updateMatrixWorld(); U.uPlayer.value.copy(p); sky.update(0,p); grass.userData.update(cam); flora.userData.update(d); home.userData.update(.016,1,p); renderer.info.reset(); post.composer.render(); return renderer.info.render.triangles }
window.T = await import("./world/terrain.js"); window.SPOT=SPOT
window.ready = true
import { SheepRig } from './sheep/rig.js'
import { SPECIES } from './sheep/species.js'
import { plant } from './world/terrain.js'
{ const H = new V3(0, 1, 0); SPECIES.forEach((s, i) => { const g = new SheepRig(s.id); g.set([.0, .5, 1, 1.0, 1.6][i % 5]); g.pose({ graze: 0, seed: i, look: 0 }, 1); const d = offset(H, -13.5 + (i % 10) * 1.9 , 17.5 + Math.floor(i / 10) * 2.6); g.root.applyMatrix4(plant(d, Math.PI)); scene.add(g.root) }) }
