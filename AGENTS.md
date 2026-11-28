# Dead Draw: the brief every AI assistant reads first

This file is the short version of the goal. Read it at the start of every session, whichever AI you are.

- **The owner's full design brief:** `docs/MASTER_BUILD_PROMPT.md`. It is the source of truth for what the game is.
  Read the sections for the system you are about to touch (index at the bottom of this file).
- **Build order and current status:** `docs/ROADMAP.md`. Work on the current milestone, and update it when
  something lands.
- **How the repo, launcher and releases work:** `README.md`.

## The game

**Dead Draw** is a psychological horror drawing roguelite and multiplayer party game for PC (Steam, target price
$9.99–$12.99), by **Slahie Studios**.

You sit at a wooden table across from a creature called **The Artist**. You get a secret prompt and draw it. The
Artist genuinely tries to recognize your drawing as you draw. If it guesses right before the timer runs out, you
live. If not, one of your three candles goes out. Lose all three and you become another drawing in its collection.

Tagline: *You draw. It guesses. Your life depends on its answer.*

Single-player is a 20–40 minute roguelite run (encounters, cursed art supplies, drawing restrictions, bosses,
memories recovered). Multiplayer puts 2–6 players at the same table, where humans do the guessing, and dead
players become ghosts who throw tantrums in the blurred background while the living draw.

A player should understand the premise within five seconds of footage, and feel fear, laughter, frustration,
satisfaction and the urge to play again.

**The three things that sell it** (the brief's own words, §34): genuine drawing recognition, drawings that
manifest in the room, and eliminated friends throwing tantrums in the blurred background. Around them: addictive
roguelite progression and an enormous, unpredictable drawing vocabulary. §34 of the brief is the scene the whole
game exists to produce. Read it.

## The name

- **Said aloud and written in sentences: "Dead Draw"** (two words). Never "Dead Raw".
- **The logo is one word, DEADRAW**, seven letters. The middle **D** is shared: it ends DEAD and begins DRAW.
  Never spell the logo "DEADDRAW". Wherever the name appears as a logo, show the shared D as the shared letter
  (today it is drawn in red; the owner's real logo art replaces that when it exists).
- **Files and identifiers stay `DEADRAW` / `deadraw`:** the repo (Slahie/DEADRAW), `DEADRAW.exe`, the desktop
  shortcut, `%APPDATA%\DEADRAW`. Don't rename them; saves and installed launchers depend on them.
- The project folder on the owner's PC is `DEAD DRAW`. That is only a folder name.

## What must stay true

These come from the owner's brief. Don't trade them away to get something working.

1. **Recognition is real.** The Artist's guesses come from a real sketch-recognition model running locally and
   offline, with no recurring API cost. Never fake it with random guesses, stroke counts or scripted timers. Never
   give the model the target answer. Checking the answer (and synonyms) is a separate step from recognizing. Any
   temporary stand-in must be labelled development-only on screen.
2. **Stick figures must win.** Never require artistic talent. Reward speed and clear communication.
3. **The drawing comes first.** Drawing responsiveness and readability beat graphics. The sketchbook stays
   perfectly sharp while the background blurs. Footage must read clearly on social media.
4. **The humor is natural.** Laughs come from real wrong guesses and bad drawings. Never manufacture a fake
   recognition failure.
5. **The Artist runs on dialogue pools and remembered statistics,** not a paid conversational AI service. It
   remembers previous runs.
6. **Horror by anticipation.** Silence, uncertainty and dread over gore and constant jumpscares. Death scenes are
   brief and skippable after the first viewing.
7. **Dead players are never passive spectators.** Ghost tantrums are a signature feature. Ghosts can never block
   the canvas, timer, candles or drawing input.
8. **Multiplayer is authoritative and keeps secrets.** The host (or a server) validates everything. A secret
   prompt is never sent to a client who shouldn't have it. Strokes travel as compact normalized vectors, not
   images.
9. **Content is data.** Prompts, items, restrictions and dialogue live in data files, not hardcoded in game logic.
10. **Original work only.** The games named in the brief are inspirations. Copy no characters, art, names or
    branding. Use fictional supernatural imagery, and don't present real religions as evil. Narrative prompts never
    ask for private personal information or real trauma.
11. **Premium and clean.** No ads, no microtransactions, no unnecessary accounts. Verify the commercial license
    of every dependency, asset and dataset before it ships, and record it.
12. **Fast and smooth.** Under 60 seconds from launch to gameplay. A stable 60 FPS on modest gaming hardware.
    Interfaces are physical objects in the room where possible, not dashboard menus.

Polish before breadth: one excellent room and one excellent opponent (The Artist) before more of either. Get two
players working before six.

## Technology

- **Electron + Three.js, plain JavaScript.** The brief (§29) asked for a choice between Godot and Three.js. This
  was chosen on 2026-11-28 because the launcher, installer and automatic releases already work on it, the owner's
  other game (Toy Football) uses the same stack including its Steam work, a sketch model can run locally in it,
  and drawing strokes, WebRTC networking and voice are native to it. The owner can overrule this.
- **Recognition is our own small neural network**, trained on Google's Quick, Draw! data (CC BY 4.0) by
  `tools/recognition/`, and run in the game by plain JavaScript we wrote (`src/js/recognition/`). No
  machine-learning library ships, and nothing leaves the player's PC. `README.md` explains how it is measured.
- Three.js is not in the repo yet. It arrives with Phase 2.
- There is no bundler. `index.html` loads `src/js/main.js` as a JavaScript module under a strict
  Content-Security-Policy, and the game's files are served to the page as `app://game/`. Keep it that way unless
  there is a reason, and record the reason.
- Every dependency, asset and dataset that ships is listed with its license in `docs/CREDITS.md`. Add to it
  before adding anything.

## How to work here

- **Go step by step, in the owner's order.** The brief (§32) sets eight phases and says not to attempt
  everything at once. `docs/ROADMAP.md` tracks them. Finish the current phase before starting the next, and
  leave the game playable at every step.
- **Build, don't describe.** The owner asked for reasonable technical and creative decisions to be made
  independently, and for the game to be implemented, inspected, tested and improved. Make the call, build it, test
  it, and record the call under "Decisions" in the roadmap.
- **Be honest about what is done.** Never claim an unfinished or untested feature is complete. Report blockers
  and outside dependencies plainly (§33). `npm test` plays the real game off-screen: run it before saying
  something works, and add to it when you add a feature.
- **Keep the documents true.** When something lands, tick it in `docs/ROADMAP.md`. When files move or are added,
  update the table in `README.md`. When you make a choice the owner didn't ask for, add it to "Decisions" in
  `docs/ROADMAP.md` so the owner can change it.
- **The master brief is the owner's words.** Don't edit it. If the owner later says something that conflicts with
  it, the later instruction wins: note that under "Decisions".
- **Pushing to `main` ships to players.** Every push that changes more than `*.md` files builds a release, and
  every installed launcher updates to it. Never push half-finished or broken work to `main`; use a branch.
- **Don't take over the owner's screen or touch their saves to test.** `npm start` opens full-screen. For checks,
  use `-- --windowed` or an off-screen window, and never run the installed game or `DEADRAW-Setup.exe` on the
  owner's PC.
- The owner is the designer, not a programmer. Explain results in plain words, and ask when a decision is theirs.

## Index of the master brief

| Sections | Topic |
| --- | --- |
| §1–2 | Objective, inspirations, backstory |
| §3–4 | Visual direction, first-person table presentation |
| §5 | The Artist |
| §6–7 | Core gameplay, real drawing recognition |
| §8–9 | Prompt vocabulary, procedural prompt generation |
| §10–11 | Horror escalation, drawings come to life |
| §12–13 | Reverse drawing, the drawing system |
| §14–16 | Roguelite progression, drawing restrictions, cursed art supplies |
| §17 | Candles and death |
| §18–20 | Multiplayer modes, multiplayer drawing, sabotage |
| §21–23 | Ghost tantrums, ghost activities, spatial voice chat |
| §24–25 | Customization, additional opponents |
| §26–27 | Sound, drawing archive and shareable moments |
| §28 | Menus, settings, accessibility |
| §29–30 | Technical architecture, networking |
| §31 | Commercial strategy: price, demo, trailer, marketing hooks |
| §32 | The owner's build order: eight phases |
| §33 | What the first playable foundation must contain, and what to test |
| §34 | The final creative vision: the scene the game exists to produce |
