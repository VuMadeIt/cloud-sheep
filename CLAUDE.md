# Working on Cloud Sheep Shearer

Read `docs/ROADMAP.md` first: it splits the project into small prompts, with what is done and what is next. Do one at a time, commit, tick it off.

## Map
- `src/world/terrain.js` is the source of truth for the ground: height, river, paths, yards, bridges, collisions. Positions are **unit direction vectors**; distances along the ground come from `arc(a, b)` in metres; lay things out with `offset(dir, x, z)` and `plant(dir, yaw)`.
- `terrain.js` also bakes the same data to cube maps so shaders agree with the code. Grazing is a second cube map (`paintGrass`, `regrow`).
- `src/world/grass.js` draws blades with no per-blade data (`gl_InstanceID`). `HEIGHT` sets lawn height. The owner wants it **short**.
- `src/world/sky.js` holds `KEYS`, one row of colours per moment of the day, blended by `setHour(h)`. Clouds are baked once as shape and lit live. `phase` (morning, golden, night) drives music and spawning.
- `src/world/kit.js` is the modelling kit. Every finish is matte. Props are built from it in `homestead.js` (buildings, `SPOT` places, `DOORS`), `ranch.js` (spinning wheel, pasture, troughs, toys, bed, well), `flora.js`, `sheep/rig.js`, `player/tools.js`.
- Buildings you can enter use `addFloor`, `addWall` and `addRing` in `terrain.js`; doors flip a wall's `.on` or a ring's `.open`.
- `src/sheep/species.js` is the book: add a sheep by adding a row. `rig.js` draws it, `flock.js` moves it and holds love, needs, luring and pairing (`care`, `errand`, `pairUp`).
- `src/game/game.js` ties input, tools, the clock, yarn, doors, troughs, toys and nest together. `state.js` has prices, food, upgrades, goals, saving and old-save migration.
- `src/ui/ui.js` is the HUD and panels, plain HTML.

- `src/core/post.js` is the picture pipeline: MSAA scene, contact shading, bloom, colour grade, FXAA and sharpening. `src/core/util.js` `vnoise` reads a baked 3D noise texture; keep shader noise on it, hashing is what made frames slow.

## Speed budget
The owner plays on an Intel Arc 140V laptop at 1440x900, 2x pixels. Target is 17 ms a frame; measured 10 to 12 ms at pixel ratio 1.65, now set to 1.8 (`Q`). `game.js` may lower sharpness when frames run long, but never below 78%. Only two point lights exist (campfire, and one indoor lamp that moves to the nearest room); keep it that way.

## Checking work
`npm run dev`, then `node tools/shoot.mjs out.jpg "go(at(0,3),at(0,-5));snap()"` takes a headless screenshot (`?test` mode, helpers in `tools/helpers.js`). `hour(18.5)` sets and freezes the time, `line(['cotton'],x,z)` lines sheep up, `hud(0)` hides the interface. `node tools/shoot.mjs - "playtest()"` plays the whole loop and prints a report. `node tools/smoke.mjs` runs the built game (`npm run build && npm run preview`). Set `CHROME` if Chrome is not at `/usr/bin/google-chrome`.

## Rules from the owner
- First person. Vacuum only, no shears. Also a watering can and food in hand.
- Only sheep eat the grass. The player never cuts it.
- Look: one cozy hand-painted style, matte, never plastic or Roblox-like. Reference: bright lime painted grass, smooth woolly sheep with peach faces and big soft black eyes, small bunches of blue, pink and white flowers. Be inspired, do not copy.
- Time passes by itself, shown top left. No time buttons, no quality settings.
- Every building can be entered, or is locked with a key to find. No decoration that looks usable but is not.
- Sheep are raised in the world (pasture, gate, troughs), not in a menu. Food is bought. No bumping or bouncing.
- Desktop browser. Commit often.
- Credit Towball for the music wherever it ships.
