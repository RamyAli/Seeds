/*
 * Seed Soil · 1 — "inside" website section.
 * A square, text-free three.js scene on a white studio stage: the device floats, turns to glass,
 * and separates into a vertical stack of futuristic internals, then reassembles. Loops forever.
 * The canvas is transparent, so the section's own (white) background shows through.
 *
 *   import { mountSeedInside } from './section.js';
 *   mountSeedInside(document.querySelector('#seed-inside'));
 *
 * Options: { base: './' (asset path), loop: 16 (seconds), interactive: true,
 *            restPose: { tilt, yaw } (stand the assembled device up to face the viewer; it lies down
 *                      into the 3/4 view as it separates), distance: [assembled, exploded] camera distance,
 *            reducedState: 'exploded' | 'assembled' (what prefers-reduced-motion shows),
 *            onFrame(handle) (called after every rendered frame) }
 * The returned handle has setTime(t) (freeze at a time, for stills), play(), pause(), dispose(),
 * and project(name) -> { x, y } in CSS px inside the host for the anchors 'display', 'controlsTop',
 * 'controlsBottom' and 'chamber' (e.g. to draw HTML callout lines that follow the parts).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const PX = 1 / 1000;
const FACE = { w: 1336, h: 1344, d: 222 };
const DW = FACE.w * PX, DH = FACE.h * PX, DD = FACE.d * PX;
const GL = { x0: 38, y0: 36, x1: 992, y1: 1306 };
const WIN = { x: 1072, y: 940, w: 186, h: 281 };
const ORANGE = 0xDE6538, HOT = 0xff6a2a, SHOOT = 0x9DBF6A;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, a, b) => clamp((t - a) / (b - a));
const eIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eIO2 = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const fx = px => (px - FACE.w / 2) * PX;
const fy = py => (FACE.h / 2 - py) * PX;
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function loadImg(src) { return new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; }); }
function rrShape(x0, y0, x1, y1, r, P = THREE.Shape) {
  const s = new P(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
}
function planarUV(geo, x0, y0, x1, y1, flipX = false) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { let u = (p.getX(i) - x0) / (x1 - x0); if (flipX) u = 1 - u; uv.setXY(i, u, (p.getY(i) - y0) / (y1 - y0)); }
  uv.needsUpdate = true;
}

export async function mountSeedInside(host, opts = {}) {
  const base = opts.base ?? new URL('.', import.meta.url).href;
  const LOOP = opts.loop ?? 16;
  const interactive = opts.interactive ?? true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const restPose = opts.restPose ?? null;
  const [dist0, dist1] = opts.distance ?? [4.6, 7.6];
  const still = reduced ? (opts.reducedState === 'assembled' ? 0 : 1) : null;   // reduced motion: held explode amount

  const faces = {};
  await Promise.all(['front', 'back', 'left', 'right', 'top', 'bottom'].map(async k => { faces[k] = await loadImg(`${base}assets/face-${k}.png`); }));

  /* ───────── renderer ───────── */
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserveDrawingBuffer, powerPreference: 'high-performance' });
  renderer.setClearColor(0xffffff, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;   // keeps whites white and brand colours true
  renderer.toneMappingExposure = 1.0;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();           // no background: transparent over the white section
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;   // materials that need their own reflection strength set envMap: envTex (envMapIntensity only applies then)
  scene.environmentIntensity = 0.9;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  // bright studio: soft sky/ground fill, a key from the upper left, a cool back rim
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d2c8, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(-3, 5, 2.5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xfff4ec, 0.7); fill.position.set(4, 2, 3); scene.add(fill);
  const rimL = new THREE.DirectionalLight(0xe8eef5, 1.0); rimL.position.set(3, 1, -4); scene.add(rimL);

  /* ───────── shared materials ───────── */
  const planeSolid = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const planeGlass = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.5, metalness: 0.2 }, o));
  // "lit" accents: solid colour that brightens, no bloom (it would vanish on white)
  const glow = (color, intensity = 0.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
  const glass = (o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: 0xe9edf0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 1.4, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }, o));
  // fresnel edge line for "x-ray" shells: warm grey ink, normal blending (reads on white)
  const rimMat = (color = 0x8c8279, power = 2.4, strength = 0.9) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uPow: { value: power }, uStr: { value: strength }, uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      #include <clipping_planes_pars_vertex>
      void main(){ vec4 mvPosition = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mvPosition.xyz);
      #include <clipping_planes_vertex>
      gl_Position = projectionMatrix*mvPosition; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uPow; uniform float uStr; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      #include <clipping_planes_pars_fragment>
      void main(){
      #include <clipping_planes_fragment>
      float f = pow(1.-abs(dot(normalize(vN),normalize(vV))), uPow); gl_FragColor = vec4(uColor, clamp(f*uStr*uOpacity, 0., 1.));
      #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, clippingPlanes: [planeGlass],
  });
  // soft contact shadow (a blurred ellipse on the floor; cheaper and softer than shadow maps)
  const shadowTex = (() => { const c = mkCanvas(256, 256), g = c.getContext('2d'); const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(40,34,30,0.55)'); r.addColorStop(0.45, 'rgba(40,34,30,0.22)'); r.addColorStop(1, 'rgba(40,34,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return tex(c); })();

  /* ───────── device + layers ───────── */
  const stage = new THREE.Group(); scene.add(stage);         // pointer parallax / drag
  stage.rotation.order = 'YXZ';                              // tilt toward the viewer, then turn
  const device = new THREE.Group(); stage.add(device);       // lies flat: front face up
  device.rotation.x = -Math.PI / 2;
  const layers = [];   // { group, z (exploded local z), delay }
  const L = (z, delay) => { const g = new THREE.Group(); device.add(g); layers.push({ group: g, z, delay }); return g; };
  const animated = []; // per-frame callbacks (t, explode, xray)

  /* 1 — unibody housing: real exterior, wireless coil + hyperspectral camera inside */
  const housing = L(-1.45, 0.0);
  {
    const sideTex = {}; for (const k of ['left', 'right', 'top', 'bottom']) { const c = mkCanvas(faces[k].width, faces[k].height); c.getContext('2d').drawImage(faces[k], 0, 0); sideTex[k] = tex(c); }
    const hide = new THREE.MeshBasicMaterial({ visible: false });
    const sm = k => std({ map: sideTex[k], roughness: 0.55, metalness: 0.15, clippingPlanes: [planeSolid] });
    const frame = new THREE.Mesh(new RoundedBoxGeometry(DW, DH, DD, 6, 0.034), [sm('right'), sm('left'), sm('top'), sm('bottom'), hide, hide]);
    housing.add(frame);
    const frameRim = new THREE.Mesh(new RoundedBoxGeometry(DW, DH, DD, 6, 0.034), rimMat(0x8c8279, 3.2, 1.0)); housing.add(frameRim);
    const backC = mkCanvas(FACE.w, FACE.h); backC.getContext('2d').drawImage(faces.back, 0, 0);
    const bGeo = new THREE.ExtrudeGeometry(rrShape(-DW / 2 + 0.004, -DH / 2 + 0.004, DW / 2 - 0.004, DH / 2 - 0.004, 0.032), { depth: 0.012, bevelEnabled: false, curveSegments: 10 });
    planarUV(bGeo, -DW / 2, -DH / 2, DW / 2, DH / 2, true);
    const back = new THREE.Mesh(bGeo, [std({ map: tex(backC), roughness: 0.55, side: THREE.DoubleSide }), std({ color: 0x1b1918, metalness: 0.7, roughness: 0.35 })]);
    back.position.z = -DD / 2 + 0.002; housing.add(back);
    // inner floor: bead-blasted aluminium with a fine engraved grid
    const ic = mkCanvas(1024, 1024), ig = ic.getContext('2d'); ig.fillStyle = '#d9d6d1'; ig.fillRect(0, 0, 1024, 1024);
    ig.strokeStyle = 'rgba(222,101,56,0.35)'; ig.lineWidth = 1; for (let i = 0; i <= 1024; i += 32) { ig.beginPath(); ig.moveTo(i, 0); ig.lineTo(i, 1024); ig.stroke(); ig.beginPath(); ig.moveTo(0, i); ig.lineTo(1024, i); ig.stroke(); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(DW - 0.03, DH - 0.03), std({ map: tex(ic), metalness: 0.6, roughness: 0.45 }));
    floor.position.z = -DD / 2 + 0.0145; housing.add(floor);
    // wireless charging coil: copper spiral
    const pts = []; const turns = 13, r0 = 0.07, r1 = 0.33;
    for (let i = 0; i <= turns * 64; i++) { const a = i / 64 * Math.PI * 2, r = r0 + (r1 - r0) * i / (turns * 64); pts.push(new THREE.Vector3(-0.16 + Math.cos(a) * r, -0.02 + Math.sin(a) * r, -DD / 2 + 0.022)); }
    const copper = std({ color: 0xc8743f, metalness: 1, roughness: 0.28, emissive: HOT, emissiveIntensity: 0 });
    const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 64, 0.0055, 6, false), copper); housing.add(coil);
    const ferrite = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.006, 64), std({ color: 0x111111, roughness: 0.7 })); ferrite.rotation.x = Math.PI / 2; ferrite.position.set(-0.16, -0.02, -DD / 2 + 0.016); housing.add(ferrite);
    animated.push((t, E) => { copper.emissiveIntensity = 0.12 * E * (0.6 + 0.4 * Math.sin(t * 2.2)); });
    // hyperspectral camera: sapphire lens with an emitter ring
    const cam = new THREE.Group(); cam.position.set(fx(1336 - 70), fy(112), -DD / 2 + 0.035); housing.add(cam);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 48), std({ color: 0x141414, metalness: 0.8, roughness: 0.25 })); body.rotation.x = Math.PI / 2; cam.add(body);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.036, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x1a0f2a, roughness: 0.02, metalness: 0.3, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, envMapIntensity: 2.4 }));
    lens.rotation.x = -Math.PI / 2; lens.position.z = 0.023; cam.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.0035, 8, 64), glow(HOT, 0.8)); ring.position.z = 0.024; cam.add(ring);
  }

  /* 2 — solid-state battery: glass casing, glowing cell stack */
  const battery = L(-0.92, 0.06);
  const BAT = { x0: -0.6, y0: -0.6, x1: 0.3, y1: -0.07, z: -0.03, d: 0.06 };
  {
    const cx = (BAT.x0 + BAT.x1) / 2, cy = (BAT.y0 + BAT.y1) / 2, w = BAT.x1 - BAT.x0, h = BAT.y1 - BAT.y0;
    const casing = new THREE.Mesh(new RoundedBoxGeometry(w, h, BAT.d, 4, 0.012), glass({ opacity: 0.16, color: 0xdfe6ec, envMapIntensity: 1 }));
    casing.position.set(cx, cy, BAT.z); battery.add(casing);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, BAT.d)), new THREE.LineBasicMaterial({ color: 0x9a918a, transparent: true, opacity: 0.7 }));
    edges.position.copy(casing.position); battery.add(edges);
    const cells = [];
    const cc = mkCanvas(512, 256), cg = cc.getContext('2d'); cg.fillStyle = '#0d0d0e'; cg.fillRect(0, 0, 512, 256);
    cg.strokeStyle = '#2a2a2c'; for (let x = 0; x < 512; x += 16) { cg.beginPath(); cg.moveTo(x, 0); cg.lineTo(x, 256); cg.stroke(); }
    const cellTex = tex(cc);
    for (let i = 0; i < 9; i++) {
      const z = BAT.z - BAT.d / 2 + 0.008 + i * 0.0055;
      const cell = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, h - 0.05, 0.0028), std({ map: cellTex, metalness: 0.6, roughness: 0.4 }));
      cell.position.set(cx, cy, z); battery.add(cell);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w - 0.048, 0.004, 0.003), glow(i % 3 ? SHOOT : HOT, 0));
      edge.position.set(cx, cy + (h - 0.05) / 2, z); battery.add(edge);
      const edge2 = edge.clone(); edge2.material = edge.material; edge2.position.y = cy - (h - 0.05) / 2; battery.add(edge2);
      cells.push(edge.material);
    }
    const bus = std({ color: 0xc8743f, metalness: 1, roughness: 0.3 });
    [-0.06, 0.06].forEach(dx => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, BAT.d + 0.01), bus); b.position.set(BAT.x1 - 0.12 + dx, BAT.y1 + 0.01, BAT.z); battery.add(b); });
    animated.push((t, E) => { cells.forEach((m, i) => { const wave = 0.5 + 0.5 * Math.sin(t * 3 - i * 0.7); m.emissiveIntensity = (0.2 + 0.9 * wave) * (0.3 + 0.7 * E); }); });
  }

  /* 3 — sensor core: glass substrate, soil chamber, laser emitter ring, MEMS spectrometer, electrodes */
  const core = L(-0.38, 0.12);
  const CH = { cx: fx(WIN.x + WIN.w / 2), cy: fy(WIN.y + WIN.h / 2) - 0.01, w: 0.205, h: 0.31, d: 0.16, z: 0.008 };
  {
    // glass substrate with orange traces converging on the chamber
    const sc = mkCanvas(1024, 1024), sg = sc.getContext('2d'); sg.clearRect(0, 0, 1024, 1024);
    const tx = (CH.cx / DW + 0.5) * 1024, ty = (0.5 - CH.cy / DH) * 1024;
    sg.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const sx = hash(i * 3.1) * 700 + 40, sy = hash(i * 5.7) * 980 + 20;
      sg.strokeStyle = `rgba(${210 + Math.floor(hash(i) * 30)},${90 + Math.floor(hash(i) * 30)},50,${0.5 + hash(i * 2) * 0.5})`; sg.lineWidth = 1.5 + hash(i * 9) * 2;
      sg.beginPath(); sg.moveTo(sx, sy); const mx = sx + (tx - sx) * 0.6; sg.lineTo(mx, sy); sg.lineTo(mx + (ty - sy > 0 ? 1 : -1) * 0, ty + (hash(i) - 0.5) * 120); sg.lineTo(tx - 80, ty + (hash(i) - 0.5) * 120); sg.stroke();
      sg.fillStyle = 'rgba(222,101,56,1)'; sg.beginPath(); sg.arc(sx, sy, 3, 0, 7); sg.fill();
    }
    const subTex = tex(sc);
    const sub = new THREE.Mesh(new THREE.PlaneGeometry(DW - 0.06, DH - 0.06), new THREE.MeshBasicMaterial({ map: subTex, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    sub.position.z = -0.07; core.add(sub);
    const subGlass = new THREE.Mesh(new RoundedBoxGeometry(DW - 0.06, DH - 0.06, 0.008, 2, 0.02), glass({ opacity: 0.12, color: 0xe4e9ee, envMapIntensity: 0.9 })); subGlass.position.z = -0.075; core.add(subGlass);
    animated.push((t, E) => { sub.material.opacity = 0.3 + 0.6 * E * (0.8 + 0.2 * Math.sin(t * 4)); });
    // chamber: glass vessel + soil
    const cup = new THREE.Mesh(new RoundedBoxGeometry(CH.w, CH.h, CH.d, 4, 0.024), glass({ opacity: 0.25, color: 0xf2f4f6 }));
    cup.position.set(CH.cx, CH.cy, CH.z); core.add(cup);
    const n = 2600, soil = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), std({ roughness: 0.95, metalness: 0 }), n);
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), pal = [0x4a2f1f, 0x5a3a26, 0x3a2418, 0x6b4630, 0x2f1d13, 0xb9a48c];
    for (let i = 0; i < n; i++) {
      const s = 0.0035 + hash(i * 1.7) * 0.0055 * (hash(i * 3.1) > 0.95 ? 2.2 : 1);
      m4.makeScale(s, s * (0.7 + hash(i + 5) * 0.4), s).setPosition(CH.cx + (hash(i) - 0.5) * (CH.w - 0.03), CH.cy - CH.h / 2 + 0.012 + hash(i + 77) * CH.h * 0.72, CH.z + (hash(i + 31) - 0.5) * (CH.d - 0.03));
      soil.setMatrixAt(i, m4); soil.setColorAt(i, col.setHex(pal[Math.floor(hash(i + 9) * (hash(i + 4) > 0.9 ? 6 : 5))]));
    }
    core.add(soil);
    // laser emitter ring (rounded-rect halo) with beams crossing the sample
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 10, 96), std({ color: 0x1a1a1a, metalness: 0.9, roughness: 0.25 }));
    halo.scale.set(CH.w * 0.78, CH.h * 0.68, 1); halo.position.set(CH.cx, CH.cy, CH.z); core.add(halo);
    const beams = [], nodes = [];
    const beamMat = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, p = new THREE.Vector3(CH.cx + Math.cos(a) * CH.w * 0.78, CH.cy + Math.sin(a) * CH.h * 0.68, CH.z);
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 8), glow(HOT, 0.6)); node.position.copy(p); core.add(node); nodes.push(node);
      const b = (i + 5) % 12, q = new THREE.Vector3(CH.cx + Math.cos(b / 12 * Math.PI * 2) * CH.w * 0.78, CH.cy + Math.sin(b / 12 * Math.PI * 2) * CH.h * 0.68, CH.z);
      const len = p.distanceTo(q), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, len, 6), beamMat.clone());
      beam.position.copy(p).lerp(q, 0.5); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()); core.add(beam); beams.push(beam);
    }
    // MEMS spectrometer under the chamber: iridescent diffraction grating
    const gc = mkCanvas(256, 256), gg = gc.getContext('2d');
    for (let x = 0; x < 256; x++) { gg.fillStyle = `hsl(${(x / 256) * 300},80%,${45 + 15 * Math.sin(x * 0.9)}%)`; gg.fillRect(x, 0, 1, 256); }
    const spec = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.014), [std({ color: 0x111111 }), std({ color: 0x111111 }), std({ color: 0x111111 }), std({ color: 0x111111 }),
      new THREE.MeshPhysicalMaterial({ map: tex(gc), metalness: 1, roughness: 0.15, iridescence: 1, envMapIntensity: 1.8 }), std({ color: 0x111111 })]);
    spec.position.set(CH.cx, CH.cy, CH.z - CH.d / 2 - 0.012); core.add(spec);
    // electrodes: gold needles with glowing tips
    const gold = std({ color: 0xe0b060, metalness: 1, roughness: 0.22 });
    const holder = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.035, 0.06, 3, 0.012), std({ color: 0x151515, metalness: 0.6, roughness: 0.3 }));
    holder.position.set(CH.cx, CH.cy + CH.h / 2 + 0.03, CH.z); core.add(holder);
    const tips = [];
    [-0.045, 0, 0.045].forEach(dx => {
      const nd = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.22, 12), gold); nd.position.set(CH.cx + dx, CH.cy + CH.h / 2 - 0.1, CH.z); core.add(nd);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 8), glow(SHOOT, 0.6)); tip.position.set(CH.cx + dx, CH.cy + CH.h / 2 - 0.21, CH.z); core.add(tip); tips.push(tip.material);
    });
    animated.push((t, E) => {
      const on = E;
      beams.forEach((b, i) => { b.material.opacity = on * clamp(0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin(t * 5 + i * 1.7), 3)); });
      nodes.forEach(nd => { nd.material.emissiveIntensity = 0.3 + 0.7 * on; });
      tips.forEach((m, i) => { m.emissiveIntensity = 0.3 + 0.8 * on * (0.5 + 0.5 * Math.sin(t * 6 + i)); });
    });
  }

  /* 4 — logic board: black PCB with light-carrying traces, chiplet SoC, stacked memory */
  const board = L(0.12, 0.18);
  const PCB = { x0: -0.6, y0: 0.0, x1: 0.62, y1: 0.6, z: 0.04, d: 0.012 };
  {
    const pw = PCB.x1 - PCB.x0, ph = PCB.y1 - PCB.y0, cw = 1600, chh = Math.round(1600 * ph / pw);
    const base = mkCanvas(cw, chh), bg = base.getContext('2d');
    bg.fillStyle = '#0b0b0c'; bg.fillRect(0, 0, cw, chh);
    for (let i = 0; i < 3000; i++) { bg.fillStyle = `rgba(255,255,255,${hash(i) * 0.04})`; bg.fillRect(hash(i * 2) * cw, hash(i * 3) * chh, 2, 2); }
    const em = mkCanvas(cw, chh), eg = em.getContext('2d'); eg.fillStyle = '#000'; eg.fillRect(0, 0, cw, chh);
    const trace = (g, i, col, w) => {
      let x = Math.round(hash(i * 5.1) * cw / 8) * 8, y = Math.round(hash(i * 7.3) * chh / 8) * 8;
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { if (k % 2) y += (hash(i * 11 + k) - 0.5) * 360; else x += (hash(i * 13 + k) - 0.5) * 520; g.lineTo(x, y); if (hash(i + k) > 0.5) { x += 24; y += 24; g.lineTo(x, y); } }
      g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(x, y, w * 1.6, 0, 7); g.fill();
    };
    for (let i = 0; i < 150; i++) trace(bg, i, '#2a2724', 3);
    for (let i = 0; i < 70; i++) trace(eg, i * 3 + 1, i % 5 ? '#ff6a2a' : '#9DBF6A', 2.2);
    const baseTex = tex(base), emTex = tex(em);
    const emisMat = std({ map: baseTex, emissiveMap: emTex, emissive: 0xffffff, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.35 });
    const edge = std({ color: 0x141414 });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, PCB.d), [edge, edge, edge, edge, emisMat, edge]);
    pcb.position.set((PCB.x0 + PCB.x1) / 2, (PCB.y0 + PCB.y1) / 2, PCB.z); board.add(pcb);
    animated.push((t, E) => { emisMat.emissiveIntensity = 0.5 + 0.9 * E * (0.7 + 0.3 * Math.sin(t * 2.6)); emTex.offset.x = 0; });
    const top = PCB.z + PCB.d / 2;
    // chiplet SoC: substrate + 4 dies + titanium lid ring
    const soc = new THREE.Group(); soc.position.set(-0.26, 0.32, top); board.add(soc);
    const subs = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.24, 0.01, 2, 0.006), std({ color: 0x2b2420, metalness: 0.3, roughness: 0.5 })); subs.position.z = 0.005; soc.add(subs);
    const dieMat = new THREE.MeshPhysicalMaterial({ color: 0x15151a, metalness: 0.9, roughness: 0.12, iridescence: 0.7, envMapIntensity: 1.6 });
    [[-0.05, 0.05, 0.08, 0.08], [0.05, 0.05, 0.08, 0.08], [-0.05, -0.05, 0.08, 0.08], [0.05, -0.05, 0.08, 0.08]].forEach(([x, y, w, h]) => { const d = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008), dieMat); d.position.set(x, y, 0.014); soc.add(d); });
    const core0 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.009), glow(HOT, 1)); core0.position.set(0, 0, 0.0145); soc.add(core0);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.006, 8, 4), std({ color: 0xbfc3c7, metalness: 1, roughness: 0.2 })); lid.rotation.z = Math.PI / 4; lid.scale.set(1, 1, 1); lid.position.z = 0.012; soc.add(lid);
    animated.push((t, E) => { core0.material.emissiveIntensity = 0.4 + 0.8 * E * (0.6 + 0.4 * Math.sin(t * 3.4)); });
    // stacked memory (HBM-style towers)
    for (let k = 0; k < 2; k++) for (let j = 0; j < 6; j++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.006), j % 2 ? std({ color: 0x1b1b1d, metalness: 0.8, roughness: 0.25 }) : std({ color: 0x3a3a40, metalness: 0.9, roughness: 0.2 }));
      m.position.set(-0.04 + k * 0.09, 0.32, top + 0.004 + j * 0.0065); board.add(m);
    }
    // power stages, passives (instanced), antenna flex in gold, speaker with orange membrane
    const nP = 260, pas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ roughness: 0.4, metalness: 0.6 }), nP);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < nP; i++) {
      const x = PCB.x0 + 0.03 + hash(i * 4.7) * (pw - 0.06), y = PCB.y0 + 0.03 + hash(i * 8.1) * (ph - 0.06);
      if (Math.abs(x + 0.26) < 0.16 && Math.abs(y - 0.32) < 0.16) { pas.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
      const big = hash(i * 2.2) > 0.85, w = big ? 0.022 : 0.011, h = big ? 0.012 : 0.006;
      m4.makeScale(hash(i) > 0.5 ? w : h, hash(i) > 0.5 ? h : w, big ? 0.012 : 0.006).setPosition(x, y, top + 0.004);
      pas.setMatrixAt(i, m4); pas.setColorAt(i, col.setHex([0x8a8f96, 0x1c1c1c, 0xc8743f, 0x2c2c30][Math.floor(hash(i * 3.3) * 4)]));
    }
    board.add(pas);
    const flex = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.002), std({ color: 0xd9a24a, metalness: 1, roughness: 0.3 })); flex.position.set(-0.05, PCB.y1 - 0.025, top + 0.002); board.add(flex);
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.028, 48), std({ color: 0x151515, metalness: 0.7, roughness: 0.3 })); spk.rotation.x = Math.PI / 2; spk.position.set(fx(1165), fy(160), top + 0.02); board.add(spk);
    const mem = new THREE.Mesh(new THREE.CircleGeometry(0.048, 48), std({ color: ORANGE, roughness: 0.6, emissive: HOT, emissiveIntensity: 0.1 })); mem.position.set(fx(1165), fy(160), top + 0.035); board.add(mem);
  }

  /* 5 — graphene heat-spreader lattice (see-through) */
  const spreader = L(0.5, 0.24);
  {
    const c = mkCanvas(1024, 1024), g = c.getContext('2d'); g.clearRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 2.5;
    const r = 18, hw = Math.sqrt(3) * r;
    for (let y = -r; y < 1024 + r; y += r * 1.5) for (let x = -hw; x < 1024 + hw; x += hw) {
      const ox = (Math.round(y / (r * 1.5)) % 2) * hw / 2; g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(x + ox + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke();
    }
    const lat = tex(c);
    const sh = rrShape(-DW / 2 + 0.05, -DH / 2 + 0.05, DW / 2 - 0.05, DH / 2 - 0.05, 0.03);
    const geo = new THREE.ShapeGeometry(sh, 8); planarUV(geo, -DW / 2, -DH / 2, DW / 2, DH / 2);
    const mat = new THREE.MeshBasicMaterial({ map: lat, color: 0x6f6862, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const plate = new THREE.Mesh(geo, mat); plate.position.z = 0.072; spreader.add(plate);
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(sh.getPoints(16)), new THREE.LineBasicMaterial({ color: HOT, transparent: true, opacity: 0 }));
    outline.position.z = 0.072; spreader.add(outline);
    animated.push((t, E) => { mat.opacity = 0.32 * E * (0.85 + 0.15 * Math.sin(t * 1.7)); outline.material.opacity = 0.9 * E; });
  }

  /* 6 — micro-LED display module */
  const display = L(0.9, 0.3);
  const glassW = (GL.x1 - GL.x0) * PX, glassH = (GL.y1 - GL.y0) * PX, gcx = fx((GL.x0 + GL.x1) / 2), gcy = fy((GL.y0 + GL.y1) / 2);
  let displayMat;
  {
    const c = mkCanvas(GL.x1 - GL.x0, GL.y1 - GL.y0), g = c.getContext('2d'); g.drawImage(faces.front, GL.x0, GL.y0, c.width, c.height, 0, 0, c.width, c.height);
    // faint micro-LED pixel grid over the panel
    g.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 1); for (let x = 0; x < c.width; x += 4) g.fillRect(x, 0, 1, c.height);
    const t = tex(c);
    const side = std({ color: 0x1e1d1c, metalness: 0.8, roughness: 0.3 });
    displayMat = new THREE.MeshStandardMaterial({ map: t, color: 0x2a2a2a, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.25, metalness: 0, envMap: envTex, envMapIntensity: 0.06 });   // self-lit panel
    const m = new THREE.Mesh(new RoundedBoxGeometry(glassW - 0.01, glassH - 0.01, 0.02, 2, 0.006), [side, side, side, side, displayMat, std({ color: 0x2a2826, metalness: 0.9, roughness: 0.3 })]);
    m.position.set(gcx, gcy, 0.086); display.add(m);
    const driver = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.004), std({ color: 0xd9a24a, metalness: 1, roughness: 0.3, emissive: HOT, emissiveIntensity: 0.05 }));
    driver.position.set(gcx, gcy - glassH / 2 + 0.01, 0.074); display.add(driver);
  }

  /* 7 — cover glass + bezel */
  const cover = L(1.32, 0.36);
  {
    const c = mkCanvas(FACE.w, FACE.h); c.getContext('2d').drawImage(faces.front, 0, 0);
    const sh = rrShape(-DW / 2 + 0.003, -DH / 2 + 0.003, DW / 2 - 0.003, DH / 2 - 0.003, 0.032);
    sh.holes.push(rrShape(fx(GL.x0) + 0.004, fy(GL.y1) + 0.004, fx(GL.x1) - 0.004, fy(GL.y0) - 0.004, 0.022, THREE.Path));
    sh.holes.push(rrShape(fx(WIN.x), fy(WIN.y + WIN.h), fx(WIN.x + WIN.w), fy(WIN.y), 0.02, THREE.Path));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false, curveSegments: 10 });
    geo.translate(0, 0, DD / 2 - 0.013); planarUV(geo, -DW / 2, -DH / 2, DW / 2, DH / 2);
    cover.add(new THREE.Mesh(geo, [std({ map: tex(c), roughness: 0.5, metalness: 0.15, clippingPlanes: [planeSolid] }), std({ color: 0x1b1918, metalness: 0.7, roughness: 0.35, clippingPlanes: [planeSolid] })]));
    cover.add(new THREE.Mesh(geo, rimMat(0x7d736b, 6, 1.1)));
    const cg = new THREE.ExtrudeGeometry(rrShape(fx(GL.x0) + 0.004, fy(GL.y1) + 0.004, fx(GL.x1) - 0.004, fy(GL.y0) - 0.004, 0.022), { depth: 0.006, bevelEnabled: false, curveSegments: 8 });
    cg.translate(0, 0, DD / 2 - 0.008);
    cover.add(new THREE.Mesh(cg, new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.05, transparent: true, opacity: 0.08, envMap: envTex, envMapIntensity: 0.3, depthWrite: false })));   // dark display glass
    cover.add(new THREE.Mesh(cg, rimMat(0x9a9089, 5, 0.7)));
  }

  /* named anchor points (Figma front-face px), for callouts drawn outside the canvas */
  const anchors = {};
  const anchor = (name, parent, px, py, z) => { const o = new THREE.Object3D(); o.position.set(fx(px), fy(py), z); parent.add(o); anchors[name] = o; };
  anchor('display', display, 150, 579, 0.097);
  anchor('controlsTop', cover, 1262, 393, DD / 2);
  anchor('controlsBottom', cover, 1262, 674, DD / 2);
  anchor('chamber', core, 1250, 1150, CH.z + CH.d / 2);

  /* ports: pogo + USB-C ride with the housing */
  {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.04, 0.05, 2, 0.015), std({ color: 0x141414 })); bar.position.set(0, DH / 2 - 0.03, 0); housing.add(bar);
    for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 12), std({ color: 0xe0b060, metalness: 1, roughness: 0.25 })); p.position.set(-0.07 + i * 0.02, DH / 2 - 0.005, 0); housing.add(p); }
    const usb = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.07, 0.032, 3, 0.014), std({ color: 0xd4d4d0, metalness: 1, roughness: 0.25 })); usb.position.set(0, -DH / 2 + 0.04, -0.01); housing.add(usb);
  }

  /* orange rails between layers (corner guides) with travelling beads + scan plane + contact shadow */
  const railMat = new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, depthWrite: false });
  const rails = new THREE.LineSegments(new THREE.BufferGeometry(), railMat); device.add(rails);
  const corners = [[-DW / 2 + 0.03, -DH / 2 + 0.03], [DW / 2 - 0.03, -DH / 2 + 0.03], [DW / 2 - 0.03, DH / 2 - 0.03], [-DW / 2 + 0.03, DH / 2 - 0.03]];
  const pulseGeo = new THREE.SphereGeometry(0.009, 16, 8);
  const pulses = corners.map(() => { const s = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0 })); device.add(s); return s; });
  const scan = new THREE.Group(); device.add(scan);
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(DD + 0.1, DH + 0.12), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    p.rotation.y = Math.PI / 2; scan.add(p);
    const fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(DD + 0.1, DH + 0.12)), new THREE.LineBasicMaterial({ color: ORANGE, toneMapped: false }));
    fr.rotation.y = Math.PI / 2; scan.add(fr); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = -1; scene.add(shadow);

  /* ───────── timeline ───────── */
  // x-ray sweep position (solid shell where local x <= s)
  const sweep = t => {
    if (t < 1.4) return 0.9;
    if (t < 3.2) return lerp(0.9, -0.9, eIO2(prog(t, 1.4, 3.2)));
    if (t < 13.6) return -0.9;
    if (t < 15.3) return lerp(-0.9, 0.9, eIO2(prog(t, 13.6, 15.3)));
    return 0.9;
  };
  const explodeAt = (t, delay) => eIO(prog(t, 3.1 + delay, 5.4 + delay)) * (1 - eIO(prog(t, 11.4 + (0.36 - delay), 13.6 + (0.36 - delay))));

  /* ───────── interaction ───────── */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }, drag = { on: false, x0: 0, yaw: 0, vel: 0 };
  if (interactive) {
    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect(); pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (drag.on) { const dx = e.clientX - drag.x0; drag.x0 = e.clientX; drag.vel = dx * 0.006; drag.yaw += drag.vel; }
    });
    host.addEventListener('pointerleave', () => { pointer.tx = 0; pointer.ty = 0; });
    host.addEventListener('pointerdown', e => { drag.on = true; drag.x0 = e.clientX; canvas.style.cursor = 'grabbing'; host.setPointerCapture?.(e.pointerId); });
    addEventListener('pointerup', () => { drag.on = false; canvas.style.cursor = 'grab'; });
  }

  /* ───────── frame ───────── */
  const tmp = new THREE.Vector3();
  const corner = new THREE.Vector3();
  function update(t, dt = 0) {
    t = ((t % LOOP) + LOOP) % LOOP;
    // layers
    let Emax = 0;
    for (const l of layers) { const e = still ?? explodeAt(t, l.delay); l.group.position.z = l.z * e; Emax = Math.max(Emax, e); }
    const E = still ?? explodeAt(t, 0.18);
    const P = eIO2(clamp(Emax));
    // stage motion: slow periodic yaw + pointer parallax + drag inertia (+ optional upright rest pose)
    pointer.x += (pointer.tx - pointer.x) * 0.06; pointer.y += (pointer.ty - pointer.y) * 0.06;
    if (!drag.on) { drag.vel *= 0.94; drag.yaw += drag.vel; }
    let yaw = 0.62 + Math.sin(t / LOOP * Math.PI * 2) * 0.32, tilt = 0;
    if (restPose) { yaw = lerp(restPose.yaw + Math.sin(t / LOOP * Math.PI * 2) * 0.05, yaw, P); tilt = lerp(restPose.tilt, 0, P); }
    stage.rotation.y = yaw + pointer.x * 0.22 + drag.yaw;
    stage.rotation.x = tilt + pointer.y * 0.08;
    stage.position.y = Math.sin(t / LOOP * Math.PI * 4) * 0.03;
    // rails along the four corners from housing to cover
    const zb = layers[0].group.position.z - DD / 2, zt = layers[layers.length - 1].group.position.z + DD / 2;
    const arr = []; corners.forEach(([x, y]) => { arr.push(x, y, zb, x, y, zt); });
    rails.geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); railMat.opacity = 0.55 * E;
    pulses.forEach((s, i) => { const k = ((t * 0.35 + i * 0.25) % 1); s.position.set(corners[i][0], corners[i][1], lerp(zb, zt, k)); s.material.opacity = E * Math.sin(k * Math.PI); });
    // x-ray
    const s = still === null ? sweep(t) : (still ? -0.9 : 0.9);
    stage.updateMatrixWorld(true);
    const nx = tmp.set(1, 0, 0).transformDirection(device.matrixWorld).clone(), ps = device.localToWorld(new THREE.Vector3(s, 0, 0));
    planeGlass.setFromNormalAndCoplanarPoint(nx, ps); planeSolid.setFromNormalAndCoplanarPoint(nx.clone().negate(), ps);
    scan.position.set(s, 0, 0); scan.visible = s > -0.88 && s < 0.88;
    const X = clamp((0.9 - s) / 1.8);   // 0 solid → 1 glass
    for (const f of animated) f(t, Math.max(E, X * 0.35), X);
    displayMat.emissiveIntensity = 0.8 + 0.1 * E;
    // contact shadow sits under the lowest point of the stack: tight and dark when assembled, wide and faint when exploded
    let lowY = Infinity;
    for (const cx of [-DW / 2, DW / 2]) for (const cy of [-DH / 2, DH / 2]) for (const cz of [zb, zt]) lowY = Math.min(lowY, device.localToWorld(corner.set(cx, cy, cz)).y);
    shadow.position.y = lowY - lerp(0.22, 0.32, Emax);
    const sw = lerp(2.3, 2.9, Emax); shadow.scale.set(sw, sw * 0.82, 1);
    shadow.rotation.z = -stage.rotation.y;
    shadow.material.opacity = lerp(0.9, 0.55, Emax);
    // camera: closer on the assembled device, wider on the stack
    const dist = lerp(dist0, dist1, P), el = lerp(0.62, 0.42, P);
    camera.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist);
    camera.lookAt(0, lerp(0.0, -0.04, Emax), 0);
    camera.updateMatrixWorld();
  }


  const size = { w: 1, h: 1 }, pv = new THREE.Vector3();
  function resize() {
    const r = host.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const dpr = opts.pixelRatio ?? Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    size.w = w; size.h = h;
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); resize();

  let playing = true, visible = true, raf = 0, last = performance.now(), clockT = 0, frozen = null;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.01 }).observe(host);
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    if (playing && frozen === null) clockT += dt;
    update(frozen ?? clockT, dt);
    renderer.render(scene, camera);
    opts.onFrame?.(api);
  }
  raf = requestAnimationFrame(loop);

  const api = {
    project(name) { anchors[name].getWorldPosition(pv).project(camera); return { x: (pv.x + 1) / 2 * size.w, y: (1 - pv.y) / 2 * size.h }; },
    setTime(t) { frozen = t; pointer.x = pointer.tx = pointer.y = pointer.ty = 0; update(t); renderer.render(scene, camera); opts.onFrame?.(api); },
    play() { frozen = null; playing = true; }, pause() { playing = false; },
    dispose() { cancelAnimationFrame(raf); pmrem.dispose(); renderer.dispose(); canvas.remove(); },
  };
  return api;
}
