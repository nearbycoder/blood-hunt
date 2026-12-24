"""Makes the foley, gun and fox sounds that were not recorded.

Everything here is synthesised from scratch with numpy, apart from the eight gun
voices, which layer new bodies, mechanisms and echoes over the game's own
blast.mp3. Needs ffmpeg. Run `python3 tools/foley.py` from the repo root, or name
the sounds to rebuild: `python3 tools/foley.py yip purr`.
"""
import subprocess, sys
from pathlib import Path
import numpy as np

RATE = 44100
OUT = Path('docs/assets/sound')
rng = np.random.default_rng(1947)


def t(seconds): return np.arange(int(RATE * seconds)) / RATE
def noise(seconds): return rng.standard_normal(int(RATE * seconds))


def band(x, low=0, high=22050, soft=.25):
    """Zero-phase band-pass with raised edges."""
    n = len(x) * 2
    f = np.fft.rfftfreq(n, 1 / RATE)
    gain = np.ones_like(f)
    if low: gain *= 1 / (1 + (low / np.maximum(f, 1)) ** (2 / soft))
    if high < 22050: gain *= 1 / (1 + (f / high) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x, n) * gain, n)[:len(x)]


def env(x, attack=.001, decay=.1, power=1.0):
    s = np.arange(len(x)) / RATE
    return x * np.minimum(1, s / attack) * np.exp(-np.maximum(0, s - attack) / decay) ** power


def modes(seconds, freqs, decays, gains):
    """Struck metal or wood: damped partials at uneven ratios."""
    s = t(seconds)
    y = np.zeros_like(s)
    for f, d, g in zip(freqs, decays, gains):
        y += g * np.sin(2 * np.pi * f * s + rng.uniform(0, 6.28)) * np.exp(-s / d)
    return y * np.minimum(1, s / .0006)


def click(size=1.0, bright=1.0, seconds=.16):
    """Steel on steel. `size` lowers it, `bright` adds ring."""
    base = np.array([1180, 1740, 2630, 3410, 4870, 6320, 8150]) / size
    y = modes(seconds, base * rng.uniform(.97, 1.03, 7), np.array([.030, .024, .020, .016, .011, .008, .006]) * (.6 + bright), [1, .8, .7, .55, .5 * bright, .4 * bright, .3 * bright])
    y += 1.6 * env(band(noise(seconds), 1500 / size, 9000), .0004, .004)
    y += .9 * env(np.sin(2 * np.pi * 210 / size * t(seconds)), .001, .016)
    return y


def thunk(freq=170, decay=.045, grit=.6, seconds=.22):
    """Wood and heavy steel closing."""
    s = t(seconds)
    y = np.sin(2 * np.pi * (freq * s + freq * .7 * .02 * (1 - np.exp(-s / .02)))) * np.exp(-s / decay)
    y += .6 * np.sin(2 * np.pi * freq * 2.31 * s) * np.exp(-s / (decay * .5))
    return y + grit * env(band(noise(seconds), 240, 2600), .0006, .014)


def scrape(seconds, low, high, rough=60):
    """A slide running in its rails."""
    s = t(seconds)
    y = band(noise(seconds), low, high)
    return y * (np.sin(np.pi * np.clip(s / seconds, 0, 1)) ** .7) * (.65 + .35 * np.sign(np.sin(2 * np.pi * rough * s)))


def mix(total, *parts):
    y = np.zeros(int(RATE * total))
    for at, gain, x in parts:
        i = int(at * RATE)
        n = min(len(x), len(y) - i)
        if n > 0: y[i:i + n] += gain * x[:n]
    return y


def lake(x, wet=.35, seconds=1.4, dull=1500, slap=((.17, .5), (.29, .34), (.47, .2))):
    """The far shore answers a shot: three slaps and a soft wash."""
    total = len(x) / RATE + seconds
    y = mix(total, (0, 1, x))
    far = band(x, 90, dull)
    for at, g in slap: y += mix(total, (at, wet * g, far))
    tail = band(noise(seconds), 120, dull) * np.exp(-t(seconds) / (seconds * .24))
    n = len(y)
    wash = np.fft.irfft(np.fft.rfft(far, 2 * n) * np.fft.rfft(tail, 2 * n), 2 * n)[:n]
    return y + wet * wash / (np.abs(wash).max() + 1e-9) * np.abs(x).max() * .55


def drive(x, amount): return np.tanh(x * amount) / np.tanh(amount)


def sample(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(OUT / name), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def stretch(x, rate): return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)


def shot(rate, low, high, boom, boom_hz, crack, seconds, tail, mech=None, wet=.35, punch=2.0, slap=((.17, .5), (.29, .34), (.47, .2))):
    """One gun. The recorded crack at its own pitch, a new body, action and shore."""
    s = t(seconds)
    body = band(stretch(sample('blast.mp3'), rate), low, high)
    body = np.pad(body, (0, max(0, len(s) - len(body))))[:len(s)]
    body = body / np.abs(body).max() * np.exp(-s / tail)
    sweep = np.sin(2 * np.pi * (boom_hz * s + boom_hz * 1.9 * .028 * (1 - np.exp(-s / .028)))) * np.exp(-s / (tail * .55)) * np.minimum(1, s / .002)
    snap = env(band(noise(seconds), 1900, 11000), .0003, .010)
    y = drive(body + boom * sweep + crack * snap / np.abs(snap).max(), punch)
    if mech is not None: y = mix(seconds, (0, 1, y), mech)
    return lake(y, wet, slap=slap)


def voice(seconds, pitch, formants, breath=.12, buzz=1.0):
    """A small animal: glottal pulses through a moving throat."""
    s = t(seconds)
    hz = np.interp(s, np.linspace(0, seconds, len(pitch)), pitch)
    phase = np.cumsum(hz) / RATE
    wave = np.zeros_like(s)
    for k in range(1, 15): wave += np.sin(2 * np.pi * k * phase) / k ** (1.15 / buzz)
    wave += breath * band(noise(seconds), 800, 7000) * 3
    y = np.zeros_like(s)
    for f, w, g in formants: y += g * band(wave, f - w, f + w, .5)
    return y


def shape(y, points):
    s = np.linspace(0, 1, len(y))
    return y * np.interp(s, [p[0] for p in points], [p[1] for p in points])


def bell(freq, seconds, gain=1.0, ratios=(1, 2.0, 3.01, 4.17, 5.43), decays=(.42, .26, .16, .10, .06)):
    return gain * modes(seconds, [freq * r for r in ratios], decays, [1, .42, .26, .16, .10])


def purr():
    s = t(1.6)
    pulses = (.5 + .5 * np.sin(2 * np.pi * 24.5 * s + .8 * np.sin(2 * np.pi * .7 * s))) ** 5
    y = band(noise(1.6), 70, 520) * pulses + .5 * np.sin(2 * np.pi * 49 * s) * pulses
    return shape(y, [(0, 0), (.08, .9), (.46, 1), (.52, .55), (.6, .9), (.92, .8), (1, 0)])


def roar():
    n = 2.1
    s = t(n)
    hz = np.interp(s, [0, .18, .7, 1.4, n], [150, 235, 205, 120, 78])
    y = np.zeros_like(s)
    for d in (.985, 1, 1.013, 1.5):
        phase = np.cumsum(hz * d * (1 + .02 * band(noise(n), 0, 30) * 8)) / RATE
        for k in range(1, 16): y += np.sin(2 * np.pi * k * phase) / k ** .85 * (1 if d < 1.4 else .35)
    y = drive(y / np.abs(y).max() * 1.6 + .30 * band(noise(n), 300, 3800), 2.4)
    y = .9 * band(y, 160, 620) + .8 * band(y, 900, 2100) + .28 * band(y, 2600, 5200)
    y = shape(y, [(0, 0), (.05, 1), (.35, .92), (.7, .5), (1, 0)])
    return lake(y, .55, 1.6, 1800)


def wings():
    y = np.zeros(int(RATE * .85))
    for i in range(6):
        beat = scrape(.105, 260 + 40 * i, 2300, 5) * (1 - .11 * i)
        at = int(RATE * (.012 + .128 * i))
        y[at:at + len(beat)] += beat
    y += mix(.85, (0, .9, env(band(noise(.5), 700, 5200), .01, .11)))
    return y


def coins():
    y = np.zeros(int(RATE * 1.1))
    for i in range(9):
        at = int(RATE * (.02 + .058 * i + rng.uniform(0, .018)))
        c = bell(rng.uniform(2700, 4300), .5, rng.uniform(.5, 1), (1, 1.52, 2.27, 3.13, 4.4), (.12, .10, .07, .05, .03))
        n = min(len(c), len(y) - at)
        y[at:at + n] += c[:n]
    return y


def chime(freqs, step, seconds):
    return mix(seconds, *[(i * step, 1 - .08 * i, bell(f, seconds - i * step)) for i, f in enumerate(freqs)])


SOUNDS = {
    # Mechanisms
    'break-open': lambda: mix(.34, (0, .9, click(1.2, .7)), (.045, .5, scrape(.10, 500, 3600, 90)), (.13, 1, thunk(150, .05)), (.14, .4, click(1.6, .5))),
    'shell-in': lambda: mix(.26, (0, .55, scrape(.06, 900, 5200, 140)), (.055, .9, thunk(260, .022, .5)), (.06, .55, click(1.1, 1.2)), (.12, .35, click(.9, 1.3))),
    'break-shut': lambda: mix(.40, (0, 1.2, thunk(118, .07, .8, .34)), (.004, 1, click(1.35, .9, .24)), (.030, .5, click(.95, 1.2))),
    'pump': lambda: mix(.46, (0, .75, scrape(.09, 420, 3400, 110)), (.075, 1, click(1.35, .7)), (.080, .7, thunk(165, .03)), (.20, .75, scrape(.08, 520, 4200, 120)), (.275, 1.1, click(1.15, .9)), (.280, .8, thunk(140, .04))),
    'clip-out': lambda: mix(.34, (0, .8, click(.95, .8)), (.03, .7, scrape(.13, 700, 4600, 160)), (.17, .55, thunk(230, .03, .4))),
    'clip-in': lambda: mix(.30, (0, .55, scrape(.07, 700, 4200, 150)), (.07, 1.1, thunk(190, .035, .7)), (.074, .9, click(1.2, .8))),
    'bolt': lambda: mix(.34, (0, .8, click(1.0, 1.0)), (.02, .6, scrape(.07, 900, 6000, 180)), (.13, 1.2, click(1.2, .9)), (.134, .7, thunk(180, .025))),
    'lever': lambda: mix(.42, (0, .8, click(1.1, .8)), (.02, .55, scrape(.09, 600, 4400, 100)), (.13, .8, click(1.3, .6)), (.24, 1.1, click(1.05, 1.0)), (.243, .7, thunk(170, .03))),
    'latch': lambda: mix(.20, (0, .8, click(1.0, .6, .12)), (.05, .5, thunk(240, .02, .3, .12))),
    'fill': lambda: mix(.42, (0, 1, bell(520, .42, 1, (1, 1.5, 2.02, 3.0, 4.1), (.16, .12, .09, .06, .04))), (0, .35, env(band(noise(.3), 900, 5200), .05, .07))),
    'ding': lambda: mix(.95, (0, 1, bell(1318.5, .9)), (.065, .85, bell(1975.5, .85)), (0, .5, click(1.0, 1.2, .1))),
    'fumble': lambda: mix(.18, (0, .8, thunk(320, .012, .8, .12)), (.045, .45, click(1.5, .2, .1))),
    # The fox
    'yip': lambda: mix(.36, (0, 1, shape(voice(.13, [560, 1020, 1180, 760], [(1050, 380, 1), (2600, 700, .55), (4200, 900, .2)]), [(0, 0), (.12, 1), (.6, .85), (1, 0)])), (.17, .8, shape(voice(.15, [620, 1160, 1240, 700], [(1150, 400, 1), (2800, 700, .5), (4400, 900, .2)]), [(0, 0), (.12, 1), (.55, .8), (1, 0)]))),
    'whine': lambda: shape(voice(.72, [820, 1010, 930, 760, 610, 540], [(1000, 300, 1), (2300, 500, .25)], .05, .8) * (1 + .22 * np.sin(2 * np.pi * 7.5 * t(.72))), [(0, 0), (.14, .8), (.5, 1), (.85, .4), (1, 0)]),
    'purr': purr,
    # Legends, streaks and prizes
    'roar': roar,
    'chime': lambda: chime([659.3, 880, 1318.5], .055, 1.0),
    'snap': lambda: mix(.55, (0, 1, env(band(noise(.2), 900, 7000), .0004, .02)), (.01, .9, chime([392, 311.1], .11, .5) * .8)),
    'wings': wings,
    'coins': coins,
    # Eight guns: recorded crack rate, band, boom, crack, length, tail, action
    'gun-0': lambda: shot(1.00, 60, 9000, .85, 74, .55, .62, .17),
    'gun-1': lambda: shot(1.10, 80, 8000, .70, 88, .45, .74, .13, (.30, .34, SOUNDS['pump']())),
    'gun-2': lambda: shot(.90, 45, 12000, 1.1, 62, 1.0, .58, .12, None, .5, 3.4, ((.11, .7), (.2, .45), (.33, .28))),
    'gun-3': lambda: shot(1.42, 160, 14000, .35, 120, 1.25, .72, .085, (.27, .36, SOUNDS['lever']()), .5, 2.4, ((.24, .6), (.41, .42), (.66, .25))),
    'gun-4': lambda: shot(1.72, 190, 11000, .42, 138, .75, .26, .045, (.05, .22, click(1.0, .9)), .2, 2.2),
    'gun-5': lambda: shot(.78, 35, 7000, 1.35, 52, .6, .85, .26, None, .5, 3.0),
    'gun-6': lambda: shot(1.36, 110, 8000, .65, 104, .55, .32, .06, (.06, .26, click(1.4, .5)), .22, 2.8),
    'gun-7': lambda: shot(.62, 28, 6500, 1.7, 41, .85, 1.1, .36, None, .7, 4.2, ((.13, .7), (.26, .55), (.44, .4), (.7, .25))),
}

if __name__ == '__main__':
    for name in sys.argv[1:] or SOUNDS:
        y = np.asarray(SOUNDS[name](), float)
        y = band(y, 28, 16000)
        y *= .89 / np.abs(y).max()
        edge = int(.012 * RATE)
        y[-edge:] *= np.linspace(1, 0, edge)
        # Trim a tail nobody can hear.
        loud = np.nonzero(np.abs(y) > .0025)[0]
        y = y[:min(len(y), loud[-1] + edge)]
        data = (y * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', str(OUT / f'{name}.mp3')], input=data, check=True)
        print(f'{name:11} {len(y) / RATE:.2f}s  rms {np.sqrt(np.mean(y ** 2)):.3f}')
