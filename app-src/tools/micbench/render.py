"""Render scenarios with real piano samples heard through a laptop mic in a room.
Writes <name>.f32 (48 kHz mono float32) + <name>.json (steps with onset times, wrong notes)."""
import numpy as np, json, sys, itertools
from scipy.signal import fftconvolve, butter, sosfilt
from scenarios import SCEN, WRONG, HOLD
SCEN.update(HOLD)
SR = 48000
import os
SAMPLES = os.environ.get('PIANO_SAMPLES', os.path.expanduser('~/pianosamples'))
BANK = {k: {int(m): v for m, v in np.load(f'{SAMPLES}/{k}.npz').items()} for k in ['salamander', 'fluid', 'musyng']}

def sample(piano, m, cents):
    bank = BANK[piano]
    src = min(bank, key=lambda k: abs(k - m))
    ratio = 2 ** ((m - src) / 12 + cents / 1200)
    a = bank[src]
    n = int(len(a) / ratio)
    return np.interp(np.arange(n) * ratio, np.arange(len(a)), a).astype(np.float32)

def rir(rt60, rng):
    n = int(rt60 * SR)
    t = np.arange(n) / SR
    h = rng.standard_normal(n) * np.exp(-6.9 * t / rt60) * 0.08
    h[0] = 1.0
    for d, g in [(0.0031, 0.5), (0.0067, 0.35), (0.011, 0.3), (0.017, 0.22)]:
        h[int(d * SR)] += g * rng.choice([-1, 1])
    return h

def render(name, piano='salamander', cents=0, rt60=0.5, mic='laptop', level=0.15, noise=0.002, seed=1, human=0.02, vel_spread=0.25):
    rng = np.random.default_rng(seed)
    base, wrong = name, {}
    if name in WRONG: base, wrong = WRONG[name]
    sc = SCEN[base]; six = sc['six']
    steps = []  # {t, notes, wrong?}
    ev = []     # (midi, t, dur, vel)
    shift = 0.0
    for i, (notes, st, ln) in enumerate(sc['steps']):
        t = st * six + shift + 0.6
        if i in wrong:
            w = wrong[i]
            tw = t + rng.normal(0, human)
            ev.append((w, tw, ln * six * 0.9, 0.8)); steps.append({'t': tw, 'notes': notes, 'wrong': w})
            shift += max(0.6, ln * six); t = st * six + shift + 0.6
        tt = t + rng.normal(0, human)
        melody = max(notes)
        for n in notes:
            v = 0.85 if n == melody else 0.6
            v *= 1 + rng.uniform(-vel_spread, vel_spread) * 0.5
            ev.append((n, tt + (rng.normal(0, 0.008) if len(notes) > 1 else 0), ln * six * 0.92, v))
        if i in wrong: steps[-1]['fix_t'] = tt
        else: steps.append({'t': tt, 'notes': notes})
    total = max(t + d for _, t, d, _ in ev) + 2.5
    y = np.zeros(int(total * SR), np.float32)
    pedal = sc.get('pedal', False)
    # pedal: hold notes until the next step whose lowest note is in the bass (new harmony)
    bass_t = sorted(t for (m, t, d, v) in ev if m < 58) + [total]
    for (m, t, d, v) in ev:
        s = sample(piano, m, cents)
        end = d
        if pedal:
            nb = next((b for b in bass_t if b > t + 0.05), total); end = max(d, nb - t)
        n_end = min(len(s), int((end + 0.12) * SR))
        s = s[:n_end].copy()
        rel = int(0.12 * SR); r0 = max(0, n_end - rel)
        s[r0:] *= np.linspace(1, 0, n_end - r0) ** 2
        # soft notes are darker
        if v < 0.7:
            sos = butter(1, 2500 + 4000 * v, 'low', fs=SR, output='sos'); s = sosfilt(sos, s).astype(np.float32)
        i = int(t * SR)
        seg = s[:len(y) - i] * (v ** 1.6)
        y[i:i + len(seg)] += seg
    y = fftconvolve(y, rir(rt60, rng))[:len(y)].astype(np.float32)
    if mic == 'laptop':
        y = sosfilt(butter(2, 220, 'high', fs=SR, output='sos'), y)
        y = sosfilt(butter(1, 120, 'high', fs=SR, output='sos'), y)
        y = sosfilt(butter(2, 9000, 'low', fs=SR, output='sos'), y)
    elif mic == 'phone':
        y = sosfilt(butter(2, 140, 'high', fs=SR, output='sos'), y)
        y = sosfilt(butter(2, 11000, 'low', fs=SR, output='sos'), y)
    y = y / (np.max(np.abs(y)) + 1e-9) * level
    # room noise (pink-ish) + mic hiss + hum
    wn = rng.standard_normal(len(y)).astype(np.float32)
    pink = sosfilt(butter(1, 400, 'low', fs=SR, output='sos'), wn) * 3
    tt = np.arange(len(y)) / SR
    y = y + noise * (0.5 * wn + pink) + noise * 0.5 * np.sin(2 * np.pi * 50 * tt)
    return y.astype(np.float32), {'steps': steps, 'sr': SR, 'piano': piano, 'cents': cents, 'mic': mic, 'rt60': rt60, 'level': level}

if __name__ == '__main__':
    out = sys.argv[1]
    import os; os.makedirs(out, exist_ok=True)
    hold = len(sys.argv) > 2 and sys.argv[2] == 'hold'
    names = (list(HOLD) + ['elise_theme', 'ode_wrong', 'scale_lh']) if hold else [n for n in list(SCEN) + list(WRONG) if n not in HOLD]
    variants = [
        dict(piano='musyng', cents=-15, mic='laptop', rt60=0.6, level=0.1),
        dict(piano='salamander', cents=10, mic='phone', rt60=0.3, level=0.2),
        dict(piano='fluid', cents=35, mic='laptop', rt60=0.5, level=0.04, noise=0.003),
        dict(piano='salamander', cents=-25, mic='laptop', rt60=1.0, level=0.08),
    ] if hold else [
        dict(piano='salamander', cents=0, mic='laptop', rt60=0.5, level=0.15),
        dict(piano='fluid', cents=-30, mic='laptop', rt60=0.7, level=0.06),
        dict(piano='musyng', cents=20, mic='laptop', rt60=0.4, level=0.25),
        dict(piano='salamander', cents=-40, mic='laptop', rt60=0.8, level=0.03, noise=0.0015),
        dict(piano='fluid', cents=0, mic='phone', rt60=0.5, level=0.12),
    ]
    idx = []
    for vi, v in enumerate(variants):
        for n in names:
            y, meta = render(n, seed=vi * 7 + (101 if hold else 3), **v)
            fn = f'{n}__v{vi}'
            y.tofile(f'{out}/{fn}.f32'); json.dump(meta, open(f'{out}/{fn}.json', 'w'))
            idx.append(fn)
    json.dump(idx, open(f'{out}/index.json', 'w'))
    print(len(idx), 'clips')
