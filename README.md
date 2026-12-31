# eguiana-web

The project site for Eguiana, a component workbench for egui. It lives at https://eguiana.iasbuilt.com and holds the site pages, the brand kit and the app design renders...

It's plain HTML and CSS with a little JS, served by GitHub Pages straight from `main`, so there's no build step.

## What's where

- `index.html`, `design/`, `brand/`, `icons/`, `docs/`, `404.html`: the pages.
- `design/boards/` and `brand/boards/`: the design boards as HTML. The PNGs in `assets/renders/` and `assets/brand/renders/` are screenshots of these.
- `assets/brand/`: logo lockups (SVG and PNG) and the app icons for macOS (.icns), Windows (.ico) and Linux (hicolor).
- `assets/icons/`: the icon set, 24 px and 16 px SVGs, sprites and `icons.json`. See `assets/icons/LICENSE.txt`.
- `assets/tokens/`: colour, type, spacing and motion tokens as CSS variables and JSON, with the measured contrast of every pair.
- `downloads/eguiana-brand-kit.zip`: everything above in one file.

## Previewing

Any static file server pointed at the repo root works, for example `python3 -m http.server`, then open http://localhost:8000.
