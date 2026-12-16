"""Convert a LilyPond note dump (from dump.ly) into a Tonleiter piece (ABC voices per hand)
plus the expected note list used to verify the ABC against the engraved edition."""
import collections, json, math
from fractions import Fraction as F

LET = 'CDEFGAB'
SEMI = [0, 2, 4, 5, 7, 9, 11]
KEYS = {'C': 0, 'G': 1, 'D': 2, 'A': 3, 'E': 4, 'B': 5, 'F#': 6, 'C#': 7, 'F': -1, 'Bb': -2, 'Eb': -3, 'Ab': -4, 'Db': -5, 'Gb': -6, 'Cb': -7,
        'Am': 0, 'Em': 1, 'Bm': 2, 'F#m': 3, 'C#m': 4, 'G#m': 5, 'D#m': 6, 'Dm': -1, 'Gm': -2, 'Cm': -3, 'Fm': -4, 'Bbm': -5, 'Ebm': -6}
DYN = {'p', 'pp', 'ppp', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz', 'sf'}
DYNMAP = {'sf': 'sfz'}
ART = {'staccato': '.', 'accent': '!>!', 'tenuto': '!tenuto!', 'fermata': '!fermata!', 'marcato': '!>!', 'staccatissimo': '.'}


def key_alts(K):
    n = KEYS[K]
    alts = {}
    if n > 0:
        for L in 'FCGDAEB'[:n]: alts[L] = 1
    elif n < 0:
        for L in 'BEADGCF'[:-n]: alts[L] = -1
    return alts


def load(path):
    notes, dyn = [], []
    for line in open(path):
        r = line.split()
        if not r: continue
        if r[0] == 'D':
            dyn.append((F(r[1]), int(r[2]), r[3])); continue
        if r[0] != 'N': continue
        _, bar, mpos, m, staff, voice, n, alt, octv, dur, tie, fing, clef, ts, marks = r
        alt = F(alt) * 2  # semitones
        n, octv = int(n), int(octv)
        notes.append(dict(bar=int(bar), mpos=F(mpos), m=F(m), staff=int(staff), voice=int(voice), n=n, alt=int(alt), oct=octv,
                          midi=60 + 12 * octv + SEMI[n] + int(alt), dur=F(dur), tie=tie == '1',
                          fing=None if fing == '-' else int(fing.split(',')[0]), clef=clef, ts=ts,
                          marks=[] if marks == '-' else marks.split(',')))
    return notes, dyn


def convert(path, meta):
    notes, dyn = load(path)
    staffs = meta.get('staffs')
    if staffs is not None:
        notes = [x for x in notes if x['staff'] in staffs]
    if meta.get('grid'):  # ignore LilyPond's bar numbers: fixed pickup + equal bars (used for unfolded repeats)
        pk, bl = meta['grid']
        for x in notes:
            b = max(1, int((x['m'] - pk) // bl) + 1) if x['m'] >= pk else 1
            x['bar'] = b; x['mpos'] = x['m'] - (pk + (b - 1) * bl); x['ts'] = meta['M']
    if meta.get('keep'):
        keep = sorted(set(meta['keep']))
        meta = dict(meta, bars=(keep[0], keep[-1]), drop=[b for b in range(keep[0], keep[-1] + 1) if b not in keep])
    b0, b1 = meta.get('bars', (min(x['bar'] for x in notes), max(x['bar'] for x in notes)))
    # bar starts and lengths
    starts, tsig = {}, {}
    for x in notes:
        starts.setdefault(x['bar'], x['m'] - x['mpos'])
        tsig.setdefault(x['bar'], x['ts'])
    blen = lambda b: F(*map(int, tsig.get(b, tsig[min(tsig)]).split('/')))
    for b in range(min(starts), b1 + 2):
        if b not in starts and b - 1 in starts:
            starts[b] = starts[b - 1] + blen(b - 1)
        tsig.setdefault(b, tsig.get(b - 1))
    notes = [x for x in notes if b0 <= x['bar'] <= b1]
    drop = set(meta.get('drop', []))
    ivs = []  # (bar, abs_start, abs_end)
    first_m = min(x['m'] for x in notes if x['bar'] == b0)
    if first_m < starts[b0]:
        ivs.append((b0 - 0.5, first_m, starts[b0]))
    for b in range(b0, b1 + 1):
        ivs.append((b, starts[b], starts[b] + blen(b)))
    notes = [x for x in notes if x['bar'] not in drop]
    kept = [iv for iv in ivs if iv[0] not in drop]
    origin = kept[0][1]
    def shift(t):
        d = sum(e - s for (b, s, e) in ivs if b in drop and s < t)
        return t - origin - d
    for x in notes: x['m'] = shift(x['m'])
    bars = [(shift(s), shift(s) + (e - s)) for (b, s, e) in kept]
    tsset = {tsig[b] for b in range(b0, b1 + 1)}
    assert len(tsset) == 1, 'time signature changes ' + str(tsset)
    M = tsset.pop()
    # hands
    mean = collections.defaultdict(list)
    for x in notes: mean[x['staff']].append(x['midi'])
    order = sorted(mean, key=lambda s: -sum(mean[s]) / len(mean[s]))
    hand_of = meta.get('hands') or {order[0]: 'R', **({order[1]: 'L'} if len(order) > 1 else {})}
    # merge ties
    notes.sort(key=lambda x: (x['staff'], x['midi'], x['m']))
    merged = []
    for x in notes:
        prev = merged[-1] if merged else None
        if prev and prev['tie'] and prev['staff'] == x['staff'] and prev['midi'] == x['midi'] and prev['m'] + prev['dur'] == x['m']:
            prev['dur'] += x['dur']; prev['tie'] = x['tie']
            prev['marks'] = [mk for mk in prev['marks'] if mk != 'slur)'] + [mk for mk in x['marks'] if mk == 'slur)']
            continue
        merged.append(dict(x))
    for x in merged: x['tie'] = False
    notes = merged
    expected = sorted({(float(x['m']), x['midi'], hand_of[x['staff']]) for x in notes})
    K = meta['K']
    kalt = key_alts(K)
    # smallest unit
    allfr = [x['dur'] for x in notes] + [x['m'] for x in notes] + [a for a, b in bars] + [b for a, b in bars]
    trip = any(fr.denominator % 3 == 0 for fr in allfr)
    den = max((fr.denominator for fr in allfr if fr.denominator % 3), default=8)
    den = max(den, 8)
    unit = F(1, den)
    voices = []
    dmap = collections.defaultdict(list)
    for m, st, t in dyn:
        if t not in DYN or not any(s <= m < e for (bb, s, e) in kept): continue
        d = DYNMAP.get(t, t)
        if d not in dmap[shift(m)]: dmap[shift(m)].append(d)
    for hand in ['R', 'L']:
        hn = [x for x in notes if hand_of.get(x['staff']) == hand]
        if not hn: continue
        groups = collections.OrderedDict()
        for x in sorted(hn, key=lambda x: (x['m'], -x['midi'])):
            groups.setdefault((x['m'], x['dur']), []).append(x)
        glist = sorted(groups.values(), key=lambda g: (g[0]['m'], -max(n['midi'] for n in g)))
        layers = []  # each: {'end':, 'ev': [], 'voice':}
        for g in glist:
            on, du = g[0]['m'], g[0]['dur']
            free = [L for L in layers if L['end'] <= on]
            pick = None
            for L in free:
                if L['voice'] == g[0]['voice']: pick = L; break
            if pick is None and free: pick = free[0]
            if pick is None:
                pick = {'end': F(0), 'ev': [], 'voice': g[0]['voice']}; layers.append(pick)
            pick['ev'].append(g); pick['end'] = on + du; pick['voice'] = g[0]['voice']
        clefs = collections.Counter(x['clef'] for x in hn)
        clef = meta.get('clef', {}).get(hand) or ('bass' if clefs.most_common(1)[0][0] == 'clefs.F' else 'treble')
        sounding = [[(g[0]['m'], g[0]['m'] + g[0]['dur']) for g in L['ev']] for L in layers]
        for li, L in enumerate(layers):
            others = [iv for j, s in enumerate(sounding) if j != li for iv in s]
            text = render_layer(L['ev'], bars, unit, kalt, li, others, dmap if hand == 'R' and li == 0 else {})
            v = {'h': hand, 'clef': clef, 'm': text}
            if li > 0: v['staffWith'] = 1; v['stem'] = 'down'
            elif len(layers) > 1: v['stem'] = 'up'
            voices.append(v)
    L = '1/%d' % den
    return {'M': M, 'L': L, 'K': K, 'voices': voices}, expected


LEGAL = None


def legal_lengths(maxu):
    out = set()
    k = 1
    while k <= maxu * 2:
        out.add(F(k)); out.add(F(k) * F(3, 2)); k *= 2
    return sorted(x for x in out if x.denominator == 1 and x <= maxu)


def split_len(u, legal):
    parts = []
    while u > 0:
        best = max(x for x in legal if x <= u)
        parts.append(best); u -= best
    return parts


def fmt_len(u):
    u = F(u)
    if u == 1: return ''
    if u.denominator == 1: return str(u.numerator)
    if u.numerator == 1: return '/' + (str(u.denominator) if u.denominator != 2 else '')
    return '%d/%d' % (u.numerator, u.denominator)


def pitch_tok(n, alt, octv, state, kalt, letter_key):
    L = LET[n]
    key = (L, octv)
    cur = state.get(key, kalt.get(L, 0))
    acc = ''
    if alt != cur:
        acc = {2: '^^', 1: '^', 0: '=', -1: '_', -2: '__'}[alt]
        state[key] = alt
    if octv >= 1:
        s = L.lower() + "'" * (octv - 1)
    else:
        s = L + ',' * (-octv)
    return acc + s


def render_layer(events, bars, unit, kalt, li, others, dmap):
    """events: list of groups (chords). Returns ABC text for this layer across all bars."""
    out = []
    ev = sorted(events, key=lambda g: g[0]['m'])
    ei = 0
    open_slur = 0
    for bi, (bs, be) in enumerate(bars):
        state = {}
        t = bs
        toks = []
        barlen_u = (be - bs) / unit
        legal = legal_lengths(int(max(barlen_u, 1)) if barlen_u.denominator == 1 else 64)
        # collect segments in this bar: (start, end, group or None, cont_from_prev)
        segs = []
        while ei < len(ev) and ev[ei][0]['m'] < be:
            g = ev[ei]
            gs, ge = g[0]['m'], g[0]['m'] + g[0]['dur']
            if gs > t: segs.append((t, gs, None, False))
            segs.append((max(gs, bs), min(ge, be), g, gs < bs))
            t = min(ge, be)
            if ge > be:
                break  # continues into next bar
            ei += 1
        if t < be: segs.append((t, be, None, False))
        # handle a group continuing into the next bar: keep ei pointing at it, but mark start trimmed next time
        # group tuples
        i = 0
        while i < len(segs):
            s, e, g, cont = segs[i]
            u = (e - s) / unit
            if g is None:
                rest = 'z' if li == 0 and not any(a < e and b > s for a, b in others) else 'x'
                if u.denominator != 1:
                    # triplet rest: handled with tuplet grouping below
                    toks.append(('T', rest, u, None))
                else:
                    for p in split_len(u, legal): toks.append(('R', rest + fmt_len(p), p, None))
                i += 1; continue
            g_end = g[0]['m'] + g[0]['dur']
            tie_out = g_end > e
            chord = sorted({x['midi']: x for x in g}.values(), key=lambda x: x['midi'])
            pts = [pitch_tok(x['n'], x['alt'], x['oct'], state, kalt, None) for x in chord]
            pre = ''
            if not cont:
                x0 = chord[-1]
                for d in dmap.get(g[0]['m'], []): pre += '!%s!' % d
                if len(chord) == 1 and x0['fing']: pre += '!%d!' % x0['fing']
                for mk in sorted({mk for x in chord for mk in x['marks']}):
                    if mk in ART: pre += ART[mk]
            slur_open = (not cont) and any('slur(' in x['marks'] for x in chord)
            slur_close = (not tie_out) and any('slur)' in x['marks'] for x in chord)
            if u.denominator != 1:
                toks.append(('T', (pre, pts), u, (slur_open, slur_close, tie_out)))
                i += 1; continue
            parts = split_len(u, legal)
            for pi, p in enumerate(parts):
                last = pi == len(parts) - 1
                tie = (not last) or tie_out
                body = (pts[0] + fmt_len(p) + ('-' if tie else '')) if len(pts) == 1 else '[' + ''.join(q + ('-' if tie else '') for q in pts) + ']' + fmt_len(p)
                tok = (pre if pi == 0 else '') + body
                so = slur_open and pi == 0
                sc = slur_close and last
                toks.append(('N', tok, p, (so, sc)))
            i += 1
        # emit with tuplets and slurs
        txt, k = [], 0
        while k < len(toks):
            kind = toks[k][0]
            if kind == 'T':
                grp = []
                tot = F(0)
                while k < len(toks) and toks[k][0] == 'T':
                    grp.append(toks[k]); tot += toks[k][2]; k += 1
                    if tot.denominator == 1:
                        break
                assert all((t2[2] * 3 / 2).denominator == 1 for t2 in grp), ('odd tuplet', [t2[2] for t2 in grp])
                parts = ['(3:2:%d' % len(grp)]
                for t2 in grp:
                    w = t2[2] * 3 / 2
                    if isinstance(t2[1], str):
                        parts.append(t2[1] + fmt_len(w))
                    else:
                        pre, pts = t2[1]
                        so, sc, tie_out = t2[3]
                        body = (pts[0] + fmt_len(w) + ('-' if tie_out else '')) if len(pts) == 1 else '[' + ''.join(q + ('-' if tie_out else '') for q in pts) + ']' + fmt_len(w)
                        s = ('(' if so else '') + pre + body + (')' if sc else '')
                        if so: open_slur += 1
                        if sc:
                            if open_slur: open_slur -= 1
                            else: s = s[:-1]
                        parts.append(s)
                txt.append(' '.join(parts))
                continue
            _, tok, p, sl = toks[k]
            if kind == 'N':
                so, sc = sl
                if so:
                    if open_slur: so = False
                    else: open_slur += 1; tok = '(' + tok
                if sc and open_slur:
                    open_slur -= 1; tok = tok + ')'
            txt.append(tok)
            k += 1
        out.append(' '.join(txt))
    s = ' | '.join(out) + ' |]'
    if open_slur:
        s = s.replace('(', '', 0)
    return s
