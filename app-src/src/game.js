/* Tonleiter — Scale Climb: scales, pentascales, arpeggios, inversions, chord progressions and chromatic as a climbing game */
(function () {
  'use strict';
  const T = window.Tonleiter, S = T.S, I = T.Input, $ = T.$, $$ = T.$$, esc = T.esc;
  const LET = 'CDEFGAB', LPC = [0, 2, 4, 5, 7, 9, 11];

  // ---------- keys & fingerings ----------
  const C_TYPE = { r: [1, 2, 3, 1, 2, 3, 4, 5], l: [5, 4, 3, 2, 1, 3, 2, 1] };
  const FLATK = { l: [3, 2, 1, 4, 3, 2, 1, 3] };
  const MAJ = {
    C: C_TYPE, G: C_TYPE, D: C_TYPE, A: C_TYPE, E: C_TYPE,
    B: { r: [1, 2, 3, 1, 2, 3, 4, 5], l: [4, 3, 2, 1, 4, 3, 2, 1], one: true },
    F: { r: [1, 2, 3, 4, 1, 2, 3, 4], l: [5, 4, 3, 2, 1, 3, 2, 1] },
    Bb: { r: [4, 1, 2, 3, 1, 2, 3, 4], l: FLATK.l }, Eb: { r: [3, 1, 2, 3, 4, 1, 2, 3], l: FLATK.l },
    Ab: { r: [3, 4, 1, 2, 3, 1, 2, 3], l: FLATK.l }, Db: { r: [2, 3, 1, 2, 3, 4, 1, 2], l: FLATK.l }
  };
  const MIN = { A: C_TYPE, E: C_TYPE, D: C_TYPE, G: C_TYPE, C: C_TYPE, B: { r: [1, 2, 3, 1, 2, 3, 4, 5], l: [4, 3, 2, 1, 4, 3, 2, 1], one: true } };
  // circle of fifths order (major, relative minor)
  const CIRCLE = [['C', 'A'], ['G', 'E'], ['D', 'B'], ['A', 'F#'], ['E', 'C#'], ['B', 'G#'], ['F#', 'D#'], ['Db', 'Bb'], ['Ab', 'F'], ['Eb', 'C'], ['Bb', 'G'], ['F', 'D']];
  const pretty = k => k.replace('b', '♭').replace('#', '♯');
  const pcOf = k => (LPC[LET.indexOf(k[0])] + (k[1] === '#' ? 1 : k[1] === 'b' ? -1 : 0) + 12) % 12;
  function tok(li, oct, acc) { const L = LET[((li % 7) + 7) % 7], o = oct + Math.floor(li / 7); return (acc || '') + (o >= 5 ? L.toLowerCase() + "'".repeat(o - 5) : L + ','.repeat(4 - o)); }
  // raised 7th for harmonic minor: natural sign if the key signature flattens that letter
  const FLATS = 'BEADGCF', SHARPS = 'FCGDAEB';
  const MINOR_ACC = { A: 0, E: 1, B: 2, 'F#': 3, 'C#': 4, 'G#': 5, 'D#': 6, D: -1, G: -2, C: -3, F: -4, Bb: -5 };
  function raise7(tonic) { const L = LET[(LET.indexOf(tonic[0]) + 6) % 7], n = MINOR_ACC[tonic] || 0; return n < 0 && FLATS.slice(0, -n).includes(L) ? '=' : '^'; }

  // ---------- route generator ----------
  // route: {id, type, key, qual, hands, oct, title, unit (whole-note length per step), piece, fing:[[{h, f}]]}
  const TYPES = { penta: 'Pentascale', scale: 'Scale', arp: 'Arpeggio', inv: 'Inversions', prog: 'I–IV–V7–I', chrom: 'Chromatic' };
  const QUAL = { maj: 'major', nat: 'natural minor', harm: 'harmonic minor', min: 'minor' };
  function startOct(k, octs) { const pc = pcOf(k); return octs === 2 ? (pc >= 5 ? 3 : 4) : (pc >= 9 ? 3 : 4); }
  function makeRoute(type, key, qual, hands, oct) {
    const minor = qual !== 'maj';
    const K = minor ? key + 'm' : key;
    const t = LET.indexOf(key[0]);
    const R = [], Lh = [], fing = [];
    const ro = type === 'chrom' ? 4 : startOct(key, oct);
    const lo = type === 'inv' && pcOf(key) >= 5 ? ro - 2 : ro - 1;
    const add = (r, l, fr, fl) => { if (hands !== 'L') R.push(r); if (hands !== 'R') Lh.push(l); const st = []; if (hands !== 'L') (Array.isArray(fr) ? fr : [fr]).forEach(f => st.push({ h: 'R', f })); if (hands !== 'R') (Array.isArray(fl) ? fl : [fl]).forEach(f => st.push({ h: 'L', f })); fing.push(st); };
    let unit = 1 / 8, title;
    if (type === 'penta') {
      const seq = [0, 1, 2, 3, 4, 3, 2, 1, 0], fr = [1, 2, 3, 4, 5, 4, 3, 2, 1], fl = [5, 4, 3, 2, 1, 2, 3, 4, 5];
      seq.forEach((i, k) => add(tok(t + i, ro), tok(t + i, lo), fr[k], fl[k]));
      title = `${pretty(key)} ${minor ? 'minor' : 'major'} pentascale`;
    } else if (type === 'scale') {
      const tab = (minor ? MIN : MAJ)[key];
      const n = 7 * oct, upR = oct === 2 ? tab.r.slice(0, 7).concat(tab.r.slice(0, 7), [tab.r[7]]) : tab.r, upL = oct === 2 ? tab.l.concat(tab.l.slice(1)) : tab.l;
      const idx = []; for (let i = 0; i <= n; i++) idx.push(i); const down = idx.slice(0, -1).reverse();
      const acc = i => qual === 'harm' && i % 7 === 6 ? raise7(key) : '';
      idx.forEach((i, k) => add(tok(t + i, ro, acc(i)), tok(t + i, lo, acc(i)), upR[k], upL[k]));
      down.forEach((i, k) => add(tok(t + i, ro, acc(i)), tok(t + i, lo, acc(i)), upR[n - 1 - k], upL[n - 1 - k]));
      title = `${pretty(key)} ${QUAL[qual]}${oct === 2 ? ', 2 octaves' : ''}`;
    } else if (type === 'arp') {
      const up = [0, 2, 4, 7, 9, 11, 14], fr = [1, 2, 3, 1, 2, 3, 5], fl = [5, 4, 2, 1, 4, 2, 1];
      up.forEach((i, k) => add(tok(t + i, ro), tok(t + i, lo), fr[k], fl[k]));
      [11, 9, 7, 4, 2, 0].forEach((i, k) => add(tok(t + i, ro), tok(t + i, lo), fr[5 - k], fl[5 - k]));
      title = `${pretty(key)} ${minor ? 'minor' : 'major'} arpeggio, 2 octaves`;
    } else if (type === 'inv') {
      unit = 1 / 4;
      const shapes = [[0, 2, 4], [2, 4, 7], [4, 7, 9], [7, 9, 11], [4, 7, 9], [2, 4, 7], [0, 2, 4]];
      const fr = [[1, 3, 5], [1, 2, 5], [1, 3, 5], [1, 3, 5], [1, 3, 5], [1, 2, 5], [1, 3, 5]], fl = [[5, 3, 1], [5, 3, 1], [5, 2, 1], [5, 3, 1], [5, 2, 1], [5, 3, 1], [5, 3, 1]];
      shapes.forEach((sh, k) => add('[' + sh.map(i => tok(t + i, ro)).join('') + ']', '[' + sh.map(i => tok(t + i, lo)).join('') + ']', fr[k], fl[k]));
      title = `${pretty(key)} ${minor ? 'minor' : 'major'} triad inversions`;
    } else if (type === 'prog') {
      unit = 1 / 4;
      const lead = minor ? raise7(key) : '';
      // close voicings near the tonic: I (1 3 5), IV (1 4 6), V7 (7 4 5), I
      const ch = [[[0, ''], [2, ''], [4, '']], [[0, ''], [3, ''], [5, '']], [[-1, lead], [3, ''], [4, '']], [[0, ''], [2, ''], [4, '']]];
      const bass = [0, 3, 4, 0];
      ch.forEach((c, k) => add('[' + c.map(([i, a]) => tok(t + i, ro, a)).join('') + ']', tok(t + bass[k], ro - 1), [[1, 3, 5], [1, 3, 5], [1, 4, 5], [1, 3, 5]][k], [5, 2, 1, 5][k]));
      title = `${pretty(key)} ${minor ? 'minor' : 'major'}: I–IV–V7–I`;
      hands = hands === 'R' ? 'B' : hands; // chords always with the bass
    } else if (type === 'chrom') {
      const up = [], pcs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      const fr = [1, 3, 1, 3, 1, 2, 3, 1, 3, 1, 3, 1, 2], fl = [1, 3, 1, 3, 2, 1, 3, 1, 3, 1, 3, 2, 1];
      const nm = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B', 'c'];
      const nmL = ['C,', '^C,', 'D,', '^D,', 'E,', 'F,', '^F,', 'G,', '^G,', 'A,', '^A,', 'B,', 'C'];
      pcs.forEach((p, k) => add(nm[k], nmL[k], fr[k], fl[k]));
      const dn = ['=B', '_B', '=A', '_A', '=G', '_G', '=F', '=E', '_E', '=D', '_D', '=C'], dnL = ['=B,', '_B,', '=A,', '_A,', '=G,', '_G,', '=F,', '=E,', '_E,', '=D,', '_D,', '=C,'];
      const frd = [1, 3, 1, 3, 1, 3, 2, 1, 3, 1, 3, 1], fld = [2, 3, 1, 3, 1, 3, 1, 2, 3, 1, 3, 1];
      dn.forEach((n, k) => add(n, dnL[k], frd[k], fld[k]));
      title = 'Chromatic scale from C'; key = 'C';
    }
    // write the music: eighths (or quarters for chords), 4/4 with bar lines, fingering on single notes
    const per = unit === 1 / 8 ? 8 : 4, dur = unit === 1 / 8 ? '' : '';
    const body = (arr, h) => {
      let out = '', c = 0;
      arr.forEach((x, k) => {
        const f = fing[k].filter(z => z.h === h);
        const deco = !x.startsWith('[') && f.length === 1 && S.climbHints !== false ? '!' + f[0].f + '!' : '';
        out += deco + x + dur + (unit === 1 / 8 && c % 2 === 0 ? '' : ' '); c++;
        if (c % per === 0 && k < arr.length - 1) out += '| ';
      });
      let rest = (per - c % per) % per; for (const z of [4, 2, 1]) while (rest >= z && (c % z === 0)) { out += 'z' + (z > 1 ? z : '') + ' '; c += z; rest -= z; }
      while (rest > 0) { out += 'z '; c++; rest--; }
      return out.trim() + ' |]';
    };
    const voices = [];
    if (R.length) voices.push({ h: 'R', clef: 'treble', m: body(R, 'R') });
    if (Lh.length) voices.push({ h: 'L', clef: 'bass', m: body(Lh, 'L') });
    const id = [type, key, qual, hands, oct].join('-');
    const piece = { title, by: 'Scale Climb', src: 'Technique', M: '4/4', L: unit === 1 / 8 ? '1/8' : '1/4', tempo: 80, K: type === 'chrom' ? 'C' : K, voices };
    return { id, type, key, qual, hands, oct, title: title + (hands === 'B' ? ', hands together' : hands === 'L' ? ', left hand' : hands === 'R' ? ', right hand' : ''), unit, piece, fing };
  }

  // ---------- catalogue + unlocks (tied to the tower) ----------
  function catalogue() {
    const list = [];
    const open = n => S.settings.allClimbs || T.floorOpen(n);
    const add = (type, key, qual, hands, oct, floor) => list.push({ type, key, qual, hands, oct, floor, open: open(floor) });
    // pentascales: C & G from the start, all 12 majors at Floor 12, minors at Floor 25
    for (const [maj, min] of CIRCLE) {
      for (const h of ['R', 'L', 'B']) {
        add('penta', maj, 'maj', h, 1, ['C', 'G'].includes(maj) ? (h === 'B' ? 6 : 1) : 12);
        if (['A', 'E', 'D', 'B', 'G', 'C', 'F'].includes(min)) add('penta', min, 'min', h, 1, 25);
      }
    }
    const scaleFloor = { C: 22, G: 23, D: 27, F: 27, A: 28, E: 28, Bb: 28, Eb: 28, B: 40, Ab: 40, Db: 40 };
    for (const k of Object.keys(MAJ)) for (const h of ['R', 'L', 'B']) { add('scale', k, 'maj', h, 1, h === 'B' ? Math.max(29, scaleFloor[k]) : scaleFloor[k]); if (!MAJ[k].one) add('scale', k, 'maj', h, 2, 40); }
    const minFloor = { A: 25, E: 28, D: 28, G: 28, C: 40, B: 40 };
    for (const k of Object.keys(MIN)) for (const q of ['nat', 'harm']) for (const h of ['R', 'L', 'B']) { add('scale', k, q, h, 1, h === 'B' ? Math.max(29, minFloor[k]) : minFloor[k]); if (!MIN[k].one) add('scale', k, q, h, 2, 40); }
    for (const k of ['C', 'G', 'F', 'D', 'A', 'E']) for (const h of ['R', 'L']) add('arp', k, 'maj', h, 2, 36);
    for (const k of ['A', 'E', 'D']) for (const h of ['R', 'L']) add('arp', k, 'min', h, 2, 36);
    for (const k of ['C', 'G', 'F', 'D']) for (const h of ['R', 'L']) add('inv', k, 'maj', h, 1, 35);
    for (const k of ['A', 'D', 'E']) for (const h of ['R', 'L']) add('inv', k, 'min', h, 1, 35);
    add('prog', 'C', 'maj', 'B', 1, 21);
    for (const k of ['G', 'F', 'D']) add('prog', k, 'maj', 'B', 1, 41);
    for (const k of ['A', 'E', 'D']) add('prog', k, 'min', 'B', 1, 41);
    for (const h of ['R', 'L']) add('chrom', 'C', 'maj', h, 1, 30);
    list.forEach(r => { r.id = [r.type, r.key, r.qual, r.hands, r.oct].join('-'); });
    return list;
  }
  const C = () => S.climb || (S.climb = { best: {}, daily: {}, badges: [], last: null, bpm: {} });
  const MEDAL = ['', 'bronze', 'silver', 'gold'];
  const medalOf = id => (C().best[id] || {}).medal || 0;
  function keyMedal(key, minor) { let m = 0; for (const [id, b] of Object.entries(C().best)) { const p = id.split('-'); if (p[1] === key && (minor ? p[2] !== 'maj' : p[2] === 'maj')) m = Math.max(m, b.medal || 0); } return m; }
  function seedPick(arr, seed) { let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return arr[Math.abs(h) % arr.length]; }
  T.dailyRoute = () => { const open = catalogue().filter(r => r.open && r.hands !== 'B' || (r.open && r.type === 'prog')); const r = seedPick(open.length ? open : catalogue().slice(0, 1), T.today()); return makeRoute(r.type, r.key, r.qual, r.hands, r.oct); };

  // ---------- badges ----------
  const BADGES = [
    ['first', 'First summit', 'Finish any climb'], ['clean', 'Clean climb', 'No mistakes in a scale'], ['combo', 'Combo ×5', 'Reach the top multiplier'],
    ['gold', 'Gold medal', 'Earn any gold'], ['tempo100', 'Tempo 100', 'Pass a tempo climb at 100 bpm'], ['both', 'Two hands', 'Finish a hands-together climb'],
    ['circle', 'Around the circle', 'A medal in 6 different major keys'], ['minor', 'Into the dark', 'Finish a harmonic minor scale'], ['chrom', 'Every key', 'Finish the chromatic scale'], ['daily7', 'Seven dailies', 'Finish 7 daily climbs']
  ];
  function award(id) { const c = C(); if (c.badges.includes(id)) return; c.badges.push(id); const b = BADGES.find(x => x[0] === id); T.toast('Badge: ' + b[1]); }

  // ---------- view ----------
  let sel = null;
  T.climbSummary = () => { const b = Object.values(C().best), m = b.filter(x => x.medal).length, g = b.filter(x => x.medal >= 3).length; return m ? m + ' medal' + (m > 1 ? 's' : '') + (g ? ' · ' + g + ' gold' : '') : null; };
  T.climbBest = () => C().best;
  T.climbView = el => {
    const c = C(), cat = catalogue();
    if (!sel) sel = c.last || { type: 'penta', key: 'C', qual: 'maj', hands: 'R', oct: 1, mode: 'climb', hints: true };
    const daily = T.dailyRoute(), dailyDone = c.daily[T.today()];
    el.innerHTML = `
    <div class="climbpage">
      <aside class="side">
        <section class="card daily ${dailyDone ? 'done' : ''}"><small class="eyebrow">Daily climb · double XP</small><h2>${esc(daily.title)}</h2><p class="muted">${dailyDone ? 'Done today — come back tomorrow for a new key.' : 'A new key every day. Keeps your streak alive.'}</p><button class="btn primary" id="gdaily">${dailyDone ? 'Climb it again' : 'Start daily climb'}</button></section>
        <section class="card"><h2>Key collection</h2><p class="muted small">Outer ring: major keys · inner ring: minor. Colour = your best medal in that key. Tap a key.</p><div class="wheel" id="gwheel"></div>
          <div class="legend"><span class="m3">gold</span><span class="m2">silver</span><span class="m1">bronze</span><span class="m0">not yet</span></div></section>
        <section class="card"><h2>Badges <small>${c.badges.length}/${BADGES.length}</small></h2><div class="badges">${BADGES.map(([id, n, d]) => `<div class="badge ${c.badges.includes(id) ? 'on' : ''}" title="${esc(d)}"><svg viewBox="0 0 40 40"><path d="M20 3l4.5 9.8 10.7 1.2-8 7.3 2.3 10.5L20 26.5l-9.5 5.3 2.3-10.5-8-7.3 10.7-1.2z"/></svg><b>${esc(n)}</b><small>${esc(d)}</small></div>`).join('')}</div></section>
      </aside>
      <section class="gamecol">
        <div class="card picker">
          <div class="seg" id="gtype">${Object.entries(TYPES).map(([k, v]) => `<button data-v="${k}" class="${sel.type === k ? 'on' : ''}">${v}</button>`).join('')}</div>
          <div class="keys" id="gkeys"></div>
          <div class="row wrap">
            <div class="seg" id="gqual"></div><div class="seg" id="ghands"></div><div class="seg" id="goct"></div>
            <div class="seg" id="gmode"><button data-v="climb" class="${sel.mode === 'climb' ? 'on' : ''}">Climb (your speed)</button><button data-v="tempo" class="${sel.mode === 'tempo' ? 'on' : ''}">Tempo (metronome)</button></div>
            <label class="fld chk"><input type="checkbox" id="ghints" ${sel.hints ? 'checked' : ''}> Finger numbers</label>
          </div>
        </div>
        <div class="card game" id="game"></div>
      </section>
    </div>`;
    const wheel = () => {
      const R1 = 118, R2 = 80, R3 = 44, cx = 130, cy = 130; let h = '';
      const arc = (r0, r1, a0, a1) => { const p = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)]; const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0); return `M${x0},${y0} A${r1},${r1} 0 0 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 0 0 ${x3},${y3}Z`; };
      CIRCLE.forEach(([M, m], i) => {
        const a0 = (i - 0.5) * Math.PI / 6 + 0.02, a1 = (i + 0.5) * Math.PI / 6 - 0.02, am = i * Math.PI / 6;
        const majOpen = cat.some(r => r.key === M && r.qual === 'maj' && r.open), minOpen = cat.some(r => r.key === m && r.qual !== 'maj' && r.open);
        const km = keyMedal(M, false), kn = keyMedal(m, true);
        h += `<path d="${arc(R2, R1, a0, a1)}" class="seg m${km} ${majOpen ? '' : 'lk'} ${sel.key === M && sel.qual === 'maj' ? 'sel' : ''}" data-k="${M}" data-q="maj"/>`;
        h += `<text x="${cx + (R1 + R2) / 2 * Math.sin(am)}" y="${cy - (R1 + R2) / 2 * Math.cos(am) + 5}" class="wt">${pretty(M)}</text>`;
        h += `<path d="${arc(R3, R2 - 3, a0, a1)}" class="seg m${kn} ${minOpen ? '' : 'lk'} ${sel.key === m && sel.qual !== 'maj' ? 'sel' : ''}" data-k="${m}" data-q="min"/>`;
        h += `<text x="${cx + (R2 + R3) / 2 * Math.sin(am)}" y="${cy - (R2 + R3) / 2 * Math.cos(am) + 4}" class="wt sm">${pretty(m)}m</text>`;
      });
      $('#gwheel').innerHTML = `<svg viewBox="0 0 260 260">${h}<circle cx="130" cy="130" r="38" class="hub"/><text x="130" y="126" class="wt hubt">circle of</text><text x="130" y="141" class="wt hubt">fifths</text></svg>`;
      $$('#gwheel path.seg').forEach(p => p.onclick = () => { const k = p.dataset.k, q = p.dataset.q; sel.key = k; sel.qual = q === 'maj' ? 'maj' : (sel.qual === 'maj' ? (sel.type === 'scale' ? 'harm' : 'min') : sel.qual); if (sel.type !== 'scale' && sel.qual !== 'maj') sel.qual = 'min'; refresh(); });
    };
    const matches = () => cat.filter(r => r.type === sel.type);
    const refresh = () => {
      const pool = matches();
      if (!pool.length) return;
      const keysHere = [...new Set(pool.map(r => r.key + '|' + (r.qual === 'maj' ? 'maj' : 'min')))];
      const want = sel.key + '|' + (sel.qual === 'maj' ? 'maj' : 'min');
      if (!keysHere.includes(want)) { const first = pool.find(r => r.open) || pool[0]; Object.assign(sel, { key: first.key, qual: first.qual, hands: first.hands, oct: first.oct }); }
      if (sel.type === 'scale' && sel.qual === 'min') sel.qual = 'harm';
      if (sel.type !== 'scale' && (sel.qual === 'nat' || sel.qual === 'harm')) sel.qual = 'min';
      $('#gkeys').innerHTML = [...new Set(pool.map(r => r.key + '|' + (r.qual === 'maj' ? 'maj' : 'min')))].map(kq => {
        const [k, q] = kq.split('|'), open = pool.some(r => r.key === k && (q === 'maj' ? r.qual === 'maj' : r.qual !== 'maj') && r.open), on = k === sel.key && (q === 'maj') === (sel.qual === 'maj');
        return `<button class="kchip ${on ? 'on' : ''} ${open ? '' : 'lk'} m${keyMedal(k, q !== 'maj')}" data-k="${k}" data-q="${q}" ${open ? '' : 'title="Opens later in the tower"'}>${pretty(k)}${q === 'maj' ? '' : 'm'}</button>`;
      }).join('');
      const same = pool.filter(r => r.key === sel.key && (sel.qual === 'maj' ? r.qual === 'maj' : r.qual !== 'maj'));
      const quals = [...new Set(same.map(r => r.qual))];
      if (!quals.includes(sel.qual)) sel.qual = quals[0];
      $('#gqual').innerHTML = quals.length > 1 ? quals.map(q => `<button data-v="${q}" class="${sel.qual === q ? 'on' : ''}">${{ nat: 'Natural', harm: 'Harmonic', maj: 'Major', min: 'Minor' }[q]}</button>`).join('') : '';
      const hs = [...new Set(same.filter(r => r.qual === sel.qual).map(r => r.hands))];
      if (!hs.includes(sel.hands)) sel.hands = hs[0];
      $('#ghands').innerHTML = hs.map(h => `<button data-v="${h}" class="${sel.hands === h ? 'on' : ''}">${{ R: 'Right', L: 'Left', B: 'Both' }[h]}</button>`).join('');
      const os = [...new Set(same.filter(r => r.qual === sel.qual && r.hands === sel.hands).map(r => r.oct))];
      if (!os.includes(sel.oct)) sel.oct = os[0];
      $('#goct').innerHTML = os.length > 1 ? os.map(o => `<button data-v="${o}" class="${sel.oct === o ? 'on' : ''}">${o} oct</button>`).join('') : '';
      $$('#gtype button').forEach(b => b.classList.toggle('on', b.dataset.v === sel.type));
      $$('#gkeys .kchip').forEach(b => b.onclick = () => { sel.key = b.dataset.k; sel.qual = b.dataset.q === 'maj' ? 'maj' : (sel.type === 'scale' ? 'harm' : 'min'); refresh(); });
      const segs = (id, key, conv) => $$('#' + id + ' button').forEach(b => b.onclick = () => { sel[key] = conv ? conv(b.dataset.v) : b.dataset.v; refresh(); });
      segs('gqual', 'qual'); segs('ghands', 'hands'); segs('goct', 'oct', Number);
      const r = cat.find(x => x.type === sel.type && x.key === sel.key && x.qual === sel.qual && x.hands === sel.hands && x.oct === sel.oct);
      wheel();
      game(r);
    };
    $$('#gtype button').forEach(b => b.onclick = () => { sel.type = b.dataset.v; refresh(); });
    $$('#gmode button').forEach(b => b.onclick = () => { sel.mode = b.dataset.v; $$('#gmode button').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
    $('#ghints').onchange = e => { sel.hints = e.target.checked; S.climbHints = sel.hints; refresh(); };
    $('#gdaily').onclick = () => { const d = T.dailyRoute(); Object.assign(sel, { type: d.type, key: d.key, qual: d.qual, hands: d.hands === 'B' && d.type === 'prog' ? 'B' : d.hands, oct: d.oct, daily: true }); refresh(); setTimeout(() => { const g = $('#ggo'); if (g) g.click(); }, 50); };
    S.climbHints = sel.hints;
    refresh();
    return () => { if (current) current.stop(true); };
  };

  // ---------- the game ----------
  let current = null;
  function game(r) {
    const box = $('#game');
    if (current) { current.stop(true); T.stopSound(); current = null; }
    if (!r) { box.innerHTML = '<p class="muted">Pick an exercise.</p>'; return; }
    const route = makeRoute(r.type, r.key, r.qual, r.hands, r.oct);
    const best = C().best[route.id] || {}, bpm0 = C().bpm[route.id] || 60;
    box.innerHTML = `
      <div class="ghead"><div><small class="eyebrow">${esc(TYPES[r.type])} · ${r.open ? (best.medal ? MEDAL[best.medal] + ' medal' : 'no medal yet') : 'locked — opens at Floor ' + r.floor}</small><h2>${esc(route.title)}</h2></div>
        <div class="gstats"><span><b id="gscore">0</b>score</span><span><b id="gcombo">×1</b>combo</span><span class="hearts" id="ghearts"></span><span><b id="gclock">${sel.mode === 'tempo' ? bpm0 : '0.0'}</b>${sel.mode === 'tempo' ? 'bpm' : 'sec'}</span></div></div>
      <div class="stage"><svg id="gsvg" class="stairs" role="img" aria-label="Staircase of notes"></svg><canvas id="gfx"></canvas><div class="pop" id="gpop"></div></div>
      <div class="paper gstaff"><div id="gscoreabc"></div></div>
      <div class="kbwrap"><div id="gkb"></div></div>
      <div class="row wrap gctrl">${r.open ? `<button class="btn primary big" id="ggo">${sel.mode === 'tempo' ? 'Start at ' + bpm0 + ' bpm' : 'Start climbing'}</button>` : `<p class="muted">Clear the tower up to Floor ${r.floor} to open this climb — or switch on "unlock every exercise" in Settings.</p>`}
        ${sel.mode === 'tempo' && r.open ? `<label class="fld">bpm <input type="range" id="gbpm" min="40" max="160" step="4" value="${bpm0}"><output id="gbpmv">${bpm0}</output></label>` : ''}
        <span class="muted small">${best.score ? 'Best: ' + best.score + (best.bpm ? ' · ' + best.bpm + ' bpm' : '') : ''}</span></div>`;
    const sc = new T.Score($('#gscoreabc'), route.piece).render();
    // attach the exercise's fingering to each note
    sc.steps.forEach((s, i) => { const fs = route.fing[i] || []; for (const h of ['R', 'L']) { const ns = s.notes.filter(n => n.hand === h).sort((a, b) => a.midi - b.midi), ff = fs.filter(z => z.h === h).map(z => z.f); if (h === 'L' && ns.length > 1) ff.sort((a, b) => b - a); else if (ns.length > 1) ff.sort((a, b) => a - b); ns.forEach((n, k) => { if (ff[k] != null) n.fing = ff[k]; }); } });
    const steps = sc.steps; T._climb = { steps, sc, route };
    const all = steps.flatMap(s => s.notes.map(n => n.midi)), lo = Math.min(...all), hi = Math.max(...all);
    const kb = new T.Piano($('#gkb'), Math.min(lo - 2, Math.round((lo + hi) / 2) - 12), Math.max(hi + 2, Math.round((lo + hi) / 2) + 12), {});
    const svg = $('#gsvg');
    const draw = (done = -1, target = 0, bad = -1) => {
      const W = svg.clientWidth || 800, H = svg.clientHeight || 260, n = steps.length, sw = W / (n + 1);
      const top = s => Math.max(...s.notes.map(x => x.midi));
      const y = s => H - 22 - 46 - (top(s) - lo) / Math.max(1, hi - lo) * (H - 22 - 46 - 70);
      let h = `<defs><linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#e7dfce"/></linearGradient><linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a342e"/><stop offset="1" stop-color="#0e0c0b"/></linearGradient></defs>`;
      h += `<rect x="0" y="${H - 22}" width="${W}" height="22" class="ground"/>`;
      const peak = steps.reduce((a, s, i) => top(s) > top(steps[a]) ? i : a, 0);
      steps.forEach((s, i) => {
        const x = sw * (i + 0.5), yy = y(s), m = top(s), blk = T.isBlack(m), cls = i <= done ? (i === bad ? 'st bad' : 'st ok') : i === target ? 'st tgt' : 'st';
        h += `<g class="${cls}"><rect x="${x}" y="${yy}" width="${sw - 3}" height="${H - 22 - yy}" rx="5" fill="url(#${blk ? 'gb' : 'gw'})"/>`;
        const lab = s.notes.length > 2 ? T.pcName(Math.min(...s.notes.map(z => z.midi))) : T.pcName(m);
        const fg = sel.hints ? s.notes.filter(z => z.fing).map(z => z.fing).join('') : '';
        if (sw > 16) h += `<text x="${x + sw / 2 - 1.5}" y="${yy + 18}" class="sl" fill="${blk ? '#f6f1e6' : '#17140f'}">${esc(lab)}</text>${fg && sw > 22 ? `<text x="${x + sw / 2 - 1.5}" y="${yy + 35}" class="sf" fill="${blk ? '#9cc0ff' : '#1f55c7'}">${fg}</text>` : ''}</g>`;
        else h += '</g>';
        if (i === peak) h += `<g class="flag" transform="translate(${x + sw / 2},${yy - 4})"><line x1="0" y1="0" x2="0" y2="-34" /><path d="M0,-34 L22,-27 L0,-20Z"/></g>`;
      });
      // the climber: an eighth note with eyes
      const at = done < 0 ? null : steps[Math.min(done, n - 1)];
      const cx = done < 0 ? sw * 0.25 : sw * (Math.min(done, n - 1) + 0.5) + (sw - 3) / 2, cy = done < 0 ? H - 22 : y(at);
      h += `<g class="climber ${bad >= 0 ? 'oops' : ''}" style="transform:translate(${cx}px,${cy}px)"><g class="hop"><line x1="9" y1="-14" x2="9" y2="-52" class="stem"/><path d="M9,-52 q14,6 12,22 q-2,-10 -12,-12z" class="fl"/><ellipse cx="0" cy="-14" rx="11" ry="8" transform="rotate(-20 0 -14)" class="head"/><circle cx="-4" cy="-16" r="2.6" class="eye"/><circle cx="3" cy="-17" r="2.6" class="eye"/><circle cx="-3.4" cy="-15.6" r="1.1" class="pupil"/><circle cx="3.6" cy="-16.6" r="1.1" class="pupil"/></g></g>`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = h;
      return { sw, y, W, H };
    };
    const geo = draw(-1, 0);
    const preview = () => { sc.clearMarks(); if (steps[0]) { sc.mark(steps[0].notes, 'n-next'); kb.setHints(steps[0].notes.map(n => [n.midi, sel.hints ? n.fing || '' : ''])); } };
    preview();
    const hearts = n => { $('#ghearts').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="M12 21s-7.5-4.6-9.6-9.2C.7 8.1 3 4 6.9 4c2.2 0 3.9 1.3 5.1 3 1.2-1.7 2.9-3 5.1-3C21 4 23.3 8.1 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg>`).join(''); };
    hearts(3);
    // particles
    const cv = $('#gfx'), fx = cv.getContext('2d'); let parts = [], fxRaf = 0;
    const sizeFx = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; };
    sizeFx();
    const burst = (x, y, n, cols) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const k = cv.width / (svg.viewBox.baseVal.width || 800);
      for (let i = 0; i < n; i++) parts.push({ x: x * k, y: y * k, vx: (Math.random() - 0.5) * 7 * k, vy: (-Math.random() * 7 - 2) * k, life: 1, c: cols[i % cols.length], s: (2 + Math.random() * 3) * k });
      if (!fxRaf) fxRaf = requestAnimationFrame(tickFx);
    };
    const tickFx = () => { fx.clearRect(0, 0, cv.width, cv.height); parts = parts.filter(p => p.life > 0); for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.35 * (cv.width / 800); p.life -= 0.022; fx.globalAlpha = Math.max(0, p.life); fx.fillStyle = p.c; fx.fillRect(p.x, p.y, p.s, p.s); } fx.globalAlpha = 1; fxRaf = parts.length ? requestAnimationFrame(tickFx) : 0; };
    const pop = (txt, cls, i) => { const p = $('#gpop'); if (!p) return; p.textContent = txt; p.className = 'pop show ' + cls; const g = geo; p.style.left = Math.min(92, (g.sw * (i + 1)) / g.W * 100) + '%'; clearTimeout(p._t); p._t = setTimeout(() => p.className = 'pop', 600); };

    const game = T._game = { stop: (silent) => { game.alive = false; if (game.off) game.off(); if (game.raf) cancelAnimationFrame(game.raf); I.expect([]); I.setRange(36, 100); if (!silent && game.onEnd) game.onEnd(); } };
    game.halt = () => { game.stop(true); T.stopSound(); if ($('#ggo')) $('#ggo').textContent = 'Start again'; };
    current = game;
    if ($('#gbpm')) $('#gbpm').oninput = e => { $('#gbpmv').textContent = e.target.value; $('#ggo').textContent = 'Start at ' + e.target.value + ' bpm'; $('#gclock').textContent = e.target.value; };
    if (!$('#ggo')) return;
    $('#ggo').onclick = () => {
      if (game.alive) return game.halt();
      start();
    };
    function start() {
      T.audio(); sc.clearMarks(); game.alive = true; parts = [];
      const st = { i: 0, score: 0, combo: 1, streak: 0, wrong: 0, hearts: 3, t0: null, t1: null, perfect: 0, good: 0, miss: 0, maxCombo: 1 };
      const tempo = sel.mode === 'tempo', bpm = tempo ? +($('#gbpm') ? $('#gbpm').value : bpm0) : 0;
      I.setRange(lo - 3, hi + 3);
      $('#ggo').textContent = 'Stop';
      hearts(3); $('#gscore').textContent = '0'; $('#gcombo').textContent = '×1';
      const ui = () => { $('#gscore').textContent = st.score; $('#gcombo').textContent = '×' + st.combo; hearts(st.hearts); };
      const xOf = i => geo.sw * (i + 0.5) + (geo.sw - 3) / 2;
      const hit = (i, quality) => {
        if (steps[i]) steps[i].notes.forEach(n => T.noteStat(n.midi, !(st.bad && st.bad[i])));
        st.streak++; st.combo = Math.min(5, 1 + Math.floor(st.streak / 4)); st.maxCombo = Math.max(st.maxCombo, st.combo);
        st.score += Math.round((quality === 'good' ? 60 : 100) * st.combo * (sel.hints ? 1 : 1.25));
        sc.unmark('n-cur'); sc.mark(steps[i].notes, 'n-ok');
        draw(i, i + 1); burst(xOf(i), geo.y(steps[i]), quality === 'good' ? 6 : 12, ['#c4993c', '#e24a3f', '#40c487']);
        if (st.combo >= 5) award('combo');
        ui();
      };
      const miss = (i, why) => {
        (st.bad = st.bad || {})[i] = true;
        st.wrong++; st.hearts--; st.streak = 0; st.combo = 1;
        draw(Math.max(-1, i - 1), i, i - 1 >= 0 ? i - 1 : -1); pop(why, 'bad', i);
        const stage = $('.stage'); stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
        ui();
        if (st.hearts <= 0) finish(false);
      };
      const setTarget = i => { const s = steps[i]; if (!s) return; sc.unmark('n-next'); sc.mark(s.notes, 'n-cur'); sc.box(s.mm); kb.setHints(s.notes.map(n => [n.midi, sel.hints ? n.fing || '' : ''])); I.expect(s.notes.map(n => n.midi)); };
      const finish = ok => {
        if (!game.alive) return; game.stop(true);
        $('#ggo').textContent = 'Climb again';
        const n = steps.length, c = C(), b = c.best[route.id] || {};
        let medal = 0, note = '', next = null;
        const kind = route.type === 'prog' || route.type === 'inv' ? 'chords' : route.type;
        const thr = { penta: [0.45, 0.8], scale: [0.4, 0.75], arp: [0.5, 0.9], chords: [0.9, 1.5], chrom: [0.4, 0.75] }[kind];
        if (!tempo) {
          const avg = st.t1 && st.t0 && n > 1 ? (st.t1 - st.t0) / (n - 1) : 9;
          if (ok) { medal = 1; if (st.wrong <= 1 && avg <= thr[1]) medal = 2; if (st.wrong === 0 && avg <= thr[0]) medal = 3; st.score += Math.max(0, Math.round((thr[1] - avg) * n * 200)) + st.hearts * 100; }
          note = ok ? `${avg.toFixed(2)} s per note · ${st.wrong} mistake${st.wrong === 1 ? '' : 's'}. ${medal < 3 ? (medal < 2 ? 'Silver: ≤ 1 mistake and ≤ ' + thr[1] + ' s per note.' : 'Gold: no mistakes and ≤ ' + thr[0] + ' s per note.') : ''}` : 'Out of hearts — slow down: accuracy first, speed comes by itself.';
        } else {
          const acc = (st.perfect + 0.6 * st.good) / n, eighth = route.unit === 1 / 8;
          const tiers = eighth ? [60, 84, 108] : [60, 80, 100];
          if (ok && acc >= 0.85) { medal = bpm >= tiers[2] ? 3 : bpm >= tiers[1] ? 2 : bpm >= tiers[0] ? 1 : 0; }
          if (ok && acc >= 0.9) { next = Math.min(160, bpm + 8); c.bpm[route.id] = next; }
          if (ok && bpm >= 100 && acc >= 0.85) award('tempo100');
          note = `${Math.round(acc * 100)}% in time at ${bpm} bpm (${st.perfect} perfect, ${st.good} good, ${st.miss} missed). ${next ? 'Tempo up: next run ' + next + ' bpm.' : ok ? 'Need 90% to raise the tempo.' : ''} Medals: ${tiers.join(' / ')} bpm.`;
        }
        if (ok) {
          award('first'); if (medal >= 3) award('gold'); if (st.wrong === 0 && route.type === 'scale') award('clean'); if (route.hands === 'B') award('both'); if (route.qual === 'harm') award('minor'); if (route.type === 'chrom') award('chrom');
          const majKeys = new Set(Object.entries(c.best).filter(([id, v]) => v.medal && id.split('-')[2] === 'maj').map(([id]) => id.split('-')[1])); if (medal) majKeys.add(route.key + (route.qual === 'maj' ? '' : 'x')); if ([...majKeys].filter(k => !k.endsWith('x')).length >= 6) award('circle');
        }
        if (ok) c.best[route.id] = { score: Math.max(st.score, b.score || 0), medal: Math.max(medal, b.medal || 0), bpm: tempo && medal ? Math.max(bpm, b.bpm || 0) : (b.bpm || 0) };
        let xp = ok ? 8 + 4 * medal : 2; let dailyNow = false;
        if (ok && sel.daily && !c.daily[T.today()]) { c.daily[T.today()] = true; xp *= 2; dailyNow = true; if (Object.keys(c.daily).length >= 7) award('daily7'); }
        c.last = Object.assign({}, sel, { daily: false }); sel.daily = false;
        T.day().runs++; T.day().min += ((performance.now() - game.started) / 60000); T.save(); T.addXP(xp, dailyNow ? 'daily climb ×2' : 'Scale Climb');
        T.logRun({ k: tempo ? 'tempo' : 'climb', id: route.id, key: route.key, qual: route.qual, type: route.type, hands: route.hands, medal, ok: !!ok, acc: n ? Math.round(100 * Math.max(0, n - st.wrong) / n) : 0, bpm: tempo ? bpm : 0 });
        if (ok) { const k = cv.width / (svg.viewBox.baseVal.width || 800); for (let j = 0; j < 4; j++) setTimeout(() => burst(geo.W * (0.2 + 0.2 * j) / 1, 40, 30, ['#c4993c', '#e24a3f', '#40c487', '#78a8ff', '#fffdf7']), j * 120); if (I.status() !== 'mic') { const t = T.audio().currentTime + 0.05; [0, 4, 7, 12].forEach((d, j) => T.playNote(steps[0].notes[0].midi + d, t + j * 0.09, 0.3, 0.45)); } }
        const m = document.createElement('div'); m.className = 'modal';
        m.innerHTML = `<div class="mbox card"><small class="eyebrow">${esc(route.title)}</small>
          <div class="medal m${medal}"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30"/><path d="M40 20l5.9 12.8 14 1.5-10.5 9.5 3 13.8L40 50.6l-12.4 7 3-13.8-10.5-9.5 14-1.5z" class="star"/></svg><b>${ok ? (medal ? MEDAL[medal] : 'finished') : 'slipped'}</b></div>
          <div class="big">${st.score}<span> points</span></div><p>${esc(note)}</p><p class="muted">Best combo ×${st.maxCombo} · +${xp} XP${dailyNow ? ' (daily ×2)' : ''}</p>
          <div class="row"><button class="btn ghost" data-a="close">Close</button><button class="btn primary" data-a="again">${next ? 'Go ' + next + ' bpm' : 'Climb again'}</button></div></div>`;
        document.body.appendChild(m);
        m.onclick = e => { const a = e.target.dataset && e.target.dataset.a; if (!a && e.target !== m) return; m.remove(); if (a === 'again') { if (next && $('#gbpm')) { $('#gbpm').value = next; $('#gbpmv').textContent = next; } game.alive = false; start(); } };
        game.onEnd = null;
      };
      game.started = performance.now();
      if (!tempo) {
        // ----- climb at your own speed: wait for each note -----
        let got = new Set(), prev = new Set();
        setTarget(0); draw(-1, 0);
        game.off = I.on(ev => {
          if (!game.alive) return;
          const s = steps[st.i]; if (!s) return;
          const exp = s.notes.map(n => n.midi);
          let m = ev.midi;
          if (!exp.includes(m) && ev.src === 'mic' && S.settings.lenient) { const alt = exp.find(x => !got.has(x) && (x - m) % 12 === 0); if (alt != null) m = alt; }
          if (exp.includes(m)) {
            if (got.has(m)) return; got.add(m); kb.flash(ev.midi, 'ok');
            if (st.t0 == null) st.t0 = ev.t;
            if (exp.every(x => got.has(x))) {
              const i = st.i; hit(i, 'perfect'); prev = new Set(exp); got = new Set(); st.i++; st.t1 = ev.t;
              const tm = $('#gclock'); if (tm) tm.textContent = (ev.t - st.t0).toFixed(1);
              if (st.i >= steps.length) return finish(true);
              setTarget(st.i);
            }
          } else {
            if (s.notes.some(n => n.midi === ev.midi)) return;
            T.judgeWrong(ev, { exp, prev, alive: () => game.alive }, () => { kb.flash(ev.midi, 'bad'); sc.mark(s.notes, 'n-bad'); setTimeout(() => sc.unmark('n-bad'), 300); miss(st.i, 'Oops — ' + T.pcName(ev.midi)); });
          }
        });
      } else {
        // ----- tempo: steps fall on the beat; eighths for lines, quarters for chords -----
        const c = T.audio(), beat = 60 / bpm, spw = 4 * beat, Tstart = c.currentTime + 0.25, T0 = Tstart + 4 * beat;
        for (let b = 0; b < 4; b++) T.click(Tstart + b * beat, b === 0);
        const endT = T0 + (steps[steps.length - 1].start) * spw + route.unit * spw;
        for (let t = T0; t < endT - 1e-3; t += beat) T.click(t, Math.abs(((t - T0) / beat) % 4) < 1e-3);
        steps.forEach(s => { s.at = T0 + s.start * spw; s.got = new Set(); s.done = false; s.missed = false; s.dev = 0; });
        const win = Math.max(0.1, Math.min(0.2, 0.45 * route.unit * spw));
        let k = -1;
        game.off = I.on(ev => {
          if (!game.alive) return;
          let best = null, bd = 1e9;
          for (const s of steps) { if (s.done) continue; const d = Math.abs(ev.t - s.at); const mm = s.notes.find(n => n.midi === ev.midi || (ev.src === 'mic' && S.settings.lenient && (n.midi - ev.midi) % 12 === 0)); if (mm && !s.got.has(mm.midi) && d < win && d < bd) { best = { s, mm }; bd = d; } }
          if (best) {
            const s = best.s; s.got.add(best.mm.midi); kb.flash(ev.midi, 'ok'); s.dev = Math.max(s.dev || 0, bd);
            if (s.notes.every(n => s.got.has(n.midi))) { s.done = true; const q = s.dev < 0.06 ? 'perfect' : 'good'; if (q === 'perfect') st.perfect++; else st.good++; hit(steps.indexOf(s), q); pop(q === 'perfect' ? 'Perfect' : 'Good', q, steps.indexOf(s)); }
          } else if (ev.t > T0 - 0.15) {
            const near = steps.filter(s => Math.abs(ev.t - s.at) < 1).flatMap(s => s.notes.map(n => n.midi));
            if (steps.some(s => s.notes.some(n => n.midi === ev.midi) && Math.abs(ev.t - s.at) < win * 1.6)) return;
            T.judgeWrong(ev, { exp: near, prev: [], alive: () => game.alive }, () => { kb.flash(ev.midi, 'bad'); const cur = steps.findIndex(s => s.at > ev.t - win); miss(Math.max(0, cur), 'Wrong note'); });
          }
        });
        const tick = () => {
          if (!game.alive) return;
          const now = c.currentTime;
          const left = T0 - now; $('#gclock').textContent = left > 0 ? Math.ceil(left / beat) : bpm;
          while (k + 1 < steps.length && steps[k + 1].at <= now + 0.03) { k++; setTarget(k); }
          for (let i = 0; i < steps.length; i++) { const s = steps[i]; if (!s.done && !s.missed && now > s.at + win) { s.missed = true; st.miss++; miss(i, 'Miss'); if (!game.alive) return; draw(i, i + 1, i); } }
          if (now > endT + 0.3) return finish(st.hearts > 0);
          game.raf = requestAnimationFrame(tick);
        };
        game.raf = requestAnimationFrame(tick);
      }
    }
    let rt; const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (!game.alive && $('#gsvg')) { draw(-1, 0); sizeFx(); } }, 200); };
    window.addEventListener('resize', onR);
    const old = game.stop; game.stop = s => { window.removeEventListener('resize', onR); old(s); };
  }
  T.makeRoute = makeRoute; T.climbCatalogue = catalogue;
})();
