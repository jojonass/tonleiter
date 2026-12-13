/* Tonleiter — Staff Runner: a sight-reading arcade.
   Notes glide along the staff toward the gate. Play each one before it arrives. */
(function () {
  'use strict';
  const T = window.Tonleiter, S = T.S, I = T.Input, $ = T.$, $$ = T.$$, esc = T.esc;
  const LET = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
  const KEYSIG = { C: {}, G: { F: 1 }, D: { F: 1, C: 1 }, F: { B: -1 }, Bb: { B: -1, E: -1 } };
  const KEYNAME = { C: 'C major', G: 'G major', D: 'D major', F: 'F major', Bb: 'B♭ major' };

  // lo / hi are diatonic positions: octave * 7 + letter index (C4 = 28)
  const dpos = (L, o) => o * 7 + LET.indexOf(L);
  const LEVELS = [
    { id: 'c-treble', name: 'C position · treble', clef: 'treble', lo: dpos('C', 4), hi: dpos('G', 4), v: [4, 6.5], blurb: 'Middle C up to G — the five notes of your first floors.' },
    { id: 'treble', name: 'Treble staff', clef: 'treble', lo: dpos('E', 4), hi: dpos('F', 5), v: [4.5, 7.5], blurb: 'Lines E G B D F, spaces F A C E.' },
    { id: 'treble-ledger', name: 'Treble · ledger lines', clef: 'treble', lo: dpos('G', 3), hi: dpos('C', 6), v: [4.5, 7.5], blurb: 'Above and below the staff: count from middle C and high C.' },
    { id: 'c-bass', name: 'C position · bass', clef: 'bass', lo: dpos('C', 3), hi: dpos('G', 3), v: [4, 6.5], blurb: 'Left-hand C position: C3 to G3.' },
    { id: 'bass', name: 'Bass staff', clef: 'bass', lo: dpos('G', 2), hi: dpos('A', 3), v: [4.5, 7.5], blurb: 'Lines G B D F A, spaces A C E G.' },
    { id: 'bass-ledger', name: 'Bass · ledger lines', clef: 'bass', lo: dpos('C', 2), hi: dpos('E', 4), v: [4.5, 7.5], blurb: 'Deep notes and the bridge up to middle C.' },
    { id: 'grand', name: 'Grand staff', clef: 'grand', lo: dpos('C', 2), hi: dpos('C', 6), v: [4.5, 8], blurb: 'Both clefs at once — watch which staff each note is on.' },
    { id: 'keys-sharp', name: 'Sharp keys: G and D major', clef: 'grand', lo: dpos('D', 3), hi: dpos('A', 5), keys: ['G', 'D'], v: [4.5, 7.5], blurb: 'F♯ (and C♯ in D major) come from the key signature — no sign next to the note.' },
    { id: 'keys-flat', name: 'Flat keys: F and B♭ major', clef: 'grand', lo: dpos('D', 3), hi: dpos('A', 5), keys: ['F', 'Bb'], v: [4.5, 7.5], blurb: 'B♭ (and E♭ in B♭ major) come from the key signature.' },
    { id: 'accidentals', name: 'Sharps, flats and naturals', clef: 'grand', lo: dpos('D', 3), hi: dpos('A', 5), acc: true, v: [4, 7], blurb: 'Every note may carry its own ♯ or ♭ — read the sign first.' }
  ];
  const TOTAL = 24, GAP = 9, HEARTS = 3;
  const R = () => S.runner || (S.runner = { best: {}, speed: 1 });
  const open = i => i === 0 || i === 3 || !!S.settings.allPieces || ((R().best[LEVELS[i - 1].id] || {}).stars || 0) >= 1;
  const midiOf = (L, o, a) => 12 * (o + 1) + SEMI[LET.indexOf(L)] + a;
  const NAMES = n => n.L + (n.a === 1 ? '♯' : n.a === -1 ? '♭' : '') + n.o;

  function weakNotes() {
    const notes = T.log().notes, out = [];
    for (const [m, [h, x]] of Object.entries(notes)) { const t = h + x; if (t >= 3 && x > 0) out.push({ m: +m, rate: x / t, t }); }
    out.sort((a, b) => b.rate - a.rate || b.t - a.t);
    return out.slice(0, 8);
  }
  T.weakNotes = weakNotes;

  // ---------- note pool ----------
  function pool(lv, key, weak) {
    const out = [];
    if (weak) {
      for (const w of weak) { const pc = w.m % 12, o = Math.floor(w.m / 12) - 1; const sharp = { 1: ['C', 1], 3: ['E', -1], 6: ['F', 1], 8: ['A', -1], 10: ['B', -1] }[pc]; const L = sharp ? sharp[0] : LET[SEMI.indexOf(pc)]; out.push({ L, o, a: sharp ? sharp[1] : 0, show: !!sharp }); }
      return out;
    }
    const ks = KEYSIG[key || 'C'];
    for (let d = lv.lo; d <= lv.hi; d++) {
      const L = LET[d % 7], o = Math.floor(d / 7);
      if (lv.acc) {
        out.push({ L, o, a: 0, show: false });
        if (!'EB'.includes(L)) out.push({ L, o, a: 1, show: true });
        if (!'CF'.includes(L)) out.push({ L, o, a: -1, show: true });
      } else out.push({ L, o, a: ks[L] || 0, show: false });
    }
    return out;
  }

  // ---------- staff background (clefs and key signatures drawn by abcjs) ----------
  function background(clef, key) {
    const div = document.createElement('div'); div.style.cssText = 'position:absolute;left:-9999px;top:0;width:800px'; document.body.appendChild(div);
    const k = key || 'C';
    const abc = clef === 'grand' ? `X:1\nM:none\nL:1/4\n%%score {1 2}\nK:${k}\nV:1 clef=treble\nV:2 clef=bass\n[V:1] x4 |]\n[V:2] x4 |]\n` : `X:1\nM:none\nL:1/4\nK:${k} clef=${clef}\nx4 |]\n`;
    ABCJS.renderAbc(div, abc, { add_classes: true, staffwidth: 600, paddingtop: 0, paddingbottom: 0, paddingleft: 0, paddingright: 0, foregroundColor: '#1b1814' });
    const svg = div.querySelector('svg');
    const staffs = [...svg.querySelectorAll('g.abcjs-staff')].map(g => { const b = g.getBBox(); return { top: b.y, sp: b.height / 4 }; });
    let right = 0;
    const extras = [...svg.querySelectorAll('.abcjs-clef, .abcjs-key-signature, .abcjs-brace')].map(e => { const b = e.getBBox(); right = Math.max(right, b.x + b.width); return e.outerHTML; }).join('');
    div.remove();
    return { staffs, extras, right };
  }

  // ---------- level select ----------
  function menu(el) {
    const r = R(), weak = weakNotes();
    el.innerHTML = `<div class="page runnerpage">
      <a class="back" href="#drills">← Games</a>
      <h1>Staff Runner</h1>
      <p class="lede">Notes glide along the staff toward the gate. Play each note before it reaches the gate — the earlier you read it, the more points. Three misses and the run is over.</p>
      <div class="rlevels">${LEVELS.map((lv, i) => { const b = r.best[lv.id] || {}, op = open(i);
        return `<a class="card rlevel ${op ? '' : 'locked'} ${b.stars ? 'done' : ''}" ${op ? `href="#runner-${lv.id}"` : 'aria-disabled="true"'}>
          <span class="rnum">${i + 1}</span><span class="rmain"><b>${esc(lv.name)}</b><small>${esc(lv.blurb)}</small></span>
          <span class="rbest">${op ? T.starsHtml(b.stars || 0) + (b.score ? `<small>${b.score} pts</small>` : '') : '<small>Earn ★ on level ' + i + '</small>'}</span></a>`; }).join('')}
        <a class="card rlevel weak ${weak.length >= 3 ? '' : 'locked'}" ${weak.length >= 3 ? 'href="#runner-weak"' : 'aria-disabled="true"'}>
          <span class="rnum">★</span><span class="rmain"><b>Your weakest notes</b><small>${weak.length >= 3 ? 'Built from your practice: ' + weak.map(w => T.name(w.m)).join(', ') : 'Opens once the app has seen a few of your mistakes (play some floors or levels first).'}</small></span>
          <span class="rbest">${(r.best.weak || {}).score ? `<small>${r.best.weak.score} pts</small>` : ''}</span></a>
      </div>
      <div class="card rset"><label class="fld">Speed <select id="rspeed"><option value="0.7">Relaxed</option><option value="1">Normal</option><option value="1.3">Fast</option></select></label>
      <small class="muted">Play with your piano (mic or MIDI), the computer keys (A W S E D F T G Y H U J K, Z/X = octave) or tap the keyboard on screen. With the microphone, “any octave” counts if lenient mode is on in Settings.</small></div>
    </div>`;
    $('#rspeed').value = String(r.speed || 1);
    $('#rspeed').onchange = e => { r.speed = +e.target.value; T.save(); };
    return null;
  }

  // ---------- the game ----------
  function play(el, id) {
    const weak = id === 'weak' ? weakNotes() : null;
    const idx = LEVELS.findIndex(l => l.id === id);
    if (!weak && (idx < 0 || !open(idx))) { location.hash = 'runner'; return null; }
    if (weak && weak.length < 3) { location.hash = 'runner'; return null; }
    const lv = weak ? { id: 'weak', name: 'Your weakest notes', clef: 'grand', v: [4, 6.5] } : LEVELS[idx];
    const speedK = R().speed || 1;
    let key = lv.keys ? lv.keys[0] : 'C';
    el.innerHTML = `<div class="page runnerpage play">
      <div class="rhead"><a class="back" href="#runner">← Levels</a><div><small class="eyebrow">Staff Runner · ${weak ? 'practice' : 'level ' + (idx + 1)}</small><h1>${esc(lv.name)}</h1></div>
        <div class="rhud"><span class="hearts" id="rhearts"></span><span class="rscore"><b id="rpts">0</b><small>points</small></span><span class="rcombo" id="rcombo">×1</span></div></div>
      <div class="rprog"><i id="rbar"></i></div>
      <div class="rstage" id="rstage"><svg id="rsvg" role="img" aria-label="Staff with moving notes"></svg><div class="rcall" id="rcall" aria-live="polite"></div></div>
      <div class="rfoot"><span id="rkey" class="muted"></span><button class="btn primary" id="rgo">Start</button></div>
      <div class="kbwrap"><div id="rkb"></div></div>
    </div>`;
    const svg = $('#rsvg'), call = $('#rcall');
    const span = weak ? weak.map(w => w.m) : [midiOf(LET[lv.lo % 7], Math.floor(lv.lo / 7), 0), midiOf(LET[lv.hi % 7], Math.floor(lv.hi / 7), 0)];
    let kLo = 12 * Math.floor((Math.min(...span) - 1) / 12), kHi = 12 * Math.ceil((Math.max(...span) + 2) / 12);
    while (kHi - kLo < 24) { if (lv.clef === 'bass' ? kLo > 36 : kHi >= 96) kLo -= 12; else kHi += 12; }
    const kb = new T.Piano($('#rkb'), kLo, kHi, {});
    let bg, W = 460, scaleW = 1, H, gateX, spawnX, notes = [], st = null, raf = 0, off = null, lastT = 0, poolNotes;
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

    function setup() {
      const pxw = ($('#rstage') && $('#rstage').clientWidth) || 900;
      W = Math.round(Math.min(460, Math.max(240, pxw / 1.7))); scaleW = W / 460;
      bg = background(lv.clef, key);
      const sp = bg.staffs[0].sp;
      poolNotes = pool(lv, key, weak);
      const ys = poolNotes.map(n => yOf(n, staffFor(n)));
      const top = Math.min(bg.staffs[0].top - 2.6 * sp, Math.min(...ys) - 2.2 * sp), bottom = Math.max(bg.staffs[bg.staffs.length - 1].top + 6.6 * sp, Math.max(...ys) + 2.2 * sp);
      H = bottom - top;
      svg.setAttribute('viewBox', `0 ${top} ${W} ${H}`);
      svg.innerHTML = '';
      const g0 = mk('g', { class: 'rbg' }, svg);
      for (const s of bg.staffs) for (let i = 0; i < 5; i++) mk('line', { x1: 2, x2: W - 2, y1: s.top + i * s.sp, y2: s.top + i * s.sp, class: 'sline' }, g0);
      g0.insertAdjacentHTML('beforeend', bg.extras);
      gateX = bg.right + 16; spawnX = W + 12;
      const y0 = top + sp, y1 = bottom - sp;
      mk('rect', { x: gateX - 2, y: y0, width: 4, height: y1 - y0, rx: 2, class: 'gate' }, svg);
      mk('rect', { x: gateX + 2, y: y0, width: 22, height: y1 - y0, class: 'gateglow' }, svg);
      svg.appendChild(mk('g', { id: 'rnotes' }));
      $('#rkey').textContent = lv.keys || lv.acc ? (lv.acc ? 'No key signature — read every ♯ and ♭.' : 'Key: ' + KEYNAME[key]) : '';
    }

    function staffFor(n) {
      if (lv.clef !== 'grand') return bg.staffs[0];
      const d = dpos(n.L, n.o);
      return d >= dpos('C', 4) + (n.pref || 0) ? bg.staffs[0] : bg.staffs[1];
    }
    function yOf(n, s) { // diatonic distance from the staff's top line (treble F5, bass A3)
      const topD = s === bg.staffs[0] && lv.clef !== 'bass' ? dpos('F', 5) : dpos('A', 3);
      return s.top + (topD - dpos(n.L, n.o)) * s.sp / 2;
    }
    function draw(n) {
      const s = staffFor(n), sp = s.sp, y = yOf(n, s), g = mk('g', { class: 'rnote' });
      const steps = Math.round((y - s.top) / (sp / 2));
      const led = k => mk('line', { x1: -7.5, x2: 7.5, y1: s.top + k * sp / 2, y2: s.top + k * sp / 2, class: 'ledger' }, g);
      if (steps <= -2) for (let k = -2; k >= steps; k -= 2) led(k);
      if (steps >= 10) for (let k = 10; k <= steps; k += 2) led(k);
      mk('ellipse', { cx: 0, cy: y, rx: sp * 0.62, ry: sp * 0.46, transform: `rotate(-20 0 ${y})`, class: 'head' }, g);
      const up = steps > 4;
      mk('line', up ? { x1: sp * 0.56, x2: sp * 0.56, y1: y - 0.5, y2: y - 3.4 * sp, class: 'stem' } : { x1: -sp * 0.56, x2: -sp * 0.56, y1: y + 0.5, y2: y + 3.4 * sp, class: 'stem' }, g);
      if (n.show) { const t = mk('text', { x: -sp * 1.55, y: y + sp * (n.a === -1 ? 0.45 : 0.55), class: 'acc', 'font-size': sp * 2.4 }, g); t.textContent = n.a === 1 ? '♯' : n.a === -1 ? '♭' : '♮'; }
      $('#rnotes').appendChild(g);
      n.el = g; n.y = y;
    }
    function pick() {
      let n, tries = 0;
      do { const p = poolNotes[Math.floor(Math.random() * poolNotes.length)]; n = Object.assign({}, p); tries++; } while (st.prev && n.L === st.prev.L && n.o === st.prev.o && n.a === st.prev.a && tries < 12);
      n.midi = midiOf(n.L, n.o, n.a); n.x = spawnX; n.born = performance.now(); n.state = 'live';
      if (lv.clef === 'grand' && dpos(n.L, n.o) === dpos('C', 4)) n.pref = Math.random() < 0.5 ? 0 : 1;
      st.prev = n; st.spawned++;
      draw(n); notes.push(n);
    }
    const target = () => notes.find(n => n.state === 'live');
    function hud() {
      if (!$('#rpts')) return;
      const st = this_st();
      $('#rpts').textContent = st.score;
      $('#rcombo').textContent = '×' + mult(); $('#rcombo').classList.toggle('hot', mult() > 1);
      $('#rhearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<i class="${i < st.hearts ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.7 1.2 5.3 3 1.6-1.8 3.1-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg></i>`).join('');
      $('#rbar').style.width = (100 * st.done / TOTAL) + '%';
    }
    const this_st = () => st || { score: 0, combo: 0, hearts: HEARTS, done: 0 };
    const mult = () => Math.min(5, 1 + Math.floor(this_st().combo / 5));
    function say(txt, cls) { call.textContent = txt; call.className = 'rcall show ' + (cls || ''); clearTimeout(say.t); say.t = setTimeout(() => call.classList.remove('show'), 900); }
    function expectNext() { const t = target(); I.expect(t ? [t.midi] : []); if (t) t.tShown = t.tShown || performance.now(); }

    function hit(n) {
      n.state = 'hit'; st.done++;
      if (!n.bad) st.first++;
      T.noteStat(n.midi, !n.bad);
      const frac = Math.max(0, Math.min(1, (n.x - gateX) / (spawnX - gateX)));
      st.combo++; st.bestCombo = Math.max(st.bestCombo, st.combo);
      const pts = Math.round((10 + 20 * frac) * mult()); st.score += pts;
      st.react.push(performance.now() - (n.tShown || n.born));
      n.el.classList.add('hit');
      const fx = mk('g', { class: 'burst', transform: `translate(${n.x} 0)` }, $('#rnotes'));
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; mk('circle', { cx: Math.cos(a) * 2, cy: n.y + Math.sin(a) * 2, r: 1.6, style: `--dx:${Math.cos(a) * 14}px;--dy:${Math.sin(a) * 14}px` }, fx); }
      const lab = mk('text', { x: 0, y: n.y - 10, class: 'pts' }, fx); lab.textContent = '+' + pts;
      setTimeout(() => { fx.remove(); n.el.remove(); }, 650);
      if (frac > 0.55) say('Sharp eyes!', 'good'); else if (st.combo && st.combo % 10 === 0) say('Combo ' + st.combo + '!', 'good');
      if (st.done === Math.round(TOTAL / 3) || st.done === Math.round(TOTAL * 2 / 3)) setTimeout(() => say('Faster!', 'warn'), 400);
      hud(); expectNext();
      if (st.done >= TOTAL) finish();
    }
    function miss(n) {
      n.state = 'miss'; st.done++; st.hearts--; st.combo = 0;
      if (!n.bad) T.noteStat(n.midi, false);
      n.el.classList.add('miss');
      const lab = mk('text', { x: 0, y: n.y - 12, class: 'name' }, n.el); lab.textContent = NAMES(n);
      say('That was ' + NAMES(n), 'bad'); T.click(T.audio().currentTime + 0.01, true);
      setTimeout(() => n.el.remove(), 1100);
      hud(); expectNext();
      if (st.hearts <= 0 || st.done >= TOTAL) finish();
    }

    function loop(t) {
      if (!st || st.over) return;
      const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
      const sp = bg.staffs[0].sp;
      const v = (lv.v[0] + (lv.v[1] - lv.v[0]) * (st.done / TOTAL)) * sp * speedK * scaleW;
      for (const n of notes) if (n.state === 'live' || n.state === 'hit') { n.x -= v * dt; if (n.state === 'live') n.el.setAttribute('transform', `translate(${n.x.toFixed(2)} 0)`); }
      const t0 = target();
      if (t0 && t0.x <= gateX) miss(t0);
      const last = notes[notes.length - 1];
      if (st.spawned < TOTAL && (!last || last.x < spawnX - GAP * sp * scaleW)) pick();
      if (!target() && st.spawned < TOTAL) { /* keep the stream flowing */ }
      notes = notes.filter(n => n.state === 'live' || (n.state !== 'gone' && n.x > -40));
      if (!st.over) raf = requestAnimationFrame(loop);
    }

    function start() {
      if (st && !st.over) return;
      if (lv.keys) { key = lv.keys[Math.floor(Math.random() * lv.keys.length)]; }
      setup();
      notes = []; st = { score: 0, combo: 0, bestCombo: 0, hearts: HEARTS, done: 0, first: 0, spawned: 0, react: [], over: false, t0: performance.now() };
      hud(); $('#rgo').textContent = 'Stop'; $('#rgo').classList.add('stop');
      T.audio();
      let c = 3; const ctx = T.audio();
      const count = () => { if (!st || st.over) return; if (c > 0) { say(String(c), 'count'); T.click(ctx.currentTime + 0.01, c === 3); c--; setTimeout(count, 650); } else { say('Go!', 'good'); lastT = performance.now(); pick(); expectNext(); raf = requestAnimationFrame(loop); } };
      count();
    }
    function stop() { if (st) st.over = true; cancelAnimationFrame(raf); I.expect([]); $('#rgo') && ($('#rgo').textContent = 'Start', $('#rgo').classList.remove('stop')); }
    function finish() {
      if (!st || st.over) return;
      stop();
      const acc = st.done ? Math.round(100 * st.first / st.done) : 0;
      const survived = st.hearts > 0 && st.done >= TOTAL;
      const stars = !survived ? 0 : acc >= 95 && st.hearts === HEARTS ? 3 : acc >= 85 ? 2 : 1;
      const avg = st.react.length ? Math.round(st.react.reduce((a, b) => a + b, 0) / st.react.length) : 0;
      const r = R(), b = r.best[lv.id] || {}, rec = st.score > (b.score || 0);
      r.best[lv.id] = { score: Math.max(st.score, b.score || 0), stars: Math.max(stars, b.stars || 0), acc: Math.max(acc, b.acc || 0) };
      const xp = 4 + Math.round(st.first / 2) + stars * 5;
      T.day().min += (performance.now() - st.t0) / 60000; T.day().runs++; T.save();
      T.addXP(xp, 'Staff Runner');
      T.logRun({ k: 'runner', id: lv.id, acc, score: st.score, stars, notes: st.done, react: avg });
      const unlockedNext = !weak && stars >= 1 && idx < LEVELS.length - 1 && !(b.stars >= 1);
      const m = document.createElement('div'); m.className = 'modal';
      m.innerHTML = `<div class="mbox card runres">
        <small class="eyebrow">${survived ? 'Run complete' : 'Out of hearts'}</small>
        <div class="big">${st.score}<span> points</span></div>
        ${T.starsHtml(stars)}
        <p>${st.first} of ${st.done} notes read right first time (${acc}%). Best combo ${st.bestCombo}.${avg ? ' Average ' + (avg / 1000).toFixed(1) + ' s per note.' : ''}</p>
        ${rec ? '<p class="win">New best score!</p>' : ''}
        ${unlockedNext ? `<p class="win">Level ${idx + 2} is open: ${esc(LEVELS[idx + 1].name)}.</p>` : ''}
        <p class="muted small">${stars < 1 ? '★ = finish all 24 notes with a heart left.' : stars < 2 ? '★★ = 85 % right first time.' : stars < 3 ? '★★★ = 95 % right first time and no hearts lost.' : 'Three stars — top marks.'}</p>
        <div class="row"><button class="btn ghost" data-a="again">Again</button><button class="btn ghost" data-a="levels">Levels</button>${!weak && stars >= 1 && idx < LEVELS.length - 1 ? `<button class="btn primary" data-a="next">Level ${idx + 2} →</button>` : ''}</div></div>`;
      document.body.appendChild(m);
      m.onclick = e => {
        const a = e.target.dataset && e.target.dataset.a; if (!a && e.target !== m) return;
        m.remove();
        if (a === 'again') start(); else if (a === 'levels') location.hash = 'runner'; else if (a === 'next') location.hash = 'runner-' + LEVELS[idx + 1].id;
      };
    }

    off = I.on(ev => {
      if (!st || st.over) return;
      const n = target(); if (!n) return;
      const ok = ev.midi === n.midi || (ev.src === 'mic' && S.settings.lenient && (ev.midi - n.midi) % 12 === 0);
      if (ok) { kb.flash(ev.midi, 'ok'); hit(n); return; }
      if (ev.src === 'mic' && (ev.s || 1) < 0.5) return;
      kb.flash(ev.midi, 'bad');
      if (!n.bad) { n.bad = true; T.noteStat(n.midi, false); }
      st.combo = 0; hud(); n.el.classList.remove('shake'); void n.el.getBBox(); n.el.classList.add('shake');
      say('Not ' + T.name(ev.midi).replace(/\d+$/, '') + ' — look again', 'bad');
    });
    $('#rgo').onclick = () => { if (st && !st.over) { stop(); say('Stopped'); } else start(); };
    const keyStart = e => { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); $('#rgo').click(); } };
    window.addEventListener('keydown', keyStart);
    setup(); hud();
    say('Press Start or Space', '');
    T._runner = { target: () => { const t = st && !st.over && target(); return t ? t.midi : null; }, state: () => st };
    return () => { stop(); if (off) off(); window.removeEventListener('keydown', keyStart); st = null; };
  }

  T.runnerView = (el, arg) => arg ? play(el, arg) : menu(el);
  T.runnerSummary = () => { const b = R().best, done = LEVELS.filter(l => (b[l.id] || {}).stars >= 1).length; return done ? done + ' of ' + LEVELS.length + ' levels cleared' : null; };
  T.RUNNER_LEVELS = LEVELS;
})();
