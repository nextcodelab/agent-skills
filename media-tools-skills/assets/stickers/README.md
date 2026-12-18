# Reusable stickers

## SVG reaction-labels pack 01

Editable, transparent-background local SVG assets at `svg/reaction-labels/`. Includes WAIT—WHAT?, PLOT TWIST, RECEIPTS, BIG FACT, NO WAY, HOLD UP, LEVEL UP, and OOPS! They use embedded vector shapes and system sans-serif fonts; no CDN, remote font, or external image is needed.

Use one sticker at a time, near the relevant spoken beat. Keep it clear of faces, existing title cards, captions, and platform UI safe areas. Treat humorous labels as editorial emphasis; remove one if it misrepresents the speaker or distracts from the point. The catalog records IDs and context tags. For future packs, add a unique ID, source/rights note if relevant, tags, intended timing/context, and update `catalog.json`.

These are original generic graphics, not screenshots, reaction photos, or sourced memes. Store externally sourced memes only when usage rights and provenance are documented.

## Transparent finance icons

Use the original RGBA PNGs in `png/finance-micro/` for short, contextual illustrations of market hours, trading, institutions, settlement, tokenization or liquidity. The shapes are generic illustrations rather than financial data or company marks. Keep them clear of faces and captions.

See `png/finance-micro/sticker-pack.json` for topic tags and provenance. Run `python draw_stickers.py` in that folder to regenerate the PNGs with Pillow.


## Shorts motion stickers

The original transparent stickers in `svg/shorts-motion/` and `png/shorts-motion/` include arrows, zoom, impact, replay, attempt counts, and red/green results. See `shorts-motion/catalog.json` for tags and both file paths. Regenerate with `python shorts-motion/generate.py` using Pillow and the bundled Barlow Condensed Black font.

Use a label only when the footage supports it. Keep it clear of faces and captions.
