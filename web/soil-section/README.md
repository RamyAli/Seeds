# Seed Soil · 1 — "Advanced sensing" section

This is the Figma section *Section* (node 4:382) built as a web section, with the live three.js device
from [`../inside-section`](../inside-section) in place of the flat product image.

- **Layout:** a frosted card on the aerial field photo. On the left are the eyebrow, the soil wordmark,
  the headline, the DS-01® "↑10x" stat and the footnote. On the right are the 3D device and three
  callouts (display screen, the controls, soil input chamber).
- **3D:** the device rests front-on in the slot the design gives the product image. It turns to glass,
  lies down into a 3/4 view and separates into its internal layers, then reassembles. The loop is
  16 s. You can drag it to spin it.
- **Callouts:** the text stays where the design puts it. The dashed leader lines are drawn each frame
  from the label to the part in 3D (`handle.project('display' | 'controlsTop' | 'controlsBottom' | 'chamber')`).
  At rest they sit on the design's lines. As the device comes apart they follow the screen, the
  cover and the sensor core.
- **Scaling:** from 1000 px wide up to the 1440 px card, everything scales with the card width, using
  design pixels via `--u`. Below 1000 px the card stacks: copy, then the device, then the callouts as
  a list without leader lines.
- **Reduced motion:** with `prefers-reduced-motion`, the device stays assembled and still, matching the
  design.
- **Before WebGL starts, or without it:** the design's flat product image (`assets/device-flat.png`)
  shows in the same slot.

## Files

- `index.html`: markup, styles and the mount script. three.js r170 loads from jsDelivr through the
  importmap, and the section imports `../inside-section/section.js`.
- `assets/`: Figma exports: `field.png` (background photo), `soil.svg` and
  `analyst-detective-device.svg` (wordmark), and `device-flat.png` (fallback).
- `fonts/`: Inter 300 and 400 (woff2, from `@fontsource/inter`, SIL OFL). The design's Helvetica labels
  use the system Helvetica, or fall back to Arial.

Preview: serve the repo root (`python3 -m http.server`) and open `/web/soil-section/`.
