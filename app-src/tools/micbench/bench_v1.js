// Wait-mode simulation on rendered clips. Usage: node bench.js <detect.js> <clipdir> [filter]
const fs = require('fs'), path = require('path');
const [, , detPath, dir, filt] = process.argv;
require(path.resolve(detPath));
const T = globalThis.Tonleiter;
const HARM = T.HARM;
const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'))).filter(n => !filt || n.includes(filt));
const tot = { steps: 0, hit: 0, lat: [], falseWrong: 0, trueWrong: 0, wrongSteps: 0, falseAccept: 0, perClip: [] };
for (const name of idx) {
  const meta = JSON.parse(fs.readFileSync(path.join(dir, name + '.json')));
  const raw = fs.readFileSync(path.join(dir, name + '.f32'));
  const sig = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const sr = meta.sr, steps = meta.steps;
  const eng = new T.PitchEngine(sr, { a4: 440, gate: 0.0025 });
  const all = steps.flatMap(s => s.notes); eng.setRange(Math.min(...all) - 3, Math.max(...all) + 3);
  // --- wait-mode judge (pluggable) ---
  const judge = T.WaitJudge ? new T.WaitJudge({ lenient: true }) : null;
  let i = 0, got = new Set(), prev = new Set(), stepBad = false, hits = [], wrongs = [], pendingWrong = [];
  const res = steps.map(() => ({ hit: false, t: null, wrong: 0 }));
  const advance = (t, ok) => { if (ok) { res[i].hit = true; res[i].t = t; } prev = new Set(steps[i].notes); i++; got = new Set(); if (judge) judge.setStep(steps[i] ? steps[i].notes : [], [...prev]); tr.setExpected(steps[i] ? steps[i].notes : []); };
  const onEv = (ev, now) => {
    const s = steps[i]; if (!s) return;
    if (judge) {
      const r = judge.event(ev, now);
      if (r.ok) { for (const m of r.ok) got.add(m); if (s.notes.every(x => got.has(x))) advance(now, true); }
      if (r.wrong != null) res[i].wrong++;
      return;
    }
    const exp = s.notes; let m = ev.midi;
    if (!exp.includes(m)) { const alt = exp.find(x => !got.has(x) && (x - m) % 12 === 0); if (alt != null) m = alt; }
    if (exp.includes(m)) { if (got.has(m)) return; got.add(m); if (exp.every(x => got.has(x))) advance(now, true); return; }
    if (s.notes.includes(ev.midi)) return;
    const near = [...exp, ...prev];
    if (ev.s < 0.5 || prev.has(ev.midi) || near.some(q => HARM.includes(ev.midi - q))) return;
    pendingWrong.push({ ev, at: now + 0.15, prevSnap: new Set(prev), exp: [...exp], step: i });
  };
  const tr = new T.NoteTracker(eng, { latency: 0.01, onNote: ev => onEv(ev, curT) });
  tr.setExpected(steps[0].notes); if (judge) judge.setStep(steps[0].notes, []);
  const hop = 800, N = eng.long.n, buf = new Float32Array(N);
  let curT = 0;
  for (let pos = hop; pos < sig.length && i < steps.length; pos += hop) {
    curT = pos / sr;
    // performer moves on: if the next step is being played and this one wasn't heard, count a miss and move
    while (i < steps.length - 1 && curT > (steps[i + 1].fix_t || steps[i + 1].t) + 0.02 && !(steps[i].fix_t && curT < steps[i].fix_t + 0.4)) advance(curT, false);
    buf.fill(0); const s0 = Math.max(0, pos - N); buf.set(sig.subarray(s0, pos), N - (pos - s0));
    tr.feed(buf, curT);
    for (const w of pendingWrong.filter(w => w.at <= curT)) {
      const ev = w.ev, peers = ev.peers ? [...ev.peers] : [];
      if (peers.some(q => q !== ev.midi && (Math.abs(q - ev.midi) <= 2 || HARM.includes(ev.midi - q)))) continue;
      if ([...w.prevSnap, ...w.exp].some(q => HARM.includes(ev.midi - q))) continue;
      res[w.step].wrong++;
    }
    pendingWrong = pendingWrong.filter(w => w.at > curT);
    if (judge && judge.tick) { const r = judge.tick(curT); if (r && r.wrong != null) res[i] && res[i].wrong++; }
  }
  let c = { name, steps: steps.length, hit: 0, lat: [], fw: 0, tw: 0, ws: 0, fa: 0 };
  steps.forEach((s, k) => {
    const r = res[k];
    if (s.wrong != null) { c.ws++; if (r.wrong) c.tw++; if (r.hit && r.t < s.fix_t - 0.02) c.fa++; if (r.hit) { c.hit++; c.lat.push(r.t - s.fix_t); } }
    else { if (r.hit) { c.hit++; c.lat.push(r.t - s.t); } c.fw += r.wrong; }
  });
  tot.steps += c.steps; tot.hit += c.hit; tot.lat.push(...c.lat); tot.falseWrong += c.fw; tot.trueWrong += c.tw; tot.wrongSteps += c.ws; tot.falseAccept += c.fa;
  const lm = c.lat.length ? c.lat.slice().sort((a, b) => a - b)[Math.floor(c.lat.length / 2)] : NaN;
  if (process.env.V) console.log(`${name.padEnd(22)} hit ${c.hit}/${c.steps}  falseWrong ${c.fw}  wrongCaught ${c.tw}/${c.ws}  falseAccept ${c.fa}  medLat ${(lm * 1000).toFixed(0)}ms  missed: ${steps.map((s, k) => res[k].hit ? '' : k + ':' + s.notes.join('+')).filter(Boolean).join(' ')}`);
  tot.perClip.push(c);
}
const L = tot.lat.slice().sort((a, b) => a - b), q = p => (L[Math.floor(p * (L.length - 1))] * 1000).toFixed(0);
console.log(`TOTAL steps heard ${tot.hit}/${tot.steps} (${(100 * tot.hit / tot.steps).toFixed(1)}%)  false wrongs ${tot.falseWrong}  wrong notes caught ${tot.trueWrong}/${tot.wrongSteps}  false accepts ${tot.falseAccept}  latency p50 ${q(0.5)} p90 ${q(0.9)} ms`);
// per variant / scenario summary
const by = k => { const g = {}; for (const c of tot.perClip) { const key = k(c.name); g[key] = g[key] || [0, 0, 0]; g[key][0] += c.hit; g[key][1] += c.steps; g[key][2] += c.fw; } return Object.entries(g).map(([k, v]) => `${k} ${v[0]}/${v[1]} fw${v[2]}`).join(' | '); };
console.log('by setup:', by(n => n.split('__')[1]));
console.log('by piece:', by(n => n.split('__')[0]));
