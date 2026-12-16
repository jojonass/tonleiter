/* Tonleiter — music theory helpers + quiz generators */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};
  const SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], LETPC = [0, 2, 4, 5, 7, 9, 11];
  const name = (m, flat) => (flat ? FL : SH)[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const pcName = (m, flat) => (flat ? FL : SH)[((m % 12) + 12) % 12];
  const isBlack = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // major keys: name, tonic pc, accidental count (+ sharps, - flats)
  const KEYS = [
    ['C', 0, 0], ['G', 7, 1], ['D', 2, 2], ['A', 9, 3], ['E', 4, 4], ['B', 11, 5],
    ['F', 5, -1], ['B♭', 10, -2], ['E♭', 3, -3], ['A♭', 8, -4], ['D♭', 1, -5]
  ];
  const ABCKEY = { 'C': 'C', 'G': 'G', 'D': 'D', 'A': 'A', 'E': 'E', 'B': 'B', 'F': 'F', 'B♭': 'Bb', 'E♭': 'Eb', 'A♭': 'Ab', 'D♭': 'Db' };
  const REL = { 'C': 'A', 'G': 'E', 'D': 'B', 'A': 'F♯', 'E': 'C♯', 'B': 'G♯', 'F': 'D', 'B♭': 'G', 'E♭': 'C', 'A♭': 'F', 'D♭': 'B♭' };
  const SHARPS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'], FLATS = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
  const MAJ = [0, 2, 4, 5, 7, 9, 11];

  // midi -> ABC pitch token (explicit accidentals, key of C)
  function abcPitch(m, flat) {
    const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12) - 1;
    let letterIdx, acc = '';
    if (isBlack(m)) {
      if (flat) { letterIdx = LETPC.indexOf(pc + 1); acc = '_'; } else { letterIdx = LETPC.indexOf(pc - 1); acc = '^'; }
    } else letterIdx = LETPC.indexOf(pc);
    let L = LET[letterIdx], s = acc;
    if (oct >= 5) { s += L.toLowerCase() + "'".repeat(oct - 5); } else { s += L + ','.repeat(4 - oct); }
    return s;
  }
  function staffAbc(notes, clef, opt = {}) {
    // notes: array of midi or arrays (chords); renders whole notes
    const body = notes.map(n => Array.isArray(n) ? '[' + n.map(x => abcPitch(x, opt.flat)).join('') + ']4' : abcPitch(n, opt.flat) + '4').join(opt.melodic === false ? '' : ' ');
    return `X:1\nL:1/4\nM:none\nK:${opt.key || 'C'} clef=${clef}\n${body} |]`;
  }
  function triad(root, q) { const iv = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8] }[q]; return iv.map(i => root + i); }
  const QNAME = { maj: 'major', min: 'minor', dim: 'diminished', aug: 'augmented' };

  // ---------- question generators ----------
  // Most generators take an optional list of allowed items, so a floor only asks what its Learn tabs have taught.
  // Every question carries a tag {g, item} so tests can check it against the curriculum.
  const allow = (items, list, key = 0) => { if (!list) return items; const ok = String(list).split(','); const f = items.filter(i => ok.includes(i[key])); return f.length ? f : items; };
  // each returns {q, staff?, kb?, opts:[], ans:0, why}
  const gens = {
    note(clef, lo, hi) {
      lo = +lo; hi = +hi;
      let m; do { m = lo + rnd(hi - lo + 1); } while (isBlack(m));
      const right = pcName(m);
      const wrong = shuffle(LET.filter(l => l !== right)).slice(0, 3);
      return { tag: { g: 'note', clef, m }, q: 'Name this note.', staff: staffAbc([m], clef), opts: [right, ...wrong], why: `It's ${name(m)}. ${clef === 'treble' ? 'Landmarks: G4 is the 2nd line, middle C the ledger line below.' : 'Landmarks: F3 is the 4th line (between the clef dots), middle C the ledger line above.'}` };
    },
    key(lo, hi, mode) {
      lo = +lo; hi = +hi; let m; do { m = lo + rnd(hi - lo + 1); } while (mode === 'w' && isBlack(m));
      const right = isBlack(m) ? pcName(m) + ' / ' + pcName(m, true) : pcName(m);
      const pool = []; for (let i = 0; i < 12; i++) { if (mode === 'w' && isBlack(i)) continue; const s = isBlack(i) ? SH[i] + ' / ' + FL[i] : SH[i]; if (s !== right) pool.push(s); }
      return { tag: { g: 'key', m }, q: 'Which key is marked?', kb: { lo: Math.min(lo, m - 4), hi: Math.max(hi, m + 4), mark: [m] }, opts: [right, ...shuffle(pool).slice(0, 3)], why: isBlack(m) ? `A black key has two names: ${pcName(m)} (sharp of the key below) or ${pcName(m, true)} (flat of the key above).` : `Use the black-key groups: C is left of the group of two, F is left of the group of three.` };
    },
    interval(lo, hi) {
      lo = +lo; hi = +hi; const n = lo + rnd(hi - lo + 1);
      const ordn = ['', '', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave'];
      const start = 2 + rnd(5); // letter index from C4 region
      const a = 60 + LETPC[start % 7] - (start >= 7 ? 0 : 0), bIdx = start + n - 1;
      const b = 60 + LETPC[bIdx % 7] + 12 * Math.floor(bIdx / 7);
      const wrong = shuffle([2, 3, 4, 5, 6, 7, 8].filter(x => x !== n)).slice(0, 3).map(x => ordn[x]);
      return { tag: { g: 'interval', n }, q: 'What interval is this?', staff: staffAbc([a, b], 'treble'), opts: [ordn[n], ...wrong], why: `Count letters including both notes: ${LET[start % 7]} up to ${LET[bIdx % 7]} = ${n} letters → a ${ordn[n]}.` };
    },
    value(list) {
      const all = [['w', 'whole note', '4 beats'], ['h', 'half note', '2 beats'], ['q', 'quarter note', '1 beat'], ['e', 'eighth note', '½ beat'], ['dh', 'dotted half note', '3 beats'], ['dq', 'dotted quarter note', '1½ beats'], ['s', 'sixteenth note', '¼ beat']];
      const items = all.map(i => [i[1], i[2]]);
      const [code, n, v] = pick(allow(all, list));
      return { tag: { g: 'value', item: code }, q: `In 4/4, how long is a ${n}?`, opts: [v, ...shuffle(items.map(i => i[1]).filter(x => x !== v)).slice(0, 3)], why: `A ${n} lasts ${v}. A dot adds half the note's value.` };
    },
    rest(list) {
      const all = [['w', 'whole rest (hangs from the 4th line)', 'a whole bar / 4 beats'], ['h', 'half rest (sits on the 3rd line)', '2 beats'], ['q', 'quarter rest (the squiggle)', '1 beat'], ['e', 'eighth rest (a 7 with a dot)', '½ beat']];
      const items = all.map(i => [i[1], i[2]]);
      const [code, n, v] = pick(allow(all, list));
      return { tag: { g: 'rest', item: code }, q: `How long is a ${n} in 4/4?`, opts: [v, ...shuffle(items.map(i => i[1]).filter(x => x !== v)).slice(0, 3)], why: 'Every note value has a matching rest of the same length.' };
    },
    beats34(list) {
      const all = [['34', '3/4', '3 quarter-note beats'], ['44', '4/4', '4 quarter-note beats'], ['24', '2/4', '2 quarter-note beats'], ['68', '6/8', '6 eighth notes (2 big beats)']];
      const items = all.map(i => [i[1], i[2]]);
      const [code, n, v] = pick(allow(all, list));
      return { tag: { g: 'beats', item: code }, q: `What does ${n} mean?`, opts: [v, ...shuffle(items.map(i => i[1]).filter(x => x !== v))], why: 'Top number = how many beats per bar; bottom number = which note gets one beat (4 = quarter, 8 = eighth).' };
    },
    beats44e(list) {
      const qs = [['e44', 'How many eighth notes fill a bar of 4/4?', '8', ['4', '6', '16']], ['s4', 'How many sixteenth notes equal one quarter note?', '4', ['2', '3', '8']], ['e34', 'How many eighth notes fill a bar of 3/4?', '6', ['3', '4', '8']], ['dq', 'A dotted quarter + an eighth equals…', '2 beats', ['1½ beats', '3 beats', '1 beat']]];
      const [code, q, a, w] = pick(allow(qs, list)); return { tag: { g: 'count', item: code }, q, opts: [a, ...w], why: 'Eighths = ½ beat, sixteenths = ¼ beat (in 4/4 and 3/4).' };
    },
    keysig(lo, hi, minor) {
      let pool;
      if (isNaN(+lo)) { const names = String(lo).split(',').map(x => x.replace('b', '♭')); pool = KEYS.filter(k => names.includes(k[0])); minor = minor || hi === 'm'; }
      else { lo = +lo; hi = +hi; pool = KEYS.filter(k => Math.abs(k[2]) >= lo && Math.abs(k[2]) <= hi); }
      const k = pick(pool), right = minor ? REL[k[0]] + ' minor' : k[0] + ' major';
      const others = shuffle(KEYS.filter(x => x !== k)).slice(0, 3).map(x => minor ? REL[x[0]] + ' minor' : x[0] + ' major');
      const acc = k[2] > 0 ? SHARPS.slice(0, k[2]).map(s => s + '♯').join(' ') : k[2] < 0 ? FLATS.slice(0, -k[2]).map(s => s + '♭').join(' ') : 'none';
      const abc = `X:1\nL:1/4\nM:none\nK:${ABCKEY[k[0]]}${minor ? '' : ''} clef=treble\nx4 |]`;
      return { tag: { g: minor ? 'keysigm' : 'keysig', item: k[0] }, q: `Which ${minor ? 'minor' : 'major'} key has this key signature?`, staff: abc, opts: [right, ...others], why: `Accidentals: ${acc}. ${k[2] > 0 ? 'Sharp keys: go up a half step from the last sharp.' : k[2] < 0 ? 'Flat keys: the second-to-last flat names the key (F major has one flat: B♭).' : 'No sharps or flats: C major / A minor.'}${minor ? ' The relative minor is 3 half steps below the major tonic.' : ''}` };
    },
    keysigm(lo, hi) { return gens.keysig(lo, isNaN(+lo) ? 'm' : hi, true); },
    scale(list) {
      const ks = list.split(',').map(s => s.trim()), kn = pick(ks), k = KEYS.find(x => x[0] === kn || x[0] === kn.replace('b', '♭'));
      if (!k || k[2] === 0) return { tag: { g: 'scale', item: 'C' }, q: 'How many sharps or flats does C major have?', opts: ['None', 'One (F♯)', 'One (B♭)', 'Two'], why: 'C major uses only white keys.' };
      const acc = k[2] > 0 ? SHARPS.slice(0, k[2]).map(s => s + '♯') : FLATS.slice(0, -k[2]).map(s => s + '♭');
      const right = acc.join(', ');
      const decoys = shuffle(KEYS.filter(x => x[2] !== 0 && x !== k)).slice(0, 3).map(x => (x[2] > 0 ? SHARPS.slice(0, x[2]).map(s => s + '♯') : FLATS.slice(0, -x[2]).map(s => s + '♭')).join(', '));
      return { tag: { g: 'scale', item: k[0] }, q: `Which accidentals belong to ${k[0]} major?`, opts: [right, ...new Set(decoys)].slice(0, 4), why: `${k[0]} major: ${right}. They appear so the W-W-H-W-W-W-H pattern works from ${k[0]}.` };
    },
    triad(qs) {
      const qual = qs.split(',');
      const q = pick(qual), root = 60 + pick([0, 2, 4, 5, 7, 9]);
      const notes = triad(root, q), right = pcName(root) + ' ' + QNAME[q];
      const decoy = shuffle(['maj', 'min', 'dim', 'aug'].filter(x => x !== q)).slice(0, 2).map(x => pcName(root) + ' ' + QNAME[x]);
      decoy.push(pcName(root + 7) + ' ' + QNAME[q]);
      return { tag: { g: 'triad', item: q }, q: 'Name this triad (root position).', staff: staffAbc([notes], 'treble', { flat: [5, 10, 3].includes(root % 12) }), opts: [right, ...decoy], why: `Root ${pcName(root)}. Bottom 3rd = ${q === 'maj' || q === 'aug' ? 4 : 3} half steps, top 3rd = ${q === 'maj' || q === 'dim' ? 3 : 4} → ${QNAME[q]}.` };
    },
    chordtones(list) {
      const ks = list.split(','), kn = pick(ks), root = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69 }[kn] || 60;
      const nm = n => pcName(n, kn === 'F');
      const right = triad(root, 'maj').map(nm).join(' – ');
      const decoys = [triad(root, 'min').map(nm).join(' – '), [root, root + 5, root + 9].map(nm).join(' – '), [root, root + 2, root + 4].map(nm).join(' – ')];
      return { tag: { g: 'chordtones', item: kn }, q: `Which notes make the ${kn} major triad?`, opts: [right, ...decoys], why: `Root + major 3rd (4 half steps) + perfect 5th (7 half steps): ${right}.` };
    },
    roman(list, degs) {
      const ks = list.split(','), kn = pick(ks), k = KEYS.find(x => x[0] === kn) || KEYS[0];
      const deg = pick(allow([['IV', 3], ['V', 4], ['I', 0], ['ii', 1], ['vi', 5]], degs));
      const scale = MAJ.map(i => (k[1] + i) % 12), flat = k[2] < 0;
      const r = scale[deg[1]], right = pcName(r, flat) + (deg[0] === deg[0].toLowerCase() ? ' minor' : ' major');
      const others = shuffle([0, 1, 3, 4, 5].filter(x => x !== deg[1])).slice(0, 3).map(i => pcName(scale[i], flat) + ([1, 2, 5].includes(i) ? ' minor' : ' major'));
      return { tag: { g: 'roman', item: deg[0] }, q: `In ${k[0]} major, which chord is ${deg[0]}?`, opts: [right, ...others], why: `Count up the ${k[0]} major scale to degree ${deg[1] + 1}: ${pcName(r, flat)}. Capital numeral = major chord, small = minor.` };
    },
    acc() {
      const qs = [['A sharp (♯) …', 'raises a note by a half step', ['lowers a note by a half step', 'cancels a flat only', 'raises a note by a whole step']],
        ['A natural (♮) …', 'cancels a sharp or flat', ['raises a note', 'lowers a note', 'lasts the whole piece']],
        ['An accidental written in a bar lasts…', 'until the bar line', ['for the whole piece', 'for that one note only', 'for two bars']],
        ['Which keys are a half step apart with no black key between?', 'E–F and B–C', ['C–D and F–G', 'A–B and D–E', 'G–A and C–D']]];
      const [q, a, w] = pick(qs); return { tag: { g: 'acc' }, q, opts: [a, ...w], why: 'Half step = the very next key. Accidentals last only to the bar line.' };
    },
    symbol(list) {
      const all = [['p', 'p', 'soft'], ['f', 'f', 'loud'], ['mf', 'mf', 'medium loud'], ['stacc', 'staccato (dot)', 'short and detached'], ['slur', 'legato (slur)', 'smooth and connected'], ['ferm', 'fermata (𝄐)', 'hold longer than written'], ['acc', 'accent (>)', 'stress that note'], ['cresc', 'crescendo (<)', 'gradually louder'], ['rit', 'rit. (ritardando)', 'gradually slower'], ['tie', 'tie', 'hold for both note values (play once)']];
      const items = all.map(i => [i[1], i[2]]);
      const [code, n, v] = pick(allow(all, list)); return { tag: { g: 'symbol', item: code }, q: `What does "${n}" mean?`, opts: [v, ...shuffle(items.filter(x => x[1] !== v).map(x => x[1])).slice(0, 3)], why: `"${n}" = ${v}.` };
    },
    dyn() {
      const order = ['pp', 'p', 'mp', 'mf', 'f', 'ff'], a = rnd(5), b = a + 1 + rnd(5 - a);
      return { tag: { g: 'dyn' }, q: `Which is louder: ${order[a]} or ${order[b]}?`, opts: [order[b], order[a], 'They are the same', 'It depends on the tempo'], why: 'From softest to loudest: pp p mp mf f ff.' };
    },
    inv() {
      const root = 60 + pick([0, 5, 7, 2, 9]), q = pick(['maj', 'min']), t = triad(root, q), inv = rnd(3);
      const notes = inv === 0 ? t : inv === 1 ? [t[1], t[2], t[0] + 12] : [t[2], t[0] + 12, t[1] + 12];
      const opts = ['root position', '1st inversion', '2nd inversion'];
      return { tag: { g: 'inv' }, q: `This is a ${pcName(root)} ${QNAME[q]} chord. Which position?`, staff: staffAbc([notes], 'treble', { flat: [5, 10].includes(root % 12) }), opts: [opts[inv], ...opts.filter((_, i) => i !== inv), 'not a triad'], why: inv === 0 ? 'All in 3rds (snowman): root at the bottom.' : inv === 1 ? 'The 3rd is at the bottom; the root sits on top of the 4th gap.' : 'The 5th is at the bottom; the root is the upper note of the 4th.' };
    },
    seventh(list) {
      const all = [['dom', 'G – B – D – F', 'G7 (dominant 7th)'], ['maj', 'C – E – G – B', 'Cmaj7 (major 7th)'], ['min', 'D – F – A – C', 'Dm7 (minor 7th)'], ['dim', 'B – D – F – A♭', 'Bdim7 (diminished 7th)'], ['min', 'A – C – E – G', 'Am7 (minor 7th)'], ['dom', 'D – F♯ – A – C', 'D7 (dominant 7th)']];
      const items = all.map(i => [i[1], i[2]]);
      const [code, n, v] = pick(allow(all, list)); return { tag: { g: 'seventh', item: code }, q: `Name the chord ${n}.`, opts: [v, ...shuffle(items.filter(x => x[1] !== v).map(x => x[1])).slice(0, 3)], why: 'Dominant 7th = major triad + minor 7th; major 7th = major triad + major 7th; minor 7th = minor triad + minor 7th; diminished 7th = all minor 3rds.' };
    },
    cadence(list) {
      const all = [['auth', 'V → I', 'authentic (full stop)'], ['plag', 'IV → I', 'plagal ("Amen")'], ['half', 'I → V', 'half (comma)'], ['dec', 'V → vi', 'deceptive (surprise)']];
      const items = all.map(i => [i[1], i[2]]);
      const [code, n, v] = pick(allow(all, list)); return { tag: { g: 'cadence', item: code }, q: `A phrase that ends ${n} is a…`, opts: [v, ...items.filter(x => x[1] !== v).map(x => x[1])], why: 'Cadences are musical punctuation: V–I full stop, ends on V comma, IV–I Amen, V–vi surprise.' };
    },
    degree() {
      const items = [['1st', 'tonic'], ['2nd', 'supertonic'], ['3rd', 'mediant'], ['4th', 'subdominant'], ['5th', 'dominant'], ['6th', 'submediant'], ['7th', 'leading tone']];
      const [n, v] = pick(items); return { tag: { g: 'degree' }, q: `The ${n} degree of a major scale is called the…`, opts: [v, ...shuffle(items.filter(x => x[1] !== v).map(x => x[1])).slice(0, 3)], why: 'Tonic, supertonic, mediant, subdominant, dominant, submediant, leading tone.' };
    }
  };
  function makeQuestion(spec) {
    const [g, ...args] = spec.split(':');
    const fn = gens[g]; if (!fn) return null;
    const q = fn(...args);
    // shuffle options, keep track of the right one
    const right = q.opts[0], opts = shuffle([...new Set(q.opts)]);
    return Object.assign(q, { opts, ans: opts.indexOf(right) });
  }
  function fixedQuestion(f) {
    const right = f.a[0], opts = shuffle(f.a);
    return { q: f.q, opts, ans: opts.indexOf(right), why: f.why || '' };
  }
  Object.assign(T, { name, pcName, isBlack, abcPitch, staffAbc, KEYS, REL, makeQuestion, fixedQuestion, shuffle, pick, triad, SH, FL, MAJ });
})(typeof window !== 'undefined' ? window : globalThis);
