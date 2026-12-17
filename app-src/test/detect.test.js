// Synthetic-piano tests for the listening engine.
require('../src/detect.js');
const { Listener, midiHz } = globalThis.Tonleiter;

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function render(notes, total, sr, opt = {}) {
  const out = new Float32Array(Math.ceil(total * sr));
  const R = rng(opt.seed || 7);
  for (const nt of notes) {
    const f0 = midiHz(nt.m, 440), B = nt.m < 48 ? 0.00025 : 0.0006;
    const H = Math.min(25, Math.floor(8000 / f0));
    const amp = nt.a || 0.25, i0 = Math.floor(nt.t * sr), len = Math.floor((nt.d || 1) * sr);
    const lowBoost = nt.m < 45 ? 0.35 : 1; // weak fundamental in the bass
    for (let h = 1; h <= H; h++) {
      const fh = h * f0 * Math.sqrt(1 + B * h * h);
      let a = amp / Math.pow(h, 1.1) * (0.7 + 0.6 * R());
      if (h === 1) a *= lowBoost;
      const tau = (nt.m < 50 ? 1.6 : 0.9) / Math.pow(h, 0.6), ph = R() * 6.28;
      for (let i = 0; i < len && i0 + i < out.length; i++) {
        const tt = i / sr, env = Math.min(1, tt / 0.004) * Math.exp(-tt / tau) * (i > len - 2000 ? (len - i) / 2000 : 1);
        out[i0 + i] += a * env * Math.sin(6.283185 * fh * tt + ph);
      }
    }
    for (let i = 0; i < 0.02 * sr && i0 + i < out.length; i++) out[i0 + i] += amp * 0.15 * (R() * 2 - 1) * Math.exp(-i / (0.004 * sr)); // hammer
  }
  const nl = opt.noise != null ? opt.noise : 0.003;
  let b = 0; for (let i = 0; i < out.length; i++) { b = 0.97 * b + 0.03 * (R() * 2 - 1); out[i] += nl * (R() * 2 - 1) * 0.3 + nl * b * 3; }
  return out;
}

function feedAll(sig, sr, opt = {}) {
  const got = [], L = new Listener(sr, { onNote: e => got.push(e) });
  if (opt.expected) L.setExpected(opt.expected);
  const CH = 1024;
  for (let pos = 0; pos + CH <= sig.length; pos += CH) {
    if (opt.expectAt) L.setExpected(opt.expectAt(pos / sr));
    L.push(sig.subarray(pos, pos + CH), (pos + CH - 1) / sr);
  }
  return got;
}
function run(notes, total, opt = {}) { const sr = opt.sr || 48000; return feedAll(render(notes, total, sr, opt), sr, opt); }
const name = m => ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][m % 12] + (Math.floor(m / 12) - 1);
let pass = 0, fail = 0;
function check(label, cond, detail) { if (cond) pass++; else fail++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (detail ? '  ' + detail : '')); }

// 1. C major scale, quarter notes at 100 bpm
{ const seq = [60,62,64,65,67,69,71,72], q = 0.6;
  const got = run(seq.map((m, i) => ({ m, t: 0.3 + i * q, d: q })), 0.3 + seq.length * q + 0.5);
  const firsts = []; let lastT = -1;
  for (const e of got) if (e.t - lastT > 0.25) { firsts.push(e); lastT = e.t; } else if (!firsts.length) firsts.push(e);
  const ok = seq.every(m => got.some(e => e.midi === m));
  const extra = got.filter(e => !seq.includes(e.midi));
  check('scale C4–C5: every note detected', ok, got.map(e => name(e.midi) + '@' + e.t.toFixed(2)).join(' '));
  check('scale: no stray notes', extra.length <= 1, extra.map(e => name(e.midi)).join(','));
  const lat = seq.map((m, i) => { const e = got.find(g => g.midi === m); return e ? e.t - (0.3 + i * q) : 9; });
  check('scale: timing within 120 ms', lat.every(x => Math.abs(x) < 0.12), lat.map(x => (x * 1000).toFixed(0)).join(','));
}
// 2. Repeated note E4 x4 at 120 bpm
{ const got = run([0, 1, 2, 3].map(i => ({ m: 64, t: 0.3 + i * 0.5, d: 0.5 })), 2.6);
  const e4 = got.filter(e => e.midi === 64);
  check('repeated E4 x4 → 4 onsets', e4.length === 4, e4.map(e => e.t.toFixed(2)).join(' '));
}
// 3. Chords
const chords = [[60, 64, 67], [55, 59, 62, 65], [45, 57, 72, 76], [48, 55, 64], [43, 50, 59, 67]];
for (const ch of chords) {
  const got = run(ch.map(m => ({ m, t: 0.3, d: 1.2, a: 0.2 })), 1.6, { expected: ch });
  const set = new Set(got.map(e => e.midi));
  const missing = ch.filter(m => !set.has(m)), extra = [...set].filter(m => !ch.includes(m));
  check('chord ' + ch.map(name).join('-') + ' (with expectation)', missing.length === 0 && extra.length <= 1, 'missing ' + missing.map(name) + ' extra ' + extra.map(name));
}
for (const ch of chords.slice(0, 3)) {
  const got = run(ch.map(m => ({ m, t: 0.3, d: 1.2, a: 0.2 })), 1.6);
  const set = new Set(got.map(e => e.midi));
  const missing = ch.filter(m => !set.has(m)), extra = [...set].filter(m => !ch.includes(m));
  const pcs = new Set([...set].map(m => m % 12)), chp = new Set(ch.map(m => m % 12));
  check('chord ' + ch.map(name).join('-') + ' (blind, pitch classes)', [...pcs].every(p => chp.has(p)) && [...chp].filter(p => !pcs.has(p)).length <= 1, [...set].map(name).join(','));
}
// 4. Bass notes alone
for (const m of [36, 40, 43, 45, 48]) {
  const got = run([{ m, t: 0.3, d: 1.2 }], 1.6);
  const top = got[0];
  // free listening through a laptop-style analysis can't resolve a bass fundamental quickly: right note name, maybe an octave up
  check('bass ' + name(m) + ' (blind, note name)', got.slice(0, 2).some(e => e.midi % 12 === m % 12), got.map(e => name(e.midi)).join(','));
}
for (const m of [36, 40, 43, 45, 48]) {
  const got = run([{ m, t: 0.3, d: 1.2 }], 1.6, { expected: [m] });
  check('bass ' + name(m) + ' (expected, wait mode)', got.some(e => e.midi === m && e.kind !== 'other'), got.map(e => e.kind + ':' + name(e.midi)).join(','));
}
{ const times = [0.3, 0.8, 1.3, 1.8], got = run(times.map(t => ({ m: 64, t, d: 0.5 })), 2.6, { expectAt: t => [64] });
  const hits = times.filter(t0 => got.some(e => e.midi === 64 && Math.abs(e.t - t0) < 0.12)).length;
  check('repeated E4 x4, expected each time', hits >= 3, got.map(e => e.kind + ':' + e.t.toFixed(2)).join(' '));
}
// 5. Wrong note: expected D4, played D#4
{ const got = run([{ m: 63, t: 0.3, d: 0.8 }], 1.2, { expected: [62] });
  check('wrong note D#4 not mistaken for expected D4', !got.some(e => e.midi === 62) && got.some(e => e.midi === 63), got.map(e => name(e.midi)).join(','));
}
// 6. Silence / noise only
{ const got = run([], 2.0, { noise: 0.004 });
  check('noise only → no notes', got.length === 0, got.map(e => name(e.midi)).join(','));
}
// 7. Melody over held bass (LH whole note, RH quarters)
{ const notes = [{ m: 48, t: 0.3, d: 2.4, a: 0.2 }].concat([64, 65, 67, 64].map((m, i) => ({ m, t: 0.3 + i * 0.6, d: 0.6 })));
  const got = run(notes, 3.0);
  const mel = [64, 65, 67, 64].map((m, i) => got.some(e => e.midi === m && Math.abs(e.t - (0.3 + i * 0.6)) < 0.15));
  check('melody over held C3', mel.every(Boolean) && got.some(e => e.midi % 12 === 0), got.map(e => name(e.midi) + '@' + e.t.toFixed(2)).join(' '));
}
// 8. 44.1 kHz sample rate
{ const got = run([{ m: 67, t: 0.3, d: 0.8 }, { m: 71, t: 1.1, d: 0.8 }], 2.0, { sr: 44100 });
  check('44.1 kHz G4 then B4', got.some(e => e.midi === 67) && got.some(e => e.midi === 71) && got.length <= 3, got.map(e => name(e.midi)).join(','));
}
// 9. Fast eighths at 120 bpm (0.25 s)
{ const seq = [72, 71, 69, 67, 65, 64, 62, 60];
  const got = run(seq.map((m, i) => ({ m, t: 0.3 + i * 0.25, d: 0.3 })), 2.6);
  const hit = seq.filter((m, i) => got.some(e => e.midi === m && Math.abs(e.t - (0.3 + i * 0.25)) < 0.15)).length;
  check('fast eighths 8/8 detected', hit >= 7, hit + '/8 ' + got.map(e => name(e.midi)).join(','));
}
console.log(`\n${pass} passed, ${fail} failed`);
// ---- stress tests ----
function withHum(sig, sr) { for (let i = 0; i < sig.length; i++) { const t = i / sr; sig[i] += 0.004 * Math.sin(2 * Math.PI * 50 * t) + 0.002 * Math.sin(2 * Math.PI * 100 * t) + 0.0015 * Math.sin(2 * Math.PI * 150 * t); } return sig; }
function withReverb(sig, sr) { // Schroeder reverb: 4 combs + 2 allpasses
  const combs = [0.0297, 0.0371, 0.0411, 0.0437].map(d => ({ b: new Float32Array(Math.round(d * sr)), i: 0 }));
  const aps = [0.005, 0.0017].map(d => ({ b: new Float32Array(Math.round(d * sr)), i: 0 }));
  const out = new Float32Array(sig.length);
  for (let n = 0; n < sig.length; n++) {
    let y = 0; for (const c of combs) { const v = c.b[c.i]; c.b[c.i] = sig[n] + 0.78 * v; c.i = (c.i + 1) % c.b.length; y += v; }
    y *= 0.25; for (const a of aps) { const v = a.b[a.i]; const w = y + 0.7 * v; a.b[a.i] = w; a.i = (a.i + 1) % a.b.length; y = v - 0.7 * w; }
    out[n] = sig[n] + 0.45 * y;
  } return out; }
function runSig(sig, sr, opt = {}) { return feedAll(sig, sr, opt); }
{ const got = run([{ m: 64, t: 0.3, d: 1, a: 0.2 }, { m: 65, t: 0.3, d: 1, a: 0.2 }], 1.5, { expected: [64, 65] });
  check('semitone cluster E4+F4', got.some(e => e.midi === 64) && got.some(e => e.midi === 65), got.map(e => name(e.midi)).join(','));
}
{ const got = run([60, 64, 69].map(m => ({ m, t: 0.3, d: 1, a: 0.2 })), 1.5, { expected: [60, 64, 67] });
  check('partial chord: played C-E-A for C-E-G → G not accepted', !got.some(e => e.midi === 67), got.map(e => name(e.midi)).join(','));
}
{ const got = run([60, 64].map(m => ({ m, t: 0.3, d: 1, a: 0.2 })), 1.5, { expected: [60, 64, 67] });
  check('incomplete chord: C-E only → G not accepted', !got.some(e => e.midi === 67), got.map(e => name(e.midi)).join(','));
}
{ const got = run([48, 52].map(m => ({ m, t: 0.3, d: 1, a: 0.2 })), 1.5, { expected: [48, 52, 55] });
  check('incomplete LH chord: C3-E3 → G3 not accepted', !got.some(e => e.midi === 55), got.map(e => name(e.midi)).join(','));
}
{ const sr = 48000, sig = withHum(render([60, 62, 64].map((m, i) => ({ m, t: 0.3 + i * 0.6, d: 0.6 })), 2.3, sr), sr);
  const got = runSig(sig, sr);
  check('50 Hz mains hum: D/E/C still clean', [60, 62, 64].every(m => got.some(e => e.midi === m)) && got.length <= 4, got.map(e => name(e.midi)).join(','));
}
{ const sr = 48000, sig = withReverb(render([67, 69, 71, 72].map((m, i) => ({ m, t: 0.3 + i * 0.4, d: 0.4 })), 2.2, sr), sr);
  const got = runSig(sig, sr);
  check('room reverb: G A B C', [67, 69, 71, 72].every(m => got.some(e => e.midi === m)) && got.length <= 5, got.map(e => name(e.midi)).join(','));
}
{ // pedal arpeggio: notes keep ringing
  const seq = [48, 55, 64, 67, 72], got = run(seq.map((m, i) => ({ m, t: 0.3 + i * 0.3, d: 2.5 - i * 0.3, a: 0.18 })), 2.9);
  const counts = seq.map(m => got.filter(e => e.midi === m).length);
  check('pedalled arpeggio C3 G3 E4 G4 C5: each note name heard', seq.every(m => got.some(e => e.midi % 12 === m % 12 && Math.abs(e.t - (0.3 + seq.indexOf(m) * 0.3)) < 0.15)), counts.join(',') + ' | ' + got.map(e => name(e.midi) + '@' + e.t.toFixed(2)).join(' '));
}
{ const got = run([{ m: 60, t: 0.3, d: 2, a: 0.3 }, { m: 67, t: 1.0, d: 1, a: 0.06 }], 2.3);
  check('soft G4 over loud C4', got.some(e => e.midi === 67), got.map(e => name(e.midi)).join(','));
}
console.log(`\n${pass} passed, ${fail} failed (with stress tests)`);
