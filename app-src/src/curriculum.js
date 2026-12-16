/* Tonleiter — the tower curriculum.
   Every piece is public domain (traditional / composer died before 1956) or an original étude.
   ABC music: L sets the default note length; voice "h" = hand (R/L). */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};

  const WINGS = [
    { n: 1, name: 'First Steps', level: 'RCM Prep A · ABRSM Initial', blurb: 'Finger numbers, middle C, both clefs, first hands-together.' },
    { n: 2, name: 'Reading & Rhythm', level: 'RCM Prep B · ABRSM Initial–1', blurb: 'Intervals, rests, ties, new positions, accidentals, dynamics.' },
    { n: 3, name: 'Chords & Harmony', level: 'RCM Level 1 · ABRSM Grade 1', blurb: 'Triads, I–IV–V7, eighths, dotted rhythms, key of F, waltz bass.' },
    { n: 4, name: 'Scales & Keys', level: 'RCM Level 2 · ABRSM Grade 1–2', blurb: 'Thumb-under scales, key signatures, minor keys, modes, circle of fifths.' },
    { n: 5, name: 'Hand Independence', level: 'RCM Level 3 · ABRSM Grade 2', blurb: 'Alberti bass, 16ths, triplets, syncopation, 6/8, canons.' },
    { n: 6, name: 'Colour & Pedal', level: 'RCM Level 4 · ABRSM Grade 3', blurb: 'Inversions, arpeggios, sustain pedal, seventh chords.' },
    { n: 7, name: 'The Intermediate Gate', level: 'RCM Level 5–7 · ABRSM Grade 4–5', blurb: 'Two-octave scales, cadences in four keys, Bach Prelude in C — and the goal: the complete Für Elise.' }
  ];

  // ---------- generators ----------
  const LET = 'CDEFGAB';
  function tok(li, oct, acc) { // letter index (can exceed 6), base octave
    const L = LET[((li % 7) + 7) % 7], o = oct + Math.floor(li / 7);
    return (acc || '') + (o >= 5 ? L.toLowerCase() + "'".repeat(o - 5) : L + ','.repeat(4 - o));
  }
  function bars(items, barLen) { // items: [token, len]
    let out = '', acc = 0;
    for (const [t, l] of items) { out += t + ' '; acc += l; if (acc >= barLen) { out += '| '; acc = 0; } }
    return out.trim().replace(/\|\s*$/, '') + ' |]';
  }
  function scaleLine(tonic, oct, nOct, up, raise7) {
    const t = LET.indexOf(tonic), n = 7 * nOct, notes = [];
    for (let i = 0; i <= n; i++) notes.push(i);
    const down = notes.slice(0, -1).reverse();
    const fDown = up.slice().reverse().slice(1);
    const mk = (i, f) => '!' + f + '!' + tok(t + i, oct, raise7 && (i % 7) === 6 ? '^' : '');
    const items = notes.map((i, k) => [mk(i, up[k]), 1]).concat(down.map((i, k) => [mk(i, fDown[k]), 1]));
    return items;
  }
  function pad(items, barLen) { let s = items.reduce((a, b) => a + b[1], 0); while (s % barLen) { items.push(['z', 1]); s++; } return items; }
  function rests(n, barLen) { return Array.from({ length: n }, () => ['z' + barLen, barLen]); }
  const FING = {
    rh1: [1, 2, 3, 1, 2, 3, 4, 5], rh1F: [1, 2, 3, 4, 1, 2, 3, 4], lh1: [5, 4, 3, 2, 1, 3, 2, 1],
    rh2: [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5], lh2: [5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1]
  };
  // hands separately: RH alone, then LH alone (eighth notes in 4/4)
  function scalePieceHS(title, K, tonic, rhOct, list) {
    const R = [], Lh = [];
    for (const s of list) {
      const r = pad(scaleLine(tonic, rhOct, 1, s.rh || FING.rh1, s.raise7), 8), l = pad(scaleLine(tonic, rhOct - 1, 1, FING.lh1, s.raise7), 8);
      R.push(...r, ...rests(l.length / 8, 8)); Lh.push(...rests(r.length / 8, 8), ...l);
    }
    return { title, by: 'Scale study', src: 'Technique (RCM-style)', M: '4/4', L: '1/8', tempo: 72, K,
      voices: [{ h: 'R', clef: 'treble', m: bars(R, 8) }, { h: 'L', clef: 'bass', m: bars(Lh, 8) }] };
  }
  function arpLine(tonic, oct, up) {
    const t = LET.indexOf(tonic), idx = [0, 2, 4, 7, 9, 11, 14];
    const fu = up, fd = [3, 2, 1, 3, 2, 1];
    const items = idx.map((i, k) => ['!' + fu[k] + '!' + tok(t + i, oct) + (k === 6 ? '2' : ''), k === 6 ? 2 : 1]);
    const dn = [11, 9, 7, 4, 2, 0];
    dn.forEach((i, k) => items.push(['!' + fd[k] + '!' + tok(t + i, oct) + (k === 5 ? '2' : ''), k === 5 ? 2 : 1]));
    items.push(['z', 1]);
    return items;
  }
  function arpLineLH(tonic, oct) {
    const t = LET.indexOf(tonic), idx = [0, 2, 4, 7, 9, 11, 14], fu = [5, 4, 2, 1, 4, 2, 1], fd = [2, 4, 1, 2, 4, 5];
    const items = idx.map((i, k) => ['!' + fu[k] + '!' + tok(t + i, oct) + (k === 6 ? '2' : ''), k === 6 ? 2 : 1]);
    [11, 9, 7, 4, 2, 0].forEach((i, k) => items.push(['!' + fd[k] + '!' + tok(t + i, oct) + (k === 5 ? '2' : ''), k === 5 ? 2 : 1]));
    items.push(['z', 1]);
    return items;
  }
  function arpPiece() {
    const R = [], L = [];
    for (const [ton, K] of [['C', 'C'], ['A', 'Am']]) {
      const r = arpLine(ton, 4, [1, 2, 3, 1, 2, 3, 5]), l = arpLineLH(ton, ton === 'A' ? 2 : 2);
      R.push(...r, ...rests(2, 8)); L.push(...rests(2, 8), ...l);
    }
    return { title: 'Arpeggios: C major & A minor', by: 'Arpeggio study', src: 'Technique (RCM-style)', M: '4/4', L: '1/8', tempo: 66, K: 'C',
      voices: [{ h: 'R', clef: 'treble', m: bars(R, 8) }, { h: 'L', clef: 'bass', m: bars(L, 8) }] };
  }
  function contraryPiece() {
    const r = scaleLine('C', 4, 2, FING.rh2), up = r.slice(0, 15), dn = r.slice(15);
    const lUp = [], lDn = [];
    // LH mirrors: from C4 downward two octaves, then back up
    const lf = [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5];
    for (let i = 0; i <= 14; i++) lUp.push(['!' + lf[i] + '!' + tok(7 - i + 7, 2), 1]);
    for (let i = 13; i >= 0; i--) lDn.push(['!' + lf[i] + '!' + tok(7 - i + 7, 2), 1]);
    const R = [...up, ['z', 1], ...dn, ['z', 1], ['z', 1]], L = [...lUp, ['z', 1], ...lDn, ['z', 1], ['z', 1]];
    return { title: 'C major, two octaves, contrary motion', by: 'Scale study', src: 'Technique (RCM Level 1–5)', M: '4/4', L: '1/8', tempo: 69, K: 'C',
      voices: [{ h: 'R', clef: 'treble', m: bars(R, 8) }, { h: 'L', clef: 'bass', m: bars(L, 8) }] };
  }
  // Bach Prelude in C (BWV 846): bass, tenor, RH arpeggio per bar
  const PRELUDE = [['C', 'E', 'Gce'], ['C', 'D', 'Adf'], ['B,', 'D', 'Gdf'], ['C', 'E', 'Gce'], ['C', 'E', 'Aea'], ['C', 'D', '^FAd'], ['B,', 'D', 'Gdg'], ['B,', 'C', 'EGc'], ['A,', 'C', 'EGc'], ['D,', 'A,', 'D^Fc'], ['G,', 'B,', 'DGB'], ['G,', '_B,', 'EG^c'], ['F,', 'A,', 'DAd'], ['F,', '_A,', 'DFB'], ['E,', 'G,', 'CGc'], ['E,', 'F,', 'A,CF'], ['D,', 'F,', 'A,CF'], ['G,,', 'D,', 'G,B,F'], ['C,', 'E,', 'G,CE']];
  function prelude(n, title) {
    const sp = s => s.match(/[_^=]?[A-Ga-g][,']*/g);
    const R = [], B = [], Tn = [];
    PRELUDE.slice(0, n).forEach(([b, t, r]) => {
      const a = sp(r).join(''), half = 'z2 ' + a + a;
      R.push(half + ' ' + half); B.push(b + '8 ' + b + '8'); Tn.push('x ' + t + '3- ' + t + '4 x ' + t + '3- ' + t + '4');
    });
    return { title, by: 'J. S. Bach (1722), BWV 846', src: 'Public domain — Well-Tempered Clavier I', M: '4/4', L: '1/16', tempo: 60, K: 'C',
      voices: [{ h: 'R', clef: 'treble', m: R.join(' | ') + ' |]' }, { h: 'L', clef: 'bass', m: B.join(' | ') + ' |]', stem: 'down' }, { h: 'L', clef: 'bass', m: Tn.join(' | ') + ' |]', staffWith: 1, stem: 'up' }] };
  }

  const P = (title, by, src, M, L, tempo, K, R, Lh, extra) => Object.assign({ title, by, src, M, L, tempo, K, voices: [R && { h: 'R', clef: 'treble', m: R }, Lh && { h: 'L', clef: 'bass', m: Lh }].filter(Boolean) }, extra || {});
  const kb = (lo, hi, marks, hand) => ({ lo, hi, hand, marks });

  const F = [
    // ---------------- Wing 1 ----------------
    { w: 1, title: 'Middle C & Finger Numbers',
      concept: { bullets: ['Fingers are numbered 1–5 on both hands: thumb = 1, pinky = 5.', 'Black keys come in groups of 2 and 3. C is the white key just left of every group of 2.', 'Middle C (C4) is the C nearest the middle of the piano.', 'Right-hand C position: thumb on middle C, one finger per white key — C D E F G.', 'The musical alphabet is only 7 letters: A B C D E F G, then it repeats.', 'On the treble staff (right hand): middle C sits on a short ledger line below the staff, D hangs just under the bottom line, E is on the bottom line, F in the first space, G on the 2nd line.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\nC4 D4 E4 F4 G4 |]\nw: C D E F G',
        kb: kb(55, 72, [[60, 1], [62, 2], [64, 3], [65, 4], [67, 5]], 'R') },
      quiz: { fixed: [{ q: 'Which finger is number 1?', a: ['Thumb', 'Index finger', 'Pinky', 'Middle finger'] }, { q: 'Where is C on the keyboard?', a: ['Just left of each group of 2 black keys', 'Just right of each group of 2 black keys', 'Just left of each group of 3 black keys', 'Between E and F'] }], gen: ['key:60:67:w', 'note:treble:60:67', 'key:60:67:w'] },
      piece: P('Five-Finger Walk', 'Original étude', 'Tonleiter original', '4/4', '1/4', 80, 'C', '!1!C D E F | !5!G F E D | C D E F | G4 | G F E D | C D E F | E D C D | C4 |]', null),
      tips: ['One finger per key: never change fingers inside C position.', 'Say the note names out loud the first time through.'] },
    { w: 1, title: 'Left Hand C Position & Bass Clef',
      concept: { bullets: ['The bass clef is for the left hand and low notes. Its two dots surround the F line (F3) — it is also called the F clef.', 'Left-hand C position: pinky (5) on C3, thumb (1) on G3.', 'Left-hand finger numbers run backwards on the keys: 5 4 3 2 1 going up.', 'Landmarks: middle C sits on a ledger line just above the bass staff; F3 is the 4th line.', 'On the bass staff (left hand): C3 is in the 2nd space, D3 on the middle line, E3 in the 3rd space, F3 on the 4th line, G3 in the top space.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=bass\nC,4 D,4 E,4 F,4 G,4 |]\nw: C D E F G',
        kb: kb(45, 62, [[48, 5], [50, 4], [52, 3], [53, 2], [55, 1]], 'L') },
      quiz: { fixed: [{ q: 'In left-hand C position, which finger plays G3?', a: ['1 (thumb)', '5 (pinky)', '3', '2'] }, { q: 'The two dots of the bass clef surround which note?', a: ['F3', 'G4', 'C4', 'A3'] }], gen: ['note:bass:48:55', 'key:48:55:w', 'note:bass:48:55'] },
      piece: P('Low Walk', 'Original étude', 'Tonleiter original', '4/4', '1/4', 80, 'C', null, '!5!C, D, E, F, | !1!G,4 | G, F, E, D, | C,4 | C, E, G, E, | F, D, E, C, | D, E, F, D, | C,4 |]'),
      tips: ['Bars 5–6 skip a key (C–E–G): those are 3rds — fingers 5, 3, 1.'] },
    { w: 1, title: 'Quarter, Half & Whole Notes',
      concept: { bullets: ['Music is counted in beats. Quarter note = 1 beat, half note = 2 beats, whole note = 4 beats.', 'The time signature 4/4: top number = 4 beats per bar, bottom 4 = the quarter note gets one beat.', 'Bar lines split music into bars (measures). Every bar of 4/4 adds up to 4 beats.', 'Count out loud "1 2 3 4" while you play — counting keeps every note the right length.'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C\nC4 | E2 G2 | C D E F | G4 |]\nw: whole~(1~2~3~4) | half~(1~2) half~(3~4) | 1 2 3 4 | whole' },
      quiz: { fixed: [{ q: 'In 4/4, how many quarter notes fill one bar?', a: ['4', '2', '3', '8'] }, { q: 'A half note lasts…', a: ['2 beats', '1 beat', '4 beats', 'half a beat'] }], gen: ['value:w,h,q', 'note:treble:60:67', 'value:w,h,q'] },
      piece: P('Ode to Joy (theme)', 'L. van Beethoven (1824), arr.', 'Public domain — Symphony No. 9', '4/4', '1/4', 84, 'C', '!3!E E F G | G F E D | C C D E | E2 D2 | E E F G | G F E D | C C D E | D2 C2 |]', null),
      tips: ['Bars 4 and 8 are simplified to half notes; Floor 21 plays Beethoven\'s real dotted rhythm.', 'Bar 3 starts on C with the thumb — the hand never moves.'] },
    { w: 1, title: 'Treble Clef Landmarks',
      concept: { bullets: ['The treble clef curls around the 2nd line: that line is G4 — so it is also called the G clef.', 'Lines bottom to top: E G B D F ("Every Good Boy Does Fine"). Spaces: F A C E.', 'Middle C sits on a short ledger line below the treble staff.', 'Read by landmarks + steps: find G, then count up or down line–space–line.', 'Line to the next space = a step (next letter). Line to the next line = a skip.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\nC4 E4 G4 B4 d4 f4 F4 A4 c4 e4 |]\nw: C E G B D F F A C E' },
      quiz: { fixed: [{ q: 'Which note sits on the 2nd line of the treble staff, where the clef curls?', a: ['G4', 'E4', 'B4', 'F4'] }, { q: 'From a line to the very next space is…', a: ['a step (next letter)', 'a skip', 'an octave', 'a 5th'] }], gen: ['note:treble:60:72', 'note:treble:60:67', 'note:treble:64:77'] },
      piece: P('Lightly Row', 'Traditional (German)', 'Traditional', '4/4', '1/4', 92, 'C', '!5!G E E2 | F D D2 | C D E F | G G G2 | G E E2 | F D D2 | C E G G | E4 | D D D D | D E F2 | E E E E | E F G2 | G E E2 | F D D2 | C E G G | C4 |]', null),
      tips: ['It starts on G with finger 5 — the top of C position.', 'Bars 9–12 repeat one note four times: keep them even, don\'t rush.'] },
    { w: 1, title: 'The Grand Staff',
      concept: { bullets: ['Piano music uses the grand staff: treble staff (right hand) on top, bass staff (left hand) below, joined by a brace.', 'Middle C is the meeting point: one ledger line below the treble staff = one ledger line above the bass staff.', 'Rests mean silence for that hand — keep counting through them.', 'In this piece the hands take turns: the right hand plays, the left hand answers an octave lower.', 'Bass staff lines, bottom to top: G B D F A ("Good Boys Do Fine Always"). Spaces: A C E G ("All Cows Eat Grass").'],
        staff: 'X:1\nL:1/4\nM:none\nK:C\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass\n[V:1] x4 x4 x4 x4 x4 C4 |]\n[V:2] G,,4 B,,4 D,4 F,4 A,4 C4 |]\nw: G B D F A C' },
      quiz: { fixed: [{ q: 'On the grand staff, the left hand usually reads…', a: ['the bottom (bass) staff', 'the top staff', 'both staffs at once', 'neither'] }, { q: 'Middle C on the grand staff sits…', a: ['on a ledger line between the two staffs', 'on the top line of the treble staff', 'on the bottom line of the bass staff', 'on the bass clef\'s F line'] }], gen: ['note:bass:48:55', 'note:treble:60:67', 'note:bass:43:60'] },
      piece: P('Echo', 'Original étude', 'Tonleiter original', '4/4', '1/4', 88, 'C', '!1!C D E F | G4 | z4 | z4 | !5!G F E D | C4 | z4 | z4 |]', 'z4 | z4 | !5!C, D, E, F, | G,4 | z4 | z4 | !1!G, F, E, D, | C,4 |]'),
      tips: ['Let each hand rest in its position during the other hand\'s turn — no reaching.'] },
    { w: 1, title: '3/4 Time & the Dotted Half',
      concept: { bullets: ['3/4 = three beats per bar, quarter note gets the beat: count "1 2 3, 1 2 3" — waltz time.', 'A dot adds half the note\'s value: dotted half = 2 + 1 = 3 beats, a whole bar in 3/4.', 'Lean on beat 1: STRONG–weak–weak.', 'First hands-together piece: the left hand plays only on beat 1 and holds while the right hand moves.'],
        staff: 'X:1\nL:1/4\nM:3/4\nK:C\nE2 F | G3 | E D C | C3 |]\nw: 1~2 3 | 1~2~3 | 1 2 3 | dotted~half' },
      quiz: { fixed: [{ q: 'How many beats does a dotted half note get?', a: ['3', '2', '4', '1½'] }, { q: 'In 3/4, which beat is strongest?', a: ['Beat 1', 'Beat 2', 'Beat 3', 'They are equal'] }], gen: ['value:w,h,q,dh', 'beats34:34,44', 'note:treble:60:67'] },
      piece: P('Little Waltz', 'Original étude', 'Tonleiter original', '3/4', '1/4', 100, 'C', '!3!E2 F | !5!G2 E | D2 E | C3 | E2 F | G2 G | F E D | C3 |]', '!5!C,3 | C,3 | !1!G,3 | C,3 | C,3 | C,3 | G,3 | C,3 |]'),
      tips: ['Practise hands separately first, then together very slowly: both hands always start each bar together.'] },
    { w: 1, boss: true, title: 'Boss: Ode to Joy, Hands Together',
      concept: { bullets: ['Steps (2nds) move to the next letter; skips (3rds) jump one letter.', 'Ode to Joy is almost all steps — that is why it is easy to sing.', 'The left hand plays the home note C (chord I) and the away note G (chord V): your first harmony.', 'The tonic (I) feels at rest; the dominant (V) feels like it wants to go home.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C\nC "^step"D "^step"E "^step"F "^step"G4 | C "^skip"E "^skip"G4 |]\nw: C D E F G C E G' },
      quiz: { fixed: [{ q: 'E to F is a…', a: ['step (2nd)', 'skip (3rd)', '4th', '5th'] }, { q: 'Which left-hand note sounds most "at home" in C major?', a: ['C', 'G', 'D', 'F'] }], gen: ['interval:2:3', 'note:treble:60:67', 'note:bass:48:55'] },
      piece: P('Ode to Joy (hands together)', 'L. van Beethoven (1824), arr.', 'Public domain — Symphony No. 9', '4/4', '1/4', 88, 'C', '!3!E E F G | G F E D | C C D E | E2 D2 | E E F G | G F E D | C C D E | D2 C2 |]', '!5!C,4 | !1!G,4 | C,4 | G,4 | C,4 | G,4 | C,2 G,2 | C,4 |]'),
      tips: ['The left hand changes only at the start of a bar: plan the next LH note during beat 4.', 'Bar 7 is the only bar where the LH moves mid-bar (on beat 3).'] },

    // ---------------- Wing 2 ----------------
    { w: 2, title: 'Intervals: 2nds to 5ths',
      concept: { bullets: ['An interval is the distance between two notes, counted in letters including both ends: C–E = C, D, E = a 3rd.', 'On the staff: 2nd = line to space, 3rd = line to line, 4th = line to space with a gap, 5th = line to line with a gap.', 'In a five-finger position, fingers 1→3 play a 3rd and 1→5 play a 5th.', 'Harmonic interval = played together. Melodic interval = one after the other.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C\n"^2nd"C2 D2 | "^3rd"C2 E2 | "^4th"C2 F2 | "^5th"C2 G2 |]\nw: C D C E C F C G' },
      quiz: { fixed: [{ q: 'C up to G is a…', a: ['5th', '4th', '3rd', '6th'] }, { q: 'Two notes on lines with one line between them form a…', a: ['5th', '2nd', '3rd', '4th'], why: 'Line–(skip a line)–line: C on a line, E on the next line = 3rd; skipping one more line = 5th.' }], gen: ['interval:2:5', 'interval:2:5', 'note:treble:60:67'] },
      piece: P('Jingle Bells (chorus)', 'J. Pierpont (1857), arr.', 'Public domain', '4/4', '1/4', 104, 'C', '!3!E E E2 | E E E2 | E !5!G !1!C D | E4 | !4!F F F F | F E E E | E D D E | D2 !5!G2 | !3!E E E2 | E E E2 | E G C D | E4 | F F F F | F E E E | G G F D | C4 |]', '!5!C,4 | C,4 | C,4 | C,4 | !2!F,4 | C,4 | !1!G,4 | G,4 | C,4 | C,4 | C,4 | C,4 | F,4 | C,4 | G,2 G,2 | C,4 |]'),
      tips: ['Bar 3: E–G is a 3rd (fingers 3–5), G–C is a 5th down (5–1).', 'The original has a dotted rhythm in bar 3; here it is even quarters.'] },
    { w: 2, title: 'Rests',
      concept: { bullets: ['Every note value has a matching rest: quarter rest (1 beat), half rest (2), whole rest (a whole bar).', 'The half rest sits ON the 3rd line like a hat; the whole rest hangs FROM the 4th line.', 'During a rest, lift the hand slightly but keep counting.', 'Rests in one hand while the other plays = the start of hand independence.'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C\nC "^quarter rest"z "^half rest"z2 | "^whole rest"z4 |]' },
      quiz: { fixed: [{ q: 'A rest hanging below the 4th line is a…', a: ['whole rest (whole bar)', 'half rest', 'quarter rest', 'eighth rest'] }, { q: 'During a rest you should…', a: ['keep counting the beats', 'skip ahead', 'hold the last note', 'play softer'] }], gen: ['rest:w,h,q', 'value:w,h,q,dh', 'note:bass:48:55'] },
      piece: P('Peekaboo', 'Original étude', 'Tonleiter original', '4/4', '1/4', 92, 'C', '!1!C !3!E !5!G z | G E C z | !2!D !4!F z2 | !3!E z z2 | C E G z | G E C z | D F E D | C z z2 |]', 'z2 !5!C, z | z2 !1!G, z | z G, z G, | C,2 z2 | z2 C, z | z2 G, z | G,4 | C, z z2 |]'),
      tips: ['Bar 3: the LH plays on beats 2 and 4 while the RH plays on beats 1 and 2 — count every beat.'] },
    { w: 2, title: 'Ties & Slurs',
      concept: { bullets: ['A tie joins two notes of the SAME pitch: play once, hold for both values.', 'A slur arches over DIFFERENT notes: play them smoothly connected (legato).', 'Ties often cross a bar line, so the note keeps sounding into the next bar.', 'At the end of a slur, lift the wrist gently — that small breath shapes the phrase.'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C\n"^tie"G2 G2- | G2 "^slur"(F E | D4) |]' },
      quiz: { fixed: [{ q: 'A curve joining two notes of the same pitch means…', a: ['play once and hold both values (a tie)', 'play both notes separately', 'play staccato', 'repeat the bar'] }, { q: 'Legato means…', a: ['smooth and connected', 'short and detached', 'loud', 'slowing down'] }], gen: ['symbol:slur,tie', 'value:w,h,q,dh', 'interval:2:4'] },
      piece: P('Tied Together', 'Original étude', 'Tonleiter original', '4/4', '1/4', 84, 'C', '(!1!C D E F | !5!G2) G2- | G2 (F E | D4) | (E F G E | D2) D2- | D2 (E D | C4) |]', '!5!C,4- | C,4 | !1!G,4- | G,4 | C,4- | C,4 | G,4 | C,4 |]'),
      tips: ['In wait mode, tied notes are not played again — the app waits for the next new note.'] },
    { w: 2, title: 'G Position & Transposing',
      concept: { bullets: ['A five-finger position can start on any note. G position: RH thumb on G4 (G A B C D); LH pinky on G2.', 'Transposing = playing the same tune starting on a different note. Same finger pattern, same shape, new sound.', 'The key signature here (one sharp, F♯) means every F is F♯. This tune has no F, so nothing changes yet.', 'Read shapes, not just letters: your fingers already know Ode to Joy.'],
        staff: 'X:1\nL:1/4\nM:none\nK:G clef=treble\nG4 A4 B4 c4 d4 |]\nw: G A B C D',
        kb: kb(55, 76, [[67, 1], [69, 2], [71, 3], [72, 4], [74, 5]], 'R') },
      quiz: { fixed: [{ q: 'In right-hand G position, which finger plays D5?', a: ['5', '4', '3', '1'] }, { q: 'Playing a tune starting on a different note is called…', a: ['transposing', 'modulating', 'improvising', 'arpeggiating'] }], gen: ['note:treble:67:74', 'note:bass:43:50', 'note:treble:67:74'] },
      piece: P('Ode to Joy in G', 'L. van Beethoven (1824), arr.', 'Public domain', '4/4', '1/4', 88, 'G', '!3!B B c d | d c B A | G G A B | B2 A2 | B B c d | d c B A | G G A B | A2 G2 |]', '!5!G,,4 | !1!D,4 | G,,4 | D,4 | G,,4 | D,4 | G,,2 D,2 | G,,4 |]'),
      tips: ['Compare with Floor 7: every finger number is identical.'] },
    { w: 2, title: 'Sharps, Flats & Naturals',
      concept: { bullets: ['Half step = the very next key, black or white. Whole step = two half steps.', 'Sharp ♯ raises a note a half step; flat ♭ lowers it; natural ♮ cancels a sharp or flat.', 'An accidental lasts until the bar line, then it is cancelled.', 'E–F and B–C are half steps with no black key between them.', 'So every black key has two names: the black key between C and D is C♯ or D♭.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\nC4 ^C4 D4 _D4 F4 ^F4 =F4 |]\nw: C C♯ D D♭ F F♯ F♮',
        kb: kb(64, 76, [[70, 0], [71, 0], [73, 0]], 'R') },
      quiz: { fixed: [{ q: 'A sharp written in bar 3 applies to…', a: ['that note for the rest of bar 3', 'the whole piece', 'only that single note', 'bars 3 and 4'] }, { q: 'Which pair is a half step?', a: ['E and F', 'C and D', 'F and G', 'A and B'] }], gen: ['acc', 'key:60:72', 'acc'] },
      piece: P('Chromatic Steps', 'Original étude', 'Tonleiter original', '4/4', '1/4', 80, 'C', '!1!G A B c | !5!d4 | d c B A | G4 | G A !3!_B c | d4 | d c _B A | G4 | G !2!_B !3!=B c | d c =B _B | !4!c ^c d2 | !1!G4 |]', '!5!G,,4 | !1!D,4 | D,4 | G,,4 | G,,4 | D,4 | D,4 | G,,4 | G,,4 | D,4 | D,4 | G,,4 |]'),
      tips: ['Bars 5–8 switch the tune to minor with B♭ — hear how it darkens.', 'Bar 10: the natural sign brings B back, then the flat returns — accidentals only last to the bar line.'] },
    { w: 2, title: 'Dynamics & Articulation',
      concept: { bullets: ['Dynamics = volume: p (piano) soft, mf (mezzo forte) medium loud, f (forte) loud.', 'Crescendo (<) = gradually louder; diminuendo (>) = gradually softer.', 'Staccato (a dot) = short and detached: bounce off the key.', 'Accent (>) above a note = play that note louder than the rest.', 'Loudness comes from key speed, not from pressing harder.', 'From softest to loudest: pp (very soft) – p – mp (medium soft) – mf – f – ff (very loud).'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C\n!p!C D E F | !crescendo(!G A B !crescendo)!c | !f!.c .B .A .G | !>!F E D C |]' },
      quiz: { fixed: [{ q: '"p" in music stands for…', a: ['piano — soft', 'pause', 'pedal', 'play faster'] }, { q: 'A dot above or below a note means…', a: ['staccato — short', 'hold it longer', 'accent', 'louder'] }], gen: ['symbol:p,f,mf,stacc,acc,cresc,slur,tie', 'dyn', 'symbol:p,f,mf,stacc,acc,cresc'] },
      piece: P('Echo Canyon', 'Original étude', 'Tonleiter original', '4/4', '1/4', 96, 'C', '!f!!1!.C .E !5!.G2 | .G .E .C2 | !p!.C .E .G2 | .G .E .C2 | !mf!(E F G2) | (G F E2) | !crescendo(!D E F G !crescendo)! | !f!!>!C4 |]', '!f!!5!C,4 | !1!G,4 | !p!C,4 | G,4 | !mf!C,4 | C,4 | G,4 | !f!C,4 |]'),
      tips: ['The app checks notes, not volume — your ears check the p/f contrast.'] },
    { w: 2, boss: true, title: 'Boss: When the Saints Go Marching In',
      concept: { bullets: ['Many tunes start before beat 1 with an upbeat (pickup). Here the upbeat is written after a quarter rest.', 'A phrase is a musical sentence, often 4 bars. Breathe — lift slightly — at the end of each.', 'Spot repeats to learn faster: bars 1, 3 and 5 are identical.'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C\nz "^upbeat"C E F | G4 |]\nw: Oh when the saints' },
      quiz: { fixed: [{ q: 'Notes that come before the first strong beat are called…', a: ['an upbeat (pickup)', 'a coda', 'a tie', 'a cadence'] }, { q: 'Musical sentences, often 4 bars long, are called…', a: ['phrases', 'chords', 'scales', 'intervals'] }], gen: ['value:w,h,q,dh', 'interval:2:5', 'note:bass:48:55'] },
      piece: P('When the Saints Go Marching In', 'Traditional (American)', 'Traditional', '4/4', '1/4', 112, 'C', 'z !1!C !3!E !4!F | !5!G4 | z C E F | G4 | z C E F | G2 E2 | C2 E2 | !2!D4 | z !3!E E D | C3 C | E2 G2 | G2 F2 | z E F G | E2 C2 | D4 | C4 |]', '!5!C,4 | C,4 | C,4 | C,4 | C,4 | C,4 | C,4 | !1!G,4 | G,4 | C,4 | C,4 | !2!F,4 | C,4 | C,4 | G,4 | C,4 |]'),
      tips: ['Bar 12 is the only F in the LH — prepare finger 2 during bar 11.'] },

    // ---------------- Wing 3 ----------------
    { w: 3, title: 'Triads & the Primary Chords',
      concept: { bullets: ['A triad is three notes stacked in 3rds: root, 3rd, 5th (C–E–G).', 'Major triad = 4 half steps + 3 half steps (bright). Minor = 3 + 4 (darker).', 'Primary chords in C major: I = C (C E G), IV = F (F A C), V7 = G7 (G B D F).', 'Easy left-hand shapes near C position: C = C E G, F = C F A, G7 = B F G. Tiny finger moves between them = smooth voice leading.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n[CEG]4 [FAc]4 [GBdf]4 |]\nw: I~(C) IV~(F) V7~(G7)',
        kb: kb(45, 60, [[48, 5], [52, 3], [55, 1]], 'L') },
      quiz: { fixed: [{ q: 'The notes of a C major triad are…', a: ['C E G', 'C F A', 'C D E', 'C E A'] }, { q: 'In C major, the V7 chord is built on…', a: ['G', 'F', 'D', 'C'] }], gen: ['triad:maj', 'chordtones:C,F,G', 'triad:maj,min'] },
      piece: P('Chord Song', 'Original étude', 'Tonleiter original', '4/4', '1/4', 84, 'C', '!3!E D E !5!G | !4!F E F !5!A | G E C E | D2 F2 | E D E G | F A F C | G F E D | C4 |]', '[C,E,G,]4 | [C,F,A,]4 | [C,E,G,]4 | [B,,F,G,]4 | [C,E,G,]4 | [C,F,A,]4 | [B,,F,G,]4 | [C,E,G,]4 |]'),
      tips: ['LH fingering: C chord 5-3-1, F chord 5-2-1 (thumb moves up to A), G7 chord 5-2-1 (pinky moves down to B).', 'RH bars 2 and 6 stretch finger 5 up to A.'] },
    { w: 3, title: 'Eighth Notes',
      concept: { bullets: ['An eighth note = half a beat. Two eighths (often beamed together) = one beat.', 'Count eighths with "and": "1 & 2 & 3 & 4 &" — the number on the key-down, "&" halfway.', 'Keep eighths even, like a ticking clock; don\'t rush the second one.', 'An eighth rest (a little 7 with a dot) = half a beat of silence.'],
        staff: 'X:1\nL:1/8\nM:4/4\nK:C\nCD EF GF ED | C2 "^eighth rest"z C C4 |]\nw: 1 & 2 & 3 & 4 & | 1 & 3' },
      quiz: { fixed: [{ q: 'How many eighth notes equal one quarter note?', a: ['2', '4', '1', '3'] }, { q: 'Counting "1 & 2 &", where does the second eighth of beat 1 fall?', a: ['On "&"', 'On "2"', 'On "1"', 'Between 2 and 3'] }], gen: ['value:w,h,q,dh,e', 'beats44e:e44,e34', 'rest:w,h,q,e'] },
      piece: P('Running Brook', 'Original étude', 'Tonleiter original', '4/4', '1/8', 80, 'C', '!1!CDEF !5!G2 G2 | FEDC D2 D2 | EFGF E2 C2 | D2 E2 C4 | CDEF GFED | EFGE D4 | EDCD EFGE | D2 E2 C4 |]', '!5!C,8 | !1!G,8 | C,8 | G,4 C,4 | C,8 | C,4 G,4 | C,8 | G,4 C,4 |]'),
      tips: ['Start at 50% tempo and count "1 & 2 &" out loud.'] },
    { w: 3, title: 'Dotted Quarter Notes',
      concept: { bullets: ['Dotted quarter = 1½ beats. It is almost always followed by an eighth, completing 2 beats.', 'Count it "1 (2) &": play on 1, hold through 2, play the eighth on "&".', 'This tune is in F major (one flat, B♭) and starts with an upbeat C.', 'Hand moves: the melody spans C4 to D5, so the hand shifts — follow the finger numbers.'],
        staff: 'X:1\nL:1/8\nM:4/4\nK:C\nC3 D E2 F2 | G3 F E4 |]\nw: 1~(2) & 3 4 | 1~(2) & 3~4' },
      quiz: { fixed: [{ q: 'A dotted quarter note lasts…', a: ['1½ beats', '2 beats', '1 beat', '¾ beat'] }, { q: 'A dotted quarter is usually followed by…', a: ['an eighth note', 'a whole note', 'a half rest', 'a tie'] }], gen: ['value:w,h,q,dh,e,dq', 'note:treble:60:74', 'beats44e:e44,e34,dq'] },
      piece: P('Auld Lang Syne', 'Traditional (Scottish)', 'Traditional', '4/4', '1/4', 76, 'F', '!1!C | !2!F3/2 F/ F !4!A | G3/2 F/ G A | F3/2 F/ A !5!c | d3 d | !4!c3/2 A/ A !1!F | G3/2 F/ G A | !4!F3/2 !2!D/ D !1!C | !4!F3 |]', 'z | !1!F,4 | !5!C,4 | F,4 | B,,4 | F,4 | C,4 | B,,4 | F,3 |]'),
      tips: ['Bar 4: let finger 5 reach up to D5.', 'Bar 7: shift the hand down so the thumb lands on C4.'] },
    { w: 3, title: 'The Key of F & B♭',
      concept: { bullets: ['A key signature lists the sharps or flats used all the way through. One flat (B♭) = F major (or D minor).', 'No sharps or flats at the start of the staff = C major — the white keys, like every piece so far.', 'F major scale: F G A B♭ C D E F — the B♭ keeps the major-scale pattern (whole–whole–half…).', 'The flat isn\'t written again next to each B — read the key signature before you play.', '3/4 with paired eighths: count "1 2 & 3".'],
        staff: 'X:1\nL:1/4\nM:none\nK:F clef=treble\nF4 G4 A4 B4 c4 d4 e4 f4 |]\nw: F G A B♭ C D E F' },
      quiz: { fixed: [{ q: 'One flat (B♭) in the key signature usually means…', a: ['F major', 'B♭ major', 'C major', 'G major'] }, { q: 'With B♭ in the key signature, a B in bar 9 is played as…', a: ['B♭', 'B natural', 'B♯', 'it depends on the clef'] }], gen: ['keysig:C,F', 'scale:F,C', 'beats34:34,44'] },
      piece: P('Amazing Grace', 'Traditional tune (1835)', 'Traditional', '3/4', '1/4', 80, 'F', '!1!C | !4!F2 A/F/ | A2 G | F2 D | C2 C | F2 A/F/ | A2 G | !5!c3- | c2 A | c2 A/F/ | A2 G | F2 D | C2 C | F2 A/F/ | A2 G | F3- | F2 |]', 'z | !1!F,3 | F,3 | B,,3 | F,3 | F,3 | C,3 | C,3 | F,3 | F,3 | F,3 | B,,3 | F,3 | F,3 | C,3 | F,3- | F,2 |]'),
      tips: ['The LH B is B♭ (from the key signature) in bars 3 and 11.', 'Bar 7: hold the high C through bar 8 beat 2 — it is tied.'] },
    { w: 3, title: 'Broken Chords & Waltz Bass',
      concept: { bullets: ['A broken chord plays the chord\'s notes one after another instead of together.', 'Waltz bass: bass note on beat 1, chord on beats 2 and 3 — "oom-pah-pah".', 'Play beat 1 deeper and beats 2–3 lighter, so the melody floats on top.', 'The left hand stays in one position: only the shape changes.'],
        staff: 'X:1\nL:1/4\nM:3/4\nK:C clef=bass\nC, [E,G,] [E,G,] | C, [F,A,] [F,A,] | B,, [F,G,] [F,G,] | C, [E,G,] [E,G,] |]\nw: oom pah pah' },
      quiz: { fixed: [{ q: 'In a waltz bass, the bass note usually falls on…', a: ['beat 1', 'beat 2', 'beat 3', 'the "&"'] }, { q: 'Playing a chord\'s notes one at a time is…', a: ['a broken chord', 'a block chord', 'a scale', 'a cadence'] }], gen: ['triad:maj', 'chordtones:C,F,G', 'beats34:34,44'] },
      piece: P('Waltz in C', 'Original étude', 'Tonleiter original', '3/4', '1/4', 108, 'C', '!3!E2 !5!G | !4!F2 !2!D | E2 C | D3 | E2 G | !5!A2 F | G F D | C3 |]', '!5!C, [E,G,] [E,G,] | B,, [F,G,] [F,G,] | C, [E,G,] [E,G,] | B,, [F,G,] [F,G,] | C, [E,G,] [E,G,] | C, [F,A,] [F,A,] | B,, [F,G,] [F,G,] | [C,E,G,]3 |]'),
      tips: ['LH: pinky moves between C and B; fingers 3 and 1 (or 2 and 1) play the "pah-pah".'] },
    { w: 3, title: 'Two Hands, Two Rhythms',
      concept: { bullets: ['Hand independence = each hand plays its own rhythm at the same time.', 'Here the left hand keeps steady quarter notes while the right hand has quarters and halves.', 'Form: A (bars 1–4), B (bars 5–8), A again (bars 9–12) — ternary form, A–B–A.', 'Mozart wrote 12 variations on this tune (K. 265) — it started life as a French song.'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass\n[V:1] C C G G | A A G2 |]\n[V:2] C, E, G, E, | F, A, G, E, |]' },
      quiz: { fixed: [{ q: 'A–B–A form is called…', a: ['ternary form', 'binary form', 'rondo', 'a round'] }, { q: 'What should the LH keep doing while the RH holds a half note?', a: ['keep its steady quarter notes', 'stop and wait', 'play louder', 'hold its note too'] }], gen: ['value:w,h,q,dh,e,dq', 'note:bass:48:55', 'chordtones:C,F,G'] },
      piece: P('Twinkle Theme (after Mozart K. 265)', 'Traditional French, arr.', 'Public domain', '4/4', '1/4', 92, 'C', '!1!C C !5!G G | !5!A A !4!G2 | !4!F F E E | D D C2 | !5!G G F F | E E D2 | G G F F | E E D2 | !1!C C G G | !5!A A !4!G2 | !4!F F E E | D D C2 |]', '!5!C, !1!G, !3!E, G, | C, F, C, G, | C, F, C, E, | D, F, C,2 | C, G, D, G, | C, E, D, F, | C, G, D, G, | C, E, D, F, | C, G, E, G, | C, F, C, G, | C, F, C, E, | D, F, C,2 |]'),
      tips: ['Practise the LH alone until it runs on autopilot, then add the RH.'] },
    { w: 3, boss: true, title: 'Boss: Ode to Joy, Concert Version',
      concept: { bullets: ['A cadence is the chord pair at the end of a phrase — musical punctuation.', 'V → I = full stop (authentic cadence). Ending on V = comma (half cadence).', 'Bar 4 ends on V7 ("to be continued"); bar 8 ends V7 → I (full stop).', 'Now with Beethoven\'s real dotted rhythm in bars 4 and 8.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n[CEG]4 [GBdf]4 | [CEG]4 [GBdf]4 [ceg]4 |]\nw: I V7 I V7 I' },
      quiz: { fixed: [{ q: 'A phrase ending on the V chord sounds…', a: ['unfinished, like a comma', 'completely final', 'like a question in minor', 'out of tune'] }, { q: 'V → I at the end of a phrase is…', a: ['an authentic (full) cadence', 'a half cadence', 'a plagal cadence', 'an inversion'] }], gen: ['triad:maj', 'roman:C:I,IV,V', 'cadence:auth,half'] },
      piece: P('Ode to Joy (concert version)', 'L. van Beethoven (1824), arr.', 'Public domain — Symphony No. 9', '4/4', '1/4', 96, 'C', '!3!E E F G | G F E D | C C D E | E3/2 D/ D2 | E E F G | G F E D | C C D E | D3/2 C/ C2 |]', '[C,E,G,]4 | [B,,F,G,]4 | [C,E,G,]4 | [B,,F,G,]2 [B,,F,G,]2 | [C,E,G,]4 | [B,,F,G,]4 | [C,E,G,]2 [B,,F,G,]2 | [C,E,G,]4 |]'),
      tips: ['Bar 4: count "1 (2) & 3 4" — the D comes on the "&" of beat 2.'] },

    // ---------------- Wing 4 ----------------
    { w: 4, title: 'C Major Scale — Thumb Under',
      concept: { bullets: ['A major scale is 8 notes with the pattern whole–whole–half–whole–whole–whole–half.', 'Eight notes, five fingers: the thumb tucks UNDER (RH going up) to keep going.', 'RH C major: 1 2 3, thumb under, 1 2 3 4 5. Coming down: 5 4 3 2 1, 3 crosses over, 3 2 1.', 'LH going up: 5 4 3 2 1, 3 crosses over, 3 2 1. Coming down: 1 2 3, thumb under, 1 2 3 4 5.', 'Keep the wrist level and move the thumb early, under the palm.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n!1!C2 !2!D2 !3!E2 !1!F2 !2!G2 !3!A2 !4!B2 !5!c2 |]\nw: C D E F G A B C',
        kb: kb(60, 72, [[60, 1], [62, 2], [64, 3], [65, 1], [67, 2], [69, 3], [71, 4], [72, 5]], 'R') },
      quiz: { fixed: [{ q: 'RH C major going up: after finger 3 plays E, the thumb plays…', a: ['F', 'G', 'D', 'C'] }, { q: 'The major scale pattern (W = whole, H = half step) is…', a: ['W W H W W W H', 'W H W W H W W', 'W W W H W W H', 'H W W W H W W'] }], gen: ['scale:C', 'key:60:72', 'acc'] },
      piece: scalePieceHS('C major scale, hands separately', 'C', 'C', 4, [{}]),
      tips: ['Practise only the thumb-under (E→F, RH) ten times slowly before the whole scale.'] },
    { w: 4, title: 'G Major & Key Signatures',
      concept: { bullets: ['G major uses the same W W H W W W H pattern starting on G — that forces F to become F♯.', 'So G major\'s key signature has one sharp: F♯.', 'Order of sharps: F C G D A E B ("Father Charles Goes Down And Ends Battle").', 'To name a sharp key: go up a half step from the last sharp (F♯ → G major).', 'Same fingering as C major in both hands.'],
        staff: 'X:1\nL:1/4\nM:none\nK:G clef=treble\nG2 A2 B2 c2 d2 e2 f2 g2 |]\nw: G A B C D E F♯ G' },
      quiz: { fixed: [{ q: 'Which note is sharp in G major?', a: ['F', 'C', 'B', 'E'] }, { q: 'A key signature with F♯ and C♯ is…', a: ['D major', 'G major', 'A major', 'E major'] }], gen: ['keysig:C,G,D,F', 'scale:G,F', 'keysig:G,D,F'] },
      piece: scalePieceHS('G major scale, hands separately', 'G', 'G', 4, [{}]),
      tips: ['F♯ is played by finger 4 (RH) going up and finger 2 (LH) going up.'] },
    { w: 4, title: 'Phrases & Binary Form',
      concept: { bullets: ['This minuet (once credited to Bach, now known to be by Christian Petzold) is in binary form: two halves.', 'Each half is two 4-bar phrases. The first ends on the V chord (comma), the second on I (full stop).', 'Bars 9–14 repeat bars 1–6 exactly — learn them once.', 'Minuet = a graceful dance in 3/4. Light, not heavy.'] },
      quiz: { fixed: [{ q: 'A piece in two halves is in…', a: ['binary form', 'ternary form', 'rondo form', 'a round'] }, { q: 'In G major, F is played as…', a: ['F♯', 'F natural', 'F♭', 'E♯'] }], gen: ['keysig:C,G,D,F', 'note:treble:67:79', 'note:bass:43:50'] },
      piece: P('Minuet in G', 'C. Petzold (c. 1725), arr.', 'Public domain — Anna Magdalena Notebook, BWV Anh. 114 (simplified bass)', '3/4', '1/8', 100, 'G', '!5!d2 !1!G A B c | d2 G2 G2 | !3!e2 !1!c d e f | !5!g2 !1!G2 G2 | !4!c2 d c B A | B2 c B A G | !2!F2 G A B G | A6 | !5!d2 !1!G A B c | d2 G2 G2 | !3!e2 !1!c d e f | !5!g2 !1!G2 G2 | !4!c2 d c B A | B2 c B A G | !3!A2 B A G F | G6 |]', '!5!G,,6 | !3!B,,6 | !2!C,6 | B,,6 | A,,6 | G,,6 | !1!D,6 | D,6 | G,,6 | B,,6 | C,6 | B,,6 | A,,6 | G,,6 | D,6 | G,,6 |]'),
      tips: ['Bar 4: the jump from G5 down to G4 — look at your hand, not the page, for one beat.', 'Bar 7: thumb passes under onto G after finger 2 plays F♯.'] },
    { w: 4, title: 'Minor Scales: Natural & Harmonic',
      concept: { bullets: ['Every major key has a relative minor sharing its key signature: C major ↔ A minor.', 'Find it 3 half steps below the major tonic (C → A).', 'Natural minor uses only the key signature: A B C D E F G A.', 'Harmonic minor raises the 7th (G → G♯) so it leads strongly home — that\'s why minor pieces are full of G♯.', 'Minor sounds darker because the 3rd is lower (C, not C♯).'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\nA2 B2 c2 d2 e2 f2 g2 a2 | A2 B2 c2 d2 e2 f2 ^g2 a2 |]\nw: A B C D E F G A A B C D E F G♯ A' },
      quiz: { fixed: [{ q: 'The relative minor of C major is…', a: ['A minor', 'C minor', 'E minor', 'D minor'] }, { q: 'In A harmonic minor, which note is raised?', a: ['G (to G♯)', 'F (to F♯)', 'C (to C♯)', 'D (to D♯)'] }], gen: ['keysigm:C,G,F', 'triad:maj,min', 'keysigm:C,G,D,F'] },
      piece: scalePieceHS('A minor scales: natural, then harmonic', 'Am', 'A', 4, [{}, { raise7: true }]),
      tips: ['Same fingering as C major. Only the G♯ changes in the harmonic form.'] },
    { w: 4, title: 'Modes: D Dorian',
      concept: { bullets: ['A mode is a scale built on the white keys from a different starting note.', 'D Dorian = white keys from D to D: like D minor but with B natural (a raised 6th).', 'That raised 6th gives sea shanties and folk songs their bright-but-minor sound.', 'The left hand alternates two shapes: D–A (Dm) and C–E (C).'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\nD2 E2 F2 G2 A2 B2 c2 d2 |]\nw: D E F G A B C D' },
      quiz: { fixed: [{ q: 'D Dorian uses…', a: ['the white keys from D to D', 'all black keys', 'D major with B♭', 'only D, F and A'] }, { q: 'Compared with D natural minor, Dorian raises the…', a: ['6th (B♭ → B)', '3rd', '7th', '5th'] }], gen: ['interval:2:6', 'note:treble:60:74', 'triad:maj,min'] },
      piece: P('Drunken Sailor', 'Traditional (sea shanty)', 'Traditional', '4/4', '1/8', 112, 'Ddor', '!5!A2 AA A2 AA | A2 !1!D2 !3!F2 !5!A2 | !4!G2 GG G2 GG | G2 !1!C2 !3!E2 !5!G2 | !5!A2 AA A2 AA | !1!A2 !2!B2 !3!c2 !4!d2 | !5!c2 !3!A2 !2!G2 !1!E2 | !1!D4 D4 |]', '!2!D,2 !5!A,,2 D,2 A,,2 | D,2 A,,2 D,2 A,,2 | !3!C,2 !1!E,2 C,2 E,2 | C,2 E,2 C,2 E,2 | D,2 A,,2 D,2 A,,2 | D,2 A,,2 D,2 A,,2 | C,2 E,2 C,2 E,2 | D,4 [A,,D,]4 |]'),
      tips: ['RH shifts position at bars 4, 5, 6 and 7 — the finger numbers mark each new spot.'] },
    { w: 4, title: 'D Major & the Circle of Fifths',
      concept: { bullets: ['Going up a 5th adds one sharp: C (0) → G (1♯) → D (2♯) → A (3♯) → E (4♯).', 'Going down a 5th adds one flat: C → F (1♭) → B♭ (2♭) → E♭ (3♭).', 'This loop of keys is the circle of fifths — the map of all 12 major keys.', 'D major has F♯ and C♯. Same fingering as C and G.'],
        staff: 'X:1\nL:1/4\nM:none\nK:D clef=treble\nD2 E2 F2 G2 A2 B2 c2 d2 |]\nw: D E F♯ G A B C♯ D' },
      quiz: { fixed: [{ q: 'Which major key has two sharps?', a: ['D major', 'A major', 'G major', 'B♭ major'] }, { q: 'Going clockwise on the circle of fifths from G, the next key is…', a: ['D', 'C', 'F', 'A'] }], gen: ['keysig:0:3', 'scale:D,A,G', 'keysig:1:3'] },
      piece: scalePieceHS('D major scale, hands separately', 'D', 'D', 4, [{}]),
      tips: ['Thumbs never land on black keys in D major: F♯ and C♯ go to fingers 2 and 3/4.'] },
    { w: 4, boss: true, title: 'Boss: Greensleeves',
      concept: { bullets: ['Greensleeves is in A minor (no key signature) and borrows G♯ from harmonic minor at every cadence.', 'G natural in the middle of phrases, G♯ just before arriving on A: listen to the pull.', '3/4 with a long–short rhythm (dotted quarter + eighth) on beat 1 of many bars.', 'The left hand plays open fifths (A–E, C–G, G–D, E–B): hollow, old-sounding.'] },
      quiz: { fixed: [{ q: 'Why does G become G♯ before the final A?', a: ['the raised 7th (harmonic minor) leads strongly to the tonic', 'it is a mistake', 'the piece changes to major', 'it makes it louder'] }, { q: 'A dotted quarter + eighth in 3/4 takes…', a: ['2 beats', '1½ beats', '3 beats', '1 beat'] }], gen: ['keysigm:C,G,F', 'triad:maj,min', 'interval:2:5'] },
      piece: P('Greensleeves', 'Traditional (English)', 'Traditional', '3/4', '1/4', 84, 'Am', '!1!A | !3!c2 d | !4!e3/2 f/ e | !3!d2 !1!B | !1!G3/2 A/ B | c2 A | !2!A3/2 !1!^G/ A | B2 ^G | !1!E2 !4!A | !3!c2 d | e3/2 f/ e | d2 B | G3/2 A/ B | !3!c3/2 B/ A | !2!^G3/2 !1!^F/ !2!^G | !3!A2 |]', 'z | [A,,E,]3 | [C,G,]3 | [G,,D,]3 | [E,,B,,]3 | [A,,E,]3 | [E,,B,,]3 | [E,,B,,]3 | [A,,E,]3 | [A,,E,]3 | [C,G,]3 | [G,,D,]3 | [E,,B,,]3 | [A,,E,]3 | [E,,B,,]3 | [A,,E,]2 |]'),
      tips: ['Bar 14 (G♯ F♯ G♯): the only place with F♯ — the melodic-minor turn into the final A.'] },

    // ---------------- Wing 5 ----------------
    { w: 5, title: 'Alberti Bass',
      concept: { bullets: ['Alberti bass is a broken-chord pattern: low – high – middle – high (C–G–E–G).', 'It keeps the harmony moving under a singing melody — the sound of Mozart and Clementi sonatinas.', 'Keep it quieter than the right hand and let the wrist rock gently side to side.', 'Chords here: C (C–G–E–G), G7 (B–G–F–G), F (C–A–F–A).'],
        staff: 'X:1\nL:1/8\nM:4/4\nK:C clef=bass\nC,G,E,G, C,G,E,G, | B,,G,F,G, C,G,E,G, |]\nw: low high mid high' },
      quiz: { fixed: [{ q: 'The Alberti pattern for C major is…', a: ['C–G–E–G', 'C–E–G–C', 'C–D–E–F', 'G–E–C–E'] }, { q: 'Alberti bass should usually be…', a: ['softer than the melody', 'louder than the melody', 'staccato', 'played with pedal throughout'] }], gen: ['chordtones:C,F,G', 'roman:C:I,IV,V', 'triad:maj,min'] },
      piece: P('Sonatina Sketch', 'Original étude', 'Tonleiter original', '4/4', '1/8', 84, 'C', '!1!c4 !3!e4 | !5!g6 e2 | !4!f4 !2!d4 | !3!e4 !1!c4 | !2!A4 !4!c4 | !3!G2 !1!E2 G2 !5!c2 | !3!B4 !5!d2 B2 | !4!c8 |]', '!5!C,!1!G,!3!E,G, C,G,E,G, | C,G,E,G, C,G,E,G, | !5!B,,G,F,G, B,,G,F,G, | C,G,E,G, C,G,E,G, | C,A,F,A, C,A,F,A, | C,G,E,G, C,G,E,G, | B,,G,F,G, B,,G,F,G, | C,G,E,G, C,4 |]'),
      tips: ['Practise the LH chord changes as blocked chords first (C, G7, F), then break them.'] },
    { w: 5, title: 'Sixteenth Notes',
      concept: { bullets: ['A sixteenth note = a quarter of a beat. Four sixteenths = one beat.', 'Count "1 e & a 2 e & a".', 'Fast notes come from small, relaxed finger movements close to the keys.', 'In 2/4 there are two beats per bar.'],
        staff: 'X:1\nL:1/16\nM:2/4\nK:C\nCDEF GFED | C4 E4 |]\nw: 1 e & a 2 e & a | 1 2' },
      quiz: { fixed: [{ q: 'How many sixteenth notes in one quarter-note beat?', a: ['4', '2', '3', '8'] }, { q: 'Counting sixteenths in one beat sounds like…', a: ['1 e & a', '1 & 2 &', '1 2 3 4', 'tri-po-let'] }], gen: ['beats44e', 'value', 'note:treble:60:72'] },
      piece: P('Busy Fingers', 'Original étude', 'Tonleiter original', '2/4', '1/16', 72, 'C', '!1!CDEF GFED | C2E2 !5!G4 | !1!DEFG AGFE | D2F2 !5!A4 | !1!CDEF GFED | !3!EFED !1!C2E2 | !2!DEFG F2D2 | !1!C8 |]', '!5!C,4 !1!G,4 | C,4 G,4 | !4!D,4 G,4 | D,4 G,4 | C,4 G,4 | C,4 !3!E,4 | G,4 G,4 | C,8 |]'),
      tips: ['Bars 3–4 move the whole hand up one key (thumb on D).'] },
    { w: 5, title: 'Triplets',
      concept: { bullets: ['A triplet fits 3 notes into the time of 2 — here, three eighths in one beat.', 'Count "1-trip-let 2-trip-let".', 'Here the left hand plays triplet broken chords (Am, Dm, E) under a slow melody.', 'Minor key with G♯ on the E chord — harmonic minor again.'],
        staff: 'X:1\nL:1/8\nM:4/4\nK:C\n(3CDE (3FGA B2 c2 |]\nw: 1 trip let 2 trip let 3 4' },
      quiz: { fixed: [{ q: 'A triplet of eighth notes takes…', a: ['one beat (3 notes in the time of 2)', 'three beats', 'half a beat', 'two beats'] }, { q: 'The E major chord in A minor contains…', a: ['G♯', 'G natural', 'F♯', 'C♯'] }], gen: ['triad:maj,min', 'keysigm:C,G,F', 'beats44e'] },
      piece: P('Triplet Lullaby', 'Original étude', 'Tonleiter original', '4/4', '1/8', 66, 'Am', '!5!e8 | e4 !4!d4 | !3!c8 | !2!B8 | !3!c4 !4!d4 | !5!e4 !1!A4 | !2!B4 !1!^G4 | !1!A8 |]', '(3!5!A,,!3!C,!1!E, (3A,,C,E, (3A,,C,E, (3A,,C,E, | (3D,F,A, (3D,F,A, (3D,F,A, (3D,F,A, | (3A,,C,E, (3A,,C,E, (3A,,C,E, (3A,,C,E, | (3E,^G,B, (3E,^G,B, (3E,^G,B, (3E,^G,B, | (3A,,C,E, (3A,,C,E, (3D,F,A, (3D,F,A, | (3A,,C,E, (3A,,C,E, (3A,,C,E, (3A,,C,E, | (3E,^G,B, (3E,^G,B, (3E,^G,B, (3E,^G,B, | (3A,,C,E, [A,,C,E,]6 |]'),
      tips: ['LH shapes keep fingers 5-3-1; only the position moves (A, D, E).'] },
    { w: 5, title: 'Syncopation',
      concept: { bullets: ['Syncopation puts the accent off the beat — on the "&" — often tied over the next beat.', 'Count "1 & 2 & 3 & 4 &" and notice which notes land on "&".', 'Ragtime and jazz are built on it: a steady LH beat against a syncopated RH.', 'Here the left hand plays a stride-like "oom-pah": bass note, then chord.'],
        staff: 'X:1\nL:1/8\nM:4/4\nK:C\nC2 D2 E2 F2 | C D2 E2 F2 G |]\nw: 1 2 3 4 | 1 & & & &' },
      quiz: { fixed: [{ q: 'Syncopation means…', a: ['accents falling off the main beats', 'playing faster', 'a type of chord', 'playing both hands in unison'] }, { q: 'A note on the "&" tied over beat 3 is…', a: ['syncopated', 'staccato', 'a triplet', 'a pickup'] }], gen: ['beats44e', 'value', 'chordtones:C,F,G'] },
      piece: P('Ragtime Steps', 'Original étude', 'Tonleiter original', '4/4', '1/8', 96, 'C', '!1!C !3!E2 !5!G- G2 E2 | !2!D !4!F2 !5!A- A4 | G E2 C- C2 E2 | D8 | C E2 G- G2 E2 | !3!F !5!A2 !4!G- G2 F2 | !3!E !2!D2 !1!C- C2 D2 | C8 |]', '!5!C,2 [E,G,]2 C,2 [E,G,]2 | D,2 [F,A,]2 D,2 [F,A,]2 | C,2 [E,G,]2 C,2 [E,G,]2 | B,,2 [F,G,]2 B,,2 [F,G,]2 | C,2 [E,G,]2 C,2 [E,G,]2 | C,2 [F,A,]2 C,2 [F,A,]2 | C,2 [E,G,]2 B,,2 [F,G,]2 | C,2 [E,G,]2 C,4 |]'),
      tips: ['Clap and count the RH rhythm before playing it.'] },
    { w: 5, title: '6/8 Time & Canons',
      concept: { bullets: ['6/8 = six eighth notes per bar, felt as two big beats (each a dotted quarter).', 'Count "1-2-3 4-5-6", leaning on 1 and 4.', 'A round (canon) is one tune played against itself, starting later. Here the left hand enters two bars after the right.', 'Hearing two copies of the same tune at once trains true hand independence.'],
        staff: 'X:1\nL:1/8\nM:6/8\nK:C\nCDE FGA | G3 E3 |]\nw: 1 2 3 4 5 6 | 1 4' },
      quiz: { fixed: [{ q: 'In 6/8 the strong beats are…', a: ['1 and 4', '1 and 3', '1 only', '2 and 5'] }, { q: 'A round (canon) is…', a: ['the same tune starting at different times', 'a slow dance', 'a type of scale', 'a broken chord'] }], gen: ['beats34', 'value', 'note:bass:48:60'] },
      piece: P('Row, Row, Row Your Boat (round)', 'Traditional (19th century)', 'Traditional', '6/8', '1/8', 90, 'C', '!1!C3 C3 | C2 !2!D !3!E3 | E2 D E2 !4!F | !5!G6 | !4!ccc !1!GGG | !3!EEE !1!CCC | !5!G2 F E2 D | C6 | z6 | [CEG]6 |]', 'z6 | z6 | !5!C,3 C,3 | C,2 !4!D, !3!E,3 | E,2 D, E,2 !2!F, | !1!G,6 | !2!CCC !5!G,G,G, | !3!E,E,E, !5!C,C,C, | !1!G,2 !2!F, !3!E,2 !4!D, | !5!C,6 |]', { Q: '3/8=60' }),
      tips: ['Learn each hand\'s tune alone first — it is the same tune.'] },
    { w: 5, boss: true, title: 'Boss: Canon in D',
      concept: { bullets: ['Pachelbel\'s Canon repeats one 8-note bass line (D A B F♯ G D G A) over and over — a ground bass.', 'Chords: D – A – Bm – F♯m – G – D – G – A (I V vi iii IV I IV V).', 'Each pass of the right hand gets busier: halves, quarters, then eighths.', 'D major: F♯ and C♯ in the key signature.', 'Roman numerals count up the scale: I ii iii IV V vi vii°. Capital = major chord, small = minor.'],
        staff: 'X:1\nL:1/4\nM:none\nK:D clef=bass\nD,4 A,,4 B,,4 F,,4 G,,4 D,,4 G,,4 A,,4 |]\nw: I V vi iii IV I IV V' },
      quiz: { fixed: [{ q: 'A bass line repeated over and over is called…', a: ['a ground bass (ostinato)', 'a cadence', 'a pickup', 'a modulation'] }, { q: 'In D major, the vi chord is…', a: ['B minor', 'A major', 'G major', 'F♯ minor'] }], gen: ['roman:D,G', 'keysig:0:2', 'triad:maj,min'] },
      piece: P('Canon in D', 'J. Pachelbel (c. 1690), arr.', 'Public domain', '4/4', '1/8', 72, 'D', '!5!f4 !4!e4 | !3!d4 !2!c4 | !2!B4 !1!A4 | B4 c4 | d4 c4 | B4 A4 | !2!G4 !1!F4 | !2!G4 !1!E4 | !1!D2 !3!F2 !5!A2 !4!G2 | F2 D2 F2 E2 | !2!D2 !1!B,2 !2!D2 !5!A2 | !1!G2 !3!B2 !2!A2 !1!G2 | !5!dcBA GABc | dcBA B2 c2 | !3!B4 !4!c4 | !1![FAd]8 |]', '!1!D,4 !4!A,,4 | B,,4 F,,4 | G,,4 D,,4 | G,,4 A,,4 | D,4 A,,4 | B,,4 F,,4 | G,,4 D,,4 | G,,4 A,,4 | D,4 A,,4 | B,,4 F,,4 | G,,4 D,,4 | G,,4 A,,4 | D,4 A,,4 | B,,4 F,,4 | G,,4 A,,4 | D,8 |]'),
      tips: ['Learn the LH bass line by heart first — it is the same 2 bars every time.', 'Bars 13–14 stay in one RH position (thumb on G).'] },

    // ---------------- Wing 6 ----------------
    { w: 6, title: 'Chord Inversions',
      concept: { bullets: ['An inversion is the same chord with a different note on the bottom.', 'Root position: root at the bottom (C E G). 1st inversion: 3rd at the bottom (E G C). 2nd inversion: 5th at the bottom (G C E).', 'Spot it: root position looks like a snowman (all 3rds). Inversions have a 4th gap — the upper note of the gap is the root.', 'Your Floor 15 left-hand shapes C–F–A and B–F–G were inversions of F and G7, chosen so the hand barely moves.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n[CEG]4 [EGc]4 [Gce]4 |]\nw: root~position 1st~inversion 2nd~inversion' },
      quiz: { fixed: [{ q: 'E–G–C is which inversion of C major?', a: ['1st inversion', 'root position', '2nd inversion', 'not a C chord'] }, { q: 'In an inverted triad, the root is the upper note of the…', a: ['4th', '3rd', '5th', '2nd'] }], gen: ['inv', 'inv', 'triad:maj,min'] },
      piece: P('Inversion Ladder', 'Chord study', 'Technique (RCM-style)', '4/4', '1/8', 72, 'C', '[CEG]4 [EGc]4 | [Gce]4 [ceg]4 | [Gce]4 [EGc]4 | [CEG]8 | z8 | z8 | z8 | z8 | [CEG]4 [CFA]4 | [B,DG]4 [CEG]4 | [CEG]4 [CFA]4 | [B,FG]4 [CEG]4 |]', 'z8 | z8 | z8 | z8 | [C,E,G,]4 [E,G,C]4 | [G,CE]4 [CEG]4 | [G,CE]4 [E,G,C]4 | [C,E,G,]8 | C,4 F,,4 | G,,4 C,4 | C,4 F,,4 | G,,4 C,4 |]'),
      tips: ['Fingering RH: root 1-3-5, 1st inversion 1-2-5, 2nd inversion 1-3-5. LH: root 5-3-1, 1st inversion 5-3-1, 2nd inversion 5-2-1.', 'Bars 9–12: I – IV – V – I with almost no hand movement.'] },
    { w: 6, title: 'Arpeggios',
      concept: { bullets: ['An arpeggio is a chord\'s notes played one after another across octaves — like a harp ("arpa").', 'RH C major, 2 octaves: 1 2 3, thumb passes under, 1 2 3, then 5 on top.', 'LH C major, 2 octaves: 5 4 2 1, finger 4 crosses over, 2 1.', 'Move the wrist sideways smoothly; don\'t twist the hand to fetch the thumb.'],
        staff: 'X:1\nL:1/8\nM:none\nK:C\n!1!C !2!E !3!G !1!c !2!e !3!g !5!c\'4 |]\nw: C E G C E G C' },
      quiz: { fixed: [{ q: 'An arpeggio is…', a: ['a chord\'s notes played one after another across octaves', 'a fast scale', 'a type of rest', 'a block chord'] }, { q: 'In the RH C major arpeggio, the thumb passes under after finger…', a: ['3', '4', '5', '2'] }], gen: ['chordtones:C,G,F,D', 'triad:maj,min', 'inv'] },
      piece: arpPiece(),
      tips: ['Practise only the thumb crossing (G → C with 3 → 1) until it is smooth.'] },
    { w: 6, title: 'The Sustain Pedal',
      concept: { bullets: ['The right pedal (sustain) lifts all dampers so notes keep ringing after you let go.', 'Legato pedalling: press the new bass note, THEN lift and press the pedal quickly. Change with every new chord.', '"Ped." marks show where to press. Change pedal on every new bar here.', 'Too much pedal blurs chords together — listen for a clean change.', 'The app checks your notes; your ears check the pedal.'],
        staff: 'X:1\nL:1/4\nM:4/4\nK:C clef=bass\n"_Ped."C,4 | "_Ped."F,,4 | "_Ped."G,,4 | "_Ped."C,4 |]' },
      quiz: { fixed: [{ q: 'In legato pedalling, you change the pedal…', a: ['just after playing the new chord', 'before playing the new chord', 'never', 'only at the end'] }, { q: 'What does the sustain pedal do?', a: ['keeps notes ringing after you release the keys', 'makes notes softer', 'changes the key', 'speeds up the tempo'] }], gen: ['triad:maj,min', 'roman:C', 'note:bass:41:60'] },
      piece: P('Pedal Study', 'Original étude', 'Tonleiter original', '4/4', '1/8', 72, 'C', '!3!e8 | !1!c8 | !1!c4 A4 | B4 d4 | c4 e4 | e4 a4 | a4 g4 | e8 |]', '"_Ped."!5!C,!2!G,!1!C!2!G, C,G,CG, | "_Ped."A,,E,A,E, A,,E,A,E, | "_Ped."F,,C,F,C, F,,C,F,C, | "_Ped."G,,D,G,D, G,,D,G,D, | "_Ped."C,G,CG, C,G,CG, | "_Ped."A,,E,A,E, A,,E,A,E, | "_Ped."F,,C,F,C, "_Ped."G,,D,G,D, | "_Ped."C,G,CG, C,4 |]'),
      tips: ['Without pedal the LH octave stretch can\'t be legato — the pedal joins it.'] },
    { w: 6, title: 'Seventh Chords',
      concept: { bullets: ['A seventh chord = triad + one more 3rd on top: 4 notes (root, 3rd, 5th, 7th).', 'Dominant 7th (G7 = G B D F): major triad + minor 7th — it wants to resolve to C.', 'Major 7th (Cmaj7 = C E G B): dreamy. Minor 7th (Dm7 = D F A C): mellow.', 'ii–V–I (Dm7 → G7 → Cmaj7) is the most common progression in jazz and pop.', 'Shell voicing: the LH plays just root + 7th, leaving room for the RH.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n[GBdf]4 [CEGB]4 [DFAc]4 |]\nw: G7 Cmaj7 Dm7' },
      quiz: { fixed: [{ q: 'G–B–D–F is…', a: ['G7 (dominant 7th)', 'Gmaj7', 'Gm7', 'a G major triad'] }, { q: 'ii–V–I in C major is…', a: ['Dm7 – G7 – Cmaj7', 'C – F – G', 'Em – Am – Dm', 'G7 – C – F'] }], gen: ['seventh:dom,maj,min', 'roman:C,G', 'seventh:dom,maj,min'] },
      piece: P('Blue Evening (ii–V–I)', 'Original étude', 'Tonleiter original', '4/4', '1/4', 72, 'C', '!1!F A c2 | !2!B d f2 | !4!e4 | !5!B G E2 | !5!A F D2 | !1!F B d2 | c2 G2 | [EGB]4 |]', '[D,C]4 | [G,,F,]4 | [C,B,]4 | [C,B,]4 | [D,C]4 | [G,,F,]4 | [C,B,]2 [C,A,]2 | [C,B,]4 |]'),
      tips: ['LH shells: Dm7 = D + C, G7 = G + F, Cmaj7 = C + B (pinky + thumb).'] },
    { w: 6, boss: true, title: 'Boss: Gymnopédie No. 1',
      concept: { bullets: ['Satie (1888): the LH alternates two major-7th chords, Gmaj7 and Dmaj7 — floating, never resolving.', 'Each LH bar: a low bass note on beat 1, then the chord on beat 2. Pedal holds them together.', 'The melody starts in bar 5 and moves slowly in quarter notes.', '"Lent et douloureux" = slow and sorrowful. Keep the tempo steady and calm.'],
        staff: 'X:1\nL:1/4\nM:none\nK:D clef=bass\nG,,4 [B,DF]4 D,4 [CFA]4 |]\nw: G Gmaj7 D Dmaj7' },
      quiz: { fixed: [{ q: 'G–B–D–F♯ is a…', a: ['major 7th chord', 'dominant 7th chord', 'minor triad', 'diminished chord'] }, { q: 'In each LH bar, the bass note is followed by…', a: ['a chord on beat 2', 'a scale', 'silence', 'the same bass note'] }], gen: ['seventh:dom,maj,min', 'keysig:0:2', 'triad:maj,min'] },
      piece: P('Gymnopédie No. 1 (opening)', 'E. Satie (1888)', 'Public domain', '3/4', '1/4', 66, 'D', 'z3 | z3 | z3 | z3 | z !2!f !4!a | !3!g !2!f !1!c | !1!B !2!c !3!d | !1!A3 | !1!F3- | F3- | F3- | F3 |]', '"_Ped."!5!G,, !3![B,DF]2 | "_Ped."D,, [A,CF]2 | "_Ped."G,, [B,DF]2 | "_Ped."D,, [A,CF]2 | "_Ped."G,, [B,DF]2 | "_Ped."D,, [A,CF]2 | "_Ped."G,, [B,DF]2 | "_Ped."D,, [A,CF]2 | "_Ped."G,, [B,DF]2 | "_Ped."D,, [A,CF]2 | "_Ped."G,, [B,DF]2 | "_Ped."D,, [A,CF]2 |]'),
      tips: ['LH jump: bass note with 5, then leap up to the chord — look ahead, land softly.', 'Bars 9–12: the RH holds F♯ while the LH keeps rocking.'] },

    // ---------------- Wing 7 ----------------
    { w: 7, title: 'Two-Octave Scales, Contrary Motion',
      concept: { bullets: ['Contrary motion: both thumbs start on middle C and the hands move apart — a mirror image.', 'In C major contrary motion, both thumbs cross at the same moment: easy to coordinate.', 'Two octaves: 1 2 3 · 1 2 3 4 · 1 2 3 · 1 2 3 4 5 in each hand.', 'Scale degree names: tonic, supertonic, mediant, subdominant, dominant, submediant, leading tone.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\nC2 D2 E2 F2 G2 A2 B2 c2 |]\nw: tonic super~tonic mediant sub~dominant dominant sub~mediant leading~tone tonic' },
      quiz: { fixed: [{ q: 'The 5th degree of a scale is called the…', a: ['dominant', 'tonic', 'subdominant', 'leading tone'] }, { q: 'In contrary motion the hands move…', a: ['in opposite directions', 'in the same direction', 'one after the other', 'an octave apart, same direction'] }], gen: ['degree', 'scale:C,G,D,F', 'degree'] },
      piece: contraryPiece(),
      tips: ['Watch the thumbs: they tuck under on the same beat in both hands.'] },
    { w: 7, title: 'Cadences in Four Keys',
      concept: { bullets: ['A cadence is a two-chord ending, like punctuation.', 'Authentic: V(7) → I — full stop. Half: … → V — comma. Plagal: IV → I — the "Amen". Deceptive: V → vi — a twist.', 'Here: I – IV – V7 – I in C, G, F and A minor, with close RH voicings that barely move.', 'In minor keys the V chord borrows the raised 7th: E7 in A minor contains G♯.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n[CEG]4 [CFA]4 [B,DF]4 [CEG]4 |]\nw: I IV V7 I' },
      quiz: { fixed: [{ q: 'IV → I (the "Amen" ending) is a…', a: ['plagal cadence', 'authentic cadence', 'half cadence', 'deceptive cadence'] }, { q: 'Which cadence ends on V?', a: ['half cadence', 'authentic cadence', 'plagal cadence', 'deceptive cadence'] }], gen: ['cadence', 'roman:C,G,F', 'keysig:0:1'] },
      piece: P('Cadences: C, G, F, A minor', 'Chord study', 'Technique (RCM Level 5–6)', '4/4', '1/8', 72, 'C', '[CEG]4 [CFA]4 | [B,FG]4 [CEG]4 | [GBd]4 [Gce]4 | [^Fcd]4 [GBd]4 | [FAc]4 [F_Bd]4 | [E_Bc]4 [FAc]4 | [Ace]4 [Adf]4 | [^Gde]4 [Ace]4 |]', 'C,4 F,,4 | G,,4 C,4 | G,,4 C,4 | D,4 G,,4 | F,,4 _B,,4 | C,4 F,,4 | A,,4 D,4 | E,4 A,,4 |]'),
      tips: ['Say the Roman numerals aloud as you play: "one, four, five-seven, one".'] },
    { w: 7, title: 'Für Elise: the Theme',
      concept: { bullets: ['Für Elise is in A minor. The E–D♯–E wiggle is a chromatic neighbour-note figure.', 'The LH arpeggios alternate A minor (A–E–A) and E major (E–E–G♯): chords i and V.', 'The hands take turns inside each bar — the line must flow seamlessly from LH to RH.', '3/8: three eighths per bar, felt as one gentle beat.', 'This A section returns between contrasting episodes: rondo form (A–B–A–C–A).'],
        staff: 'X:1\nL:1/16\nM:3/8\nK:Am\ne^d | e^de B=dc | A4 |]\nw: E D♯ E D♯ E B D C A' },
      quiz: { fixed: [{ q: 'In Für Elise, the D♯ next to E is…', a: ['a chromatic neighbour note', 'the tonic', 'a passing chord', 'a cadence'] }, { q: 'The LH arpeggio E–E–G♯ outlines which chord in A minor?', a: ['V (E major)', 'i (A minor)', 'iv (D minor)', 'III (C major)'] }], gen: ['keysigm:0:1', 'triad:maj,min', 'cadence'] },
      piece: P('Für Elise (bars 1–8)', 'L. van Beethoven (1810), WoO 59', 'Public domain', '3/8', '1/16', 60, 'Am', '!5!e!4!^d | e^de !1!B!3!=d!2!c | !1!A2 z !1!C!2!E!4!A | !5!B2 z !1!E!2!^G!4!B | !5!c2 z !1!E!5!e!4!^d | e^de B=dc | !1!A2 z !1!C!2!E!4!A | !5!B2 z !1!E!5!c!4!B | !3!A6 |]', 'z2 | z6 | !5!A,,!2!E,!1!A, z3 | !5!E,,!2!E,!1!^G, z3 | A,,E,A, z3 | z6 | A,,E,A, z3 | E,,E,^G, z3 | A,,E,A, z3 |]', { Q: '1/8=120' }),
      tips: ['Practise the hand hand-offs (end of each LH arpeggio → first RH note) as tiny two-note drills.', 'Keep the E–D♯ wiggle light and even — no accent.'] },
    { w: 7, title: 'Prelude in C, Part 1 (bars 1–11)',
      concept: { bullets: ['Each bar is one chord broken into the same pattern: bass, tenor, then the RH arpeggio twice.', 'Read each bar as a chord shape, not as 16 separate notes.', 'Bars 1–4: I – ii7 – V7 – I (home, away, home).', 'Bar 10 brings D7 (with F♯), the V7 of G — a secondary dominant that carries the music to G major in bar 11: a modulation.', 'Set the RH shape once per bar; the hand barely moves.'],
        staff: 'X:1\nL:1/16\nM:4/4\nK:C\nCEGc eGce CEGc eGce |]\nw: bass tenor arpeggio' },
      quiz: { fixed: [{ q: 'D7 (D–F♯–A–C) resolving to G is…', a: ['a secondary dominant (V7 of V)', 'a plagal cadence', 'a minor chord', 'a passing tone'] }, { q: 'Bar 2 (C–D–A–D–F) is which chord?', a: ['Dm7 (ii7) over C', 'G7', 'F major', 'A minor'] }], gen: ['seventh:dom,maj,min', 'inv', 'roman:C,G'] },
      piece: prelude(11, 'Prelude in C (bars 1–11)'),
      tips: ['Block each bar\'s 5 notes as one chord first ("chord attack"), then play the pattern.'] },
    { w: 7, boss: true, title: 'Boss: Prelude in C (bars 1–19)',
      concept: { bullets: ['Bars 12 and 14 use diminished 7th chords — stacked minor 3rds, tense and unstable.', 'Bars 15–19 walk the bass down (E, E, D, G, C) to bring the music home.', 'Bar 18 is G7, the dominant 7th; bar 19 is C — an authentic cadence.', 'Performance: every bar even, the top note of each arpeggio slightly singing.'],
        staff: 'X:1\nL:1/4\nM:none\nK:C clef=treble\n[B,DF_A]4 [CEG]4 |]\nw: B°7 C' },
      quiz: { fixed: [{ q: 'A diminished 7th chord is built from…', a: ['stacked minor 3rds', 'stacked major 3rds', 'perfect 4ths', 'whole steps'] }, { q: 'Bar 18 (G7) → bar 19 (C) is…', a: ['an authentic cadence', 'a half cadence', 'a plagal cadence', 'a deceptive cadence'] }], gen: ['seventh', 'cadence', 'inv'] },
      piece: prelude(19, 'Prelude in C (bars 1–19)'),
      tips: ['Bars 16–19 drop into the low register: the RH reads ledger lines below the treble staff.'] },
    // ---------------- The goal: the complete Für Elise (notes from the Mutopia CC0 engraving, see elise-data.js) ----------------
    { w: 7, title: 'Für Elise: A Section',
      concept: { bullets: ['The A section (bars 1–22) has three parts: the theme (bars 1–8), a brighter answer (bars 9–15), and the theme again (bars 16–22).', 'Bars 9–12 walk through C major, G major, A minor and E major. Each bar: one LH chord shape, then a little RH melody that steps down.', 'Bars 13–15: the left hand jumps up into the treble and shares the E–D♯ wiggle with the right hand — the hands take turns at the top.', 'In a performance, bars 1–8 and bars 9–22 are each played twice (repeat signs). Practise them once; repeat when you perform.', 'Pedal: press with each LH arpeggio, lift exactly when the next one starts, so the harmonies never blur.'],
        staff: 'X:1\nL:1/16\nM:3/8\nK:Am\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass\n[V:1] "^C major"e3 G f e | "^G major"d3 F e d | "^A minor"c3 E d c | "^E major"B2 z E e z |]\n[V:2] C, G, C z3 | G,, G, B, z3 | A,, E, A, z3 | E,, E, E z2 E |]' },
      quiz: { fixed: [{ q: 'Bars 9–12 of Für Elise move through which chords?', a: ['C major – G major – A minor – E major', 'A minor – E major – A minor – E major', 'F major – C major – G major – C major', 'D minor – A minor – E major – A minor'] }, { q: 'In a performance, how often are bars 1–8 played?', a: ['twice (there is a repeat sign)', 'once', 'three times', 'only at the end'] }], gen: ['triad:maj,min', 'keysigm:C,G,F', 'chordtones:C,G'] },
      piece: Object.assign({ title: 'Für Elise, bars 1–22', by: 'L. van Beethoven (1810), WoO 59', src: 'Mutopia Project edition typeset by Stelios Samelis (CC0)', tempo: 60 }, T.ELISE.a),
      tips: ['Learn bars 9–15 on their own first — they are the new part. Bars 1–8 and 16–22 are the theme you already know.', 'Bar 12→13: the LH leaves the bass and plays E5 in the treble. Look at it before you start the bar.', 'Grace notes in your printed score are left out here; there are none in this section.'] },
    { w: 7, title: 'Für Elise: B Section',
      concept: { bullets: ['Bars 23–33 are an episode in F major: B♭ appears and the music turns warm and singing.', 'The LH plays steady broken chords in sixteenths (F–A–C–A–C–A), one chord per bar: F, B♭, C7, F.', 'A 32nd note = half a sixteenth: four 32nds fill one eighth. Bar 25 runs down the F major scale in quick notes — play it as one gesture from top to bottom.', 'Bars 30–33: the RH climbs a C major scale while every other note bounces back to G — keep the G\'s light, the scale notes singing.', 'Bars 34–37: the E–D♯ wiggle returns, slowing down like a trill — it leads you home to the theme.'],
        staff: 'X:1\nL:1/32\nM:3/8\nK:Am\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass\n[V:1] "^F major"c8 f3 e | "^B♭ major"e4 d4 _b3 a | "^C7 → F"a2 g2 f2 e2 d2 c2 |]\n[V:2] F,2 A,2 C2 A,2 C2 A,2 | F,2 _B,2 D2 B,2 D2 B,2 | F,2 E2 [F,G,_B,]2 E2 [F,G,B,]2 E2 |]' },
      quiz: { fixed: [{ q: 'The B section of Für Elise (bars 23–33) is in…', a: ['F major', 'A minor', 'C major', 'E major'] }, { q: 'How many 32nd notes fill one eighth note?', a: ['4', '2', '3', '8'] }], gen: ['keysig:C,F,G', 'scale:F,G', 'triad:maj,min'] },
      piece: Object.assign({ title: 'Für Elise, bars 23–37', by: 'L. van Beethoven (1810), WoO 59', src: 'Mutopia Project edition typeset by Stelios Samelis (CC0)', tempo: 52 }, T.ELISE.b),
      tips: ['Bar 1 here = bar 23 in your printed score.', 'Your score shows small grace notes (bars 24 and 26): they are left out here. Flick them in quickly, just before the main note.', 'Practise the LH broken chords alone until they run by themselves, then add the RH one bar at a time.'] },
    { w: 7, title: 'Für Elise: C Section',
      concept: { bullets: ['Bars 59–76: the LH repeats a low A in sixteenths — a pedal point: one bass note held or repeated while the harmonies change above it.', 'Keep the repeated A\'s soft and even: small wrist bounces close to the key, not finger hammering.', 'Above the pedal, the RH plays dark chords. The first one (C♯–E–G–B♭) is a diminished 7th chord: stacked minor 3rds, full of tension.', 'Bars 77–79: A minor arpeggios race up three octaves in triplet sixteenths, with a little D–C–B turn at the top of each group.', 'Bars 80–81: a chromatic scale (every key, black and white) falls two octaves. Use the chromatic fingering from Scale Climb: 3 on black keys, 1 on white keys, 1–2 on E–F and B–C.'],
        staff: 'X:1\nL:1/16\nM:3/8\nK:Am\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass\n[V:1] "^dim. 7th"[EG_B^c]6 | [FAd]4 [^ce] [df] | [^Gdf]4 [Gdf]2 |]\n[V:2] "^pedal point"A,, A,, A,, A,, A,, A,, | A,, A,, A,, A,, A,, A,, | A,, A,, A,, A,, A,, A,, |]' },
      quiz: { fixed: [{ q: 'A bass note repeated or held while the harmonies change above it is called…', a: ['a pedal point', 'an arpeggio', 'a cadence', 'a grace note'] }, { q: 'The falling run in bars 80–81 uses every key, black and white. It is…', a: ['a chromatic scale', 'an F major scale', 'an A minor arpeggio', 'a trill'] }], gen: ['seventh:dom,maj,min,dim', 'triad:maj,min', 'keysigm:C,G,F'] },
      piece: Object.assign({ title: 'Für Elise, bars 59–81', by: 'L. van Beethoven (1810), WoO 59', src: 'Mutopia Project edition typeset by Stelios Samelis (CC0)', tempo: 52 }, T.ELISE.c),
      tips: ['Bar 1 here = bar 59 in your printed score.', 'Play the LH A\'s alone with the metronome until they are perfectly even and quiet, then add the RH chords.', 'Warm-ups: Scale Climb → chromatic scale and A minor arpeggio.'] },
    { w: 7, boss: true, title: 'Final Boss: Für Elise, Complete',
      concept: { bullets: ['Für Elise is a rondo: A (bars 1–22) – B (23–37) – A (38–58) – C (59–81) – A (82–103). The theme keeps coming home.', 'You already know every section. Today is about the joins: bars 22→23, 37→38, 58→59 and 81→82.', 'Loop each join (two bars either side) until it flows, then do full run-throughs.', 'Keep the theme light and even every time it returns; let B sing and C build; take a breath only at the end of bar 81.', 'In concert, bars 1–8 and 9–22 are played twice — about three minutes in total.'] },
      quiz: { fixed: [{ q: 'The form A–B–A–C–A is called…', a: ['rondo form', 'binary form', 'a canon', 'theme and variations'] }, { q: 'Which section of Für Elise is in F major?', a: ['B', 'A', 'C', 'none of them'] }], gen: ['cadence', 'seventh', 'keysigm:C,G,F'] },
      piece: Object.assign({ title: 'Für Elise (complete)', by: 'L. van Beethoven (1810), WoO 59', src: 'Mutopia Project edition typeset by Stelios Samelis (CC0)', tempo: 60 }, T.ELISE.full),
      tips: ['Each repeat is played once here (103 bars). Grace notes are left out — add them from your score.', 'Use the Bars selector in Practice to loop the joins: 21–24, 36–39, 57–60 and 80–83.', 'Clear this floor and you have reached your goal: the whole of Für Elise.'] }
  ];

  F.forEach((f, i) => { f.n = i + 1; f.id = 'f' + String(i + 1).padStart(2, '0'); });
  T.WINGS = WINGS; T.FLOORS = F;
})(typeof window !== 'undefined' ? window : globalThis);
