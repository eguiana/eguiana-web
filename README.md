# eguiana-web

The project site for Eguiana, a bridge from Claude Design to egui components with a full component workbench around it. It lives at https://eguiana.iasbuilt.com and holds the site pages, the brand kit and the app design renders...

The headline is the design bridge. You draw a component in Claude Design, Eguiana measures the canvas into a spec, you write the egui widget against that spec, and parity measures the egui render back against the design, in numbers. The site's bridge page (`bridge/`) walks the loop with the real commands:

```sh
sb kit <packages> --project <project> --out <work>/kit
sb design unpack <export> --out <work>/unpacked --project <project> --json
sb design ingest <canvas> --out <work>/design --project <project> --registry <registry> --json
sb design export <work>/design --tokens <tokens> --out <work>/design --project <project> --json
sb design status <packages> --design <work>/design --project <project> --text --out <work>/status.txt
sb check <packages> --project <project> --design <work>/design --out <work>/check.json
```

The first real design through it is an icon set drawn in Claude Design: 88 icons, 550 instances in two themes at five sizes, a mean SSIM of 0.9956 against the design and no findings. The bridge page also says what isn't proved yet, so read that part too.

It's plain HTML and CSS with a little JS, served by GitHub Pages straight from `main`, so there's no build step. Every path is relative, so it works at the domain root and under `/eguiana-web/`.

## What's where

- `index.html`, `bridge/`, `design/`, `brand/`, `icons/`, `docs/`, `404.html`: the pages.
- `design/boards/` and `brand/boards/`: the design boards as HTML. The PNGs in `assets/renders/` and `assets/brand/renders/` are screenshots of these.
- `assets/brand/`: logo lockups (SVG and PNG) and the app icons for macOS (.icns), Windows (.ico) and Linux (hicolor).
- `assets/icons/`: the icon set, 24 px and 16 px SVGs, sprites and `icons.json`, released under MIT or Apache-2.0, at your option.
- `assets/tokens/`: colour, type, spacing and motion tokens as CSS variables and JSON, with the measured contrast of every pair.
- `downloads/eguiana-brand-kit.zip`: everything above in one file.

## Previewing

Any static file server pointed at the repo root works, for example `python3 -m http.server`, then open http://localhost:8000.

## Checking

`tools/check.sh` serves the repo at the root and under `/eguiana-web/` and walks every page and board in Chromium: dead links and 404s, text contrast in both themes, the focus ring on the header and footer, horizontal overflow at 390 px, svg content against its viewBox (hidden svgs included, measured from a visible copy), the header and footer logos against any parent that clips, and the logo PNGs against the aspect of their svg. It exits 1 on any failure and writes `out/report.json` plus screenshots under `out/`. I run it through the depot from the repo root:

```sh
busfactory depot run --profile pw --parcel 'out/**' -- sh tools/check.sh
```

What it doesn't cover: parent clipping only for the header and footer logos (the boards clip on purpose, like the iguana bleeding off the social card), text drawn inside an svg, colours in images, and contrast of disabled controls, which it reports but doesn't fail.
