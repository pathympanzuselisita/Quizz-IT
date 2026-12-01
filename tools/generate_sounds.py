#!/usr/bin/env python3
"""
Génère tous les sons et musiques de Quizz It par synthèse (aucun échantillon externe :
100 % original et libre de droits). Sortie : assets/sounds/*.mp3

Usage : python3 tools/generate_sounds.py   (nécessite numpy et ffmpeg)
"""
import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 32000
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
rng = np.random.default_rng(7)


# ---------- briques de base ----------

def t_axis(dur):
    return np.arange(int(SR * dur)) / SR


def note(n):
    """Numéro MIDI → fréquence (Hz)."""
    return 440.0 * 2 ** ((n - 69) / 12)


def env(dur, a=0.005, d=0.1, s=0.6, r=0.1):
    """Enveloppe ADSR de longueur dur (la release est incluse dans dur)."""
    n = int(SR * dur)
    e = np.zeros(n)
    ia, idd, ir = int(SR * a), int(SR * d), int(SR * r)
    isus = max(0, n - ia - idd - ir)
    seg = [np.linspace(0, 1, max(ia, 1)), np.linspace(1, s, max(idd, 1)), np.full(isus, s), np.linspace(s, 0, max(ir, 1))]
    c = np.concatenate(seg)[:n]
    e[: len(c)] = c
    return e


def osc(freq, dur, kind='sine', detune=0.0):
    t = t_axis(dur)
    f = freq * (1 + detune)
    ph = 2 * np.pi * f * t
    if kind == 'sine':
        return np.sin(ph)
    if kind == 'tri':
        return 2 / np.pi * np.arcsin(np.sin(ph))
    if kind == 'saw':  # dents de scie à bande limitée (somme d'harmoniques)
        out = np.zeros_like(t)
        for k in range(1, int(min(40, SR / 2 / max(f, 1)))):
            out += np.sin(k * ph) / k
        return out * 0.6
    if kind == 'square':
        out = np.zeros_like(t)
        for k in range(1, int(min(40, SR / 2 / max(f, 1))), 2):
            out += np.sin(k * ph) / k
        return out * 0.8
    raise ValueError(kind)


def lowpass(x, cutoff):
    """Filtre passe-bas simple (un pôle), cutoff fixe ou tableau (balayage)."""
    cut = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    alpha = 1 - np.exp(-2 * np.pi * cut / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha[i] * (x[i] - acc)
        y[i] = acc
    return y


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def reverb(x, mix=0.25, decay=0.5):
    """Petite réverbération par lignes à retard (suffisante pour des effets courts)."""
    out = np.copy(x)
    for delay_ms, g in [(29, 0.6), (37, 0.55), (53, 0.5), (71, 0.45), (97, 0.4)]:
        d = int(SR * delay_ms / 1000)
        y = np.zeros(len(x) + d * 6)
        y[: len(x)] += x
        for k in range(1, 6):
            y[d * k : d * k + len(x)] += x * (g * decay) ** k
        out = out + mix * y[: len(x)] / 3
    return out


def pad_to(x, dur):
    n = int(SR * dur)
    return np.pad(x, (0, max(0, n - len(x))))[:n]


def mix_at(buf, x, start):
    i = int(SR * start)
    j = min(len(buf), i + len(x))
    buf[i:j] += x[: j - i]


def normalize(x, peak=0.89):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def save(name, x, bitrate='96k', fmt='mp3'):
    os.makedirs(OUT, exist_ok=True)
    x = normalize(x)
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        tmp = f.name
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    # Les musiques restent en WAV : le MP3 ajoute un silence au début qui « troue » les boucles
    dst = os.path.join(OUT, f'{name}.{fmt}')
    if fmt == 'wav':
        os.replace(tmp, dst)
    else:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-b:a', bitrate, dst], check=True)
        os.remove(tmp)
    print(f'{name}.{fmt}  {len(x) / SR:.2f} s  {os.path.getsize(dst) // 1024} Ko')


def bell(n, dur, gain=1.0):
    """Cloche douce (partiels inharmoniques)."""
    f = note(n)
    x = sum(a * osc(f * r, dur) for r, a in [(1, 1), (2.0, 0.45), (3.01, 0.22), (4.2, 0.1)])
    return x * env(dur, 0.002, dur * 0.4, 0.15, dur * 0.5) * gain


def pluck(n, dur, gain=1.0, bright=3500):
    f = note(n)
    x = osc(f, dur, 'saw') + 0.5 * osc(f, dur, 'saw', 0.006)
    x = lowpass(x, np.linspace(bright, 500, int(SR * dur)))
    return x * env(dur, 0.003, 0.12, 0.25, dur * 0.5) * gain


def noise(dur):
    return rng.uniform(-1, 1, int(SR * dur))


# ---------- effets sonores ----------

def sfx_tap():
    d = 0.07
    x = osc(note(84), d, 'sine') * env(d, 0.001, 0.03, 0.0, 0.035)
    x += 0.3 * lowpass(noise(d), 3000) * env(d, 0.001, 0.01, 0, 0.01)
    save('tap', x * 0.6)


def sfx_correct():
    buf = np.zeros(int(SR * 0.9))
    for i, n in enumerate([76, 79, 84]):  # mi, sol, do (majeur, montant)
        mix_at(buf, bell(n, 0.55, 1 - i * 0.1), i * 0.075)
    mix_at(buf, 0.35 * bell(91, 0.5), 0.22)
    save('correct', reverb(buf, 0.35))


def sfx_wrong():
    buf = np.zeros(int(SR * 0.55))
    for i, n in enumerate([52, 49]):
        d = 0.22
        x = osc(note(n), d, 'square') + 0.6 * osc(note(n), d, 'square', 0.01)
        x = lowpass(x, 900) * env(d, 0.005, 0.05, 0.6, 0.08)
        mix_at(buf, x, i * 0.16)
    save('wrong', reverb(buf, 0.15))


def sfx_tick():
    d = 0.06
    x = osc(note(96), d) * env(d, 0.0005, 0.02, 0, 0.02) + 0.4 * highpass(noise(d), 4000) * env(d, 0.0005, 0.008, 0, 0.005)
    save('tick', x * 0.7)


def sfx_timeout():
    d = 0.5
    t = t_axis(d)
    x = np.sin(2 * np.pi * (220 - 120 * t / d) * t) * env(d, 0.005, 0.15, 0.3, 0.25)
    save('timeout', reverb(lowpass(x, 1200), 0.2))


def sfx_whoosh():
    d = 0.35
    x = noise(d)
    x = lowpass(x, np.linspace(400, 5000, int(SR * d)) * np.hanning(int(SR * d)) + 200)
    save('whoosh', x * env(d, 0.12, 0.1, 0.6, 0.15) * 0.8)


def sfx_victory():
    buf = np.zeros(int(SR * 2.2))
    seq = [(60, 0.0), (64, 0.12), (67, 0.24), (72, 0.36)]
    for n, s in seq:
        mix_at(buf, pluck(n + 12, 0.3, 0.8, 5000), s)
    # accord final tenu (cuivres synthétiques)
    for n in [60, 64, 67, 72, 76]:
        d = 1.6
        x = osc(note(n), d, 'saw') + osc(note(n), d, 'saw', 0.004)
        x = lowpass(x, np.linspace(1200, 4200, int(SR * d))) * env(d, 0.03, 0.3, 0.7, 0.6)
        mix_at(buf, 0.35 * x, 0.5)
    mix_at(buf, 0.5 * bell(96, 1.2), 0.5)
    save('victory', reverb(buf, 0.3))


def sfx_defeat():
    buf = np.zeros(int(SR * 1.4))
    for i, n in enumerate([67, 65, 62, 57]):
        mix_at(buf, pluck(n, 0.45, 0.7, 1800), i * 0.18)
    save('defeat', reverb(buf, 0.3))


def sfx_promotion():
    buf = np.zeros(int(SR * 2.4))
    for i, n in enumerate([72, 76, 79, 84, 88, 91, 96]):
        mix_at(buf, bell(n, 0.7, 0.8), i * 0.07)
    t = t_axis(1.6)
    shimmer = sum(np.sin(2 * np.pi * note(n) * t) for n in [84, 88, 91]) * env(1.6, 0.2, 0.4, 0.5, 0.8) * 0.25
    mix_at(buf, shimmer * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)), 0.45)
    save('promotion', reverb(buf, 0.4))


def sfx_message():
    buf = np.zeros(int(SR * 0.35))
    mix_at(buf, bell(88, 0.2, 0.7), 0)
    mix_at(buf, bell(93, 0.25, 0.6), 0.07)
    save('message', buf)


def sfx_versus():
    d = 1.0
    t = t_axis(d)
    boom = np.sin(2 * np.pi * (110 * np.exp(-t * 6) + 40) * t) * env(d, 0.002, 0.3, 0.3, 0.6)
    hit = lowpass(noise(d), np.linspace(6000, 300, len(t))) * env(d, 0.001, 0.12, 0.05, 0.2)
    save('versus', reverb(boom + 0.6 * hit, 0.3))


# ---------- musiques « fun » : tonalité majeure, rebond, petite mélodie qui reste en tête ----------

def marimba(n, dur, gain=1.0):
    """Lame de bois : son rond et joyeux, attaque très courte."""
    f = note(n)
    x = osc(f, dur) + 0.35 * osc(f * 4, dur) * np.exp(-t_axis(dur) * 40) + 0.12 * osc(f * 10, dur) * np.exp(-t_axis(dur) * 90)
    return x * env(dur, 0.002, dur * 0.3, 0.25, dur * 0.6) * gain


def chip(n, dur, gain=1.0):
    """Petit lead carré façon jeu vidéo, avec un léger vibrato."""
    f = note(n)
    t = t_axis(dur)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 6 * t) * np.clip(t / 0.15, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = np.zeros_like(t)
    for k in range(1, 12, 2):
        x += np.sin(k * ph) / k
    return lowpass(x, 3200) * env(dur, 0.004, 0.06, 0.55, min(0.08, dur * 0.4)) * gain


def drum(kind):
    if kind == 'kick':
        d = 0.3
        tt = t_axis(d)
        return 0.7 * np.sin(2 * np.pi * (50 + 110 * np.exp(-tt * 35)) * tt) * env(d, 0.001, 0.12, 0.2, 0.14)
    if kind == 'clap':  # trois petits éclats rapprochés = un « clap »
        d = 0.18
        x = np.zeros(int(SR * d))
        for k, off in enumerate([0, 0.011, 0.022]):
            burst = lowpass(highpass(noise(0.16), 900), 5000) * env(0.16, 0.001, 0.03 if k < 2 else 0.09, 0.0, 0.05)
            mix_at(x, burst, off)
        return 0.32 * x
    if kind == 'hat':
        d = 0.045
        return 0.07 * highpass(noise(d), 7500) * env(d, 0.001, 0.02, 0, 0.02)
    if kind == 'ohat':
        d = 0.16
        return 0.06 * highpass(noise(d), 6500) * env(d, 0.001, 0.05, 0.3, 0.1)
    if kind == 'shaker':
        d = 0.06
        return 0.035 * highpass(noise(d), 5000) * env(d, 0.015, 0.02, 0, 0.02)
    raise ValueError(kind)


def render_fun(bpm, chords, melody, lead, bass_steps, drums, stab_steps, gains):
    """Boucle de len(chords) mesures. chords : (fondamentale MIDI, 'm' ou ''), melody : une liste de
    (temps, note, durée) par mesure, bass_steps : (temps, +octave?, durée), stab_steps : temps des accords."""
    beat = 60 / bpm
    bar_len = 4 * beat
    bars = len(chords)
    total = bars * bar_len
    buf = np.zeros(int(SR * (total + 2.0)))
    drum_cache = {k: drum(k) for k in drums}
    for b, (root, quality) in enumerate(chords):
        start = b * bar_len
        tri = [root, root + (3 if quality == 'm' else 4), root + 7]
        # accords plaqués en contretemps (« rebond »)
        for pos in stab_steps:
            d = beat * 0.42
            x = sum(osc(note(n + 12), d, 'saw', dt) for n in tri for dt in (0.004, -0.004))
            x = lowpass(x, 2400) * env(d, 0.003, 0.08, 0.35, 0.06)
            mix_at(buf, gains['stab'] * x / 6, start + pos * beat)
        # basse qui saute d'octave
        for pos, up, dur in bass_steps:
            d = dur * beat
            n = root - 12 + (12 if up else 0)
            x = 0.55 * osc(note(n), d, 'square') + osc(note(n), d)
            mix_at(buf, gains['bass'] * lowpass(x, 600) * env(d, 0.003, 0.06, 0.6, 0.04), start + pos * beat)
        # mélodie
        for pos, n, dur in melody[b]:
            mix_at(buf, gains['lead'] * lead(n, dur * beat), start + pos * beat)
        # percussions
        for kind, positions in drums.items():
            for pos in positions:
                mix_at(buf, drum_cache[kind], start + pos * beat)
    n = int(SR * total)
    loop = buf[:n].copy()
    loop[: len(buf) - n] += buf[n:]  # la traîne revient au début : boucle sans coupure
    return reverb(loop, 0.14, 0.35)


def music_menu():
    # Accueil : fa majeur, 112 BPM, marimba sautillant (I – V – vi – IV)
    F, C, Dm, Bb = (53, ''), (48, ''), (50, 'm'), (46, '')
    chords = [F, C, Dm, Bb, F, C, Dm, Bb]
    phrase_a = [
        [(0, 72, 0.5), (0.5, 69, 0.5), (1, 72, 0.5), (2, 74, 0.5), (2.5, 72, 1), (3.5, 69, 0.5)],
        [(0, 67, 0.5), (0.5, 69, 0.5), (1, 72, 1), (2.5, 67, 0.5), (3, 64, 1)],
        [(0, 69, 0.5), (0.5, 72, 0.5), (1, 74, 0.5), (1.5, 77, 1), (3, 74, 0.5), (3.5, 72, 0.5)],
        [(0, 70, 1), (1, 74, 0.5), (1.5, 72, 0.5), (2, 70, 0.5), (2.5, 69, 1.5)],
    ]
    phrase_b = phrase_a[:3] + [[(0, 74, 0.5), (0.5, 72, 0.5), (1, 70, 0.5), (1.5, 69, 0.5), (2, 67, 0.5), (2.5, 65, 1.5)]]
    x = render_fun(
        112, chords, phrase_a + phrase_b, marimba,
        bass_steps=[(0, False, 0.45), (0.5, True, 0.3), (1.5, False, 0.3), (2, False, 0.45), (2.5, True, 0.3), (3.5, True, 0.3)],
        drums={'kick': [0, 2, 2.75], 'clap': [1, 3], 'hat': [0.5, 1.5, 2.5, 3.5], 'shaker': [i * 0.25 for i in range(16)]},
        stab_steps=[0.5, 1.5, 2.5, 3.5],
        gains={'stab': 0.22, 'bass': 0.3, 'lead': 0.32},
    )
    save('music_menu', x * 0.8, fmt='wav')


def music_game():
    # En partie : sol majeur, 128 BPM, petit lead « jeu vidéo » plein d'énergie (I – V – vi – IV)
    G, D, Em, C = (55, ''), (50, ''), (52, 'm'), (48, '')
    chords = [G, D, Em, C, G, D, Em, C]
    e = lambda notes: [(i * 0.5, n, 0.45) for i, n in enumerate(notes) if n is not None]
    phrase = [
        e([79, 76, 74, 76, 79, None, 74, 71]),
        e([78, 74, 69, 74, 78, None, 76, 74]),
        e([76, 71, 67, 71, 76, 79, 76, 74]),
        e([72, 76, 79, 76, 72, None, 74, 72]),
    ]
    ending = e([71, 74, 79, None, 78, None, 79, None])
    x = render_fun(
        128, chords, phrase + phrase[:3] + [ending], chip,
        bass_steps=[(i * 0.5, i % 2 == 1, 0.3) for i in range(8)],
        drums={'kick': [0, 1, 2, 3], 'clap': [1, 3], 'ohat': [0.5, 1.5, 2.5, 3.5], 'hat': [0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.25, 3.75]},
        stab_steps=[0.5, 1.5, 2.5, 3.5],
        gains={'stab': 0.2, 'bass': 0.32, 'lead': 0.2},
    )
    save('music_game', x * 0.8, fmt='wav')


if __name__ == '__main__':
    for f in [sfx_tap, sfx_correct, sfx_wrong, sfx_tick, sfx_timeout, sfx_whoosh, sfx_victory, sfx_defeat, sfx_promotion, sfx_message, sfx_versus, music_menu, music_game]:
        f()
