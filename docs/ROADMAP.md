# Roadmap, as small prompts

Each item can be pasted into a fresh Claude Code session on its own.

## Done
- [x] **1. Planet.** Radius 42 m sphere with hills, a river that loops the whole world, three bridges, six regions, dirt yard, stepping-stone paths.
- [x] **2. Lawn.** Short swaying grass that bends around the player and shortens where sheep graze.
- [x] **3. Sky.** Ray-marched cumulus, neighbour planet with rings, stars, Morning / Golden Hour / Night with smooth change.
- [x] **4. Home base.** Barn, Wool Press, Bramble's stall, workbench, Cuddle Pen, nest, campfire with embers, windmill, fences, lamps, sunflowers.
- [x] **5. Player.** First-person walking on a ball, jump, run, collisions, bridges.
- [x] **6. Tools.** Vacuum (suck and blow), shears, feed hand.
- [x] **7. Sheep.** 20 kinds in five rarities, growing wool, hopping, grazing, rolling when huge, stepping aside, sleeping at night.
- [x] **8. Economy.** Bag, selling, bounce pad, food, six upgrades, dyes, special orders, goals, saving.
- [x] **9. Zoology.** Sheep book, discovery, friendship, followers, crossbreeding, Cloud Eggs, weather sheep talents.
- [x] **10. Sound.** Towball music per time of day, wind, chimes, river, fire, baas, tool sounds.
- [x] **11. Checks.** Headless screenshots, scripted playtest, build smoke test.
- [x] **11b. Graphics pass.** New picture pipeline, wood/stone/plaster/dirt detail, bark, combed grass, oval leaves, plush wool, clear river with rocks, richer golden hour, sharpness floor.

- [x] **12. Second art pass.** One painted matte style (no gloss), warm palette (`harmonize` in `util.js`), lime painted grass, bunched flowers, sculpted cumulus that thin to cirrus at dusk, indigo nights. Planet radius is now 54 m; the ringed neighbour is gone.
- [x] **13. Living clock.** Time runs by itself (`KEYS` in `sky.js`); the toggle buttons and quality setting are gone. Sleep in the barn to skip the night.
- [x] **14. Raising sheep.** Love, food and water needs, pasture with gate and troughs, toys, natural pairing, luring with food. Replaces the Cuddle Pen, shears, bumping, bounce pad and Wool Press.
- [x] **15. Yarn.** Spinning wheel, then sell at Bramble's stall.
- [x] **16. Doors.** Enterable barn, mill locked behind Bramble's key.

- [x] **17. Woolworld.** Name, logos, icon, thumbnails, new type and stitched interface.
- [x] **18. Sky from below.** Clouds rebuilt in 3D on a curved layer.
- [x] **19. Plant catalogue and Plant Lab.** 20 trees, 19 bushes, groves per region.
- [x] **19b. Design Lab.** Replaced the catalogue with 6 trees, 6 bushes and 6 flowers, seven versions of each, picked side by side.
- [x] **20. Freedom.** Empty hands, walk through bushes, wade rivers, readable region stones.
- [x] **21. Balance pass.** Price curve, trough portions, off-screen care, slower pasture lambs.

- [x] **21b. Trees, round two.** From the owner's picks: oak 2, cherry 5, maple 2, pine 7 (crooked and straight), willow 5. Seven relatives of each, all growing mixed. Wisteria removed.

- [x] **21c. Plants, round three.** One tree family in three skins, liked bushes and flowers only, three regions, same detail near and far.
- [x] **21d. Hands and carrying.** Real hand mesh, bucket, basket and vacuum as world objects, slots to buy, water puts out fire, picture hotbar, one pill style.

## Up next
- [ ] **21e. Design round for sheep, props and buildings.** Same seven-version lab once the owner asks.
- [ ] **22. Real-machine tuning.** Play for ten minutes on the owner's laptop. Note anything that feels too slow, too dear or too easy. Adjust `state.js` prices and `flock.js` growth and love rates.
- [ ] **23. More villagers.** One per region with a line of dialogue, a small request and a shelf of one special item. Reuse the `bramble()` pattern in `homestead.js`.
- [ ] **24. Decorating.** Buy fences, lamps, flower beds and place them in the yard.
- [ ] **25. Sheep moods.** Favourite food per kind, shown in the book after you find it.
- [ ] **26. Photo mode.** Hide the HUD, free camera, save a picture, use it as the book plate.
- [ ] **27. Seasons.** Autumn leaves and snow as more `KEYS` rows in `sky.js`.
- [ ] **28. Gamepad support.**
