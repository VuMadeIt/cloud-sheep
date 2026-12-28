// The sheep book. Order here is the order of its pages.
export const RARITY = {
  common: { name: 'Common', col: '#8fae7a', value: 2, hearts: 2, odds: 1 },
  uncommon: { name: 'Uncommon', col: '#4fa7d8', value: 4, hearts: 4, odds: .75 },
  rare: { name: 'Rare', col: '#e0913a', value: 9, hearts: 6, odds: .5 },
  epic: { name: 'Epic', col: '#b069d8', value: 20, hearts: 9, odds: .34 },
  legendary: { name: 'Legendary', col: '#e5567f', value: 55, hearts: 13, odds: .22 },
}
// pat: 0 plain · 1 two-tone top/bottom · 2 stripes · 3 seeds · 4 patches · 5 rainbow · 6 night sky · 7 aurora · 8 petals
export const SPECIES = [
  { id: 'cotton', name: 'Cotton', rar: 'common', c: ['#fff9ea', '#cdb99c'], face: '#f8cfae', where: { home: 4, rise: 1, clover: 1, blossom: 1 }, note: 'The original cloud on legs. Naps in the sun and dreams about grass.' },
  { id: 'buttercup', name: 'Buttercup', rar: 'common', c: ['#ffeeb0', '#ecc673'], face: '#f9d4ac', where: { rise: 5, home: 1 }, note: 'Hold one under your chin. If your chin glows yellow, it likes you.' },
  { id: 'blush', name: 'Blush', rar: 'common', c: ['#ffdfe2', '#eaa9b4'], face: '#fbd3bd', where: { blossom: 5, star: 1 }, note: 'Turns a shade pinker every time you say something nice.' },
  { id: 'minty', name: 'Minty', rar: 'common', c: ['#dff5e2', '#9dcfb6'], face: '#f8cfae', where: { clover: 4, moor: 1 }, note: 'Always smells freshly brushed. Nobody has ever caught it brushing.' },
  { id: 'bluebell', name: 'Bluebell', rar: 'uncommon', c: ['#d6e3f8', '#94aee0'], face: '#f7d3b8', where: { moor: 3 }, note: 'Jingles faintly when it hops. The bell is on the inside, apparently.', acc: 'bell' },
  { id: 'lilac', name: 'Lilac', rar: 'uncommon', c: ['#ebe0f8', '#b9a2dc'], face: '#f9d2c0', where: { star: 2, moor: 1 }, note: 'Keeps a regular bedtime and expects you to respect it.' },
  { id: 'peachy', name: 'Peachy', rar: 'uncommon', c: ['#ffe3bd', '#f5a98c'], face: '#fbd0a8', pat: 1, where: { rise: 1, blossom: 2 }, when: 'golden', note: 'Comes out when the light goes gold, because it knows its best angle.', acc: 'leaf' },
  { id: 'cocoa', name: 'Cocoa', rar: 'uncommon', c: ['#fbecd6', '#a97f63'], face: '#8d6a55', mask: '#f8d6b8', pat: 4, where: { clover: 2, home: 1 }, note: 'Two scoops vanilla, one scoop chocolate, zero scoops of common sense.', acc: 'horns' },
  { id: 'raincloud', name: 'Raincloud', rar: 'rare', c: ['#dbe2ef', '#93a1c0'], face: '#f6dccb', where: { moor: 1 }, egg: 3, fx: 'rain', perk: 'Waters the grass, and tops up the trough in the pasture', note: 'Carries its own weather. The grass adores it. Your socks do not.', acc: 'cloud' },
  { id: 'clover', name: 'Lucky Clover', rar: 'rare', c: ['#c9e8a4', '#7fb873'], face: '#f8d3b2', where: { clover: 1 }, mix: ['minty', 'buttercup'], perk: 'Better odds of a new kind when breeding', note: 'Four leaves on its head. It has counted, twice.', acc: 'clover' },
  { id: 'strawberry', name: 'Strawberry', rar: 'rare', c: ['#f9a7a0', '#dc6f72'], face: '#fdebd9', pat: 3, where: { blossom: .7 }, mix: ['blush', 'cocoa'], note: 'Please stop bringing cream. It is starting to get suspicious.', acc: 'strawberry' },
  { id: 'honeybee', name: 'Honeybee', rar: 'rare', c: ['#ffdf8a', '#94694c'], face: '#94694c', mask: '#f8e0b6', pat: 2, where: { rise: .7 }, mix: ['buttercup', 'cocoa'], note: 'The wings are decorative. Do not tell it that.', acc: 'bee' },
  { id: 'sunny', name: 'Sunbeam', rar: 'epic', c: ['#fff0b8', '#f4bf62'], face: '#fdeccb', glow: .35, egg: 2, mix: ['buttercup', 'peachy'], fx: 'sun', perk: 'Wool nearby grows twice as fast', note: 'Rises early. Insists that everyone else does as well.', acc: 'sun' },
  { id: 'frosty', name: 'Frostfleece', rar: 'epic', c: ['#f5fbfb', '#b4d9e8'], face: '#f2ede6', egg: 2, mix: ['bluebell', 'cotton'], fx: 'snow', perk: 'Wool sells for 20% more', note: 'Cold nose, warm heart, terrible at campfires.', acc: 'ice' },
  { id: 'thunder', name: 'Thunderhead', rar: 'epic', c: ['#a7a5c6', '#69688f'], face: '#f6e7b4', egg: 1, mix: ['raincloud', 'honeybee'], fx: 'bolt', perk: 'Vacuum pulls 40% harder', note: 'Mostly rumbling. The sparks are only for special occasions.', acc: 'bolt' },
  { id: 'petal', name: 'Petalpuff', rar: 'epic', c: ['#ffeef0', '#f6b4c6'], face: '#fae6dc', pat: 8, mix: ['blush', 'lilac'], fx: 'petal', perk: 'Friendship grows twice as fast', note: 'Leaves a trail of petals, and a trail of sneezing bees.', acc: 'blossom' },
  { id: 'starlight', name: 'Starlight', rar: 'legendary', c: ['#8583d0', '#46438c'], face: '#eae4f6', pat: 6, glow: .5, where: { star: .8 }, when: 'night', fx: 'star', note: 'Only seen on Starfall Hill after dark. Makes a wish on you.', acc: 'star' },
  { id: 'rainbow', name: 'Rainbow', rar: 'legendary', c: ['#ffffff', '#ffffff'], face: '#fdf1e4', pat: 5, glow: .15, mix: ['raincloud', 'sunny'], fx: 'spark', note: 'What you get when rain and sunshine decide to be friends.', acc: 'rainhorn' },
  { id: 'aurora', name: 'Aurora', rar: 'legendary', c: ['#aeeed6', '#9d8be4'], face: '#efe6ec', pat: 7, glow: .6, mix: ['frosty', 'starlight'], fx: 'star', note: 'Hums at a pitch only planets can hear. Yours seems to like the tune.', acc: 'crown' },
  { id: 'cosmos', name: 'Cosmos', rar: 'legendary', c: ['#d891d2', '#4a3b80'], face: '#fbe0b8', pat: 6, glow: .7, mix: ['thunder', 'starlight'], fx: 'star', note: 'There is a very small planet in its wool. On it, a very small you.', acc: 'ring' },
]
export const BY = Object.fromEntries(SPECIES.map(s => [s.id, s]))
export const valueOf = (id) => RARITY[BY[id].rar].value
const TIER = ['common', 'uncommon', 'rare', 'epic', 'legendary']

/** What could two sheep have? -> [{id, p}] */
export function offspring(a, b, luck = 0) {
  const out = {}, put = (id, p) => out[id] = (out[id] || 0) + p; let left = 1
  const hit = SPECIES.find(s => s.mix && ((s.mix[0] === a && s.mix[1] === b) || (s.mix[0] === b && s.mix[1] === a)))
  if (hit) { const p = Math.min(.9, RARITY[hit.rar].odds + luck); put(hit.id, p); left -= p }
  else if (a !== b) { // a small surprise: something wild from the same tier or the next one
    const t = Math.min(3, Math.max(TIER.indexOf(BY[a].rar), TIER.indexOf(BY[b].rar))), pool = SPECIES.filter(s => s.id !== a && s.id !== b && TIER.indexOf(s.rar) === t && !s.when)
    const p = Math.min(.3, .16 + luck); pool.forEach(s => put(s.id, p / pool.length)); if (pool.length) left -= p }
  put(a, left / 2); put(b, left / 2); return Object.entries(out).map(([id, p]) => ({ id, p })).sort((x, y) => y.p - x.p)
}
export const roll = (odds) => { let r = Math.random(); for (const o of odds) if ((r -= o.p) <= 0) return o.id; return odds[0].id }
export const NAMES = 'Biscuit,Puddle,Marshmallow,Pudding,Waffle,Dumpling,Pippin,Noodle,Crumpet,Truffle,Bobbin,Tofu,Mochi,Pumpkin,Sprout,Button,Poppy,Clementine,Barnaby,Hazel,Tilly,Fig,Olive,Pickle,Nimbus,Toffee,Juniper,Maple,Popcorn,Wooliam,Shearlock,Baabara,Lambert,Fleecity,Ewegene,Meriwether,Cirrus,Gnocchi,Custard,Peanut'.split(',')
