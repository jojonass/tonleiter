import json, sys, numpy as np, wave
sys.argv = sys.argv[:1] + sys.argv[1:]
import render as R
fl = json.load(open(sys.argv[1])); out = sys.argv[2]; var = json.loads(sys.argv[3]); six = float(sys.argv[4]) if len(sys.argv) > 4 else 0.35
steps = [(s['notes'], round(s['start'] * 16), max(1, round(s['dur'] * 16))) for s in fl['steps']]
R.SCEN['floor'] = dict(steps=steps, six=six, pedal=var.pop('pedal', True))
y, meta = R.render('floor', **var)
lead = np.zeros(int(1.0 * 48000), np.float32); y = np.concatenate([lead, y, np.zeros(48000 * 3, np.float32)])
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
print(out, len(y) / 48000, 's')
