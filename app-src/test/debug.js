require('../src/detect.js');
const { PitchEngine } = globalThis.Tonleiter;
const src = require('fs').readFileSync('test/detect.test.js','utf8');
eval(src.split('function run(')[0].replace("require('../src/detect.js');",'').replace("const { PitchEngine, NoteTracker, midiHz } = globalThis.Tonleiter;","const {midiHz}=globalThis.Tonleiter;"));
const name = m => ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][m % 12] + (Math.floor(m / 12) - 1);
const notes = JSON.parse(process.argv[2]);
const sr=48000, sig = render(notes, 1.2, sr, {});
const eng = new PitchEngine(sr); const N=eng.long.n, hop=800; const buf=new Float32Array(N);
for (let pos=hop; pos<sig.length; pos+=hop){ buf.fill(0); const s=Math.max(0,pos-N); buf.set(sig.subarray(s,pos),N-(pos-s));
 const f=eng.process(buf,pos/sr); if(!f.gate) continue;
 const t=pos/sr; if (t>0.9) break;
 console.log(t.toFixed(3), f.onset?'ON ':'   ', 'flux',f.flux.toFixed(1), f.notes.map(n=>name(n.midi)+':'+n.s.toFixed(2)).join(' '));
}
