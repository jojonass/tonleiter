// Every quiz question must be answerable from the Learn tabs of this floor and the floors before it.
// For each generated question we look up the floor where its content is first taught and fail if that is later.
global.window = global;
require('../src/theory.js'); require('../src/elise-data.js'); require('../src/curriculum.js');
const T = global.Tonleiter;
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
const NEVER = 99;
function taughtAt(tag) {
  const { g, item } = tag;
  switch (g) {
    case 'note':
      if (tag.clef === 'treble') return tag.m >= 60 && tag.m <= 67 ? 1 : tag.m >= 55 && tag.m <= 84 ? 4 : NEVER;
      return tag.m >= 48 && tag.m <= 55 ? 2 : tag.m >= 41 && tag.m <= 64 ? 5 : NEVER;
    case 'key': return isBlack(tag.m) ? 12 : 1;
    case 'interval': return tag.n <= 3 ? 7 : 8;
    case 'value': return { w: 3, h: 3, q: 3, dh: 6, e: 16, dq: 17, s: 30 }[item];
    case 'rest': return { w: 9, h: 9, q: 9, e: 16 }[item];
    case 'beats': return { 44: 3, 34: 6, 24: 30, 68: 33 }[item];
    case 'count': return { e44: 16, e34: 16, dq: 17, s4: 30 }[item];
    case 'symbol': return { slur: 10, tie: 10, p: 13, f: 13, mf: 13, stacc: 13, acc: 13, cresc: 13 }[item] || NEVER;
    case 'dyn': return 13;
    case 'acc': return 12;
    case 'triad': return 15;
    case 'chordtones': return 15;
    case 'keysig': return { C: 18, F: 18, G: 23, D: 23, A: 27, E: 27, 'B♭': 27, 'E♭': 27 }[item] || NEVER;
    case 'keysigm': return Math.max(25, { C: 18, F: 18, G: 23, D: 23, A: 27, E: 27, 'B♭': 27, 'E♭': 27 }[item] || NEVER);
    case 'scale': return { C: 18, F: 18, G: 23, D: 27, A: 27 }[item] || NEVER;
    case 'roman': return { I: 15, IV: 15, V: 15, ii: 34, vi: 34 }[item];
    case 'cadence': return { auth: 21, half: 21, plag: 41, dec: 41 }[item];
    case 'seventh': return { dom: 38, maj: 38, min: 38, dim: 44 }[item];
    case 'inv': return 35;
    case 'degree': return 40;
  }
  return NEVER;
}
let bad = 0, total = 0;
for (const f of T.FLOORS) {
  const issues = new Map();
  for (const spec of f.quiz.gen) for (let i = 0; i < 80; i++) {
    const q = T.makeQuestion(spec); total++;
    if (!q || !q.tag) { issues.set(spec + ' (no tag)', 1); continue; }
    const at = taughtAt(q.tag);
    if (!(at <= f.n)) issues.set(`${spec} asks ${JSON.stringify(q.tag)} (taught on floor ${at})`, 1);
    if (q.opts.length < 2 || q.ans < 0) issues.set(spec + ' broken options', 1);
  }
  if (issues.size) { bad++; console.log(`F${f.n} ${f.title}`); for (const k of issues.keys()) console.log('   ✗ ' + k); }
}
console.log(`${total} questions generated, ${bad} floor(s) with questions that Learn has not taught yet.`);
process.exit(bad ? 1 : 0);
