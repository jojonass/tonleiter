/* What to practise in a piece: sections of 2–4 bars, the tempo for each, hand positions and hand moves.
   Follows the sheet-music-breakdown method. Everything is worked out from the score itself. */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};
  const white = m => Math.floor(m / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][((m % 12) + 12) % 12];
  const HN = { R: 'right', L: 'left' };

  // ---------- tempo, in the unit the metronome clicks ----------
  // piece.tempo is always quarter notes per minute
  T.beatOf = p => {
    const [a, b] = p.M.split('/').map(Number);
    if (b === 8 && a % 3 === 0 && a > 3) return { sym: '♩.', mul: 2 / 3, name: 'dotted quarter' };
    if (b === 8) return { sym: '♪', mul: 2, name: 'eighth note' };
    return { sym: '♩', mul: 1, name: 'quarter note' };
  };
  T.bpm = (p, pct = 1) => Math.round(p.tempo * T.beatOf(p).mul * pct);
  T.bpmTxt = (p, pct = 1) => T.beatOf(p).sym + ' = ' + T.bpm(p, pct);

  T.guide = (sc, p) => {
    if (sc._guide) return sc._guide;
    const notes = sc.notes, hands = ['R', 'L'].filter(h => notes.some(n => n.hand === h));
    const pick = sc.vo.getPickupLength ? sc.vo.getPickupLength() : 0, hasPickup = pick > 0;
    const [ma, mb] = p.M.split('/').map(Number), barW = ma / mb, beatW = mb === 8 && ma % 3 === 0 && ma > 3 ? 3 / 8 : 1 / mb;
    const bl = mm => hasPickup ? mm : mm + 1;
    const bars = (a, b) => (hasPickup && a === 0) ? (b === 0 ? 'Upbeat' : b === 1 ? 'Upbeat + bar 1' : 'Upbeat + bars 1–' + bl(b)) : a === b ? 'Bar ' + bl(a) : 'Bars ' + bl(a) + '–' + bl(b);
    const barStart = mm => hasPickup ? (mm === 0 ? 0 : pick + (mm - 1) * barW) : mm * barW;
    const beat = n => {
      if (hasPickup && n.mm === 0) return '';
      const x = (n.start - barStart(n.mm)) / beatW; if (x < -1e-6 || x > barW / beatW) return '';
      const k = Math.floor(x + 1e-6), fr = x - k;
      return 'beat ' + (k + 1) + (fr < 1e-3 ? '' : Math.abs(fr - 0.5) < 1e-3 ? '&' : fr < 0.5 ? ' (just after)' : ' (late)');
    };

    // ---------- hand positions ----------
    const pos = {};
    for (const h of hands) {
      const seq = notes.filter(n => n.hand === h && n.pos != null), list = [];
      for (const n of seq) {
        let q = list[list.length - 1];
        if (!q || q.id !== n.pos) { q = { id: n.pos, hand: h, mm: n.mm, start: n.start, notes: [] }; list.push(q); }
        q.notes.push(n);
      }
      list.forEach((q, i) => { q.beat = beat(q.notes[0]); q.keys = keysOf(q.notes); q.name = nameOf(h, q.keys); q.move = i ? moveOf(h, list[i - 1], q) : null; });
      pos[h] = list;
    }
    function keysOf(ns) {      // [{f, nm, m}] low → high, one entry per finger and key
      const seen = new Map();
      ns.forEach(n => { if (n.fing && !seen.has(n.fing + ':' + n.midi)) seen.set(n.fing + ':' + n.midi, { f: n.fing, nm: n.nm, m: n.midi }); });
      return [...seen.values()].sort((a, b) => a.m - b.m || a.f - b.f);
    }
    function nameOf(h, k) {     // "C position": the thumb (RH) or pinky (LH) side of five neighbouring white-key places
      if (k.length < 3) return '';
      const base = x => h === 'R' ? white(x.m) - (x.f - 1) : white(x.m) - (5 - x.f), b = base(k[0]);
      if (!k.every(x => base(x) === b)) return '';
      const low = k.find(x => x.f === (h === 'R' ? 1 : 5)); return low ? low.nm.replace(/\d+$/, '') + ' position' : '';
    }
    function moveOf(h, a, b) {
      const lastT = a.notes[a.notes.length - 1].start, A = a.notes.filter(n => Math.abs(n.start - lastT) < 1e-4), t0 = b.notes[0].start, B = b.notes.filter(n => Math.abs(n.start - t0) < 1e-4);
      const kept = B.length > 1 ? B.find(n => A.some(x => x.midi === n.midi && x.fing === n.fing)) : null;
      const land = B.length > 1 ? 'the chord ' + B.slice().sort((x, y) => x.midi - y.midi).map(n => n.nm).join('–') : B[0].nm;
      if (kept) return { kind: 'shape', txt: `keep finger ${kept.fing} on ${kept.nm}, move the others to ${land}` };
      let d = 1e9; A.forEach(x => B.forEach(y => { if (Math.abs(y.midi - x.midi) < Math.abs(d)) d = y.midi - x.midi; }));
      const up = d > 0, out = h === 'R' ? up : !up;    // out = away from the thumb side
      if (A.length === 1 && B.length === 1) {
        const fa = A[0].fing, fb = B[0].fing;
        if (d === 0) return { kind: 'swap', txt: `change to finger ${fb} on ${land}` };
        if (Math.abs(d) <= 5 && fb === 1 && fa > 1 && out) return { kind: 'under', txt: `thumb passes under finger ${fa} to ${land}` };
        if (Math.abs(d) <= 5 && fa === 1 && fb > 1 && !out) return { kind: 'over', txt: `finger ${fb} crosses over the thumb to ${land}` };
      }
      const f = B.length === 1 ? `, finger ${B[0].fing} on ${land}` : ` to ${land}`, dir = d === 0 ? '' : up ? ' up' : ' down';
      if (Math.abs(d) >= 8) return { kind: 'jump', txt: `hand jumps${dir}${f}` };
      return { kind: 'move', txt: `hand moves${dir}${f}` };
    }

    // ---------- how hard each bar is, and why ----------
    const nb = sc.bars, B = Array.from({ length: nb }, (_, mm) => ({ mm, score: 0, why: new Map() }));
    const add = (mm, pts, why) => { const b = B[mm]; if (!b) return; b.score += pts; b.why.set(why, (b.why.get(why) || 0) + pts); };
    const nps = {};   // notes per second at full tempo, busiest beat of each bar, per hand
    for (const h of hands) {
      const at = [...new Set(notes.filter(n => n.hand === h).map(n => Math.round(n.start * 1e5) / 1e5))].map(s => ({ s, mm: notes.find(n => n.hand === h && Math.abs(n.start - s) < 1e-4).mm }));
      const w = 0.25, r = nps[h] = Array(nb).fill(0);
      at.forEach((x, i) => { let c = 0; for (let j = i; j < at.length && at[j].s < x.s + w - 1e-4; j++) c++; r[x.mm] = Math.max(r[x.mm], c / (w * 240 / p.tempo)); });
      r.forEach((v, mm) => { if (v > 2.2) add(mm, Math.min(2, (v - 2) * 0.6), v >= 4 ? 'fast notes' : 'quick notes'); });
      const pts = { under: 0.7, over: 0.7, jump: 1, move: 0.6, shape: 0.4, swap: 0.3 };
      pos[h].forEach(q => { if (q.move) add(q.mm, pts[q.move.kind], { under: `${HN[h]} thumb passes under`, over: `${HN[h]} hand crosses over the thumb`, jump: `${HN[h]} hand jumps`, move: `${HN[h]} hand changes position`, shape: `${HN[h]} hand changes chord`, swap: `${HN[h]} hand swaps fingers` }[q.move.kind]); });
    }
    if (hands.length > 1) for (let mm = 0; mm < nb; mm++) {
      const st = h => new Set(notes.filter(n => n.mm === mm && n.hand === h).map(n => Math.round(n.start * 1e4))), r = st('R'), l = st('L');
      if (r.size > 1 && l.size > 1) { const all = new Set([...r, ...l]), both = [...r].filter(x => l.has(x)).length; if (both < Math.min(r.size, l.size) || (all.size > 3 && both < all.size / 2)) add(mm, 0.8, 'the hands play different rhythms'); }
    }
    const reasons = bs => { const m = new Map(); bs.forEach(b => b.why.forEach((v, k) => m.set(k, (m.get(k) || 0) + v))); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]); };
    const hard = B.filter(b => b.score > 0.5).sort((a, b) => b.score - a.score).slice(0, 3).map(b => ({ mm: b.mm, score: b.score, why: reasons([b]) }));

    // ---------- sections ----------
    const size = nb >= 12 ? 4 : 2, secs = [];
    for (let a = 0; a < nb;) { let b = a + size - 1 + (hasPickup && a === 0 ? 1 : 0); if (nb - 1 - b < size / 2) b = nb - 1; b = Math.min(b, nb - 1); secs.push({ a, b }); a = b + 1; }
    const sig = B.map((_, mm) => notes.filter(n => n.mm === mm).map(n => [n.hand, n.midi, Math.round((n.start - barStart(mm)) * 1e4), Math.round(n.dur * 1e4)].join('.')).join(' '));
    secs.forEach((s, i) => {
      s.i = i; s.key = s.a + '-' + s.b; s.label = bars(s.a, s.b);
      const bs = B.slice(s.a, s.b + 1), len = s.b - s.a + 1;
      s.score = bs.reduce((x, b) => x + b.score, 0) / len; s.why = reasons(bs);
      s.hands = hands.filter(h => notes.some(n => n.hand === h && n.mm >= s.a && n.mm <= s.b));
      for (let q = 0; q + len <= s.a && s.same == null; q++) if (sig.slice(q, q + len).join('|') === sig.slice(s.a, s.b + 1).join('|')) { s.same = q; s.sameTxt = bars(q, q + len - 1).replace('Bar', 'bar'); }
      // first tempo: slow enough that the fastest spot is about 2½ notes a second, a little slower when it is hard
      const top = Math.max(0.1, ...s.hands.flatMap(h => nps[h].slice(s.a, s.b + 1)));
      const pct = Math.max(0.4, Math.min(0.75, 2.5 / top) * (s.score > 1.6 ? 0.85 : 1)), full = T.bpm(p);
      s.start = Math.max(0.4, Math.round(full * pct / 2) * 2 / full);
      // what each hand does, bar by bar; bars that repeat an earlier bar are listed together
      s.pos = {};
      for (const h of s.hands) {
        const rows = [];
        for (let mm = s.a; mm <= s.b; mm++) {
          const items = pos[h].filter(q => q.notes.some(n => n.mm === mm) && (q.mm === mm || rows.length === 0)).map(q => ({ q, keys: keysOf(q.notes.filter(n => n.mm >= s.a && n.mm <= s.b)), name: q.name, fresh: q.mm === mm && !!q.move }));
          if (!items.length) continue;
          const k = items.map(x => x.keys.map(z => z.f + z.nm).join(' ')).join('/'), old = rows.find(r => r.k === k && r.mms[0] !== s.a);
          if (old) old.mms.push(mm); else rows.push({ k, mms: [mm], items });
        }
        s.pos[h] = rows;
      }
    });
    // hard / medium / easy: judged against the rest of the piece, so the label says where to spend the time
    const mid = secs.map(s => s.score).sort((x, y) => x - y)[Math.floor(secs.length / 2)];
    secs.forEach(s => { s.level = s.score > 1.6 && s.score >= 1.15 * mid ? 'hard' : s.score <= 0.6 || (mid > 1.6 && s.score < 0.75 * mid) ? 'easy' : 'medium'; });
    const order = secs.filter(s => s.same == null).sort((x, y) => y.score - x.score);
    return sc._guide = { hands, pos, hard, secs, order, bl, bars, hasPickup, keysOf, start: Math.min(...secs.map(s => s.start)) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
