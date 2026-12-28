// Money, wool, yarn, food, needs, book: plain data plus save/load
import { TOYS } from '../world/ranch.js'
export { TOYS }
const KEY = 'cloud-sheep-save-v1'
export const UP = {
  radius: { name: 'Wide Nozzle', what: 'Vacuum reach', cost: [50, 160, 480, 1400, 3600], say: (l) => `${(2.5 + l * .55).toFixed(1)} m` },
  power: { name: 'Turbo Fan', what: 'Vacuum speed', cost: [45, 150, 440, 1300, 3400], say: (l) => `${7 + l * 4} wool a second` },
  bag: { name: 'Bigger Bag', what: 'Wool you can carry', cost: [40, 140, 420, 1250, 3300], say: (l) => `${bagSize(l)} wool` },
  pack: { name: 'Tool Belt', what: 'Things you can carry at once', cost: [90, 650], say: (l) => `${1 + l}` },
  can: { name: 'Bigger Bucket', what: 'Water you can carry', cost: [35, 110, 300, 800, 1900], say: (l) => `${7 + l * 3} seconds of pouring` },
  trough: { name: 'Deeper Troughs', what: 'How long hay and water last', cost: [60, 180, 500, 1300, 3000], say: (l) => `${100 + l * 60}%` },
  care: { name: 'Grooming Kit', what: 'How fast wool grows', cost: [70, 220, 640, 1800, 4500], say: (l) => `${100 + l * 25}% speed` },
  boots: { name: 'Springy Boots', what: 'Walking speed', cost: [45, 130, 360, 950, 2400], say: (l) => `${100 + l * 10}% speed` },
}
export const bagSize = (l) => [30, 48, 75, 115, 170, 250][l]
export const FOOD = {
  hay: { name: 'Sweet Hay', cost: 6, hearts: 1, love: 9, fill: .22, say: 'Everyday food. One heart with wild sheep.' },
  apple: { name: 'Orchard Apple', cost: 18, hearts: 2.5, love: 16, fill: .45, say: 'Crunchy. Two and a half hearts.' },
  cake: { name: 'Clover Cake', cost: 45, hearts: 5, love: 28, fill: .8, say: 'Irresistible. Five hearts.' },
}
export const DYES = { bubblegum: ['Bubblegum', '#f6aac6', 60], sky: ['Clear Sky', '#9ccdf0', 60], lemon: ['Lemon', '#f8e08a', 60], mint: ['Fresh Mint', '#a5dfc0', 90], tangerine: ['Tangerine', '#f7b583', 90], grape: ['Grape', '#bda3e6', 90] }
export const EGG_COST = 300, RAW = .5 // Bramble pays half for wool nobody has spun
export const fresh = () => ({ ver: 3, coins: 0, bag: {}, yarn: {}, food: { hay: 0, apple: 0, cake: 0 }, up: { pack: 0, radius: 0, power: 0, bag: 0, can: 0, trough: 0, care: 0, boots: 0 }, can: 0, held: [], lying: {}, fire: true, stock: { feed: 0, water: 0 }, toys: {}, garden: [], dyes: {}, book: {}, flock: [], egg: null, eggs: 0, step: 0, order: null, orders: 0, hour: 7.4, day: 1, gate: true, key: false, mill: false, millDay: 0, set: { music: .55, sfx: .8, sens: 1 }, met: false })
export function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return fresh(); const f = fresh(), o = { ...f, ...s, food: { ...f.food, ...s.food }, up: { ...f.up, ...s.up }, stock: { ...f.stock, ...s.stock }, set: { ...f.set, ...s.set } }
    if (s.ver === 2) { o.ver = 3; o.can = 0; delete o.at }
    if (s.ver !== 2 && s.ver !== 3) { o.ver = 3; o.step = 0; o.order = null; delete o.at; delete o.up.shears; for (const q of o.flock) delete q.d } return o } catch { return fresh() }
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private window: play on without saving */ } }
export function wipe() { try { localStorage.removeItem(KEY) } catch { /* nothing to clear */ } }
const sum = (o, k) => Object.values(o).reduce((a, b) => a + b[k], 0)
export const bagCount = (s) => sum(s.bag, 'n'), bagWorth = (s) => sum(s.bag, 'v'), yarnCount = (s) => sum(s.yarn, 'n'), yarnWorth = (s) => sum(s.yarn, 'v')
export const GOALS = [
  { t: 'Pick up the wool vacuum (E), find a fluffy sheep and hold the mouse button', done: (s) => bagCount(s) >= 5 || s.spun },
  { t: 'Carry it to the spinning wheel and hold E to turn wool into yarn', done: (s) => s.spun || s.sold },
  { t: 'Sell your yarn to Bramble at the striped stall', done: (s) => s.sold },
  { t: 'Buy hay from Bramble. It goes in the basket by the stall', done: (s) => s.bought || s.flock.length > 0 },
  { t: 'Carry the basket. Sheep come to food. Click to feed one until you are friends', done: (s) => s.flock.length > 0 },
  { t: 'Lead your friend into the pasture and shut the gate (E)', done: (s) => s.penned },
  { t: 'Fill both troughs: hay from the basket, water from the bucket by the well', done: (s) => s.stock.feed > .15 && s.stock.water > .15 || s.filled },
  { t: 'Upgrade something at the workbench inside the barn', done: (s) => Object.values(s.up).some(v => v > 0) },
  { t: 'Raise two happy friends, then hand-feed both to pair them', done: (s) => s.bred },
  { t: 'Buy a toy for the pasture', done: (s) => Object.keys(s.toys).length > 0 },
  { t: 'Cross a bridge and find 6 kinds of sheep', done: (s) => seen(s) >= 6 },
  { t: 'Ask Bramble about the old mill, then see what is inside', done: (s) => s.mill },
  { t: 'Climb Starfall Ridge after dark', done: (s) => s.book.starlight },
  { t: 'Fill the whole book: 20 kinds of sheep', done: (s) => seen(s) >= 20 },
]
export const slots = (s) => 1 + s.up.pack
export const seen = (s) => Object.keys(s.book).length
