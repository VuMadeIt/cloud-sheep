// Music: Towball's Crossing (CC BY). Everything else is synthesised here: wind, chimes, river, fire, baas, tools.
const LIST = { morning: ['morning-7am', 'morning-8am', 'morning-9am', 'morning-11am'], golden: ['golden-5pm', 'golden-6pm', 'golden-7pm'], night: ['night-9pm', 'night-11pm', 'night-1am'] }
export class Sound {
  constructor() { this.vol = { music: .55, sfx: .8 }; this.idx = {}; this.on = false }
  start() {
    if (this.on) { this.c.resume(); return } this.on = true
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = this.vol.sfx; const lim = c.createDynamicsCompressor(); this.out.connect(lim); lim.connect(c.destination)
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = w * .35 + b * 3 }
    const rv = this.rev = c.createConvolver(), ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2 } rv.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; rv.connect(rg); rg.connect(this.out)
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.loopStart = Math.random(); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const a = c.createGain(); a.gain.value = g; s.connect(fl); fl.connect(a); a.connect(this.out); s.start(0, Math.random() * 2); return { fl, a } }
    this.wind = loop('bandpass', 420, .7, .05); this.wind2 = loop('bandpass', 900, 1.6, .012); this.river = loop('bandpass', 1250, .6, 0); this.river2 = loop('lowpass', 380, .5, 0); this.fire = loop('highpass', 1900, .4, 0); this.vacN = loop('bandpass', 1500, .8, 0); this.pour = loop('bandpass', 2300, .5, 0); this.pour2 = loop('bandpass', 900, .8, 0); this.wheel = loop('lowpass', 240, .8, 0); this.cric = 1
    const o = this.vacO = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 92; const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 520; this.vacG = c.createGain(); this.vacG.gain.value = 0; o.connect(of); of.connect(this.vacG); this.vacG.connect(this.out); o.start()
    this.tw = 0; this.tc = 2; this.tb = 4; this.play('main-theme')
  }
  music(phase) { if (this.phase === phase) return; const was = this.phase; this.phase = phase; if (this.on && was) this.next() }
  next() { const l = LIST[this.phase || 'morning'], i = this.idx[this.phase] = ((this.idx[this.phase] ?? Math.floor(Math.random() * l.length)) + 1) % l.length; this.play(l[i]) }
  play(name) {
    const a = new Audio(`${import.meta.env.BASE_URL}audio/${name}.mp3`); a.volume = 0; a.preload = 'auto'; const old = this.cur; this.cur = a; a.play().catch(() => {}); a.onended = () => { if (this.cur === a) setTimeout(() => this.cur === a && this.next(), 5000) }
    const T = 2600, t0 = performance.now(), from = old?.volume || 0, step = () => { const k = Math.min(1, (performance.now() - t0) / T); if (this.cur === a) a.volume = k * this.vol.music; if (old) old.volume = Math.max(0, from * (1 - k)); if (k < 1) setTimeout(step, 50); else old?.pause() }; step()
  }
  setVol(k, v) { this.vol[k] = v; if (!this.on) return; if (k === 'music') this.cur.volume = v; else this.out.gain.setTargetAtTime(v, this.c.currentTime, .05) }
  update(dt, e) { // e: { river:0..1, fire:0..1, vac:-1..1, height, night }
    if (!this.on) return; const t = this.c.currentTime, s = (p, v, k = .2) => p.setTargetAtTime(v, t, k)
    this.tw += dt; const g = .5 + .5 * Math.sin(this.tw * .37) * Math.sin(this.tw * .23 + 1); s(this.wind.a.gain, .030 + g * .055 + e.height * .02); s(this.wind.fl.frequency, 300 + g * 380); s(this.wind2.a.gain, .004 + g * .012)
    s(this.river.a.gain, e.river ** 2 * .10); s(this.river2.a.gain, e.river ** 2 * .16); s(this.fire.a.gain, e.fire ** 2 * .035 * (.5 + Math.random())); if (e.fire > .3 && Math.random() < dt * 7 * e.fire) this.hit(2600 + Math.random() * 2400, .018, .07 * e.fire)
    const v = Math.abs(e.vac); s(this.vacG.gain, v * .085, .06); s(this.vacN.a.gain, v * .15, .06); s(this.vacO.frequency, 80 + v * 60 + (e.vac < 0 ? 45 : 0), .12); s(this.vacN.fl.frequency, e.vac < 0 ? 800 : 1700, .1)
    s(this.pour.a.gain, (e.pour || 0) * .10, .06); s(this.pour2.a.gain, (e.pour || 0) * .10, .06); s(this.wheel.a.gain, (e.spin || 0) * .35, .1)
    if (e.night > .5 && (this.cric -= dt) < 0) { this.cric = .9 + Math.random() * 1.6; const f = 3900 + Math.random() * 500; for (let i = 0; i < 3; i++) this.tone(f, f * .98, .035, .010 * e.night, 'sine', i * .07) } // crickets
    if ((this.tc -= dt) < 0) { this.tc = 5 + Math.random() * 9; const sc = [0, 2, 4, 7, 9, 12, 14, 16], n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) this.bell(1046 * 2 ** (sc[Math.floor(Math.random() * 8)] / 12), .022, i * (.14 + Math.random() * .12)) }
  }
  env(node, g, a, d, at = 0) { const c = this.c, t = c.currentTime + at, q = c.createGain(); q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(g, t + a); q.gain.exponentialRampToValueAtTime(.0001, t + a + d); node.connect(q); q.connect(this.out); return q }
  bell(f, g = .05, at = 0, len = 2.2) { if (!this.on) return; const c = this.c; for (const [m, k, l] of [[1, 1, 1], [2.76, .35, .5], [5.4, .12, .25]]) { const o = c.createOscillator(); o.frequency.value = f * m; const q = this.env(o, g * k, .004, len * l, at); q.connect(this.rev); o.start(c.currentTime + at); o.stop(c.currentTime + at + len + .1) } }
  tone(f0, f1, len, g = .1, type = 'sine', at = 0) { if (!this.on) return; const o = this.c.createOscillator(), t = this.c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); this.env(o, g, .008, len, at); o.start(t); o.stop(t + len + .1) }
  hit(f, len, g, at = 0, type = 'bandpass') { if (!this.on) return; const s = this.c.createBufferSource(); s.buffer = this.noise; const l = this.c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = 1.2; s.connect(l); this.env(l, g, .002, len, at); s.start(this.c.currentTime + at, Math.random() * 2); s.stop(this.c.currentTime + at + len + .1) }
  pluck(i = 0) { this.tone(520 + i * 40 + Math.random() * 60, 880 + i * 40, .07, .035) }
  snip() { this.hit(5200, .05, .35); this.hit(3600, .06, .3, .09); this.tone(1900, 2600, .04, .02, 'triangle', .09) }
  coin(i = 0) { const f = 1318 * 2 ** (([0, 2, 4, 7, 9, 12][i % 6]) / 12); this.bell(f, .05, 0, .5) }
  step(k) { if (k === 'wood') { this.hit(320, .06, .25); this.tone(170, 120, .05, .05) } else if (k === 'dirt') this.hit(900, .06, .10); else this.hit(2600, .07, .045) }
  jump() { this.tone(260, 520, .14, .05) } land() { this.hit(260, .1, .3, 0, 'lowpass') } boing() { this.tone(180, 460, .16, .08); this.tone(460, 240, .2, .05, 'sine', .14) }
  rattle() { for (const [t, f] of [[0, 1500], [.07, 1250], [.17, 1600], [.24, 1300]]) { this.hit(f, .05, .32, t); this.tone(f * .28, f * .2, .05, .05, 'triangle', t) } this.hit(240, .12, .35, .30, 'lowpass') }
  unlock() { this.hit(2600, .04, .3); this.hit(900, .06, .35, .16); this.tone(300, 180, .08, .08, 'triangle', .16); this.bell(1318, .06, .34); this.bell(1760, .06, .46) }
  door(open) { if (!this.on) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(open ? 92 : 128, t); o.frequency.linearRampToValueAtTime(open ? 138 : 84, t + .5); f.type = 'bandpass'; f.frequency.value = 760; f.Q.value = 7; o.connect(f); this.env(f, .055, .06, .5); o.start(t); o.stop(t + .7); this.hit(320, .1, .4, open ? .02 : .46, 'lowpass') }
  latch() { this.hit(1900, .035, .3); this.hit(760, .06, .3, .07); this.tone(210, 150, .06, .06, 'triangle', .07) }
  munch(k) { for (let i = 0; i < 4; i++) k === 'water' ? this.tone(420 + Math.random() * 120, 700, .06, .04, 'sine', i * .22) : this.hit(1500 + Math.random() * 500, .06, .12, i * .2) }
  rustle() { for (let i = 0; i < 4; i++) this.hit(2600 + Math.random() * 2600, .06, .055, i * .035 + Math.random() * .02) }
  wade(k = 1) { this.hit(620 + Math.random() * 200, .16, .16 * k + .05, 0, 'lowpass'); this.hit(1800, .1, .05, .05); this.tone(300 + Math.random() * 120, 620, .09, .022, 'sine', .06) }
  splash() { this.hit(1700, .25, .22); this.hit(700, .3, .2, .05); for (let i = 0; i < 4; i++) this.tone(500 + Math.random() * 400, 900, .07, .03, 'sine', .05 + i * .08) }
  hiss() { this.hit(5200, 1.5, .30, 0, 'highpass'); this.hit(2400, .9, .24, .04); this.hit(700, .35, .3, 0, 'lowpass'); for (let i = 0; i < 7; i++) this.hit(1500 + Math.random() * 2500, .05, .12, .2 + Math.random() * 1.1) }
  match() { this.hit(4200, .16, .22); this.hit(2600, .3, .12, .12); this.hit(420, .5, .16, .35, 'lowpass') }
  setDown(id) { if (id === 'basket') { this.hit(1500, .07, .2); this.hit(700, .09, .2, .02) } else if (id === 'bucket') { this.hit(420, .09, .42, 0, 'lowpass'); this.tone(190, 130, .09, .07); this.hit(2100, .05, .12, .07) } else { this.hit(300, .1, .45, 0, 'lowpass'); this.hit(1300, .06, .2, .03) } }
  pickUp(id) { this.hit(id === 'basket' ? 1700 : 900, .06, .2); this.tone(260, 420, .08, .04, 'triangle', .03); if (id === 'bucket') this.hit(2600, .06, .1, .09) }
  thump() { this.tone(150, 42, .38, .5); this.hit(500, .35, .5, 0, 'lowpass'); this.hit(1600, .25, .12, .03) }
  pop() { this.tone(380, 1150, .09, .12) } ui() { this.tone(700, 920, .05, .035) } no() { this.tone(300, 220, .13, .06, 'triangle') } page() { this.hit(3200, .16, .07); this.hit(2100, .2, .05, .06) }
  fanfare(n = 5) { const s = [0, 4, 7, 12, 16, 19]; for (let i = 0; i < n; i++) this.bell(659 * 2 ** (s[i] / 12), .07, i * .09, 1.4) }
  talk() { const f = 230 + Math.random() * 90; this.tone(f, f * .86, .05, .05, 'triangle') }
  baa(size = 1, dist = 0) { // a wobbly little formant voice
    if (!this.on) return; const g = .16 * Math.max(0, 1 - dist / 18); if (g < .01) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), len = .45 + Math.random() * .3, f = (340 / size) * (.92 + Math.random() * .2); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.06, t); o.frequency.linearRampToValueAtTime(f * .86, t + len)
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 8.5 + Math.random() * 2; lg.gain.value = f * .055; l.connect(lg); lg.connect(o.frequency); const mix = c.createGain(); for (const [q, r, a] of [[720, 6, 1], [1650, 8, .6], [2700, 9, .22]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = q * (size < .8 ? 1.25 : 1); b.Q.value = r; const w = c.createGain(); w.gain.value = a; o.connect(b); b.connect(w); w.connect(mix) } this.env(mix, g, .05, len); o.start(t); l.start(t); o.stop(t + len + .2); l.stop(t + len + .2)
  }
}
