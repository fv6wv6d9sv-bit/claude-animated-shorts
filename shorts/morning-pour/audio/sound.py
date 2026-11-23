# "Morning Pour" soundtrack: an original cosy jazz-hop cue + synthesized foley timed to story.ts frames.
# numpy + scipy only. Output: mix.wav (48 kHz, 24-bit, exactly 35.0 s), stems/music.wav, stems/sfx.wav.
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from dsp import *  # noqa

FPS = 30
DUR = 1050 / FPS
N = ns(DUR)
R = rng(7)
fr = lambda f: f / FPS
mid = lambda n: 440.0 * 2 ** ((n - 69) / 12)

# ---------------------------------------------------------------- music
BPM = 90; BEAT = 60 / BPM; BAR = 4 * BEAT
SW = 0.62  # swing ratio for 8ths
CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]  # Fmaj7 Em7 Dm7 Cmaj7
ROOT = [41, 40, 38, 36]

def ep(note, dur, vel=1.0):
    t = tt(dur); f = mid(note)
    env = np.exp(-t / 1.4) * (1 - np.exp(-t / 0.004))
    y = np.sin(TAU * f * t) + 0.28 * np.sin(TAU * 2 * f * t) * np.exp(-t / 0.6) + 0.08 * np.sin(TAU * 3 * f * t) * np.exp(-t / 0.3)
    y += 0.12 * np.sin(TAU * 7.1 * f * t) * np.exp(-t / 0.02)  # tine attack
    return vel * y * env * (1 + 0.06 * np.sin(TAU * 4.8 * t))

def bass(note, dur, vel=1.0):
    t = tt(dur); f = mid(note)
    y = np.tanh(1.6 * (np.sin(TAU * f * t) + 0.25 * np.sin(TAU * 2 * f * t))) * np.exp(-t / 0.7) * (1 - np.exp(-t / 0.006))
    return vel * lp(y, 900)

def marimba(note, vel=1.0):
    f = mid(note)
    return vel * modal(0.9, [(f, 1.0, 0.35), (f * 3.93, 0.25, 0.06), (f * 9.2, 0.08, 0.015)])

def kick(vel=1.0):
    t = tt(0.3); f = 50 + 70 * np.exp(-t / 0.03)
    return vel * np.sin(np.cumsum(TAU * f / SR)) * np.exp(-t / 0.12)

def snare(vel=1.0):
    t = tt(0.25); n = bp(R.standard_normal(len(t)), 1200, 6000)
    return vel * (0.6 * n * np.exp(-t / 0.05) + 0.4 * np.sin(TAU * 190 * t) * np.exp(-t / 0.04))

def hat(vel=1.0, open_=False):
    t = tt(0.2); n = hp(R.standard_normal(len(t)), 7000, 3)
    return vel * n * np.exp(-t / (0.08 if open_ else 0.025))

keys = np.zeros((2, N)); low = np.zeros((2, N)); drums = np.zeros((2, N)); lead = np.zeros((2, N))
nbars = int(np.ceil(DUR / BAR))
for b in range(nbars):
    t0 = b * BAR; c = CH[b % 4]; last = b >= 12
    if t0 > DUR: break
    # comp: beat 1 and the swung "and" of 2
    for k, (bt, v) in enumerate([(0, 0.9), (1 + SW, 0.6)] if not last else [(0, 1.0)]):
        for i, nt in enumerate(c + ([67] if last else [])):
            place(keys, pan(ep(nt + 12, 3.5 if last else 1.6, v * 0.2), -0.3 + 0.2 * i), t0 + bt * BEAT + 0.008 * i)
    place(low, bass(ROOT[b % 4], 1.4, 0.55), t0)
    if not last: place(low, bass(ROOT[b % 4] + 7, 0.8, 0.4), t0 + 2.5 * BEAT)
    else: place(low, bass(ROOT[0], 3.0, 0.6), t0)
    if 1 <= b < 12:  # drums from bar 2
        for bt in [0, 2 + SW]: place(drums, kick(0.75), t0 + bt * BEAT)
        for bt in [1, 3]: place(drums, pan(snare(0.28), 0.1), t0 + bt * BEAT)
        for bb in range(4):
            for e, v in [(0, 0.12), (SW, 0.08)]: place(drums, pan(hat(v), 0.35), t0 + (bb + e) * BEAT)
# lead tune (F major pentatonic), bars 4..11, gentle
TUNE = [(0, 72), (1, 74), (1.62, 77), (3, 76), (4, 74), (5.62, 72), (6, 69), (7, 72),
        (8, 77), (9, 79), (9.62, 81), (11, 79), (12, 77), (13.62, 74), (14, 76), (15, 72)]
for rep in range(2):
    for bt, nt in TUNE:
        place(lead, pan(marimba(nt, 0.22), 0.25), 4 * BAR + rep * 4 * BAR + bt * BEAT)
music = keys + low + 0.8 * drums + lead
music += 0.35 * convolve_st(0.5 * (keys + lead).mean(0), make_ir(1.4, 3))
# arrangement: fade in, duck under the grinder, ring out at the end
duck = np.ones(N); tgrid = np.arange(N) / SR
g = np.interp(tgrid, [0, 0.6, fr(410), fr(420), fr(480), fr(500), DUR - 2.0, DUR], [0.0, 1, 1, 0.5, 0.5, 1, 1, 0.0])
music *= g[None, :]
music = norm_to(music, -19.0, "integrated")

# ---------------------------------------------------------------- foley
sfx = np.zeros((2, N))
def add(x, f, gain_db=0.0, p=0.0):
    x = x if np.ndim(x) == 2 else pan(x, p)
    place(sfx, x, fr(f), dbg(gain_db))

def click(seed, base=3000, tau=0.03):
    r = rng(seed)
    m = [(base * r.uniform(0.8, 1.25) * k, 1 / k, tau / k) for k in (1, 1.7, 2.9)]
    n = len(tt(0.01))
    tick = np.pad(hp(r.standard_normal(n), 2000) * np.exp(-np.arange(n) / 60), (0, ns(0.2) - n))
    return 0.5 * modal(0.2, m, r) + 0.3 * tick

def rattle(f0, f1, rate, base, seed, tau=0.02, gain=-6):
    r = rng(seed); f = f0
    while f < f1:
        add(click(int(r.integers(1e6)), base, tau) * r.uniform(0.4, 1.0), f, gain, r.uniform(-0.3, 0.3)); f += r.exponential(30 / rate)

def noise_bed(dur, lo, hi, mod_rate, seed, depth=0.6):
    r = rng(seed); n = ns(dur)
    x = bp(r.standard_normal(n), lo, hi, 2)
    m = 1 - depth * (0.5 + 0.5 * smooth_noise(n, r, mod_rate))
    return x * m * np.sin(np.pi * np.minimum(1, np.arange(n) / ns(0.08))) * np.minimum(1, (n - np.arange(n)) / ns(0.15))

def pour(dur, seed, lo=500, hi=3500, gurgle=(300, 900)):
    r = rng(seed); n = ns(dur)
    x = noise_bed(dur, lo, hi, 6, seed, 0.5)
    g = np.zeros(n)
    k = 0
    while k < n:
        L = int(r.integers(ns(0.03), ns(0.09))); f = r.uniform(*gurgle)
        seg = reson(r.standard_normal(L), f, 18) * np.hanning(L)
        g[k:k + L] += seg[: max(0, min(L, n - k))]; k += int(L * 0.6)
    return 0.7 * x / (np.std(x) + 1e-9) * 0.2 + 0.4 * g / (np.std(g) + 1e-9) * 0.2

def whoosh(seed, dur=0.4):
    r = rng(seed); n = ns(dur); t = np.arange(n) / n
    x = R.standard_normal(n)
    x = bp(x, 400, 5000) * np.sin(np.pi * t) ** 2
    return widen(x * 0.25, r, 9, 0.8)

def chime(notes, seed):
    out = np.zeros(ns(2.0))
    for i, nt in enumerate(notes):
        f = mid(nt); y = modal(1.5, [(f, 1, 0.5), (f * 2.76, 0.3, 0.15), (f * 5.4, 0.12, 0.05)])
        out[ns(0.07 * i): ns(0.07 * i) + len(y)] += y[: len(out) - ns(0.07 * i)]
    return out * 0.25

def ceramic(seed, base=2300):
    r = rng(seed)
    return modal(0.6, [(base, 1, 0.12), (base * 1.71, 0.6, 0.08), (base * 2.53, 0.35, 0.05), (base * 3.9, 0.2, 0.03)], r) * 0.5

def thud(seed):
    t = tt(0.25); r = rng(seed)
    return (np.sin(TAU * 110 * t) * np.exp(-t / 0.04) + 0.3 * lp(r.standard_normal(len(t)), 900) * np.exp(-t / 0.02)) * 0.6

# room tone
room = lp(colored(N, rng(1), 1.0), 1500) * 0.004
sfx += widen(room, rng(2), 13, 1.0)
# cuts
for f in [105, 240, 360, 510, 615, 728, 812, 915]: add(whoosh(f), f - 6, -16)
# intro smile sparkle, final grin + content smile
add(chime([84, 88, 91], 1), 50, -14, 0.2)
add(chime([79, 84, 88, 91, 96], 2), 934, -11, 0.1)
add(chime([91, 96], 3), 988, -16, 0.1)
# beans: hover taps on the jar lids, scoop dip rustle, lift rattle
for f in [146, 160]: add(ceramic(f, 1700), f, -18)
rattle(186, 200, 40, 2600, 11, gain=-12)
rattle(198, 212, 18, 2600, 12, gain=-16)
# beans landing in the bowl (one click per bean, same schedule as cafe.ts)
NB = 26
for i in range(NB):
    add(click(100 + i, 3300, 0.035) * (0.6 + 0.4 * rng(i).random()), 258 + i * ((312 - 258 - 10) / NB) + 10, -8, -0.1)
# scale beep
bp_t = tt(0.08); beep = np.sign(np.sin(TAU * 2400 * bp_t)) * 0.12 * fades(np.ones(len(bp_t)), 0.003, 0.01)
add(lp(beep, 6000), 326, -10); add(lp(beep, 6000), 330, -10)
# beans into the glass hopper
rattle(376, 412, 70, 4200, 21, 0.015, -9)
# grinder: motor + crunch, kicks at the beats
gdur = fr(482 - 416) + 0.5; t = tt(gdur); n = len(t)
spin = np.minimum(1, t / 0.15) * np.clip((gdur - t) / 0.45, 0, 1)
f0 = 92 * (0.7 + 0.3 * spin)
motor = np.zeros(n)
for k in range(1, 12): motor += np.sin(np.cumsum(TAU * f0 * k / SR)) / k
motor = lp(motor, 1800) * 0.35
r = rng(5); crunch = bp(r.standard_normal(n), 400, 4500) * (0.4 + 0.6 * np.abs(smooth_noise(n, r, 25)))
crunch *= np.clip(1 - t / (gdur - 0.4), 0, 1) ** 0.5
gr = (motor + 0.5 * crunch / np.std(crunch) * 0.2) * spin
add(widen(gr, rng(6), 7, 0.4), 416, -5)
for f in [432, 448, 464]: add(bp(rng(f).standard_normal(ns(0.12)), 300, 3000) * np.exp(-tt(0.12) / 0.03) * 0.4, f, -6)
# grounds into the filter, tap-tap-tap
add(noise_bed(fr(566 - 528), 1500, 7000, 8, 31, 0.5) * 0.12, 528, -6)
for f in [574, 579, 584]: add(thud(f), f, -6)
# kettle arrives (metal clink), bloom pour, bloom fizz, spiral pour
add(modal(0.6, [(1480, 1, 0.2), (3650, 0.5, 0.1), (6100, 0.2, 0.05)], rng(1)) * 0.3, 630, -14, 0.3)
add(pour(fr(676 - 640) + 0.2, 41, 600, 4000, (350, 1000)), 640, -16)
add(hp(rng(4).standard_normal(ns(fr(720 - 650))), 4000) * 0.05 * np.sin(np.linspace(0, np.pi, ns(fr(720 - 650)))), 650, -8)
add(pour(fr(800 - 732) + 0.2, 42, 600, 4000, (350, 1000)), 732, -16)
# drips into the server
rr = rng(9); f = 668
while f < 900:
    p = rr.uniform(900, 1400); tdr = tt(0.12)
    plink = np.sin(np.cumsum(TAU * p * (1 + 0.6 * (1 - np.exp(-tdr / 0.03))) / SR)) * np.exp(-tdr / 0.035)
    add(plink * 0.25, f, -14 if f < 812 else -20, rr.uniform(-0.2, 0.2)); f += rr.uniform(7, 13)
# server lift (glass), pour into the cup, glass down, saucer clink when presented
add(ceramic(818, 3100) * 0.6, 820, -14)
add(pour(fr(892 - 840) + 0.15, 43, 800, 5000, (500, 1400)), 840, -15)
add(ceramic(906, 2600) * 0.7, 908, -12)
add(ceramic(938, 2300), 938, -10)
# steam hiss under the cup and serve
add(hp(rng(8).standard_normal(ns(4.0)), 5000) * 0.03 * np.sin(np.linspace(0, np.pi, ns(4.0))), 920, -10)

sfx = norm_to(sfx, -16.5, "integrated")
mix = music + sfx
# master: -14 LUFS integrated, gentle limiter to -1 dBTP
mix = norm_to(mix, -14.0, "integrated")
pk = np.max(np.abs(mix))
lim = 10 ** (-1.9 / 20)
mix = np.where(np.abs(mix) > lim * 0.8, np.sign(mix) * (lim * 0.8 + (lim * 0.2) * np.tanh((np.abs(mix) - lim * 0.8) / (lim * 0.2))), mix)
mix = fades(mix, 0.01, 0.4)[:, :N]
tp = true_peak(mix)
if tp > -1.1: mix *= dbg(-1.1 - tp)
os.makedirs(os.path.join(os.path.dirname(__file__), "stems"), exist_ok=True)
d = os.path.dirname(__file__)
write_wav(os.path.join(d, "mix.wav"), mix)
write_wav(os.path.join(d, "stems", "music.wav"), music)
write_wav(os.path.join(d, "stems", "sfx.wav"), sfx)
print("len", mix.shape[1] / SR, "LUFS", round(integrated(mix), 2), "TP", round(true_peak(mix), 2), "peak-in", round(20 * np.log10(pk), 2))
