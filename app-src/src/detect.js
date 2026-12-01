/* Tonleiter listening engine.
   Multi-pitch detection for acoustic piano through a microphone:
   - FFT harmonic-sum salience (Klapuri-style weights) with iterative harmonic cancellation
   - spectral-flux onsets
   - "new energy" analysis: after each onset, only the spectrum that grew since just before
     the onset is analysed, so held / pedalled notes and octave doublings don't confuse it
   - expected-note validation (we usually know which notes should come next)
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

  class Spectrum {
    constructor(n, sr) {
      this.n = n; this.sr = sr; this.fft = makeFFT(n);
      this.win = new Float32Array(n);
      for (let i = 0; i < n; i++) this.win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1));
      this.re = new Float32Array(n); this.im = new Float32Array(n); this.mag = new Float32Array(n / 2);
    }
    run(buf) {
      const n = this.n, off = buf.length - n, re = this.re, im = this.im;
      for (let i = 0; i < n; i++) { re[i] = buf[off + i] * this.win[i]; im[i] = 0; }
      this.fft(re, im);
      const m = this.mag;
      for (let k = 0; k < n / 2; k++) m[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / n;
      return m;
    }
  }

  class PitchEngine {
    constructor(sr, opt = {}) {
      this.sr = sr;
      this.a4 = opt.a4 || 440;
      this.minMidi = opt.minMidi || 36;
      this.maxMidi = opt.maxMidi || 100;
      this.long = new Spectrum(opt.n || (sr > 60000 ? 16384 : 8192), sr);
      this.short = new Spectrum(2048, sr);
      this.prevShort = null; this.fluxHist = []; this._lastOn = -9;
      this.gate = opt.gate || 0.0025;
      this.maxPoly = opt.maxPoly || 6;
      const n2 = this.long.n / 2;
      this.Y = new Float32Array(n2); this.L = new Float32Array(n2); this.R = new Float32Array(n2);
      this._prep();
    }
    setA4(a4) { this.a4 = a4; this._prep(); }
    setRange(lo, hi) { this.minMidi = Math.max(28, lo); this.maxMidi = Math.min(108, hi); this._prep(); }
    _prep() {
      const bin = this.sr / this.long.n, nyq = this.long.n / 2 - 2;
      this.parts = [];
      for (let m = 0; m < 128; m++) {
        const f0 = midiHz(m, this.a4), list = [];
        if (m >= this.minMidi - 13 && m <= this.maxMidi + 13) {
          const H = Math.max(2, Math.min(30, Math.floor(4500 / f0)));
          const Bm = 0.00012 * Math.pow(2, (m - 36) / 14);
          for (let h = 1; h <= H; h++) {
            const fh = h * f0 * Math.sqrt(1 + Bm * h * h), cents = Math.min(90, 26 + 3 * h);
            const r = fh * (Math.pow(2, cents / 1200) - 1), c = Math.round(fh / bin);
            const lo = Math.max(1, Math.min(Math.floor((fh - r) / bin), c - 1)), hi = Math.max(Math.ceil((fh + r) / bin), c + 1);
            if (hi > nyq) break;
            list.push({ lo, hi, w: (f0 + 52) / (h * f0 + 320), h });
          }
        }
        this.parts.push(list);
      }
    }
    // a note must stand clearly above the noise floor in the linear spectrum A
    loud(A, m, floor, k) { const P = this.parts[m]; if (!P.length) return false; let best = 0; for (let i = 0; i < Math.min(3, P.length); i++) { for (let j = P[i].lo; j <= P[i].hi; j++) if (A[j] > best) best = A[j]; } return best > k * floor; }
    // the note's fundamental (or 2nd partial in the bass) must be a true local maximum in A, not the skirt of a neighbour
    isPeak(A, m) {
      const P = this.parts[m]; if (!P.length) return false;
      const test = p => { let k = p.lo, mx = -1; for (let j = p.lo; j <= p.hi; j++) if (A[j] > mx) { mx = A[j]; k = j; } return A[k] > A[k - 1] && A[k] >= A[k + 1]; };
      return test(P[0]) || (m < 48 && P[1] && test(P[1]));
    }
    // energy around a note's first partials rose since `pre` (a release or damper thump makes it fall)
    bandRise(now, pre, m) {
      const P = this.parts[m]; let a = 0, b = 0;
      for (let i = 0; i < Math.min(3, P.length); i++) for (let k = Math.max(1, P[i].lo - 3); k <= P[i].hi + 3 && k < now.length; k++) { a += now[k]; b += pre[k]; }
      return a / (b + 1e-12);
    }
    peak(Y, m, h) { const p = this.parts[m][h - 1]; if (!p) return 0; let mx = 0; for (let k = p.lo; k <= p.hi; k++) if (Y[k] > mx) mx = Y[k]; return mx; }
    // harmonic-sum salience; needs two supported partials among the first six
    sal(Y, m, sup0) {
      const P = this.parts[m]; let s = 0, sup = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i]; let mx = 0;
        for (let k = p.lo; k <= p.hi; k++) if (Y[k] > mx) mx = Y[k];
        s += p.w * mx; if (i < 6 && mx > sup0) sup++;
      }
      return sup >= 2 || P.length < 2 ? s : s * 0.25;
    }
    // the fundamental must be a real peak in the mid/high register; bass may have a weak one
    fundOK(Y, m, thr) {
      const f1 = this.peak(Y, m, 1), f2 = this.peak(Y, m, 2), f3 = this.peak(Y, m, 3);
      if (m >= 48) return f1 > thr && f1 > 0.45 * Math.max(f2, f3);
      return (f1 > 0.5 * thr || f2 > thr) && (f1 + f2 + f3) > 2 * thr;
    }
    octaveFix(Y, m, thr) {
      const b = m - 12; if (b < this.minMidi) return m;
      const f1 = this.peak(Y, b, 1), f3 = this.peak(Y, b, 3), f5 = this.peak(Y, b, 5), top = this.peak(Y, m, 1);
      return (f1 > 0.25 * top && f1 > 0.6 * thr && (f3 > thr || f5 > thr)) ? b : m;
    }
    cancel(R, m) { for (const p of this.parts[m]) for (let k = p.lo - 1; k <= p.hi + 1; k++) if (k > 0 && k < R.length) R[k] *= 0.1; }
    /* Iterative extraction on spectrum Y (works on a copy). Returns {notes:[{midi,s}], R, first}. */
    extract(Y, o) {
      const R = this.R; R.set(Y);
      const notes = []; let first = 0;
      for (let it = 0; it < this.maxPoly; it++) {
        let best = -1, bs = 0;
        for (let m = this.minMidi; m <= this.maxMidi; m++) { const s = this.sal(R, m, o.sup); if (s > bs) { bs = s; best = m; } }
        if (best < 0) break;
        if (it === 0) first = bs;
        if (bs < o.rel * first || bs < o.abs) break;
        const pick = this.octaveFix(R, best, o.sup);
        if (this.fundOK(R, pick, o.sup) && !notes.some(n => n.midi === pick)) notes.push({ midi: pick, s: bs / first });
        this.cancel(R, pick); if (pick !== best) this.cancel(R, best);
      }
      return { notes, R, first };
    }
    // Is expected note m present in the residual R (after other notes were explained away)?
    verifyOn(R, m, first, o) {
      if (!this.parts[m].length) return 0;
      const s = this.sal(R, m, o.sup);
      if (s < 0.22 * first || s < o.abs) return 0;
      if (!this.fundOK(R, m, o.sup)) return 0;
      return s / first;
    }
    // normalise + log-compress + whiten a linear magnitude spectrum into Y
    whiten(mag, Y) {
      const n2 = mag.length; let mx = 1e-12;
      for (let k = 0; k < n2; k++) if (mag[k] > mx) mx = mag[k];
      for (let k = 0; k < n2; k++) Y[k] = Math.log1p(200 * mag[k] / mx);
      const W = 24; let acc = 0; const fl = this._fl || (this._fl = new Float32Array(n2));
      for (let k = 0; k < Math.min(n2, 2 * W + 1); k++) acc += Y[k];
      for (let k = 0; k < n2; k++) { const a = k - W - 1, b = k + W; if (k > W && b < n2) acc += Y[b] - Y[a]; fl[k] = acc / (2 * W + 1); }
      for (let k = 0; k < n2; k++) { const v = Y[k] - 1.15 * fl[k]; Y[k] = v > 0 ? v : 0; }
      return mx;
    }
    process(buf, t) {
      const out = { t, rms: 0, gate: false, onset: false, flux: 0, notes: [] };
      let e = 0; const len = buf.length;
      for (let i = len - 2048; i < len; i++) e += buf[i] * buf[i];
      out.rms = Math.sqrt(e / 2048);
      // spectral flux onset on a short window
      const sm = this.short.run(buf), kmax = Math.min(sm.length, Math.floor(5000 / (this.sr / 2048)));
      const cur = new Float32Array(kmax);
      for (let k = 1; k < kmax; k++) cur[k] = Math.log1p(1000 * sm[k]);
      let flux = 0;
      if (this.prevShort) for (let k = 2; k < kmax; k++) { const d = cur[k] - this.prevShort[k]; if (d > 0) flux += d; }
      this.prevShort = cur;
      const hist = this.fluxHist; hist.push(flux); if (hist.length > 40) hist.shift();
      let mean = 0; for (const f of hist) mean += f; mean /= hist.length;
      out.flux = flux; out.gate = out.rms > this.gate;
      out.onset = out.gate && hist.length > 3 && flux > mean * 1.6 + 2.5 && t - this._lastOn > 0.07;
      if (out.onset) this._lastOn = t;
      // long spectrum; Y = normalised + whitened (steady state)
      const mag = this.long.run(buf);
      const nb = Math.min(mag.length, 1200), tmp = this._tmp || (this._tmp = new Float32Array(nb - 10));
      for (let k = 10; k < nb; k++) tmp[k - 10] = mag[k];
      tmp.sort(); out.floor = this.floor = tmp[tmp.length >> 1] + 1e-9;
      if (!out.gate) return out;
      this.whiten(mag, this.Y);
      out.notes = this.extract(this.Y, { sup: 0.6, rel: 0.3, abs: 0.35 }).notes.filter(n => this.loud(mag, n.midi, this.floor, 20));
      return out;
    }
  }

  /* Turns frames into note-on events.
     onNote({midi, t, s, kind}) — kind: 'onset' (new energy after an attack) or 'steady'. */
  class NoteTracker {
    constructor(engine, opt = {}) {
      this.e = engine;
      this.latency = opt.latency != null ? opt.latency : 0.02;
      this.expected = new Set();
      this.frames = []; this.pending = [];
      this.steady = new Map(); this.recentEmit = new Map();
      this.onNote = opt.onNote || (() => {});
      this.onFrame = opt.onFrame || (() => {});
      this.D = null;
    }
    setExpected(arr) { this.expected = new Set(arr || []); }
    feed(buf, t) {
      const e = this.e, fr = e.process(buf, t), events = [];
      const L = Float32Array.from(e.long.mag);
      if (fr.onset) {
        // pre-onset spectrum: max of the last frames, widened by ±2 bins, so a ringing note's
        // spectral smear (release, damping) doesn't look like new energy
        const old = this.frames.filter(f => t - f.t >= 0.03 && t - f.t < 0.12), pre = new Float32Array(L.length);
        for (const f of old) for (let k = 0; k < L.length; k++) if (f.L[k] > pre[k]) pre[k] = f.L[k];
        const wide = new Float32Array(L.length);
        for (let k = 0; k < L.length; k++) { let m = pre[k]; for (let j = Math.max(0, k - 2); j <= Math.min(L.length - 1, k + 2); j++) if (pre[j] > m) m = pre[j]; wide[k] = m; }
        this.pending.push({ t, pre: wide, pre0: pre, found: new Set(), exp: new Set(this.expected) });
      }
      this.frames.push({ t, L }); while (this.frames.length && t - this.frames[0].t > 0.5) this.frames.shift();
      const emit = (m, when, s, kind, peers) => {
        const last = this.recentEmit.get(m);
        if (last != null && when - last < 0.09) return;
        this.recentEmit.set(m, when);
        events.push({ midi: m, t: when - this.latency, s, kind, peers });
      };
      // 1) new-energy analysis after each onset
      const D = this.D || (this.D = new Float32Array(L.length)), DY = this.DY || (this.DY = new Float32Array(L.length));
      for (const o of this.pending) {
        const age = t - o.t;
        if (age < 0.04 || age > 0.17 || !fr.gate) continue;
        let dsum = 0, lsum = 0, dmax = 0;
        for (let k = 0; k < L.length; k++) { const d = L[k] - o.pre[k]; D[k] = d > 0 ? d : 0; dsum += D[k]; lsum += L[k]; if (D[k] > dmax) dmax = D[k]; }
        if (dsum < 0.08 * lsum || dmax < 25 * fr.floor) continue;  // too little new energy, or just noise
        e.whiten(D, DY);
        const opts = { sup: 0.6, rel: 0.3, abs: 0.35 };
        const ex = e.extract(DY, opts);
        const mag = e.long.mag;
        const rise = m => e.bandRise(L, o.pre0, m) > (o.exp.has(m) ? 1.15 : 1.4);
        const got = new Map(ex.notes.filter(n => e.loud(D, n.midi, fr.floor, 12) && e.isPeak(mag, n.midi) && rise(n.midi)).map(n => [n.midi, n.s]));
        for (const m of o.exp) if (!got.has(m) && e.loud(D, m, fr.floor, 12) && e.isPeak(mag, m) && rise(m)) { const v = e.verifyOn(ex.R, m, ex.first, opts); if (v > 0) got.set(m, v); }
        // octave / twelfth doublings can't be told apart from overtones: accept when both are expected
        for (const m of o.exp) if (!got.has(m) && HARM.some(d => got.has(m - d) && o.exp.has(m - d)) && e.peak(DY, m, 1) > 0.6) got.set(m, 0.5);
        for (const m of [...got.keys()]) if (!o.exp.has(m) && HARM.some(d => got.has(m - d))) got.delete(m);
        for (const [m, s] of got) {
          if (o.found.has(m)) continue;
          const last = this.recentEmit.get(m);
          // a note we just heard must stand out to count as struck again (rooms and pedal make tails swell)
          if (last != null && o.t - last < 0.7 && s < 0.7 && !o.exp.has(m)) continue;
          o.found.add(m); emit(m, o.t, s, 'onset', o.found);
        }
      }
      this.pending = this.pending.filter(o => t - o.t <= 0.17);
      // 2) steady-state fallback for soft attacks the onset detector missed
      const now = new Set(fr.notes.filter(n => n.s > 0.45 && n.midi >= 48).map(n => n.midi));
      for (const m of now) {
        let st = this.steady.get(m); if (!st) { st = { seen: 0, lastSeen: -9 }; this.steady.set(m, st); }
        if (t - st.lastSeen > 0.6) st.seen = 0;
        st.seen++; st.lastSeen = t;
        const last = this.recentEmit.get(m);
        if (st.seen === 4 && (last == null || t - last > 0.8) && !this.pending.length) emit(m, t - 0.12, 0.5, 'steady');
      }
      for (const ev of events) this.onNote(ev);
      this.onFrame(fr, events);
      return events;
    }
  }

  G.Tonleiter = G.Tonleiter || {};
  Object.assign(G.Tonleiter, { PitchEngine, NoteTracker, midiHz, makeFFT, HARM });
})(typeof window !== 'undefined' ? window : globalThis);
