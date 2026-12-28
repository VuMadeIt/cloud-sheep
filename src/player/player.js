// First-person walking on a ball: position is a unit direction, heading is a tangent carried along as you move
import * as THREE from 'three'
import { V3, clamp, damp, lerp } from '../core/util.js'
import { R, WATER, REGIONS, standHeight, heightAt, bridgeAt, bridgeHeight, resolve, offset } from '../world/terrain.js'

const q = new THREE.Quaternion(), ax = new V3(), mv = new V3(), side = new V3(), m = new THREE.Matrix4(), look = new V3(), d0 = new V3()
export class Player {
  constructor(cam, sky) { this.cam = cam; this.sky = sky; this.d = offset(REGIONS[0].d, -1.1, 3.4); this.f = new V3(.1, 0, -1); this.pitch = -.12; this.h = 0; this.vy = 0; this.gh = standHeight(this.d); this.v = new V3(); this.speed = 0; this.bob = 0; this.keys = {}; this.boots = 0; this.land = 0; this.fov = 0; this.wade = 0; this.under = false; this.fixF(); sky.rot.setFromUnitVectors(new V3(0, 1, 0), this.d) }
  fixF() { this.f.addScaledVector(this.d, -this.f.dot(this.d)).normalize() }
  look(dx, dy) { this.f.applyAxisAngle(this.d, -dx); this.fixF(); this.pitch = clamp(this.pitch - dy, -1.25, 1.35) }
  get pos() { return this.d.clone().multiplyScalar(R + this.gh + this.h) }
  update(dt, on) {
    const k = this.keys, F = on ? (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) : 0, S = on ? (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) : 0
    const run = on && (k.ShiftLeft || k.ShiftRight), max = (run ? 6.0 : 3.7) * (1 + this.boots * .10) * (1 - .45 * this.wade) * (1 - (this.slow || 0))
    side.crossVectors(this.f, this.d); mv.set(0, 0, 0).addScaledVector(this.f, F).addScaledVector(side, S); if (mv.lengthSq()) mv.normalize().multiplyScalar(max)
    this.v.lerp(mv, 1 - Math.exp(-(this.h > .02 ? 3 : 10) * dt)); this.v.addScaledVector(this.d, -this.v.dot(this.d))
    d0.copy(this.d); this.d.addScaledVector(this.v, dt / R).normalize(); this.d.under = this.under; resolve(this.d, .34, 'wade'); { const b = bridgeAt(this.d); if (!b) this.under = false; else if (!this.under && this.gh < bridgeHeight(b.b, b.u) - .7) { if (bridgeHeight(b.b, b.u) > .62) this.under = true; else { this.d.copy(d0); this.v.set(0, 0, 0) } } }
    const moved = d0.distanceTo(this.d) * R; this.speed = damp(this.speed, dt > 0 ? moved / dt : 0, 12, dt)
    if (moved > 1e-7) { q.setFromUnitVectors(d0, this.d); this.f.applyQuaternion(q); this.v.applyQuaternion(q); this.sky.carry(q); this.fixF() }
    if (on && k.Space && this.h <= .001) { this.vy = 4.1; this.h = .002; this.jumped = true }
    const bed = heightAt(this.d), solid = this.under ? bed : standHeight(this.d), gh = Math.max(solid, WATER - .72); this.wade = this.h > .3 ? 0 : clamp((WATER - gh) / .72); if (this.h > 0) { this.h += this.gh - gh; this.gh = gh; this.vy -= 11.5 * dt; this.h += this.vy * dt; if (this.h <= 0) { this.land = Math.min(.16, -this.vy * .03); this.h = 0; this.vy = 0; this.landed = true } } else this.gh = damp(this.gh, gh, 16, dt)
    this.land = damp(this.land, 0, 8, dt); const st = this.h > 0 ? 0 : this.speed; const pb = this.bob; this.bob += dt * st * 1.55; this.step = Math.floor(pb / Math.PI) !== Math.floor(this.bob / Math.PI) && st > .8
    const sway = clamp(st / 4), y = 1.62 + Math.abs(Math.sin(this.bob)) * .035 * sway - this.land, c = this.cam
    c.position.copy(this.d).multiplyScalar(R + this.gh + this.h + y).addScaledVector(side, Math.cos(this.bob) * .018 * sway)
    look.copy(this.f).multiplyScalar(Math.cos(this.pitch)).addScaledVector(this.d, Math.sin(this.pitch)); ax.copy(this.d).multiplyScalar(Math.cos(this.pitch)).addScaledVector(this.f, -Math.sin(this.pitch))
    m.lookAt(ZERO, look, ax); c.quaternion.setFromRotationMatrix(m); this.dir = look
    this.fov = damp(this.fov, run && this.speed > 4 ? 6 : 0, 6, dt); const w = 68 + this.fov; if (Math.abs(c.fov - w) > .02) { c.fov = w; c.updateProjectionMatrix() } c.updateMatrixWorld()
  }
}
const ZERO = new V3()
