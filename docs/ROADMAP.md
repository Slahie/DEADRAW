# Dead Draw roadmap

Where the work stands against the owner's brief (`docs/MASTER_BUILD_PROMPT.md`). The eight phases and their order
are the owner's own (§32). One phase at a time, and the game stays playable after each. `§` numbers point at the
brief. Tick items only when they are built **and** tested; say how they were tested.

**Now:** Phase 1 is built and passes its automated playtest. It has not yet been played by a person: the owner's
hands-on playtest is the last step before calling it done. Phase 2 is next.

## Phase 1: Core prototype

*Responsive drawing, genuine recognition, verified vocabulary, timer, validation, success/failure and reverse
drawing.* A flat screen stands in for the room until Phase 2.

- [x] **Drawing** (§13): mouse, pen and touch through one input path; smooth lines that keep up with the hand;
      eraser that cuts strokes; undo; clear; every stroke stored as vectors in page units with timing.
      *Tested: real mouse movement in the automated playtest, 60 frames a second. Pen and touch use the same code
      but have not been tried on real hardware.*
- [x] **Genuine recognition** (§7): our own network, trained on Quick, Draw!, running on the player's PC in a
      background worker. Re-evaluated as you draw (about 25 ms a look), smoothed over time, never given the answer.
      *Tested: on 63,000 held-back drawings it never trained on, its first guess is right 84.4% of the time and the
      answer is in its top three 94.7%. On half-finished drawings: 43.9% and 68.7%. The game's JavaScript copy
      matches the trained network to within 0.000001 on every probability. The playtest confirms the worker is only ever sent strokes.*
- [x] **Verified vocabulary** (§7): 126 concepts in the model, 92 of them verified as prompts (first guess right on
      at least 80% of unseen drawings and top three on at least 93%). The brief asked for about 50 to start.
      The numbers per concept are in `src/models/sketch-v1.json`.
- [x] **Debug overlay** (§7), F3: the model's input picture, ranked predictions and confidence, timings,
      preprocessing, vocabulary.
- [x] **Timer, validation, success and failure** (§6, §17): 30 seconds a page, shrinking to 20; three candles;
      answer checking separate from recognition; the room dims as candles go out; a death screen with your last
      page; instant restart. *Tested in the playtest.*
- [x] **Reverse drawing** (§12): every fourth page The Artist draws stroke by stroke and you type the guess;
      synonyms and small spelling slips are accepted. *Tested in the playtest.*
- [x] **The Artist speaks from what the model sees** (§5): dialogue pools in `src/data/dialogue.json`, and it
      remembers between runs (deaths, pages survived, its most confident wrong guess).
- [ ] **Owner's playtest.** Does drawing feel good? Are the guesses fun? Is 30 seconds right? Is The Artist too
      quick or too slow to speak?

Known weak spots, stated plainly:

- It needs most of a drawing before it is sure. Half-finished drawings get the right first guess under half the time.
- Some concepts are poor and are kept out of the prompts for that reason, though The Artist can still say them:
  dog (31%), mouse (37%), crayon, frog, bird, dragon, moon. The model was trained for only three passes (about 40
  minutes on a laptop). A longer run on a faster PC should lift all of these: `npm run model:train -- --epochs 8`.
- The Artist's drawings on its turn are real people's Quick, Draw! doodles. The styles the brief asks for
  (misleading, intentionally incomplete, drawings that carry story clues) are not made yet.
- From §13, not built yet: pencil and crayon textures, brush thickness and sensitivity settings, colours, limited
  and fading ink, graphite particles, drawing sounds, replay on screen (the timing data for replay is recorded).

## Phase 2: Visual identity

*One polished room, The Artist, physical sketchbook, depth of field, candles, lighting, character reactions, sound
and death sequence.* (§3, §4, §5, §17, §26)

- [ ] Three.js room: one abandoned classroom; wooden table; the sketchbook as a physical object you draw on
- [ ] First-person camera moving between sketchbook, The Artist and the room
- [ ] Depth of field while drawing: sketchbook perfectly sharp, background soft but readable
- [ ] The retro look: low-poly, distressed textures, dirty yellow light, dithering, grain, mild warping
- [ ] The Artist as a 3D character with the reactions listed in §5
- [ ] Three physical candles; the room darkens; final-candle changes; a death sequence, skippable after the first
- [ ] Sound: pencil, candles, buzzing light, The Artist, silence used on purpose
- [ ] Early promotional footage (§31 asks for it early)

## Phase 3: Multiplayer foundation

*Two-player private lobby, synchronized strokes, private prompts, turns, typed guessing, scoring and elimination.*
(§18, §19, §30)

- [ ] Host-authoritative two-player game over the internet
- [ ] Strokes synced live as compact vectors; the secret prompt sent only to the drawer
- [ ] Turns, typed guessing with synonyms and spelling tolerance, scoring, elimination
- [ ] Private lobby with a code; leaving and reconnecting
- [ ] Networking costs written down

## Phase 4: Ghost tantrums

*Playable ghosts, background movement, throwable props, emotes, physics, network synchronization and Artist
reactions.* (§21, §22) The brief says to show this off as soon as basic networking works.

- [ ] Dead players walk, emote and throw classroom junk, readable through the blur
- [ ] Physics for props; ghosts can never block the page, timer or candles
- [ ] Synced over the network without hurting drawing
- [ ] The Artist reacts (and sometimes ignores it)

## Phase 5: Roguelite

*12–15 items, 8–10 restrictions, synergies, rewards, branching encounters and boss challenge.* (§14, §15, §16)

- [ ] 8–10 drawing restrictions
- [ ] 12–15 cursed art supplies with real synergies
- [ ] Rewards, branching encounters, a shop, a boss
- [ ] Runs of 20–40 minutes

## Phase 6: Content

*Massive prompt database, procedural generation, compatibility rules, horror escalation, supernatural
manifestations and narrative encounters.* (§8, §9, §10, §11, §2)

- [ ] Prompt database with the three tiers (model-recognized, multi-concept, human-judged or scripted)
- [ ] Procedural prompt generator: seeded, compatibility rules, difficulty, no repeats
- [ ] Horror director (today there is only a simple "darker as the run goes on" mix in `prompts.js`)
- [ ] Drawings that manifest in the room
- [ ] Narrative encounters and the story

## Phase 7: Commercial multiplayer

*Six-player lobbies, competitive and cooperative modes, voice chat, sabotage, customization and Steam integration.*
(§18, §20, §23, §24)

- [ ] Six players; Last One Standing; Survival
- [ ] Sabotage items with warnings, cooldowns and counters
- [ ] Spatial voice chat
- [ ] Customization and unlocks
- [ ] Steam: lobbies, invites, achievements, the demo

## Phase 8: Polish

*Onboarding, accessibility, save persistence, archives, performance, audio, animations, bug fixes and human
playtesting.* (§27, §28)

- [ ] Onboarding; the full title menu; settings and accessibility
- [ ] Drawing archive with replay and awards
- [ ] In-game credits screen (required by the Quick, Draw! license, see `docs/CREDITS.md`)
- [ ] Performance, audio and animation passes; human playtesting

## The brief's "initial build" list (§33), item by item

| Asked for | Today |
| --- | --- |
| One atmospheric 3D room | Not yet (Phase 2). A flat table screen stands in. |
| One recognizable Artist character | A simple stand-in face only (Phase 2) |
| Physical interactive sketchbook | A flat page that works; physical in Phase 2 |
| Responsive drawing controls | Yes |
| Genuine local recognition | Yes |
| Verified initial prompt vocabulary | Yes, 92 concepts |
| Countdown timer | Yes |
| Three physical candles | Yes, flat |
| Success and defeat | Yes |
| Basic restrictions and cursed items | Not yet (Phase 5) |
| Reverse drawing | Yes |
| Expandable prompt database | Single concepts as data (`src/data/concepts.json`); the full database is Phase 6 |
| Cinematic depth of field | Not yet (Phase 2) |
| Multiplayer-compatible architecture | By design, unproven: strokes are compact vectors, answer checking is separate from recognition, and the rules are separate from the display. Phase 3 will prove or break it. |

## How it is tested

`npm test` runs rule checks (`tools/test/unit.mjs`), then plays the real game in an off-screen window with real
mouse movement, using held-back drawings by other people (`tools/test/phase1.mjs`). `npm run model:check` measures
the model the way the game uses it. From the brief's test list (§33): recognition on independent drawings, timers
and input responsiveness are covered; prompt secrecy is covered for the model (the network kind comes with Phase
3); modifiers, networking, ghost physics, camera clipping and audio don't exist yet.

## Decisions

Choices made along the way that the owner didn't ask for one by one. The owner can change any of them.

- **2026-11-28: Electron + Three.js, not Godot** (§29 asked for an evaluation). The update pipeline already works
  on it, the owner's other game uses the same stack including Steam, and local recognition, stroke data, WebRTC
  networking and voice all fit it. Godot has better built-in 3D tooling and physics, but it would mean redoing
  the pipeline and starting over on an unfamiliar engine.
- **2026-11-28: The name in three forms** ("Dead Draw" in sentences, DEADRAW as the logo with a shared D,
  `DEADRAW` for files). See "The name" in `AGENTS.md`. The red shared D is a placeholder for real logo art.
- **2026-11-28: The repo stays public for now** (the owner's decision, asked the same day). The launcher needs
  public downloads. Before the game has real value in it, consider moving the source to a private repo and
  keeping only the downloads public; that needs a GitHub access token set up by the owner.
- **2026-11-28: Our own recognition model, and no machine-learning library in the game.** Trained on Quick, Draw!
  (CC BY 4.0, commercial use allowed with credit). The network is small enough to run as plain JavaScript we
  wrote, so nothing third-party ships for it and the license picture stays simple.
- **2026-11-28: 126 concepts, and the bar for "verified"** (80% first guess, 93% top three on unseen drawings).
  Unverified concepts stay in the model so The Artist's wrong guesses have range, but are never prompts.
- **2026-11-28: How The Artist decides to speak** (`src/js/game/guesser.js`). It says its top idea once it is 30%
  sure and has held it for about half a second; after a wrong guess it will offer its next-best idea at 12%;
  guesses are at least 1.5 seconds apart; nothing is said until a little has been drawn. Wrong guesses cost
  nothing today. All from the model's real output, never from the answer.
- **2026-11-28: Round rules for the prototype.** 30 seconds a page shrinking to 20, three candles, every fourth
  page reversed (20 seconds), prompts get darker as the run goes on. Placeholders to play with, not final design.
- **2026-11-28: The Artist's own drawings are real Quick, Draw! doodles** (the ones the model is surest of), so
  there were hundreds of them on day one. Hand-made and story drawings come later.
- **2026-11-28: The game's files are served to its window as `app://game/`** so modern JavaScript modules and a
  background worker load properly. Saves live under that address from the start, so no migration is needed.
