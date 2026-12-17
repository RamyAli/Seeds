# Seed Soil · 1 — 40-second motion piece

A vertical (1080 × 1920, 30 fps) 3D product film for the Seed Soil field analyser, in the style of a
"device as portfolio" motion piece: the device floats in a studio, plugs in, powers on, and the
screen tells the story of one soil test.

**Output:** `seed-soil-motion.mp4`

## Storyboard

| Time | Device | Screen |
| --- | --- | --- |
| 0 – 2.4 s | Flies in from below, spinning from back to front (motion blur); USB-C cable clicks in | Off |
| 3.0 s | Ring burst + sparkles | CRT power-on line |
| 3.5 – 6 s | Resting three-quarter pose | Seed mark, "Seed Soil", probe calibration bar |
| 6 – 9.6 s | Camera pushes in on the soil chamber; soil pours in and fills the window | "Add soil to the chamber.", sample weight gauge to 18.4 g |
| 9.6 – 14.6 s | Chamber glows, scan light sweeps the sample | NIR spectrum, sensor checklist (moisture, temp, pH, N, P, K) |
| 14.6 – 26 s | Camera walks down the screen: pH → sliders → NPK → footer | Results dashboard (the Figma screen) builds piece by piece: pH 6.42, moist 32 %, temp 21 °C, NPK bars, note, `0247_FIELD-B.csv`, "Saved" banner |
| 27 – 33 s | Product turn: left side (wordmark) → back (orange panel, camera) → right side (controls) → front | Dashboard |
| 33 – 36.4 s | Settles | "Report sent to the field." with three field rows |
| 36.4 – 40 s | Ring burst, slow pull-out, fade | Seed logo, "From seed to signal." |

## How it's built

- `assets/face-*.png` — the six orthographic views from the Figma file `Seed`, section `imags`
  (node `119:480`), cropped to the device body (1336 × 1344 × 222 px).
- `index.html` — Three.js scene. The device is a rounded box textured with those six views. The
  front face is a live canvas: the display (746 × 990 px) and the soil chamber window are redrawn
  every frame, so the UI animates on the 3D device. Background, shadow, ring bursts, sparkles,
  grain and vignette are 2D canvases layered around the WebGL canvas.
- `soundtrack.py` — synthesised score + UI sound effects timed to the same events (no samples).
- Fonts: IBM Plex Mono, Newsreader, Schibsted Grotesk (OFL, from Google Fonts) and Inter.

Open `index.html?play` through a local server to watch it live, or `index.html?t=16` for one frame:

```bash
cd .. && python3 -m http.server 8765   # then open http://localhost:8765/motion/index.html?play
```

## Re-rendering

`window.SEED.renderFrame(i)` draws frame `i` (with motion blur on the fast moves). The render
script captures 1200 frames with Playwright and pipes them into ffmpeg, then the soundtrack is muxed:

```bash
node render.js video_silent.mp4        # needs the local server above and Playwright
python3 soundtrack.py soundtrack.wav
ffmpeg -i video_silent.mp4 -i soundtrack.wav -c:v copy -c:a aac -b:a 192k -shortest seed-soil-motion.mp4
```
