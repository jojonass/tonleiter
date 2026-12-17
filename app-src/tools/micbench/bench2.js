// Wait-mode simulation for the streaming Listener. Usage: node bench2.js <detect.js> <clipdir> [filter]
const fs = require('fs'), path = require('path');
const [, , detPath, dir, filt] = process.argv;
require(path.resolve(detPath));
const T = globalThis.Tonleiter;
const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'))).filter(n => !filt || filt.split(',').some(f => n.includes(f)));
const tot = { steps: 0, hit: 0, lat: [], falseWrong: 0, trueWrong: 0, wrongSteps: 0, falseAccept: 0, perClip: [], tunes: [] };
let cpu = 0;
for (const name of idx) {
  const meta = JSON.parse(fs.readFileSync(path.join(dir, name + '.json')));
  const raw = fs.readFileSync(path.join(dir, name + '.f32'));
  const sig = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const sr = meta.sr, steps = meta.steps;
  let i = 0, got = new Set(), prev = new Set(), curT = 0;
  const res = steps.map(() => ({ hit: false, t: null, wrong: 0, wrongs: [] }));
  const L = new T.Listener(sr, { a4: 440, gate: +(process.env.GATE || 0.0025), lenient: true, onNote: ev => onEv(ev) });
  const all = steps.flatMap(s => s.notes); L.setRange(Math.min(...all) - 3, Math.max(...all) + 3);
  const advance = (t, ok) => { if (ok) { res[i].hit = true; res[i].t = t; } prev = new Set(steps[i].notes); i++; got = new Set(); L.setExpected(steps[i] ? steps[i].notes : []); };
  function onEv(ev) {
    const s = steps[i]; if (!s) return;
    const exp = s.notes;
    if (ev.kind !== 'other' && exp.includes(ev.midi)) { got.add(ev.midi); if (exp.every(x => got.has(x))) advance(curT, true); return; }
    if (ev.kind === 'other') {
      const m = ev.midi;
      if (exp.includes(m) || prev.has(m) || exp.some(q => (m - q) % 12 === 0)) return;
      res[i].wrong++; res[i].wrongs.push(m);
    }
  }
  L.setExpected(steps[0].notes);
  const CH = 1024, t0 = Date.now();
  for (let pos = 0; pos + CH <= sig.length && i < steps.length; pos += CH) {
    curT = (pos + CH) / sr;
    while (i < steps.length - 1 && curT > (steps[i + 1].fix_t || steps[i + 1].t) + 0.02 && !(steps[i].fix_t && curT < steps[i].fix_t + 0.4)) advance(curT, false);
    L.push(sig.subarray(pos, pos + CH), (pos + CH - 1) / sr);
  }
  cpu += Date.now() - t0;
  const c = { name, steps: steps.length, hit: 0, lat: [], fw: 0, tw: 0, ws: 0, fa: 0, fwl: [] };
  steps.forEach((s, k) => {
    const r = res[k];
    if (s.wrong != null) { c.ws++; if (r.wrong) c.tw++; if (r.hit && r.t < s.fix_t - 0.02) c.fa++; if (r.hit) { c.hit++; c.lat.push(r.t - s.fix_t); } }
    else { if (r.hit) { c.hit++; c.lat.push(r.t - s.t); } c.fw += r.wrong; if (r.wrong) c.fwl.push(k + ':' + s.notes.join('+') + '>' + r.wrongs.join('/')); }
  });
  tot.steps += c.steps; tot.hit += c.hit; tot.lat.push(...c.lat); tot.falseWrong += c.fw; tot.trueWrong += c.tw; tot.wrongSteps += c.ws; tot.falseAccept += c.fa; tot.tunes.push([meta.cents, L.tune]);
  const lm = c.lat.length ? c.lat.slice().sort((a, b) => a - b)[Math.floor(c.lat.length / 2)] : NaN;
  if (process.env.V) console.log(`${name.padEnd(22)} hit ${c.hit}/${c.steps} fw ${c.fw} caught ${c.tw}/${c.ws} fa ${c.fa} lat ${(lm * 1000).toFixed(0)}ms tune ${meta.cents}->${L.tune.toFixed(0)}  miss: ${steps.map((s, k) => res[k].hit ? '' : k + ':' + s.notes.join('+')).filter(Boolean).join(' ')}${c.fwl.length ? '  FW: ' + c.fwl.join(' ') : ''}`);
  tot.perClip.push(c);
}
const Ls = tot.lat.slice().sort((a, b) => a - b), q = p => (Ls[Math.floor(p * (Ls.length - 1))] * 1000).toFixed(0);
console.log(`TOTAL steps heard ${tot.hit}/${tot.steps} (${(100 * tot.hit / tot.steps).toFixed(1)}%)  false wrongs ${tot.falseWrong}  wrong notes caught ${tot.trueWrong}/${tot.wrongSteps}  false accepts ${tot.falseAccept}  latency p50 ${q(0.5)} p90 ${q(0.9)} ms  cpu ${cpu} ms`);
const by = k => { const g = {}; for (const c of tot.perClip) { const key = k(c.name); g[key] = g[key] || [0, 0, 0]; g[key][0] += c.hit; g[key][1] += c.steps; g[key][2] += c.fw; } return Object.entries(g).map(([k, v]) => `${k} ${v[0]}/${v[1]} fw${v[2]}`).join(' | '); };
console.log('by setup:', by(n => n.split('__')[1]));
console.log('by piece:', by(n => n.split('__')[0]));
