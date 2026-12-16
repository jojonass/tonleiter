"""Independent reference: (onset in whole notes, midi, hand) for each test file."""
import sys, json, mido, music21 as m21
from fractions import Fraction as F

def ref_midi(path):
    mf = mido.MidiFile(path); tpq = mf.ticks_per_beat; groups = []
    for tr in mf.tracks:
        t = 0; on = {}; notes = []
        for msg in tr:
            t += msg.time
            if msg.type == 'note_on' and msg.velocity > 0: on.setdefault((msg.channel, msg.note), []).append(t)
            elif msg.type in ('note_off', 'note_on') and on.get((msg.channel, msg.note)):
                s = on[(msg.channel, msg.note)].pop(0); notes.append((F(s, tpq * 4), msg.note))
        if notes: groups.append(notes)
    mean = [sum(n[1] for n in g) / len(g) for g in groups]; top = mean.index(max(mean))
    out = []
    for gi, g in enumerate(groups):
        for s, p in g: out.append((s, p, ('R' if p >= 60 else 'L') if len(groups) == 1 else ('R' if gi == top else 'L')))
    return out

def ref_xml(path):
    sc = m21.converter.parse(path)
    out = []
    parts = list(sc.parts)
    for pi, part in enumerate(parts):
        hand = 'R' if pi == 0 else 'L'
        # skip first endings that are directly followed by a second ending
        skip = set()
        brs = sorted(part.getElementsByClass('RepeatBracket') if hasattr(part,'getElementsByClass') else [], key=lambda b: b.getFirst().number)
        brs = list(part.recurse().getElementsByClass(m21.spanner.RepeatBracket))
        brs.sort(key=lambda b: b.getFirst().number)
        for i, b in enumerate(brs):
            if str(b.number).strip() == '1' and i + 1 < len(brs) and '2' in str(brs[i + 1].number) and brs[i + 1].getFirst().number == b.getLast().number + 1:
                for m in b.getSpannedElements(): skip.add(m.number)
        shift = F(0); t = F(0)
        measures = list(part.getElementsByClass('Measure'))
        for m in measures:
            if m.number in skip: shift += F(m.duration.quarterLength).limit_denominator(1000); continue
            for n in m.recurse().notes:
                if n.duration.isGrace: continue
                if n.tie is not None and n.tie.type in ('stop', 'continue'): continue
                off = F(n.getOffsetInHierarchy(part)).limit_denominator(1000) - shift
                for p in (n.pitches if n.isChord else [n.pitch]):
                    out.append((off / 4, p.midi, hand))
    return out

if __name__ == '__main__':
    path = sys.argv[1]
    r = ref_midi(path) if path.endswith(('.mid', '.midi')) else ref_xml(path)
    print(json.dumps([[float(s), p, h] for s, p, h in r]))
