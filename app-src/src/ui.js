/* Tonleiter UI: tower, floors (learn / check / breakdown / practice), drills, syllabus, settings */
(function () {
  'use strict';
  const T = window.Tonleiter, S = T.S, I = T.Input, $ = T.$, $$ = T.$$, esc = T.esc;
  const app = () => $('#app');
  const STAR = '<svg viewBox="0 0 24 24" class="st"><path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20.1l1.4-6.4L2.7 9.3l6.5-.7z"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" class="ic"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2 0h6V7a3 3 0 0 0-6 0z"/></svg>';
  const NOTE = '<svg viewBox="0 0 24 24" class="ic"><path d="M9 3v11.3A3.5 3.5 0 1 0 11 17.5V8h7V3z"/></svg>';
  const FLAME = '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z"/></svg>';
  const stars = (n, max = 3) => '<span class="stars">' + Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">${STAR}</i>`).join('') + '</span>';

  // ---------- floors & progress ----------
  const customFloors = () => S.custom.map((c, i) => ({ id: c.id, n: 100 + i, w: 8, custom: true, title: c.title, piece: c.piece, concept: { bullets: c.notes || [] }, quiz: null, tips: c.tips || [] }));
  const libFloors = () => (T.LIBRARY || []).map(p => ({ id: p.id, n: p.n, w: p.w, lib: true, title: p.title, piece: p, concept: { bullets: [] }, quiz: null, tips: p.tips || [] }));
  const allFloors = () => T.FLOORS.concat(customFloors(), libFloors());
  const need = f => f.boss ? 2 : 1;
  const cleared = f => { const s = S.floors[f.id]; if (f.lib || f.custom) return !!(s && s.stars >= 1); return !!(s && s.quiz && s.stars >= need(f)); };
  // Every floor can be opened. "Unlocked" = on J's path so far; floors further up are shown dimmed with a skip option.
  const skipped = f => !!(S.floors[f.id] && S.floors[f.id].skipped) && !cleared(f);
  const passed = f => cleared(f) || skipped(f);
  const unlocked = f => f.custom || (f.lib ? wingOpen(f.w) : (f.n === 1 || passed(f) || passed(T.FLOORS[f.n - 2]) || !!(S.floors[f.id] && (S.floors[f.id].quiz || S.floors[f.id].stars))));
  const wingOpen = w => !!S.settings.allPieces || unlocked(T.FLOORS.find(f => f.w === w));
  const current = () => T.FLOORS.find(f => !passed(f)) || T.FLOORS[T.FLOORS.length - 1];
  const span = (a, b) => a === b ? 'Floor ' + a : 'Floors ' + a + '–' + b;
  // make floor n the current one: everything open below it is marked as skipped (no stars, can be played any time)
  function skipTo(n) {
    const ids = T.FLOORS.filter(f => f.n < n && !passed(f)).map(f => { T.fs(f.id).skipped = true; return f.id; });
    if (ids.length) S.lastSkip = ids; T.save();
    location.hash = 'floor-' + n; if (location.hash === '#floor-' + n) route();
    T.toast('You are now on Floor ' + n + '.');
  }
  function undoSkip() { (S.lastSkip || []).forEach(id => { if (S.floors[id]) S.floors[id].skipped = false; }); S.lastSkip = null; T.save(); route(); T.toast('Skip undone. You are back on Floor ' + current().n + '.'); }
  // "You skipped Floors 3–7. Undo"
  const undoHtml = () => { const fl = (S.lastSkip || []).map(id => T.FLOORS.find(f => f.id === id)).filter(f => f && skipped(f)); return fl.length ? `<span class="skipnote">You skipped ${span(fl[0].n, fl[fl.length - 1].n)}. <button class="linkbtn" data-undo>Undo</button></span>` : ''; };
  const bindSkip = el => { $$('[data-skip]', el).forEach(b => b.onclick = () => skipTo(+b.dataset.skip)); $$('[data-undo]', el).forEach(b => b.onclick = undoSkip); };
  const nCleared = () => T.FLOORS.filter(cleared).length;
  const totalStars = () => T.FLOORS.reduce((a, f) => a + ((S.floors[f.id] || {}).stars || 0), 0);
  function rank() {
    let w = 0; for (const wing of T.WINGS) if (T.FLOORS.filter(f => f.w === wing.n).every(cleared)) w = wing.n; else break;
    if (w === 7) return { title: 'Intermediate', sub: 'Tower complete · ≈ RCM Level 6–7' };
    if (w === 0) return { title: 'Beginner', sub: 'Climbing Wing 1' };
    const wg = T.WINGS[w - 1]; return { title: 'Wing ' + w + ' cleared', sub: '≈ ' + wg.level.split('·')[0].trim() };
  }
  const dueReviews = () => T.FLOORS.filter(f => { const s = S.floors[f.id]; return s && s.review && s.review.due <= T.today(); });

  // ---------- header ----------
  const navOn = h => { const cur = location.hash.slice(1) || 'tower'; if (h === 'drills') return cur.startsWith('drill') || cur.startsWith('runner'); if (h === 'pieces') return cur.startsWith('pieces') || (/^floor-(\d+)/.test(cur) && +cur.match(/^floor-(\d+)/)[1] >= 200); if (h === 'tower') return cur === 'tower' || (cur.startsWith('floor-') && !navOn('pieces')); return cur.startsWith(h); };
  function header() {
    const r = rank(), st = T.streak(), inp = I.status();
    const lvl = Math.floor(S.xp / 250), pct = (S.xp % 250) / 2.5;
    $('#hdr').innerHTML = `
      <a class="brand" href="#tower"><svg viewBox="0 0 40 40" class="logo"><rect x="11" y="4" width="18" height="7" rx="1.5"/><rect x="9" y="12" width="22" height="7" rx="1.5"/><rect x="7" y="20" width="26" height="7" rx="1.5"/><rect x="5" y="28" width="30" height="8" rx="1.5"/><rect x="15" y="4" width="3" height="4"/><rect x="22" y="4" width="3" height="4"/><rect x="14" y="12" width="3" height="4"/><rect x="23" y="12" width="3" height="4"/></svg><span>Tonleiter</span></a>
      <nav class="nav">${[['tower', 'Tower'], ['pieces', 'Pieces'], ['climb', 'Scale Climb'], ['drills', 'Games'], ['stats', 'Stats'], ['syllabus', 'Syllabus'], ['settings', 'Settings']].map(([h, l]) => `<a href="#${h}" class="${navOn(h) ? 'on' : ''}">${l}</a>`).join('')}</nav>
      <div class="hstats">
        <button class="chip stopchip" id="stopchip" title="Stop all sound (Esc)"><i></i>Stop music</button>
        <span class="chip rankchip" title="Rank">${esc(r.title)}</span>
        <span class="xp" title="${S.xp} XP · ${250 - S.xp % 250} to next level"><b>Lv ${lvl + 1}</b><span class="bar"><i style="width:${pct}%"></i></span></span>
        <span class="chip streak" title="Days in a row">${FLAME}${st}</span>
        ${T.installEvt ? '<button class="chip install" id="instchip" title="Install Tonleiter as a desktop app">Install app</button>' : ''}
        <button class="chip ichip ${inp}" id="inpchip" title="${inp === 'midi' ? 'Input' : 'Click to switch the microphone on or off'}">${inp === 'mic' ? 'Mic on' : inp === 'midi' ? 'MIDI' : 'Mic off'}</button>
      </div>`;
    $('#stopchip').onclick = T.stopAll; showStop();
    $('#inpchip').onclick = () => { if (I.status() === 'midi') location.hash = 'settings'; else if (I.mic) I.stopMic(); else I.startMic(); };
    if ($('#instchip')) $('#instchip').onclick = T.install;
  }
  // the stop button shows while music plays (single key taps are too short to need it)
  const playing = () => (T._sess && T._sess.alive && T._sess.o.mode !== 'wait') || T.soundLeft() > (stopOn ? 0.05 : 1.2);
  let stopOn = false;
  function showStop() { stopOn = playing(); const b = $('#stopchip'); if (b) b.parentElement.classList.toggle('playing', stopOn); }
  setInterval(showStop, 150);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') T.stopAll(); });
  T.on('xp', header); T.on('input', header);
  // bars pinned under the header follow its real height
  if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--hh', $('#hdr').offsetHeight + 'px')).observe($('#hdr'));

  // ---------- router ----------
  let cleanup = null;
  const reset = () => { if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; } };
  function route() {
    reset(); T.stopSound();
    const h = location.hash.slice(1) || 'tower';
    header(); window.scrollTo(0, 0);
    if (h.startsWith('floor-')) return floorView(h.slice(6));
    if (h === 'drills' || h.startsWith('drill-')) return drillsView(h.slice(6));
    if (h.startsWith('pieces')) return piecesView(h.slice(7));
    if (h === 'stats') return statsView();
    if (h.startsWith('runner') && T.runnerView) { const r = T.runnerView(app(), h.slice(7)); if (r) cleanup = r; return; }
    if (h === 'climb' && T.climbView) { const r = T.climbView(app()); if (r) cleanup = r; return; }
    if (h === 'syllabus') return syllabusView();
    if (h === 'settings') return settingsView();
    return towerView();
  }
  window.addEventListener('hashchange', route);

  // ================= TOWER =================
  function todayPlan() {
    const cur = current(), s = S.floors[cur.id] || {}, due = dueReviews().slice(0, 2), items = [];
    const wing = cur.w;
    items.push({ t: 'Warm-up · 3 min', d: 'Daily climb' + (T.dailyRoute ? ': ' + T.dailyRoute().title : '') + ' (double XP)', go: '#climb' });
    items.push({ t: 'Reading · 1 min', d: wing <= 2 ? 'Note Rush (treble)' : wing <= 4 ? 'Note Rush with ledger lines' : 'Chord Builder', go: wing <= 4 ? '#drill-rush' : '#drill-chord' });
    for (const f of due) items.push({ t: 'Review · Floor ' + f.n, d: f.piece.title + ' — one clean wait-mode run', go: '#floor-' + f.n + '-practice' });
    const next = !s.quiz ? 'Learn the idea, then pass the theory check' : s.stars < 1 ? 'Wait mode, both hands, ≥ 85% accuracy' : s.stars < need(cur) ? 'Play-along at ≥ 60% tempo, score ≥ 80' : 'Polish to ★★★';
    items.push({ t: 'Main · Floor ' + cur.n, d: next, go: '#floor-' + cur.n + (s.quiz ? '-practice' : '') });
    return items;
  }
  // the user's goal: the complete Für Elise, learned section by section in Wing 7
  function goalCard() {
    const steps = [['Für Elise: the Theme', 'Theme'], ['Für Elise: A Section', 'A section'], ['Für Elise: B Section', 'B section'], ['Für Elise: C Section', 'C section'], ['Final Boss: Für Elise, Complete', 'Complete']]
      .map(([t, l]) => ({ f: T.FLOORS.find(x => x.title === t), l })).filter(x => x.f);
    if (!steps.length) return '';
    const done = steps.filter(x => cleared(x.f)).length, last = steps[steps.length - 1].f, cur = current();
    const left = Math.max(0, last.n - (cleared(last) ? last.n : cur.n - 1));
    return `<section class="card goalcard"><small class="eyebrow">Your goal</small><h2>The complete Für Elise</h2>
      <ol class="gsteps">${steps.map(x => { const s = S.floors[x.f.id] || {}, un = unlocked(x.f), cl = cleared(x.f);
        return `<li class="${cl ? 'done' : ''} ${un ? '' : 'ahead'}"><a href="#floor-${x.f.n}"><b>${esc(x.l)}</b><small>Floor ${x.f.n}</small>${stars(s.stars || 0)}</a></li>`; }).join('')}</ol>
      <p class="muted small">${done === steps.length ? 'Goal reached — you can play the whole of Für Elise.' : done ? done + ' of ' + steps.length + ' parts learned · ' + left + ' floors to the final boss.' : left + ' floors to go. Every floor on the way builds a skill the piece needs.'}</p></section>`;
  }
  function towerView() {
    const cur = current(), d = T.day(), r = rank();
    let tower = '';
    const floors = T.FLOORS.concat(customFloors()), lib = libFloors();
    const wings = T.WINGS.concat(S.custom.length ? [{ n: 8, name: 'Your Floors', level: 'Your own sheets', blurb: 'Pieces you added (ABC from the sheet-music-breakdown skill).' }] : []);
    for (const wg of wings.slice().reverse()) {
      const fl = floors.filter(f => f.w === wg.n).reverse();
      const done = fl.filter(cleared).length;
      tower += `<div class="landing"><div><b>Wing ${wg.n <= 7 ? wg.n : '★'} · ${esc(wg.name)}</b><span>${esc(wg.level)}</span></div><em>${wg.n <= 7 ? done + '/' + fl.length : ''}</em></div>`;
      const room = lib.filter(f => f.w === wg.n);
      if (room.length) { const open = wingOpen(wg.n), got = room.reduce((a, f) => a + ((S.floors[f.id] || {}).stars || 0), 0); tower += `<a class="room ${open ? '' : 'ahead'}" href="#pieces-w${wg.n}">${NOTE}<span><b>Music room</b> · ${room.length} piece${room.length > 1 ? 's' : ''}</span><em>${stars(Math.min(3, Math.round(got / room.length)), 3)}<small>${got}/${room.length * 3}</small></em></a>`; }
      for (const f of fl) {
        const s = S.floors[f.id] || {}, un = unlocked(f), cl = cleared(f), isCur = f === cur;
        tower += `<a class="floor ${cl ? 'done' : ''} ${un ? '' : 'ahead'} ${skipped(f) ? 'skipped' : ''} ${isCur ? 'cur' : ''} ${f.boss ? 'boss' : ''}" href="#floor-${f.n}" id="fl-${f.n}">
          <span class="fnum">${f.custom ? '+' : f.n}</span>
          <span class="fmain"><b>${esc(f.title)}</b><small>${esc(f.piece.title)} · ${esc(f.piece.by || '')}</small></span>
          <span class="fstat">${stars(s.stars || 0)}${isCur ? '<em class="here">You are here</em>' : skipped(f) ? '<em class="tag">Skipped</em>' : un ? '' : '<em class="tag">Skip ahead</em>'}</span></a>`;
      }
    }
    const plan = todayPlan();
    app().innerHTML = `
    <div class="towerpage">
      <aside class="side">
        <section class="card hero">
          <small class="eyebrow">Next floor</small>
          <h1>Floor ${cur.n}: ${esc(cur.title)}</h1>
          <p>${esc(cur.piece.title)} — ${esc(cur.piece.by)}</p>
          <a class="btn primary big" href="#floor-${cur.n}">Continue climbing</a>
          ${cur.n < T.FLOORS.length ? `<div class="skiprow"><button class="linkbtn" data-skip="${cur.n + 1}">Skip this floor</button><label>or go to floor <select id="jump">${T.FLOORS.map(f => `<option value="${f.n}" ${f === cur ? 'selected' : ''}>${f.n} · ${esc(f.title)}</option>`).join('')}</select></label></div>` : ''}${undoHtml()}
          <div class="kpis"><div><b>${nCleared()}</b><span>of ${T.FLOORS.length} floors</span></div><div><b>${totalStars()}</b><span>stars</span></div><div><b>${T.streak()}</b><span>day streak</span></div><div><b>${Math.round(d.min)}</b><span>min today</span></div></div>
          <div class="rank"><b>${esc(r.title)}</b><span>${esc(r.sub)}</span></div>
        </section>
        ${goalCard()}
        <section class="card">
          <h2>Today's session <small>10–15 min</small></h2>
          <ol class="plan">${plan.map(p => `<li><a href="${p.go}"><b>${esc(p.t)}</b><span>${esc(p.d)}</span></a></li>`).join('')}</ol>
          <div class="goal"><i style="width:${Math.min(100, d.min / 15 * 100)}%"></i></div>
          <small class="muted">${Math.round(d.min)} / 15 minutes · ${d.runs || 0} runs today</small>
        </section>
        <section class="card how">
          <h2>How a floor works</h2>
          <ol><li><b>Learn</b> one theory idea (bullets + keyboard).</li><li><b>Check</b>: 4 of 5 questions right.</li><li><b>Breakdown</b>: hand positions, hard spots, chunks.</li><li><b>Practice</b>: wait mode ≥ 85% earns ★ and clears the floor. Bosses need ★★ (play-along).</li><li>Too easy? <b>Skip</b> it, or open any floor in the tower.</li></ol>
        </section>
      </aside>
      <section class="tower" aria-label="Tower">${tower}<div class="ground">Ground floor · you started here</div></section>
    </div>`;
    bindSkip(app()); if ($('#jump')) $('#jump').onchange = e => { location.hash = 'floor-' + e.target.value; };
    const el = $('#fl-' + cur.n); if (el && innerWidth > 980) setTimeout(() => el.scrollIntoView({ block: 'center' }), 60);
  }

  // ================= FLOOR =================
  function skipBar(f) {
    if (f.lib || f.custom || cleared(f)) return '';
    const cur = current();
    if (skipped(f)) return `<div class="skipbar"><span>You skipped this floor. You can still play it for stars.</span><button class="btn sm" id="unskip">Put it back on my path</button></div>`;
    if (f.n > cur.n) return `<div class="skipbar"><span>Your path is at Floor ${cur.n}. You can try this floor now, or move here for good (${span(cur.n, f.n - 1)} will be marked as skipped).</span><button class="btn sm primary" data-skip="${f.n}">Skip to Floor ${f.n}</button></div>`;
    return `<div class="skipbar"><span>${undoHtml() || 'Already know this?'}</span>${f.n < T.FLOORS.length ? `<button class="btn sm" data-skip="${f.n + 1}">Skip this floor →</button>` : ''}</div>`;
  }
  function floorView(arg) {
    const [nStr, tabArg] = arg.split('-');
    const n = +nStr, f = allFloors().find(x => x.n === n);
    if (!f) { location.hash = 'tower'; return; }
    const s = T.fs(f.id), wing = T.WINGS[f.w - 1];
    const tabs = f.custom || f.lib ? ['breakdown', 'practice'] : ['learn', 'check', 'breakdown', 'practice'];
    let tab = tabs.includes(tabArg) ? tabArg : (f.custom || f.lib ? 'breakdown' : s.quiz ? 'breakdown' : 'learn');
    app().innerHTML = `
      <div class="floorpage">
        <header class="fhead">
          <a class="back" href="${f.lib ? '#pieces-w' + f.w : '#tower'}">← ${f.lib ? 'Pieces' : 'Tower'}</a>
          <div class="ft"><small class="eyebrow">${f.custom ? 'Your floor' : f.lib ? 'Music room · Wing ' + f.w + ' · ' + esc(wing.level) : 'Floor ' + f.n + ' · Wing ' + f.w + ' · ' + esc(wing.level)}</small>
          <h1>${esc(f.title)}</h1><p>${esc(f.piece.title)} — ${esc(f.piece.by || '')} <span class="muted">· ${esc(f.piece.src || '')}</span></p></div>
          <div class="fst">${stars(s.stars || 0)}<small>${f.lib ? (cleared(f) ? 'In your repertoire' : 'Optional · ★ adds it to your repertoire') : cleared(f) ? 'Cleared' : f.boss ? 'Boss: needs ★★' : 'Needs ★'}</small></div>
          <nav class="tabs">${tabs.map((t, i) => `<button data-t="${t}" class="${t === tab ? 'on' : ''}"><i>${i + 1}</i>${{ learn: 'Learn', check: 'Check', breakdown: 'Breakdown', practice: 'Practice' }[t]}${t === 'check' && s.quiz ? ' ✓' : ''}</button>`).join('')}</nav>
        </header>
        ${skipBar(f)}
        <div id="ftab"></div>
      </div>`;
    bindSkip(app()); if ($('#unskip')) $('#unskip').onclick = () => { s.skipped = false; T.save(); route(); };
    const show = t => {
      tab = t; $('.floorpage').dataset.tab = t; $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
      reset(); T.stopSound();
      ({ learn: learnTab, check: checkTab, breakdown: breakdownTab, practice: practiceTab })[t](f, $('#ftab'), show);
    };
    $$('.tabs button').forEach(b => b.onclick = () => show(b.dataset.t));
    show(tab);
  }

  function miniStaff(el, abc, scale = 1.25) { try { ABCJS.renderAbc(el, abc, { scale, paddingtop: 0, paddingbottom: 0, staffwidth: Math.min(520, el.clientWidth || 360), foregroundColor: '#1b1814' }); } catch (e) { el.textContent = ''; } }
  function playAbc(abc, tempo = 90) {
    const div = document.createElement('div'); div.style.cssText = 'position:absolute;left:-9999px;width:600px'; document.body.appendChild(div);
    const vo = ABCJS.renderAbc(div, abc.includes('Q:') ? abc : abc.replace(/\nK:/, '\nQ:1/4=' + tempo + '\nK:'))[0];
    const seq = vo.setUpAudio({}); const spw = 240 / (seq.tempo || tempo); const t0 = T.audio().currentTime + 0.1;
    seq.tracks.forEach(tr => tr.forEach(e => { if (e.cmd === 'note') T.playNote(e.pitch, t0 + e.start * spw, e.duration * spw); }));
    div.remove();
  }

  // A staff you can tap: every note plays and lights its key. Returns the abcjs visual object.
  function tapStaff(el, abc, scale, onNote) {
    const map = new Map();
    let vo;
    try {
      vo = ABCJS.renderAbc(el, abc, { scale, add_classes: true, paddingtop: 6, paddingbottom: 22, staffwidth: Math.max(260, Math.min(900, (el.clientWidth || 520) - 20)), foregroundColor: '#1b1814', wrap: { minSpacing: 1.4, maxSpacing: 2.6, preferredMeasuresPerLine: 8 },
        clickListener: e => { const ms = map.get(e.startChar); if (!ms) return; T.audio(); const t = T.audio().currentTime + 0.02; ms.forEach(m => T.playNote(m, t, 0.9, 0.7)); if (onNote) onNote(ms); } })[0];
      vo.setUpAudio({}).tracks.forEach(tr => tr.forEach(e => { if (e.cmd === 'note') { const a = map.get(e.startChar) || []; a.push(e.pitch); map.set(e.startChar, a); } }));
      el.classList.add('tap');
    } catch (x) { el.textContent = ''; }
    return vo;
  }
  // the distinct notes a piece uses, per hand, as labelled staffs
  function pieceNotes(p) {
    const div = document.createElement('div'); div.style.cssText = 'position:absolute;left:-9999px;width:900px'; document.body.appendChild(div);
    const out = { R: new Set(), L: new Set() };
    try {
      const { abc, ranges } = T.buildAbc(p, { title: false });
      const vo = ABCJS.renderAbc(div, abc, {})[0];
      vo.setUpAudio({}).tracks.forEach(tr => tr.forEach(e => { if (e.cmd === 'note') out[T.handAt(ranges, e.startChar).hand].add(e.pitch); }));
    } catch (x) { }
    div.remove();
    const flat = /b|^F$|^Dm$|^Gm$|^Cm$|^Fm$/.test(p.K || 'C');
    const mk = (set, clef) => { const ms = [...set].sort((a, b) => a - b); if (!ms.length) return null;
      const cl = clef === 'bass' && ms.every(m => m >= 57) ? 'treble' : clef;
      return { ms, abc: `X:1\nL:1/4\nM:none\nK:C clef=${cl}\n${ms.map(m => T.abcPitch(m, flat) + '2').join(' ')} |]\nw: ${ms.map(m => T.pcName(m, flat)).join(' ')}` }; };
    return { R: mk(out.R, 'treble'), L: mk(out.L, 'bass') };
  }

  function learnTab(f, el, go) {
    reset();
    const c = f.concept || { bullets: [] };
    const pn = pieceNotes(f.piece), all = [...(pn.R ? pn.R.ms : []), ...(pn.L ? pn.L.ms : [])];
    el.innerHTML = `<div class="learn">
      <section class="card concept"><h2>The idea</h2><ul class="bul">${c.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
      ${c.staff ? `<h3 class="sub">On the staff</h3><div class="paper mini" id="lstaff"></div><div class="row"><button class="btn ghost" id="lplay">Hear it</button><small class="muted">Tap any note to hear it and see its key.</small></div>` : ''}</section>
      <section class="card"><h2>${c.kb ? 'On the keyboard' : 'Try it'}</h2><p class="muted">${c.kb ? 'Tap the keys. Numbers are finger numbers (' + (c.kb.hand === 'L' ? 'left' : 'right') + ' hand).' : 'Marked keys = the notes in this floor’s piece. Tap any key, or play your piano — the app hears you.'}</p>
      <div class="kbwrap"><div id="lkb"></div></div><p class="heard" id="lheard">&nbsp;</p>
      <button class="btn primary" id="lnext">Next: theory check →</button></section></div>
      ${all.length ? `<section class="card pnotes"><h2>Notes in this piece <small>${esc(f.piece.title)}</small></h2><p class="muted">Every note you will play, from low to high, with its name. Tap one to hear it.</p>
        <div class="pngrid">${pn.R ? `<div><b>Right hand</b><div class="paper" id="lnr"></div></div>` : ''}${pn.L ? `<div><b>Left hand</b><div class="paper" id="lnl"></div></div>` : ''}</div></section>` : ''}`;
    const lo = all.length ? Math.min(...all) : 48, hi = all.length ? Math.max(...all) : 72;
    const kb = c.kb || { lo: Math.min(lo - 2, 48), hi: Math.max(hi + 2, 72), marks: all.map(m => [m, '']) };
    let klo = Math.min(kb.lo, lo - 1), khi = Math.max(kb.hi, hi + 1); while (T.isBlack(klo)) klo--; while (T.isBlack(khi)) khi++;
    const p = new T.Piano($('#lkb'), klo, khi, {});
    p.setHints(kb.marks.map(([m, fi]) => [m, fi || '']), 'hint');
    const show = ms => { ms.forEach(m => p.flash(m, 'heard')); $('#lheard').textContent = ms.map(m => T.name(m)).join(' + '); };
    if (c.staff) { tapStaff($('#lstaff'), c.staff, 1.25, show); const lp = $('#lplay'); let ply = false;   // Hear it <-> Stop
      lp.onclick = () => { if (ply) T.stopSound(); else { T.stopSound(); playAbc(c.staff); } };
      const lt = setInterval(() => { if (!lp.isConnected) return clearInterval(lt); ply = T.soundLeft() > 1 || (ply && T.soundLeft() > 0.05); lp.textContent = ply ? 'Stop' : 'Hear it'; }, 120); }
    if (pn.R) tapStaff($('#lnr'), pn.R.abc, 1, show);
    if (pn.L) tapStaff($('#lnl'), pn.L.abc, 1, show);
    const off = I.on(ev => { $('#lheard').textContent = 'Heard: ' + T.name(ev.midi); p.flash(ev.midi, 'heard'); });
    cleanup = off;
    $('#lnext').onclick = () => go('check');
  }

  function checkTab(f, el, go) {
    reset();
    const s = T.fs(f.id);
    const qs = f.quiz.fixed.map(T.fixedQuestion).concat(f.quiz.gen.map(T.makeQuestion).filter(Boolean)).slice(0, 5);
    let i = 0, right = 0, answered = false;
    el.innerHTML = `<section class="card quiz"><div class="qtop"><h2>Theory check</h2><span id="qprog"></span></div><div id="qbody"></div></section>`;
    let off = null;
    const ask = () => {
      answered = false;
      const q = qs[i];
      $('#qprog').textContent = `Question ${i + 1} of ${qs.length} · ${right} right`;
      $('#qbody').innerHTML = `<p class="qq">${esc(q.q)}</p>${q.staff ? '<div class="paper mini" id="qstaff"></div>' : ''}${q.kb ? '<div class="kbwrap"><div id="qkb"></div></div>' : ''}
        <div class="opts">${q.opts.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div>
        ${q.staff && /Name this note/.test(q.q) ? '<p class="muted small">Or play the note on your piano.</p>' : ''}
        <div id="qwhy"></div>`;
      if (q.staff) miniStaff($('#qstaff'), q.staff, 1.5);
      if (q.kb) { const p = new T.Piano($('#qkb'), q.kb.lo, q.kb.hi, { onPress: () => { } }); p.setHints(q.kb.mark.map(m => [m, '?']), 'hint'); }
      $$('.opt').forEach(b => b.onclick = () => answer(+b.dataset.k));
      if (off) off();
      off = /Name this note/.test(q.q) ? I.on(ev => { const want = q.opts[q.ans]; if (T.pcName(ev.midi) === want) answer(q.ans); else if (!answered) T.toast('Heard ' + T.pcName(ev.midi) + ' — try again'); }) : null;
    };
    const answer = k => {
      if (answered) return; answered = true;
      const q = qs[i], ok = k === q.ans; if (ok) right++;
      $$('.opt').forEach((b, j) => { b.disabled = true; if (j === q.ans) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
      $('#qwhy').innerHTML = `<p class="why ${ok ? 'ok' : 'no'}"><b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(q.why || '')}</p><button class="btn primary" id="qnext">${i + 1 < qs.length ? 'Next question' : 'See result'}</button>`;
      $('#qnext').onclick = () => { i++; if (i < qs.length) ask(); else done(); };
    };
    const done = () => {
      if (off) off();
      const pass = right >= 4;
      if (pass && !s.quiz) { s.quiz = true; T.save(); T.addXP(15, 'theory check'); T.day().runs++; }
      $('#qbody').innerHTML = `<div class="qres ${pass ? 'pass' : ''}"><b>${right} / ${qs.length}</b><p>${pass ? 'Passed. On to the piece.' : 'You need 4 of 5. Re-read the idea and try again — the questions change.'}</p>
        <div class="row">${pass ? '<button class="btn primary" id="qgo">Breakdown →</button>' : '<button class="btn primary" id="qre">Try again</button><button class="btn ghost" id="qlearn">Back to the idea</button>'}</div></div>`;
      if (pass) $('#qgo').onclick = () => go('breakdown'); else { $('#qre').onclick = () => checkTab(f, el, go); $('#qlearn').onclick = () => go('learn'); }
    };
    cleanup = () => off && off();
    ask();
  }

  // ---------- breakdown (sheet-music-breakdown method) ----------
  const KEYNAME = { C: 'C major', G: 'G major', D: 'D major', F: 'F major', Am: 'A minor', Ddor: 'D Dorian' };
  const isDotted = d => [1, 2, 3, 4, 5, 6].some(k => Math.abs(d * 2 ** k - 3) < 1e-6);
  function analyze(sc, piece) {
    const g = T.guide(sc, piece), notes = sc.notes;
    // symbols
    const abc = sc.abc, body = abc.slice(abc.indexOf('[V:'));
    const firstBar = re => { const m = re.exec(body); if (!m) return null; const before = body.slice(0, m.index), line = before.lastIndexOf('[V:'); return (before.slice(line).match(/\|/g) || []).length; };
    const sym = [];
    const add = (re, name, what) => { const b = firstBar(re); if (b != null) sym.push([name, what, b]); };
    add(/!p!/, 'p', 'piano — soft'); add(/!mf!/, 'mf', 'mezzo forte — medium loud'); add(/!f!/, 'f', 'forte — loud');
    add(/!crescendo\(!/, 'crescendo', 'get gradually louder'); add(/!>!/, 'accent', 'play this note louder');
    add(/[\s|(]\.[A-Ga-g]/, 'staccato (dot)', 'short and detached'); add(/[A-Ga-g\]][,']*[\d/]*-/, 'tie', 'play once, hold for both values');
    add(/\((?!\d)/, 'slur', 'smooth and connected (legato)'); add(/\(3/, 'triplet', '3 notes in the time of 2');
    add(/\^[A-Ga-g]/, 'sharp ♯', 'raise a half step (lasts to the bar line)'); add(/_[A-Ga-g]/, 'flat ♭', 'lower a half step'); add(/=[A-Ga-g]/, 'natural ♮', 'cancel a sharp or flat');
    add(/"_Ped\."/, 'Ped.', 'press the sustain pedal; change on each new chord'); add(/(^|[\s|])z/, 'rest', 'silence — keep counting');
    if (notes.some(n => isDotted(n.dur))) sym.push(['dot', 'adds half the note\'s value', null]);
    if (notes.some(n => Math.abs(n.dur - 0.125) < 1e-6)) sym.push(['eighth notes', 'half a beat — count "1 &"', null]);
    if (notes.some(n => Math.abs(n.dur - 0.0625) < 1e-6)) sym.push(['sixteenth notes', 'quarter of a beat — "1 e & a"', null]);
    const range = h => { const ms = notes.filter(n => n.hand === h).map(n => n.midi); return ms.length ? [Math.min(...ms), Math.max(...ms)] : null; };
    return Object.assign({ sym, range, barLabel: g.bl, chunks: g.secs }, g);
  }

  // ---------- sections: what is done, what comes next ----------
  const HANDS = { R: 'Right hand', L: 'Left hand', B: 'Together' };
  const secState = (f, sec) => { const s = T.fs(f.id); s.sec = s.sec || {}; return s.sec[sec.key] || {}; };
  const secTempo = (f, sec) => Math.max(sec.start, secState(f, sec).t || 0);
  // steps of a section: each hand alone, then together (all in wait mode), then in time with the metronome
  const secSteps = sec => (sec.hands.length > 1 ? ['R', 'L', 'B'] : sec.hands).concat('T');
  const secDone = (f, sec, k) => k === 'T' ? (secState(f, sec).top || 0) >= 1 : !!secState(f, sec)[k];
  const ladder = (p, t) => { const full = T.bpm(p); return Math.min(1, Math.max(Math.round(full * (t + 0.1)), Math.round(full * t) + 1) / full); };
  function nextStep(f, g) {
    for (const sec of g.order) { const k = secSteps(sec).find(x => !secDone(f, sec, x)); if (k && !(k === 'T' && (secState(f, sec).top || 0) >= 0.6)) return { sec, k }; }
    return null;     // every section is learned at 60 % or more: play the whole piece
  }
  const stepLoop = (f, sec, k) => ({ a: sec.a, b: sec.b, hand: k === 'T' || k === 'B' ? 'both' : k, mode: k === 'T' ? 'play' : 'wait', tempo: secTempo(f, sec), k });
  const stepTxt = (f, sec, k) => sec.label + ' · ' + (k === 'T' ? 'in time at ' + T.bpmTxt(f.piece, secTempo(f, sec)) : HANDS[k].toLowerCase() + (k === 'B' ? '' : ' alone'));
  // after a run: tick the section step off, count clean runs, raise the tempo
  function secCredit(f, sc, r, acc, tooMany) {
    const g = T.guide(sc, f.piece); let sec = g.secs.find(x => x.a === r.from && x.b === r.to); if (!sec || (r.full && g.secs.length === 1)) return null;
    if (sec.same != null) sec = g.secs.find(x => x.a === sec.same && x.b - x.a === sec.b - sec.a) || sec;
    const all = sec.hands.every(h => r.hands.includes(h)), k = r.mode === 'play' ? (all ? 'T' : null) : all && sec.hands.length > 1 ? 'B' : r.hands.find(h => sec.hands.includes(h));
    if (!k) return null;
    const s = T.fs(f.id), st = s.sec = s.sec || {}, q = st[sec.key] = st[sec.key] || {}, p = f.piece; let msg;
    if (k !== 'T') {
      if (acc >= 95 && !tooMany) { q[k] = true; msg = `${sec.label}, ${HANDS[k].toLowerCase()}: learned.`; } else msg = `${sec.label}, ${HANDS[k].toLowerCase()}: play it once more. 95% without skipping ticks it off.`;
    } else {
      const t = secTempo(f, sec);
      if (acc < 90) { q.c = 0; msg = `Aim for 90 or more at ${T.bpmTxt(p, t)}. Then the next clean runs count.`; }
      else if (r.tempo < t - 0.02) msg = `Clean. Your next tempo here is ${T.bpmTxt(p, t)}.`;
      else {
        q.c = (q.c || 0) + 1;
        if (q.c >= 3) { q.top = Math.max(q.top || 0, t); q.c = 0; if (t >= 1) msg = `3 clean runs at full tempo. ${sec.label} is finished.`; else { q.t = ladder(p, t); msg = `3 clean runs. New tempo: ${T.bpmTxt(p, q.t)}.`; } }
        else msg = `Clean run ${q.c} of 3 at ${T.bpmTxt(p, t)}. After 3 the tempo goes up.`;
      }
    }
    const steps = secSteps(sec), nk = steps.find(x => !secDone(f, sec, x)), nx = nk && !(nk === 'T' && (q.top || 0) >= 0.6) ? { sec, k: nk } : nextStep(f, g);
    return { msg, nx };
  }
  // finger number over note name, low to high
  const fchips = (keys, h) => `<span class="fps ${h}">${keys.map(k => `<span class="fp"><i>${k.f}</i>${esc(k.nm)}</span>`).join('')}</span>`;

  function breakdownTab(f, el, go) {
    reset();
    const p = f.piece, s = T.fs(f.id);
    el.innerHTML = `<div class="paper hidden-render" id="bdscore"></div><div id="bd"></div>`;
    const sc = new T.Score($('#bdscore'), p); $('#bdscore').style.width = '900px'; sc.render();
    const A = analyze(sc, p), bl = A.barLabel;
    const keyName = KEYNAME[p.K] || p.K;
    const handName = h => h === 'R' ? 'Right hand' : 'Left hand';
    const mine = Object.entries(s.bars || {}).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const days = [];
    A.order.forEach((c, i) => { const d = Math.floor(i / 2); (days[d] = days[d] || []).push(c); });
    const bt = T.beatOf(p), tt = x => T.bpmTxt(p, x), low = x => x.replace(/^Bar/, 'bar').replace(/^Upbeat/, 'upbeat');
    const rowHtml = (h, r, ri) => r.items.map((x, ii) => `<li><button class="posrow" data-h="${h}" data-r="${ri}" data-i="${ii}"><span class="pbarno">${ii === 0 ? esc(r.mms.length > 1 ? 'Bars ' + r.mms.map(bl).join(', ') : A.bars(r.mms[0], r.mms[0])) : ''}${x.fresh && x.q.beat ? `<small>${esc(x.q.beat)}</small>` : ''}</span>${fchips(x.keys, h)}<span class="ptxt">${x.fresh ? esc(x.q.move.txt) : ii === 0 && ri === 0 ? 'start here' + (x.name ? ' (' + esc(x.name) + ')' : '') : ''}</span></button></li>`).join('');
    const secHtml = sec => {
      const st = secState(f, sec), t = secTempo(f, sec), steps = secSteps(sec);
      if (sec.same != null) return `<div class="sec same"><b>${esc(sec.label)}</b><span>Same notes as ${esc(sec.sameTxt)}. Nothing new to learn.</span></div>`;
      return `<details class="sec" data-i="${sec.i}"><summary><span class="stitle"><b>${esc(sec.label)}</b><span class="lvl ${sec.level}">${sec.level}</span></span>
          <span class="stempo">Start ${tt(sec.start)} <i>→</i> goal ${tt(1)}</span>
          <span class="sticks">${steps.map(k => `<i class="${secDone(f, sec, k) ? 'on' : ''}">${k === 'T' ? (st.top ? T.beatOf(p).sym + T.bpm(p, st.top) : 'tempo') : { R: 'R', L: 'L', B: 'R+L' }[k]}</i>`).join('')}</span></summary>
        <div class="secbody">
          ${sec.why.length ? `<p class="why2">Watch out: ${esc(sec.why.join('; '))}.</p>` : ''}
          <div class="row wrap secgo">${steps.map((k, i) => `<button class="btn sm ${secDone(f, sec, k) ? 'done' : ''}" data-k="${k}" data-i="${sec.i}">${i + 1}. ${k === 'T' ? 'In time, ' + tt(t) : HANDS[k]}${secDone(f, sec, k) ? ' ✓' : ''}</button>`).join('')}<button class="btn sm ghost" data-hear="${sec.i}">Listen</button></div>
          <div class="kbwrap sm"><div class="seckb"></div></div>
          <div class="poscols">${sec.hands.map(h => `<div><h3>${HANDS[h]}</h3><ol class="poslist">${sec.pos[h].map((r, ri) => rowHtml(h, r, ri)).join('')}</ol></div>`).join('')}</div>
        </div></details>`;
    };
    const nx = nextStep(f, A), tips = f.tips || [];
    el.querySelector('#bd').innerHTML = `
    <div class="bdgrid">
      <section class="card"><h2>At a glance</h2>
        <dl class="glance"><dt>Key</dt><dd>${esc(keyName)}</dd><dt>Time</dt><dd>${esc(p.M)}</dd><dt>Length</dt><dd>${sc.bars - (A.hasPickup ? 1 : 0)} bars${A.hasPickup ? ' + upbeat' : ''}</dd><dt>Hands</dt><dd>${A.hands.length > 1 ? 'Both' : handName(A.hands[0])}</dd>
        ${A.hands.map(h => { const q = A.pos[h][0], n = A.pos[h].length - 1; return `<dt>${h === 'R' ? 'RH' : 'LH'} starts</dt><dd>${fchips(q.keys, h)}<small class="muted">${n ? n + (n === 1 ? ' hand change' : ' hand changes') + ' in the piece' : 'the hand never moves'}</small></dd>`; }).join('')}
        <dt>Source</dt><dd>${esc(p.src || '')}</dd></dl>
      </section>
      <section class="card"><h2>Tempo you need</h2>
        <ul class="tempos"><li><b><i>${bt.sym}</i>${T.bpm(p, A.start)}</b><span>First practice in time. Slow enough for zero mistakes.</span></li><li><b><i>${bt.sym}</i>${Math.ceil(T.bpm(p) * 0.6)}</b><span>Whole piece for ★★</span></li><li class="goalt"><b><i>${bt.sym}</i>${T.bpm(p)}</b><span>Goal: full speed, needed for ★★★</span></li></ul>
        <p class="muted small">Set your metronome to these numbers. One click = one ${bt.name} (${bt.sym}). ★ has no tempo: wait mode waits for you.</p>
        <p class="muted small">Go up about 10% only after 3 clean runs in a row. The app counts them for you.</p>
      </section>
      <section class="card wide secs"><div class="sechead"><div><h2>What to practise <small>section by section</small></h2>
        <p class="muted">Open a section to see its tempo, where each hand goes and which finger plays which key. Tap a row to see it on the keyboard.</p></div>
        ${nx ? `<button class="btn primary" id="bnext"><span>Next: ${esc(stepTxt(f, nx.sec, nx.k))}</span></button>` : '<button class="btn primary" id="bwhole">Play the whole piece →</button>'}</div>
        ${A.secs.map(secHtml).join('')}
      </section>
      <section class="card"><h2>Hard spots <small>start here</small></h2>
        ${A.hard.length ? `<ol class="hard">${A.hard.map(b => `<li><b>${esc(A.bars(b.mm, b.mm))}</b>: ${esc(b.why.join('; '))} <a href="#" class="loop" data-a="${b.mm}" data-b="${Math.min(sc.bars - 1, b.mm + 1)}">practise it</a></li>`).join('')}</ol>` : '<p>No real hard spots. Keep it slow and even.</p>'}
        ${mine.length ? `<h3>Your mistakes so far</h3><ul class="hard">${mine.map(([mm, v]) => `<li><b>${esc(A.bars(+mm, +mm))}</b>: ${Math.round(v)} recent misses <a href="#" class="loop" data-a="${+mm}" data-b="${Math.min(sc.bars - 1, +mm + 1)}">practise it</a></li>`).join('')}</ul>` : ''}
        ${tips.length ? `<h3>Tips</h3><ul class="bul">${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      </section>
      <section class="card"><h2>Symbols in this piece</h2>
        <ul class="syms">${A.sym.map(([n, w, b]) => `<li><b>${esc(n)}</b> — ${esc(w)}${b != null ? ` <span class="muted">(first in ${esc(low(A.bars(b, b)))})</span>` : ''}</li>`).join('')}<li><b>${esc(p.M)}</b> — ${p.M === '6/8' ? 'six eighths, two big beats' : p.M === '3/8' ? 'three eighths, one gentle beat' : p.M === '2/2' ? 'two half-note beats per bar' : p.M.split('/')[0] + ' beats per bar'}</li></ul>
      </section>
      <section class="card wide"><h2>Practice plan <small>10–15 min a day</small></h2>
        <ol class="days">${days.map((d, i) => `<li><b>Day ${i + 1}</b> ${i ? '1 min: replay yesterday\'s sections. ' : ''}${d.map(c => `${esc(c.label)} (${tt(c.start)})`).join(', then ')}: right hand, left hand, together, then in time.</li>`).join('')}<li><b>Day ${days.length + 1}</b> Whole piece in wait mode, both hands (85% for ★). Then one play-along at ${tt(0.7)} without stopping, even through mistakes.</li></ol>
        <details class="moremv"><summary>Why this works</summary>
        <ul class="bul small"><li>Accuracy while practising predicts next-day playing better than time spent or number of repetitions (Duke, Simmons &amp; Cash, 2009), so slow and correct beats fast and messy.</li><li>Hardest part first, while attention is fresh; hands separately first (Chang, <i>Fundamentals of Piano Practice</i>).</li><li>On a mistake: stop, replay just the two notes around it, then the bar.</li><li>Printed finger numbers are kept. Where the score has none, the app works them out from how far each finger pair stretches. If your hand prefers another finger, use it, but always the same one.</li></ul></details>
      </section>
    </div>`;
    const loopGo = o => { T.pendingLoop = o; go('practice'); };
    $$('.loop', el).forEach(x => x.onclick = e => { e.preventDefault(); loopGo({ a: +x.dataset.a, b: +x.dataset.b }); });
    $$('.secgo [data-k]', el).forEach(x => x.onclick = () => loopGo(stepLoop(f, A.secs[+x.dataset.i], x.dataset.k)));
    $$('[data-hear]', el).forEach(x => x.onclick = () => { const q = A.secs[+x.dataset.hear]; loopGo({ a: q.a, b: q.b, hand: 'both', mode: 'listen', tempo: secTempo(f, q) }); });
    if ($('#bnext')) $('#bnext').onclick = () => loopGo(stepLoop(f, nx.sec, nx.k));
    if ($('#bwhole')) $('#bwhole').onclick = () => loopGo({ a: 0, b: sc.bars - 1, hand: 'both' });
    // a section draws its keyboard when it is opened
    $$('details.sec', el).forEach(d => {
      const sec = A.secs[+d.dataset.i]; let kb = null;
      const show = (h, r, i, btn) => { const x = sec.pos[h][r].items[i]; kb.setDown(x.keys.map(k => ({ m: k.m, hand: h, lab: k.f }))); $$('.posrow', d).forEach(b => b.classList.toggle('on', b === btn)); };
      d.addEventListener('toggle', () => {
        if (!d.open || kb) return;
        const ms = sc.notes.filter(n => n.mm >= sec.a && n.mm <= sec.b).map(n => n.midi); let lo = Math.min(...ms) - 2, hi = Math.max(...ms) + 2; while (hi - lo < 23) { lo--; hi++; }
        kb = new T.Piano(d.querySelector('.seckb'), lo, hi, {});
        kb.setDown(sec.hands.flatMap(h => sec.pos[h][0].items[0].keys.map(k => ({ m: k.m, hand: h, lab: k.f }))));
        $$('.posrow', d).forEach(b => b.onclick = () => show(b.dataset.h, +b.dataset.r, +b.dataset.i, b));
      });
    });
    const first = nx && el.querySelector(`details.sec[data-i="${nx.sec.i}"]`) || el.querySelector('details.sec'); if (first) first.open = true;
  }

  // ---------- practice ----------
  function practiceTab(f, el, go) {
    reset();
    const p = f.piece, s = T.fs(f.id);
    const st = Object.assign({ mode: 'wait', hand: 'both', tempo: 0.6, met: true, guide: false, manual: false, playEach: false }, T.practicePrefs || {});
    const want = T.pendingLoop; T.pendingLoop = null;
    if (want) { if (want.mode) st.mode = want.mode; if (want.hand) st.hand = want.hand; if (want.tempo) st.tempo = want.tempo; }
    el.innerHTML = `<div class="practice">
      <div class="pbar card">
        <div class="seg" id="pmode">${[['listen', 'Listen'], ['wait', 'Wait mode'], ['play', 'Play-along']].map(([k, l]) => `<button data-v="${k}" class="${st.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="seg" id="phand"></div>
        <label class="fld">Section <select id="psec"></select></label>
        <label class="fld">Bars <select id="pfrom"></select>–<select id="pto"></select></label>
        <label class="fld tempo">Tempo <input type="range" id="ptempo" min="0.3" max="1.2" step="0.01" value="${st.tempo}"><output id="ptv"></output></label>
        <label class="fld chk"><input type="checkbox" id="pmet" ${st.met ? 'checked' : ''}> Metronome</label>
        <label class="fld chk pw" title="The cursor stays on a note until you press → (or Enter, or Next)."><input type="checkbox" id="pmanual" ${st.manual ? 'checked' : ''}> Also wait for → after each note</label>
        <label class="fld chk pw" title="When the cursor reaches a note, the app plays it once so you hear it before you play it."><input type="checkbox" id="pplay" ${st.playEach ? 'checked' : ''}> Play each note for me</label>
        <label class="fld chk" id="pguidew" title="The app plays your notes with you. With the microphone this run isn't scored, because the app can't tell your piano from its own sound."><input type="checkbox" id="pguide" ${st.guide ? 'checked' : ''}> Play my notes too</label>
        <button class="btn primary" id="pgo">Start</button>
        <button class="btn ghost sm" id="ptest" title="Play a short test sound">🔊</button>
      </div>
      <p class="pdesc" id="pdesc"></p>
      <div class="pstatus"><span id="pmsg"></span><button class="btn sm" id="pskip" hidden title="Right arrow or Enter">Next →</button><span id="pheard" class="pheard"></span><span id="pin"></span></div>
      <div class="scorebox paper"><div id="pscore"></div></div>
      <div class="kbwrap lg"><div class="handnow" id="phands"></div><div id="pkb"></div></div>
      <p class="muted small center" id="pkeys">Space = start / stop · Esc = stop all sound · Computer keys: A W S E D F T G Y H U J K = C4…C5 · Z / X change octave · or tap the keys.</p>
    </div>`;
    const sc = new T.Score($('#pscore'), p).render();
    const hands = [...new Set(sc.notes.map(n => n.hand))];
    $('#phand').innerHTML = (hands.length > 1 ? [['both', 'Both hands'], ['R', 'Right'], ['L', 'Left']] : [[hands[0], hands[0] === 'R' ? 'Right hand' : 'Left hand']]).map(([k, l]) => `<button data-v="${k}" class="${(st.hand === k || hands.length === 1) ? 'on' : ''}">${l}</button>`).join('');
    if (hands.length === 1) st.hand = hands[0];
    const g = T.guide(sc, p), bl = g.bl;
    const opts = Array.from({ length: sc.bars }, (_, i) => `<option value="${i}">${g.hasPickup && i === 0 ? 'upbeat' : bl(i)}</option>`).join('');
    $('#psec').innerHTML = '<option value="all">Whole piece</option>' + g.secs.map(x => `<option value="${x.i}">${esc(x.label)} · ${x.same != null ? 'repeat' : x.level}</option>`).join('') + '<option value="own" hidden>Your own bars</option>';
    $('#pfrom').innerHTML = opts; $('#pto').innerHTML = opts;
    let from = 0, to = sc.bars - 1;
    if (want) { from = want.a; to = want.b; }
    const secNow = () => g.secs.find(x => x.a === from && x.b === to);
    const showRange = () => { $('#pfrom').value = from; $('#pto').value = to; const x = secNow(); $('#psec').value = from === 0 && to === sc.bars - 1 ? 'all' : x ? x.i : 'own'; };
    showRange();
    $('#psec').onchange = e => { const v = e.target.value, x = g.secs[+v]; if (v === 'own') return; from = x ? x.a : 0; to = x ? x.b : sc.bars - 1; setTempo(x ? secTempo(f, x) : Math.max(0.6, g.start)); showRange(); stop(); desc(); preview(); };
    const lo = Math.min(...sc.notes.map(n => n.midi)), hi = Math.max(...sc.notes.map(n => n.midi));
    const span = Math.max(24, hi - lo + 6), mid = (lo + hi) / 2;
    const piano = new T.Piano($('#pkb'), Math.round(mid - span / 2), Math.round(mid + span / 2), {});
    const tv = () => { $('#ptv').textContent = st.mode === 'wait' ? 'your own speed' : T.bpmTxt(p, st.tempo) + ' (' + Math.round(st.tempo * 100) + '%)'; };
    const setTempo = t => { st.tempo = t; $('#ptempo').value = t; tv(); T.practicePrefs = st; };
    tv();
    // where the hands are right now, which finger is on which key, and the next hand move
    const handsNow = step => {
      const hs = st.hand === 'both' ? g.hands : [st.hand], box = $('#phands'); if (!box) return;
      box.innerHTML = hs.map(h => {
        const L = g.pos[h].filter(q => q.notes.some(n => n.mm >= from && n.mm <= to)); if (!L.length) return '';
        let i = 0; L.forEach((q, j) => { if (step && q.start <= step.start + 1e-4) i = j; });
        const q = L[i], nx = L[i + 1], on = step ? step.act.filter(n => n.hand === h).map(n => n.midi) : [], keys = g.keysOf(q.notes.filter(n => n.mm >= from && n.mm <= to));
        return `<div class="hn ${h}"><b>${h === 'R' ? 'Right' : 'Left'}</b><span class="fps ${h}">${keys.map(k => `<span class="fp ${on.includes(k.m) ? 'cur' : ''}"><i>${k.f}</i>${esc(k.nm)}</span>`).join('')}</span><span class="nxt">${nx ? `Next, ${esc(g.bars(nx.mm, nx.mm).replace('Bar', 'bar').replace('Upbeat', 'upbeat'))}${nx.beat ? ' ' + esc(nx.beat) : ''}: ${esc(nx.move.txt)}` : 'No more hand changes'}</span></div>`;
      }).join('');
    };
    const inputMsg = () => { const s = I.status(); $('#pin').innerHTML = s === 'mic' ? '<b class="dot live"></b> Microphone on · <button class="btn ghost sm" id="pmic">Turn off</button>' : s === 'midi' ? '<b class="dot live"></b> MIDI: ' + esc(I.midiNames[0] || 'connected') : '<b class="dot"></b> Microphone off · <button class="btn ghost sm" id="pmic">Turn on</button>'; const b = $('#pmic'); if (b) b.onclick = () => { if (I.mic) I.stopMic(); else I.startMic(); }; };
    inputMsg(); const offIn = T.on('input', inputMsg);
    const seg = (id, key, cb) => $$('#' + id + ' button').forEach(b => b.onclick = () => { st[key] = b.dataset.v; $$('#' + id + ' button').forEach(x => x.classList.toggle('on', x === b)); T.practicePrefs = st; cb && cb(); });
    seg('pmode', 'mode', () => { stop(); sc.clearMarks(); $('#ptempo').disabled = st.mode === 'wait'; tv(); $('#pmsg').textContent = ''; guideVis(); desc(); preview(); });
    seg('phand', 'hand', () => { stop(); preview(); });
    $('#ptempo').disabled = st.mode === 'wait';
    $('#ptempo').oninput = e => { st.tempo = +e.target.value; tv(); T.practicePrefs = st; };
    $('#pmet').onchange = e => { st.met = e.target.checked; T.practicePrefs = st; };
    $('#pguide').onchange = e => { st.guide = e.target.checked; T.practicePrefs = st; };
    $('#pmanual').onchange = e => { st.manual = e.target.checked; T.practicePrefs = st; if (sess) sess.o.manual = st.manual; };
    $('#pplay').onchange = e => { st.playEach = e.target.checked; T.practicePrefs = st; if (sess) sess.o.playEach = st.playEach; };
    function guideVis() { const w = $('#pguidew'); if (w) w.hidden = st.mode !== 'play'; $$('.pw').forEach(x => x.hidden = st.mode !== 'wait'); }
    function desc() {
      const d = $('#pdesc'); if (!d) return; const off = I.status() === 'keys';
      d.innerHTML = { listen: '<b>Listen:</b> the app plays the piece. The keys light up as they sound: blue = right hand, green = left hand.',
        wait: '<b>Wait mode:</b> the lit key is your next note. The app waits until you play it, then moves on.',
        play: '<b>Play-along:</b> the piece keeps moving and you match it. A pale key comes next; press it when it turns solid. You get a score.' }[st.mode]
        + (secNow() && st.mode !== 'wait' ? ` Tempo for ${esc(secNow().label.replace('Bar', 'bar').replace('Upbeat', 'upbeat'))}: <b>${T.bpmTxt(p, secTempo(f, secNow()))}</b>, goal ${T.bpmTxt(p)}.` : '')
        + (off && st.mode !== 'listen' ? ' <span class="need">On a real piano, turn the microphone on so the app can hear you.</span>' : '');
    }
    guideVis(); desc(); const offDesc = T.on('input', desc);
    $('#pfrom').onchange = e => { from = +e.target.value; if (to < from) to = from; showRange(); desc(); preview(); };
    $('#pto').onchange = e => { to = +e.target.value; if (to < from) from = to; showRange(); desc(); preview(); };
    const preview = () => { if (sess) return; sc.clearMarks(); const first = sc.stepsFor(st.hand === 'both' ? hands : [st.hand], from, to)[0]; if (first) { sc.box(first.mm); sc.mark(first.act, 'n-next'); piano.setHints(first.act.map(n => [n.midi, S.settings.labels ? n.fing || '' : ''])); } handsNow(first); };
    let sess = null, t0 = 0;
    preview();
    sc.onClick = el => { const ch = el && el.startChar; const n = sc.notes.find(x => x.ch === ch); if (n && !sess) { T.playNote(n.midi, 0, 0.5); from = n.mm; if (to < from) to = sc.bars - 1; showRange(); preview(); } };
    let heardT = 0;
    const offHeard = I.on(ev => {
      if (!sess) piano.flash(ev.midi, 'heard');
      if (ev.src === 'mic') { const ok = !!(sess && ev.kind !== 'other'); $('#pheard').innerHTML = `Heard <b class="${ok ? 'ok' : ev.kind === 'other' ? 'bad' : ''}">${T.name(ev.midi)}</b>`; heardT = performance.now(); }
    });
    // skip a note the microphone missed; the button shows after 3 s on one step
    let skips = 0;
    const skipNow = () => {
      if (!(sess && sess.skip && st.mode === 'wait')) return;
      sess.skip(); if (!st.manual) $('#pskip').hidden = true; skips++;
      if (skips === 2 && I.mic && !st.manual) offerSound();
    };
    // the microphone isn't hearing the piano: offer play-along with sound (notes + metronome, no mic needed)
    const offerSound = () => {
      if ($('#psound')) return;
      const d = document.createElement('div'); d.className = 'psound card'; d.id = 'psound';
      d.innerHTML = `<b>The microphone isn't hearing your piano well.</b> Play along with sound instead: the app plays the notes and the metronome, you play with it. <button class="btn primary sm" id="psgo">Play along with sound</button> <button class="btn ghost sm" id="psx">Keep waiting</button>`;
      $('.pstatus').after(d);
      $('#psx').onclick = () => d.remove();
      $('#psgo').onclick = () => { d.remove(); stop(); st.mode = 'play'; st.guide = true; st.met = true; T.practicePrefs = st; $$('#pmode button').forEach(b => b.classList.toggle('on', b.dataset.v === 'play')); $('#pguide').checked = true; $('#pmet').checked = true; guideVis(); desc(); startStop(); };
    };
    $('#pskip').onclick = skipNow;
    let watch = setInterval(() => {
      const b = $('#pskip'); if (!b) return clearInterval(watch);
      b.hidden = !(sess && st.mode === 'wait' && sess.skip && (st.manual || (T.now() - (sess.stepT || T.now()) > 3)));
      b.textContent = st.manual ? 'Next →' : I.mic ? 'Didn’t hear it? Skip →' : 'Next →';
      if (I.mic && performance.now() - heardT > 4000 && (I.level || 0) > (S.settings.gate || 0.0025) * 2) $('#pheard').textContent = 'Listening…';
      if (I.mic && sess && performance.now() - heardT > 5000 && (I.level || 0) < (S.settings.gate || 0.0025) && T.now() - (sess.stepT || T.now()) > 4) $('#pheard').textContent = 'Can’t hear the piano — move the laptop closer, or try Settings → Microphone check';
    }, 300);
    const stop = () => { if (sess) { const s2 = sess; sess = null; s2.stop(); } };
    // status line, notes and keyboard all in view, below whatever bars are pinned to the top
    const fit = () => {
      const ps = $('.practice .pstatus'), sb = $('.practice .scorebox'), kb = $('.practice .kbwrap'), bar = $('.practice .pbar'), hd = $('#hdr'); if (!ps || !sb) return;
      const pin = e => { const c = e && getComputedStyle(e); return c && (c.position === 'sticky' || c.position === 'fixed') ? (parseFloat(c.top) || 0) + e.offsetHeight : 0; };
      const top = Math.max(pin(hd), pin(hd && hd.parentElement), pin(bar)) + 8;
      sb.style.maxHeight = Math.max(150, innerHeight - top - ps.offsetHeight - kb.offsetHeight - 14) + 'px';
      window.scrollTo({ top: ps.getBoundingClientRect().top + scrollY - top, behavior: 'smooth' });
    };
    if (want) setTimeout(() => { if ($('#pscore') && !sess) { fit(); preview(); } }, 60);   // came here for certain bars: show them
    const startStop = () => {
      if (sess) return stop();
      T.audio(); sc.clearMarks();
      const hs = st.hand === 'both' ? hands : [st.hand];
      t0 = performance.now();
      $('#pgo').textContent = 'Stop'; $('#pgo').classList.add('stop');
      sess = new T.Session(sc, { mode: st.mode, hands: hs, from, to, tempoPct: st.tempo, metronome: st.met, guide: st.guide, manual: st.mode === 'wait' && st.manual, playEach: st.mode === 'wait' && st.playEach, piano,
        onStepDone: () => { $('#pmsg').textContent = '✓ Right. Press → (or Enter) for the next note.'; },
        onStep: (i, n) => { if (T._sess && T._sess.steps) handsNow(T._sess.steps[i]); $('#pmsg').textContent = (st.mode === 'wait' ? 'Waiting for you · ' : st.mode === 'listen' ? 'Playing · ' : 'Play along · ') + 'step ' + (i + 1) + ' of ' + n + (st.mode === 'play' && sess ? ` · ✓ ${sess.res.perfect + sess.res.good} hit · ${sess.res.missed} missed` : ''); },
        onCount: n => { $('#pmsg').textContent = (st.mode === 'play' ? 'Get ready… ' : '') + n; },
        onEnd: (res, ss) => {
          const mins = (performance.now() - t0) / 60000; T.day().min += mins; T.save();
          $('#pgo').textContent = 'Start'; $('#pgo').classList.remove('stop'); sess = null;
          if (st.mode === 'listen') { $('#pmsg').textContent = res.done ? 'Now you try: switch to Wait mode.' : 'Stopped.'; preview(); return; }
          const full = from === 0 && to === sc.bars - 1, all = hs.length === hands.length;
          const finished = st.mode === 'wait' ? res.correct >= res.total : res.done;
          if (!finished) { $('#pmsg').textContent = 'Stopped.'; preview(); return; }
          if (st.mode === 'play' && I.status() === 'keys' && !res.correct && !res.wrong) { $('#pmsg').textContent = 'Done, but I heard no notes from you. Turn the microphone on (or tap the keys) and try again to get a score.'; return; }
          if (ss && ss.unscored) { $('#pmsg').textContent = 'Played along with sound. Not scored: the app can’t hear you over its own notes. Untick “Play my notes too” to be scored.'; return; }
          results(f, sc, { mode: st.mode, res, full, all, tempo: st.tempo, from, to, hands: hs, again: () => { preview(); startStop(); }, go: o => { T.pendingLoop = o; go('practice'); } });
        } });
      T._sess = sess; sess.start();
      if (sess && !sess.alive) { sess = null; $('#pgo').textContent = 'Start'; $('#pgo').classList.remove('stop'); }
      fit();
    };
    $('#pgo').onclick = startStop;
    $('#ptest').onclick = async () => { const r = await T.testSound(); T.toast(r.state === 'running' ? 'Test sound playing through ' + r.speaker + '. Silent? Check the Windows volume, or Settings → Speaker.' : 'Sound not allowed yet — click again.'); };
    T.onSpace = null;
    const spaceKey = e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); startStop(); } else if ((e.code === 'ArrowRight' || e.code === 'Enter' || e.code === 'NumpadEnter') && sess) { e.preventDefault(); skipNow(); } };
    window.addEventListener('keydown', spaceKey);
    let rt; const onR = () => { if (sess) return; clearTimeout(rt); rt = setTimeout(() => { sc.render(); preview(); }, 250); };
    window.addEventListener('resize', onR);
    cleanup = () => { stop(); offIn(); offDesc(); offHeard(); clearInterval(watch); window.removeEventListener('keydown', spaceKey); window.removeEventListener('resize', onR); };
  }

  function results(f, sc, r) {
    const s = T.fs(f.id), res = r.res;
    const acc = r.mode === 'wait' ? T.waitAcc(res) : T.scoreOf(res);
    let earn = 0;
    const skipped = res.skipped || 0, tooMany = r.mode === 'wait' && skipped > 0.2 * (res.total || 1);
    if (r.full && r.all && !tooMany) {
      if (r.mode === 'wait' && acc >= 85) earn = 1;
      if (r.mode === 'play' && r.tempo >= 0.6 && acc >= 80) earn = 2;
      if (r.mode === 'play' && r.tempo >= 1 && acc >= 90) earn = 3;
    }
    const wasCleared = cleared(f), before = s.stars || 0;
    let xp = r.mode === 'wait' ? (acc >= 85 ? 10 : 5) : (acc >= 80 ? 15 : 8);
    if (earn > before) { xp += 25 * (earn - before); s.stars = earn; }
    s.best[r.mode] = Math.max(s.best[r.mode] || 0, acc);
    s.bars = s.bars || {};
    for (const k of Object.keys(s.bars)) s.bars[k] *= 0.6;
    for (const [mm, c] of Object.entries(res.bars)) s.bars[mm] = (s.bars[mm] || 0) + c;
    const nowCleared = cleared(f);
    if (nowCleared) s.skipped = false;
    if (!wasCleared && nowCleared) { xp += f.boss ? 80 : 40; s.review = { due: T.today(2), ivl: 2 }; }
    else if (s.review && s.review.due <= T.today() && r.full && acc >= 85) { s.review.ivl = Math.min(60, s.review.ivl * 2); s.review.due = T.today(s.review.ivl); xp += 10; T.toast('Review done — next in ' + s.review.ivl + ' days'); }
    const cr = secCredit(f, sc, r, acc, tooMany);
    T.day().runs++; T.save(); T.addXP(xp, r.mode === 'wait' ? 'wait-mode run' : 'play-along');
    T.logRun({ k: r.mode, id: f.id, n: f.n, lib: !!f.lib, acc, tempo: r.tempo, full: !!(r.full && r.all), stars: s.stars || 0, earn });
    const worst = Object.entries(res.bars).sort((a, b) => b[1] - a[1])[0];
    const bl = mm => ((sc.vo.getPickupLength && sc.vo.getPickupLength()) > 0 ? mm : mm + 1);
    const heat = Array.from({ length: sc.bars }, (_, i) => `<i title="Bar ${bl(i)}: ${res.bars[i] || 0}" style="--h:${Math.min(1, (res.bars[i] || 0) / 3)}" class="${i < r.from || i > r.to ? 'off' : ''}"></i>`).join('');
    const timing = res.deltas && res.deltas.length ? (() => { const m = res.deltas.reduce((a, b) => a + b, 0) / res.deltas.length; return Math.abs(m) < 0.03 ? 'Timing: right on the beat.' : m > 0 ? `Timing: you play about ${Math.round(m * 1000)} ms late on average.` : `Timing: you rush about ${Math.round(-m * 1000)} ms ahead.`; })() : '';
    const nextF = f.lib || f.custom ? null : T.FLOORS[f.n];
    const have = s.stars || 0, why = tooMany ? `You skipped ${skipped} of ${res.total} notes, so this run doesn't count for a star. If the microphone keeps missing notes, try Settings → Microphone check.` : (!r.full || !r.all) ? (cr ? '' : 'Stars count only for the whole piece with all hands.') : (r.mode === 'wait' && have < 1 && earn < 1) ? 'Need 85% for ★.' : (r.mode === 'play' && have < 2 && earn < 2) ? 'Need ≥ 80 at ≥ 60% tempo for ★★.' : (r.mode === 'play' && have < 3 && earn < 3) ? '★★★ needs ≥ 90 at 100% tempo.' : '';
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="mbox card">
      <small class="eyebrow">${r.mode === 'wait' ? 'Wait mode' : 'Play-along at ' + Math.round(r.tempo * 100) + '%'}</small>
      <div class="big">${acc}<span>${r.mode === 'wait' ? '% accurate' : ' / 100'}</span></div>
      ${stars(s.stars || 0)}
      <p>${r.mode === 'wait' ? `${res.correct} right notes, ${res.wrong} wrong.` : `${res.perfect} on the beat, ${res.good} a little off, ${res.missed} missed, ${res.wrong} extra.`} ${esc(timing)}</p>
      ${cr ? `<p class="secmsg"><b>${esc(cr.msg)}</b></p>` : ''}${why ? `<p class="muted">${esc(why)}</p>` : ''}
      ${!wasCleared && nowCleared ? `<p class="win">${f.lib || f.custom ? 'Learned — ' + esc(f.title) + ' is now in your repertoire.' : 'Floor cleared' + (nextF ? ' — Floor ' + nextF.n + ' is open.' : ' — you reached the top. You are an intermediate pianist.')}</p>` : ''}
      <div class="heat" aria-label="Mistakes per bar">${heat}</div><small class="muted">Mistakes per bar</small>
      <div class="row">
        <button class="btn ghost" data-a="again">Again</button>
        ${worst ? `<button class="btn ghost" data-a="loop">Loop bar ${bl(+worst[0])}</button>` : ''}
        ${cr && cr.nx ? `<button class="btn primary" data-a="step">Next: ${esc(stepTxt(f, cr.nx.sec, cr.nx.k))}</button>` : cr ? '<button class="btn primary" data-a="whole">Play the whole piece →</button>' : nowCleared && nextF ? `<button class="btn primary" data-a="next">Floor ${nextF.n} →</button>` : f.lib && nowCleared ? '<button class="btn primary" data-a="room">More pieces →</button>' : '<button class="btn primary" data-a="close">Close</button>'}
      </div></div>`;
    document.body.appendChild(m);
    m.onclick = e => {
      const a = e.target.dataset && e.target.dataset.a; if (!a && e.target !== m) return;
      m.remove();
      if (a === 'next') location.hash = 'floor-' + nextF.n;
      else if (a === 'room') location.hash = 'pieces-w' + f.w;
      else if (a === 'loop') r.go({ a: +worst[0], b: Math.min(sc.bars - 1, +worst[0] + 1) });
      else if (a === 'step') r.go(stepLoop(f, cr.nx.sec, cr.nx.k));
      else if (a === 'whole') r.go({ a: 0, b: sc.bars - 1, hand: 'both', mode: 'wait' });
      else if (a === 'again') r.again();
    };
  }

  function statsView() { reset(); if (T.statsView) { const r = T.statsView(app()); if (r) cleanup = r; } }

  // ================= PIECES (music rooms) =================
  function piecesView(arg) {
    reset();
    const lib = libFloors(), wFocus = /^w\d$/.test(arg || '') ? +arg.slice(1) : 0;
    const learned = lib.filter(cleared).length, open = lib.filter(unlocked).length;   // "open" = at or below J's level
    const NAMES = { C: 'C major', G: 'G major', D: 'D major', F: 'F major', Bm: 'B minor', Gm: 'G minor', Am: 'A minor', Em: 'E minor' };
    const sec = T.WINGS.map(wg => {
      const room = lib.filter(f => f.w === wg.n); if (!room.length) return '';
      const op = wingOpen(wg.n);
      return `<section class="roomsec" id="room-w${wg.n}">
        <header><div><small class="eyebrow">Wing ${wg.n} · ${esc(wg.level)}</small><h2>${esc(wg.name)}</h2></div><span class="muted">${room.filter(cleared).length} / ${room.length} learned${op ? '' : ' · above your level so far'}</span></header>
        <div class="piecegrid">${room.map(f => { const p = f.piece, st = S.floors[f.id] || {}; const bars = (p.voices[0].m.match(/\|/g) || []).length;
          return `<a class="card piece ${cleared(f) ? 'done' : ''}" href="#floor-${f.n}">
            <b>${esc(p.title)}</b><small>${esc(p.by)}</small>
            <span class="pmeta"><i>${esc(NAMES[p.K] || p.K)}</i><i>${esc(p.M)}</i><i>${bars} bars</i><i>${T.bpmTxt(p)}</i>${p.src && p.src.startsWith('Mutopia') ? '<i title="' + esc(p.src) + '">Original score</i>' : ''}</span>
            <span class="pst">${stars(st.stars || 0)}</span></a>`; }).join('')}</div></section>`;
    }).join('');
    app().innerHTML = `<div class="page pieces">
      <div class="phead"><h1>Pieces</h1><button class="btn primary" id="pimp">Import a sheet</button></div>
      ${S.custom.length ? `<section class="roomsec" id="room-own"><header><div><small class="eyebrow">Only on this device</small><h2>Your own pieces</h2></div><span class="muted">${S.custom.length} piece${S.custom.length > 1 ? 's' : ''}</span></header>
        <div class="piecegrid">${S.custom.map((c, i) => { const st = S.floors[c.id] || {}, p = c.piece; return `<div class="card piece own"><a href="#floor-${100 + i}"><b>${esc(c.title)}</b><small>${esc(p.by || '')}</small>
          <span class="pmeta"><i>${esc(p.K)}</i><i>${esc(p.M)}</i>${c.imported ? '<i>Imported</i>' : ''}</span></a><span class="pst">${stars(st.stars || 0)}<button class="btn ghost sm" data-rm="${i}">Remove</button></span></div>`; }).join('')}</div></section>` : ''}
      <p class="lede">More music for every level of the tower. Pieces are optional: each one earns stars and XP, and every piece you play at ★ joins your repertoire. Practise them exactly like a floor — breakdown, wait mode, play-along.</p>
      <div class="kpis inline"><div><b>${lib.length}</b><span>pieces</span></div><div><b>${open}</b><span>at your level</span></div><div><b>${learned}</b><span>learned</span></div></div>
      ${sec}
      <p class="muted small credits">Pieces marked “Original score” are the composer’s own notes, converted from engravings by the <a href="https://www.mutopiaproject.org" target="_blank" rel="noopener">Mutopia Project</a> volunteers (public domain / CC licences — each piece lists its source). The others are simple arrangements of public-domain tunes.</p>
    </div>`;
    if (wFocus) { const el = $('#room-w' + wFocus); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); }
    $('#pimp').onclick = () => importDialog();
    $$('[data-rm]').forEach(b => b.onclick = e => { e.preventDefault(); const c = S.custom[+b.dataset.rm]; if (!c || !confirmRemove(c.title)) return; S.custom.splice(+b.dataset.rm, 1); T.save(); piecesView(); });
  }
  const confirmRemove = title => window.confirm ? window.confirm('Remove "' + title + '" from this device? Its stars are removed too.') : true;

  // ---------- import a sheet you own (MIDI / MusicXML) ----------
  function importDialog() {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="mbox card importbox" role="dialog" aria-label="Import a sheet">
      <h2>Import a sheet</h2>
      <p class="muted">A MIDI (.mid) or MusicXML (.musicxml, .xml, .mxl) file of a piece you own — for example the download that comes with sheet music from Musicnotes or MuseScore. The file is read in this browser and the piece is saved only on this device. Nothing is uploaded.</p>
      <label class="drop" id="idrop"><input type="file" id="ifile" accept=".mid,.midi,.xml,.musicxml,.mxl"><b>Choose a file</b><span>or drop it here</span></label>
      <p class="err" id="ierr" role="alert"></p>
      <div id="iform" hidden>
        <div class="iform"><label class="fld">Title <input class="inp" id="ititle"></label><label class="fld">Composer <input class="inp" id="iby" placeholder="optional"></label>
        <label class="fld">Tempo (beats per minute) <input class="inp" id="itempo" type="number" min="30" max="200"></label>
        <label class="fld" id="ipickw">Starts with a pickup of <select id="ipick"><option value="0">no pickup</option><option value="1">1 beat</option><option value="2">2 beats</option><option value="3">3 beats</option><option value="0.5">½ beat</option></select></label>
        <label class="fld chk"><input type="checkbox" id="iswap"> Swap hands (if the right and left hand came out the wrong way round)</label></div>
        <p class="muted small" id="iinfo"></p>
        <div class="paper iprev" id="iprev"></div>
      </div>
      <div class="row ibtns"><button class="btn ghost" data-a="close">Cancel</button><button class="btn primary" id="iadd" disabled>Add to my pieces</button></div></div>`;
    document.body.appendChild(m);
    let sc = null, piece = null;
    const close = () => m.remove();
    m.onclick = e => { if (e.target === m || (e.target.dataset && e.target.dataset.a === 'close')) close(); };
    const build = () => {
      if (!sc) return;
      const beat = 1920 / sc.ts[1], pk = sc.kind === 'MIDI' ? Math.round(+$('#ipick').value * beat) : sc.pickup;
      try {
        piece = T.importer.toPiece(sc, { title: $('#ititle').value.trim(), by: $('#iby').value.trim() || 'Imported sheet', tempo: +$('#itempo').value, pickup: pk, swap: $('#iswap').checked });
        const nR = sc.notes.filter(n => (n.hand === 'R') !== $('#iswap').checked).length, nL = sc.notes.length - nR;
        $('#iinfo').textContent = `${sc.kind} · ${sc.notes.length} notes (right hand ${nR}, left hand ${nL}) · ${piece.bars} bars · ${piece.M} · key ${piece.K.replace('b', '♭').replace('#', '♯').replace(/m$/, ' minor')}${sc.repeats ? ' · repeats are played once' : ''}${sc.kind === 'MIDI' ? ' · MIDI has no written spelling, so check sharps/flats against your copy' : ''}`;
        $('#iprev').innerHTML = ''; ABCJS.renderAbc($('#iprev'), T.buildAbc(piece, { title: false }).abc, { staffwidth: Math.max(300, $('#iprev').clientWidth - 30), scale: 0.8, foregroundColor: '#1b1814', wrap: { minSpacing: 1.6, maxSpacing: 2.7, preferredMeasuresPerLine: 4 } });
        $('#iadd').disabled = false; $('#ierr').textContent = '';
      } catch (err) { piece = null; $('#iadd').disabled = true; $('#ierr').textContent = err.message; }
    };
    const load = async file => {
      $('#ierr').textContent = ''; $('#iform').hidden = true; $('#iadd').disabled = true;
      try {
        sc = await T.importer.readFile(file);
        $('#ititle').value = sc.title; $('#itempo').value = sc.tempo; $('#ipickw').hidden = sc.kind !== 'MIDI'; $('#ipick').value = '0'; $('#iswap').checked = false;
        $('#iform').hidden = false; build();
      } catch (err) { sc = null; $('#ierr').textContent = err.message || 'This file could not be read.'; }
    };
    $('#ifile').onchange = e => { if (e.target.files[0]) load(e.target.files[0]); };
    const dz = $('#idrop');
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) load(f); };
    ['#ititle', '#iby', '#itempo', '#ipick', '#iswap'].forEach(q => { $(q).onchange = build; });
    $('#iadd').onclick = () => {
      if (!piece) return;
      const title = $('#ititle').value.trim() || piece.title;
      const tips = ['Imported from your own ' + sc.kind + ' file — check a few bars against your printed copy.', 'Use the Bars selector in Practice to learn it in 2–4-bar chunks, hardest first.'];
      const id = 'c' + Date.now();
      S.custom.push({ id, title, piece: Object.assign(piece, { title }), tips, imported: true });
      T.save();
      let saved = false; try { saved = Object.keys(localStorage).some(k => (localStorage.getItem(k) || '').includes('"' + id + '"')); } catch (e) { }
      close();
      if (!saved) T.toast('Saved for this session — the browser storage looks full, so it may not survive a restart.');
      location.hash = 'floor-' + (100 + S.custom.length - 1) + '-breakdown';
    };
    T._importDialog = { load };
  }

  // ================= DRILLS =================
  function drillsView(which) {
    reset();
    const list = [['rush', 'Note Rush', 'A note appears — play it. 60 seconds. Trains reading, especially treble clef.'], ['ear', 'Interval Ear', 'Hear two notes, name the distance. 10 rounds.'], ['chord', 'Chord Builder', 'See a chord name, play it in any position. 10 rounds.'], ['rhythm', 'Rhythm Tap', 'Read a one-bar rhythm and tap it (space, a key, or the pad).']];
    if (!which) {
      const rs = T.runnerSummary ? T.runnerSummary() : null, cs = T.climbSummary ? T.climbSummary() : null;
      app().innerHTML = `<div class="page"><h1>Games</h1><p class="lede">Play with the skills that take longest: reading notes fast, playing scales cleanly, hearing intervals, finding chords, keeping time.</p>
      <div class="gamegrid">
        <a class="card game feat runner-card" href="#runner"><small class="eyebrow">Sight-reading arcade</small><h2>Staff Runner</h2><p>Notes race along the staff toward the gate. Play each one before it gets there. Ten levels from C position to key signatures.</p><small class="muted">${rs ? esc(rs) : 'New'}</small><span class="gart" aria-hidden="true"><i></i><i></i><i></i><b></b></span></a>
        <a class="card game feat climb-card" href="#climb"><small class="eyebrow">Technique game</small><h2>Scale Climb</h2><p>Scales, arpeggios and chords in every key. Climb the mountain note by note, collect medals around the circle of fifths.</p><small class="muted">${cs ? esc(cs) : ''}</small></a>
      </div>
      <h2 class="sech">Quick drills</h2>
      <div class="drillgrid">${list.map(([k, t, d]) => `<a class="card drill" href="#drill-${k}"><h2>${t}</h2><p>${d}</p><small class="muted">${S.drills[k] ? 'Best: ' + S.drills[k] : 'Not played yet'}</small></a>`).join('')}</div></div>`;
      return;
    }
    const item = list.find(x => x[0] === which); if (!item) { location.hash = 'drills'; return; }
    app().innerHTML = `<div class="page"><a class="back" href="#drills">← Games</a><h1>${item[1]}</h1><p class="lede">${item[2]}</p><div id="drill"></div></div>`;
    ({ rush: rushDrill, ear: earDrill, chord: chordDrill, rhythm: rhythmDrill })[which]($('#drill'));
  }
  const best = (k, v) => { const b = parseFloat(S.drills[k]) || 0; if (v > b) { S.drills[k] = v; T.save(); return true; } return false; };

  function rushDrill(el) {
    const ranges = { 'treble-c': ['treble', 60, 67, 'C position'], 'treble': ['treble', 62, 79, 'Treble staff'], 'treble-ledger': ['treble', 55, 84, 'Treble + ledger lines'], 'bass-c': ['bass', 48, 55, 'C position (bass)'], 'bass': ['bass', 43, 57, 'Bass staff'], 'grand': ['grand', 43, 79, 'Both clefs'] };
    el.innerHTML = `<div class="card"><div class="row wrap"><label class="fld">Range <select id="rr">${Object.entries(ranges).map(([k, v]) => `<option value="${k}">${v[3]}</option>`).join('')}</select></label><button class="btn primary" id="rgo">Start (60 s)</button><span class="rstat" id="rs"></span></div>
      <div class="paper rush" id="rnote"></div><div class="kbwrap"><div id="rkb"></div></div></div>`;
    const kb = new T.Piano($('#rkb'), 41, 84, {});
    let run = null;
    $('#rgo').onclick = () => {
      if (run) return;
      const [clef, lo, hi] = ranges[$('#rr').value]; let target = 0, ok = 0, bad = 0, endAt = performance.now() + 60000;
      const next = () => { let m; do { m = lo + Math.floor(Math.random() * (hi - lo + 1)); } while (T.isBlack(m) || m === target); target = m; const c = clef === 'grand' ? (m < 60 ? 'bass' : 'treble') : clef; miniStaff($('#rnote'), T.staffAbc([m], c), 2.2); I.expect([m]); };
      run = I.on(ev => { const hit = ev.midi === target || (ev.src === 'mic' && S.settings.lenient && ev.midi % 12 === target % 12); if (hit) { ok++; kb.flash(ev.midi, 'ok'); next(); } else { bad++; kb.flash(ev.midi, 'bad'); } });
      next(); T.audio();
      const tick = () => { const left = Math.max(0, endAt - performance.now()); $('#rs').textContent = `${Math.ceil(left / 1000)} s · ${ok} right · ${bad} wrong`; if (left > 0 && run) requestAnimationFrame(tick); else finish(); };
      const finish = () => { if (!run) return; run(); run = null; I.expect([]); const rec = best('rush', ok); T.day().min += 1; T.day().runs++; T.save(); T.addXP(Math.max(3, ok), 'Note Rush'); $('#rs').textContent = `${ok} notes in 60 s${rec ? ' — new best!' : ''} · ${bad} wrong`; };
      requestAnimationFrame(tick);
    };
    cleanup = () => { if (run) run(); run = null; I.expect([]); };
  }

  function earDrill(el) {
    const IV = [[2, 'Major 2nd'], [3, 'Minor 3rd'], [4, 'Major 3rd'], [5, 'Perfect 4th'], [7, 'Perfect 5th'], [9, 'Major 6th'], [12, 'Octave']];
    let round = 0, ok = 0, cur = null;
    el.innerHTML = `<div class="card center"><p class="rstat" id="es">Round 1 of 10</p><button class="btn primary big" id="eplay">Play interval</button><div class="opts" id="eo">${IV.map(([s, n]) => `<button class="opt" data-s="${s}">${n}</button>`).join('')}</div><p id="ewhy"></p></div>`;
    const newQ = () => { if (!$('#es')) return; const root = 57 + Math.floor(Math.random() * 12); cur = { root, s: IV[Math.floor(Math.random() * IV.length)][0] }; play(); };
    const play = () => { const t = T.audio().currentTime + 0.05; T.playNote(cur.root, t, 0.6); T.playNote(cur.root + cur.s, t + 0.7, 0.8); };
    $('#eplay').onclick = () => { if (!cur) newQ(); else play(); };
    $$('#eo .opt').forEach(b => b.onclick = () => {
      if (!cur) return; const right = +b.dataset.s === cur.s; if (right) ok++;
      $('#ewhy').innerHTML = right ? '<b class="ok">Right.</b>' : `<b class="no">It was ${cur.s === 12 ? 'an' : 'a'} ${IV.find(x => x[0] === cur.s)[1].replace('Octave', 'octave')}.</b> ${cur.s === 7 ? 'Tip: the 5th sounds open and hollow (Twinkle, Twinkle).' : cur.s === 5 ? 'Tip: the 4th is "Here comes the bride".' : cur.s === 12 ? 'Tip: the octave sounds like the same note, higher.' : ''}`;
      round++; cur = null;
      if (round >= 10) { best('ear', ok); T.addXP(ok * 2, 'Interval Ear'); T.day().runs++; T.save(); $('#es').textContent = `${ok} / 10 — ${ok >= 8 ? 'great ears' : 'keep going'}`; round = 0; ok = 0; }
      else { $('#es').textContent = `Round ${round + 1} of 10 · ${ok} right`; setTimeout(newQ, 900); }
    });
  }

  function chordDrill(el) {
    const CH = [['C major', [0, 4, 7]], ['F major', [5, 9, 0]], ['G major', [7, 11, 2]], ['A minor', [9, 0, 4]], ['D minor', [2, 5, 9]], ['E minor', [4, 7, 11]], ['D major', [2, 6, 9]], ['G7', [7, 11, 2, 5]], ['A major', [9, 1, 4]], ['E major', [4, 8, 11]], ['C7', [0, 4, 7, 10]], ['B♭ major', [10, 2, 5]]];
    let round = 0, ok = 0, cur = null, buf = [], timer = null, tries = 0;
    el.innerHTML = `<div class="card center"><p class="rstat" id="cs">Round 1 of 10</p><div class="chordname" id="cn">—</div><p class="muted">Play all the notes together (any inversion or octave).</p><div class="row center"><button class="btn primary" id="cgo">Start</button><button class="btn ghost" id="chint">Show me</button></div><div class="kbwrap"><div id="ckb"></div></div><p id="cwhy"></p></div>`;
    const kb = new T.Piano($('#ckb'), 48, 76, {});
    const newQ = () => { if (!$('#cn')) return; cur = CH[Math.floor(Math.random() * Math.min(CH.length, 6 + round))]; tries = 0; $('#cn').textContent = cur[0]; kb.setHints([]); $('#cwhy').textContent = ''; I.expect(cur[1].map(pc => 60 + pc)); };
    const judge = () => {
      if (!$('#cwhy') || !cur) return; const pcs = new Set(buf.map(m => m % 12)); buf = [];
      const need = new Set(cur[1]); const good = [...need].every(x => pcs.has(x)) && [...pcs].every(x => need.has(x));
      if (good) { ok++; round++; $('#cwhy').innerHTML = '<b class="ok">Yes!</b>'; if (round >= 10) { best('chord', ok); T.addXP(ok * 2, 'Chord Builder'); T.day().runs++; T.save(); $('#cs').textContent = `${ok} / 10`; cur = null; round = 0; ok = 0; return; } $('#cs').textContent = `Round ${round + 1} of 10 · ${ok} right`; setTimeout(newQ, 700); }
      else { tries++; $('#cwhy').innerHTML = `<b class="no">Heard ${[...pcs].map(pc => T.pcName(pc)).join(' ')}.</b> ${tries >= 2 ? 'Tap "Show me" for a hint.' : 'Try again.'}`; }
    };
    const off = I.on(ev => { if (!cur) return; buf.push(ev.midi); kb.flash(ev.midi, 'heard'); clearTimeout(timer); timer = setTimeout(judge, 650); });
    $('#cgo').onclick = () => { T.audio(); newQ(); };
    $('#chint').onclick = () => { if (!cur) return; const root = 60 + cur[1][0]; kb.setHints(cur[1].map((pc, i) => [root + ((pc - cur[1][0] + 12) % 12), ['R', '3', '5', '7'][i]])); round++; $('#cs').textContent = `Round ${round + 1} of 10 · ${ok} right (hint used)`; };
    cleanup = () => { off(); I.expect([]); clearTimeout(timer); };
  }

  function rhythmDrill(el) {
    const P = [['B4 B4', 'halves'], ['B2 B2 B2 B2', 'quarters'], ['B2 B2 B4', 'quarters + half'], ['B B B2 B2 B2', 'eighths'], ['B3 B B2 B2', 'dotted quarter'], ['B2 z2 B2 B2', 'quarter rest'], ['B B B B B2 B2', 'eighth pairs'], ['B2 B B2 B B2', 'syncopation'], ['(3BBB (3BBB B4', 'triplets'], ['BBBB B2 B2', 'mixed eighths'], ['B6 B2', 'dotted half + quarter'], ['B B2 B B2 B2', 'off-beats']];
    let pat = null, taps = [], T0 = 0, run = false;
    el.innerHTML = `<div class="card center"><div class="row center wrap"><button class="btn primary" id="tnew">New rhythm</button><button class="btn" id="tgo">Tap it (4 clicks count-in)</button></div><div class="paper rush" id="trh"></div><button class="pad" id="tpad">TAP</button><div class="tline" id="tline"></div><p id="twhy" class="muted">Tap with space, the pad, or any piano key.</p></div>`;
    const level = Math.max(...T.FLOORS.filter(f => (S.floors[f.id] || {}).quiz).map(f => f.w), 1);
    const pool = P.slice(0, Math.min(P.length, 4 + level * 2));
    const draw = () => miniStaff($('#trh'), `X:1\nM:4/4\nL:1/8\nK:C clef=perc\n${pat[0]} |]`, 1.8);
    const onsets = () => { const div = document.createElement('div'); div.style.cssText = 'position:absolute;left:-9999px;width:500px'; document.body.appendChild(div); const vo = ABCJS.renderAbc(div, `X:1\nM:4/4\nL:1/8\nK:C\n${pat[0]} |]`)[0]; const seq = vo.setUpAudio({}); div.remove(); return seq.tracks[0].filter(e => e.cmd === 'note').map(e => e.start); };
    $('#tnew').onclick = () => { pat = pool[Math.floor(Math.random() * pool.length)]; draw(); $('#tline').innerHTML = ''; $('#twhy').textContent = 'Pattern: ' + pat[1]; };
    const tap = () => { if (!run) return; taps.push(T.now()); const p = document.createElement('i'); $('#tpad').classList.add('hit'); setTimeout(() => $('#tpad').classList.remove('hit'), 90); };
    $('#tpad').onpointerdown = e => { e.preventDefault(); tap(); };
    const off = I.on(() => tap());
    T.onSpace = tap;
    $('#tgo').onclick = () => {
      if (!pat) $('#tnew').onclick(); if (run) return;
      const c = T.audio(), beat = 60 / 80, start = c.currentTime + 0.2; for (let b = 0; b < 4; b++) T.click(start + b * beat, b === 0);
      T0 = start + 4 * beat; taps = []; run = true;
      for (let b = 0; b < 4; b++) T.click(T0 + b * beat, false);
      setTimeout(() => {
        run = false; if (!$('#tline')) return; const exp = onsets().map(s => T0 + s * 4 * beat);
        const used = new Set(); let hits = 0, err = 0;
        const marks = exp.map(t => { let bi = -1, bd = 1; taps.forEach((x, i) => { const d = Math.abs(x - t); if (!used.has(i) && d < bd) { bd = d; bi = i; } }); if (bi >= 0 && bd < 0.15) { used.add(bi); hits++; err += bd; return ['ok', (taps[bi] - T0) / (4 * beat)]; } return ['miss', (t - T0) / (4 * beat)]; });
        const extra = taps.length - used.size;
        $('#tline').innerHTML = exp.map(t => `<b style="left:${(t - T0) / (4 * beat) * 100}%"></b>`).join('') + marks.map(([c2, x]) => `<i class="${c2}" style="left:${Math.min(100, Math.max(0, x * 100))}%"></i>`).join('') + taps.filter((_, i) => !used.has(i)).map(x => `<i class="extra" style="left:${Math.min(100, Math.max(0, (x - T0) / (4 * beat) * 100))}%"></i>`).join('');
        const sc = Math.round(100 * hits / exp.length) - extra * 10;
        $('#twhy').textContent = `${hits}/${exp.length} on time${extra ? ', ' + extra + ' extra taps' : ''}${hits ? ', average error ' + Math.round(err / hits * 1000) + ' ms' : ''}.`;
        best('rhythm', Math.max(0, sc)); T.addXP(hits >= exp.length ? 5 : 2, 'Rhythm Tap'); T.save();
      }, (T0 - c.currentTime + 4 * beat + 0.4) * 1000);
    };
    cleanup = () => { off(); T.onSpace = null; };
  }

  // ================= SYLLABUS =================
  function syllabusView() {
    const rows = [
      ['1', 'First Steps', 'Prep A / Initial', 'Five-finger C position both hands; finger independence', 'Note values, 4/4 & 3/4, treble & bass landmarks, grand staff', 'Ode to Joy, Lightly Row'],
      ['2', 'Reading & Rhythm', 'Prep B / Initial–Gr 1', 'G position, staccato/legato, dynamics', 'Intervals 2nd–5th, rests, ties vs slurs, accidentals, half/whole steps', 'Jingle Bells, When the Saints'],
      ['3', 'Chords & Harmony', 'Level 1 / Grade 1', 'Triads, I–IV–V7 shapes, waltz bass, first hand independence', 'Triads, primary chords, eighths, dotted quarter, key of F, ternary form, cadences', 'Auld Lang Syne, Amazing Grace, Twinkle (Mozart)'],
      ['4', 'Scales & Keys', 'Level 2 / Grades 1–2', 'One-octave scales C G D, A minor (natural + harmonic) hands separately', 'Major-scale pattern, key signatures, order of sharps, relative minor, modes, circle of fifths, binary form', 'Minuet in G (Petzold), Greensleeves, Drunken Sailor'],
      ['5', 'Hand Independence', 'Level 3 / Grade 2', 'Alberti bass, 16ths, triplets, syncopation, 6/8', 'Compound time, syncopation, canon/round, ground bass', 'Row Your Boat (round), Canon in D'],
      ['6', 'Colour & Pedal', 'Level 4 / Grade 3', 'Triad inversions, 2-octave arpeggios, sustain pedal', 'Inversions, seventh chords (maj7, dom7, min7), ii–V–I', 'Gymnopédie No. 1 (opening)'],
      ['7', 'Intermediate Gate', 'Levels 5–7 / Grades 4–5', '2-octave contrary-motion scales, cadences in 4 keys', 'Scale-degree names, cadence types, secondary dominants, diminished 7ths, rondo form', 'Bach Prelude in C, Für Elise section by section, then the complete Für Elise (final boss)']
    ];
    app().innerHTML = `<div class="page syl">
      <h1>The syllabus behind the tower</h1>
      <p class="lede">${T.FLOORS.length} floors from your first five-finger position to the intermediate gate — and to your goal, the complete Für Elise. The ladder follows the Royal Conservatory (RCM) graded levels, cross-referenced with ABRSM grades, so every floor maps to a real exam standard. "Intermediate" here means roughly RCM Levels 5–7 / ABRSM Grades 4–5: Bach's Prelude in C is usually placed around Level 6 and Für Elise around Level 7.</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Wing</th><th>Name</th><th>RCM / ABRSM</th><th>Technique</th><th>Theory</th><th>Pieces</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="sylgrid">
      <section class="card"><h2>How you practise (the rules the app follows)</h2><ul class="bul">
        <li><b>Accuracy beats volume.</b> In a study of pianists, the percentage of correct attempts during practice predicted next-day performance; total time and number of repetitions did not (Duke, Simmons &amp; Cash, 2009). Wait mode exists for this.</li>
        <li><b>Hard bits first, hands separately, then together</b> (Chang, <i>Fundamentals of Piano Practice</i>, free online). The breakdown tab always ranks the hard spots.</li>
        <li><b>Slow → +10%.</b> Raise the tempo only after three clean runs in a row.</li>
        <li><b>Short daily sessions</b> of 10–15 minutes, opening with a 1-minute replay of yesterday's chunk.</li>
        <li><b>Mix it up.</b> Interleaving different tasks feels harder but sticks better than repeating one thing (Carter &amp; Grahn, 2016) — the daily plan mixes a drill, a review and the new floor.</li>
        <li><b>Spaced review.</b> Cleared floors come back after 2, 4, 8, 16… days.</li></ul></section>
      <section class="card"><h2>Books and free resources</h2><ul class="bul">
        <li><b>Method book (pick one):</b> Alfred's Basic Adult Piano Course (you have Level 1) or Faber <i>Adult Piano Adventures</i> 1–2 — both are the standard Reddit/teacher picks for adult self-learners. Borrow via the library.</li>
        <li><b>Practice method:</b> Chuan C. Chang, <i>Fundamentals of Piano Practice</i> — free.</li>
        <li><b>Public-domain repertoire after the tower:</b> Anna Magdalena Notebook, Burgmüller Op. 100, Schumann <i>Album for the Young</i> Op. 68, Clementi Sonatinas Op. 36 — free on IMSLP and Mutopia.</li>
        <li><b>Theory drills:</b> musictheory.net, teoria.com, musicca.com.</li></ul></section>
      <section class="card"><h2>Your target songs</h2><p>"A Whole New World" and "Love Is an Open Door" are copyrighted, so they are not inside the app. Borrow a Hal Leonard easy-piano songbook from the library. They need syncopation, eighth notes, LH broken chords and keys up to 2–3 sharps or flats — all covered by the end of <b>Wing 5</b>. Then use the sheet-music-breakdown skill in guide mode on your copy.</p></section>
      <section class="card"><h2>How the listening works</h2><ul class="bul small">
        <li>The microphone feeds an FFT; each note's overtone series is scored (harmonic-sum salience) and explained-away notes are cancelled one by one.</li>
        <li>After every attack, only the sound that is <i>new</i> since just before the attack is analysed — so held and pedalled notes don't count again.</li>
        <li>Because the app knows which notes should come next, it checks those first ("multi-pitch validation", the same idea Fraunhofer IDMT built for Skoove).</li>
        <li>A digital piano over USB-MIDI is exact; the microphone is very good for single notes and simple chords, less reliable for fast dense passages and octave doublings.</li></ul></section>
      </div>
      <h2>Sources</h2><ul class="src small">
        <li><a href="https://colorinmypiano.com/2022/07/19/freebie-technical-requirements-charts-for-rcms-2022-piano-syllabus/">RCM 2022 technical requirements charts (ColorInMyPiano)</a></li>
        <li><a href="https://www.structural-learning.com/research-briefings/practise-the-hard-bit">Duke, Simmons &amp; Cash (2009) research briefing</a></li>
        <li><a href="https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01251/pdf">Carter &amp; Grahn (2016), blocked vs interleaved practice</a></li>
        <li><a href="https://fundamentals-of-piano-practice.readthedocs.io/chapter1/">Chang, Fundamentals of Piano Practice</a></li>
        <li><a href="https://idmt.fraunhofer.de/en/Press_and_Media/press_releases/2016/skoove.html">Fraunhofer IDMT &amp; Skoove: polyphonic note validation</a></li>
        <li><a href="https://www.musicnotes.com/now/tips/20-piano-classics-every-student-should-learn/">Musicnotes: levels of Minuet in G, Prelude in C, Für Elise</a></li>
        <li><a href="https://pianoadventures.com/piano-books/basic-faqs/adult-learners/">Faber: adult self-learner FAQ</a></li></ul>
    </div>`;
  }

  // ================= SETTINGS =================
  function settingsView() {
    reset();
    const st = S.settings;
    app().innerHTML = `<div class="page set">
      <h1>Settings</h1>
      <section class="card"><h2>How do you play?</h2>
        <div class="choice">${[['mic', 'Acoustic piano', 'Use the microphone'], ['midi', 'Digital piano', 'USB-MIDI cable (most accurate)'], ['keys', 'No piano right now', 'Computer keys and touch']].map(([k, t, d]) => `<button data-v="${k}" class="${st.input === k ? 'on' : ''}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        <div class="row wrap"><button class="btn primary" id="smic">${I.mic ? 'Stop microphone' : 'Start microphone'}</button><button class="btn" id="smidi">Connect MIDI</button><span id="smidis" class="muted"></span></div>
      </section>
      <section class="card" id="micsec"><h2>Microphone check</h2>
        <p class="muted">For an acoustic piano. Start the microphone, then run the check: it asks for a few notes and tells you what it heard.</p>
        <div class="meter"><i id="slev"></i></div><p class="muted small" id="slevt">&nbsp;</p><p id="sheard" class="heard">&nbsp;</p>
        <div class="kbwrap"><div id="skb"></div></div>
        <div class="row wrap"><button class="btn primary" id="mtest">Run the 1-minute check</button><button class="btn" id="mrec">Record a 20-second test clip</button><span class="muted small" id="mtune"></span><button class="btn ghost sm" id="mtreset">Reset tuning</button></div>
        <div id="mtestbox"></div>
        <details class="mtips"><summary>Tips if notes are missed</summary><ul>
          <li>Put the laptop on the music stand (or on top of an upright), mic side towards the strings, about 50 cm away.</li>
          <li>Windows: Settings → System → Sound → your microphone → turn <b>off</b> “Audio enhancements” / “Voice focus” / “Noise suppression”. These treat piano as noise.</li>
          <li>Windows: if the speaker goes quiet when the mic is on, open Sound settings → More sound settings → <b>Communications</b> tab → choose <b>Do nothing</b>.</li>
          <li>Mac: while Tonleiter uses the mic, open Control Center → Mic Mode → <b>Standard</b> (not Voice Isolation).</li>
          <li>Acer laptops: open <b>Acer Purified.Voice</b> (or Acer Quick Panel / AcerSense) and turn off AI noise reduction / voice isolation for the microphone. Realtek Audio Console: turn off Noise Suppression and Beam Forming. These filter out piano notes.</li>
          <li>Close other apps that use the microphone (Zoom, Teams, Discord).</li>
          <li>If it still misses notes, choose <b>Play-along</b> with “Play my notes too”: the app plays the notes and the metronome and you play with it, no microphone needed.</li>
          <li>Low bass notes are the hardest for laptop mics. If they're missed, move the laptop towards the left side of the piano.</li>
          <li>Still stuck on a note in wait mode? Press <b>→</b> or “Skip” to move on.</li>
        </ul></details>
        <label class="fld">Sensitivity <input type="range" id="sgate" min="0" max="1" step="0.01"></label>
        <label class="fld">Tuning A4 = <output id="sa4v">${st.a4}</output> Hz <input type="range" id="sa4" min="425" max="450" step="1" value="${st.a4}"></label>
        <label class="fld">Mic delay correction <output id="slatv">${Math.round(st.latency * 1000)}</output> ms <input type="range" id="slat" min="0" max="0.15" step="0.005" value="${st.latency}"></label>
        <label class="fld chk"><input type="checkbox" id="slen" ${st.lenient ? 'checked' : ''}> Accept the right note in the wrong octave (mic only)</label>
      </section>
      <section class="card"><h2>Sound &amp; display</h2>
        <label class="fld">App volume <input type="range" id="svol" min="0" max="1" step="0.05" value="${st.vol}"></label>
        <div class="row wrap"><button class="btn primary" id="stest">🔊 Test sound</button><label class="fld">Speaker <select id="sspk"><option value="">Windows / system default</option></select></label></div>
        <p class="muted small" id="stestr"></p>
        <label class="fld">Metronome <input type="range" id="smet" min="0" max="1" step="0.05" value="${st.met}"></label>
        <label class="fld chk"><input type="checkbox" id="sacc" ${st.accompany ? 'checked' : ''}> In play-along, the app plays the other hand (off automatically with the mic)</label>
        <label class="fld chk"><input type="checkbox" id="slab" ${st.labels ? 'checked' : ''}> Show finger numbers on the keyboard</label>
        <label class="fld chk"><input type="checkbox" id="sall" ${st.allClimbs ? 'checked' : ''}> Scale Climb: unlock every exercise now (otherwise they open as you climb the tower)</label>
        <label class="fld chk"><input type="checkbox" id="spall" ${st.allPieces ? 'checked' : ''}> Staff Runner: open every level now (otherwise they open one by one)</label>
      </section>
      <section class="card"><h2>Your floors</h2><p class="muted">Paste ABC notation — for example from the sheet-music-breakdown skill, abcnotation.com or Mutopia — to practise any public-domain piece with wait mode and highlighting. Use voice 1 for the right hand and voice 2 for the left.</p>
        <input id="ctitle" placeholder="Title" class="inp"><textarea id="cabc" class="inp" rows="7" placeholder="X:1&#10;M:4/4&#10;L:1/4&#10;Q:1/4=80&#10;K:C&#10;V:1 clef=treble&#10;V:2 clef=bass&#10;[V:1] C D E F | G4 |]&#10;[V:2] C,4 | G,4 |]"></textarea>
        <div class="row"><button class="btn primary" id="cadd">Add floor</button><button class="btn ghost" id="cimp">Import MIDI / MusicXML…</button><span id="cmsg" class="muted"></span></div>
        <p class="muted small">Floor packs from the skill (JSON with title, abc and tips) can be pasted here too.</p><ul class="clist">${S.custom.map((c, i) => `<li><a href="#floor-${100 + i}">${esc(c.title)}</a> <button class="btn ghost sm" data-del="${i}">Remove</button></li>`).join('')}</ul>
      </section>
      <section class="card"><h2>Install as a desktop app</h2>
        ${matchMedia('(display-mode: standalone)').matches ? '<p>Running as an installed app. Updates arrive automatically.</p>' : location.protocol.startsWith('http') ? `<p class="muted">Tonleiter works offline once installed and gets its own window and desktop icon.</p>${T.installEvt ? '<button class="btn primary" id="sinst">Install Tonleiter</button>' : '<ul class="bul small"><li><b>Chrome / Edge (Windows, Mac, Linux):</b> click the install icon at the right of the address bar, or menu → "Install Tonleiter".</li><li><b>Safari on Mac:</b> File → Add to Dock.</li><li><b>iPad / iPhone:</b> Share → Add to Home Screen. <b>Android:</b> menu → Install app.</li></ul>'}` : '<p class="muted">You opened the downloaded file. To install it as an app, open the online version (link in the README) in Chrome or Edge and click "Install app".</p>'}
      </section>
      <section class="card"><h2>Progress</h2><p class="muted">Progress is saved in this browser. Copy the code to back it up or move it to another computer.</p>
        <div class="row wrap"><button class="btn" id="pexp">Copy backup code</button><button class="btn" id="pimp">Load a code</button><button class="btn ghost" id="preset">Reset everything</button></div>
        <textarea id="pcode" class="inp" rows="3" placeholder="Backup code appears here / paste one to load"></textarea><span id="pmsg2" class="muted"></span>
      </section></div>`;
    const kb = new T.Piano($('#skb'), 36, 96, {});
    const g2s = g => Math.round(100 * (1 - Math.log(g / 0.0006) / Math.log(0.012 / 0.0006))) / 100, s2g = v => 0.0006 * Math.pow(0.012 / 0.0006, 1 - v);
    $('#sgate').value = g2s(st.gate);
    $('#sgate').oninput = e => { I.setGate(s2g(+e.target.value)); T.save(); };
    $('#sa4').oninput = e => { I.setA4(+e.target.value); $('#sa4v').textContent = e.target.value; T.save(); };
    $('#slat').oninput = e => { st.latency = +e.target.value; if (I.mic) I.mic.listener.latency = st.latency; $('#slatv').textContent = Math.round(st.latency * 1000); T.save(); };
    $('#slen').onchange = e => { st.lenient = e.target.checked; if (I.mic) I.mic.listener.lenient = st.lenient; T.save(); };
    $('#svol').oninput = e => { T.setVolume(+e.target.value); T.save(); };
    $('#stest').onclick = async () => {
      const r = await T.testSound(); $('#svol').value = S.settings.vol;
      $('#stestr').innerHTML = r.state === 'running'
        ? `Playing C–E–G–C now through <b>${esc(r.speaker)}</b> at volume ${Math.round(r.vol * 100)}%. Hear nothing? Check the Windows volume (speaker icon, bottom right), the Volume mixer for Chrome / Tonleiter, and the speaker chosen here. If sound stops whenever another program plays audio: Windows Sound settings → your speaker → Properties → Advanced → untick “Allow applications to take exclusive control of this device”.`
        : `The browser hasn't allowed sound yet (state: ${esc(r.state)}). Click Test sound again.`;
    };
    T.speakers().then(list => { const sel = $('#sspk'); if (!sel) return; list.filter(d => d.deviceId !== 'default' && d.deviceId !== 'communications').forEach(d => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Speaker ' + (sel.options.length); if (d.deviceId === S.settings.sink) o.selected = true; sel.appendChild(o); }); });
    $('#sspk').onchange = async e => { const ok = await T.setSpeaker(e.target.value); if (!ok && e.target.value) T.toast('This browser can’t switch speakers — change it in Windows instead.'); else T.testSound(); };
    $('#smet').oninput = e => { st.met = +e.target.value; T.save(); };
    $('#sacc').onchange = e => { st.accompany = e.target.checked; T.save(); };
    $('#slab').onchange = e => { st.labels = e.target.checked; T.save(); };
    $('#sall').onchange = e => { st.allClimbs = e.target.checked; T.save(); };
    $('#spall').onchange = e => { st.allPieces = e.target.checked; T.save(); };
    $$('.choice button').forEach(b => b.onclick = async () => { st.input = b.dataset.v; T.save(); $$('.choice button').forEach(x => x.classList.toggle('on', x === b)); if (st.input === 'mic') await I.startMic(); else if (I.mic) I.stopMic(); if (st.input === 'midi') await I.startMidi(); settingsView(); });
    $('#smic').onclick = async () => { if (I.mic) I.stopMic(); else { await I.startMic(); st.input = 'mic'; T.save(); } settingsView(); };
    $('#smidi').onclick = async () => { const ok = await I.startMidi(); $('#smidis').textContent = ok ? (I.midiNames.length ? 'Connected: ' + I.midiNames.join(', ') : 'MIDI ready — no device found. Plug in and turn on the piano.') : 'This browser has no Web MIDI (use Chrome or Edge).'; };
    if (I.midi) $('#smidis').textContent = I.midiNames.length ? 'Connected: ' + I.midiNames.join(', ') : 'No MIDI device found.';
    const off = I.on(ev => { kb.flash(ev.midi, 'ok'); $('#sheard').textContent = 'Heard ' + T.name(ev.midi) + (ev.src === 'mic' ? '' : ' (' + ev.src + ')'); });
    let raf = 0, levT = 0; const lev = () => {
      if (!$('#slev')) return;
      const l = I.level || 0; $('#slev').style.width = Math.min(100, Math.sqrt(l) * 400) + '%'; $('#slev').classList.toggle('gate', l > S.settings.gate);
      if (performance.now() - levT > 400) {
        levT = performance.now();
        const fr = I.lastFrame, nz = I.mic && I.mic.listener ? I.mic.listener.noiseRms : 0;
        $('#slevt').textContent = !I.mic ? 'Microphone is off.' : l > 0.5 ? 'Very loud — move the laptop a bit further away.' : nz > 0.01 ? 'The room is noisy (fan, music, talking) — quieter is better.' : l < S.settings.gate ? 'Quiet. Play a note — the bar should jump.' : 'Hearing sound.';
        const tn = I.mic && I.mic.listener ? I.mic.listener.tune : (S.settings.tune || 0);
        $('#mtune').textContent = 'Piano tuning: ' + (Math.abs(tn) < 4 ? 'in tune' : (tn > 0 ? '+' : '') + Math.round(tn) + ' cents (learnt as you play)');
      }
      raf = requestAnimationFrame(lev);
    }; lev();
    $('#mtreset').onclick = () => { I.resetTune(); T.save(); T.toast('Tuning reset — it is learnt again from the next notes you play.'); };
    // guided check: a few notes, chords and a repeated note, like wait mode
    $('#mtest').onclick = async () => {
      if (!I.mic && !(await I.startMic())) return;
      const box = $('#mtestbox'), N = T.name, tests = [
        { say: 'Play middle C', exp: [60] }, { say: 'Play the E above it', exp: [64] }, { say: 'Play G', exp: [67] }, { say: 'Play the C above (C5)', exp: [72] },
        { say: 'Left hand: play the low A (A2)', exp: [45] }, { say: 'Left hand: play E3', exp: [52] },
        { say: 'Play the chord C – E – G together', exp: [60, 64, 67] },
        { say: 'Play E5 (top note of Für Elise)', exp: [76] }, { say: 'And E5 again', exp: [76] }];
      const res = []; $('#mtest').disabled = true;
      for (const t of tests) {
        box.innerHTML = `<p class="mstep"><b>${t.say}</b> <span class="muted">(${t.exp.map(N).join(' + ')})</span></p><ol class="mres">${res.map(r => `<li class="${r.ok ? 'ok' : 'bad'}">${r.t.exp.map(N).join('+')} ${r.ok ? '✓' : '✗ not heard' + (r.heard.length ? ' (heard ' + r.heard.map(N).join(', ') + ')' : '')}</li>`).join('')}</ol>`;
        const r = await new Promise(done => {
          const got = new Set(), heard = []; let t0 = 0, timer;
          I.expect(t.exp);
          const off = I.on(ev => {
            if (ev.src !== 'mic' && ev.src !== 'midi') return;
            if (t.exp.includes(ev.midi) && ev.kind !== 'other') { got.add(ev.midi); t0 = t0 || performance.now(); if (t.exp.every(x => got.has(x))) { off(); clearTimeout(timer); done({ t, ok: true, heard }); } }
            else heard.push(ev.midi);
          });
          timer = setTimeout(() => { off(); done({ t, ok: false, heard }); }, 7000);
        });
        res.push(r);
        I.expect([]); await new Promise(z => setTimeout(z, 500));
      }
      const ok = res.filter(r => r.ok).length, lowBad = res.slice(4, 6).some(r => !r.ok);
      box.innerHTML = `<p><b>${ok} of ${res.length} heard.</b> ${ok === res.length ? 'Your microphone hears the piano well.' : ok >= res.length - 2 ? (lowBad ? 'Low notes are the weak spot — move the laptop towards the bass end of the piano.' : 'Mostly fine. Wait mode has a Skip button for the odd missed note.') : 'Many notes were missed — check the tips below, then try again. You can also record a test clip and send it to Claude.'}</p><ol class="mres">${res.map(r => `<li class="${r.ok ? 'ok' : 'bad'}">${r.t.exp.map(N).join('+')} ${r.ok ? '✓' : '✗ not heard' + (r.heard.length ? ' (heard ' + r.heard.map(N).join(', ') + ')' : '')}</li>`).join('')}</ol>`;
      $('#mtest').disabled = false;
    };
    // record a raw clip to send for tuning the listener to this piano and room
    $('#mrec').onclick = async () => {
      if (!I.mic && !(await I.startMic())) return;
      const box = $('#mtestbox'), b = $('#mrec'); b.disabled = true;
      for (let k = 3; k > 0; k--) { box.innerHTML = `<p class="mstep">Recording starts in <b>${k}</b>… Then play: the C major scale up and down (right hand), the chord C–E–G, and the first two bars of Für Elise.</p>`; await new Promise(z => setTimeout(z, 1000)); }
      const t0 = performance.now(), tick = setInterval(() => { box.innerHTML = `<p class="mstep"><b>● Recording</b> ${Math.round((performance.now() - t0) / 1000)} / 20 s — play now. <button class="btn sm ghost" id="mrecstop">Stop early</button></p>`; const st2 = $('#mrecstop'); if (st2) st2.onclick = () => I.stopRecord(); }, 250);
      const clip = await I.record(20); clearInterval(tick); b.disabled = false;
      if (!clip || !clip.samples.length) { box.innerHTML = '<p>Nothing was recorded.</p>'; return; }
      const url = URL.createObjectURL(T.wav(clip.samples, clip.sr));
      box.innerHTML = `<p><b>Done.</b> <a class="btn primary sm" href="${url}" download="tonleiter-mic-test.wav">Download tonleiter-mic-test.wav</a></p><p class="muted small">Send this file to Claude in the Learn Piano project, so the listening can be tuned to your piano and room. The clip stays on this device until you send it.</p>`;
    };
    $('#cadd').onclick = () => {
      let title = $('#ctitle').value.trim(), abc = $('#cabc').value.trim(), tips = [];
      if (abc.startsWith('{')) { try { const pk = JSON.parse(abc); abc = pk.abc || ''; title = title || pk.title; tips = pk.tips || []; } catch (e) { $('#cmsg').textContent = 'That floor pack is not valid JSON.'; return; } }
      title = title || (abc.match(/^T:\s*(.+)$/m) || [])[1] || 'My piece';
      const piece = parseRaw(abc, title);
      if (!piece) { $('#cmsg').textContent = 'That doesn\'t look like ABC (need at least a K: line and notes).'; return; }
      try { const tmp = document.createElement('div'); tmp.style.cssText = 'position:absolute;left:-9999px;width:800px'; document.body.appendChild(tmp); new T.Score(tmp, piece).render(); tmp.remove(); } catch (e) { $('#cmsg').textContent = 'abcjs could not read that: ' + e.message; return; }
      S.custom.push({ id: 'c' + Date.now(), title, piece, tips }); T.save(); $('#cmsg').textContent = 'Added.'; settingsView();
    };
    $$('[data-del]').forEach(b => b.onclick = () => { S.custom.splice(+b.dataset.del, 1); T.save(); settingsView(); });
    $('#cimp').onclick = () => importDialog();
    if ($('#sinst')) $('#sinst').onclick = T.install;
    $('#pexp').onclick = async () => { const code = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); $('#pcode').value = code; try { await navigator.clipboard.writeText(code); $('#pmsg2').textContent = 'Copied.'; } catch (e) { $('#pmsg2').textContent = 'Select the code and copy it.'; } };
    $('#pimp').onclick = () => { try { const o = JSON.parse(decodeURIComponent(escape(atob($('#pcode').value.trim())))); Object.keys(S).forEach(k => delete S[k]); Object.assign(S, o); T.save(); $('#pmsg2').textContent = 'Loaded.'; header(); } catch (e) { $('#pmsg2').textContent = 'That code is not valid.'; } };
    let armed = false; $('#preset').onclick = () => { if (!armed) { armed = true; $('#preset').textContent = 'Tap again to erase all progress'; return; } localStorage.removeItem('tonleiter.v1'); location.reload(); };
    cleanup = () => { off(); cancelAnimationFrame(raf); };
  }
  // raw ABC → piece object with voices
  function parseRaw(abc, title) {
    if (!/^K:/m.test(abc) || !/[A-Ga-g]/.test(abc.replace(/^[A-Za-z]:.*$/mg, ''))) return null;
    const get = (k, d) => { const m = abc.match(new RegExp('^' + k + ':\\s*(.+)$', 'm')); return m ? m[1].trim() : d; };
    const q = get('Q', '1/4=80'), qm = q.match(/(\d+)\/(\d+)\s*=\s*(\d+)/) || q.match(/^(\d+)$/);
    const tempo = qm ? (qm.length > 2 ? +qm[3] * (+qm[1] / +qm[2]) * 4 : +qm[1]) : 80;
    const K = get('K', 'C').split(/\s/)[0];
    // split voices: [V:n] music or V:n lines followed by music
    const body = abc.split('\n').filter(l => !/^[A-UW-Za-z]:/.test(l) && !/^%/.test(l));
    const voices = {}; let cur = '1';
    for (const line of body) {
      const m = line.match(/^\[?V:\s*(\S+?)\]?(\s|$)(.*)$/);
      if (m) { cur = m[1]; const rest = m[3] || ''; const clef = (line.match(/clef=(\w+)/) || [])[1]; voices[cur] = voices[cur] || { m: '', clef: clef || null }; if (clef) voices[cur].clef = clef; if (!/clef=|name=/.test(rest)) voices[cur].m += ' ' + rest; continue; }
      voices[cur] = voices[cur] || { m: '', clef: null }; voices[cur].m += ' ' + line;
    }
    const list = Object.values(voices).filter(v => v.m.trim());
    if (!list.length) return null;
    return { title, by: get('C', 'Your sheet'), src: 'Added by you', M: get('M', '4/4'), L: get('L', '1/8'), tempo: Math.round(tempo), K,
      voices: list.map((v, i) => ({ h: v.clef === 'bass' || (i > 0 && v.clef !== 'treble') ? 'L' : 'R', clef: v.clef || (i ? 'bass' : 'treble'), m: v.m.trim() })) };
  }

  // ================= ONBOARDING + BOOT =================
  function onboarding() {
    if (S.onboarded) return;
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="mbox card"><small class="eyebrow">Welcome to Tonleiter</small><h2>How will you play?</h2><p>The app listens and waits for the right notes. Pick your setup — you can change it in Settings.</p>
      <div class="choice">${[['mic', 'Acoustic piano', 'Microphone'], ['midi', 'Digital piano', 'USB-MIDI'], ['keys', 'Just exploring', 'Computer keys']].map(([k, t, d]) => `<button data-v="${k}"><b>${t}</b><small>${d}</small></button>`).join('')}</div></div>`;
    document.body.appendChild(m);
    $$('button', m).forEach(b => b.onclick = async () => { S.settings.input = b.dataset.v; S.onboarded = true; T.save(); m.remove(); T.audio(); if (b.dataset.v === 'midi') await I.startMidi(); header(); });
  }
  // installable app (PWA): offline cache + install prompt
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); T.installEvt = e; header(); });
  window.addEventListener('appinstalled', () => { T.installEvt = null; header(); T.toast('Installed — find Tonleiter on your desktop or in your apps.'); });
  T.install = async () => { const e = T.installEvt; if (!e) { location.hash = 'settings'; return; } e.prompt(); try { await e.userChoice; } catch (x) { } T.installEvt = null; header(); };
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // a new version takes over → reload once, so the installed app is always current
    const had = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => { }));
  }
  function boot() {
    route(); onboarding();
    // Sound starts on the first tap. The microphone never starts by itself: opening it can make Windows mute the speaker.
    if (S.settings.input === 'midi') I.startMidi();
    const first = async () => { window.removeEventListener('pointerdown', first, true); T.audio(); };
    window.addEventListener('pointerdown', first, true);
  }
  T.route = route; T.analyze = analyze; T.cleared = cleared; T.wingOpen = wingOpen; T.libFloors = libFloors; T.starsHtml = stars; T.floorOpen = n => { const f = T.FLOORS[n - 1]; return !!f && unlocked(f); }; T.header = header;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
