// node tools/balance.mjs : a patient imaginary player runs the money loop; prints when each milestone lands
const read = (await import('fs')).readFileSync, st = read('src/game/state.js', 'utf8'), sp = read('src/sheep/species.js', 'utf8')
const UP = eval('({' + st.match(/export const UP = \{([\s\S]*?)\n\}/)[1] + '})'), bagSize = eval(st.match(/bagSize = (\(l\) => .*)/)[1]), RAR = { common: 2, uncommon: 4, rare: 9, epic: 20, legendary: 55 }
const toys = [...st.matchAll(/cost: (\d+), joy/g)].map(m => +m[1]), ranchToys = [...read('src/world/ranch.js', 'utf8').matchAll(/cost: (\d+), joy/g)].map(m => +m[1])
let t = 0, c = 0, up = Object.fromEntries(Object.keys(UP).map(k => [k, 0])), flock = 0, log = [], curve = [], hayDue = 0, toysN = 0, eggs = 0
const mark = (n) => log.push([(t / 60).toFixed(1), n]), value = () => { const m = t / 60; return m < 12 ? 2.1 : m < 30 ? 2.8 : m < 60 ? 4 : m < 100 ? 6.5 : 9 } // average coins a unit as rarer sheep turn up
let spent = 0, first = {}
while (t < 4 * 3600) {
  // one round trip: walk, vacuum until the bag is full or sheep run out, spin, sell, tend the pasture
  const speed = 3.9 * (1 + up.boots * .1), rate = (7 + up.power * 4) * .62, grow = 1 + up.care * .25, home = Math.min(24, flock), avail = home * 9 * Math.min(1.3, .85 * grow) + 55 + t / 60 * .8, got = Math.min(bagSize(up.bag), avail), walk = (got > home * 9 ? 95 : 55) / speed, sheepN = got / 9
  const trip = walk + got / rate + sheepN * (2.6 - up.radius * .22) + 7 + 9; t += trip; const inc = got * value(); c += inc; if (!first.sell) { first.sell = 1; mark('first yarn sold') }
  hayDue += trip * flock * .16 / 60 * .5; c -= hayDue; spent += hayDue; hayDue = 0; t += flock ? 6 : 0
  if (c > 14 && flock < 24 && t > 60) { const need = flock < 3 ? 2 : flock < 8 ? 3 : 5, cost = need * 6; if (c > cost * 1.5 && Math.random() < .8) { c -= cost; t += 14; flock++; if (flock === 1) mark('first friend'); if (flock === 2) mark('two friends in the pasture'); if (flock === 6) mark('six friends'); if (flock === 12) mark('twelve friends'); if (flock === 24) mark('full flock of 24') } }
  if (flock >= 2 && !first.lamb && t > 60 * 9) { first.lamb = 1; mark('first lamb') }
  for (;;) { const o = Object.entries(UP).filter(([k]) => up[k] < UP[k].cost.length).map(([k, u]) => [k, u.cost[up[k]]]).sort((a, b) => a[1] - b[1])[0], toy = ranchToys[toysN]; if (toy && flock > 1 && c >= toy * 1.2 && (!o || toy <= o[1])) { c -= toy; toysN++; if (toysN === 1) mark('first toy'); if (toysN === ranchToys.length) mark('all toys'); continue } if (!o || c < o[1] * 1.05) break; c -= o[1]; up[o[0]]++; const s = Object.values(up).reduce((a, b) => a + b, 0), all = Object.keys(UP).length * 5; if (s === 1) mark('first upgrade'); if (s === Math.round(all / 2)) mark('half of all upgrades'); if (s === all) mark('every upgrade'); }
  curve.push([+(t / 60).toFixed(1), Math.round(inc / trip * 60)])
}
console.log(log.map(l => l.join(' min  ')).join('\n')); const pick = [2, 5, 10, 20, 30, 45, 60, 90, 120, 180]; console.log('coins a minute:', pick.map(m => `${m}m ${curve.find(q => q[0] >= m)?.[1]}`).join(', '))
if (process.argv[2]) (await import('fs')).writeFileSync(process.argv[2], JSON.stringify({ log, curve }))
