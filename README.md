# Corlanes Hunts

A first-person open-world hunting game set around Fireweed Flats, northern British Columbia. Runs entirely in the browser (Three.js, no build step).

## Play locally

Browsers block ES modules opened straight from disk, so serve the folder:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Old / slow computers

There is one graphics setting, tuned to run on ordinary laptops. On weak hardware the game draws a slightly softer picture; it decides once, at start-up. To force that, add `?lowspec=1` to the address.

**Really old PCs** (4 GB of memory or less, two processor threads, or graphics from around 2015 and before) also get the short view: a wall of fog about 200 m out, with nothing drawn behind it (`src/core/viewLimit.js`). A weak PC that can't keep up switches it on by itself after a minute or so. There's a tick box in the pause menu, and `?fog=1` or `?fog=0` in the address forces it. Anything new that can be seen from far away should respect `game.viewCap` (0 = no limit).

## Keeping it smooth

Anything built the moment it is first seen makes the game stop for a beat, so `src/core/warmup.js` gets it all ready behind the loading bar. Three rules keep it that way:

- Never add a light while the game is running, and don't put one on something that gets hidden. All of them are made in `lamps()` in `src/core/warmup.js`; borrow one, or add it there.
- After adding or removing a file in `src/`, run `node tools/preload.mjs`. It updates the list in `index.html` of files to download right away. (The game still works without it, it just loads a little slower.)
- Work that takes more than a few milliseconds is done in small bites: see `paced()` and `beat()` in `src/world/regions.js`.

## The animals

Every surface on a building or road (siding, logs, brick, asphalt...) is a picture in `assets/textures/`, painted by `tools/surfaces/make.py`. The pictures are grey so one can be tinted any colour: see `Mats` in `src/world/buildings.js`. Shelves, racks and goods inside Corlanes come from `src/world/storefit.js`.

All the recorded sounds are packed into `assets/sounds/sounds.mp3` by `tools/sounds/make.py`, which also writes `src/data/soundMap.js`. The recordings are public domain (`tools/sounds/CREDITS.md`); guns, engines and monster voices are built by the script. `src/core/audio.js` plays them.

All the animals live in one file, `assets/models/animals.bin`. `tools/creatures/animals.py` sculpts them (size, build, coat, antlers: one line each near the top of the file), and `src/entities/animalModels.js` loads them. How they walk, run, sit and graze is in `src/entities/quadruped.js`. To change one, edit its line and run `python animals.py whitetail` from `tools/creatures` (it needs Python with numpy, scipy, scikit-image and bpy).
