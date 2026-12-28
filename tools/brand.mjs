// node tools/brand.mjs : renders the game's own characters into brand/art (needs `npm run dev`)
import { chromium } from 'playwright'
import { writeFileSync } from 'fs'
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } })
p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 500)))
await p.goto('http://localhost:5173/?test'); await p.waitForFunction('window.ready', null, { timeout: 240000 }); await p.addScriptTag({ path: 'tools/brand-page.js' })
const o = await p.evaluate(() => Brand()); for (const [k, v] of Object.entries(o)) writeFileSync(`brand/art/${k}.png`, Buffer.from(v.split(',')[1], 'base64')); console.log(Object.keys(o).join(' ')); await b.close()
