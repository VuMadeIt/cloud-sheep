// Runs the real build the way a player would: click start, fly in, walk, vacuum, open the book
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const bad = []
p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) bad.push(m.text().slice(0, 400)) }); p.on('pageerror', e => bad.push('PAGEERROR ' + e.message)); p.on('requestfailed', r => bad.push('FAILED ' + r.url() + ' ' + r.failure()?.errorText)); p.on('response', r => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()))
await p.goto(process.env.URL || 'http://localhost:4173/'); await p.waitForSelector('#title .btn:not([disabled])', { timeout: 200000 }); await p.screenshot({ path: 'shots/s1.jpg', type: 'jpeg', timeout: 90000 })
await p.click('#title .btn'); await p.waitForTimeout(45000); await p.keyboard.down('KeyW'); await p.waitForTimeout(4000); await p.keyboard.up('KeyW'); await p.screenshot({ path: 'shots/s2.jpg', type: 'jpeg', timeout: 90000 })
await p.keyboard.press('KeyB'); await p.waitForTimeout(5000); await p.screenshot({ path: 'shots/s3.jpg', type: 'jpeg', timeout: 90000 }); await p.keyboard.press('KeyB'); await p.waitForTimeout(2000); await p.keyboard.press('Digit2'); await p.waitForTimeout(15000); await p.screenshot({ path: 'shots/s4.jpg', type: 'jpeg', timeout: 90000 })
console.log(bad.length ? [...new Set(bad)].join('\n') : 'no errors'); await b.close()
