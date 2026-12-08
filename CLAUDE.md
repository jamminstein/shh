**What:** The landing page of SHH-1, a white noise machine for babies. Static HTML, CSS and one script; GitHub Pages serves it from `main` at https://jamminstein.github.io/shh/.
**Status:** Live since 2026-12-08.
**Next:** Nothing planned.

- This repo is public, because Pages needs it to be. Everything in it is served as it is, this file included: nothing private goes here.
- The page sells SHH-1 as a white noise machine and as nothing else. That is the brief and the joke: no other kind of instrument, product or maker is named in the copy, the code or the pictures. No price, no checkout, no reviews, no promises about sleep or health; the questions and the footer say plainly that it is a personal project and not for sale.
- `img/` and `sound/` are made, not edited: `python3 tools/site_assets.py` in the sibling project `../shh-1` writes them from the machine itself, so the page looks and sounds like it. `sound/sounds.json` tells `shh.js` where each sound is and how the mobile swings.
- Two pictures of the machine: `img/shh-1-float*.webp`, a mockup of it as an object with no background, which floats under the first section and rises with the breath (`--lift`, set by `shh.js`; still under reduced motion), and `img/shh-1*.webp`, the drawing from above with every control named.
- The look is the machine's screen, grown: its sky (`#a8c6e0`), its slate words, its five pendants, Quicksand for the type. The page gets dark as it is read down, sky to dusk to night.
- Nothing sounds before the first tap. To check a change without making a sound, serve the folder (`python3 -m http.server`) and, before clicking anything, send what would go to the speakers into an AnalyserNode instead.
