"""Seamless 24 s soundtrack for the 'inside' exploded-view piece (inside.html).

Everything is synthesised and timed to the scene's events. Sounds that run past the end
wrap around to the start, so the file loops cleanly with the video.
Usage: python3 soundtrack_inside.py out.wav
"""
import sys
import wave
import numpy as np

SR = 48000
DUR = 24.0
N = int(SR * DUR)
rng = np.random.default_rng(11)
L = np.zeros(N)
R = np.zeros(N)


def tt(d):
    return np.arange(int(d * SR)) / SR


def env(d, a=0.005, curve=4.0):
    t = tt(d)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-curve * t / d)


def add(sig, t0, gain=1.0, pan=0.0):
    """Mix in with wrap-around so the loop point is seamless."""
    i0 = int((t0 % DUR) * SR)
    idx = (np.arange(len(sig)) + i0) % N
    gl, gr = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    np.add.at(L, idx, sig * gain * gl)
    np.add.at(R, idx, sig * gain * gr)


def band(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = 1 / (1 + (f / hi) ** 4)
    if lo:
        m *= 1 - 1 / (1 + (f / lo) ** 4)
    return np.fft.irfft(X * m, len(x))


def note(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def bell(freq, d=1.6):
    t = tt(d)
    s = (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-6 * t)
         + 0.2 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-12 * t))
    return s * env(d, 0.002, 5)


def blip(freq, d=0.09):
    t = tt(d)
    return np.sin(2 * np.pi * freq * t) * env(d, 0.001, 7)


def click():
    n = band(rng.standard_normal(int(0.014 * SR)), 1500, 7000) * env(0.014, 0.0004, 9)
    t = tt(0.07)
    thump = np.sin(2 * np.pi * (180 - 90 * t / 0.07) * t) * env(0.07, 0.001, 8)
    out = thump * 0.7
    out[: len(n)] += n * 1.3
    return out


def whoosh(d, lo=250, hi=3200, rev=False):
    n = rng.standard_normal(int(d * SR))
    t = tt(d)
    shape = np.sin(np.pi * t / d) ** 2
    a, b = band(n, 0, lo + 1), band(n, lo, hi)
    k = (t / d) if not rev else (1 - t / d)
    return (a * (1 - k) + b * k) * shape


def riser(d, f0, f1):
    t = tt(d)
    f = f0 + (f1 - f0) * (t / d) ** 2
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * band(rng.standard_normal(len(t)), 2000, 9000)
    return s * np.minimum(1, t / (0.6 * d)) * np.clip((d - t) / 0.15, 0, 1)


# ── music: 100 BPM, 10 bars = exactly 24 s, chords every 2 bars ──
beat = 0.6
bar = 2.4
chords = [[50, 57, 60, 64], [53, 57, 60, 65], [48, 55, 59, 64], [55, 59, 62, 66], [52, 55, 59, 64]]
for k, ch in enumerate(chords):
    t0 = k * 2 * bar
    d = 2 * bar + 1.0
    t = tt(d)
    e = np.minimum(1, t / 0.9) * np.clip((d - t) / 1.0, 0, 1)
    s = np.zeros(len(t))
    for j, m in enumerate(ch):
        for det in (-0.1, 0.0, 0.1):
            ff = note(m) * 2 ** (det / 12)
            s += np.sin(2 * np.pi * ff * t + j) + 0.22 * np.sin(4 * np.pi * ff * t)
    s = band(s * e / 12, 0, 2200)
    add(s, t0, 0.34, -0.15)
    add(np.roll(s, 500), t0, 0.34, 0.15)
    root = note(ch[0] - 12)
    for b in range(8):
        if b % 2 == 0:
            tb = tt(0.5)
            add(np.sin(2 * np.pi * root * tb) * env(0.5, 0.01, 3.5), t0 + b * beat, 0.26)
# soft pulse: ticks on off-beats through the tour
kt = tt(0.28)
kick = np.sin(2 * np.pi * (50 + 80 * np.exp(-30 * kt)) * kt) * env(0.28, 0.001, 6)
tick = band(rng.standard_normal(int(0.006 * SR)), 2500, 9000) * env(0.006, 0.0003, 10)
b = 8.4
while b < 18.4:
    add(kick, b, 0.3)
    add(tick, b + beat / 2, 0.09, 0.3)
    b += beat

# ── sound design, timed to inside.html ──
add(riser(2.4, 180, 900), 2.0, 0.09)              # x-ray scan sweep
add(whoosh(2.4, 300, 6000), 2.0, 0.18)
for j, m in enumerate([76, 79, 83, 88]):           # NIR emitters light up
    add(bell(note(m), 1.8), 4.05 + j * 0.07, 0.16, -0.3 + j * 0.2)
add(whoosh(3.0, 200, 2600), 5.0, 0.45)             # explode
for j in range(7):                                 # parts unclip one by one
    add(click(), 5.25 + j * 0.28 + rng.uniform(0, 0.05), 0.32, -0.6 + j * 0.2)
add(riser(1.6, 600, 2400), 7.4, 0.06)              # shells turn solid across the line-up
add(whoosh(1.6, 1200, 9000), 7.4, 0.14)
for j, at in enumerate([9.3, 10.3, 11.4, 12.5, 13.5, 14.6, 15.6]):   # callout blips
    add(blip(note(84 - (j % 3) * 3)), at, 0.18, -0.5 + j * 0.16)
    add(blip(note(91 - (j % 3) * 3), 0.06), at + 0.07, 0.1, -0.5 + j * 0.16)
add(whoosh(1.2, 300, 3000), 15.7, 0.3)             # pull back to the hero shot
for j, m in enumerate([62, 69, 74, 78, 81]):
    add(bell(note(m), 2.6), 16.8 + j * 0.06, 0.15, -0.4 + j * 0.2)
add(whoosh(2.4, 200, 2600, rev=True), 18.6, 0.45)  # reassemble
for j in range(5):
    add(click(), 19.6 + j * 0.25, 0.28, 0.5 - j * 0.25)
add(click(), 20.95, 0.6)                            # final snap
add(band(rng.standard_normal(int(0.4 * SR)), 80, 600) * env(0.4, 0.002, 6), 20.95, 0.3)

mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3) / np.tanh(1.3)
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 10 ** (-1.5 / 20)
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'soundtrack_inside.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('wrote', DUR, 's')
