# Working on Cloud Sheep Shearer

Read `docs/ROADMAP.md` first: it splits the project into small prompts, with what is done and what is next. Do one at a time, commit, tick it off.

## Map
- `src/world/terrain.js` is the source of truth for the ground: height, river, paths, yards, bridges, collisions. Positions are **unit direction vectors**; distances along the ground come from `arc(a, b)` in metres; lay things out with `offset(dir, x, z)` and `plant(dir, yaw)`.
- `terrain.js` also bakes the same data to cube maps so shaders agree with the code. Grazing is a second cube map (`paintGrass`, `regrow`).
- `src/world/grass.js` draws blades with no per-blade data (`gl_InstanceID`). `HEIGHT` sets lawn height. The owner wants it **short**.
- `src/world/sky.js` holds `PHASES` (every colour for Morning, Golden Hour, Night) and bakes ray-marched clouds once per phase.
- `src/world/kit.js` is the modelling kit. All props are built from it in `homestead.js`, `flora.js`, `sheep/rig.js`, `player/tools.js`.
- `src/sheep/species.js` is the book: add a sheep by adding a row. `rig.js` draws it, `flock.js` moves it.
- `src/game/game.js` ties input, tools, economy, press, pen and nest together. `state.js` has prices, upgrades, goals and saving.
- `src/ui/ui.js` is the HUD and panels, plain HTML.

## Checking work
`npm run dev`, then `node tools/shoot.mjs out.jpg "go(at(0,3),at(0,-5));snap()"` takes a headless screenshot (`?test` mode, helpers in `tools/helpers.js`). `node tools/shoot.mjs - "playtest()"` plays the whole loop and prints a report. `node tools/smoke.mjs` runs the built game (`npm run build && npm run preview`). Set `CHROME` if Chrome is not at `/usr/bin/google-chrome`.

## Rules from the owner
- First person. Swap between a handheld vacuum and shears.
- Only sheep eat the grass. The player never cuts it.
- Look: saturated toy-farm, rounded shapes, big cumulus clouds, small planet with a near horizon.
- Desktop browser. Commit often.
- Credit Towball for the music wherever it ships.
