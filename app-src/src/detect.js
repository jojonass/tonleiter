/* Tonleiter listening engine (v2).
   Built for an acoustic piano heard through a laptop or phone microphone.
   - Streams audio samples (no gaps), hop 512 samples.
   - Onsets: spectral flux with an adaptive threshold, refined to a few ms with an energy-jump search.
   - After each onset it compares the sound AFTER the attack with the sound just BEFORE it, using
     windows of the same length. Notes that were already ringing cancel out, so held / pedalled
     notes, repeated notes and room echo don't confuse it.
   - Expected notes are tested directly: enough of their partials must be new, sit on real peaks
     and be in tune. The fundamental may be missing (laptop mics lose the bass), so higher
     partials count too. Short windows for high notes = fast; longer ones for bass notes.
   - Learns the piano's tuning from the notes it accepts.
   - A note that isn't expected is only reported when it's clearly there ("other"), for
     wrong-note marking.
   Pure JS, no DOM: runs in the browser and in Node tests. */
(function (G) {
  'use strict';

  function makeFFT(n) {
    const levels = Math.log2(n) | 0;
    const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    const rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) { let x = i, r = 0; for (let b = 0; b < levels; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
    return function (re, im) {
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1, step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = i, k = 0; j < i + half; j++, k += step) {
            const l = j + half, tr = re[l] * cos[k] + im[l] * sin[k], ti = -re[l] * sin[k] + im[l] * cos[k];
            re[l] = re[j] - tr; im[l] = im[j] - ti; re[j] += tr; im[j] += ti;
          }
        }
      }
    };
  }
  const midiHz = (m, a4) => a4 * Math.pow(2, (m - 69) / 12);
  const HARM = [12, 19, 24, 28, 31, 36];
  const median = a => { const n = a.length; if (!n) return 0; const s = Float32Array.from(a).sort(); return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };

  class Listener {
    constructor(sr, opt = {}) {
      this.sr = sr;
      this.a4 = opt.a4 || 440;
      this.gate = opt.gate || 0.0025;
      this.lenient = opt.lenient !== false;
      this.latency = opt.latency || 0;
      this.tune = opt.tune || 0;            // cents, learnt
      this.tuneHist = [];
      this.minMidi = 33; this.maxMidi = 100;
      this.onNote = opt.onNote || (() => {});
      this.onFrame = opt.onFrame || (() => {});
      // ring buffer of raw samples
      this.RN = 1 << 16; this.ring = new Float32Array(this.RN); this.n = 0; this.tBase = 0; this.hopAt = 0;
      this.H = 512;
      // onset spectrum
      this.F = 2048; this.fftF = makeFFT(this.F); this.reF = new Float32Array(this.F); this.imF = new Float32Array(this.F);
      this.winF = new Float32Array(this.F); for (let i = 0; i < this.F; i++) this.winF[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (this.F - 1));
      this.fluxTop = 0.05; this.kAbs = 0.15; this.lg = []; this.flux = []; this.fluxHist = []; this.rmsHist = []; this.noiseRms = 0;
      this.kLo = Math.max(2, Math.floor(60 / (sr / this.F))); this.kHi = Math.floor(6000 / (sr / this.F));
      // note spectra
      this.N = 8192; this.fftN = makeFFT(this.N); this.re = new Float32Array(this.N); this.im = new Float32Array(this.N);
      this.bin = sr / this.N;
      this.onsets = []; this.lastOnN = -1e12; this.barrierN = -1e12; this.lastMatchN = -1e12;
      this.expected = []; this.recent = new Map(); this.pseudoAt = 0;
      this.level = 0;
    }
    setExpected(arr) {
      const a = (arr || []).slice().sort((x, y) => x - y);
      if (a.join() === this.expected.join()) return;
      // a new step: only sounds that start after the last accepted note can count for it
      this.barrierN = this.lastMatchN;
      this.expected = a;
    }
    setA4(a4) { this.a4 = a4; }
    setRange(lo, hi) { this.minMidi = Math.max(28, lo); this.maxMidi = Math.min(108, hi); }
    time(k) { return this.tBase + k / this.sr; }
    // feed new samples; tEnd = audio-clock time of the last sample
    push(chunk, tEnd) {
      const R = this.ring, RN = this.RN;
      for (let i = 0; i < chunk.length; i++) R[(this.n + i) & (RN - 1)] = chunk[i];
      this.n += chunk.length;
      this.tBase = tEnd - (this.n - 1) / this.sr;
      const out = [];
      while (this.n - this.hopAt >= this.H) { this.hopAt += this.H; if (this.hopAt >= this.F) this.hop(this.hopAt, out); }
      return out;
    }
    seg(from, len, dst) { const R = this.ring, RN = this.RN; for (let i = 0; i < len; i++) dst[i] = R[(from + i) & (RN - 1)]; return dst; }

    // ---------- per hop ----------
    hop(p, out) {
      const sr = this.sr, F = this.F, re = this.reF, im = this.imF, R = this.ring, RN = this.RN;
      let e = 0; for (let i = p - 1024; i < p; i++) { const v = R[i & (RN - 1)]; e += v * v; }
      const rms = Math.sqrt(e / 1024); this.level = rms;
      // room-noise level: follows quiet moments quickly, creeps up only slowly while music plays
      if (!this.noiseRms) this.noiseRms = Math.max(1e-5, rms);
      else if (rms < this.noiseRms) this.noiseRms = 0.85 * this.noiseRms + 0.15 * rms;
      else this.noiseRms *= 1.0005;
      const gate = Math.max(this.gate, 2.2 * this.noiseRms);
      for (let i = 0; i < F; i++) { re[i] = R[(p - F + i) & (RN - 1)] * this.winF[i]; im[i] = 0; }
      this.fftF(re, im);
      // log spectrum relative to the noise level, so quiet and loud playing look alike
      const lg = new Float32Array(this.kHi + 2), ref = Math.max(2e-7, this.noiseRms * 0.03);
      for (let k = this.kLo - 1; k <= this.kHi + 1; k++) lg[k] = Math.log(ref + Math.sqrt(re[k] * re[k] + im[k] * im[k]) / F);
      // superflux-style: compare with the max over ±1 bin two hops back (ignores slow wobble of ringing notes)
      const old = this.lg.length >= 2 ? this.lg[this.lg.length - 2] : null;
      let flux = 0;
      if (old) {
        const dd = this.dd || (this.dd = new Float32Array(this.kHi + 2)); let nd = 0;
        for (let k = this.kLo; k <= this.kHi; k++) { const ref = Math.max(old[k - 1], old[k], old[k + 1]), d = lg[k] - ref; dd[nd++] = d > 0 ? d : 0; }
        if (this.fluxTop) { const s = dd.subarray(0, nd).sort(); const n2 = Math.floor(nd * this.fluxTop); for (let i = nd - n2; i < nd; i++) flux += s[i]; flux /= n2; }
        else { for (let i = 0; i < nd; i++) flux += dd[i]; flux /= nd; }
      }
      this.lg.push(lg); if (this.lg.length > 3) this.lg.shift();
      const fh = this.fluxHist; fh.push(flux); if (fh.length > 40) fh.shift();
      this.flux.push({ p, flux, rms, gate }); if (this.fluxLog) this.fluxLog.push([p, flux]);
      if (this.flux.length > 4) this.flux.shift();
      // onset = local maximum of flux above an adaptive threshold (decided one hop later)
      const L = this.flux.length;
      if (L >= 3) {
        const a = this.flux[L - 3], b = this.flux[L - 2], c = this.flux[L - 1];
        const med = median(fh), mad = median(fh.map(x => Math.abs(x - med)));
        const thr = med + Math.max(this.kMad || 4 * mad, 0) + (this.kAbs != null ? this.kAbs : 0.15);
        if (b.flux > thr && b.flux >= a.flux && b.flux >= c.flux && Math.max(b.rms, c.rms) > gate && b.p - this.lastOnN > 0.045 * sr) {
          const n0 = this.refine(b.p);
          if (n0 - this.lastOnN > 0.04 * sr) { this.lastOnN = n0; this.onsets.push({ n0, matched: new Set(), other: false, flux: b.flux / thr }); }
        }
      }
      // analyse recent onsets
      for (const o of this.onsets) this.evalOnset(o, p, out, gate);
      this.onsets = this.onsets.filter(o => p - o.n0 < 0.24 * sr);
      // soft notes the onset detector missed: test expected notes on a sliding window
      if (this.expected.length && p - this.pseudoAt >= 2 * this.H && rms > gate) { this.pseudoAt = p; this.evalSliding(p, out, gate); }
      this.onFrame({ rms, gate, flux, onset: this.lastOnN > p - this.H - 1024, tune: this.tune }, out);
      for (const ev of out.splice(0)) this.onNote(ev);
    }
    // precise attack time: biggest jump of high-passed energy in 64-sample blocks
    refine(p) {
      const R = this.ring, RN = this.RN, B = 64, from = p - this.H - this.F / 2, to = p;
      const nb = Math.floor((to - from) / B), en = new Float32Array(nb);
      for (let b = 0; b < nb; b++) { let s = 0; for (let i = 0; i < B; i++) { const k = from + b * B + i, d = R[k & (RN - 1)] - R[(k - 1) & (RN - 1)]; s += d * d; } en[b] = s; }
      let best = 0, bi = nb - 1;
      for (let b = 4; b < nb; b++) { const ref = (en[b - 1] + en[b - 2] + en[b - 3] + en[b - 4]) / 4 + 1e-12, r = en[b] / ref; if (r > best) { best = r; bi = b; } }
      return from + bi * B - Math.round(0.01 * this.sr);
    }
    // strongest new energy between 60 Hz and 5 kHz
    maxNew(P, Q) { const lo = Math.floor(60 / this.bin), hi = Math.floor(5000 / this.bin); let mx = 0; for (let k = lo; k <= hi; k++) { const v = P[k] - Q[k]; if (v > mx) mx = v; } return mx; }
    spectrum(from, len, out) {
      const N = this.N, re = this.re, im = this.im, R = this.ring, RN = this.RN;
      len = Math.min(len, N); let ws = 0;
      for (let i = 0; i < len; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / len); ws += w; re[i] = R[(from + i) & (RN - 1)] * w; im[i] = 0; }
      for (let i = len; i < N; i++) { re[i] = 0; im[i] = 0; }
      this.fftN(re, im);
      const g = 2 / ws;
      for (let k = 0; k < N / 2; k++) out[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * g;
      return out;
    }
    // ---------- one note against post/pre spectra ----------
    // returns {ok, count, str, devs, h1}
    test(m, P, Q, len, o) {
      const f0 = midiHz(m, this.a4) * Math.pow(2, this.tune / 1200), bin = this.bin, sr = this.sr;
      const Bm = 0.00012 * Math.pow(2, (m - 36) / 14), lobe = 2 * sr / len;   // Hann main lobe half-width in Hz
      let count = 0, str = 0, h1 = false, h1L = false, odd = 0, one = null; const devs = [], sup = [];
      for (let h = 1; h <= 8; h++) {
        const fh = h * f0 * Math.sqrt(1 + Bm * h * h);
        if (fh > 5200) break;
        const why = o.dbg ? (r) => o.dbg.push(h + r) : () => {};
        if (lobe > 0.9 * 0.0595 * fh) { why('L'); if (h === 1) h1L = true; continue; }              // can't tell semitones apart here yet
        const lo = Math.floor(fh * 0.9715 / bin), hi = Math.ceil(fh * 1.0293 / bin);  // ±50 cents
        let k = lo, mx = -1; for (let j = lo; j <= hi; j++) if (P[j] > mx) { mx = P[j]; k = j; }
        if (k <= lo || k >= hi || !(P[k] > P[k - 1] && P[k] >= P[k + 1])) { why('E'); continue; }
        const a = P[k - 1], b = P[k], c = P[k + 1], d = (a - c) / (2 * (a - 2 * b + c) || 1e-9);
        const cents = 1200 * Math.log2(((k + d) * bin) / fh);
        if (Math.abs(cents) > 45) { why('C' + cents.toFixed(0)); continue; }
        const newE = P[k] - Q[k];
        if (newE < o.newFrac * P[k]) { why('O' + (newE / P[k]).toFixed(2)); continue; }                // mostly old (ringing) energy
        // local floor: median over ±4 semitones
        const flo = Math.floor(fh / 1.26 / bin), fhi = Math.ceil(fh * 1.26 / bin), arr = [];
        for (let j = flo; j <= fhi; j += Math.max(1, ((fhi - flo) / 40) | 0)) arr.push(P[j]);
        const floor = median(arr) + 1e-9;
        if (P[k] < o.snr * floor || newE < o.abs) { why('S' + (P[k] / floor).toFixed(1) + '/' + (newE / o.abs).toFixed(1)); continue; }
        if (o.maxNew && newE < (o.rel || 0.03) * o.maxNew) { why('R' + (newE / o.maxNew).toFixed(3)); continue; }
        // a side-lobe of a much louder nearby peak (short windows ring around strong partials)
        { const w = Math.ceil(4.5 * sr / len / bin); let big = 0; for (let j = Math.max(1, k - w); j <= k + w; j++) if (P[j] > big) big = P[j]; if (big > 8 * P[k]) { why('W'); continue; } }
        why('+');
        count++; str = Math.max(str, newE); if (h === 1) h1 = true; if (h % 2) odd++;
        if (h <= 2) devs.push(cents);
        if (!one) one = { h, f: (k + d) * bin, snr: P[k] / floor, rel: o.maxNew ? newE / o.maxNew : 1 };
        sup.push((k + d) * bin);
      }
      const f1Low = f0 < 200;
      let ok = count >= 2 || (count === 1 && one.h <= 4 && one.snr >= (o.oneSnr || 8) && one.rel >= 0.25 && !(o.noOne));
      if (ok && !this.lenient && !h1 && !odd && !f1Low) ok = false;  // strict: an octave above isn't enough
      return { ok, count, str, devs, h1, h1L, odd, one, sup };
    }
    // Are all of m's supported partials also partials of another note x that wasn't expected, and does x have
    // evidence of its own? Then the sound is x (e.g. a fifth above shares every 3rd partial), not m.
    explained(m, r, P, Q, len, o, exp, octaves) {
      const tuneF = Math.pow(2, this.tune / 1200), o2 = Object.assign({}, o, { noOne: true, dbg: null }), seen = new Set();
      const near = (f, g) => Math.abs(1200 * Math.log2(f / g)) < 50;
      const sup = r.sup.filter(f => f < 2600);
      if (!sup.length) return 0;
      for (const f of sup) for (let hx = 1; hx <= 8; hx++) {
        const x = Math.round(69 + 12 * Math.log2(f / (hx * this.a4 * tuneF)));
        if (x === m || seen.has(x) || x < 21 || x > 108 || exp.includes(x) || (!octaves && this.lenient && (x - m) % 12 === 0)) continue;
        seen.add(x);
        const fx = midiHz(x, this.a4) * tuneF;
        if (!sup.every(fs => { const h = Math.round(fs / fx); return h >= 1 && near(fs, h * fx); })) continue;
        const rx = this.test(x, P, Q, len, o2);
        if (!rx.ok) continue;
        // x's own evidence: partials that neither m nor any expected note can explain
        const inSeries = (fs, y) => { const fy = midiHz(y, this.a4) * tuneF, h = Math.round(fs / fy); return h >= 1 && near(fs, h * fy); };
        const own = rx.sup.filter(fs => fs < 2600 && !inSeries(fs, m) && !exp.some(y => inSeries(fs, y)));
        const fx0 = midiHz(x, this.a4) * tuneF;
        if (octaves ? !rx.h1 : (fx0 >= 100 && !rx.h1 && !rx.h1L)) continue;    // a phantom without its fundamental explains nothing
        if (own.length >= 1 && (rx.h1 || own.length >= 2)) return x;
      }
      return 0;
    }
    // In a chord, a mid/high note whose every partial is also a partial of the other chord notes has no
    // evidence of its own (C and E alone look like C-E-G's G4 partials 2 and 4) — wait for its fundamental.
    ownInChord(m, r, exp) {
      if (exp.length < 2 || midiHz(m, this.a4) < 180) return true;
      if (exp.some(x => HARM.includes(m - x))) return true;   // octave / 12th doublings can't be told from overtones
      const tf = Math.pow(2, this.tune / 1200);
      return r.sup.some(f => f < 2600 && !exp.some(x => { if (x === m) return false; const fx = midiHz(x, this.a4) * tf, h = Math.round(f / fx); return h >= 1 && Math.abs(1200 * Math.log2(f / (h * fx))) < 50; }));
    }
    // is there a stronger explanation for m's partials: a lower note (12th, 2 octaves…) that wasn't expected?
    shadowed(m, P, Q, len, o, exp) {
      for (const d of [19, 24, 28, 31]) {
        const x = m - d; if (x < 21 || exp.includes(x)) continue;
        const r = this.test(x, P, Q, len, o);
        if (r.ok && r.h1 && r.count >= 3) return true;
      }
      return false;
    }
    emit(out, midi, n0, s, kind, peers) {
      const t = this.time(n0), last = this.recent.get(midi);
      if (kind !== 'other' && kind !== 'free') (this.recentMatched || (this.recentMatched = new Map())).set(midi, t);
      if (last != null && t - last < 0.1) return;
      this.recent.set(midi, t);
      out.push({ midi, t: t - this.latency, s, kind, peers });
    }
    evalOnset(o, p, out, gate) {
      const sr = this.sr, age = (p - o.n0) / sr;
      if (age < 0.026) return;
      const d0 = Math.round(0.002 * sr), len = p - o.n0 - d0;
      const preLen = Math.min(len, Math.round(0.12 * sr)), gap = Math.round(0.004 * sr);
      const P = this.P || (this.P = new Float32Array(this.N / 2)), Q = this.Q || (this.Q = new Float32Array(this.N / 2));
      this.spectrum(o.n0 + d0, len, P);
      this.spectrum(o.n0 - gap - preLen, preLen, Q);
      const opt = { newFrac: 0.45, snr: 4, abs: 0.12 * gate, maxNew: this.maxNew(P, Q) };
      const exp = this.expected;
      if (!o.tuned && age >= 0.07) { o.tuned = true; this.roughTune(P, Q, gate); }
      if (o.n0 > this.barrierN) {
        for (const m of exp) {
          if (o.matched.has(m)) continue;
          const dbg = this.debug ? [] : null;
          let r = this.test(m, P, Q, len, Object.assign({ dbg }, opt));
          // a note struck again while it still rings: the attack is real, the rise can be small
          if (!r.ok && age >= 0.04) {
            const r2 = this.test(m, P, Q, len, Object.assign({}, opt, { newFrac: 0.1, noOne: true }));
            if (r2.ok && r2.count >= 2) {
              const others = o.tx || (o.tx = this.transcribe(P, Q, len, Object.assign({}, opt, { newFrac: 0.55, snr: 6 }), 3));
              if (!others.some(f => f.midi !== m && !exp.includes(f.midi) && !HARM.includes(Math.abs(f.midi - m)))) { r = r2; if (dbg) dbg.push('RESTRIKE'); }
            }
          }
          const sh = r.ok && (!this.ownInChord(m, r, exp) || this.shadowed(m, P, Q, len, opt, exp) || this.explained(m, r, P, Q, len, opt, exp));
          if (this.debug) this.debug.push(`t=${this.time(o.n0).toFixed(3)} age=${(age * 1000).toFixed(0)} m=${m} ok=${r.ok} sh=${sh} ${dbg.join(' ')}`);
          if (r.ok && !sh) {
            o.matched.add(m); this.lastMatchN = Math.max(this.lastMatchN, o.n0);
            if (r.count >= 2 && r.devs.length >= 1) this.learnTune(r.devs);
            this.emit(out, m, o.n0, Math.min(1, 0.5 + 0.15 * r.count), 'match', o.matched);
          }
        }
      }
      // nothing expected heard: report a clear other note (wrong note) once, late enough to be sure
      if (!o.other && !o.matched.size && age >= 0.14) {
        o.other = true;
        if (exp.length && o.n0 <= this.barrierN) return;   // belongs to the step that was just accepted
        const found = this.transcribe(P, Q, len, { newFrac: exp.length ? 0.55 : 0.25, snr: 6, abs: 0.3 * gate, maxNew: opt.maxNew, rel: 0.03 }, 3);
        const rm = this.recentMatched, t0 = this.time(o.n0);
        if (Math.abs(o.n0 - this.lastMatchN) < 0.06 * this.sr) return;   // this attack was just accepted (by the sliding check)
        const fresh = found.filter(f => !(rm && rm.has(f.midi) && Math.abs(t0 - rm.get(f.midi)) < 0.6) && f.str >= 0.3 * opt.maxNew && f.count >= 3);
        if (this.debug) this.debug.push(`OTHER found=${found.map(f => f.midi + ':' + f.count + ':' + (f.str / opt.maxNew).toFixed(2))} fresh=${fresh.map(f => f.midi)}`);
        if (exp.length) { if (found.length && fresh[0] === found[0]) this.emit(out, fresh[0].midi, o.n0, fresh[0].s, 'other', new Set(found.map(f => f.midi))); }
        else {
          // free listening: a note struck again while it rings has little new energy — look again, gentler
          const list = found.length ? found : this.transcribe(P, Q, len, { newFrac: 0.12, snr: 6, abs: 0.3 * gate, maxNew: opt.maxNew, rel: 0.03 }, 1).filter(f => f.count >= 3);
          for (const f of list) this.emit(out, f.midi, o.n0, f.s, 'free', new Set(list.map(x => x.midi)));
        }
      }
    }
    // Onset-free check of the expected notes: compare the last `len` samples with the same length just
    // before. Catches soft attacks the onset detector misses. The window pair must start after the
    // last accepted attack, so a note can't count twice.
    evalSliding(p, out, gate) {
      const sr = this.sr, todo = this.expected.filter(m => !this.slideDone || !this.slideDone.has(m));
      if (!todo.length) return;
      const fmin = Math.min(...todo.map(m => midiHz(m, this.a4)));
      const len = Math.round(sr * Math.max(0.04, Math.min(0.13, 18.7 / Math.max(fmin * 2, 220)))), gap = Math.round(0.012 * sr);
      const from = p - len, preFrom = from - gap - len;
      if (preFrom < this.barrierN + 0.03 * sr || preFrom < this.lastMatchN + 0.03 * sr) return;
      const P = this.P2 || (this.P2 = new Float32Array(this.N / 2)), Q = this.Q2 || (this.Q2 = new Float32Array(this.N / 2));
      this.spectrum(from, len, P); this.spectrum(preFrom, len, Q);
      const recent = this.recentMatched || new Map();
      for (const m of todo) {
        const rep = recent.has(m) && this.time(p) - recent.get(m) < 1.5;
        const opt = { newFrac: rep ? 0.7 : 0.5, snr: 5, abs: 0.15 * gate, oneSnr: 10, maxNew: this.maxNew(P, Q) };
        const r = this.test(m, P, Q, len, opt);
        if (!r.ok || (rep && r.count < 2)) continue;
        const sh = !this.ownInChord(m, r, this.expected) || this.shadowed(m, P, Q, len, opt, this.expected) || this.explained(m, r, P, Q, len, opt, this.expected);
        if (this.debug) this.debug.push(`SLIDE t=${this.time(p).toFixed(3)} m=${m} count=${r.count} sh=${sh}`);
        if (sh) continue;
        const n0 = p - Math.round(len * 0.55);
        if (r.count >= 2 && r.devs.length >= 1) this.learnTune(r.devs);
        this.lastMatchN = Math.max(this.lastMatchN, n0);
        this.emit(out, m, n0, Math.min(1, 0.45 + 0.15 * r.count), 'slide');
      }
    }
    // general transcription of the new sound: clear notes only; a candidate whose partials all belong to
    // another candidate with evidence of its own is dropped (sub-harmonic ghosts, fifths, octaves)
    transcribe(P, Q, len, opt, max) {
      let cands = [];
      for (let m = this.minMidi; m <= this.maxMidi; m++) {
        const dbg = this.debug ? [] : null, r = this.test(m, P, Q, len, Object.assign({ dbg, noOne: true }, opt));
        const f0 = midiHz(m, this.a4);
        if (r.ok && ((r.h1 && r.count >= 2) || (r.h1L && r.count >= 3 && r.odd >= 1))) { cands.push({ midi: m, str: r.str, count: r.count, r }); if (dbg) this.debug.push(`TX m=${m} count=${r.count} str=${(r.str / (opt.maxNew || 1)).toFixed(3)} ${dbg.join(' ')}`); }
        else if (dbg && this.debugNotes && this.debugNotes.includes(m)) this.debug.push(`TX- m=${m} count=${r.count} ${dbg.join(' ')}`);
      }
      const ids = cands.map(c => c.midi);
      cands = cands.filter(c => !this.explained(c.midi, c.r, P, Q, len, opt, [], true));
      // a candidate whose fundamental wasn't seen and whose partials all belong to notes that were seen with
      // their fundamentals is a phantom root (C-E-G looks like the overtones of a low C)
      const tf = Math.pow(2, this.tune / 1200), inS = (f, y) => { const fy = midiHz(y, this.a4) * tf, h = Math.round(f / fy); return h >= 1 && Math.abs(1200 * Math.log2(f / (h * fy))) < 50; };
      cands = cands.filter(c => c.r.h1 || !c.r.sup.filter(f => f < 2600).every(f => cands.some(d => d !== c && d.r.h1 && inS(f, d.midi))));
      // a lower octave (or 12th) with none of its own odd partials is a ghost of the higher note
      cands = cands.filter(c => !(c.r.odd === 0 && cands.some(d => [12, 19, 24].includes(d.midi - c.midi))));
      cands.sort((a, b) => b.str * b.count - a.str * a.count);
      const keep = [];
      for (const c of cands) { if (keep.some(k => Math.abs(c.midi - k.midi) <= 1)) continue; keep.push(c); if (keep.length >= max) break; }
      const top = keep.length ? keep[0].str : 1;
      return keep.filter(k => k.str >= 0.3 * top).map(k => ({ midi: k.midi, s: Math.min(1, 0.4 + 0.12 * k.count), str: k.str, count: k.count }));
    }
    // the piano's overall tuning from the strongest new peak of each attack (works even 45 cents off)
    roughTune(P, Q, gate) {
      const bin = this.bin, lo = Math.floor(150 / bin), hi = Math.floor(2500 / bin);
      let k = -1, mx = 0; for (let j = lo; j <= hi; j++) { const v = P[j] - Q[j]; if (v > mx && P[j] > P[j - 1] && P[j] >= P[j + 1]) { mx = v; k = j; } }
      if (k < 0 || mx < 0.6 * P[k]) return;
      const arr = []; for (let j = Math.floor(k / 1.26); j <= k * 1.26; j += 2) arr.push(P[j]);
      if (P[k] < 6 * median(arr)) return;
      const a = P[k - 1], b = P[k], c = P[k + 1], d = (a - c) / (2 * (a - 2 * b + c) || 1e-9);
      const cents = 1200 * Math.log2(((k + d) * bin) / this.a4), r = ((cents % 100) + 150) % 100 - 50;
      const C = this.circ || (this.circ = []); C.push(r); if (C.length > 12) C.shift();
      if (C.length < 4) return;
      let sx = 0, sy = 0; for (const v of C) { sx += Math.cos(2 * Math.PI * v / 100); sy += Math.sin(2 * Math.PI * v / 100); }
      const R = Math.hypot(sx, sy) / C.length, mean = Math.atan2(sy, sx) * 100 / (2 * Math.PI);
      const close = C.map(v => ((v - mean + 150) % 100) - 50).filter(d => Math.abs(d) < 15);
      if (R > 0.55 && close.length >= 4 && this.tuneHist.length < 3) {
        const est = mean + median(close);
        if (Math.abs(est - this.tune) > 12) this.tune = Math.max(-50, Math.min(50, est));
      }
    }
    learnTune(devs) {
      // absolute tuning estimates; the median of the last ones is the piano's tuning
      this.tuneHist.push(this.tune + median(devs)); if (this.tuneHist.length > 15) this.tuneHist.shift();
      if (this.tuneHist.length >= 3) this.tune = Math.max(-60, Math.min(60, median(this.tuneHist)));
    }
  }

  G.Tonleiter = G.Tonleiter || {};
  Object.assign(G.Tonleiter, { Listener, midiHz, makeFFT, HARM });
})(typeof window !== 'undefined' ? window : globalThis);
