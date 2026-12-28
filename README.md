# Cloud Sheep Shearer

A cozy little sheep farm on a tiny round planet. Vacuum the wool, spin it into yarn, sell it, raise a flock that loves you back, and fill a 20-page sheep book while the day goes by.

![The home base in the morning](docs/morning.jpg)

Runs in a desktop browser. Everything you see is generated in code with Three.js: no model or texture files.

## Play

```
npm install
npm run dev
```

Then open the address it prints. `npm run build` makes a static site in `dist/`.

| Key | Does |
| --- | --- |
| W A S D, mouse | walk, look |
| Shift, Space | hurry, jump |
| 1 2 3, Q or wheel | vacuum, watering can, food |
| Left click | use what you hold |
| Right click | swap food |
| E | open doors and the gate, talk, spin (hold), fill troughs, pet |
| Hold E on a friend | follow or stay |
| G | whistle for friends |
| B, F | sheep book, your flock |
| Esc | pause, volume |

## How it works

1. **Wool.** Vacuum a fluffy sheep. Hold E at the spinning wheel by the barn to turn wool into yarn, then sell the yarn to Bramble at the striped stall. He takes raw wool too, for half price.
2. **Friends.** Buy hay. Sheep come to whoever is holding food; feed one by hand until it is your friend.
3. **The pasture.** Lead friends in and shut the gate. Keep hay and water in the two troughs. Leave the gate open and they wander.
4. **Love.** Food, fresh water, petting, toys and lambs raise it, and happy sheep grow wool faster. Empty troughs lower it. A forgotten sheep warns you, stops following, and finally goes back to the wild.
5. **Lambs.** Hand-feed two happy grown friends close together. Some pairs make a kind you cannot find in the wild.
6. **The rest.** Water grass to bring it back and grow flowers. Upgrade tools at the bench in the barn, sleep in the bed after dark, and find out who has the key to the mill.

A day lasts about fourteen minutes. Progress saves in the browser.

## Credits

Music: "Towball's Crossing" by [Towball](https://towball.itch.io/towballs-crossing), Creative Commons Attribution. Twelve of the 26 tracks are included, re-encoded to a smaller size. Fonts: Lexend and Barlow (SIL Open Font License). Built with [Three.js](https://threejs.org).
