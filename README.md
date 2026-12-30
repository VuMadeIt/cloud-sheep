# Woolworld

[![CI](https://github.com/VuMadeIt/cloud-sheep/actions/workflows/ci.yml/badge.svg)](https://github.com/VuMadeIt/cloud-sheep/actions/workflows/ci.yml)

A cozy little sheep farm on a tiny round planet. Vacuum the wool, spin it into yarn, sell it, raise a flock that loves you back, and fill a 20-page sheep book while the day goes by.

![Woolworld](brand/thumbs/main-1920x1080.jpg)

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
| E | pick up, open, talk, pet |
| R | put down |
| 1 2 3, Q or wheel | the things you carry |
| 4 or X | empty hands (or press the same number again) |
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

## Design Lab
Open it from the title screen, the pause menu, or by adding `#lab` to the address. Pick a tree, bush or flower and its seven versions stand side by side. **Use this** puts a version in your world, and you can pick more than one. **Copy my picks** gives you a short list to share.

## Putting it online

`npm run pack` builds the game and zips it as `woolworld-web.zip`, ready to upload to itch.io as an HTML game (set the viewport to 1280x720 or fullscreen).

## Credits

Music: "Towball's Crossing" by [Towball](https://towball.itch.io/towballs-crossing), Creative Commons Attribution. Twelve of the 26 tracks are included, re-encoded to a smaller size. Hand mesh: "generic-hand" from [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT License, Copyright (c) 2019 Amazon. Fonts: Grandstander, Nunito, Borel and Sniglet (SIL Open Font License). Built with [Three.js](https://threejs.org).

## License

The code is [MIT](LICENSE). The music, hand mesh and fonts keep their own licences, listed above.
