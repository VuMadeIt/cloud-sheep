import * as THREE from 'three'
import { Game } from './game/game.js'
const g = new Game(document.getElementById('c'))
const hot = window.claude?.hot
hot?.snapshot?.(() => { try { g.store() } catch { /* not ready yet */ } return { play: g.mode === 'play' } })
await new Promise(r => hot?.ready ? hot.ready(d => { g.hot = d; r() }) : (g.hot = hot?.data, r()))
g.boot().catch(e => { console.error(e); document.querySelector('#title .btn')?.replaceWith(Object.assign(document.createElement('p'), { textContent: 'This browser could not start the 3D view. Try a recent Chrome, Edge or Firefox with hardware acceleration on.' })) })
if (location.search.includes('test')) { window.game = g; window.THREE = THREE; window.T = await import('./world/terrain.js'); window.H = await import('./world/homestead.js') }
