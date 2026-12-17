# Seed Soil · 1 — inside (website section)

A square (1:1), text-free, real-time [three.js](https://threejs.org) section on a white studio stage.
The device floats above a soft contact shadow. An orange scan plane turns its shell to glass, and the
device separates into a vertical stack of futuristic internals, then reassembles. It loops every 16 s.

**Stack, bottom to top:**
- unibody housing, with a copper wireless-charging coil and a hyperspectral camera
- solid-state battery: glass casing, lit cell edges
- sensor core: soil chamber, laser emitter ring, MEMS spectrometer, gold electrodes, and a glass
  substrate with orange traces
- logic board: chiplet SoC, stacked memory, orange traces
- graphene heat-spreader lattice
- micro-LED display
- cover glass and bezel

The outside uses the Figma views. The internals are a design concept.

## Drop it into a page

three.js comes from the official npm package on jsDelivr, pinned to r170, so the folder you host
only needs `section.js` and `assets/`.

```html
<script type="importmap">{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
} }</script>
<section id="seed-inside" style="width:min(1080px,100%);aspect-ratio:1/1;background:#fff"></section>
<script type="module">
  import { mountSeedInside } from '/path/to/inside-section/section.js';
  mountSeedInside(document.getElementById('seed-inside'));
</script>
```

If your site bundles three.js through npm (`npm i three@0.170.0`), drop the importmap. The bare
`three` and `three/addons/...` imports resolve the same way.

- Background: the canvas is transparent. The white comes from the section's own CSS background,
  so it also blends into off-white pages.
- Size: 1080 × 1080 at full size (FHD square). It scales to any width, renders at up to 2× pixel
  ratio, and keeps a 1:1 ratio.
- Interaction: the stack leans toward the pointer, and dragging spins it with inertia.
- It pauses when scrolled off-screen or when the tab is hidden.
- `prefers-reduced-motion`: shows the exploded stack, held still.
- Options: `mountSeedInside(el, { loop: 16, interactive: true, pixelRatio })`. The returned handle has
  `play()`, `pause()`, `setTime(t)` and `dispose()`.
- Optional, for embedding in a designed layout (used by [`../soil-section`](../soil-section)):
  - `restPose: { tilt, yaw }` stands the assembled device up to face the viewer.
  - `distance: [assembled, exploded]` sets the camera distances.
  - `reducedState: 'assembled'` sets what reduced motion shows.
  - `onFrame(handle)` runs after every rendered frame.
  - `handle.project(name)` returns `{ x, y }` in CSS px for the anchors `display`, `controlsTop`,
    `controlsBottom` and `chamber`.

Preview: serve the repo root (`python3 -m http.server`) and open `/web/inside-section/`.
