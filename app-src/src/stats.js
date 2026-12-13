/* Tonleiter — Stats: practice time, accuracy trend, weakest notes, keys, tower progress. */
(function () {
  'use strict';
  const T = window.Tonleiter, S = T.S, $ = T.$, $$ = T.$$, esc = T.esc;
  const NS = 'http://www.w3.org/2000/svg';
  const fmtMin = m => m >= 60 ? Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0') + ' min' : Math.round(m) + ' min';
  const dayLabel = (iso, long) => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString(undefined, long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' }); };
  const isoOff = off => T.today(off);
  const pc = 'C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ');
  const noteName = m => pc[m % 12] + (Math.floor(m / 12) - 1);

  // one shared tooltip
  let tip;
  function showTip(html, x, y) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'ttip'; tip.setAttribute('role', 'status'); document.body.appendChild(tip); }
    tip.innerHTML = html; tip.style.display = 'block';
    const r = tip.getBoundingClientRect(), vw = innerWidth;
    tip.style.left = Math.max(8, Math.min(vw - r.width - 8, x - r.width / 2)) + 'px';
    tip.style.top = Math.max(8, y - r.height - 12) + scrollY + 'px';
  }
  const hideTip = () => { if (tip) tip.style.display = 'none'; };
  function hover(el, html) {
    const at = e => { const b = el.getBoundingClientRect(); showTip(html, e && e.clientX != null ? e.clientX : b.left + b.width / 2, b.top); };
    el.addEventListener('pointerenter', at); el.addEventListener('pointermove', at); el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', () => at()); el.addEventListener('blur', hideTip);
  }
  const svgEl = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const text = (p, x, y, s, cls, anchor) => { const t = svgEl('text', { x, y, class: cls || 'tick', 'text-anchor': anchor || 'middle' }, p); t.textContent = s; return t; };
  const niceMax = v => { const steps = [10, 15, 20, 30, 40, 60, 90, 120, 180, 240]; return steps.find(s => s >= v) || Math.ceil(v / 60) * 60; };
  // column with a rounded data end and a square baseline
  const colPath = (x, y, w, h, r) => { r = Math.min(r, h, w / 2); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };

  // ---------- data ----------
  function data() {
    const L = T.log(), days = S.days || {};
    const totalMin = Object.values(days).reduce((a, d) => a + (d.min || 0), 0);
    const nDays = Object.values(days).filter(d => (d.min || 0) > 0.2 || (d.runs || 0) > 0).length;
    let best = 0, run = 0; const ds = Object.keys(days).sort();
    for (let i = 0; i < ds.length; i++) { const prev = i && new Date(ds[i] + 'T12:00:00') - new Date(ds[i - 1] + 'T12:00:00') <= 864e5 * 1.1; run = prev ? run + 1 : 1; best = Math.max(best, run); }
    const floorsCleared = T.FLOORS.filter(f => T.cleared(f)).length;
    const lib = T.libFloors ? T.libFloors() : [], learned = lib.filter(f => T.cleared(f)).length;
    const climb = T.climbBest ? T.climbBest() : {}, medals = Object.values(climb).filter(b => b.medal).length;
    const notesRead = Object.values(L.notes).reduce((a, [h, x]) => a + h + x, 0);
    return { L, days, totalMin, nDays, best, floorsCleared, lib, learned, climb, medals, notesRead };
  }

  // ---------- chart 1: practice minutes per day ----------
  function minutesChart(host, D) {
    const N = 30, W = Math.max(300, host.clientWidth || 720), H = 230, m = { l: 36, r: 8, t: 22, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    const rows = Array.from({ length: N }, (_, i) => { const iso = isoOff(i - N + 1), d = D.days[iso] || {}; return { iso, min: Math.round((d.min || 0) * 10) / 10, runs: d.runs || 0 }; });
    const goal = 15, ymax = niceMax(Math.max(goal + 5, ...rows.map(r => r.min)));
    const y = v => m.t + ph - v / ymax * ph, slot = pw / N, bw = Math.min(24, slot * 0.64);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Practice minutes per day, last 30 days' });
    for (const v of [0, ymax / 2, ymax]) { svgEl('line', { x1: m.l, x2: m.l + pw, y1: y(v), y2: y(v), class: 'grid' }, svg); text(svg, m.l - 8, y(v) + 4, Math.round(v), 'tick', 'end'); }
    rows.forEach((r, i) => {
      const x = m.l + i * slot + (slot - bw) / 2;
      if (r.min > 0) svgEl('path', { d: colPath(x, y(r.min), bw, y(0) - y(r.min), 4), class: 'bar time' + (r.min >= goal ? '' : ' under') }, svg);
      const hit = svgEl('rect', { x: m.l + i * slot, y: m.t, width: slot, height: ph, class: 'hit', tabindex: 0, 'aria-label': `${dayLabel(r.iso, true)}: ${r.min} minutes` }, svg);
      hover(hit, `<b>${r.min ? fmtMin(r.min) : 'No practice'}</b><span>${esc(dayLabel(r.iso, true))}${r.runs ? ' · ' + r.runs + ' run' + (r.runs > 1 ? 's' : '') : ''}</span>`);
      if ((W > 520 ? i % 7 === 2 : i % 14 === 2) || i === N - 1) text(svg, m.l + i * slot + slot / 2, H - 10, i === N - 1 ? 'Today' : dayLabel(r.iso), 'tick');
    });
    svgEl('line', { x1: m.l, x2: m.l + pw, y1: y(goal), y2: y(goal), class: 'ref' }, svg);
    text(svg, m.l + pw, y(goal) - 6, 'Goal ' + goal + ' min', 'reflab', 'end');
    host.appendChild(svg);
    const week = rows.slice(-7).reduce((a, r) => a + r.min, 0), active = rows.filter(r => r.min > 0).length;
    return { rows, week, active, table: `<table class="dtable"><thead><tr><th>Day</th><th>Minutes</th><th>Runs</th></tr></thead><tbody>${rows.slice().reverse().filter(r => r.min || r.runs).map(r => `<tr><td>${esc(dayLabel(r.iso, true))}</td><td>${r.min}</td><td>${r.runs}</td></tr>`).join('') || '<tr><td colspan="3">No practice logged yet.</td></tr>'}</tbody></table>` };
  }

  // ---------- chart 2: accuracy of recent floor and piece runs ----------
  function accuracyChart(host, D) {
    const all = D.L.runs.filter(r => r.k === 'wait' || r.k === 'play').slice(-40);
    if (all.length < 2) { host.innerHTML = '<p class="empty">Finish a couple of wait-mode or play-along runs and your accuracy trend shows up here.</p>'; return { table: '' }; }
    const W = Math.max(300, host.clientWidth || 720), H = 250, m = { l: 44, r: W < 520 ? 10 : 100, t: 16, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = all.length;
    const x = i => m.l + (n === 1 ? pw / 2 : i / (n - 1) * pw), y = v => m.t + ph - v / 100 * ph;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Accuracy of recent runs' });
    for (const v of [0, 50, 100]) { svgEl('line', { x1: m.l, x2: m.l + pw, y1: y(v), y2: y(v), class: 'grid' }, svg); text(svg, m.l - 8, y(v) + 4, v + '%', 'tick', 'end'); }
    svgEl('line', { x1: m.l, x2: m.l + pw, y1: y(85), y2: y(85), class: 'ref' }, svg);
    text(svg, m.l + 6, y(85) - 6, 'Wait mode ★ at 85 %', 'reflab', 'start');
    const title = r => { const f = r.lib ? (T.LIBRARY || []).find(p => p.id === r.id) : T.FLOORS.find(x => x.id === r.id); return f ? (r.lib ? f.title : 'Floor ' + f.n + ' · ' + f.piece.title) : 'Your floor'; };
    const series = [['wait', 'Wait mode'], ['play', 'Play-along']];
    const ends = [];
    for (const [k, lab] of series) {
      const pts = all.map((r, i) => r.k === k ? [x(i), y(r.acc), r] : null).filter(Boolean);
      if (!pts.length) continue;
      if (pts.length > 1) svgEl('path', { d: 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L'), class: 'line ' + k }, svg);
      for (const p of pts) svgEl('circle', { cx: p[0], cy: p[1], r: 4, class: 'dot ' + k }, svg);
      const last = pts[pts.length - 1]; ends.push({ k, lab, x: last[0], y: last[1], v: last[2].acc });
    }
    if (W >= 520 && (ends.length === 1 || (ends.length === 2 && Math.abs(ends[0].y - ends[1].y) > 14))) for (const e of ends) text(svg, m.l + pw + 10, e.y + 4, e.lab.split(' ')[0] + ' ' + e.v + '%', 'endlab', 'start');
    // crosshair + tooltip
    const cross = svgEl('line', { x1: 0, x2: 0, y1: m.t, y2: m.t + ph, class: 'cross', visibility: 'hidden' }, svg);
    const hit = svgEl('rect', { x: m.l - 10, y: m.t, width: pw + 20, height: ph, class: 'hit', tabindex: 0, 'aria-label': 'Accuracy chart: use the table below for every value' }, svg);
    const at = e => {
      const b = svg.getBoundingClientRect(), sx = (e.clientX - b.left) / b.width * W;
      const i = Math.max(0, Math.min(n - 1, Math.round((sx - m.l) / pw * (n - 1)))), r = all[i];
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      showTip(`<b>${r.acc}%</b><span><i class="lk ${r.k}"></i>${r.k === 'wait' ? 'Wait mode' : 'Play-along at ' + Math.round((r.tempo || 1) * 100) + '%'}</span><span>${esc(title(r))}</span><span class="muted">${esc(dayLabel(r.d || isoOff(0), true))}${r.full ? '' : ' · part of the piece'}</span>`, b.left + x(i) / W * b.width, b.top + y(r.acc) / H * b.height);
    };
    hit.addEventListener('pointermove', at); hit.addEventListener('pointerenter', at);
    hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
    host.appendChild(svg);
    return { table: `<table class="dtable"><thead><tr><th>Date</th><th>Piece</th><th>Mode</th><th>Accuracy</th></tr></thead><tbody>${all.slice().reverse().map(r => `<tr><td>${esc(dayLabel(r.d || isoOff(0)))}</td><td>${esc(title(r))}</td><td>${r.k === 'wait' ? 'Wait' : 'Play-along ' + Math.round((r.tempo || 1) * 100) + '%'}</td><td>${r.acc}%</td></tr>`).join('')}</tbody></table>` };
  }

  // ---------- chart 3: weakest notes on a keyboard strip ----------
  const SEQ = ['seq0', 'seq1', 'seq2', 'seq3', 'seq4'];
  const step = rate => rate < 0.08 ? 0 : rate < 0.2 ? 1 : rate < 0.35 ? 2 : rate < 0.5 ? 3 : 4;
  function notesChart(host, D) {
    const stats = Object.entries(D.L.notes).map(([m, [h, x]]) => ({ m: +m, h, x, t: h + x, rate: x / Math.max(1, h + x) })).filter(s => s.t > 0);
    const known = stats.filter(s => s.t >= 3);
    if (!known.length) { host.innerHTML = '<p class="empty">The app counts every note you play right or wrong the first time. After a few runs, the notes that trip you up light up here.</p>'; return { weak: [], table: '' }; }
    let lo = Math.min(48, ...stats.map(s => s.m)), hi = Math.max(84, ...stats.map(s => s.m));
    lo -= lo % 12; hi = hi + (11 - hi % 12);
    const by = new Map(stats.map(s => [s.m, s]));
    const whites = []; for (let k = lo; k <= hi; k++) if (!T.isBlack(k)) whites.push(k);
    const W = Math.max(300, host.clientWidth || 720), kw = W / whites.length, kh = Math.min(96, Math.max(60, kw * 4)), H = kh + 26;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart keys', role: 'img', 'aria-label': 'Keyboard coloured by how often each note was missed' });
    const cell = (k, xx, w, h, black) => {
      const s = by.get(k), enough = s && s.t >= 3;
      const r = svgEl('rect', { x: xx + 1, y: 1, width: w - 2, height: h, rx: 3, class: 'kcell' + (black ? ' blk' : '') + (enough ? ' ' + SEQ[step(s.rate)] : s ? ' few' : ''), tabindex: s ? 0 : -1 }, svg);
      if (s) hover(r, `<b>${Math.round(s.rate * 100)}% missed</b><span>${noteName(k)} · ${s.h} of ${s.t} right first time</span>${enough ? '' : '<span class="muted">Not enough tries yet</span>'}`);
      return r;
    };
    whites.forEach((k, i) => { cell(k, i * kw, kw, kh, false); if (k % 12 === 0) text(svg, i * kw + kw / 2, H - 8, 'C' + (k / 12 - 1), 'tick'); });
    whites.forEach((k, i) => { if (k + 1 <= hi && T.isBlack(k + 1)) cell(k + 1, (i + 1) * kw - kw * 0.32, kw * 0.64, kh * 0.6, true); });
    host.appendChild(svg);
    const weak = known.filter(s => s.x > 0).sort((a, b) => b.rate - a.rate || b.t - a.t).slice(0, 5);
    return { weak, table: `<table class="dtable"><thead><tr><th>Note</th><th>Right first time</th><th>Missed</th></tr></thead><tbody>${stats.sort((a, b) => a.m - b.m).map(s => `<tr><td>${noteName(s.m)}</td><td>${s.h} of ${s.t}</td><td>${Math.round(s.rate * 100)}%</td></tr>`).join('')}</tbody></table>` };
  }

  // ---------- keys from Scale Climb ----------
  const CIRCLE = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
  const KN = k => k.replace('#', '♯').replace(/^([A-G])b/, '$1♭');
  function keysTable(D) {
    const per = {};
    for (const [id, b] of Object.entries(D.climb)) { const [type, key, qual] = id.split('-'); const p = per[key] || (per[key] = { maj: 0, min: 0, n: 0, gold: 0 }); p.n++; if (qual === 'maj') p.maj = Math.max(p.maj, b.medal || 0); else p.min = Math.max(p.min, b.medal || 0); if (b.medal >= 3) p.gold++; }
    const runs = D.L.runs.filter(r => r.k === 'climb' || r.k === 'tempo');
    for (const r of runs) { const p = per[r.key] || (per[r.key] = { maj: 0, min: 0, n: 0, gold: 0 }); p.runs = (p.runs || 0) + 1; p.acc = (p.acc || 0) + (r.acc || 0); }
    const keys = CIRCLE.filter(k => per[k]);
    if (!keys.length) return '<p class="empty">Play Scale Climb and every key you practise appears here with its best medal.</p>';
    const MED = ['—', 'Bronze', 'Silver', 'Gold'];
    const rows = keys.map(k => { const p = per[k]; return { k, p, score: p.maj + p.min + (p.runs ? p.acc / p.runs / 100 : 0) }; }).sort((a, b) => a.score - b.score);
    return `<table class="dtable keyt"><thead><tr><th>Key</th><th>Major</th><th>Minor</th><th>Climbs</th><th>Avg. accuracy</th></tr></thead><tbody>${rows.map(({ k, p }) => `<tr><td><b>${KN(k)}</b></td><td><i class="md m${p.maj}"></i>${MED[p.maj]}</td><td><i class="md m${p.min}"></i>${MED[p.min]}</td><td>${p.runs || 0}</td><td>${p.runs ? Math.round(p.acc / p.runs) + '%' : '—'}</td></tr>`).join('')}</tbody></table><p class="muted small">Sorted weakest first — the top rows are the keys to climb next.</p>`;
  }

  // ---------- tower meters ----------
  function towerMeters(D) {
    return T.WINGS.map(wg => {
      const fl = T.FLOORS.filter(f => f.w === wg.n), c = fl.filter(f => T.cleared(f)).length;
      const room = D.lib.filter(f => f.w === wg.n), lc = room.filter(f => T.cleared(f)).length;
      return `<div class="meterrow"><span><b>Wing ${wg.n}</b> ${esc(wg.name)}</span><span class="meter" role="img" aria-label="${c} of ${fl.length} floors cleared"><i style="width:${100 * c / fl.length}%"></i></span><span class="mv">${c}/${fl.length}</span><span class="mv muted">${room.length ? lc + '/' + room.length + ' pieces' : ''}</span></div>`;
    }).join('');
  }

  function activity(D) {
    const runs = D.L.runs.slice(-12).reverse();
    if (!runs.length) return '<p class="empty">Nothing here yet — your runs, climbs and games will be listed here.</p>';
    const what = r => {
      if (r.k === 'wait' || r.k === 'play') { const f = r.lib ? (T.LIBRARY || []).find(p => p.id === r.id) : T.FLOORS.find(x => x.id === r.id); return [(f ? (r.lib ? f.title : 'Floor ' + f.n + ' · ' + f.piece.title) : 'Your floor'), (r.k === 'wait' ? 'Wait mode ' : 'Play-along ') + r.acc + '%' + (r.earn ? ' · ' + '★'.repeat(r.earn) : '')]; }
      if (r.k === 'climb' || r.k === 'tempo') return ['Scale Climb · ' + KN(r.key || '') + ' ' + (r.type || ''), (r.ok ? (['finished', 'bronze', 'silver', 'gold'][r.medal || 0]) : 'slipped') + (r.bpm ? ' at ' + r.bpm + ' bpm' : '')];
      if (r.k === 'runner') { const lv = (T.RUNNER_LEVELS || []).find(l => l.id === r.id); return ['Staff Runner · ' + (lv ? lv.name : 'weakest notes'), r.score + ' points · ' + r.acc + '%' + (r.stars ? ' · ' + '★'.repeat(r.stars) : '')]; }
      return [r.k, ''];
    };
    return `<table class="dtable"><tbody>${runs.map(r => { const [a, b] = what(r); return `<tr><td class="muted">${esc(dayLabel(r.d || isoOff(0)))}</td><td>${esc(a)}</td><td>${esc(b)}</td></tr>`; }).join('')}</tbody></table>`;
  }

  T.statsView = el => {
    const D = data();
    el.innerHTML = `<div class="page statspage">
      <h1>Stats</h1><p class="lede">What your practice adds up to — and where to aim next.</p>
      <div class="tiles">
        <div class="tile"><span>Practice time</span><b>${fmtMin(D.totalMin)}</b><small>${D.nDays} day${D.nDays === 1 ? '' : 's'} practised</small></div>
        <div class="tile"><span>Streak</span><b>${T.streak()} day${T.streak() === 1 ? '' : 's'}</b><small>Best ${D.best}</small></div>
        <div class="tile"><span>Floors cleared</span><b>${D.floorsCleared} / ${T.FLOORS.length}</b><small>${D.learned} piece${D.learned === 1 ? '' : 's'} learned</small></div>
        <div class="tile"><span>Notes played</span><b>${D.notesRead.toLocaleString()}</b><small>${D.medals} Scale Climb medal${D.medals === 1 ? '' : 's'}</small></div>
      </div>
      <section class="card chartcard"><header><h2>Practice time</h2><small class="muted" id="minsub"></small></header><div id="cmin"></div><details><summary>Table</summary><div id="tmin"></div></details></section>
      <section class="card chartcard"><header><h2>Accuracy, recent runs</h2><span class="legend2"><span><i class="lk wait"></i>Wait mode</span><span><i class="lk play"></i>Play-along</span></span></header><div id="cacc"></div><details><summary>Table</summary><div id="tacc"></div></details></section>
      <section class="card chartcard"><header><h2>Notes that trip you up</h2><span class="seqleg"><small>fewer misses</small>${SEQ.map(c => `<i class="${c}"></i>`).join('')}<small>more</small><i class="few"></i><small>not enough tries</small></span></header><div id="cnotes"></div><div id="weaklist"></div><details><summary>Table</summary><div id="tnotes"></div></details></section>
      <div class="statgrid">
        <section class="card"><h2>Keys</h2>${keysTable(D)}</section>
        <section class="card"><h2>Tower</h2><div class="meters">${towerMeters(D)}</div></section>
      </div>
      <section class="card"><h2>Recent activity</h2>${activity(D)}</section>
    </div>`;
    let c;
    const charts = () => {
      ['#cmin', '#cacc', '#cnotes'].forEach(q => { $(q).innerHTML = ''; });
      const a = minutesChart($('#cmin'), D); $('#tmin').innerHTML = a.table;
      $('#minsub').textContent = `Last 7 days: ${fmtMin(a.week)} · ${a.active} of the last 30 days practised`;
      const b = accuracyChart($('#cacc'), D); $('#tacc').innerHTML = b.table || '<p class="muted">No runs yet.</p>';
      c = notesChart($('#cnotes'), D); $('#tnotes').innerHTML = c.table || '<p class="muted">No notes yet.</p>';
    };
    charts();
    let rt, lastW = innerWidth; const onR = () => { if (Math.abs(innerWidth - lastW) < 8) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(() => { if ($('#cmin')) charts(); }, 200); };
    window.addEventListener('resize', onR);
    if (c.weak.length) $('#weaklist').innerHTML = `<div class="weak"><span>Practise next:</span>${c.weak.map(s => `<b>${noteName(s.m)}</b>`).join('')}${c.weak.length >= 3 ? '<a class="btn primary sm" href="#runner-weak">Play them in Staff Runner →</a>' : ''}</div>`;
    return () => { hideTip(); window.removeEventListener('resize', onR); };
  };
})();
