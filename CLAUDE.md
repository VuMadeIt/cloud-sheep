# Working on Woolworld

(The repo is still called cloud-sheep; the game is Woolworld. Save key stays `cloud-sheep-save-v1` so old saves load.)

Read `docs/ROADMAP.md` first: it splits the project into small prompts, with what is done and what is next. Do one at a time, commit, tick it off.

## Map
- `src/world/terrain.js` is the source of truth for the ground: height, river, paths, yards, bridges, collisions. It has three `REGIONS` (Home Meadow, Blossom Hollow, Starfall Ridge; the owner wants no more than three) over six `PLACES` that shape hills and paths. Positions are **unit direction vectors**; distances along the ground come from `arc(a, b)` in metres; lay things out with `offset(dir, x, z)` and `plant(dir, yaw)`.
- `terrain.js` also bakes the same data to cube maps so shaders agree with the code. Grazing is a second cube map (`paintGrass`, `regrow`).
- `src/world/grass.js` draws blades with no per-blade data (`gl_InstanceID`). `HEIGHT` sets lawn height. The owner wants it **short**.
- `src/world/sky.js` holds `KEYS`, one row of colours per moment of the day, blended by `setHour(h)`. Clouds are heaps of spheres on one curved layer (`cloudField`), baked once as shape and lit live, so they look right from any angle, straight up included. `phase` (morning, golden, night) drives music and spawning.
- `src/world/kit.js` is the modelling kit. Every finish is matte. Props are built from it in `homestead.js` (buildings, `SPOT` places, `DOORS`), `ranch.js` (spinning wheel, pasture, troughs, toys, bed, well), `flora.js`, `sheep/rig.js`, `player/tools.js`.
- `src/player/items.js` models the things you carry (vacuum, bucket, food basket): the same model is held, lies on the ground and is photographed for the hotbar (`game.pic`). `hands.js` poses a real hand mesh joint by joint (`POSE`, `hand()` takes the grip point, finger direction, palm direction and elbow). The mesh in `hand-data.js` comes from the MIT-licensed WebXR `generic-hand` via `tools/hands.mjs`; keep its notice. `tools.js` moves what is in hand.
- Carrying: `state.held` (as many as `slots()`, 1 to start, Tool Belt adds more), `state.lying` (where the rest is). `lift`, `putDown`, `lay`, `tidy` in `game.js`. Spinning and raw sales need the vacuum with you, troughs need the basket or the bucket.
- The campfire is `state.fire`: pour a bucket on it (`douse`), light it with E (`light`).
- Buildings you can enter use `addFloor`, `addWall` and `addRing` in `terrain.js`; doors flip a wall's `.on` or a ring's `.open`.
- `src/world/plants.js` holds the plant designs, `v` being seven versions `{n: name, make(lite)}` of each. Round three, from the owner's notes: `TREES` are one family of puffy `SHAPES` in three `SKIN`s (oak green, blossom, autumn) plus pine; `BUSHES` are the bold-leaf bush, painted lavender and two ferns; `BLOOMS` are seven flowers in many colours. Gone and not wanted back: maple and cherry as their own kinds, willow, wisteria, hydrangea, rose, berry ("looks like AI"). Few kinds, real variations. Forms and textures are in `leaf-kit.js`.
- **No visible level of detail.** The owner notices when things sharpen as you walk up. Trees and bushes have one geometry at every distance (`same` in `flora.js`; it is split in two only so far ones cast no shadow). Flowers swap to a tiny version past 10.5 m, where they are a few pixels. Keep plants cheap enough for that (tree about 10k triangles, bush 4k, flower 300 to 700).
- `src/ui/lab.js` is the Design Lab (title screen, pause menu or `#lab`): all seven versions of a plant side by side, "Use this" puts one in the world, several picks grow mixed. Picks live in `localStorage` `woolworld-picks`. "Copy my picks" gives text like "Oak 4, Tulip 1 and 6", with numbers counted from 1; when the owner pastes that, treat it as the brief for the next round (`DEFAULT` in `plants.js` sets what new players see, counted from 0; everything defaults to all seven, mixed). Raise `ROUND` when trees are redrawn so old saved numbers are dropped.
- `src/sheep/species.js` is the book: add a sheep by adding a row. `rig.js` draws it, `flock.js` moves it and holds love, needs, luring and pairing (`care`, `errand`, `pairUp`).
- `src/game/game.js` ties input, tools, the clock, yarn, doors, troughs, toys and nest together. `state.js` has prices, food, upgrades, goals, saving and old-save migration.
- `src/ui/ui.js` is the HUD and panels, plain HTML.

- `src/core/post.js` is the picture pipeline: MSAA scene, contact shading, bloom, colour grade, FXAA and sharpening. `src/core/util.js` `vnoise` reads a baked 3D noise texture; keep shader noise on it, hashing is what made frames slow.

## Speed budget
The owner plays on an Intel Arc 140V laptop at 1440x900, 2x pixels. Target is 17 ms a frame; measured 9 to 16 ms at pixel ratio 1.6 (`Q`) with the denser planting; 1.8 was 20 to 22. `game.js` may lower sharpness when frames run long, but never below 78%. Only two point lights exist (campfire, and one indoor lamp that moves to the nearest room); keep it that way.

## Checking work
`npm run dev`, then `node tools/shoot.mjs out.jpg "go(at(0,3),at(0,-5));snap()"` takes a headless screenshot (`?test` mode, helpers in `tools/helpers.js`). `hour(18.5)` sets and freezes the time, `line(['cotton'],x,z)` lines sheep up, `hud(0)` hides the interface. `node tools/shoot.mjs - "playtest()"` plays the whole loop and prints a report. `node tools/smoke.mjs` runs the built game (`npm run build && npm run preview`). Set `CHROME` if Chrome is not at `/usr/bin/google-chrome`.

## Brand
`python3 tools/logo.py` draws every logo from `brand/art` (rendered from the game by `node tools/brand.mjs`), `node tools/thumbs.mjs` stages scenes, `python3 tools/compose.py` makes `brand/thumbs`, `public/logo.webp` and `public/icon.png`. Main logo: `brand/logo/flock.png`. Fonts: Grandstander for names and buttons, Nunito for reading. Buttons and cards carry a dashed running stitch.

## Balance
`node tools/balance.mjs` plays the money loop with an imaginary perfect player and prints when milestones land. Rerun after changing prices.

## Rules from the owner
- First person. Vacuum only, no shears. A bucket, not a watering can. Things are picked up (E) and put down (R), not always on you; one slot at first, more to buy. X or the same number frees your hands.
- Realism in how things work: water puts out fire, soaked logs will not light, wool stays in the vacuum.
- Pills: one `.pill` style for every on-screen label (42 px, same type, same gap). Do not add special sizes.
- You walk through bushes and wade through rivers. Only trunks, big rocks, walls and fences stop you.
- Only sheep eat the grass. The player never cuts it.
- Look: one cozy hand-painted style, matte, never plastic or Roblox-like. Reference: bright lime painted grass, smooth woolly sheep with peach faces and big soft black eyes, small bunches of blue, pink and white flowers. Be inspired, do not copy.
- Time passes by itself, shown top left. No time buttons, no quality settings.
- Every building can be entered, or is locked with a key to find. No decoration that looks usable but is not.
- Sheep are raised in the world (pasture, gate, troughs), not in a menu. Food is bought. No bumping or bouncing.
- Desktop browser. Commit often.
- Credit Towball for the music wherever it ships.
