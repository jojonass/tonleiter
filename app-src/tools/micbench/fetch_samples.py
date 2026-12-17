"""Download real piano samples (Salamander via Tone.js audio, FluidR3 + MusyngKite via midi-js-soundfonts)
and decode them to 48 kHz arrays in ../../../micbench-samples/ (not committed)."""
import subprocess, concurrent.futures as cf, numpy as np, os, glob, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/pianosamples')
names_sharp = ['C','Cs','D','Ds','E','F','Fs','G','Gs','A','As','B']; flat = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']
jobs = []
for m in range(21, 109):
    if m % 12 in (9, 0, 3, 6): jobs.append((f'https://raw.githubusercontent.com/Tonejs/audio/master/salamander/{names_sharp[m % 12]}{m // 12 - 1}.mp3', f'salamander/{m}.mp3'))
for kit, d in [('FluidR3_GM', 'fluid'), ('MusyngKite', 'musyng')]:
    for m in range(28, 101): jobs.append((f'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/{kit}/acoustic_grand_piano-mp3/{flat[m % 12]}{m // 12 - 1}.mp3', f'{d}/{m}.mp3'))
for d in ['salamander', 'fluid', 'musyng']: os.makedirs(os.path.join(OUT, d), exist_ok=True)
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(lambda j: subprocess.run(['curl', '-s', '-f', '-o', os.path.join(OUT, j[1]), j[0]]), jobs))
for d in ['salamander', 'fluid', 'musyng']:
    arr = {}
    for f in glob.glob(os.path.join(OUT, d, '*.mp3')):
        raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], capture_output=True).stdout
        a = np.frombuffer(raw, dtype=np.float32).copy(); i0 = int(np.argmax(np.abs(a) > 0.02 * np.max(np.abs(a)))); arr[str(int(os.path.basename(f)[:-4]))] = a[max(0, i0 - 48):]
    np.savez_compressed(os.path.join(OUT, d + '.npz'), **arr)
print('samples in', OUT)
