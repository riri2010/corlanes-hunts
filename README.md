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
