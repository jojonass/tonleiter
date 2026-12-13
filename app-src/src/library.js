/* Tonleiter repertoire ("Music room"): extra pieces for every wing.
   Part 1 (this file): simple arrangements of traditional and public-domain tunes, written for this app.
   Part 2 (library-data.js): pieces converted note-for-note from Mutopia Project engravings.
   Library pieces are optional: they earn stars and XP but never block the tower. */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};
  const A = (id, w, title, by, M, L, tempo, K, R, Lh, tips, extra) => Object.assign({
    id: 'lib-' + id, w, title, by, src: 'Arrangement for Tonleiter (public-domain tune)', M, L, tempo, K, tips,
    voices: [R && { h: 'R', clef: 'treble', m: R }, Lh && { h: 'L', clef: 'bass', m: Lh }].filter(Boolean)
  }, extra || {});

  const ARR = [
    // ---------- Wing 1: C position ----------
    A('mary', 1, 'Mary Had a Little Lamb', 'Traditional (L. Mason, 1830), arr.', '4/4', '1/4', 92, 'C',
      '!3!E D C D | E E E2 | D D D2 | E !5!G G2 | E D C D | E E E E | D D E D | C4 |]',
      '!5!C,4 | C,4 | !1!G,4 | C,4 | C,4 | C,4 | G,4 | C,4 |]',
      ['Right hand stays in C position the whole time: thumb on middle C.', 'Left hand plays only C and G and changes at the bar line.']),
    A('lune', 1, 'Au clair de la lune', 'French traditional, arr.', '4/4', '1/4', 88, 'C',
      '!1!C C C D | E2 D2 | C E D D | C4 | C C C D | E2 D2 | C E D D | C4 | z4 | z4 | z4 | z4 | C C C D | E2 D2 | C E D D | C4 |]',
      'z4 | z4 | z4 | z4 | z4 | z4 | z4 | z4 | !1!D, D, D, D, | !4!A,,2 A,,2 | D, C, B,, A,, | !5!G,,4 | z4 | z4 | z4 | z4 |]',
      ['The hands take turns: the left hand sings the middle of the song (bars 9–12) in G position, pinky on G2.', 'Bar 3: C to E is a skip (a 3rd) — fingers 1 to 3.']),

    // ---------- Wing 2: new positions, accidentals ----------
    A('bridge', 2, 'London Bridge', 'English traditional, arr.', '4/4', '1/4', 96, 'C',
      '!4!G A G F | E F G2 | !1!D E F2 | E F G2 | G A G F | E F G2 | D2 G2 | E2 !1!C2 |]',
      '!5!C,4 | C,4 | !1!G,4 | C,4 | C,4 | C,4 | G,4 | C,4 |]',
      ['New position: thumb on D (D E F G A) — G is finger 4.', 'Last bar: the thumb slides down from D to C.']),
    A('wenceslas', 2, 'Good King Wenceslas', 'Piae Cantiones (1582), arr.', '4/4', '1/4', 92, 'G',
      '!4!G G G A | G G !1!D2 | E D E F | G2 G2 | G G G A | G G D2 | E D E F | G2 G2 | !5!d c B A | B A !1!G2 | !2!E D E F | G2 G2 | !1!D D E F | G G A2 | !5!d c B A | G2 !4!c2 | !1!G4 |]',
      '!5!G,,4 | G,,2 !1!D,2 | C,3 D, | G,,4 | G,,4 | G,,2 D,2 | C,3 D, | G,,4 | G,,2 D,2 | G,,4 | C,3 D, | G,,4 | D,4 | G,,2 D,2 | G,,2 D,2 | G,,2 C,2 | G,,4 |]',
      ['Two right-hand positions: thumb on D for most of the song, thumb on G for "d c B A".', 'F♯ is in the key signature: every F is F♯.']),
    A('mountainking', 2, 'In the Hall of the Mountain King', 'E. Grieg (1875), Peer Gynt Op. 46 — theme, arr.', '4/4', '1/8', 100, 'Bm',
      '!1!B, C D E F D F2 | !4!^E C ^E2 =E =C E2 | !1!B, C D E F !1!D !2!F !5!B | !4!A F D F A4 | !1!B c d e f d f2 | !4!^e c ^e2 =e =c e2 | !1!B c d e f !1!d !2!f !5!b | !4!a f d f a4 |]',
      '!1!B,,2 !5!F,,2 B,,2 F,,2 | B,,2 F,,2 B,,2 F,,2 | B,,2 F,,2 B,,2 F,,2 | !1!D,2 !4!A,,2 D,2 A,,2 | B,,2 F,,2 B,,2 F,,2 | B,,2 F,,2 B,,2 F,,2 | B,,2 F,,2 B,,2 F,,2 | D,2 A,,2 D,2 A,,2 |]',
      ['Grieg speeds this tune up every time it comes back. Start at 60 % tempo and add 10 % after each clean run.', 'E♯ (bar 2) is the white key F; then E and C return to natural.', 'Bar 3: the thumb passes under to D so the hand can reach the high B.'],
      { src: 'Arrangement for Tonleiter; melody checked against Grieg\'s own piano version (Mutopia Project)' }),

    // ---------- Wing 3: chords, dotted rhythms, key of F, waltz bass ----------
    A('auralee', 3, 'Aura Lee', 'G. R. Poulton (1861), arr.', '4/4', '1/4', 84, 'G',
      '!1!D G F G | A E A2 | G F E F | G4 | D G F G | A E A2 | G F E F | G4 | !3!B B B2 | B B B2 | B A !1!G A | B4 | B B c B | A !1!E !4!A2 | G F B A | G4 |]',
      '!5!G,,4 | A,,4 | !1!D,4 | G,,4 | G,,4 | A,,4 | D,4 | G,,4 | G,,4 | B,,4 | G,,2 C,2 | G,,4 | G,,4 | A,,4 | D,4 | G,,4 |]',
      ['The tune was reused in 1956 for "Love Me Tender".', 'Verse: thumb on D. Chorus (bar 9): thumb on G. Bar 14: the thumb drops to E for the last line.']),
    A('largo', 3, 'Going Home (Largo)', 'A. Dvořák (1893), Symphony No. 9 — theme, arr.', '4/4', '1/8', 60, 'F',
      '!3!A3 c c4 | A3 G F4 | G3 A c3 A | G8 | A3 c c4 | A3 G F4 | G3 A G3 F | F8 |]',
      '!5![F,,C,]8 | [F,,C,]8 | !5![C,G,]8 | [C,G,]8 | [F,,C,]8 | [F,,C,]8 | [C,G,]8 | [F,,C,]8 |]',
      ['Largo = very slow and broad. Count the dotted rhythm: long (3 eighths) – short (1 eighth).', 'Everything sits in F position: thumb on F, B♭ would be finger 4.']),
    A('silentnight', 3, 'Silent Night', 'F. X. Gruber (1818), arr.', '3/4', '1/8', 80, 'G',
      '!3!d3 e d2 | !1!B6 | d3 e d2 | B6 | !5!a4 a2 | f6 | g4 g2 | !1!d6 | e4 e2 | g3 f e2 | d3 e d2 | !1!B6 | !2!e4 e2 | g3 f e2 | d3 e d2 | B6 | !5!a4 a2 | c\'3 a f2 | g6 | b6 | g2 d2 B2 | d3 c A2 | !1!G6 |]',
      '!5!G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | F,,2 [C,D,]2 [C,D,]2 | F,,2 [C,D,]2 [C,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [C,E,]2 [C,E,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [C,E,]2 [C,E,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | F,,2 [C,D,]2 [C,D,]2 | F,,2 [C,D,]2 [C,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | G,,2 [B,,D,]2 [B,,D,]2 | F,,2 [C,D,]2 [C,D,]2 | [G,,B,,D,]6 |]',
      ['Waltz bass: low note on beat 1, a soft chord on beats 2 and 3. Chords: I (G B D), IV (G C E), V7 (F♯ C D).', 'Melody notes checked against a Mutopia Project engraving.']),

    // ---------- Wing 4: thumb-under, cross-over ----------
    A('deckthehalls', 4, 'Deck the Halls', 'Welsh traditional, arr.', '4/4', '1/8', 100, 'C',
      '!5!G3 F E2 D2 | C2 D2 E2 C2 | !3!D E F D E3 D | C2 !1!B,2 C4 | !5!G3 F E2 D2 | C2 D2 E2 C2 | !3!D E F D E3 D | C2 !1!B,2 C4 | !1!D3 E F2 D2 | E3 F G2 D2 | !1!E ^F G2 !1!A B c2 | B2 A2 !3!G4 | !5!G3 F E2 D2 | C2 D2 E2 C2 | !5!A A A A G3 F | E2 D2 !1!C4 |]',
      '!5!C,8 | C,8 | !1!G,8 | C,8 | C,8 | C,8 | G,8 | C,8 | G,8 | C,8 | !4!D,8 | !1!G,8 | C,8 | C,8 | !2!F,8 | !1!G,4 !5!C,4 |]',
      ['Bar 11 is a scale run: the thumb passes under on A; in bar 12 finger 3 crosses back over to G.', 'The "fa-la-la" bars (3 and 7): put the thumb on B so C–B–C is comfortable.'])
  ];

  const lib = ARR.concat(T.LIBDATA || []);
  lib.sort((a, b) => a.w - b.w);
  lib.forEach((p, i) => { p.n = 200 + i; p.lib = true; });
  T.LIBRARY = lib;
})(typeof window !== 'undefined' ? window : globalThis);
