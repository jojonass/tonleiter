/* Tonleiter — import a sheet you own (MIDI or MusicXML) as a private floor.
   Everything happens in this browser: the file is never uploaded. */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};
  const W = 1920;                       // ticks per whole note for MIDI (divisible by 2^7, 3 and 5); MusicXML may raise it for 7-, 9-, 13-tuplets
  const TYPE = { breve: 0.5, whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32, '64th': 64, '128th': 128, '256th': 256 };
  const lcm = (a, b) => a / gcd(a, b) * b;
  const LET = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
  const MAJ_BY_FIFTHS = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#' };
  const MIN_BY_FIFTHS = { '-7': 'Abm', '-6': 'Ebm', '-5': 'Bbm', '-4': 'Fm', '-3': 'Cm', '-2': 'Gm', '-1': 'Dm', 0: 'Am', 1: 'Em', 2: 'Bm', 3: 'F#m', 4: 'C#m', 5: 'G#m', 6: 'D#m', 7: 'A#m' };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };

  function keyAlts(fifths) { const a = {}; if (fifths > 0) for (const L of 'FCGDAEB'.slice(0, fifths)) a[L] = 1; if (fifths < 0) for (const L of 'BEADGCF'.slice(0, -fifths)) a[L] = -1; return a; }
  // spell a MIDI pitch in a key: letters of the key's scale first, then the raised 6th/7th in minor, then sharps or flats
  function speller(fifths, minor) {
    const alts = keyAlts(fifths), map = {};
    for (let i = 0; i < 7; i++) { const L = LET[i], pc = (SEMI[i] + (alts[L] || 0) + 12) % 12; map[pc] = [i, alts[L] || 0]; }
    if (minor) { // raised 6th and 7th of the minor key
      const tonicPc = ((fifths * 7) % 12 + 12 + 9) % 12, tonicIdx = [...Object.entries(map)].find(([pc]) => +pc === tonicPc)[1][0];
      for (const deg of [5, 6]) { const i = (tonicIdx + deg) % 7, L = LET[i], a = (alts[L] || 0) + 1, pc = (SEMI[i] + a + 12) % 12; if (!(pc in map)) map[pc] = [i, a]; }
    }
    const flat = fifths < 0;
    if (fifths === 0) { if (!(3 in map)) map[3] = [2, -1]; if (!(10 in map)) map[10] = [6, -1]; } // E♭ and B♭ read better than D♯ and A♯ in C
    for (let pc = 0; pc < 12; pc++) if (!(pc in map)) {
      if (SEMI.includes(pc)) { map[pc] = [SEMI.indexOf(pc), 0]; continue; }
      if (flat) { const i = SEMI.indexOf((pc + 1) % 12); map[pc] = i >= 0 ? [i, -1] : [SEMI.indexOf(pc), 0]; }
      else { const i = SEMI.indexOf((pc + 11) % 12); map[pc] = i >= 0 ? [i, 1] : [SEMI.indexOf(pc), 0]; }
    }
    return midi => { const pc = ((midi % 12) + 12) % 12, [i, a] = map[pc]; const oct = Math.floor((midi - SEMI[i] - a) / 12) - 1; return { step: i, alter: a, oct }; };
  }

  // ================= MIDI =================
  function parseMidi(bytes) {
    let p = 0;
    const u32 = () => (bytes[p++] << 24 | bytes[p++] << 16 | bytes[p++] << 8 | bytes[p++]) >>> 0, u16 = () => bytes[p++] << 8 | bytes[p++];
    const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(bytes[p++]); return s; };
    const vlq = () => { let v = 0, b; do { b = bytes[p++]; v = (v << 7) | (b & 127); } while (b & 128); return v; };
    const text = d => { try { return new TextDecoder('utf-8', { fatal: true }).decode(d); } catch (e) { return String.fromCharCode(...d); } };
    if (str(4) !== 'MThd') throw new Error('This is not a MIDI file.');
    const hl = u32(); u16(); const ntr = u16(), div = u16(); p += hl - 6;
    if (div & 0x8000) throw new Error('This MIDI file uses SMPTE timing, which is not supported.');
    const tracks = [], meta = { ts: null, fifths: 0, minor: false, tempo: null, title: '' };
    for (let t = 0; t < ntr && p < bytes.length; t++) {
      const id = str(4), len = u32(), end = p + len;
      if (id !== 'MTrk') { p = end; continue; }
      let tick = 0, run = 0; const on = {}, notes = []; let name = '';
      while (p < end) {
        tick += vlq();
        let st = bytes[p];
        if (st < 0x80) st = run; else { p++; if (st < 0xf0) run = st; }
        if (st === 0xff) {
          const type = bytes[p++], l = vlq(), d = bytes.slice(p, p + l); p += l;
          if (type === 0x58 && !meta.ts) meta.ts = [d[0], 1 << d[1]];
          else if (type === 0x59 && tick === 0) { meta.fifths = (d[0] << 24) >> 24; meta.minor = d[1] === 1; }
          else if (type === 0x51 && !meta.tempo) meta.tempo = Math.round(60000000 / (d[0] << 16 | d[1] << 8 | d[2]));
          else if (type === 0x03) name = text(d);
        } else if (st === 0xf0 || st === 0xf7) { p += vlq(); }
        else {
          const hi = st & 0xf0, ch = st & 15;
          if (hi === 0x90 || hi === 0x80) {
            const n = bytes[p++], v = bytes[p++], k = ch * 128 + n;
            if (hi === 0x90 && v > 0) (on[k] = on[k] || []).push(tick);
            else if (on[k] && on[k].length) { const s = on[k].shift(); notes.push({ t: s, e: tick, midi: n, ch }); }
          } else if (hi === 0xc0 || hi === 0xd0) p += 1; else p += 2;
        }
      }
      p = end;
      if (notes.length) tracks.push({ name, notes });
      if (!meta.title && name && !notes.length) meta.title = name;
    }
    if (!tracks.length) throw new Error('No notes found in this MIDI file.');
    // ticks -> our grid; snap to 1/32 or 1/16-triplet, whichever is closer
    const conv = x => x * W / 4 / div;
    const snap = x => { const a = Math.round(x / 60) * 60, b = Math.round(x / 80) * 80; return Math.abs(a - x) <= Math.abs(b - x) + 1e-6 ? a : b; };
    // hands: two or more tracks -> by average pitch; one track -> channels, else split at middle C
    let groups = tracks.map(tr => tr.notes);
    if (groups.length === 1) { const chs = [...new Set(groups[0].map(n => n.ch))]; if (chs.length > 1) groups = chs.map(c => groups[0].filter(n => n.ch === c)); }
    const mean = g => g.reduce((a, n) => a + n.midi, 0) / g.length;
    let notes = [];
    if (groups.length === 1) groups[0].forEach(n => notes.push({ n, hand: n.midi >= 60 ? 'R' : 'L' }));
    else { const order = groups.map((g, i) => [mean(g), i]).sort((a, b) => b[0] - a[0]); groups.forEach((g, i) => { const hand = order[0][1] === i ? 'R' : 'L'; g.forEach(n => notes.push({ n, hand })); }); }
    const sp = speller(meta.fifths, meta.minor);
    notes = notes.map(({ n, hand }) => { const t = snap(conv(n.t)), e = Math.max(t + 60, snap(conv(n.e))); return Object.assign({ t, d: e - t, midi: n.midi, hand, voice: hand, tie: false }, sp(n.midi)); });
    return { title: meta.title, notes, ts: meta.ts || [4, 4], fifths: meta.fifths, minor: meta.minor, tempo: meta.tempo || 90, pickup: 0, W, kind: 'MIDI' };
  }

  // ================= MusicXML =================
  async function unzipMxl(buf) {
    const b = new Uint8Array(buf), dv = new DataView(buf); const files = {};
    let e = b.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This .mxl file is not a valid zip archive.');
    let p = dv.getUint32(e + 16, true); const count = dv.getUint16(e + 10, true);
    for (let k = 0; k < count && dv.getUint32(p, true) === 0x02014b50; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(b.slice(p + 46, p + 46 + nlen));
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      files[name] = { method, data: b.slice(start, start + csize) };
      p += 46 + nlen + xlen + clen;
    }
    const read = async f => { if (f.method === 0) return new TextDecoder().decode(f.data); const ds = new DecompressionStream('deflate-raw'); const out = new Response(new Blob([f.data]).stream().pipeThrough(ds)); return out.text(); };
    let main = null;
    if (files['META-INF/container.xml']) { const c = await read(files['META-INF/container.xml']); const m = c.match(/full-path="([^"]+)"/); if (m && files[m[1]]) main = m[1]; }
    if (!main) main = Object.keys(files).find(n => /\.(xml|musicxml)$/i.test(n) && !n.startsWith('META-INF'));
    if (!main) throw new Error('No MusicXML inside this .mxl file.');
    return read(files[main]);
  }
  function parseMusicXML(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('This MusicXML file could not be read.');
    const root = doc.documentElement;
    if (root.nodeName !== 'score-partwise') throw new Error('Only "partwise" MusicXML is supported (the usual kind).');
    const q = (el, s) => el.querySelector(s), qt = (el, s) => { const e = el.querySelector(s); return e ? e.textContent.trim() : null; };
    const title = qt(root, 'work > work-title') || qt(root, 'movement-title') || '';
    const parts = [...root.querySelectorAll(':scope > part')];
    if (!parts.length) throw new Error('No music found in this file.');
    let ts = null, fifths = 0, minor = false, tempo = null, pickup = 0, repeats = 0;
    const notes = [];
    // a grid fine enough for every tuplet in the file
    let W = 1920;
    root.querySelectorAll('note > time-modification').forEach(tm => {
      const a = +qt(tm, 'actual-notes'), n = +qt(tm, 'normal-notes'), td = TYPE[qt(tm.parentNode, 'type')] || 32;
      if (a > 0 && n > 0) W = lcm(W, Math.round(4 * td * a / gcd(td * a, n)));
    });
    if (W > 1920 * 1000) W = 1920;
    parts.forEach((part, pi) => {
      let div = 1, t = 0, mStart = 0, prevOnset = 0, barLen = null;
      const measures = [...part.querySelectorAll(':scope > measure')];
      // drop first-ending measures when a second ending follows (play the music once, the second time through)
      // first-ending block i..j is skipped when a second ending starts right after it
      const skip = new Set(), endStart = m => { const e = m.querySelector('barline > ending[type="start"]'); return e ? e.getAttribute('number') || '' : null; };
      for (let i = 0; i < measures.length; i++) {
        const num = endStart(measures[i]); if (num == null || !/^\s*1\s*$/.test(num)) continue;
        let j = i; while (j < measures.length - 1 && !measures[j].querySelector('barline > ending[type="stop"], barline > ending[type="discontinue"]')) j++;
        const nx = measures[j + 1] && endStart(measures[j + 1]);
        if (nx && /2/.test(nx)) for (let k = i; k <= j; k++) skip.add(k);
        i = j;
      }
      repeats += part === parts[0] ? part.querySelectorAll('repeat[direction="backward"]').length : 0;
      measures.forEach((m, mi) => {
        if (skip.has(mi)) return;
        mStart = t; let maxT = t;
        for (const el of m.children) {
          const n = el.nodeName;
          if (n === 'attributes') {
            const d = qt(el, 'divisions'); if (d) div = +d;
            if (pi === 0 && !ts && q(el, 'time > beats')) ts = [+qt(el, 'time > beats'), +qt(el, 'time > beat-type')];
            if (pi === 0 && mi === 0 && q(el, 'key > fifths')) { fifths = +qt(el, 'key > fifths'); minor = qt(el, 'key > mode') === 'minor'; }
          } else if (n === 'direction' && pi === 0 && !tempo) { const s = el.querySelector('sound[tempo]'); if (s) tempo = Math.round(+s.getAttribute('tempo')); }
          else if (n === 'sound' && pi === 0 && !tempo && el.getAttribute('tempo')) tempo = Math.round(+el.getAttribute('tempo'));
          else if (n === 'backup') { t -= Math.round(+qt(el, 'duration') * W / 4 / div); }
          else if (n === 'forward') { t += Math.round(+qt(el, 'duration') * W / 4 / div); maxT = Math.max(maxT, t); }
          else if (n === 'note') {
            if (q(el, 'grace') || q(el, 'cue')) continue;
            const tm = q(el, 'time-modification'), typ = qt(el, 'type'), chord = !!q(el, 'chord');
            const dur = tm && TYPE[typ] ? Math.round(W / TYPE[typ] * (2 - 1 / 2 ** el.querySelectorAll(':scope > dot').length) * +qt(tm, 'normal-notes') / +qt(tm, 'actual-notes'))
              : Math.round((+qt(el, 'duration') || 0) * W / 4 / div);
            const onset = chord ? prevOnset : t;
            if (!chord) { prevOnset = t; t += dur; maxT = Math.max(maxT, t); }
            if (q(el, 'rest') || !q(el, 'pitch')) continue;
            const step = LET.indexOf(qt(el, 'pitch > step')), alter = Math.round(+(qt(el, 'pitch > alter') || 0)), oct = +qt(el, 'pitch > octave');
            const staff = +(qt(el, 'staff') || 1), voice = (qt(el, 'voice') || '1') + '/' + pi;
            const ties = [...el.querySelectorAll(':scope > tie')].map(x => x.getAttribute('type')), tie = ties.includes('start'), tieStop = ties.includes('stop');
            const fing = qt(el, 'notations technical fingering');
            const hand = parts.length > 1 ? (pi === 0 ? 'R' : 'L') : (staff === 1 ? 'R' : 'L');
            notes.push({ t: onset, d: dur, midi: 12 * (oct + 1) + SEMI[step] + alter, step, alter, oct, hand, voice, tie, tieStop, fing: fing && /^[1-5]$/.test(fing) ? +fing : null });
          }
        }
        const len = maxT - mStart;
        if (pi === 0 && mi === 0 && ts && len > 0 && len < W * ts[0] / ts[1]) pickup = len;
        t = maxT;
      });
    });
    if (!notes.length) throw new Error('No notes found in this file.');
    // one-staff, one-part music: everything is right hand
    return { title, notes, ts: ts || [4, 4], fifths, minor, tempo: tempo || 90, pickup, repeats, W, kind: 'MusicXML' };
  }

  // ================= notes -> Tonleiter piece (ABC voices per hand) =================
  function toPiece(sc, opt = {}) {
    const W = sc.W || 1920;
    let notes = sc.notes.map(n => Object.assign({}, n));
    if (opt.swap) notes.forEach(n => n.hand = n.hand === 'R' ? 'L' : 'R');
    // merge tied notes
    notes.sort((a, b) => a.hand.localeCompare(b.hand) || a.midi - b.midi || a.t - b.t);
    const merged = [];
    for (const n of notes) { const p = merged[merged.length - 1]; if (p && p.tie && n.tieStop !== false && p.hand === n.hand && p.midi === n.midi && p.t + p.d === n.t) { p.d += n.d; p.tie = n.tie; continue; } merged.push(n); }
    notes = merged.filter(n => n.d > 0);
    const t0 = Math.min(...notes.map(n => n.t)); if (opt.trimStart !== false && t0 > 0 && sc.kind === 'MIDI') { const shift = Math.floor(t0 / (W * sc.ts[0] / sc.ts[1])) * (W * sc.ts[0] / sc.ts[1]); notes.forEach(n => n.t -= shift); }
    const barLen = Math.round(W * sc.ts[0] / sc.ts[1]), pickup = opt.pickup != null ? opt.pickup : sc.pickup || 0;
    const end = Math.max(...notes.map(n => n.t + n.d));
    const bars = []; let bs = 0;
    if (pickup) { bars.push([0, pickup]); bs = pickup; }
    while (bs < end) { bars.push([bs, bs + barLen]); bs += barLen; }
    // unit length: largest power-of-two note that measures every non-triplet value
    const vals = []; notes.forEach(n => vals.push(n.t, n.d)); bars.forEach(b => vals.push(b[0], b[1]));
    const plain = vals.filter(v => v % (W / 128) === 0);   // values that need no tuplet
    let unit = W / 8; while (unit > W / 128 && plain.some(v => v % unit)) unit /= 2;
    const L = '1/' + (W / unit);
    const fifths = sc.fifths || 0, K = (sc.minor ? MIN_BY_FIFTHS : MAJ_BY_FIFTHS)[fifths] || 'C', kalt = keyAlts(fifths);
    const voices = [];
    for (const hand of ['R', 'L']) {
      const hn = notes.filter(n => n.hand === hand); if (!hn.length) continue;
      const groups = new Map();
      for (const n of hn.slice().sort((a, b) => a.t - b.t || b.midi - a.midi)) { const k = n.t + ':' + n.d; if (!groups.has(k)) groups.set(k, []); if (!groups.get(k).some(x => x.midi === n.midi)) groups.get(k).push(n); }
      const glist = [...groups.values()].sort((a, b) => a[0].t - b[0].t || Math.max(...b.map(x => x.midi)) - Math.max(...a.map(x => x.midi)));
      const layers = [], MAXL = sc.kind === 'MIDI' ? 2 : 3;
      for (const g of glist) {
        const on = g[0].t, free = layers.filter(l => l.end <= on);
        let pick = free.find(l => l.voice === g[0].voice) || free[0];
        if (!pick && layers.length >= MAXL) { // too many overlapping notes: shorten the one that ends soonest
          pick = layers.reduce((a, b) => a.end <= b.end ? a : b);
          const last = pick.ev[pick.ev.length - 1], st = last[0].t;
          if (st < on) last.forEach(n => n.d = on - st);
          else { const d = Math.min(last[0].d, g[0].d); last.forEach(n => n.d = d); g.forEach(n => { if (!last.some(x => x.midi === n.midi)) last.push(Object.assign({}, n, { d })); }); pick.end = st + d; continue; }
        }
        if (!pick) { pick = { end: 0, ev: [], voice: g[0].voice }; layers.push(pick); }
        pick.ev.push(g); pick.end = on + g[0].d; pick.voice = g[0].voice;
      }
      const low = hn.reduce((a, n) => a + n.midi, 0) / hn.length < 60;
      const clef = hand === 'R' ? (low ? 'bass' : 'treble') : (low ? 'bass' : 'treble');
      const sounding = layers.map(l => l.ev.map(g => [g[0].t, g[0].t + g[0].d]));
      layers.forEach((l, li) => {
        const others = sounding.filter((_, j) => j !== li).flat();
        const v = { h: hand, clef, m: renderLayer(l.ev, bars, unit, kalt, li, others, W) };
        if (li > 0) { v.staffWith = 1; v.stem = 'down'; } else if (layers.length > 1) v.stem = 'up';
        voices.push(v);
      });
    }
    if (!voices.length) throw new Error('No notes to play.');
    const M = sc.ts[0] + '/' + sc.ts[1];
    const qpm = Math.max(30, Math.min(200, Math.round(opt.tempo || sc.tempo || 90)));
    return { title: opt.title || sc.title || 'Imported piece', by: opt.by || 'Imported sheet', src: 'Your own copy (' + sc.kind + '), stored only on this device', M, L, tempo: qpm, K, voices, bars: bars.length - (pickup ? 1 : 0) };
  }

  function legal(maxu) { const out = new Set(); for (let k = 1; k <= maxu * 2; k *= 2) { out.add(k); out.add(k * 3 / 2); } return [...out].filter(x => Number.isInteger(x) && x <= maxu).sort((a, b) => a - b); }
  const split = (u, lg) => { const parts = []; while (u > 0) { const b = Math.max(...lg.filter(x => x <= u)); parts.push(b); u -= b; } return parts; };
  // split a written length (may be 1/2, 1/4, 1/8 of a unit) into plain or dotted values
  const splitFrac = (w, lg) => {
    const w8 = Math.round(w * 8); if (w8 <= 0 || Math.abs(w * 8 - w8) > 1e-6) return null;
    const l8 = [1, 2, 3, 4, 6].concat(lg.map(x => x * 8)).filter((x, i, a) => a.indexOf(x) === i);
    return split(w8, l8).map(x => x / 8);
  };
  const flen = u => { if (u === 1) return ''; if (Number.isInteger(u)) return String(u); for (const q of [2, 4, 8, 3, 6]) { const p = u * q; if (Math.abs(p - Math.round(p)) < 1e-6) return Math.round(p) + '/' + q; } return String(Math.max(1, Math.round(u))); };
  const isInt = x => Math.abs(x - Math.round(x)) < 1e-6;
  // cont = note tied over from the previous bar: its accidental is written but does not carry on through the bar
  function tok(n, state, kalt, cont) {
    const Lt = LET[n.step], key = Lt + n.oct, cur = key in state ? state[key] : (kalt[Lt] || 0);
    let acc = ''; if (n.alter !== cur) { acc = { 2: '^^', 1: '^', 0: '=', '-1': '_', '-2': '__' }[n.alter]; if (!cont) state[key] = n.alter; }
    return acc + (n.oct >= 5 ? Lt.toLowerCase() + "'".repeat(n.oct - 5) : Lt + ','.repeat(4 - n.oct));
  }
  const noteStr = (pts, len, tie, pre) => (pre || '') + (pts.length === 1 ? pts[0] + flen(len) + (tie ? '-' : '') : '[' + pts.map(x => x + (tie ? '-' : '')).join('') + ']' + flen(len));
  // one group of tuplet tokens whose lengths add up to whole units
  // g = shortest length abcjs can write (a 64th note), in units
  function tuplet(grp, unit, lg, g) {
    const den = x => { let q = unit / gcd(Math.round(x.d), unit); while (q % 2 === 0) q /= 2; return q; };
    const p = grp.map(den).reduce(lcm, 1), out = [];
    if (p > 1 && p <= 9) {
      let q = 1; while (q * 2 < p) q *= 2;
      let pieces = [];
      for (const x of grp) { const pw = splitFrac(x.d / unit * p / q, lg); if (!pw || pw.some(l => l < g - 1e-9)) { pieces = null; break; } pieces.push(pw); }
      if (pieces) {
        // abcjs times (p:q:r with r = p as if all notes were as long as the first: then split the longest note in two
        const flat = pieces.flat();
        if (flat.length === p && flat.some(l => Math.abs(l - flat[0]) > 1e-9)) {
          let bi = 0; pieces.forEach((pw, i) => { if (Math.max(...pw) > Math.max(...pieces[bi])) bi = i; });
          const pw = pieces[bi], j = pw.indexOf(Math.max(...pw)), half = pw[j] / 2, h = splitFrac(half, lg);
          if (h && half >= g - 1e-9) pw.splice(j, 1, ...h, ...h);
        }
        grp.forEach((x, k) => pieces[k].forEach((len, i) => out.push(x.pts ? noteStr(x.pts, len, i < pieces[k].length - 1 || x.tieOut, i ? '' : x.pre) : 'z' + flen(len))));
        return '(' + p + ':' + q + ':' + out.length + ' ' + out.join(' ');
      }
    }
    // tuplets abcjs can't write (11-, 13-tuplets …): nearest eighth of a unit
    const tot = Math.round(grp.reduce((a, x) => a + x.d, 0) / unit), bnd = [0]; let c = 0;
    grp.forEach(x => { c += x.d / unit; bnd.push(Math.round(c / g) * g); }); bnd[bnd.length - 1] = tot;
    for (let i = 1; i < bnd.length; i++) if (bnd[i] < bnd[i - 1] + g) bnd[i] = bnd[i - 1] + g;
    for (let i = bnd.length - 2; i > 0; i--) if (bnd[i] > bnd[i + 1] - g) bnd[i] = bnd[i + 1] - g;
    grp.forEach((x, i) => { const pw = splitFrac(bnd[i + 1] - bnd[i], lg) || [Math.max(g, bnd[i + 1] - bnd[i])]; pw.forEach((len, j) => out.push(x.pts ? noteStr(x.pts, len, j < pw.length - 1 || x.tieOut, j ? '' : x.pre) : (x.rest || 'z') + flen(len))); });
    return out.join(' ');
  }
  function renderLayer(ev, bars, unit, kalt, li, others, W) {
    const out = [], g64 = Math.max(1 / 8, W / 64 / unit);
    ev = ev.slice().sort((a, b) => a[0].t - b[0].t);
    let ei = 0;
    for (const [bs, be] of bars) {
      const state = {}, lg = legal(Math.max(1, Math.round((be - bs) / unit)));
      let t = bs; const segs = [];
      while (ei < ev.length && ev[ei][0].t < be) {
        const g = ev[ei], gs = g[0].t, ge = gs + g[0].d;
        if (gs > t) segs.push([t, gs, null, false]);
        segs.push([Math.max(gs, bs), Math.min(ge, be), g, gs < bs]);
        t = Math.min(ge, be);
        if (ge > be) break;
        ei++;
      }
      if (t < be) segs.push([t, be, null, false]);
      const toks = []; let acc = 0;   // acc: length of the tuplet group still open
      const push = x => { toks.push(x); if (x.trip) { acc += x.d / unit; if (isInt(acc)) acc = 0; } else acc = 0; };
      segs.forEach(([s, e, g, cont], si) => {
        const d = e - s, u = d / unit;
        if (!g) {
          const rest = li === 0 && !others.some(([a, b]) => a < e && b > s) ? 'z' : 'x';
          if (isInt(u)) { split(Math.round(u), lg).forEach(p => push({ s: rest + flen(p) })); return; }
          // part of the rest belongs to a tuplet: pick a multiple of the neighbouring tuplet note
          const after = acc > 1e-9, nb = after ? toks[toks.length - 1] : (segs[si + 1] && { d: segs[si + 1][1] - segs[si + 1][0] });
          let r = (u - Math.floor(u)) * unit;
          if (nb) for (let m = 1; m * nb.d <= d + 1e-6; m++) { const rr = m * nb.d; if (isInt((d - rr) / unit) && (!after || isInt(acc + rr / unit))) { r = rr; break; } }
          const whole = Math.round((d - r) / unit);
          if (after) { push({ trip: true, rest, d: r }); if (whole) split(whole, lg).forEach(p => push({ s: rest + flen(p) })); }
          else { if (whole) split(whole, lg).forEach(p => push({ s: rest + flen(p) })); push({ trip: true, rest, d: r }); }
          return;
        }
        const tieOut = g[0].t + g[0].d > e, chord = g.slice().sort((a, b) => a.midi - b.midi);
        const pts = chord.map(n => tok(n, state, kalt, cont));
        const pre = !cont && chord.length === 1 && chord[0].fing ? '!' + chord[0].fing + '!' : '';
        const wholeParts = (n, first, tieEnd) => { const parts = split(n, lg); parts.forEach((p, i) => push({ s: noteStr(pts, p, i < parts.length - 1 || tieEnd, first && !i ? pre : '') })); };
        if (!isInt(u) || acc > 1e-9) {
          // a long note that only partly belongs to a tuplet: whole units outside, the rest inside (tied)
          const after = acc > 1e-9, nb = after ? toks[toks.length - 1] : (segs[si + 1] && segs[si + 1][2] && { d: segs[si + 1][1] - segs[si + 1][0] });
          if (nb && !isInt(u)) for (let m = 1; m * nb.d < d - 1e-6; m++) {
            const r = m * nb.d, whole = (d - r) / unit;
            if (!isInt(whole) || (after && !isInt(acc + r / unit))) continue;
            if (after) { push({ trip: true, pts, d: r, pre, tieOut: true }); wholeParts(Math.round(whole), false, tieOut); }
            else { wholeParts(Math.round(whole), true, true); push({ trip: true, pts, d: r, pre: '', tieOut }); }
            return;
          }
          push({ trip: true, pts, d, pre, tieOut }); return;
        }
        const parts = split(Math.round(u), lg);
        parts.forEach((p, i) => push({ s: noteStr(pts, p, i < parts.length - 1 || tieOut, i ? '' : pre) }));
      });
      const txt = []; let k = 0;
      while (k < toks.length) {
        if (!toks[k].trip) { txt.push(toks[k].s); k++; continue; }
        const grp = []; let tot = 0;
        while (k < toks.length && toks[k].trip) { grp.push(toks[k]); tot += toks[k].d / unit; k++; if (isInt(tot)) break; }
        txt.push(tuplet(grp, unit, lg, g64));
      }
      out.push(txt.join(' '));
    }
    return out.join(' | ') + ' |]';
  }

  async function readFile(file) {
    const name = (file.name || '').toLowerCase();
    let sc;
    if (/\.(mid|midi)$/.test(name)) sc = parseMidi(new Uint8Array(await file.arrayBuffer()));
    else if (/\.mxl$/.test(name)) sc = parseMusicXML(await unzipMxl(await file.arrayBuffer()));
    else if (/\.(xml|musicxml)$/.test(name)) sc = parseMusicXML(await file.text());
    else throw new Error('Please choose a MIDI (.mid) or MusicXML (.musicxml, .xml, .mxl) file. PDFs and photos can\'t be read here — send them to Claude for a guide-mode breakdown instead.');
    if (!sc.title || /^(music21 fragment|untitled( score)?|title|score|piano)$/i.test(sc.title.trim())) sc.title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    return sc;
  }
  T.importer = { readFile, toPiece, parseMidi, parseMusicXML, unzipMxl, speller };
})(typeof window !== 'undefined' ? window : globalThis);
