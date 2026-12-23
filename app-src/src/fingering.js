/* Fingering and hand positions.
   Printed finger numbers are always kept. The rest is worked out by a search that wants, in this order:
   few hand moves, comfortable stretches (finger-pair spans after Parncutt et al. 1997), thumb off black keys,
   one finger per key. A "position" = notes played without moving the hand (every finger keeps its key). */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};
  const isBlack = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
  const white = m => Math.floor(m / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][((m % 12) + 12) % 12];
  // semitones from the lower finger to the higher finger: [minPrac, minComf, minRel, maxRel, maxComf, maxPrac]
  const SPAN = { 12: [-5, -3, 1, 5, 8, 10], 13: [-4, -2, 3, 7, 10, 12], 14: [-3, -1, 5, 9, 12, 14], 15: [-1, 1, 7, 11, 13, 15],
    23: [1, 1, 1, 2, 3, 5], 24: [1, 1, 3, 4, 5, 7], 25: [2, 2, 5, 6, 8, 10], 34: [1, 1, 1, 2, 2, 4], 35: [1, 1, 3, 4, 5, 7], 45: [1, 1, 1, 2, 3, 5] };
  const COMB = [null, [], [], [], [], []];
  for (let bits = 1; bits < 32; bits++) { const c = []; for (let f = 1; f <= 5; f++) if (bits & (1 << (f - 1))) c.push(f); COMB[c.length].push(c); }

  // cost of finger a on key pa together with / followed by finger b on key pb (keys mirrored for the left hand)
  function pair(a, pa, b, pb, w) {
    if (a === b) return pa === pb ? 0 : 6.5;
    if (pa === pb) return 1.2;
    if (a > b) { const t = a; a = b; b = t; const p = pa; pa = pb; pb = p; const x = w[0]; w = [w[1], x]; }
    const s = SPAN[a * 10 + b], d = pb - pa; let c = 0;
    if (d > s[3]) c += 0.5 * (d - s[3]);
    if (d > s[4]) c += 1.2 * (d - s[4]);
    if (d < s[2]) c += 0.4 * (s[2] - d);
    if (d < s[1]) c += 5 * (s[1] - d);
    if (d < s[0]) c += 3;
    if (d > 0) c += 0.25 * Math.abs((w[1] - w[0]) - (b - a));
    return Math.min(6, c);
  }
  const fits = (a, pa, b, pb) => { if (a > b) { const t = a; a = b; b = t; const p = pa; pa = pb; pb = p; } return pb > pa && pb - pa <= SPAN[a * 10 + b][5]; };

  // events: [{t, end, notes:[{p, w, black, printed:[..]|null, pref}]}], notes sorted low→high in mirrored pitch
  function solve(events) {
    let beam = [{ c: 0, map: [0, null, null, null, null, null], used: [0, -99, -99, -99, -99, -99], last: null, held: [], back: null, as: null, shift: true }];
    events.forEach((ev, i) => {
      const n = ev.notes.length;
      if (n > 5) { beam.forEach(s => { s.skip = true; }); beam = beam.map(s => Object.assign({}, s, { back: s, as: null, shift: false })); return; }
      const want = [...new Set(ev.notes.flatMap(x => x.printed || []))];
      let opts = COMB[n].filter(c => want.every(f => c.includes(f)));
      if (n > 1) opts = opts.filter(c => c.every((f, k) => { const pr = ev.notes[k].printed; return !pr || pr.includes(f) || want.length < n; }));
      if (!opts.length) opts = COMB[n];
      const base = opts.map(c => {
        let x = 0;
        for (let k = 0; k < n; k++) {
          const f = c[k], z = ev.notes[k];
          if (z.black && f === 1) x += n > 1 ? 0.5 : 1.4; if (z.black && f === 5) x += 0.4;
          if (f === 4) x += 0.15; if (z.pref && z.pref !== f) x += 1.6;
          if (k) x += 3 * pair(c[k - 1], ev.notes[k - 1].p, f, z.p, [ev.notes[k - 1].w, z.w]);
        }
        if (n > 2) x += pair(c[0], ev.notes[0].p, c[n - 1], ev.notes[n - 1].p, [ev.notes[0].w, ev.notes[n - 1].w]);
        return x;
      });
      const next = new Map();
      for (const s of beam) {
        const gap = s.last ? ev.t - s.last.end : 1, ioi = s.last ? ev.t - s.last.t : 1, ease = gap > 0.12 ? 0.45 : ioi >= 0.24 ? 0.8 : 1;
        const held = s.held.filter(h => h.end > ev.t + 1e-4);
        opts.forEach((c, oi) => {
          let cost = s.c + base[oi], clash = false, stale = true, slide = 0;
          const map = s.map.slice();
          for (let k = 0; k < n; k++) {
            const f = c[k], z = ev.notes[k], q = map[f];
            if (q != null && q !== z.p) { if (Math.abs(q - z.p) <= 1 && isBlack(Math.abs(q)) !== z.black && !s.last.as.some((g, j) => g === f && i - s.used[f] <= 1 && s.last.notes[j].p === q)) slide += 0.8; else { clash = true; if (i - s.used[f] < 9) stale = false; } }
            for (let g = 1; g <= 5; g++) if (g !== f && map[g] != null && !c.includes(g) && !fits(f, z.p, g, map[g])) { clash = true; if (i - s.used[g] < 9) stale = false; }
          }
          let mv = 0;
          if (s.last) for (let k = 0; k < n; k++) { const z = ev.notes[k]; let m = 0; s.last.as.forEach((g, j) => { const y = s.last.notes[j]; m += pair(g, y.p, c[k], z.p, [y.w, z.w]); }); mv += m / s.last.as.length; }
          cost += (mv / n) * ease + slide;
          // far jump of a single note: land on the outside finger (low bass = left pinky, high note = right pinky)
          if (s.last && n === 1) { const from = s.last.notes, z = ev.notes[0]; const up = z.p - from[from.length - 1].p, dn = from[0].p - z.p; if (up > 11) cost += 0.35 * (5 - c[0]); else if (dn > 11) cost += 0.35 * (c[0] - 1); }
          for (const h of held) c.forEach((f, k) => { if (h.f === f || !fits(h.f, h.p, f, ev.notes[k].p)) cost += 2.5; });
          const shift = !s.last || clash;
          if (shift && s.last) { cost += (stale ? 1.2 : 3) * ease; for (let g = 1; g <= 5; g++) map[g] = null; }
          const used = s.used.slice();
          c.forEach((f, k) => { map[f] = ev.notes[k].p; used[f] = i; });
          const key = map.join() + '|' + c.join('');
          const old = next.get(key); if (old && old.c <= cost) return;
          next.set(key, { c: cost, map, used, last: { t: ev.t, end: ev.end, as: c, notes: ev.notes }, held: held.concat(c.map((f, k) => ({ f, p: ev.notes[k].p, end: ev.notes[k].end }))), back: s, as: c, shift });
        });
      }
      beam = [...next.values()].sort((a, b) => a.c - b.c).slice(0, 90);
    });
    const out = []; let s = beam[0];
    for (let i = events.length - 1; i >= 0; i--) { out[i] = { as: s.as, shift: s.shift }; s = s.back; }
    return out;
  }

  // notes: score notes of both hands (sorted by start). Sets n.fing and n.pos (position number within the hand).
  const cache = new Map();
  T.fingerNotes = (notes, key) => {
    const hit = key && cache.get(key);
    if (hit && hit.length === notes.length) { notes.forEach((n, i) => { n.fing = hit[i][0]; n.pos = hit[i][1]; }); return; }
    for (const hand of ['R', 'L']) {
      const seq = notes.filter(n => n.hand === hand); if (!seq.length) continue;
      const sg = hand === 'R' ? 1 : -1;
      // what a printed finger says about the notes after it, while they stay under the same five white keys
      let base = null;
      for (const n of seq) {
        const w = white(n.midi); n._pref = null;
        if (n.fingers && n.fingers.length === 1) { base = hand === 'R' ? w - (n.fingers[0] - 1) : w - (5 - n.fingers[0]); continue; }
        if (base == null || w < base || w > base + 4) { base = null; continue; }
        n._pref = hand === 'R' ? w - base + 1 : 5 - (w - base);
      }
      const ev = [];
      for (const n of seq) {
        let e = ev[ev.length - 1];
        if (!e || Math.abs(e.t - n.start) > 1e-4) { e = { t: n.start, end: 0, notes: [] }; ev.push(e); }
        const same = e.notes.find(x => x.m === n.midi); if (same) { same.src.push(n); same.end = Math.max(same.end, n.start + n.dur); continue; }
        e.notes.push({ m: n.midi, p: sg * n.midi, w: sg * white(n.midi), black: isBlack(n.midi), end: n.start + n.dur, printed: n.fingers && n.fingers.length ? n.fingers : null, pref: n._pref, src: [n] });
      }
      ev.forEach(e => { e.notes.sort((a, b) => a.p - b.p); e.end = Math.max(...e.notes.map(x => x.end)); });
      const r = solve(ev); let pos = -1;
      r.forEach((x, i) => { if (x.shift || pos < 0) pos++; ev[i].notes.forEach((z, k) => z.src.forEach(n => { n.fing = x.as ? x.as[k] : null; n.pos = pos; })); });
    }
    if (key) { if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(key, notes.map(n => [n.fing, n.pos])); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
