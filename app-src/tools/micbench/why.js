// Run the real wait-mode flow on one clip and print the detector's reasoning while each missed step is expected
const fs = require('fs'), path = require('path');
const [, , detPath, name, only] = process.argv;
require(path.resolve(detPath)); const T = globalThis.Tonleiter;
const dir = 'clips', meta = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'))); const raw = fs.readFileSync(path.join(dir, name + '.f32'));
const sig = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), sr = meta.sr, steps = meta.steps;
let i = 0, got = new Set(), curT = 0; const logs = steps.map(() => []), hit = steps.map(() => false);
const L = new T.Listener(sr, { onNote: ev => { logs[i] && logs[i].push(`  EV ${ev.kind} ${ev.midi} t=${ev.t.toFixed(3)}`); const s = steps[i]; if (!s) return; if (ev.kind !== 'other' && s.notes.includes(ev.midi)) { got.add(ev.midi); if (s.notes.every(x => got.has(x))) adv(true); } } });
L.debug = [];
const origSl = L.evalSliding.bind(L);
L.evalSliding = (p, out, gate) => { const len0 = L.debug.length; const r = origSl(p, out, gate); return r; };
const adv = ok => { hit[i] = ok; i++; got = new Set(); L.setExpected(steps[i] ? steps[i].notes : []); };
const all = steps.flatMap(s => s.notes); L.setRange(Math.min(...all) - 3, Math.max(...all) + 3);
L.setExpected(steps[0].notes);
const ons = []; const oref = L.refine.bind(L); L.refine = p => { const n = oref(p); ons.push(n / sr); return n; };
for (let pos = 0; pos + 1024 <= sig.length && i < steps.length; pos += 1024) {
  curT = (pos + 1024) / sr;
  while (i < steps.length - 1 && curT > (steps[i + 1].fix_t || steps[i + 1].t) + 0.02 && !(steps[i].fix_t && curT < steps[i].fix_t + 0.4)) adv(false);
  const k = i;
  L.push(sig.subarray(pos, pos + 1024), (pos + 1023) / sr);
  if (L.debug.length) { (logs[k] || []).push(...L.debug.map(x => '  ' + x)); L.debug.length = 0; }
}
steps.forEach((s, k) => { if (only != null ? k === +only : !hit[k]) { console.log(`STEP ${k} t=${s.t.toFixed(3)} notes ${s.notes} hit=${hit[k]} onsets near: ${ons.filter(o => Math.abs(o - s.t) < 0.1).map(o => (o - s.t).toFixed(3)).join(',') || 'none'}`); console.log(logs[k].slice(0, 14).join('\n')); } });
