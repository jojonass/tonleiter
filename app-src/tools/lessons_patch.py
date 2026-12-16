"""One-off patch: every Learn tab gets a labelled staff example, and every quiz only asks what Learn has taught.
Run from app-src/:  python3 tools/lessons_patch.py"""
import re, pathlib

P = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'curriculum.js'
src = P.read_text()

H = 'X:1\nL:1/4\nM:none\n'  # header for free-rhythm examples


def abc(*lines):
    return '\n'.join(lines)


# title -> dict(gen=[...], add=[bullets], staff=abc)
PATCH = {
    'Middle C & Finger Numbers': dict(
        gen=['key:60:67:w', 'note:treble:60:67', 'key:60:67:w'],
        add=['On the treble staff (right hand): middle C sits on a short ledger line below the staff, D hangs just under the bottom line, E is on the bottom line, F in the first space, G on the 2nd line.'],
        staff=abc(H + 'K:C clef=treble', 'C4 D4 E4 F4 G4 |]', 'w: C D E F G')),
    'Left Hand C Position & Bass Clef': dict(
        gen=['note:bass:48:55', 'key:48:55:w', 'note:bass:48:55'],
        add=['On the bass staff (left hand): C3 is in the 2nd space, D3 on the middle line, E3 in the 3rd space, F3 on the 4th line, G3 in the top space.'],
        staff=abc(H + 'K:C clef=bass', 'C,4 D,4 E,4 F,4 G,4 |]', 'w: C D E F G')),
    'Quarter, Half & Whole Notes': dict(
        gen=['value:w,h,q', 'note:treble:60:67', 'value:w,h,q'],
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C', 'C4 | E2 G2 | C D E F | G4 |]', 'w: whole~(1~2~3~4) | half~(1~2) half~(3~4) | 1 2 3 4 | whole')),
    'Treble Clef Landmarks': dict(
        staff=abc(H + 'K:C clef=treble', 'C4 E4 G4 B4 d4 f4 F4 A4 c4 e4 |]', 'w: C E G B D F F A C E')),
    'The Grand Staff': dict(
        gen=['note:bass:48:55', 'note:treble:60:67', 'note:bass:43:60'],
        add=['Bass staff lines, bottom to top: G B D F A ("Good Boys Do Fine Always"). Spaces: A C E G ("All Cows Eat Grass").'],
        staff=abc('X:1\nL:1/4\nM:none\nK:C\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass', '[V:1] x4 x4 x4 x4 x4 C4 |]', '[V:2] G,,4 B,,4 D,4 F,4 A,4 C4 |]', 'w: G B D F A C')),
    '3/4 Time & the Dotted Half': dict(
        gen=['value:w,h,q,dh', 'beats34:34,44', 'note:treble:60:67'],
        staff=abc('X:1\nL:1/4\nM:3/4\nK:C', 'E2 F | G3 | E D C | C3 |]', 'w: 1~2 3 | 1~2~3 | 1 2 3 | dotted~half')),
    'Boss: Ode to Joy, Hands Together': dict(
        staff=abc(H + 'K:C', 'C "^step"D "^step"E "^step"F "^step"G4 | C "^skip"E "^skip"G4 |]', 'w: C D E F G C E G')),
    'Intervals: 2nds to 5ths': dict(
        staff=abc(H + 'K:C', '"^2nd"C2 D2 | "^3rd"C2 E2 | "^4th"C2 F2 | "^5th"C2 G2 |]', 'w: C D C E C F C G')),
    'Rests': dict(
        gen=['rest:w,h,q', 'value:w,h,q,dh', 'note:bass:48:55'],
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C', 'C "^quarter rest"z "^half rest"z2 | "^whole rest"z4 |]')),
    'Ties & Slurs': dict(
        gen=['symbol:slur,tie', 'value:w,h,q,dh', 'interval:2:4'],
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C', '"^tie"G2 G2- | G2 "^slur"(F E | D4) |]')),
    'G Position & Transposing': dict(
        staff=abc(H + 'K:G clef=treble', 'G4 A4 B4 c4 d4 |]', 'w: G A B C D')),
    'Sharps, Flats & Naturals': dict(
        add=['So every black key has two names: the black key between C and D is C♯ or D♭.'],
        staff=abc(H + 'K:C clef=treble', 'C4 ^C4 D4 _D4 F4 ^F4 =F4 |]', 'w: C C♯ D D♭ F F♯ F♮')),
    'Dynamics & Articulation': dict(
        gen=['symbol:p,f,mf,stacc,acc,cresc,slur,tie', 'dyn', 'symbol:p,f,mf,stacc,acc,cresc'],
        add=['From softest to loudest: pp (very soft) – p – mp (medium soft) – mf – f – ff (very loud).'],
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C', '!p!C D E F | !crescendo(!G A B !crescendo)!c | !f!.c .B .A .G | !>!F E D C |]')),
    'Boss: When the Saints Go Marching In': dict(
        gen=['value:w,h,q,dh', 'interval:2:5', 'note:bass:48:55'],
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C', 'z "^upbeat"C E F | G4 |]', 'w: Oh when the saints')),
    'Triads & the Primary Chords': dict(
        staff=abc(H + 'K:C clef=treble', '[CEG]4 [FAc]4 [GBdf]4 |]', 'w: I~(C) IV~(F) V7~(G7)')),
    'Eighth Notes': dict(
        gen=['value:w,h,q,dh,e', 'beats44e:e44,e34', 'rest:w,h,q,e'],
        add=['An eighth rest (a little 7 with a dot) = half a beat of silence.'],
        staff=abc('X:1\nL:1/8\nM:4/4\nK:C', 'CD EF GF ED | C2 "^eighth rest"z C C4 |]', 'w: 1 & 2 & 3 & 4 & | 1 & 3')),
    'Dotted Quarter Notes': dict(
        gen=['value:w,h,q,dh,e,dq', 'note:treble:60:74', 'beats44e:e44,e34,dq'],
        staff=abc('X:1\nL:1/8\nM:4/4\nK:C', 'C3 D E2 F2 | G3 F E4 |]', 'w: 1~(2) & 3 4 | 1~(2) & 3~4')),
    'The Key of F & B♭': dict(
        gen=['keysig:C,F', 'scale:F,C', 'beats34:34,44'],
        staff=abc(H + 'K:F clef=treble', 'F4 G4 A4 B4 c4 d4 e4 f4 |]', 'w: F G A B♭ C D E F')),
    'Broken Chords & Waltz Bass': dict(
        gen=['triad:maj', 'chordtones:C,F,G', 'beats34:34,44'],
        staff=abc('X:1\nL:1/4\nM:3/4\nK:C clef=bass', 'C, [E,G,] [E,G,] | C, [F,A,] [F,A,] | B,, [F,G,] [F,G,] | C, [E,G,] [E,G,] |]', 'w: oom pah pah')),
    'Two Hands, Two Rhythms': dict(
        gen=['value:w,h,q,dh,e,dq', 'note:bass:48:55', 'chordtones:C,F,G'],
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass', '[V:1] C C G G | A A G2 |]', '[V:2] C, E, G, E, | F, A, G, E, |]')),
    'Boss: Ode to Joy, Concert Version': dict(
        gen=['triad:maj', 'roman:C:I,IV,V', 'cadence:auth,half'],
        staff=abc(H + 'K:C clef=treble', '[CEG]4 [GBdf]4 | [CEG]4 [GBdf]4 [ceg]4 |]', 'w: I V7 I V7 I')),
    'C Major Scale — Thumb Under': dict(
        gen=['scale:C', 'key:60:72', 'acc'],
        staff=abc(H + 'K:C clef=treble', '!1!C2 !2!D2 !3!E2 !1!F2 !2!G2 !3!A2 !4!B2 !5!c2 |]', 'w: C D E F G A B C')),
    'G Major & Key Signatures': dict(
        gen=['keysig:C,G,D,F', 'scale:G,F', 'keysig:G,D,F'],
        staff=abc(H + 'K:G clef=treble', 'G2 A2 B2 c2 d2 e2 f2 g2 |]', 'w: G A B C D E F♯ G')),
    'Phrases & Binary Form': dict(gen=['keysig:C,G,D,F', 'note:treble:67:79', 'note:bass:43:50']),
    'Minor Scales: Natural & Harmonic': dict(
        gen=['keysigm:C,G,F', 'triad:maj,min', 'keysigm:C,G,D,F'],
        staff=abc(H + 'K:C clef=treble', 'A2 B2 c2 d2 e2 f2 g2 a2 | A2 B2 c2 d2 e2 f2 ^g2 a2 |]', 'w: A B C D E F G A A B C D E F G♯ A')),
    'Modes: D Dorian': dict(
        staff=abc(H + 'K:C clef=treble', 'D2 E2 F2 G2 A2 B2 c2 d2 |]', 'w: D E F G A B C D')),
    'D Major & the Circle of Fifths': dict(
        staff=abc(H + 'K:D clef=treble', 'D2 E2 F2 G2 A2 B2 c2 d2 |]', 'w: D E F♯ G A B C♯ D')),
    'Boss: Greensleeves': dict(gen=['keysigm:C,G,F', 'triad:maj,min', 'interval:2:5']),
    'Alberti Bass': dict(
        gen=['chordtones:C,F,G', 'roman:C:I,IV,V', 'triad:maj,min'],
        staff=abc('X:1\nL:1/8\nM:4/4\nK:C clef=bass', 'C,G,E,G, C,G,E,G, | B,,G,F,G, C,G,E,G, |]', 'w: low high mid high')),
    'Sixteenth Notes': dict(
        staff=abc('X:1\nL:1/16\nM:2/4\nK:C', 'CDEF GFED | C4 E4 |]', 'w: 1 e & a 2 e & a | 1 2')),
    'Triplets': dict(
        gen=['triad:maj,min', 'keysigm:C,G,F', 'beats44e'],
        staff=abc('X:1\nL:1/8\nM:4/4\nK:C', '(3CDE (3FGA B2 c2 |]', 'w: 1 trip let 2 trip let 3 4')),
    'Syncopation': dict(
        staff=abc('X:1\nL:1/8\nM:4/4\nK:C', 'C2 D2 E2 F2 | C D2 E2 F2 G |]', 'w: 1 2 3 4 | 1 & & & &')),
    '6/8 Time & Canons': dict(
        staff=abc('X:1\nL:1/8\nM:6/8\nK:C', 'CDE FGA | G3 E3 |]', 'w: 1 2 3 4 5 6 | 1 4')),
    'Boss: Canon in D': dict(
        add=['Roman numerals count up the scale: I ii iii IV V vi vii°. Capital = major chord, small = minor.'],
        staff=abc('X:1\nL:1/4\nM:none\nK:D clef=bass', 'D,4 A,,4 B,,4 F,,4 G,,4 D,,4 G,,4 A,,4 |]', 'w: I V vi iii IV I IV V')),
    'Chord Inversions': dict(
        staff=abc(H + 'K:C clef=treble', '[CEG]4 [EGc]4 [Gce]4 |]', 'w: root~position 1st~inversion 2nd~inversion')),
    'Arpeggios': dict(
        staff=abc('X:1\nL:1/8\nM:none\nK:C', '!1!C !2!E !3!G !1!c !2!e !3!g !5!c\'4 |]', 'w: C E G C E G C')),
    'The Sustain Pedal': dict(
        staff=abc('X:1\nL:1/4\nM:4/4\nK:C clef=bass', '"_Ped."C,4 | "_Ped."F,,4 | "_Ped."G,,4 | "_Ped."C,4 |]')),
    'Seventh Chords': dict(
        gen=['seventh:dom,maj,min', 'roman:C,G', 'seventh:dom,maj,min'],
        staff=abc(H + 'K:C clef=treble', '[GBdf]4 [CEGB]4 [DFAc]4 |]', 'w: G7 Cmaj7 Dm7')),
    'Boss: Gymnopédie No. 1': dict(
        gen=['seventh:dom,maj,min', 'keysig:0:2', 'triad:maj,min'],
        staff=abc(H + 'K:D clef=bass', 'G,,4 [B,DF]4 D,4 [CFA]4 |]', 'w: G Gmaj7 D Dmaj7')),
    'Two-Octave Scales, Contrary Motion': dict(
        staff=abc(H + 'K:C clef=treble', 'C2 D2 E2 F2 G2 A2 B2 c2 |]', 'w: tonic super~tonic mediant sub~dominant dominant sub~mediant leading~tone tonic')),
    'Cadences in Four Keys': dict(
        staff=abc(H + 'K:C clef=treble', '[CEG]4 [CFA]4 [B,DF]4 [CEG]4 |]', 'w: I IV V7 I')),
    'Für Elise (A section)': dict(
        staff=abc('X:1\nL:1/16\nM:3/8\nK:Am', 'e^d | e^de B=dc | A4 |]', 'w: E D♯ E D♯ E B D C A')),
    'Prelude in C, Part 1 (bars 1–11)': dict(
        gen=['seventh:dom,maj,min', 'inv', 'roman:C,G'],
        staff=abc('X:1\nL:1/16\nM:4/4\nK:C', 'CEGc eGce CEGc eGce |]', 'w: bass tenor arpeggio')),
    'Final Boss: Prelude in C (bars 1–19)': dict(
        staff=abc(H + 'K:C clef=treble', '[B,DF_A]4 [CEG]4 |]', 'w: B°7 C')),
}


def js_str(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"


n_done = 0
for title, p in PATCH.items():
    key = "title: " + js_str(title)
    i = src.find(key)
    assert i >= 0, title
    j = src.find('\n    { w:', i)
    j = j if j > 0 else src.find('\n  ];', i)
    block = src[i:j]
    if 'gen' in p:
        block, k = re.subn(r"gen: \[[^\]]*\]", 'gen: [' + ', '.join(js_str(g) for g in p['gen']) + ']', block, count=1)
        assert k == 1, title
    if 'add' in p:
        m = re.search(r"bullets: \[(.*?)\](,| \})", block, re.S)
        assert m, title
        block = block[:m.end(1)] + ''.join(', ' + js_str(b) for b in p['add']) + block[m.end(1):]
    if 'staff' in p:
        if re.search(r"staff: '((?:[^'\\]|\\.)*)'", block):
            block = re.sub(r"staff: '((?:[^'\\]|\\.)*)'", lambda _: 'staff: ' + js_str(p['staff']), block, count=1)
        else:
            m = re.search(r"bullets: \[(.*?)\]", block, re.S)
            block = block[:m.end()] + ',\n        staff: ' + js_str(p['staff']) + block[m.end():]
    src = src[:i] + block + src[j:]
    n_done += 1
P.write_text(src)
print('patched', n_done, 'floors')
