# Paraamba Story: source for the Shopify theme's homepage motion

A premium scroll experience built from **real images**, with no 3D. GSAP and Lenis drive it, and `npm run build` compiles it into:

```
shopify-theme/assets/paraamba-story.js   (~40 KB gzipped)
shopify-theme/assets/paraamba-story.css
```

## Run it on your store (Shopify CLI, on your Mac)

```bash
cd ~/Documents/GitHub/paraamba_naturals/paraamba-3d
npm install
npm run build                       # only after you change src/

cd ../shopify-theme
shopify theme dev --store j0byy1-p0  # live preview with your real products → http://127.0.0.1:9292
shopify theme push --store j0byy1-p0 --unpublished   # upload as a new, unpublished theme
```

`theme dev` uploads a temporary development theme and hot-reloads Liquid/CSS changes. Your live theme isn't touched.

Optional offline preview without Shopify: `npm run dev` renders the theme with liquidjs and `../products.csv` (open `/`, `/products/<handle>`, `/pages/contact`).

## Homepage sections (all real imagery)

| # | Section | Media |
|---|---|---|
| 1 | **Hero pack slider** (Agrumea-style): real packs slide, tilt and blur in, with a rotating circle-text arch, a giant product name and per-product colour | Transparent pack cutouts: `assets/pack-<handle>.webp` (4 shipped), or a product metafield `paraamba.cutout` (File). Falls back to the product photo |
| 2 | Manifesto: words light up | text |
| 3 | **Ingredient tour**: the camera zooms across one real photo (gud → elaichi → adrak → patti → kulhad) with English ⇄ Hindi scramble cards | `assets/hero-banner.jpg`, or *Tour photo* in the Customizer. Each Ingredient block has its own zoom point (x/y %) and zoom level |
| 4 | **Ritual film** (hidden until media is set): footage scrubbed frame by frame as you scroll | Frames in Content → Files (URL pattern with `{n}`, plus the frame count) **or** an uploaded video |
| 5 | Shop list with a cursor-following product photo and Ajax add to cart | product photos |
| 6 | Feature product (Super Gold Kadak) turning on a maroon background | product photo |
| 7 | Visit: Chayco cafés, live "Open now" (IST) | text |

Product page: drag to turn through the product's real photos (upload the angles in order: front, ¾, side, back…).

## Making the ritual film from a video

```bash
# 1. cut the clip into ~180 frames (1600px wide, WebP)
mkdir frames && ffmpeg -i chai.mp4 -vf "fps=24,scale=1600:-2" -c:v libwebp -quality 78 frames/chai-%03d.webp
# mobile set (900px)
mkdir frames-m && ffmpeg -i chai.mp4 -vf "fps=24,scale=900:-2" -c:v libwebp -quality 72 frames-m/chai-m-%03d.webp
```

2. Shopify Admin → Content → Files → upload all frames.
3. Copy the URL of `chai-001.webp` and replace `001` with `{nnn}`. Paste that into *Ritual film → Frame URL pattern*, then set *Number of frames*.

## Pack cutouts for the other products

Ginger, Super Gold and the Readymix packs have no cutout yet. Export transparent PNGs from the CorelDraw files, or let us cut them out from the renders. Then either:
- save them as `shopify-theme/assets/pack-<handle>.webp` and add the handle to `shipped_cutouts` in `sections/paraamba-story.liquid`, **or**
- add the product metafield `paraamba.cutout` (type: File) and upload the PNG per product. No code needed.

## Code map

- `src/main.js`: hero slider, ingredient tour camera, film scrubber, colour story, cursor, theme-editor support
- `src/style.css`: section styles (prefix `ps-`)
- `src/data/products.js`: per-product colours and labels (hero tint and arch colour)
- `src/shopify.js`: bridge to the theme's Ajax cart
- `src/fx/scramble.js`: English ⇄ Hindi text scramble
- `scripts/theme-preview.mjs`: offline Liquid preview and mock cart
