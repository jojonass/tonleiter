# Listening test bench

Simulates an acoustic piano heard through a laptop microphone and runs wait mode on it.

- Real piano recordings: Salamander Grand, FluidR3 and MusyngKite samples (`fetch_samples.py`, saved outside the repo).
- `render.py` builds performances (Für Elise theme, scales, chords, Alberti bass, wrong notes …) with pedal,
  room reverb, a laptop-mic bass roll-off, room noise, quiet levels and out-of-tune pianos (±40 cents).
  `python3 render.py clips` = tuning set, `python3 render.py hold hold` = held-out set.
- `bench2.js` runs the wait-mode logic on every clip: steps heard, false "wrong" marks, real wrong notes caught,
  wrong notes accepted, delay. `node bench2.js ../../src/detect.js clips`
- `bench_v1.js` + `detect_v1.js`: the previous listener, for comparison.
- `mkwav.py` renders a floor's exact notes to a WAV for the browser test (`test/micwait.py`, Chrome fake mic).

Results (Dec 2026), held-out set: v1 80% of steps heard, 54 false wrong marks, 95 ms median delay;
v2 95%, 0 false wrong marks, 55 ms.
