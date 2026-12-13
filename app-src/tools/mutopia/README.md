# Converting Mutopia engravings into Tonleiter pieces

1. `pip install lilypond` (LilyPond binaries) and get the Mutopia sources listed in `sources.txt`
   (`git clone --filter=blob:none --sparse https://github.com/MutopiaProject/MutopiaProject mutopia`, then `git sparse-checkout set` the folders).
2. `python3 rundump.py <file.ly> <name>` engraves the score with `dump.ly`, a small LilyPond engraver that writes every printed note
   (bar, beat, staff, voice, spelled pitch, duration, tie, fingering, articulations, dynamics) to `work/<name>/<name>.dump`.
3. `python3 build_library.py` turns the dumps into ABC voices per hand (`convert.py`: tie merging, voice layers, spelling,
   pickups, dropped first endings) and writes `src/library-data.js` plus `test/library-expected.js`.
4. `python3 ../../test/library-check.py` renders every piece with abcjs and compares each played note (time, pitch, hand)
   with the engraved edition. All converted pieces match note for note.
