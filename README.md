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

## Keeping it smooth

Anything built the moment it is first seen makes the game stop for a beat, so `src/core/warmup.js` gets it all ready behind the loading bar. Three rules keep it that way:

- Never add a light while the game is running, and don't put one on something that gets hidden. All of them are made in `lamps()` in `src/core/warmup.js`; borrow one, or add it there.
- After adding or removing a file in `src/`, run `node tools/preload.mjs`. It updates the list in `index.html` of files to download right away. (The game still works without it, it just loads a little slower.)
- Work that takes more than a few milliseconds is done in small bites: see `paced()` and `beat()` in `src/world/regions.js`.
