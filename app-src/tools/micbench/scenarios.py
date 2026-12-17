"""Practice scenarios: each step = notes struck together (midi list), played in order.
dur in 16ths; t computed from a 16th length. 'wrong' steps contain a deliberate wrong note."""
E5, Ds5, B4, D5, C5, A4, C4, E4, Gs4, A2, E3, A3, E2, Gs3 = 76, 75, 71, 74, 72, 69, 60, 64, 68, 45, 52, 57, 40, 56

def elise_theme():
    # (notes, start in 16ths, length in 16ths); pedal groups by harmony
    S = []
    t = 0
    def add(notes, ln=1): nonlocal t; S.append((notes, t, ln)); t += 1
    def bar1(): [add([n]) for n in (E5, Ds5, E5, B4, D5, C5)]
    add([E5]); add([Ds5])
    bar1()
    add([A4, A2], 2); add([E3]); add([A3]); add([C4]); add([E4]); add([A4])
    add([B4, E2], 2); add([E3]); add([Gs3]); add([E4]); add([Gs4]); add([B4])
    add([C5, A2], 2); add([E3]); add([A3]); add([E4]); add([E5]); add([Ds5])
    bar1()
    add([A4, A2], 2); add([E3]); add([A3]); add([C4]); add([E4]); add([A4])
    add([B4, E2], 2); add([E3]); add([Gs3]); add([E4]); add([C5]); add([B4])
    add([A4, A2], 3); add([E3]); add([A3], 3)
    return S

def seq(notes, ln=4):
    return [([n] if isinstance(n, int) else list(n), i * ln, ln) for i, n in enumerate(notes)]

SCEN = {
  'elise_theme': dict(steps=elise_theme(), six=0.30, pedal=True),
  'elise_fast': dict(steps=elise_theme(), six=0.20, pedal=True),
  'scale_rh': dict(steps=seq([60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60], 1), six=0.6),
  'scale_lh': dict(steps=seq([48, 50, 52, 53, 55, 57, 59, 60, 59, 57, 55, 53, 52, 50, 48], 1), six=0.6),
  'bass_low': dict(steps=seq([45, 40, 45, 43, 41, 40, 38, 36, 40, 45], 1), six=0.8),
  'ode_rh': dict(steps=seq([64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62], 1), six=0.55),
  'chords': dict(steps=seq([(48, 60, 64, 67), (53, 65, 69, 72), (55, 67, 71, 74), (48, 60, 64, 67), (57, 60, 64, 69), (52, 59, 64, 67)], 1), six=1.4),
  'alberti': dict(steps=[([72, 48], 0, 2)] + seq([55, 52, 55], 1)[0:0] + [([55], 1, 1), ([52], 2, 1), ([55], 3, 1), ([74, 47], 4, 2), ([55], 5, 1), ([50], 6, 1), ([55], 7, 1), ([76, 48], 8, 2), ([55], 9, 1), ([52], 10, 1), ([55], 11, 1), ([72], 12, 4)], six=0.35, pedal=False),
}
# deliberate wrong notes: (scenario, step index, played instead)
WRONG = {'ode_wrong': ('ode_rh', {3: 66, 7: 63, 11: 71}), 'scale_wrong': ('scale_rh', {2: 65, 5: 68})}

# held-out pieces (not used while tuning)
HOLD = {
  'twinkle_hands': dict(steps=seq([(60, 48, 52, 55), 60, (67, 48, 52, 55), 67, (69, 53, 57, 60), 69, (67, 48, 52, 55), 65, (65, 50, 53, 57), 64, 64, (62, 43, 47, 50), 62, (60, 48, 52, 55)], 1), six=0.5, pedal=False),
  'arpeggio': dict(steps=seq([48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 79, 76, 72, 67, 64, 60, 55, 52, 48], 1), six=0.25, pedal=True),
  'repeated': dict(steps=seq([64, 64, 64, 64, 65, 65, 65, 64, 62, 62, 62, 60], 1), six=0.35, pedal=False),
  'minuet_g': dict(steps=seq([(74, 43, 47, 50), 67, 69, 71, 72, (74, 48), (67, 47), (67, 45), (76, 48), 72, 74, 76, 78, (79, 47), (67, 45), (67, 43)], 1), six=0.45, pedal=False),
}
