"""NOTHING HAPPENED DEV 0.0.4 - '이름 모를 노래 / A Song Without a Name'.

    python3 scripts/nothing-happened-music.py            (the song)
    python3 scripts/nothing-happened-music.py --motif    (DEV 0.0.5: its opening phrase alone, for the bus)
    python3 scripts/nothing-happened-music.py --sunset   (DEV 0.0.7: the sunset hill's arrangement)
    python3 scripts/nothing-happened-music.py --night    (DEV 0.0.8: the night's, piano alone)

An original piece written for this game (the melody, the chords and the
sound are all made here; no sample, no recording, nothing from outside).
Renders src/nothing-happened/assets/temp/audio/theme_unknown_song.ogg (needs
numpy, scipy and ffmpeg). This is the clean "2026 recording"; the radio's
narrow, hissing sound is made live by the game (game/AudioManager.js radio),
so the same file can be reused as it is for the later arrangements.

The piece: F major, 66 bpm, 24 bars (about 90 s). Soft piano over a warm pad,
a long reverb, the hands a little behind or ahead of the beat now and then.
The motif (A C F E | D C A) comes back three times, changed a little each time.
"""
import os
import subprocess
import tempfile
import wave

import numpy as np
from scipy.signal import fftconvolve

SR = 44100
BPM = 66
BEAT = 60 / BPM
BAR = 4 * BEAT
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'nothing-happened', 'assets', 'temp', 'audio', 'theme_unknown_song.ogg')
rng = np.random.default_rng(1218)  # the day of the story

NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}


def hz(name):
    n, o = name[:-1], int(name[-1])
    n = n.replace('Bb', 'A#').replace('Eb', 'D#')
    return 440 * 2 ** ((NOTE[n] + 12 * (o + 1) - 69) / 12)


def piano(f, dur, vel):
    """a soft struck string: partials a touch sharp, the high ones dying first"""
    n = int((dur + 2.5) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * (1 + 0.0004 * k * k)
        if fk > 9000:
            break
        amp = (0.9 / k ** 1.25) * (vel ** (0.6 + 0.15 * k))
        decay = 0.7 + 0.55 * k + f / 900
        out += amp * np.sin(2 * np.pi * fk * t + rng.random() * 6.28) * np.exp(-t * decay)
    # the felt hammer: a very short soft thump
    hit = rng.standard_normal(int(0.012 * SR)) * np.hanning(int(0.012 * SR)) * 0.05 * vel
    out[: hit.size] += np.convolve(hit, np.ones(12) / 12, 'same')
    # damper: the key let go after dur
    rel = np.ones(n)
    k0 = int(dur * SR)
    rel[k0:] = np.exp(-(t[k0:] - dur) * 3.2)
    attack = np.minimum(1, t / 0.004)
    return out * rel * attack


def pad(freqs, dur):
    n = int((dur + 1.5) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.11):
            out += np.sin(2 * np.pi * (f + det) * t + 0.3 * np.sin(2 * np.pi * 0.21 * t)) * 0.5
            out += 0.18 * np.sin(2 * np.pi * 2 * (f + det) * t)
    env = np.minimum(1, t / 1.6) * np.clip((dur + 1.5 - t) / 1.5, 0, 1)
    return out * env / (len(freqs) * 3)


# chords, one a bar: F, Am, Bb, C ... the progression turns once to Dm in the middle
CHORDS = {
    'F': ['F2', 'C3', 'A3', 'F4'], 'Am': ['A2', 'E3', 'C4', 'A3'], 'Bb': ['Bb1', 'F2', 'D3', 'Bb3'], 'C': ['C2', 'G2', 'E3', 'C4'],
    'Dm': ['D2', 'A2', 'F3', 'D4'], 'Gm': ['G1', 'D2', 'Bb2', 'G3'], 'Csus': ['C2', 'G2', 'F3', 'C4'],
}
FORM = ['F', 'C', 'Bb', 'F',                     # intro: pad and the left hand alone
        'F', 'Am', 'Bb', 'C', 'F', 'Am', 'Gm', 'Csus',    # A
        'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Csus', 'C',    # B
        'F', 'Am', 'Bb', 'F']                     # A' and the end
# the melody, (bar, beat, note, beats, velocity)
M = []


def phrase(bar, notes):
    beat = 0.0
    for name, length, vel in notes:
        if name:
            M.append((bar + beat // 4, beat % 4, name, length, vel))
        beat += length


MOTIF = [('A4', 1, 0.55), ('C5', 1, 0.6), ('F5', 1.5, 0.7), ('E5', 0.5, 0.5), ('D5', 1, 0.55), ('C5', 1, 0.5), ('A4', 2, 0.5)]
phrase(4, MOTIF)
phrase(6, [('Bb4', 1, 0.5), ('A4', 1, 0.5), ('G4', 1, 0.48), ('F4', 1, 0.45), ('G4', 3, 0.5), (None, 1, 0)])
phrase(8, MOTIF[:4] + [('D5', 1, 0.55), ('C5', 0.5, 0.48), ('Bb4', 0.5, 0.45), ('A4', 2, 0.5)])
phrase(10, [('G4', 1.5, 0.5), ('A4', 0.5, 0.45), ('Bb4', 1, 0.5), ('D5', 1, 0.55), ('C5', 4, 0.5)])
# B: higher, the motif turned round
phrase(12, [('F5', 1, 0.55), ('E5', 1, 0.5), ('D5', 1.5, 0.6), ('A4', 0.5, 0.45), ('Bb4', 1, 0.5), ('C5', 1, 0.5), ('D5', 2, 0.55)])
phrase(14, [('C5', 1, 0.5), ('A4', 1, 0.48), ('F4', 1, 0.45), ('A4', 1, 0.5), ('G4', 4, 0.45)])
phrase(16, [('F5', 1, 0.55), ('E5', 1, 0.5), ('D5', 1.5, 0.6), ('F5', 0.5, 0.5), ('G5', 1, 0.6), ('F5', 1, 0.55), ('D5', 2, 0.5)])
phrase(18, [('C5', 1.5, 0.5), ('Bb4', 0.5, 0.45), ('A4', 1, 0.45), ('G4', 1, 0.42), ('E4', 2, 0.4), ('G4', 2, 0.42)])
# A': the motif once more, slower at the end, left unfinished on purpose (it loops)
phrase(20, MOTIF[:3] + [('E5', 0.5, 0.45), ('D5', 1, 0.5), ('C5', 1, 0.45), ('A4', 2, 0.45)])
phrase(22, [('Bb4', 1, 0.42), ('A4', 1, 0.4), ('G4', 2, 0.4), ('F4', 4, 0.38)])


def render():
    total = len(FORM) * BAR + 4
    mix_ = np.zeros(int(total * SR) + SR * 4)

    def put(sig, at):
        i = max(0, int(at * SR))
        mix_[i:i + sig.size] += sig[: mix_.size - i]

    for b, ch in enumerate(FORM):
        start = b * BAR
        freqs = [hz(n) for n in CHORDS[ch]]
        put(pad(freqs[1:], BAR) * 0.16, start)
        # the left hand: a slow broken chord, now and then a note left out
        pattern = [0, 1, 2, 3, 2, 1, 2, 3]
        for k, p in enumerate(pattern):
            if rng.random() < 0.12 and k:
                continue
            late = rng.normal(0, 0.018) + (0.03 if k == 0 and b % 4 == 0 else 0)
            vel = (0.42 if k == 0 else 0.3) * (0.85 + 0.3 * rng.random())
            put(piano(freqs[p], BEAT * 1.8, vel) * 0.55, start + k * BEAT / 2 + late)
    for bar, beat, name, length, vel in M:
        late = rng.normal(0, 0.022)
        put(piano(hz(name), length * BEAT * 0.95, vel * (0.9 + 0.2 * rng.random())) * 0.8, bar * BAR + beat * BEAT + late)

    # a long soft room: decaying noise, darker as it fades, a little different each side
    def ir(seed):
        r = np.random.default_rng(seed)
        n = int(3.4 * SR)
        t = np.arange(n) / SR
        x = r.standard_normal(n) * np.exp(-t * 1.9)
        k = np.ones(9) / 9
        return np.convolve(x, k, 'same') * 0.04

    dry = mix_ / (np.max(np.abs(mix_)) + 1e-9)
    left = dry * 0.7 + fftconvolve(dry, ir(1))[: dry.size] * 0.9
    right = dry * 0.7 + fftconvolve(dry, ir(2))[: dry.size] * 0.9
    st = np.stack([left, right], 1)
    st = st[: int((len(FORM) * BAR + 3.5) * SR)]
    # fade out the last seconds, in from nothing: the loop starts quietly again
    n = st.shape[0]
    fade = np.ones(n)
    fade[-int(3 * SR):] = np.linspace(1, 0, int(3 * SR)) ** 1.5
    fade[: int(0.05 * SR)] = np.linspace(0, 1, int(0.05 * SR))
    st *= fade[:, None]
    st *= 0.6 / np.max(np.abs(st))
    return st


def render_motif():
    """DEV 0.0.5: the opening phrase alone (bars 4-5), on the same soft piano, for the
    bus ("아까 들었던 노래가 생각난다."). No pad, a little lighter, about 11 s."""
    global rng
    rng = np.random.default_rng(1226)
    mix_ = np.zeros(int(11 * SR))

    def put(sig, at):
        i = max(0, int(at * SR))
        mix_[i:i + sig.size] += sig[: mix_.size - i]

    for b, ch in enumerate(['F', 'Am']):
        freqs = [hz(n) for n in CHORDS[ch]]
        for k, p in enumerate([0, 1, 2, 3, 2, 1, 2, 3]):
            put(piano(freqs[p], BEAT * 1.8, 0.26 * (0.85 + 0.3 * rng.random())) * 0.5, 0.3 + b * BAR + k * BEAT / 2 + rng.normal(0, 0.015))
    beat = 0.0
    for name, length, vel in MOTIF:
        put(piano(hz(name), length * BEAT * 0.95, vel * 0.9) * 0.8, 0.3 + beat * BEAT + rng.normal(0, 0.02))
        beat += length
    dry = mix_ / (np.max(np.abs(mix_)) + 1e-9)
    r = np.random.default_rng(3)
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    tail = np.convolve(r.standard_normal(n) * np.exp(-t * 2.2), np.ones(9) / 9, 'same') * 0.04
    wet = fftconvolve(dry, tail)[: dry.size]
    st = np.stack([dry * 0.7 + wet * 0.8, dry * 0.7 + np.roll(wet, 331) * 0.8], 1)
    fade = np.ones(st.shape[0])
    fade[-int(2.5 * SR):] = np.linspace(1, 0, int(2.5 * SR)) ** 1.5
    st *= fade[:, None]
    return st * (0.5 / np.max(np.abs(st)))


def strings(f, dur, vel=0.5):
    """DEV 0.0.7: a warm bowed section: three slightly detuned saw-like voices, darker in
    the top, a slow bow in and out, a gentle vibrato that comes in late"""
    n = int((dur + 1.4) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    vib = 1 + 0.0028 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.6) / 0.8, 0, 1)
    for det in (-0.0024, 0.0, 0.0021):
        ph = 2 * np.pi * f * (1 + det) * np.cumsum(vib) / SR
        for k in range(1, 11):
            if f * k > 7000:
                break
            out += (0.9 / k) * np.exp(-k * 0.18) * np.sin(k * ph + rng.random() * 6.28)
    env = np.clip(t / 0.9, 0, 1) ** 1.4 * np.clip((dur + 1.2 - t) / 1.2, 0, 1)
    return out * env * vel / 3


def render_sunset():
    """DEV 0.0.7: 이름 모를 노래, for the sunset hill (theme_unknown_song_sunset). The same
    melody and chords, slower to unfold: the piano alone at first, the strings and a soft pad
    coming in where the view opens out, a wide room, room left between the notes. Not grander,
    only wider. About 92 s; loops (in from quiet, out to quiet)."""
    global rng
    rng = np.random.default_rng(1227)
    form = FORM
    total = len(form) * BAR + 6
    mix_ = np.zeros(int(total * SR) + SR * 6)
    wide = np.zeros_like(mix_)                           # what goes to the long room only

    def put(sig, at, into=mix_):
        i = max(0, int(at * SR))
        into[i:i + sig.size] += sig[: into.size - i]

    for b, ch in enumerate(form):
        start = b * BAR
        freqs = [hz(x) for x in CHORDS[ch]]
        # the left hand: sparser than the song, a long note and two answers
        for k, p_ in enumerate([0, 2, 3] if b < 4 else [0, 1, 2, 3, 2]):
            at = start + [0, 1.5, 2.5, 3, 3.5][k] * BEAT + rng.normal(0, 0.02)
            vel = (0.36 if k == 0 else 0.24) * (0.85 + 0.3 * rng.random())
            put(piano(freqs[p_], BEAT * 2.2, vel) * 0.5, at)
        # the strings and the pad: from bar 8, swelling through the B part, thinner at the end
        if b >= 8:
            swell = {**{i: 0.35 for i in range(8, 12)}, **{i: 0.75 for i in range(12, 20)}, **{i: 0.45 for i in range(20, 24)}}[b]
            for f in freqs[1:]:
                put(strings(f, BAR * 1.02, 0.11 * swell), start, wide)
            put(pad(freqs[1:], BAR) * 0.12 * swell, start, wide)
            if 12 <= b < 20:                             # a counter line in the violas, long notes
                top = freqs[-1] * (2 if b % 2 else 1.5)
                put(strings(top, BAR * 0.98, 0.07), start + BEAT, wide)
    for bar, beat, name, length, vel in M:
        late = rng.normal(0, 0.025) + 0.02
        put(piano(hz(name), length * BEAT * 1.05, vel * 0.85 * (0.9 + 0.2 * rng.random())) * 0.8, bar * BAR + beat * BEAT + late)

    def ir(seed, length):
        r = np.random.default_rng(seed)
        n = int(length * SR)
        t = np.arange(n) / SR
        x = r.standard_normal(n) * np.exp(-t * (6.5 / length))
        return np.convolve(x, np.ones(13) / 13, 'same') * 0.035

    dry = mix_ / (np.max(np.abs(mix_)) + 1e-9)
    wv = wide / (np.max(np.abs(mix_)) + 1e-9)
    left = dry * 0.62 + fftconvolve(dry, ir(11, 3.6))[: dry.size] * 0.8 + wv * 0.5 + fftconvolve(wv, ir(13, 5.2))[: dry.size] * 1.1
    right = dry * 0.62 + fftconvolve(dry, ir(12, 3.6))[: dry.size] * 0.8 + wv * 0.5 + fftconvolve(wv, ir(14, 5.2))[: dry.size] * 1.1
    st = np.stack([left, right], 1)[: int((len(form) * BAR + 5) * SR)]
    n = st.shape[0]
    fade = np.ones(n)
    fade[-int(4.5 * SR):] = np.linspace(1, 0, int(4.5 * SR)) ** 1.6
    fade[: int(0.08 * SR)] = np.linspace(0, 1, int(0.08 * SR))
    st *= fade[:, None]
    return st * (0.62 / np.max(np.abs(st)))


def render_night():
    """DEV 0.0.8: 이름 모를 노래 at night (theme_unknown_song_night), for the room at the end of
    the day and the chapter's last minute. The piano alone, slower (60 bpm), quieter: the
    motif's two A phrases and the last one, the middle part left out; the left hand only a
    low note and one other a bar; a pad so faint it is more the room than an instrument; a
    long soft room; plenty of space between the notes. Ends on a held F, quietly; about 75 s."""
    global rng
    rng = np.random.default_rng(1218 + 8)
    beat = 60 / 60
    bar = 4 * beat
    # bars of the song used here -> where they go (two bars of left hand alone first)
    take = {4: 2, 5: 3, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, 11: 9, 20: 11, 21: 12, 22: 13, 23: 14}
    form = ['F', 'Bb'] + [FORM[k] for k in range(4, 12)] + ['Dm'] + [FORM[k] for k in range(20, 24)] + ['F']
    total = len(form) * bar + 8
    mix_ = np.zeros(int(total * SR) + SR * 8)
    room = np.zeros_like(mix_)

    def put(sig, at, into=mix_):
        i = max(0, int(at * SR))
        into[i:i + sig.size] += sig[: into.size - i]

    for b, ch in enumerate(form):
        start = b * bar
        freqs = [hz(x) for x in CHORDS[ch]]
        last = b == len(form) - 1
        put(piano(freqs[0], bar * (1.8 if last else 1.1), 0.27 * (0.9 + 0.2 * rng.random())) * 0.5, start + rng.normal(0, 0.02))
        if not last:
            put(piano(freqs[2], beat * 2.4, 0.17 * (0.85 + 0.3 * rng.random())) * 0.45, start + 2 * beat + rng.normal(0, 0.03))
        else:  # the last chord, held, its notes one after another
            for k, f in enumerate(freqs[1:]):
                put(piano(f, bar * 1.6, 0.16) * 0.42, start + 0.35 * (k + 1))
        put(pad(freqs[1:], bar) * 0.045, start, room)
    for b0, beat0, name, length, vel in M:
        if int(b0) not in take:
            continue
        at = take[int(b0)] * bar + beat0 * beat + rng.normal(0, 0.03) + 0.03
        put(piano(hz(name), length * beat * 1.15, vel * 0.72 * (0.9 + 0.2 * rng.random())) * 0.8, at)

    def ir(seed, length):
        r = np.random.default_rng(seed)
        n = int(length * SR)
        t = np.arange(n) / SR
        x = r.standard_normal(n) * np.exp(-t * (6.0 / length))
        return np.convolve(x, np.ones(17) / 17, 'same') * 0.033

    dry = mix_ / (np.max(np.abs(mix_)) + 1e-9)
    rv = room / (np.max(np.abs(mix_)) + 1e-9)
    left = dry * 0.66 + fftconvolve(dry, ir(21, 4.2))[: dry.size] * 0.85 + fftconvolve(rv, ir(23, 4.6))[: dry.size] * 0.9
    right = dry * 0.66 + fftconvolve(dry, ir(22, 4.2))[: dry.size] * 0.85 + fftconvolve(rv, ir(24, 4.6))[: dry.size] * 0.9
    st = np.stack([left, right], 1)[: int((len(form) * bar + 7) * SR)]
    n = st.shape[0]
    fade = np.ones(n)
    fade[-int(5 * SR):] = np.linspace(1, 0, int(5 * SR)) ** 1.8
    fade[: int(0.1 * SR)] = np.linspace(0, 1, int(0.1 * SR))
    st *= fade[:, None]
    return st * (0.5 / np.max(np.abs(st)))


def write_ogg(st, out):
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'song.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(2)
            f.setsampwidth(2)
            f.setframerate(SR)
            f.writeframes((st * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', out], check=True)


def main():
    import sys
    if '--sunset' in sys.argv:  # DEV 0.0.7: the sunset hill's arrangement; the song itself is left as it is
        out = OUT.replace('theme_unknown_song.ogg', 'theme_unknown_song_sunset.ogg')
        st = render_sunset()
        write_ogg(st, out)
        print(f'theme_unknown_song_sunset.ogg  {st.shape[0] / SR:.1f} s  {os.path.getsize(out) // 1024} KB')
        return
    if '--night' in sys.argv:  # DEV 0.0.8: the room at night and the chapter's end; the song and the sunset's are left as they are
        out = OUT.replace('theme_unknown_song.ogg', 'theme_unknown_song_night.ogg')
        st = render_night()
        write_ogg(st, out)
        print(f'theme_unknown_song_night.ogg  {st.shape[0] / SR:.1f} s  {os.path.getsize(out) // 1024} KB')
        return
    if '--motif' in sys.argv:  # DEV 0.0.5: only the motif; the song itself is left as it is
        out = OUT.replace('theme_unknown_song.ogg', 'theme_unknown_song_motif.ogg')
        st = render_motif()
        write_ogg(st, out)
        print(f'theme_unknown_song_motif.ogg  {st.shape[0] / SR:.1f} s  {os.path.getsize(out) // 1024} KB')
        return
    st = render()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'song.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(2)
            f.setsampwidth(2)
            f.setframerate(SR)
            f.writeframes((st * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', OUT], check=True)
    print(f'theme_unknown_song.ogg  {st.shape[0] / SR:.1f} s  {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
