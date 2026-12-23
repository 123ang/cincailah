"""Composes the fight music and sound effects for We Fight. Everything is synthesised
here, so there is nothing to license.

    python3 scripts/arena/make_audio.py public/sounds      (needs numpy, and ffmpeg for the MP3s)

Music: caklempong (kettle-gong) hook and kompang drums over an arcade beat, 138 BPM, 24 bars.
"""
import os
import subprocess
import sys
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(6)
OUT = sys.argv[1] if len(sys.argv) > 1 else "public/sounds"

# ---------------------------------------------------------------- building blocks


def t(sec):
    return np.arange(int(sec * SR)) / SR


def shape(x, response):
    n = 1 << int(np.ceil(np.log2(len(x) * 2)))
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, n) * response(f), n)[: len(x)]


def low(x, fc, order=2):
    return shape(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order)))


def high(x, fc, order=2):
    return shape(x, lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-6)) ** (2 * order)))


def band(x, lo, hi, order=2):
    return high(low(x, hi, order), lo, order)


def noise(sec):
    return rng.standard_normal(int(sec * SR))


def fade(x, a=0.002, r=0.01):
    x = x.copy()
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    x[:na] *= np.linspace(0, 1, na)
    x[-nr:] *= np.linspace(1, 0, nr)
    return x


def peak(x, level=1.0):
    return x * (level / np.max(np.abs(x)))


def saw(freq, tt, detune=0.0, harmonics=24):
    out = np.zeros_like(tt)
    for k in range(1, harmonics + 1):
        if freq * k > SR * 0.42:
            break
        out += np.sin(2 * np.pi * freq * (1 + detune) * k * tt + k * 0.7) / k
    return out


def note(name):
    step = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    return 440.0 * 2 ** ((step[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


# ---------------------------------------------------------------- instruments


def caklempong(freq, sec=0.9):
    """Small bossed gong: a clear pitch, a few inharmonic partials and a mallet click."""
    tt = t(sec)
    x = np.zeros_like(tt)
    for ratio, amp, decay in [(1, 1, 0.34), (1.0018, 0.6, 0.4), (2.004, 0.42, 0.2), (2.98, 0.24, 0.12), (4.17, 0.15, 0.07), (5.43, 0.1, 0.045)]:
        if freq * ratio < SR * 0.45:
            x += amp * np.sin(2 * np.pi * freq * ratio * tt) * np.exp(-tt / decay)
    click = band(noise(sec), 2500, 7000) * np.exp(-tt / 0.004) * 0.12
    return fade(peak(x + click), 0.0008, 0.05)


def gong(freq=92.5, sec=3.2):
    tt = t(sec)
    x = np.zeros_like(tt)
    for ratio, amp, decay in [(1, 1, 1.5), (1.004, 0.8, 1.7), (1.49, 0.35, 0.8), (2.01, 0.55, 0.9), (2.42, 0.3, 0.55), (2.99, 0.26, 0.5), (3.76, 0.2, 0.35), (4.6, 0.14, 0.22), (6.1, 0.1, 0.14)]:
        wobble = 1 + 0.004 * np.exp(-tt / 0.18)
        x += amp * np.sin(2 * np.pi * freq * ratio * np.cumsum(wobble) / SR) * np.exp(-tt / decay)
    x += low(noise(sec), 900) * np.exp(-tt / 0.03) * 0.5
    return fade(peak(x), 0.002, 0.4)


def kompang(kind):
    """Malay frame drum: 'bum' is the open low stroke, 'pak' the slap at the rim."""
    if kind == "bum":
        tt = t(0.32)
        x = sum(a * np.sin(2 * np.pi * 172 * r * np.cumsum(1 + 0.22 * np.exp(-tt / 0.018)) / SR) * np.exp(-tt / d)
                for r, a, d in [(1, 1, 0.085), (1.59, 0.5, 0.05), (2.14, 0.32, 0.035), (2.65, 0.2, 0.025)])
        x = x + band(noise(0.32), 300, 1500) * np.exp(-tt / 0.012) * 0.35
    else:
        tt = t(0.16)
        x = band(noise(0.16), 900, 4200) * np.exp(-tt / 0.022) * 0.8
        x += sum(a * np.sin(2 * np.pi * 410 * r * tt) * np.exp(-tt / 0.02) for r, a in [(1, 0.6), (1.7, 0.4), (2.6, 0.25)])
    return fade(peak(x), 0.0006, 0.02)


def kick():
    tt = t(0.3)
    f = 46 + 95 * np.exp(-tt / 0.028)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.11)
    return fade(peak(x + band(noise(0.3), 1500, 5000) * np.exp(-tt / 0.003) * 0.12), 0.0006, 0.05)


def clap():
    tt = t(0.24)
    e = sum(np.where(tt >= o, np.exp(-(tt - o) / 0.007), 0) for o in (0, 0.011, 0.022)) + np.where(tt >= 0.03, np.exp(-(tt - 0.03) / 0.055), 0) * 0.8
    return fade(peak(band(noise(0.24), 900, 3600) * e), 0.0006, 0.03)


def shaker():
    tt = t(0.07)
    return fade(peak(high(noise(0.07), 6500) * np.exp(-tt / 0.016)), 0.003, 0.015)


def crash(sec=1.8):
    tt = t(sec)
    return fade(peak(high(noise(sec), 3200) * np.exp(-tt / 0.42) + band(noise(sec), 5000, 9000) * np.exp(-tt / 0.7) * 0.4), 0.001, 0.3)


def bass(freq, sec):
    tt = t(sec)
    raw = saw(freq, tt, harmonics=18)
    bright, dark = low(raw, 1150), low(raw, 260)
    e = np.exp(-tt / 0.07)
    x = bright * e + dark * (1 - e) + 0.7 * np.sin(2 * np.pi * freq * tt)
    return fade(np.tanh(peak(x) * 1.5), 0.003, 0.02)


def lead(freq, sec):
    """Reedy arcade lead, a nod to the serunai: narrow pulse, late vibrato, small scoop in."""
    tt = t(sec + 0.07)
    vib = 1 + 0.0065 * np.sin(2 * np.pi * 5.9 * tt) * np.clip((tt - 0.14) / 0.16, 0, 1) - 0.028 * np.exp(-tt / 0.022)
    ph = np.cumsum(freq * vib) / SR
    x = sum(np.sin(2 * np.pi * k * ph) * np.sin(np.pi * k * 0.27) / k for k in range(1, 22) if freq * k < SR * 0.4)
    x = band(x, 300, 5200, 1) + 0.35 * band(x, 1100, 2300)
    return fade(peak(x), 0.007, 0.07)


def chip(freq, sec=0.1):
    tt = t(sec)
    x = sum(np.sin(2 * np.pi * freq * k * tt) / k for k in (1, 3, 5, 7) if freq * k < SR * 0.4)
    return fade(x * np.exp(-tt / 0.05), 0.001, 0.02)


def pad(freqs, sec):
    tt = t(sec)
    x = sum(saw(f, tt, d, 12) for f in freqs for d in (-0.004, 0.0035))
    return fade(peak(low(x, 1500)), 0.05, 0.12)


# ---------------------------------------------------------------- the tune

BPM, BARS = 138, 24
STEP = 60 / BPM / 4  # one sixteenth
LOOP = int(round(BARS * 16 * STEP * SR))
CHORDS = {"Am": ["A", "C", "E"], "F": ["F", "A", "C"], "C": ["C", "E", "G"], "G": ["G", "B", "D"], "E": ["E", "G#", "B"]}
A_CHORDS = ["Am", "F", "C", "G", "Am", "F", "G", "Am"]
B_CHORDS = ["F", "G", "Am", "C", "F", "G", "E", "E"]

# (step, note) for each bar; the 3-3-2 pattern is what gives it the joget lilt
HOOK = [
    [(0, "A5"), (3, "G5"), (6, "E5"), (8, "G5"), (11, "E5"), (14, "D5")],
    [(0, "C5"), (3, "D5"), (6, "E5"), (8, "C5"), (11, "A4"), (14, "C5")],
    [(0, "G5"), (3, "E5"), (6, "D5"), (8, "E5"), (11, "D5"), (14, "C5")],
    [(0, "D5"), (3, "E5"), (6, "D5"), (8, "B4"), (11, "G4"), (14, "A4"), (15, "B4")],
    [(0, "A5"), (3, "A5"), (6, "G5"), (8, "A5"), (11, "C6"), (14, "A5")],
    [(0, "G5"), (3, "E5"), (6, "D5"), (8, "C5"), (11, "D5"), (14, "E5")],
    [(0, "D5"), (3, "D5"), (6, "E5"), (8, "G5"), (11, "E5"), (14, "D5")],
    [(0, "A4"), (3, "C5"), (6, "D5"), (8, "E5")],
]
# (step, note, length)
TUNE = [
    [(0, "A5", 6), (6, "G5", 2), (8, "F5", 4), (12, "A5", 4)],
    [(0, "B5", 6), (6, "A5", 2), (8, "G5", 4), (12, "D5", 4)],
    [(0, "C6", 6), (6, "B5", 2), (8, "A5", 4), (12, "E5", 4)],
    [(0, "G5", 10), (12, "E5", 2), (14, "G5", 2)],
    [(0, "A5", 6), (6, "G5", 2), (8, "F5", 4), (12, "C6", 4)],
    [(0, "D6", 6), (6, "C6", 2), (8, "B5", 4), (12, "G5", 4)],
    [(0, "G#5", 8), (8, "B5", 8)],
    [(0, "E6", 11)],
]
KOMPANG = "b..pb.p.b.p.b.pp"
FILL = "b.bbp.bbbpbbpppp"


def compose():
    dry = np.zeros((LOOP, 2))
    duck = np.zeros((LOOP, 2))
    wet = np.zeros((LOOP, 2))
    cache = {}

    def put(bus, key, make, bar, step, gain, pan=0.0, send=0.0):
        if key not in cache:
            cache[key] = make()
        x = cache[key]
        i = (int(round((bar * 16 + step) * STEP * SR)) + np.arange(len(x))) % LOOP  # tails wrap, so the loop has no seam
        lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
        np.add.at(bus, i, x[:, None] * gain * lr)
        if send:
            np.add.at(wet, i, x[:, None] * gain * send * lr)

    kicks = []
    for bar in range(BARS):
        section, k = bar // 8, bar % 8
        chord = (B_CHORDS if section == 1 else A_CHORDS)[k]
        root, _, fifth = CHORDS[chord]
        last = k == 7

        # drums
        for beat in range(4):
            if section == 1 and k >= 6 and beat % 2:  # thin the kick before the drop back in
                continue
            put(dry, "kick", kick, bar, beat * 4, 0.66)
            kicks.append((bar * 16 + beat * 4) * STEP)
        for s in (4, 12):
            put(dry, "clap", clap, bar, s, 0.3, 0.05, 0.35)
        for s, c in enumerate(FILL if last else KOMPANG):
            if c != ".":
                accent = 1.0 if s % 4 == 0 else 0.78
                if last:
                    accent = 0.6 + 0.45 * s / 15
                put(dry, "bum" if c == "b" else "pak", (lambda c=c: kompang("bum" if c == "b" else "pak")), bar, s,
                    (0.36 if c == "b" else 0.24) * accent, -0.35 if c == "b" else 0.35, 0.2)
        for s in range(16):
            put(dry, "shaker", shaker, bar, s, 0.075 if s % 4 == 2 else 0.034, 0.25 if s % 2 else -0.25)
        if k == 0:
            put(dry, "gong", gong, bar, 0, 0.32, 0, 0.3)
            put(dry, "crash", crash, bar, 0, 0.12, 0.2, 0.2)

        # bass: root on the beat, octave off the beat
        for s in range(0, 16, 2):
            octave = 2 if root == "C" else 1
            name = root + str(octave + (s % 4 == 2))
            if section == 1 and s in (6, 14):
                name = fifth + "2"
            put(duck, "bass" + name, (lambda name=name: bass(note(name), STEP * 1.7)), bar, s, 0.36)

        # harmony
        freqs = [note(n + "4") if n not in ("G", "A", "B", "G#") else note(n + "3") for n in CHORDS[chord]]
        put(duck, "pad" + chord, (lambda freqs=freqs: pad(freqs, STEP * 16)), bar, 0, 0.13 if section != 1 else 0.17, 0, 0.3)
        arp = [CHORDS[chord][i % 3] + ("5" if i < 3 else "6") for i in (0, 1, 2, 3, 2, 1)]
        for s in range(16):
            n = arp[s % 6]
            put(dry, "chip" + n, (lambda n=n: chip(note(n))), bar, s, 0.028 if section != 1 else 0.04, 0.55 if s % 2 else -0.55, 0.4)

        # melody
        if section != 1:
            for s, n in HOOK[k]:
                put(dry, "cak" + n, (lambda n=n: caklempong(note(n))), bar, s, 0.44 if s % 8 == 0 else 0.36, -0.12, 0.4)
                if section == 2:  # last time round the hook gets a partner an octave down
                    low_n = n[:-1] + str(int(n[-1]) - 1)
                    put(dry, "cak" + low_n, (lambda low_n=low_n: caklempong(note(low_n))), bar, s, 0.24, 0.3, 0.3)
            for s in (2, 6, 10, 14):
                n = fifth + "4"
                put(dry, "cak" + n, (lambda n=n: caklempong(note(n))), bar, s, 0.09, 0.45, 0.4)
        else:
            for s, n, length in TUNE[k]:
                put(dry, f"lead{n}{length}", (lambda n=n, length=length: lead(note(n), length * STEP * 0.94)), bar, s, 0.25, 0.08, 0.5)
            for s in (0, 3, 6, 8, 11, 14):
                n = CHORDS[chord][(s // 3) % 3] + "5"
                put(dry, "cak" + n, (lambda n=n: caklempong(note(n))), bar, s, 0.13, -0.4, 0.4)

    # the beat pushes the bass and pads down a little on every kick
    pump = np.ones(LOOP)
    time = np.arange(LOOP) / SR
    for at in kicks:
        d = (time - at) % (LOOP / SR)
        pump = np.minimum(pump, 1 - 0.55 * np.exp(-d / 0.085))
    duck *= pump[:, None]

    ir_t = t(1.1)
    room = np.stack([low(high(noise(1.1), 250), 5200) * np.exp(-ir_t / 0.24) for _ in range(2)], axis=1)
    room /= np.sqrt(np.sum(room**2, axis=0))
    tail = np.zeros((LOOP, 2))
    tail[: len(room)] = room
    wet = np.fft.irfft(np.fft.rfft(wet, axis=0) * np.fft.rfft(tail, axis=0), LOOP, axis=0)

    mix = dry + duck + wet * 0.55
    # tilt towards the treble: phone speakers barely reproduce the low end
    lift = lambda f: 1 + 0.5 / (1 + (2200 / np.maximum(f, 1)) ** 2) + 0.7 / (1 + (6000 / np.maximum(f, 1)) ** 4)
    mix = np.fft.irfft(np.fft.rfft(mix, axis=0) * lift(np.fft.rfftfreq(LOOP, 1 / SR))[:, None], LOOP, axis=0)
    mix = np.tanh(mix * 0.8)
    return mix * (0.89 / np.max(np.abs(mix)))


# ---------------------------------------------------------------- one-shot effects


def layer(sec, *parts):
    out = np.zeros(int(sec * SR))
    for at, x, gain in parts:
        i = int(at * SR)
        x = x[: len(out) - i]
        out[i : i + len(x)] += x * gain
    return out


def sfx():
    s = {}
    # hawker-stall roller shutter: slats rattle past, then it slams
    rattle = np.zeros(int(0.62 * SR))
    at = 0.0
    while at < 0.4:
        n = band(noise(0.03), 700, 4200) * np.exp(-t(0.03) / 0.006)
        i = int(at * SR)
        rattle[i : i + len(n)] += n * (0.35 + at)
        at += 0.03 - 0.028 * at
    slam_t = t(0.22)
    slam = np.sin(2 * np.pi * np.cumsum(52 + 70 * np.exp(-slam_t / 0.03)) / SR) * np.exp(-slam_t / 0.07) + band(noise(0.22), 500, 2600) * np.exp(-slam_t / 0.035) * 0.6
    s["shutter"] = fade(layer(0.64, (0, peak(rattle), 0.5), (0.4, peak(slam), 0.95)))
    s["drop"] = fade(layer(0.34, (0, kick(), 0.9), (0, kompang("bum"), 0.5), (0.004, kompang("pak"), 0.25)))
    tt = t(0.2)
    s["beep"] = fade(peak(sum(np.sin(2 * np.pi * 660 * k * tt) / k for k in (1, 3, 5)) * np.exp(-tt / 0.075)), 0.002, 0.03)
    stab_t = t(0.9)
    stab = low(sum(saw(f, stab_t, d, 16) for f in (110, 164.8, 220, 329.6) for d in (-0.003, 0.003)), 2600) * np.exp(-stab_t / 0.26)
    s["fight"] = fade(layer(2.6, (0, gong(98, 2.6), 0.85), (0, peak(stab), 0.5), (0, kick(), 0.8), (0, crash(1.6), 0.28), (0.0, kompang("pak"), 0.4), (0.12, kompang("bum"), 0.45), (0.2, kompang("pak"), 0.35)), 0.001, 0.5)
    hit_t = t(0.18)
    hit = low(noise(0.18), 1700) * np.exp(-hit_t / 0.02) + np.sin(2 * np.pi * np.cumsum(70 + 130 * np.exp(-hit_t / 0.02)) / SR) * np.exp(-hit_t / 0.05)
    s["vote"] = fade(layer(0.62, (0, peak(hit), 0.85), (0.045, caklempong(note("A5"), 0.55), 0.34), (0.105, caklempong(note("E6"), 0.5), 0.36)))
    tt = t(0.14)
    s["pop"] = fade(peak(np.sin(2 * np.pi * np.cumsum(380 + 620 * (1 - np.exp(-tt / 0.03))) / SR) * np.exp(-tt / 0.032)), 0.002, 0.02)
    tt = t(0.06)
    s["tick"] = fade(peak(np.sin(2 * np.pi * 1180 * tt) * np.exp(-tt / 0.009) + 0.5 * np.sin(2 * np.pi * 2550 * tt) * np.exp(-tt / 0.005)), 0.0005, 0.01)
    boom_t = t(1.4)
    boom = np.sin(2 * np.pi * np.cumsum(34 + 78 * np.exp(-boom_t / 0.09)) / SR) * np.exp(-boom_t / 0.38)
    s["ko"] = fade(layer(2.4, (0, peak(boom), 0.95), (0, peak(hit), 0.7), (0, crash(2.0), 0.4), (0.0, gong(73.4, 2.4), 0.5), (0, peak(stab), 0.35)), 0.001, 0.5)
    return {k: peak(np.tanh(v * 1.1), 0.86) for k, v in s.items()}


def write_wav(path, x, rate):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1 if x.ndim == 1 else 2)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def mp3(path, x, kbps):
    tmp = path + ".wav"
    write_wav(tmp, x, SR)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-b:a", f"{kbps}k", path], check=True)
    os.remove(tmp)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    loop = compose()
    guard = int(0.25 * SR)
    # A quarter second of the loop sits on each side, so MP3 padding never reaches the loop points
    # (see MUSIC_LOOP in lib/sound.ts: start 0.125 s, length below).
    mp3(os.path.join(OUT, "arena-bgm.mp3"), np.concatenate([loop[-guard:], loop, loop[:guard]]), 96)
    print("loop seconds:", LOOP / SR)
    for name, x in sfx().items():
        if name in ("fight", "ko"):
            mp3(os.path.join(OUT, f"{name}.mp3"), x, 96)
        else:  # short cues stay WAV: no encoder delay
            write_wav(os.path.join(OUT, f"{name}.wav"), np.interp(np.arange(0, len(x), SR / 32000), np.arange(len(x)), low(x, 14000, 4)), 32000)
