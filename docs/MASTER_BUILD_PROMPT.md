> **About this file.** This is the owner's design brief for Dead Draw, exactly as given on 2026-11-28. These are the
> owner's words and the source of truth for what the game is: don't rewrite or trim them. Add to this file only
> when the owner supplies more. The short version every AI reads first is `AGENTS.md`; the build order is
> `docs/ROADMAP.md`.
>
> It arrived in two pastes (the first was cut off partway through §31). The words are unchanged; only the heading
> and list formatting of the second part was restored to match the first.

# DEAD DRAW — MASTER BUILD PROMPT
## Slahie Studios

**Genre:** Psychological horror drawing roguelite and multiplayer party game.
**Platform:** PC / Steam.
**Target price:** $9.99–$12.99.
**Tagline:** You draw. It guesses. Your life depends on its answer.

## 1. OBJECTIVE

Act as a professional indie game development studio. Build a commercially compelling, addictive, visually distinctive horror drawing game designed for replayability and viral social media exposure.

Combine the strengths of:
- Buckshot Roulette: intimate horror and life-or-death tension.
- Balatro: addictive roguelite progression and powerful item combinations.
- Inscryption: psychological storytelling and memorable antagonists.
- Pictionary: accessible drawing and guessing.
- Gartic Phone: player-generated comedy.
- Quick, Draw!: genuine drawing recognition.
- Lethal Company: emergent multiplayer comedy within frightening environments.

Establish an original identity. Do not copy protected characters, assets or branding.

The premise must be understandable within five seconds of gameplay footage. Players should experience fear, laughter, frustration, satisfaction and the desire to immediately play again.

Do not merely create a design document. Begin implementing a playable game.

## 2. BACKSTORY

As a child, the protagonist communicated with an imaginary friend through drawings left in a sketchbook.

Every morning, new drawings appeared. Initially innocent, they gradually depicted disturbing creatures, unfamiliar rooms and events that had not happened yet.

One day, the protagonist's younger sibling disappeared. The only remaining clue was a drawing they do not remember creating.

Twenty years later, the sketchbook arrives in the mail. Inside is a drawing of the protagonist sitting across from a mysterious creature.

They awaken in that exact room.

The creature calls itself **The Artist**. It claims forgotten memories are trapped within its sketchbook.

Win its games and recover what was lost. Lose and become another drawing in its collection.

Every failed run resets the game, but The Artist remembers.

Reveal the narrative through environmental changes, photographs, drawings, dialogue, secret encounters and multiple endings. Avoid lengthy exposition.

Multiplayer involves several contestants trapped within the same supernatural game.

## 3. VISUAL DIRECTION

Create a polished first-person 3D horror experience inspired by retro PS1/PS2 horror and Buckshot Roulette.

The identity is corrupted childhood nostalgia.

Use:
- Low-poly geometry and distressed textures.
- Dramatic lighting, deep shadows and dirty yellow overhead lights.
- Subtle texture warping, dithering, film grain and VHS artifacts.
- Volumetric dust and cinematic depth of field.
- Smooth, expressive animations contrasting with retro visuals.
- Faded educational posters, broken toys, old furniture, children's drawings and family photographs.

Initially build one exceptionally polished abandoned classroom or art studio.

Avoid excessive pixelation or blur. The gameplay must remain readable in social media footage.

## 4. FIRST-PERSON PRESENTATION

Players sit around a physical wooden table containing a sketchbook, pencil, countdown timer, three life candles and cursed art supplies.

Use smooth camera transitions between looking at the sketchbook, The Artist, other players and nearby objects.

During drawing, keep the sketchbook perfectly sharp while the background becomes softly blurred through cinematic depth of field.

Background movement must remain recognizable.

This composition is essential for supernatural scares and multiplayer ghost comedy.

Use physical objects and diegetic interfaces rather than generic dashboard menus.

## 5. THE ARTIST

Create an original, recognizable antagonist with elongated humanoid proportions, pale mask-like facial features, recessed eyes, an unnatural smile, long graphite-stained fingers and old clothing.

The Artist should be intelligent, manipulative, mockingly polite, occasionally hilarious and increasingly hostile.

Implement contextual animations and reactions:
- Head tilting.
- Inspecting drawings.
- Finger tapping.
- Laughing at terrible drawings.
- Sudden eye contact.
- Irritation and surprise.
- Uncomfortable silence.
- Remembering previous runs.
- Encouraging multiplayer betrayal.
- Reacting to ghost tantrums.

Example dialogue:

"That's supposed to be a horse?"

"Your creativity concerns me."

"You have seen this before, haven't you?"

"Do not look behind you."

"Your friend is taking death remarkably poorly."

Use contextual dialogue pools and persistent statistics instead of expensive conversational AI services.

The Artist should be recognizable enough to become the game's mascot.

## 6. CORE GAMEPLAY

The player receives a secret drawing prompt that The Artist cannot see.

Draw the subject before the timer expires. The Artist genuinely attempts to recognize the drawing in real time.

Example:

Prompt: HORSE.

The Artist initially guesses table, then dog, then horse as additional details appear.

A correct guess stops the timer and rewards the player. Failure extinguishes a candle. Losing all three candles results in death.

Simple stick figures must be viable. Never require artistic talent.

Reward speed, creative communication and efficient drawing.

The humor should emerge naturally from incorrect guesses and terrible drawings.

## 7. REAL DRAWING RECOGNITION

This is the primary single-player technical challenge.

Investigate Google's Quick, Draw! dataset, local sketch-recognition models, ONNX, TensorFlow or suitable alternatives.

Prioritize offline inference, low latency, incomplete sketch recognition, forgiving accuracy and no recurring API expenses.

Architecture:
1. Capture normalized vector strokes.
2. Preprocess sketches.
3. Generate ranked predictions with confidence scores.
4. Reevaluate as strokes are added.
5. Smooth predictions over time.
6. Convert predictions into contextual dialogue.
7. Validate accepted answers and synonyms separately.

Never provide the target answer to the recognition model.

Never fake recognition using random guesses, stroke counts or scripted success timers.

Include a debug overlay displaying predictions, confidence, latency, preprocessing and supported vocabulary.

Start with approximately 50 reliably recognized concepts and expand after testing.

If a real model cannot immediately be integrated, clearly label temporary simulated recognition as development-only.

## 8. MASSIVE DRAWING VOCABULARY

Create a separate, expandable, data-driven prompt database.

Target at least 1,500 curated base prompts and tens of thousands of potential procedural combinations over development. Generate the vocabulary programmatically rather than hardcoding every prompt into gameplay logic.

Include these categories:

- Everyday objects.
- Animals and insects.
- Food and drinks.
- Vehicles and machinery.
- Childhood toys and nostalgia.
- Occupations and people.
- Sports and hobbies.
- Buildings and environments.
- Actions and emotions.
- Fantasy creatures.
- Classic horror.
- Demonic entities.
- Psychological horror.
- Uncanny body distortions.
- Absurd comedy.
- Narrative-specific prompts.

Example ordinary prompts:

Banana, bicycle, horse, umbrella, television, birthday cake, hamburger, school bus, guitar, teddy bear, clock, airplane, robot, lighthouse, elephant, spider, chair, skeleton, dinosaur, microwave, snow globe, popcorn, cowboy, astronaut, dentist.

Example comedic prompts:

- A horse wearing sunglasses.
- A shark riding a bicycle.
- A demon wearing a birthday hat.
- A skeleton playing basketball.
- A dinosaur eating spaghetti.
- A ghost getting a speeding ticket.
- A muscular banana.
- A possessed rubber duck.
- A vampire brushing its teeth.
- A spider wearing eight shoes.
- A clown stuck inside a washing machine.
- A demon struggling to assemble furniture.
- A ghost throwing a tantrum.
- The Artist getting fired.

Example demonic prompts:

- A demon with a crown of horns.
- A creature with three faces.
- A grinning figure without eyes.
- A skeletal angel.
- A monster with mouths where its eyes should be.
- A horned creature emerging from a mirror.
- A creature made of tangled arms.
- A shadow with too many limbs.
- A demon hiding inside a doll.
- A hand reaching through a television.
- A creature wearing a human face as a mask.
- A demon trapped inside a snow globe.
- A faceless figure with wings.
- A crown made of teeth.
- A creature unfolding from a drawing.
- A skeletal creature with insect legs.
- A towering figure with unnaturally long fingers.
- A giant eye floating above a doorway.

Example psychological and uncomfortable prompts:

- Someone standing outside your window.
- Something hiding underneath a bed.
- A stranger wearing your face.
- A family portrait with one person missing.
- A reflection that does not match its owner.
- A smile visible in total darkness.
- A person standing at the end of a hallway.
- An empty chair that appears occupied.
- A figure crawling across a ceiling.
- A birthday party with no guests.
- Teeth growing from a wall.
- A hand with too many fingers.
- A face with too many eyes.
- A person with no reflection.
- A mouth hidden inside a hand.
- A photograph that is smiling.
- A staircase made of teeth.
- A doll with a human expression.
- A television showing the room you are currently inside.
- A creature trying to imitate a person.

Example narrative prompts:

- Draw the thing standing behind you.
- Draw the missing person from the photograph.
- Draw The Artist from memory.
- Draw the room from your previous run.
- Draw what lives inside the closet.
- Draw something that should not exist.
- Draw what happened to the protagonist's sibling.
- Draw what happens when the final candle goes out.
- Draw what The Artist is hiding.
- Draw the exit.

Narrative prompts should concern fictional events and must not require private personal information or real traumatic experiences.

Use original fictional supernatural imagery rather than presenting actual religious beliefs as inherently evil.

## 9. PROCEDURAL PROMPT GENERATION

Make the vocabulary feel effectively endless by combining:

Subject + action + clothing + emotion + environment + supernatural modifier + secondary subject + physical characteristic.

Templates:
- Subject wearing clothing.
- Subject performing action.
- Subject interacting with another subject.
- Supernatural modifier applied to subject.
- Subject hiding inside an object.
- Subject performing an action in an environment.
- Subject transforming into another subject.
- Subject afraid of another subject.
- Subject riding a vehicle.
- Subject with an impossible physical characteristic.

Examples:
- A faceless clown riding a bicycle.
- A possessed teddy bear wearing sunglasses.
- A skeleton hiding inside a refrigerator.
- A ghost crying at a birthday party.
- A three-eyed cat working in an office.

Implement seeded generation, compatibility rules, difficulty scaling, recent-prompt memory and duplicate prevention.

Each prompt needs category, difficulty, accepted synonyms, required concepts, recommended timer, horror intensity, eligible game modes and recognition compatibility.

Separate prompts into:
- Simple concepts supported by local recognition.
- Compositional concepts requiring validated multi-concept recognition.
- Complex human-judged or scripted narrative prompts.

Do not expect a basic sketch classifier to recognize arbitrary demonic scenes.

Multiplayer can immediately support much broader vocabulary because humans perform the guessing.

## 10. HORROR ESCALATION

Alternate between innocent, comedic and disturbing prompts.

Suggested distribution:
- Early: 65% innocent, 30% comedic, 5% disturbing.
- Middle: 35% innocent, 30% comedic, 35% disturbing.
- Late: 15% innocent, 20% comedic, 65% disturbing.
- Final encounters: predominantly disturbing.

Occasionally introduce terrifying prompts early or innocent prompts immediately after frightening events.

Create an event-driven horror director tracking previous scares, lives, prompt history, recent failures, multiplayer tension and environmental events.

Avoid predictable escalation and constant jumpscares.

Silence, anticipation and uncertainty should be central to the atmosphere.

## 11. DRAWINGS COME TO LIFE

A signature mechanic: certain drawings manifest within the room.

Examples:
- Draw an eye: an eye appears outside the window.
- Draw a shadow figure: a silhouette appears behind The Artist.
- Draw a spider: something crawls across the wall.
- Draw a doll: a new doll appears on a shelf.
- Draw a door: an unfamiliar doorway appears.
- Draw a horned creature: its silhouette appears in a mirror.
- Draw a monster: a similar creature briefly appears in the background.

Initially use handcrafted environmental events associated with prompt categories.

Later investigate creating silhouettes directly from player stroke data.

Occasionally preserve drawings across runs. The Artist may hang previous drawings on the wall and comment on them.

Not every drawing should manifest. Make players nervous about what they are asked to draw.

## 12. REVERSE DRAWING

Sometimes The Artist draws and the player guesses.

Animate drawings stroke by stroke using reusable vector sequences.

Include different drawing styles: terrible, childlike, rushed, disturbing, misleading and intentionally incomplete.

Accept reasonable synonyms and minor spelling mistakes.

Use reverse drawings to reveal narrative clues.

Example: The Artist draws a house, adds a bedroom window, then a figure standing outside it. The player realizes it is depicting the protagonist's childhood home.

## 13. DRAWING SYSTEM

Implement responsive mouse, stylus and supported touchscreen input.

Features:
- Smooth stroke interpolation.
- Pencil and crayon textures.
- Adjustable brush thickness and sensitivity.
- Erasing, undo and color selection.
- Limited and fading ink.
- Paper textures and graphite particles.
- Natural drawing sounds.
- Accurate coordinate mapping.
- Stroke recording and replay.

Store normalized vector data for recognition, multiplayer, archives and replays.

Prioritize drawing responsiveness over graphical effects.

## 14. ROGUELITE PROGRESSION

Target 20–40 minute single-player runs.

Loop: encounter → draw or guess → survive → earn rewards → acquire upgrades → choose next encounter → defeat boss → reveal memories.

Include branching paths, shops, elite encounters, mystery events, risk/reward decisions, bosses and secret narrative encounters.

Randomize prompts, restrictions, rewards and environmental events.

Permanent progression unlocks cosmetics, items, opponents, environments, alternative starting equipment, difficulty and narrative content.

Most power should come from decisions made during the current run.

Avoid excessive grinding.

## 15. DRAWING RESTRICTIONS

Implement modifiers including:

- Permanent Ink: No erasing or undo.
- One Stroke: Cannot lift pencil.
- Cheap Pencil: Limited ink.
- Fading Memory: Older strokes disappear.
- Blackout: Drawing periodically becomes invisible.
- Broken Mirror: Reversed controls.
- Tunnel Vision: Limited visible canvas.
- Tiny Canvas: Reduced drawing area.
- Impatient: Limited opponent guesses.
- Double Trouble: Draw two concepts.
- Shaky Hands: Mild stroke distortion.
- Dull Pencil: Brush thickness increases.
- Haunted Paper: Existing strokes move.
- Colorless: No colors.
- Half Empty: Only half the canvas is usable.
- Forgetful: Prompt disappears.
- Forbidden Shape: Prohibited shapes, if reliably detectable.
- Upside Down: Inverted canvas.
- Broken Eraser: Erasing consumes resources.
- Echo: Draw a second object using remaining ink.

Generate compatible combinations. Restrictions should encourage creativity rather than simply frustrate players.

## 16. CURSED ART SUPPLIES

These are the equivalent of Balatro's Jokers.

Examples:
- Endless Pencil: Double ink.
- Forbidden Eraser: Permit one prohibited erasure.
- Dead Man's Watch: Fast successes grant future time.
- Broken Crayons: Unlock colors.
- Third Eye: Reveal top recognition predictions.
- Imaginary Friend: Grant a second attempt.
- Magic Ruler: Straight strokes consume less ink.
- Mother's Photograph: Restore a candle after a boss.
- Tracing Paper: Faint reference silhouette.
- Golden Pencil: Fast drawings earn extra currency.
- Broken Clock: Freeze timer temporarily.
- Left-Handed Glove: Reward mirrored challenges.
- Invisible Ink: Reward fading-ink challenges.
- Second Opinion: Request another genuine evaluation.
- Lucky Charm: Additional reward choice.
- Sharpener: Restore ink after success.
- Hourglass: Unused time partially carries forward.
- Teacher's Pet: Block a negative modifier.
- Little Red Book: Additional high-reward horror encounters.
- Nightlight: Negate blackout.
- Paper Shield: Block multiplayer sabotage.
- The Collector: Reward distinct prompt categories.
- Final Page: Powerful benefit on final candle.
- Emergency Doodle: Optional replacement prompt.
- The Red Pencil: Increased demonic prompt rewards.

Eventually target 75–100 meaningful items.

Support speed, ink efficiency, horror risk, defensive, sabotage, recognition assistance and last-life builds.

Create genuinely powerful synergies and satisfying reward decisions.

## 17. LIFE AND DEATH

Each player begins with three physical candles.

Failure extinguishes one. The room becomes darker and The Artist increasingly hostile.

On the final candle, introduce unsettling environmental changes, closer character movements and deteriorating audio.

At zero candles, trigger a memorable cinematic death.

Examples: the overhead light goes out, the chair is pulled backward, a creature approaches, or The Artist closes the sketchbook as everything cuts to black.

Use anticipation rather than excessive gore.

Death sequences should be brief and skippable after first viewing.

Single-player restarts immediately. Multiplayer transitions into playable ghosts.

## 18. MULTIPLAYER MODES

Multiplayer is a core commercial feature. Support 2–6 contestants around a shared table with The Artist hosting.

Humans perform primary guessing, enabling complex prompts without expensive AI.

### Last One Standing

Competitive survival for 3–6 players.

Everyone begins with three candles. Players take turns drawing private prompts while others guess.

Drawer and successful guessers earn points. Faster correct guesses earn greater rewards.

After a full drawing cycle, the lowest-scoring player loses a candle.

Implement fair tie handling and incentives against intentional stalling.

Between cycles, acquire cursed supplies and sabotage opponents.

The final survivor wins. Target adjustable 15–30 minute matches.

### Survival

Cooperative roguelite for 2–6 players.

Draw and guess together, share resources, choose branching encounters, defeat bosses and escape.

Allow balanced resurrection opportunities.

### The Traitor

Future social deduction mode. A secret player works for The Artist and undermines the group through hidden objectives and sabotage.

Prioritize competitive and cooperative modes first.

## 19. MULTIPLAYER DRAWING

Synchronize drawing strokes in real time.

Only the authorized drawer receives the secret answer.

Support:
- Typed guessing with synonyms and spelling tolerance.
- Spatial voice chat.
- Private lobbies.
- Friend invitations.
- Lobby codes.
- House rules.
- Adjustable match length and difficulty.

Use typed answers for authoritative scoring initially. Voice scoring may be added later if reliable.

Account for AFK players, ties, repeated guesses, stalling and disconnections.

Dead players cannot submit scored guesses or access future secret prompts.

## 20. MULTIPLAYER SABOTAGE

Implement cursed sabotage items:

- Dirty Eraser: Remove part of an opponent's drawing.
- Broken Mirror: Reverse controls briefly.
- Blindfold: Temporarily hide their canvas.
- Stolen Time: Remove several seconds.
- Broken Pencil: Increase ink consumption.
- Identity Crisis: Offer replacement prompts before drawing.
- Silence: Restrict in-game communication when enabled.
- Teacher's Pet: Block sabotage.
- Possessed Paper: Move selected strokes.
- Ink Spill: Obscure a recoverable area.
- Wrong Page: Change canvas orientation.
- Greedy Hand: Steal limited currency.
- Karma: Reflect sabotage.
- Double Dare: Increase difficulty and reward.
- Last Laugh: Reward surviving sabotage.

Use warnings, cooldowns, counter-items, temporary immunity and anti-stacking safeguards.

Sabotage should cause hilarious arguments, not prevent players from participating indefinitely.

## 21. SIGNATURE FEATURE: GHOST TANTRUMS

Dead players MUST NOT become passive spectators.

Eliminated contestants become playable physical ghosts who can leave their chairs and move around the background.

While a living player draws, the sketchbook remains perfectly sharp. In the depth-of-field blurred background, their dead friend can be seen throwing an absolute fit.

This is a signature gameplay and marketing feature.

Allow ghosts to walk, run, jump, crouch, pace, stomp, wave, dance, point, sulk and perform exaggerated tantrum animations.

Ghosts can physically pick up and throw environmental junk:
- Books.
- Crumpled paper.
- Erasers.
- Crayons.
- Empty cans.
- Chalk.
- Rubber balls.
- Toy blocks.
- Stuffed animals.
- Paper cups.
- Cardboard boxes.
- Small toys.
- Cushions.
- Party decorations.
- Other classroom clutter.

Allow constrained interactions with larger objects such as chairs and shelves.

Objects bounce, tumble, collide and create funny chain reactions.

Ghost emotes include air punching, dramatic collapse, silent screaming, angry pointing, slow clapping, fake crying, stomping, chair shaking, wall pounding, inappropriate dancing and lying face down.

Exaggerate body language so movement remains readable through blur.

Ghosts retain recognizable player avatars.

Examples:
- A ghost throws books across the classroom while someone desperately draws a horse.
- Two eliminated friends throw paper at each other.
- A ghost angrily kicks a cardboard box for an entire round.
- Several ghosts gather behind The Artist and silently protest.
- A ghost celebrates when the player responsible for their death is eliminated.

Protect the drawing canvas, timer, candles and essential gameplay with collision layers.

Ghosts cannot block drawing input or critical information.

Basic movement and harmless emotes should be freely available. Disruptive actions may use cooldowns, energy budgets and active prop limits.

Private lobbies can customize chaos intensity.

The Artist occasionally reacts:

"Your friend is taking this rather poorly."

"That chair was perfectly fine."

"Even in death, they remain irritating."

"Please ignore the tantrum."

Sometimes The Artist ignores enormous outbursts completely.

Use pooled props, compact network throw events, efficient movement synchronization and constrained physics.

Ghost chaos must not compromise drawing responsiveness or networking.

This feature should create naturally funny clips without destroying the genuine horror atmosphere.

## 22. ADDITIONAL GHOST ACTIVITIES

Keep eliminated players entertained through ghost-only drawing challenges, predicting winners, object-throwing competitions, unlocking emotes, spectating, discovering secrets and interacting with other ghosts.

Cooperative resurrection opportunities may be earned through balanced side challenges.

Disable competitive resurrection by default.

Do not make dying intentionally more rewarding than staying alive.

## 23. SPATIAL VOICE CHAT

Voices originate from avatar positions.

Dead players sound distant, muffled or ghostly.

Include push-to-talk, optional open microphone, individual mute, individual volume, device selection, voice indicators and lobby moderation.

Support optional ghost-to-ghost communication.

Prevent ghosts from revealing secret answers through restricted channels.

Typed guessing remains fully functional without voice.

Do not unnecessarily record voice.

## 24. CUSTOMIZATION

Create customizable retro horror avatars.

Masks may include porcelain, paper bags, puppets, rabbits, burlap sacks, clowns, mannequins and old mascot heads.

Unlock cosmetics through gameplay:
- Masks and clothing.
- Pencils and sketchbooks.
- Candle designs.
- Death and victory animations.
- Ghost emotes.
- Ghost appearances.

Avoid microtransactions.

## 25. ADDITIONAL OPPONENTS

Initially polish The Artist.

Future opponents:
- The Doll: Memory challenges and deceptively innocent drawings.
- Mr. Scribbles: Absurd prompts and chaotic rules.
- The Teacher: Drawing efficiency and strict restrictions.
- The Collector: Preserves previous contestants and drawings.
- The Forgotten: Connected to the missing sibling.
- The Puppeteer: Manipulates drawing tools.
- The Reflection: Mirrored drawing and imitation.

Each should have distinct mechanics, visuals, animation, personality and sound.

Bosses combine previously learned mechanics in new ways.

## 26. SOUND DESIGN

Implement satisfying pencil scratches, crayon friction, erasing, page turning, chair creaks, candle flickering, finger tapping, fluorescent buzzing, footsteps, distorted children's music, breathing, whispers and environmental impacts.

Ghost objects produce restrained muffled background sounds.

Audio dynamically responds to remaining time, lives and horror events.

Use silence strategically.

Correct guesses should feel satisfying.

Avoid constant loud jumpscares.

## 27. DRAWING ARCHIVE AND VIRAL CONTENT

Save memorable drawings locally with their original prompt, guesses, time remaining, result, restrictions and active items.

Support stroke-by-stroke replay.

Create humorous awards:
- Worst Drawing.
- Somehow Recognizable.
- Saved at the Last Second.
- Most Terrifying Drawing.
- Most Confident Wrong Guess.
- Biggest Betrayal.
- Most Dramatic Ghost.

Eventually support exportable drawings and short replay highlights.

Design for organic clips:
- The monster confidently misidentifies a drawing.
- A player survives with 0.1 seconds remaining.
- Friends argue over sabotage.
- A demonic drawing manifests behind the table.
- A dead friend throws chairs in the blurred background.
- The Artist remembers a terrible drawing from a previous run.

Do not manufacture fake recognition failures. Let the humor emerge naturally.

## 28. UI/UX AND ACCESSIBILITY

Target less than 60 seconds from launch to gameplay.

Title menu: Continue, New Run, Multiplayer, Drawing Archive, Collection, Statistics, Settings and Quit.

Multiplayer menu: Host, Join Friend, Lobby Code, Mode, House Rules, Customization and Ready.

Use polished diegetic interfaces and cinematic transitions.

Support resolution settings, graphics presets, fullscreen/windowed mode, remappable controls, adjustable audio, reduced flashing, reduced camera movement, adjustable depth of field, drawing sensitivity, accessible timers, subtitles and colorblind-friendly indicators.

Include practice mode and immediate restart.

Never sacrifice drawing readability for graphics.

## 29. TECHNICAL ARCHITECTURE

Inspect any existing project before choosing technology.

If starting from scratch, evaluate Godot or a modern desktop-compatible Three.js architecture.

Choose based on rendering quality, drawing responsiveness, local inference, multiplayer networking, physics, maintainability and commercial distribution.

Separate systems into modular components:
- Rendering and camera.
- Drawing input and stroke recording.
- Recognition and answer validation.
- Prompt generation.
- Characters and dialogue.
- Horror director.
- Encounters and run generation.
- Items and modifiers.
- Networking and lobbies.
- Voice and ghost gameplay.
- Physics.
- Save data and statistics.
- Narrative.
- Audio, UI and replay.

Use data-driven content definitions.

Target stable 60 FPS on modest gaming hardware.

Verify commercial licensing for all dependencies, assets and datasets.

## 30. NETWORKING

Use host-authoritative or server-authoritative gameplay.

Validate turns, prompts, timers, guesses, scoring, lives, items, sabotage, elimination, resurrection and match results.

Transmit compact normalized vector strokes instead of full canvas images.

Support synchronized drawings, character animations, player movement, shared interactions, reconnecting players and graceful disconnections.

Never transmit secret prompts to unauthorized clients.

Prioritize essential match state and drawing data over cosmetic ghost physics.

Separate voice, movement and gameplay communication appropriately.

Build a functioning two-player test before expanding to six.

Document recurring networking and voice-service expenses.

## 31. COMMERCIAL STRATEGY

Target a premium Steam release at $9.99–$12.99.

Develop a polished free demo, compelling capsule artwork, short gameplay trailer, Steam achievements, friend invitations and daily seeded challenges.

No advertisements, microtransactions or unnecessary account systems.

Potential marketing hooks:
- I turned Pictionary into a horror game.
- My friend died because I couldn't draw a horse.
- This horror game actually recognizes your drawings.
- I drew a demon and it appeared behind me.
- My dead friend wouldn't stop throwing chairs.
- We played Pictionary in hell.
- The monster remembered my drawing from yesterday.

The trailer should demonstrate actual drawing, incorrect guesses, life candles, demonic prompts, multiplayer betrayal, ghost tantrums and supernatural manifestations.

Build visually compelling promotional footage early.

Verify naming availability, licenses and applicable Steam AI-generated content disclosures.

## 32. DEVELOPMENT ROADMAP

Do not attempt every feature simultaneously.

Phase 1 — Core prototype:
Responsive drawing, genuine recognition, verified vocabulary, timer, validation, success/failure and reverse drawing.

Phase 2 — Visual identity:
One polished room, The Artist, physical sketchbook, depth of field, candles, lighting, character reactions, sound and death sequence.

Phase 3 — Multiplayer foundation:
Two-player private lobby, synchronized strokes, private prompts, turns, typed guessing, scoring and elimination.

Phase 4 — Ghost tantrums:
Playable ghosts, background movement, throwable props, emotes, physics, network synchronization and Artist reactions.

Phase 5 — Roguelite:
12–15 items, 8–10 restrictions, synergies, rewards, branching encounters and boss challenge.

Phase 6 — Content:
Massive prompt database, procedural generation, compatibility rules, horror escalation, supernatural manifestations and narrative encounters.

Phase 7 — Commercial multiplayer:
Six-player lobbies, competitive and cooperative modes, voice chat, sabotage, customization and Steam integration.

Phase 8 — Polish:
Onboarding, accessibility, save persistence, archives, performance, audio, animations, bug fixes and human playtesting.

## 33. INITIAL BUILD REQUIREMENTS

Deliver a playable foundation containing:

- One atmospheric 3D room.
- One recognizable Artist character.
- Physical interactive sketchbook.
- Responsive drawing controls.
- Genuine local recognition prototype or clearly labeled development-only fallback.
- Verified initial prompt vocabulary.
- Countdown timer.
- Three physical candles.
- Success and defeat.
- Basic restrictions and cursed items.
- Reverse drawing.
- Expandable prompt database.
- Cinematic depth of field.
- Multiplayer-compatible architecture.

Prioritize demonstrating the ghost tantrum system as soon as basic networking works.

Do not claim unfinished or untested features are complete.

Test recognition on independent drawings, modifier compatibility, timers, input responsiveness, networking, prompt secrecy, ghost physics, camera clipping, audio spam and performance.

Report blockers and external dependencies honestly.

## 34. FINAL CREATIVE VISION

Four friends sit around a table inside a dark classroom.

The Artist asks one player to draw a horse.

The drawing is terrible. Everyone laughs.

Another player sabotages them. The timer expires. A candle goes out.

Eventually, one contestant dies and becomes a ghost.

The next player receives a prompt:

"A faceless creature standing outside a bedroom window."

The room becomes silent.

The player begins drawing. The sketchbook is perfectly sharp.

In the blurred background, their dead friend is furiously throwing books across the classroom.

The Artist slowly turns toward the ghost.

"Could you please control yourself?"

Everyone laughs.

The drawing is completed.

Something knocks against the window.

The overhead light flickers.

The silhouette outside resembles the creature they just drew.

Nobody is laughing anymore.

The Artist turns back toward the table.

"Excellent. Now draw its face."

THAT is DEAD DRAW.

Build a game that naturally creates these moments.

The three essential selling points are genuine drawing recognition, drawings manifesting within the environment and eliminated friends throwing tantrums in the blurred background.

Combine these with addictive roguelite progression and an enormous, unpredictable drawing vocabulary.

Make reasonable technical and creative decisions independently.

Implement, inspect, test and improve the game.

Do not merely describe it.

BUILD IT.
