# Hive Mind — design

*2026-09-28. "I want to add a variant of minesweeper to the fleet. How can we
make it our own?" Paul picked all of the proposal: hex grid, rule twists, no
forced guesses, a daily frame, and paired play (race, split sight, minelayer
duel).*

Design stance, in one paragraph: classic minesweeper's flaw is the forced
guess, the 50/50 at the end that makes a loss feel like bad luck rather than
a mistake. So the one promise here is **every frame can be finished by logic
alone**. Everything else hangs off that promise. Hexes change the deductions.
Each hive adds exactly one idea. Because the promise needs a solver, and the
solver needs frames that are the same on every device, one seed means one
frame everywhere. That gives the Daily Frame, shared codes, and every paired
mode.

## The translation

| Classic | Here |
|---|---|
| board | a **frame** of honeycomb, pointy-top hexes in odd-r offset rows |
| mine | a sleeping **guard** bee (and, in Apple Orchard, the **queen's guard**) |
| hidden cell | a honey-gold **cap**; uncapped comb is dark and holds its number |
| flag | a **mark**: an amber disc (guard) or a red square (queen's guard). The two differ in shape as well as colour |
| first-click safety | the **opening**: every frame ships with a zero near the middle already uncapped |
| chord | **sweep**: tap an uncapped number whose marks are placed to uncap the rest |
| lose | **stung** |
| win | **honey taken**; the guards sleep on, sealed under dark wax |

## Hives: one idea each

| Hive | Frame | Hazards | The idea |
|---|---|---|---|
| Clover Field (`clover`) | 8 × 15 | 23 guards | hexes: six neighbours, not eight |
| Apple Orchard (`apple`) | 9 × 18 | 18 guards + 13 queen's guards | two kinds, each counted separately. A cell reads e.g. amber **2** and a red boxed **1**. You mark the kind, and a sweep only trusts marks of the right kind |
| Wildflowers (`wildflowers`) | 9 × 18 | 26 guards, 12 broken cells | some comb is **broken**: safe, but it tells you nothing. An uncapped broken cell shows its break and no number, never floods, and can't be swept. Capped, it looks like any other cap |

Sizes fill a portrait phone: the frame is width-bound at 8–9 cells across,
which keeps each cell about 40 px, a comfortable tap target. Densities (about
19%) are **first guesses to tune by playtest**. Stacking the ideas, such as a
broken Apple Orchard, is an easy later hive: broken comb is just a missing
clue, which the solver already understands.

### The Queen's Frame (`queen`, #10): the weekly stacked hive

| Hive | Frame | Hazards | Smoker |
|---|---|---|---|
| Queen's Frame (`queen`) | 9 × 20 | 21 guards + 12 queen's guards, 10 broken cells | 2 puffs |

Apple Orchard's two kinds on Wildflowers' broken comb. It is `hidden` in
`HIVES`: the hive selector and the daily rotation never offer it, but it
generates, plays, records (`time-queen`, `pure-time-queen`), fills a jar of
dark royal honey and parses (`QU-…` codes) like any other hive. Nine wide,
not ten: ten columns put a cell under 40 px on a 390 px phone (the frame's
side margins are 4 px on a phone so nine columns clear 40 px).

One frame a **frame week**, which runs from Sunday 00:00 local to the next
Sunday and is named by the ISO week of its Monday (`week.js`: `frameWeek(date)
= isoWeek(date + 1 day)`); the seed is `hashU32('queen-' + week)`, so the same
week is the same frame on every device. It is open all week, from its own menu
strip ("Queen's Frame · Sundays"), which shows the week's state: open, or
cleared with its time and seal, and how long until the next frame.
`Arcade.stats('weekly')` keeps each week's best clear. Densities were measured
over 1,000 seeds (median 8 tries, max 89, about 1.5 ms a frame on a laptop).

### Sunflower Field (`sunflower`, #12): Scouts

| Hive | Frame | Hazards | The idea |
|---|---|---|---|
| Sunflower Field (`sunflower`) | 9 × 18 | 32 guards, 8 Scouts | some comb is a **Scout**: its number counts the guards **two steps out** (its *range*, up to 18 cells), not just the six neighbours |

- A Scout is a safe cell. Capped, it looks like any cap (nothing tells it
  apart before the tap); uncapped, it has a **double rim** and its number in a
  lighter weight, a 0 included. It never floods, but it **can be swept over
  its range**: tap it once its marks account for its number and every
  unmarked capped cell up to two steps out uncaps (the light runs the inner
  ring, then the outer). If the marks don't add up it shakes, like a plain
  number.
- Any tap on an uncapped number — swept or not — washes every cell it
  counts for a second (its six neighbours, or a Scout's range), so a
  player can see a number's reach.
- `core.js` keeps `scout[]` per frame (saves from before #12 have none: no
  Scouts), `ring2Of()` (cached like `nbrsOf`), and `clueOf()` returns
  `{ guards, queens, over }` for a Scout. Scouts are placed after everything
  else is drawn, so no other hive's frames moved. Scouts go only in one-kind
  hives: their reading is one number.
- The solver reads a clue's `over` (default: the neighbours) wherever it
  read the neighbours: `groups()`, `enumerate()`, the group key, and
  `minimalProof`'s clue adjacency and counterexample search. Wide clues join
  only once the plain ones are stuck (they merge groups, and a group past the
  node budget teaches nothing), and plain clues are walked first inside a
  group. With no Scout on the board the solver runs exactly as before.
- Densities were measured over seeds 1–1000: 32 guards with 8 Scouts runs at
  median 5 tries (max 40), under 1 ms a frame; about 4 frames in 5 can't be
  finished with their Scouts read as blank. `provenNow` on mid-game frames:
  p95 0.43 ms against Apple Orchard's 0.31 ms on a laptop
  (`tools/bench-proof.mjs`), inside #2's budget, so Scouts aren't capped.
- Consumers that assumed six neighbours: the hint's and the sting lesson's
  specific sentences are for plain numbers only (a proof with a Scout gets
  the generic line); "capped cells a clue touches" (hint ranking, the
  fallback's group) counts a Scout's range; a Scout's number dims as
  finished only once its whole range is open or marked (it reads only open
  cells and marks, like a plain one). Sound hears nothing new (`kind` is
  unchanged); Sunflower Field has its own instrument, a sun-warmed steel
  tongue drum, major pentatonic on G.
- Its honey is sunflower honey, golden and bright (`#f7c548 → #eaa92b`, a
  small seeded wobble like Clover's). Records `time-sunflower`,
  `pure-time-sunflower`; codes `SU-`.
- **The selector** lays the four hives out two by two so every name fits on
  one line at 390 px. `prefs.hive` is an index into the pickable hives;
  Sunflower Field is appended to `HIVES` after the Queen's Frame (hidden), so
  it is pickable index 3 and the first three keep 0–2. The pantry shows the
  pickable hives' shelves in selector order, then the Queen's Frame.
- **The daily rotation** (`core.dailyHive(date)`): a hive with `dailyFrom`
  joins the rotation on that date. Before Sunflower Field's (2026-11-01) the
  rotation is exactly the old one (day number mod 3), so no daily already
  dealt changes hive, including today's in the middle of the day of a deploy.
  From that date it leads, then the four take turns.

## Fairness: how "no guessing" is kept

`solver.js` is the promise. Every hidden cell carries a **domain**: the set of
things it might still be, out of {safe, guard, queen's guard}. The solver groups the
hidden cells that share clues and enumerates every assignment consistent with
those clues. Whatever holds in every assignment is known. A proven-safe cell
is uncapped, flood included, exactly as the player would, and the loop runs
again until nothing more follows.

- Enumeration is capped by a **node budget, not a clock**. Being stuck is
  therefore a property of the frame, and every device reaches the same
  verdict.
- `generate(hive, seed)` draws candidate frames from one seeded stream and
  keeps the first one the solver can finish. Over seeds 1–1000 the median
  is 3 tries for Clover Field, 2 for Apple Orchard and 7 for Wildflowers
  (max 25, 21 and 88 of the 4000 allowed), well under 2 ms a frame. A test
  holds Wildflowers to that budget. A frame is a pure function of (hive, seed).
- The solver is deliberately **stronger than a casual player**: it does full
  local enumeration, but ignores the global hazard count. "Solvable" means a
  careful player can always find the next move, not that it is obvious.
- Tests hold the solver to the truth: it never opens a hazard, never rules
  out a cell's real contents, matches brute force on a small frame, and stays
  sound on dense random frames it cannot finish.

## Decisions — 2026-09-28

1. **Name: Hive Mind.** It is honeycomb, and "hive mind" is exactly what
   split-sight co-op asks of two players. `gameId: hive-mind`, repo
   `~/work/hive-mind`.
2. **Solo first, built so paired play needs no rules change.** The rules
   (`core.js`, `solver.js`, `hex.js`) are pure and seeded, with no DOM and no
   clock. A repo gate enforces that.
3. **The opening ships uncapped**, rather than being built around the first
   tap. The first tap then can't choose the frame, which a daily or a race
   requires.
4. **Marks are the player's word.** A sweep over wrong marks stings, as in
   the classic. There is no separate penalty for a wrong-kind mark: the sweep
   is where it costs you.
5. **The Daily Frame** rolls at local midnight (`Arcade.daily`), and the hive
   rotates by day number, so each hive comes round every third day (every
   fourth from 2026-11-01, when Sunflower Field joins; #12). The best
   clear per date goes in `Arcade.stats('daily')`, and the menu shows a
   streak.
6. **Records**: `time-<hive>`, the fastest clear per hive (`duration-ms`,
   lower is better), which the launcher's Records sheet renders. Played/won
   counts go in `Arcade.stats('frames')`. Since #03, a **Pure** clear (no
   lucky uncaps, hints or smoke) also sets `pure-time-<hive>`, bumps a `pure`
   count in the same stat, and marks the daily entry `pure: true`.
   Since #09, every clear also fills a **jar** in `Arcade.stats('pantry')`
   (`pantry.js`: per hive the newest 200 jars whole, older ones as counts; a
   replayed code updates its jar). Its colour is `honey.js`'s
   `honeyColour(hive, seed)`, which also tints the win's pour and pitches the
   jar's clink. Old saves get no jars backfilled.
   Since #11, a jar also keeps the **pace** of the run that set its best
   time (`ghost.js`: the elapsed ms at each 5% past the opening, penalties
   included, stored as 38 base-36 characters relative to the jar's time;
   the newest-filled 50 jars per hive keep one, so 600 jars stay under
   50 KB). Replaying the code races that **ghost** on the rail's race bar
   (`race.js`, which P1 Race will reuse); "Show ghost" on the pause sheet
   (`prefs.ghost`) hides it, and a daily shows none until cleared once.
7. **Frame codes** (`AP-0000ABC`): the hive plus the seed in base 36, shown on
   the pause and win sheets (the rail's second line is the clean-read count
   since #03), and typed into the menu. This is racing
   before the network exists: say the code aloud and both start.

## Decisions — 2026-09-28 (design review)

1. **Hive names.** Meadow → **Clover Field** (`clover`), Orchard → **Apple
   Orchard** (`apple`), Wild → **Wildflowers** (`wildflowers`). Codes are
   `CL-`, `AP-`, `WI-`. Old `ME-` and `OR-` codes still parse, and open the
   same frame: the hive id isn't in the RNG. `hiveById()` maps old ids to
   new ones (core.js `OLD_IDS`, the one place they're named), so an old
   Orchard run never loads as Clover Field.
2. **No wasps.** The hazard is a **sleeping guard bee**: round, fuzzy, eyes
   shut. Apple Orchard's second kind is the **queen's guard**, the same bee
   in red with a small crown. Tagline: *"Uncap every safe cell. Leave the
   guards asleep."* "Stung" stays. Marks keep their shapes. On a win the
   guards stay sealed under dark wax; on a loss the bees are shown. A repo
   gate keeps "wasp" and "hornet" out of everything that ships.
3. **No lying cells.** Wildflowers' cracked cells (a number off by one)
   became **broken comb**: safe, with no number at all. `clueOf()` returns
   null for it, which the solver already reads as "no clue here", so the
   solver's cracked-clue branch is gone. The "never show a cracked 0" rule
   went with it.
4. **Twelve broken cells at 26 guards, not twenty at 31.** A blank tells you less than a crack
   did, so it costs the generator more. Measured over seeds 1–1000 at 31
   guards: 12 broken → median 60 tries (max 772); 8 → 17; 6 → **10** (max
   137); 5 → 8. Six was the most that kept the median at 10, which made
   broken comb rare. Fewer guards buys more of it: 26 guards with 12 broken
   runs at median 7 (max 88), and that is what ships (2026-09-30).
5. **Saves move to v2.** On boot, and after a save import, `migrate.js`
   (pure, tested) brings v1 data across: the run's hive and field names,
   `time-<id>` records, and the hive keys in `Arcade.stats('frames')` and
   `Arcade.stats('daily')`, keeping the better entry where old and new both
   exist. It is idempotent. A v1 Wild run is kept only if its frame is still
   solvable with its cracks read as broken comb; otherwise it is dropped
   rather than resumed into a guess. `prefs.hive` is an index and doesn't
   move.
6. **Old `WI-` codes open different frames now.** Broken comb changed how
   Wildflowers frames are drawn from a seed. Accepted before 1.0.
7. **The smoker (#08); saves move to v3.** Each hive config carries `puffs`
   (1 for all three). After a sting with a puff left, "Puff the smoker" calms
   the guard (`core.calm`): its cell is capped again with the right mark,
   +20 s goes on the clock, and the frame can't be Pure. The stung run is
   kept (with its lesson) so a reload can still puff; Same frame, New frame
   and Menu let it go. While a puff is left the stung board shows only the
   guard that stung — no other guards, no ✕ on wrong marks — since play may
   go on. v2 runs migrate with `puffs = 1`; a v2 save never held a stung run
   (a sting dropped it), so a non-`play` v2 run is let go.

## Controls

Tap uncaps, or sweeps a number (a Scout over its whole range); either way
the number's reach glows a moment. Two ways to mark:

- **Swipe** (the fast way): a sideways drag past 34 px. Right sets a guard;
  left a queen's guard in Apple Orchard, or clears where there are no
  queens. Swiping to the mark already there lifts it. Guides either side of
  the cell show what each way sets, chevrons flowing out to them; the mark
  rides the finger and the side it heads for arms.
- **Hold** (the simple way): past 380 ms the bubble turns slowly through the
  cell's marks, 850 ms each, starting with what a tap-mark would set (so a
  short hold still means "the next mark") and ending on the mark already
  there. Letting go places the one showing. The guides show faintly under a
  hold, so holding teaches the swipe.

Right-click cycles none → guard (→ queen's guard) → none, and the flag
button on the rail makes taps do the same. A press that drifts up or down
more than 12 px is dropped as a mis-touch. Keys: P / Esc to pause,
M to switch mark mode, H for the bee-line hint (Esc closes an open hint
before it pauses). The hint (#07, `hint.js`) rings the clues of one proven
move, then lights the move and says why; it costs +10 s and the Pure seal.
It points near the last cell tapped or marked; with none (a fresh or resumed
run) the smallest proof decides.

## Built (v0.0.x, 2026-09-28)

The rules and solver with unit tests (hex geometry, determinism, a pinned
frame, honest readings, solvability, marks, sweep, codes, save round-trip,
solver-vs-brute-force). Also: a canvas renderer; touch, mouse and keys;
menu, pause, won and stung sheets; the run saved on suspend and resumed
*paused*, with its clock (`Arcade.session`); records, stats, the daily and
its streak; frame codes; a first-pass sound pack (not auditioned); reduced
motion and power saver gating the cap fade and sting flash; fleet CI/CD; and
`tools/e2e.mjs`, which plays real frames through the pointer paths.

## Next — paired play (`Arcade.peer`)

All three modes start from the same place: both phones agree on (hive, seed)
through a small lobby frame, then each runs its own `core.js`. Every mode
stays optional: `status()` gates the menu row, and solo never waits on it.

### P1 — Race
Same frame on both phones, and first to clear wins. Messages are tiny:
`{ t: 'go', hive, seed, at }`, per-uncap progress (`{ t: 'p', left }`), and
`{ t: 'done', ms }` or `{ t: 'stung' }`. The rail shows the opponent's
cells-left as a thin comb bar. A sting doesn't end your race: you go again
on the same frame with the clock still running (a time penalty, not a loss),
which keeps both players in it. This follows sowduku's ready-gate pattern.

### P2 — Split sight (the headline mode)
One shared frame, two players. **Each phone shows the numbers of only half
the uncapped cells.** The partition is a seeded hash of the cell, so it is
the same on both phones and needs no messages. The other half shows as
uncapped but blank ("your partner can read this one"). Uncaps and marks are
shared (`{ t: 'u', i }`, `{ t: 'm', i, m }`) and applied through the same
`core.js` on both phones. A sting ends it for both.

- **Generation changes, and only there**: keep a frame only if the solver
  can finish it with the *pooled* clues AND cannot finish it with *either
  half alone*. The second condition is what makes talking mandatory rather
  than polite. The solver already takes `clueAt(i)`, so a half is just a
  masked `clueAt`.
- Conflict rule: uncaps are idempotent and the frame is deterministic, so
  message order can't split the state. Marks use last-writer-wins per cell.
- Voice is out of scope: players sit together or use a call. The game's job
  is to make them need it.

### P3 — Minelayer duel
Each player lays hazards on the other's frame, then both sweep at once.
Laying uses a budget, with the opening fixed by the game. The solver runs
live while laying and refuses a placement that would force a guess (the
"Laid" button stays disabled with a reason), so every duel frame is still
fair. The frame travels as `{ cells }` (under 200 bytes). Fastest clear wins,
and a sting costs time as in Race.

### Other owed work
- **Playtest tuning**: densities per hive, long-press timing, and how much
  broken comb Wildflowers wants (decision 4 above).
- **Sound**: the sound pass (#06) is rendered on the launcher's soundpack
  workbench (`tools/soundpack.config.json`, `tools/audition.js`) and levelled
  against `won` (`tools/sound-levels.mjs`); it still owes Paul's ten-minute
  listening test and a phone-speaker pass.
- **Juice, optional**: a sting could collapse the frame into sand with the
  `Arcade.sim.sand` kernel. It's decoration and waits until the modes exist.
- ~~A stacked hive~~ (the Queen's Frame, #10) and a **"hint" that explains** the
  next deduction, since the solver can already name the clues that prove a
  cell.
