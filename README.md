# Corlanes Hunts

A first-person open-world hunting game set around Fireweed Flats, northern British Columbia. Runs entirely in the browser (Three.js, no build step).

## Play locally

Browsers block ES modules opened straight from disk, so serve the folder:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Old / slow computers

The game detects weak hardware and starts on a lighter preset. To force it, add `?lowspec=1` to the address. Settings → Graphics quality → **Very Low (old laptops)** is the lightest option.
