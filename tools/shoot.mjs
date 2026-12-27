// Headless screenshots: node tools/shoot.mjs out.jpg "js expression" [more pairs...]   (needs `npm run dev` on :5173)
import { chromium } from 'playwright'
const [W, H] = (process.env.SIZE || '960x540').split('x').map(Number)
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: W, height: H } })
p.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log('[page]', t.slice(0, 1500)) }); p.on('pageerror', e => console.log('[error]', e.message, e.stack?.split('\n')[1]))
await p.goto(process.env.URL || 'http://localhost:5173/?test', { timeout: 120000 }); await p.waitForFunction('window.ready', null, { timeout: 240000 })
await p.evaluate(async () => { window.T = await import('/src/world/terrain.js'); window.H = await import('/src/world/homestead.js') }); await p.addScriptTag({ path: new URL('./helpers.js', import.meta.url).pathname })
const a = process.argv.slice(2)
for (let i = 0; i < a.length; i += 2) { const r = await p.evaluate(a[i + 1]); if (r !== undefined) console.log(a[i], JSON.stringify(r)?.slice(0, 3000)); if (a[i] !== '-') await p.screenshot({ path: a[i], type: a[i].endsWith('png') ? 'png' : 'jpeg', quality: a[i].endsWith('png') ? undefined : 88, timeout: 120000 }) }
await b.close()
