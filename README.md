# Cloud Sheep Shearer

A tiny planet covered in bouncy pastel sheep whose wool never stops growing. Vacuum it, snip it, press it into bales, feed and befriend the flock, and crossbreed your way through a 20-page sheep book.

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
| 1 2 3, Q or wheel | vacuum, shears, feed |
| Left click | use what you hold |
| Right click | vacuum blows air to herd sheep; with feed in hand, swaps food |
| E | talk, sell (hold), follow or stay |
| G | whistle for friends |
| B, F | sheep book, your flock |
| T | Morning, Golden Hour, Night |
| Esc | pause, volume, detail level |

## How it works

1. Shear wild sheep. The vacuum is quick, the shears pay half as much again.
2. Hold E at the Wool Press to sell, or blow a fluffy sheep onto the red pad for a bounce bonus.
3. Spend coins on food, upgrades, dyes and Cloud Eggs.
4. Feed a sheep until it is your friend. Up to six friends follow you, and weather sheep help out while they do.
5. Pair two friends in the Cuddle Pen. Some pairs make a kind you cannot find in the wild.

Progress saves in the browser.

## Credits

Music: "Towball's Crossing" by [Towball](https://towball.itch.io/towballs-crossing), Creative Commons Attribution. Twelve of the 26 tracks are included, re-encoded to a smaller size. Fonts: Lexend and Barlow (SIL Open Font License). Built with [Three.js](https://threejs.org).
