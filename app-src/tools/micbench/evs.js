const fs = require('fs'), path = require('path');
const [, , detPath, name, t0, t1] = process.argv;
require(path.resolve(detPath)); const T = globalThis.Tonleiter;
const dir = 'clips', meta = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'))); const raw = fs.readFileSync(path.join(dir, name + '.f32'));
const sig = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), sr = meta.sr, steps = meta.steps;
let i = 0, got = new Set(), curT = 0;
const L = new T.Listener(sr, { onNote: ev => { if (curT > +t0 && curT < +t1) console.log(`now=${curT.toFixed(3)} step=${i} exp=${steps[i] && steps[i].notes} EV ${ev.kind} ${ev.midi} t=${ev.t.toFixed(3)} s=${ev.s.toFixed(2)}`); const s = steps[i]; if (!s) return; if (ev.kind !== 'other' && s.notes.includes(ev.midi)) { got.add(ev.midi); if (s.notes.every(x => got.has(x))) adv(true); } } });
L.debug = []; L.debugNotes = (process.env.DN || '').split(',').map(Number);
const adv = ok => { if (curT > +t0 && curT < +t1) console.log(`now=${curT.toFixed(3)} ADV step ${i} ok=${ok}`); i++; got = new Set(); L.setExpected(steps[i] ? steps[i].notes : []); };
L.setExpected(steps[0].notes);
for (let pos = 0; pos + 1024 <= sig.length && i < steps.length; pos += 1024) {
  curT = (pos + 1024) / sr;
  while (i < steps.length - 1 && curT > (steps[i + 1].fix_t || steps[i + 1].t) + 0.02 && !(steps[i].fix_t && curT < steps[i].fix_t + 0.4)) adv(false);
  L.push(sig.subarray(pos, pos + 1024), (pos + 1023) / sr);
  if (curT > +t0 && curT < +t1) for (const d of L.debug) if (!process.env.ALL ? /SLIDE|TX|ok=true|OTHER/.test(d) : true) console.log('   ', d.slice(0, 150));
  L.debug.length = 0;
}
