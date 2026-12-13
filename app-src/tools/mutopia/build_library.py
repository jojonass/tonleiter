"""Builds app-src/src/library-data.js (converted Mutopia pieces) and test/library-expected.json."""
import json, sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
APP = HERE.parent.parent
sys.path.insert(0, str(HERE))
from convert import convert

MUT = 'https://www.mutopiaproject.org'
# name, wing, title, by, K, tempo (quarter bpm), extra meta, typesetter, licence, tips
PIECES = [
    ('anh115', 4, 'Minuet in G minor', 'attr. C. Petzold (1725), BWV Anh. 115', 'Gm', 104, {}, 'Mutopia', None,
     ['The partner of the Minuet in G (Floor 23): same dance, now in G minor — B♭ and E♭ in the key signature.', 'F♯ is the raised 7th (harmonic minor). Find every F♯ before you play.', 'Keep the left hand legato and quiet; the right hand sings.']),
    ('anh126', 5, 'Musette in D', 'Anon., Anna Magdalena Bach Notebook (1725), BWV Anh. 126', 'D', 84, {}, 'Mutopia', None,
     ['A musette copies the sound of bagpipes: the left hand jumps between low and high D in octaves.', 'Practise the left-hand octave jumps alone first: look ahead, move early.']),
    ('mel', 5, 'Melody', 'R. Schumann (1848), Album for the Young Op. 68 No. 1', 'C', 84, {}, 'Mutopia', None,
     ['Both hands read the treble clef here — check the left-hand clef before you start.', 'The melody is on top; the steady left-hand eighths stay soft (p).']),
    ('march', 5, "Soldiers' March", 'R. Schumann (1848), Album for the Young Op. 68 No. 2', 'G', 100, {}, 'Mutopia', None,
     ['Dotted rhythm (dotted eighth + sixteenth): make the short note really short and crisp.', 'Rests are part of the march — lift both hands cleanly.']),
    ('burg01', 5, 'Frankness (La candeur)', 'J. F. Burgmüller (1851), 25 Études Op. 100 No. 1', 'C', 96, {'drop': [16]}, 'Mutopia', None,
     ['Even eighth notes in the right hand over held left-hand chords: keep every note the same volume.', 'This version skips the repeat (first ending left out).']),
    ('oldfr', 5, 'Old French Song', 'P. I. Tchaikovsky (1878), Album for the Young Op. 39 No. 16', 'Gm', 66, {}, 'Mutopia', None,
     ['A sad, singing tune in G minor: connect the melody notes and let the left hand stay under it.', 'Starts with a pickup: count "and" before beat 1.']),
    ('rider', 6, 'The Wild Rider', 'R. Schumann (1848), Album for the Young Op. 68 No. 8', 'Am', 120, {'Q': '3/8=80'}, 'Mutopia', None,
     ['6/8, felt in two big beats (1 . . 2 . .). Accents (sf) on the first note of many bars.', 'In the middle section the melody moves to the left hand — let it come through.']),
    ('farmer', 6, 'The Happy Farmer', 'R. Schumann (1848), Album for the Young Op. 68 No. 10', 'F', 100, {}, 'Mutopia', None,
     ['The tune is in the LEFT hand (with the stems), the right hand answers with off-beat chords.', 'Play the left-hand melody alone until it sings, then add the right hand very lightly.']),
    ('burg02', 6, 'Arabesque', 'J. F. Burgmüller (1851), 25 Études Op. 100 No. 2', 'Am', 92, {'drop': [10, 27]}, 'Mutopia', None,
     ['Fast five-note groups (sixteenths) — the left hand starts them, then the right hand takes over.', 'Practise each group as a block "shape" first, then play it as a quick run. First endings left out.']),
    ('burg05', 6, 'Innocence', 'J. F. Burgmüller (1851), 25 Études Op. 100 No. 5', 'F', 96, {'drop': [8]}, 'Mutopia', None,
     ['Graceful sixteenth-note turns in 3/4: lean on beat 1, keep beats 2 and 3 light.', 'First ending left out — the piece plays straight through.']),
    ('prayer', 6, 'Morning Prayer', 'P. I. Tchaikovsky (1878), Album for the Young Op. 39 No. 1', 'G', 66, {}, 'Mutopia', None,
     ['A quiet chorale: four voices like a choir. Hold every note its full value and connect the chords.', 'Practise the top voice alone, then top + bass, then everything.']),
    ('clem1', 6, 'Sonatina in C, 1st movement', 'M. Clementi (1797), Op. 36 No. 1', 'C', 116, {'staffs': [0, 1]}, 'Mutopia', None,
     ['Classical sonata form: a bright first theme, a second theme in G major, then the opening comes back.', 'Scales and broken chords everywhere — your Scale Climb work pays off here.']),
    ('loss', 7, 'First Loss', 'R. Schumann (1848), Album for the Young Op. 68 No. 16', 'Em', 76, {}, 'Mutopia', None,
     ['A sad song in E minor — the melody passes between the hands.', 'Starts with a pickup eighth note.']),
    ('wooden', 7, 'March of the Wooden Soldiers', 'P. I. Tchaikovsky (1878), Album for the Young Op. 39 No. 5', 'D', 104, {}, 'Mutopia', None,
     ['Crisp dotted rhythms and staccato chords, like toy soldiers marching.', 'Keep the tempo steady — practise with the metronome on.']),
    ('inv1', 7, 'Invention No. 1 in C', 'J. S. Bach (1723), BWV 772', 'C', 66, {}, 'Mutopia', None,
     ['Two equal voices: the right hand states the short motif, the left hand imitates it one half-bar later.', 'Practise hands separately until each line sings on its own.']),
    ('chop4', 7, 'Prelude in E minor', 'F. Chopin (1839), Op. 28 No. 4', 'Em', 52, {}, 'Mutopia', None,
     ['Left-hand chords change by one note at a time (half steps): watch which finger moves.', 'Right hand: a long, simple melody. Use the pedal gently; change it with each chord.']),
]

AUTHORS = {}


def main():
    out, expected, problems = [], {}, []
    for name, w, title, by, K, tempo, meta, _, _, tips in PIECES:
        dump = str(HERE / 'work' / name / (name + '.dump'))
        m = dict(meta); m['K'] = K
        try:
            p, exp = convert(dump, m)
        except Exception as e:
            problems.append((name, repr(e))); continue
        lyf = next((HERE / 'work' / name).glob('*.ly'))
        src = lyf.read_text(errors='replace')
        import re
        lic = re.search(r'license\s*=\s*"([^"]+)"', src) or re.search(r'copyright\s*=\s*"([^"]+)"', src)
        mt = re.search(r'maintainer\s*=\s*"([^"]+)"', src)
        lic = lic.group(1) if lic else 'Public Domain'
        piece = {'id': 'lib-' + name, 'w': w, 'title': title, 'by': by, 'tempo': tempo, 'tips': tips,
                 'src': f'Mutopia Project edition' + (f' typeset by {mt.group(1)}' if mt else '') + f' ({lic})',
                 **p}
        if 'Q' in meta: piece['Q'] = meta['Q']
        out.append(piece)
        expected['lib-' + name] = exp
    (HERE / 'library-data.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    (HERE / 'library-expected.json').write_text(json.dumps(expected))
    print(len(out), 'pieces;', 'problems:', problems)


if __name__ == '__main__':
    main()


def write_js():
    import json, pathlib
    data = json.loads((HERE / 'library-data.json').read_text())
    head = ('/* Tonleiter repertoire, part 2: pieces converted from Mutopia Project engravings (https://www.mutopiaproject.org).\n'
            '   The compositions are public domain. Each piece names its edition, typesetter and licence in "src".\n'
            '   Note data converted from CC BY-SA editions is shared under the same licence (CC BY-SA 4.0), with credit to the typesetters.\n'
            '   Generated by app-src/tools/mutopia/build_library.py — do not edit by hand. */\n')
    js = head + '(function (G) { const T = G.Tonleiter = G.Tonleiter || {}; T.LIBDATA = ' + json.dumps(data, ensure_ascii=False, indent=0) + '; })(typeof window !== "undefined" ? window : globalThis);\n'
    (APP / 'src' / 'library-data.js').write_text(js)
    (APP / 'test' / 'library-expected.js').write_text('window.EXP = ' + (HERE / 'library-expected.json').read_text() + ';\n')
    print('wrote library-data.js', len(js))


if __name__ == '__main__':
    write_js()
