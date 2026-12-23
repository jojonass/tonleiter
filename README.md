# Tonleiter — a piano tower

**Learn piano from your first five-finger position to intermediate (≈ RCM Level 6–7 / ABRSM Grade 4–5).**
Tonleiter listens to you play — through the microphone on an acoustic piano or USB-MIDI on a digital one — waits for the right notes, highlights the score as you go, and turns practice into a climb.

**▶ Open the app: https://jojonass.github.io/tonleiter/** — then click **Install app** (Chrome / Edge) to get a desktop app that works offline.
No install? Download [`Tonleiter-offline.html`](Tonleiter-offline.html) and open it in Chrome or Edge.

![Scale Climb](docs/climb.gif)

## What's inside

- **The tower — 48 floors in 7 wings**, mapped to RCM / ABRSM levels. Each floor = one music-theory idea + one piece. Bosses at the end of every wing. **The goal: the complete Für Elise** — the last wing learns it section by section (theme, A, B, C) and the final boss is the whole piece, Beethoven's own notes from the Mutopia edition, checked note for note.
- **Learn → Check → Breakdown → Practice** on every floor:
  - plain-English theory with a tappable keyboard, then a 5-question check (answer note questions by *playing* them);
  - an automatic breakdown for every piece: the tempo you need (first practice, ★★, goal), sections of 2–4 bars with their own start tempo, which finger goes on which key and every hand move, the hardest bars, symbols and a day-by-day plan. Each section is ticked off step by step: right hand, left hand, together, then in time (3 clean runs raise the tempo);
  - **Listen**, **Wait mode** (the score waits for the right notes) and **Play-along** (timed, scored, tells you if you rush or drag).
- **Skip what you know** — open any floor, skip one floor or jump straight to a higher one, and undo it if it was too much.
- **Stop music** — a stop button in the header (or Esc) silences everything at once.
- **Scale Climb** — a game for technique: pentascales in all keys, major & minor scales (1–2 octaves, hands separate or together), arpeggios, triad inversions, I–IV–V7–I and the chromatic scale, all with correct fingering. Climb at your own speed or against a metronome that speeds up as you get cleaner. Combos, hearts, bronze/silver/gold medals, a circle-of-fifths medal wheel, badges and a daily key.
- **Pieces — 25 more pieces, a music room for every wing.** Optional repertoire next to the tower: Bach, Schumann (Album for the Young), Burgmüller, Tchaikovsky, Clementi, Chopin, plus simple arrangements of folk songs and carols. Every piece gets the same breakdown, wait mode and play-along. 16 of them are the composers' own notes, converted from [Mutopia Project](https://www.mutopiaproject.org) engravings and checked note for note against the edition.
- **Staff Runner** — a sight-reading arcade: notes glide along the staff toward a gate and you play each one before it arrives. Ten levels (treble, bass, ledger lines, grand staff, key signatures, accidentals) plus a level built from *your* weakest notes.
- **Stats** — practice minutes per day, accuracy trend, the notes that trip you up (on a keyboard heat-strip), Scale Climb medals per key, tower progress and recent activity.
- **Drills** — Note Rush (sight-reading), Interval Ear, Chord Builder, Rhythm Tap.
- **Import a sheet you own** — on the Pieces page, load a MIDI (.mid) or MusicXML (.musicxml / .xml / .mxl) file, for example the one Musicnotes or MuseScore gives you with a score you bought. It becomes a private floor with the breakdown, wait mode and play-along. The file is read in the browser and saved only on your device — nothing is uploaded. Pasting ABC notation (or a floor pack from the sheet-music-breakdown skill) still works in Settings.
- XP, levels, streaks, a 15-minute daily plan and spaced review of cleared floors.

| | |
|---|---|
| ![Tower](docs/tower.png) | ![Practice](docs/practice.png) |
| ![Breakdown](docs/breakdown.png) | ![Scale Climb](docs/climb-page.png) |
| ![Pieces](docs/pieces.png) | ![A piece in wait mode](docs/piece-practice.png) |
| ![Staff Runner](docs/runner.png) | ![Stats (example data)](docs/stats.png) |

## How the listening works

Version 2 of the listener (Dec 2026) was rebuilt for a real acoustic piano heard through a laptop microphone:
- The microphone is read sample by sample (AudioWorklet). After each attack, the sound *after* it is compared with the sound just *before* it, over windows of the same length, so notes that were already ringing (pedal, repeated notes, room echo) cancel out.
- The app knows which notes should come next and tests them directly: enough of each note's partials must be new, sit on real peaks and be in tune. The lowest partial may be missing, because laptop microphones lose the bass, so higher partials count too.
- A second check without attack detection catches soft notes; short windows for high notes keep it fast.
- It learns the piano's tuning as you play (out-of-tune pianos up to ±45 cents).
- A wrong note is only marked when it is clearly there, not an overtone, a side-peak or a note still ringing.
- Measured on real piano recordings (Salamander, FluidR3, MusyngKite) through a simulated laptop mic, with room reverb, noise, quiet playing and out-of-tune pianos, on pieces and setups not used for tuning: 95% of wait-mode steps heard (v1: 80%), 0 false "wrong" marks (v1: 54), median delay 55 ms (v1: 95 ms). Test bench: `app-src/tools/micbench/`.
- In wait mode, if a note isn't heard after 3 seconds a **Skip** button appears (or press →). Settings → Microphone check runs a 1-minute check and can record a test clip.
- MIDI input is exact. The sustain pedal isn't detected.

## The pieces

All pieces are public domain (traditional tunes; Bach, Beethoven, Petzold, Pachelbel, Satie, Schumann, Burgmüller, Tchaikovsky, Clementi, Chopin, Grieg, Dvořák) or original études. Simplified arrangements are marked "arr.".

The "Original score" pieces in the music rooms were converted from Mutopia Project engravings with `app-src/tools/mutopia` (LilyPond engraves each score and a small engraver dumps every printed note; a converter writes ABC per hand; a test renders every piece and compares each note's time, pitch and hand with the edition). Each piece names its edition, typesetter and licence. The converted note data in `app-src/src/library-data.js` is shared under CC BY-SA 4.0 where the edition is CC BY-SA.

## Build from source

```
cd app-src
npm install          # abcjs
python3 build.py     # → dist/tonleiter.html (single file) and site/ (installable web app)
node test/detect.test.js   # listening-engine tests on synthetic piano audio
python3 test/library-check.py   # every repertoire piece renders and matches its source edition note for note
node test/quiz-check.js         # every quiz question is answerable from the Learn tabs so far
python3 test/learn-check.py     # every Learn tab shows its labelled staffs
python3 test/e2e-new.py         # pieces, Staff Runner and Stats, driven end to end
```

To publish a change: run `app-src/publish.sh` (builds and copies the site and `Tonleiter-offline.html` to the repo root), commit and push to `main`.
The **Publish site** workflow copies `main` to the `gh-pages` branch, and GitHub Pages serves it at https://jojonass.github.io/tonleiter/.
Installed copies pick up the new version the next time they're opened online.

## Credits

- Sheet music rendering: [abcjs](https://github.com/paulrosen/abcjs) (MIT, see `THIRD_PARTY_abcjs_LICENSE.md`).
- Repertoire engravings: the [Mutopia Project](https://www.mutopiaproject.org) volunteers — Allen Garvin, Philippe Hézaine, Bas Wassink, David McNamara, Rem Zolotykh, Brian D. Rude, jeff covey, Magnus Lewis-Smith and one anonymous typesetter (CC0 / CC BY-SA; see each piece).
- Practice method: Duke, Simmons & Cash (2009) on accuracy in practice; Chang, *Fundamentals of Piano Practice*; Carter & Grahn (2016) on interleaving.

MIT licensed (code). Converted note data from CC BY-SA editions: CC BY-SA 4.0.
