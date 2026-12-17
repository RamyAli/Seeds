"""Synthesised soundtrack for the Seed Soil motion piece.

Everything is generated here (no samples), timed to the events in index.html.
Usage: python3 soundtrack.py out.wav
"""
import sys
import wave
import numpy as np

SR = 48000
DUR = 40.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
L = np.zeros(N)
R = np.zeros(N)


def add(sig, t0, gain=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N:
        return
    sig = sig[: N - i0]
    gl, gr = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    L[i0:i0 + len(sig)] += sig * gain * gl
    R[i0:i0 + len(sig)] += sig * gain * gr


def tt(d):
    return np.arange(int(d * SR)) / SR


def env(d, a=0.005, r=None, curve=4.0):
    t = tt(d)
    e = np.minimum(1, t / max(a, 1e-4))
    rel = np.exp(-curve * t / d) if r is None else np.clip((d - t) / r, 0, 1)
    return e * rel


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    s = 0.0
    for i in range(len(x)):  # short signals only
        s = (1 - a) * x[i] + a * s
        y[i] = s
    return y


def lp_fft(x, fc, hp=0):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = 1 / (1 + (f / fc) ** 4)
    if hp:
        m *= 1 - 1 / (1 + (f / hp) ** 4)
    return np.fft.irfft(X * m, len(x))


def note(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def bell(freq, d=1.6, gain=1.0):
    t = tt(d)
    s = (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-6 * t)
         + 0.2 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-12 * t))
    return s * env(d, 0.002, curve=5) * gain


def blip(freq, d=0.08, gain=1.0):
    t = tt(d)
    return np.sin(2 * np.pi * freq * t) * env(d, 0.001, curve=7) * gain


def click(gain=1.0):
    n = rng.standard_normal(int(0.012 * SR)) * env(0.012, 0.0005, curve=9)
    t = tt(0.08)
    thump = np.sin(2 * np.pi * (140 - 60 * t / 0.08) * t) * env(0.08, 0.001, curve=8)
    out = np.zeros(len(t))
    out[: len(n)] += lp_fft(n, 6000) * 1.4
    return (out + thump * 0.8) * gain


def whoosh(d, gain=1.0, lo=300, hi=3000):
    n = rng.standard_normal(int(d * SR))
    t = tt(d)
    shape = np.sin(np.pi * t / d) ** 2
    # crude sweep: blend a low-passed and a band-passed copy
    a = lp_fft(n, lo + 1)
    b = lp_fft(n, hi, hp=lo)
    mix = a * (1 - t / d) + b * (t / d)
    return mix * shape * gain


def tick(gain=1.0):
    n = rng.standard_normal(int(0.006 * SR)) * env(0.006, 0.0003, curve=10)
    return lp_fft(n, 9000, hp=2500) * gain


# ── music ─────────────────────────────────────────────
BPM = 96
beat = 60 / BPM
# chord progression, 2 bars each (MIDI notes)
chords = [
    [53, 57, 60, 64],   # Fmaj7
    [57, 60, 64, 67],   # Am7
    [48, 55, 59, 64],   # Cmaj7
    [55, 59, 62, 69],   # G6/9-ish
]
bar = 4 * beat
seg = 2 * bar
t_all = tt(DUR)

# master intensity curve for music
def curve(t):
    k = np.interp(t, [0, 2.8, 3.2, 10, 14.5, 26.5, 27.5, 33, 36.3, 38.5, 40],
                  [0.15, 0.3, 0.75, 0.8, 1.0, 1.0, 0.7, 0.75, 1.0, 0.8, 0.0])
    return k

pad = np.zeros(N)
bass = np.zeros(N)
nseg = int(np.ceil(DUR / seg))
for k in range(nseg):
    ch = chords[k % 4]
    t0 = k * seg
    d = seg + 1.2
    t = tt(d)
    e = np.minimum(1, t / 1.2) * np.clip((d - t) / 1.2, 0, 1)
    s = np.zeros(len(t))
    for j, m in enumerate(ch):
        f = note(m)
        for det in (-0.12, 0.0, 0.12):
            ff = f * 2 ** (det / 12)
            s += (np.sin(2 * np.pi * ff * t + j) + 0.25 * np.sin(4 * np.pi * ff * t) + 0.08 * np.sin(6 * np.pi * ff * t))
    s *= e / 12
    i0 = int(t0 * SR)
    seglen = min(len(s), N - i0)
    pad[i0:i0 + seglen] += s[:seglen]
    # bass pulses on beats 1 and 3, "and" of 4
    root = note(ch[0] - 12 if ch[0] >= 48 else ch[0])
    for b in range(8):
        for off in ([0, 2, 3.5] if b % 4 == 0 else []):
            bt = t0 + (b + off) * beat
            if bt < 3.0 or bt > 39.2:
                continue
            dd = 0.55
            tb = tt(dd)
            sb = np.sin(2 * np.pi * root * tb) * env(dd, 0.01, curve=3.5)
            add_i = int(bt * SR)
            ln = min(len(sb), N - add_i)
            bass[add_i:add_i + ln] += sb[:ln]

pad = lp_fft(pad, 2400)
mus_curve = curve(t_all)
L += pad * mus_curve * 0.42
R += np.roll(pad, int(0.011 * SR)) * mus_curve * 0.42
L += bass * mus_curve * 0.32
R += bass * mus_curve * 0.32

# soft kick + hats during the results build
kick_t = tt(0.32)
kick = np.sin(2 * np.pi * (48 + 90 * np.exp(-28 * kick_t)) * kick_t) * env(0.32, 0.001, curve=6)
bt = 14.5
while bt < 26.6:
    add(kick, bt, 0.38)
    for h in (0.5,):
        add(tick(), bt + h * beat, 0.11, pan=0.3)
    bt += beat
bt = 33.0
while bt < 36.2:
    add(kick, bt, 0.26)
    add(tick(), bt + 0.5 * beat, 0.08, pan=-0.3)
    bt += beat

# arpeggio sparkle under the analysis section
arp = [76, 79, 83, 86, 88, 86, 83, 79]
i = 0
at = 10.0
while at < 14.4:
    add(bell(note(arp[i % 8]), 0.5, 0.06), at, pan=0.4 * np.sin(i))
    at += beat / 2
    i += 1

# ── sound effects ─────────────────────────────────────
add(whoosh(1.4, lo=200, hi=2500), 0.0, 0.5)           # fly-in
add(click(), 2.33, 0.7)                                # USB-C click
add(click(0.5), 2.38, 0.4)
# power on: sweep + chime
t = tt(0.4)
sweep = np.sin(2 * np.pi * np.cumsum(200 + 1600 * (t / 0.4) ** 2) / SR) * env(0.4, 0.01, curve=2) * 0.25
add(sweep, 2.95, 0.6)
for j, m in enumerate([72, 76, 79, 84]):
    add(bell(note(m), 2.0, 0.22), 3.05 + j * 0.06, pan=-0.3 + j * 0.2)


def typing(a, b, gain=0.12):
    t = a
    k = 0
    while t < b:
        add(tick(), t, gain * (0.7 + 0.6 * rng.random()), pan=rng.uniform(-0.2, 0.2))
        t += 0.045 + 0.02 * rng.random()
        k += 1


typing(4.1, 4.7)
typing(6.35, 7.4)
for j in range(4):                                     # loading steps
    add(blip(1200 + j * 200, 0.05, 0.12), 4.4 + j * 0.36)
add(bell(note(84), 0.8, 0.18), 5.85)                   # ready

# soil pour: low rumble + crackle grains
d = 1.9
n = lp_fft(rng.standard_normal(int(d * SR)), 900)
t = tt(d)
pour = n * np.sin(np.pi * t / d) ** 0.7 * 0.6
grains = np.zeros(len(t))
for _ in range(220):
    p = rng.integers(0, len(t) - 2000)
    g = rng.standard_normal(300) * env(300 / SR, 0.0002, curve=10)
    grains[p:p + 300] += lp_fft(g, 5000, hp=800) * rng.uniform(0.2, 1)
add(pour + grains * 0.5 * np.sin(np.pi * t / d), 7.55, 0.55)
add(blip(880, 0.12, 0.3), 9.15)                         # sample detected
add(blip(1320, 0.18, 0.3), 9.27)
# scanner hum
d = 4.0
t = tt(d)
hum = (np.sin(2 * np.pi * 110 * t) + 0.3 * np.sin(2 * np.pi * 220 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 3.2 / 2 * t)) * np.minimum(1, t / 0.3) * np.clip((d - t) / 0.4, 0, 1)
add(hum, 10.1, 0.07)
for j in range(6):                                     # sensor OK blips
    add(blip(1568, 0.07, 0.18), 10.2 + j * 0.55 + 0.55, pan=-0.2 + j * 0.08)
# pH count-up ticks (decelerating) and result chime
for k in range(28):
    x = k / 27
    add(tick(), 14.9 + 2.0 * (1 - (1 - x) ** 0.4) * 0.98, 0.12)
typing(15.45, 16.9, 0.08)
for j, m in enumerate([79, 84, 88]):
    add(bell(note(m), 1.6, 0.18), 16.9 + j * 0.05)
add(whoosh(0.7, 0.25, 600, 5000), 17.2)                # sliders
add(whoosh(0.7, 0.22, 600, 5000), 18.3)
for j, at in enumerate([20.2, 20.6, 21.0, 21.4]):      # NPK bars
    add(blip(note(72 - j * 3), 0.16, 0.18), at, pan=-0.3 + j * 0.2)
typing(22.8, 24.0, 0.09)
typing(24.2, 25.4, 0.09)
add(bell(note(81), 1.0, 0.22), 25.5)                    # saved
add(bell(note(88), 1.4, 0.22), 25.62)
# turn-around whooshes
add(whoosh(1.9, 0.55, 250, 3000), 26.9)
add(whoosh(1.6, 0.45, 250, 3000), 29.9)
add(whoosh(1.5, 0.45, 250, 3000), 31.4)
for j in range(3):                                     # sync rows
    add(blip(note(79 + j * 4), 0.1, 0.2), 33.6 + j * 0.35, pan=-0.3 + j * 0.3)
# end card
for j, m in enumerate([65, 72, 76, 79, 84]):
    add(bell(note(m), 3.2, 0.2), 36.45 + j * 0.07, pan=-0.4 + j * 0.2)
add(whoosh(1.0, 0.3, 300, 4000), 36.2)

# ── master ────────────────────────────────────────────
mix = np.stack([L, R], 1)
fade = np.ones(N)
fi = int(0.2 * SR)
fade[:fi] = np.linspace(0, 1, fi)
fo0 = int(38.6 * SR)
fade[fo0:] = np.linspace(1, 0, N - fo0) ** 1.5
mix *= fade[:, None]
mix = np.tanh(mix * 1.3) / np.tanh(1.3)                # gentle soft-clip glue
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 10 ** (-1.5 / 20)
pcm = (mix * 32767).astype(np.int16)
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'soundtrack.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('wrote', len(pcm) / SR, 's')
