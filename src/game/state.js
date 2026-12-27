// Money, bag, food, upgrades, book: plain data plus save/load
const KEY = 'cloud-sheep-save-v1'
export const UP = {
  radius: { name: 'Wide Nozzle', what: 'Suction radius', cost: [45, 120, 280, 600, 1200], say: (l) => `${(2.5 + l * .55).toFixed(1)} m reach` },
  power: { name: 'Turbo Fan', what: 'Suction speed', cost: [40, 110, 260, 560, 1100], say: (l) => `${7 + l * 4} wool a second` },
  bag: { name: 'Bigger Bag', what: 'Wool you can carry', cost: [35, 100, 240, 520, 1050], say: (l) => `${bagSize(l)} wool` },
  shears: { name: 'Sharp Shears', what: 'Wool per snip', cost: [50, 130, 300, 640, 1250], say: (l) => `${3 + l * 1.5} wool a snip` },
  care: { name: 'Grooming Kit', what: 'How fast wool grows', cost: [60, 160, 360, 760, 1500], say: (l) => `${100 + l * 25}% speed` },
  boots: { name: 'Springy Boots', what: 'Walking speed', cost: [40, 110, 250, 500, 950], say: (l) => `${100 + l * 10}% speed` },
}
export const bagSize = (l) => [30, 48, 75, 115, 170, 250][l]
export const FOOD = {
  hay: { name: 'Sweet Hay', cost: 6, hearts: 1, say: 'A simple hello. One heart.' },
  apple: { name: 'Orchard Apple', cost: 18, hearts: 2.5, say: 'Crunchy. Two and a half hearts.' },
  cake: { name: 'Clover Cake', cost: 45, hearts: 5, say: 'Irresistible. Five hearts.' },
}
export const DYES = { bubblegum: ['Bubblegum', '#ff86bd', 60], sky: ['Clear Sky', '#5fc0ff', 60], lemon: ['Lemon', '#ffe04a', 60], mint: ['Fresh Mint', '#62e0a8', 90], tangerine: ['Tangerine', '#ff9440', 90], grape: ['Grape', '#a36bf2', 90] }
export const EGG_COST = 240
export const fresh = () => ({ coins: 0, bag: {}, food: { hay: 3, apple: 0, cake: 0 }, up: { radius: 0, power: 0, bag: 0, shears: 0, care: 0, boots: 0 }, dyes: {}, book: {}, flock: [], egg: null, eggs: 0, step: 0, order: null, orders: 0, phase: 'morning', set: { music: .55, sfx: .8, sens: 1, q: 'high' }, met: false })
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return fresh(); const f = fresh(); return { ...f, ...s, food: { ...f.food, ...s.food }, up: { ...f.up, ...s.up }, set: { ...f.set, ...s.set } } } catch { return fresh() } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private window: play on without saving */ } }
export function wipe() { try { localStorage.removeItem(KEY) } catch { /* nothing to clear */ } }
export const bagCount = (s) => Object.values(s.bag).reduce((a, b) => a + b.n, 0)
export const bagWorth = (s) => Object.values(s.bag).reduce((a, b) => a + b.v, 0)
export const GOALS = [
  { t: 'Hold the mouse button to vacuum wool off a fluffy sheep', done: (s) => bagCount(s) >= 5 || s.sold },
  { t: 'Hold E at the blue Wool Press to sell your wool', done: (s) => s.sold },
  { t: 'Press 3, then click a sheep to feed it hay until it is your friend', done: (s) => s.flock.length > 0 },
  { t: 'Visit Bramble at the striped stall and buy more hay', done: (s) => s.bought },
  { t: 'Upgrade something at the workbench', done: (s) => Object.values(s.up).some(v => v > 0) },
  { t: 'Befriend a second sheep', done: (s) => s.flock.length > 1 },
  { t: 'Pair two friends at the Cuddle Pen', done: (s) => s.bred },
  { t: 'Cross a bridge and discover 6 kinds of sheep', done: (s) => seen(s) >= 6 },
  { t: 'Hatch a Cloud Egg in the nest', done: (s) => s.hatched },
  { t: 'Climb Starfall Hill at night', done: (s) => s.book.starlight },
  { t: 'Fill the whole book: 20 kinds of sheep', done: (s) => seen(s) >= 20 },
]
export const seen = (s) => Object.keys(s.book).length
