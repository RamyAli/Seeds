# Seed Soil · 1 — inside (website section)

A square (1:1), text-free, real-time WebGL section. The device floats on a dark Loam stage, a
scan line turns its shell to glass, and it separates into a vertical stack of futuristic internals,
then reassembles. It loops every 16 s.

**Stack, bottom to top:** unibody housing (with a copper wireless-charging coil and a hyperspectral
camera) · solid-state battery (glass casing, glowing cell edges) · sensor core (soil chamber, laser
emitter ring, MEMS spectrometer, gold electrodes, glass substrate with light traces) · logic board
(chiplet SoC, stacked memory, glowing traces) · graphene heat-spreader lattice · micro-LED display ·
cover glass and bezel. The outside uses the Figma views. The internals are a design concept.

## Drop it into a page

```html
<script type="importmap">{ "imports": { "three": "/path/to/inside-section/vendor/three.module.js" } }</script>
<section id="seed-inside" style="width:min(1080px,100%);aspect-ratio:1/1"></section>
<script type="module">
  import { mountSeedInside } from '/path/to/inside-section/section.js';
  mountSeedInside(document.getElementById('seed-inside'));
</script>
```

- Size: 1080 × 1080 at full size (FHD square). It scales to any width, renders at up to 2× pixel ratio,
  and keeps a 1:1 ratio.
- Interaction: the stack leans toward the pointer, and dragging spins it with inertia.
- It pauses when scrolled off-screen or when the tab is hidden.
- `prefers-reduced-motion`: shows the exploded stack, held still.
- Options: `mountSeedInside(el, { loop: 16, interactive: true, pixelRatio })`. The returned handle has
  `play()`, `pause()`, `setTime(t)` and `dispose()`.
- Everything is local (three.js r170 is vendored). No CDN or fonts are needed.

Preview: serve the repo root (`python3 -m http.server`) and open `/web/inside-section/`.
