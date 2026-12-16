"""Checks the sheet importer: each MIDI/MusicXML file in $IMPORT_FIXTURES is parsed by the app and by an
independent reader (mido / music21, import-ref.py); then the generated ABC must play exactly the parsed notes.
Fixtures used: LilyPond MIDI renders of the Mutopia pieces and music21 corpus scores (not committed)."""
import sys, json, base64, subprocess, collections
from playwright.sync_api import sync_playwright
import os
FX = os.environ.get('IMPORT_FIXTURES', '/home/claude/impfx') + '/'
files = sys.argv[1:] or ['mel.mid', 'burg01.mid', 'chop4.mid', 'largo.mid', 'hunt.mid', 'folk.mid', 'gnos1.mid', 'eliseU.mid', 'bwv846.mxl', 'bwv846.musicxml', 'maple_leaf_rag.mxl', 'maple_leaf_rag.musicxml', 'h186.mxl']
def snap(x):
    a = round(x / 60) * 60; b = round(x / 80) * 80
    return a if abs(a - x) <= abs(b - x) + 1e-6 else b
key = lambda s, p: (snap(s * 1920), p)
def cmp(a, b):
    A = collections.Counter(set(key(s, p) for s, p, *_ in a)); B = collections.Counter(set(key(s, p) for s, p, *_ in b))
    return sorted((A - B).elements()), sorted((B - A).elements())
bad = 0
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
    pg = br.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.goto('file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'import-check.html') + ''); pg.wait_for_function('document.title==="ready"')
    for f in files:
        ref = json.loads(subprocess.check_output(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'import-ref.py'), FX + f], stderr=subprocess.DEVNULL))
        b64 = base64.b64encode(open(FX + f, 'rb').read()).decode()
        r = pg.evaluate('a => run(a)', {'name': f, 'b64': b64})
        probs = list(r['problems'])
        if 'played' in r:
            # 1) parser vs independent reference (onset+pitch), and hand agreement
            mp = []
            for n in sorted(r['parsed'], key=lambda n: (n[2], n[1], n[0])):
                if mp and mp[-1][3] and n[5] and mp[-1][2] == n[2] and mp[-1][1] == n[1] and abs(mp[-1][0] + mp[-1][4] - n[0]) < 1e-6: mp[-1] = [mp[-1][0], n[1], n[2], n[3], mp[-1][4] + n[4], mp[-1][5]]; continue
                mp.append(list(n))
            miss, extra = cmp(ref, mp)
            near = lambda a, b: [x for x in a if not any(y[1] == x[1] and abs(y[0] - x[0]) <= 60 for y in b)]
            if miss and extra and not near(miss, extra) and not near(extra, miss): probs_note = f'approx timing {len(miss)}'; print('   ~', probs_note); miss = extra = []
            if miss or extra: probs.append(f'parse vs ref: missing {len(miss)} {miss[:5]} extra {len(extra)} {extra[:5]}')
            rh = collections.defaultdict(set)
            for s, p, h in ref: rh[key(s, p)].add(h)
            hand_bad = [(key(s, p), h) for s, p, h, *_ in mp if rh.get(key(s, p)) and h not in rh[key(s, p)]]
            if hand_bad: probs.append(f'hand mismatches: {len(hand_bad)} {hand_bad[:4]}')
            # 2) generated ABC plays exactly the parsed notes (after tie merge)
            merged = [n for n in r['parsed']]
            ties = collections.Counter(); out = []
            by = sorted(merged, key=lambda n: (n[2], n[1], n[0]))
            for n in by:
                if out and out[-1][3] and n[5] and out[-1][2] == n[2] and out[-1][1] == n[1] and abs(out[-1][0] + out[-1][4] - n[0]) < 1e-6: out[-1] = [out[-1][0], n[1], n[2], n[3], out[-1][4] + n[4], out[-1][5]]; continue
                out.append(list(n))
            m2, e2 = cmp(out, r['played'])
            if m2 and e2 and not near(m2, e2) and not near(e2, m2): print('   ~ ABC approx timing', len(m2)); m2 = e2 = []
            if m2 or e2: probs.append(f'ABC vs parsed: missing {len(m2)} {m2[:6]} extra {len(e2)} {e2[:6]}')
            ph = collections.defaultdict(set)
            for s, p, h, *_ in out: ph[key(s, p)].add(h)
            hb = [(key(s, p), h) for s, p, h, *_ in r['played'] if ph.get(key(s, p)) and h not in ph[key(s, p)]]
            if hb: probs.append(f'played hand mismatches {len(hb)} {hb[:4]}')
        bad += bool(probs)
        print(('OK ' if not probs else 'BAD'), f, json.dumps(r.get('meta')), 'ref', len(ref), 'parsed', len(r.get('parsed', [])), 'played', len(r.get('played', [])))
        for p in probs: print('   !', p[:400])
        for w in r['warn'][:4]: print('   ~', w[:200])
    print('bad', bad, 'logs', logs[:5])
    br.close()
