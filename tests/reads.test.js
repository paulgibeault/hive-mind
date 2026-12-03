/* Clean reads and the Pure seal (#03): a move is clean only if what it
 * uncapped was proven safe before the tap. reads.js is pure, so this drives
 * it with real core states, playing the moves the way main.js's act() does. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../core.js';
import * as Reads from '../reads.js';

/* act() in main.js, minus the DOM: read the move and the proof before the
 * tap, apply it, and tally it unless it stung. */
function play(s, reads, i) {
  const move = Reads.moveAt(s, i);
  const proven = move ? C.provenNow(s) : null;
  if (!C.tap(s, i)) return { reads, move: null };
  if (move && s.phase !== 'lost') return { reads: Reads.tally(reads, Reads.classify(move, proven)), move, proven };
  return { reads, move, proven };
}

/* The PlayProposed state from the design canvas (see tests/solver.test.js). */
const PLAY_PROPOSED =
  'cccwwcccwccwwcccwcccwccccccccccwwwcwccwc3cwcccwc1m22wccc11011ccc110001mcw10001cccc11001mccw101ccccm201w1cc100110cm100000';
function playProposed() {
  const s = C.newGame('clover', 7);
  [...PLAY_PROPOSED].forEach((ch, i) => {
    if (/\d/.test(ch)) s.open[i] = 1;
    if (ch === 'm') s.mark[i] = C.MARK_G;
  });
  return s;
}

test('tapping a proven-safe cell counts as clean and keeps the frame Pure', () => {
  const s = playProposed();
  assert.ok(C.provenNow(s).safe.has(94));
  const { reads, move } = play(s, Reads.fresh(), 94);
  assert.deepEqual(move, { type: 'reveal', cell: 94, targets: [94] });
  assert.deepEqual(reads, { clean: 1, lucky: 0, hints: 0, puffs: 0 });
  assert.ok(Reads.isPure(reads));
  assert.equal(Reads.railLine(reads), '1 clean · pure');
});

test('tapping an unproven safe cell counts as lucky and clears Pure', () => {
  const s = playProposed();
  const p = C.provenNow(s);
  const lucky = s.cells.findIndex((c, i) => c === C.EMPTY && !s.open[i] && !s.mark[i] && !p.safe.has(i));
  assert.ok(lucky >= 0);
  const { reads } = play(s, Reads.fresh(), lucky);
  assert.equal(s.phase, 'play');
  assert.deepEqual(reads, { clean: 0, lucky: 1, hints: 0, puffs: 0 });
  assert.ok(!Reads.isPure(reads));
  assert.equal(Reads.railLine(reads), '0 clean · assisted');
});

/* A sweep in a real frame: an uncapped number with all its hazards marked
 * (truthfully) and at least two capped safe neighbours, `unproven` of which
 * the clues on screen don't prove. */
function sweepable(hive, seed, unproven) {
  const s = C.newGame(hive, seed);
  const nb = C.nbrsOf(s.cols, s.rows);
  for (let c = 0; c < s.cells.length; c++) {
    if (!s.open[c] || s.broken[c] || s.shown[c] + s.shownH[c] === 0) continue;
    const hidden = nb[c].filter((j) => !s.open[j]);
    const safe = hidden.filter((j) => s.cells[j] === C.EMPTY);
    if (safe.length < 2) continue;
    const t = structuredClone(s);
    for (const j of hidden) if (t.cells[j] !== C.EMPTY) t.mark[j] = t.cells[j] === C.Q ? C.MARK_Q : C.MARK_G;
    const p = C.provenNow(t);
    if (safe.filter((j) => !p.safe.has(j)).length === unproven) return { s: t, c, safe };
  }
  return null;
}

test('a sweep with one unproven target counts as lucky; a fully proven one is clean', () => {
  let lucky = null, clean = null;
  for (let seed = 1; seed < 400 && !(lucky && clean); seed++) {
    lucky ||= sweepable('clover', seed, 1);
    clean ||= sweepable('clover', seed, 0);
  }
  assert.ok(lucky && clean, 'found both kinds of sweep');

  let r = play(lucky.s, Reads.fresh(), lucky.c);
  assert.equal(r.move.type, 'sweep');
  assert.deepEqual([...r.move.targets].sort(), [...lucky.safe].sort());
  assert.notEqual(lucky.s.phase, 'lost', 'the marks were true, so the sweep is safe');
  assert.deepEqual(r.reads, { clean: 0, lucky: 1, hints: 0, puffs: 0 });
  assert.ok(!Reads.isPure(r.reads));

  r = play(clean.s, Reads.fresh(), clean.c);
  assert.equal(r.move.type, 'sweep');
  assert.deepEqual(r.reads, { clean: 1, lucky: 0, hints: 0, puffs: 0 });
});

test('marks and dead taps are not moves', () => {
  const s = playProposed();
  assert.equal(Reads.moveAt(s, 49), null, 'a marked cell is protected');
  assert.equal(Reads.moveAt(s, 75), null, 'an uncapped 0 has nothing to sweep');
  const { reads, move } = play(s, Reads.fresh(), 49);
  assert.equal(move, null);
  assert.deepEqual(reads, Reads.fresh());
});

test('a stinging tap is not counted; it ends the run instead', () => {
  const s = playProposed();
  s.mark[49] = C.NONE;
  const { reads } = play(s, Reads.fresh(), 49);
  assert.equal(s.phase, 'lost');
  assert.deepEqual(reads, Reads.fresh());
});

test('a solver-driven clear is Pure; one lucky uncap on the way is not', () => {
  for (const h of C.HIVES) {
    const s = C.newGame(h.id, 11);
    let reads = Reads.fresh();
    while (s.phase === 'play') {
      const [i] = C.provenNow(s).safe;
      assert.ok(i !== undefined, `${h.id}: the promise — something is always provable`);
      ({ reads } = play(s, reads, i));
    }
    assert.equal(s.phase, 'won');
    assert.ok(Reads.isPure(reads), h.id);
    assert.equal(reads.lucky, 0);
    assert.ok(reads.clean > 0);
  }
  const s = C.newGame('clover', 11);
  const p = C.provenNow(s);
  const guess = s.cells.findIndex((c, i) => c === C.EMPTY && !s.open[i] && !p.safe.has(i));
  let { reads } = play(s, Reads.fresh(), guess);
  while (s.phase === 'play') ({ reads } = play(s, reads, [...C.provenNow(s).safe][0]));
  assert.equal(s.phase, 'won');
  assert.equal(reads.lucky, 1);
  assert.ok(!Reads.isPure(reads));
});

test('resuming keeps the counters; a save from before clean reads cannot be Pure', () => {
  const s = C.newGame('apple', 3);
  const saved = JSON.parse(JSON.stringify({ s, reads: { clean: 7, lucky: 0, hints: 0, puffs: 0 } }));
  assert.deepEqual(Reads.restore(saved.reads, saved.s), { clean: 7, lucky: 0, hints: 0, puffs: 0 });
  assert.ok(Reads.isPure(Reads.restore(saved.reads, saved.s)));
  // an old save with moves already played: its history is unknown, so not Pure
  const old = { ...s, moves: 5 };
  const r = Reads.restore(undefined, old);
  assert.equal(r.untracked, true);
  assert.ok(!Reads.isPure(r));
  assert.equal(Reads.railLine(r), '0 clean · assisted');
  // and it stays that way across the next save and resume
  assert.ok(!Reads.isPure(Reads.restore(JSON.parse(JSON.stringify(Reads.tally(r, 'clean'))), old)));
  // an old save with no move yet has nothing to account for
  assert.deepEqual(Reads.restore(undefined, { ...s, moves: 0 }), Reads.fresh());
  // junk in the counters reads as zero rather than breaking the rail
  assert.deepEqual(Reads.restore({ clean: 'x', lucky: -2 }, s), Reads.fresh());
});

// ── the sting lesson (#04) ──────────────────────────────────────────────────

/* Tap i the way act() does and, if it stung, ask for the lesson. */
function sting(s, i) {
  const r = play(s, Reads.fresh(), i);
  assert.equal(s.phase, 'lost', `tapping ${i} stung`);
  return Reads.lesson(s, r.move, r.proven);
}

test('pinned example (PlayProposed, Clover Field seed 7): tapping 49 is the proven-guard case, ring [48]', () => {
  const s = playProposed();
  s.mark[49] = C.NONE;               // the canvas marks it; the lesson is for tapping it anyway
  const l = sting(s, 49);
  assert.equal(l.kind, 'proven-guard');
  assert.deepEqual(l.clues, [48]);
  assert.equal(l.stung, 49);
  assert.deepEqual(l.rings, [{ i: 48, color: 'honey' }, { i: 49, color: 'red' }]);
  // 48 is a 1 whose only capped neighbour was 49: the specific sentence
  assert.equal(l.text, 'This 1 had just one capped neighbour, the cell you uncapped.');
});

test('a forced guess that stings says so and shows a cell from provenNow().safe', () => {
  const s = playProposed();
  const before = C.provenNow(s);
  const guess = s.cells.findIndex((c, i) => c !== C.EMPTY && !s.mark[i] && !before.guard.has(i));
  assert.ok(guess >= 0);
  const l = sting(s, guess);
  assert.equal(l.kind, 'guess');
  assert.equal(l.text, 'That was a guess, and nothing proved it either way. This cell was safe to open:');
  assert.ok(before.safe.has(l.safeHint));
  assert.equal(l.safeHint, [...before.safe][0], 'the first proven-safe cell');
  assert.deepEqual(l.rings, [{ i: l.safeHint, color: 'safe' }, { i: guess, color: 'red' }]);
  assert.deepEqual(l.clues, []);
});

test('a sweep over a wrong mark rings its source number', () => {
  let found = null;
  for (let seed = 1; seed < 200 && !found; seed++) {
    const s = C.newGame('clover', seed);
    const nb = C.nbrsOf(s.cols, s.rows);
    const c = s.open.findIndex((o, i) => o && s.shown[i] >= 1 && nb[i].some((j) => !s.open[j] && s.cells[j] === C.EMPTY));
    if (c < 0) continue;
    // the mark goes on a safe cell instead of one of the guards
    const guards = nb[c].filter((j) => s.cells[j] === C.G);
    for (const j of guards.slice(1)) s.mark[j] = C.MARK_G;
    s.mark[nb[c].find((j) => !s.open[j] && s.cells[j] === C.EMPTY)] = C.MARK_G;
    found = { s, c };
  }
  const { s, c } = found;
  const l = sting(s, c);
  assert.equal(l.kind, 'wrong-mark');
  assert.deepEqual(l.clues, [c]);
  assert.equal(l.text, 'A mark was on a safe cell, so the sweep trusted it.');
  assert.deepEqual(l.rings, [{ i: c, color: 'honey' }, { i: s.stung, color: 'red' }]);
  assert.equal(s.cells[s.stung], C.G);
});

test('specific sentences only for a full one-clue proof; everything else gets the generic line', () => {
  // Every proven guard in many mid-game states of every hive: tap it, read
  // the lesson, and check the sentence against the proof's shape.
  const seen = { one: 0, many: 0, generic: 0, queen: 0 };
  for (const h of C.HIVES) {
    for (let seed = 1; seed <= 12; seed++) {
      const base = C.newGame(h.id, seed);
      const nb = C.nbrsOf(base.cols, base.rows);
      // play part of the frame cleanly, so plenty of guards are proven
      for (let k = 0; k < 25 && base.phase === 'play'; k++) {
        const [i] = C.provenNow(base).safe;
        if (i === undefined || C.safeLeft(base) < 3) break;
        C.tap(base, i);
      }
      if (base.phase !== 'play') continue;
      for (const [g, kind] of C.provenNow(base).guard) {
        const s = structuredClone(base);
        const l = sting(s, g);
        assert.equal(l.kind, 'proven-guard');
        assert.equal(s.cells[g], kind === C.QUEEN ? C.Q : C.G);
        const generic = `These numbers proved a ${kind === C.QUEEN ? "queen's guard" : 'guard'} was sleeping there.`;
        if (kind === C.QUEEN) seen.queen++;
        const [c] = l.clues;
        const full = l.clues.length === 1 && !s.broken[c] && !C.isScout(s, c)   // a Scout's proof is generic (#12)
          && s.shown[c] + s.shownH[c] === nb[c].filter((j) => j === g || !s.open[j]).length;
        if (!full) { assert.equal(l.text, generic); seen.generic++; continue; }
        const n = s.shown[c] + s.shownH[c];
        assert.match(l.text, n === 1 ? /^This (amber |red )?1 had just one capped neighbour, the cell you uncapped\.$/
          : /^This (amber |red )?\d had just \w+ capped neighbours, so every one of them hid a (guard|queen's guard), the cell you uncapped too\.$/);
        seen[n === 1 ? 'one' : 'many']++;
      }
    }
  }
  assert.ok(seen.one && seen.many && seen.generic && seen.queen, JSON.stringify(seen));
});

// ── Scouts (#12) ────────────────────────────────────────────────────────────

test('Scouts: a tap on one names a sweep over its range, a sting proved by one gets the generic sentence', () => {
  const s = C.newGame('sunflower', 7);
  const sc = s.scout.findIndex((v, i) => v && !s.open[i]);
  assert.deepEqual(Reads.moveAt(s, sc), { type: 'reveal', cell: sc, targets: [sc] }, 'capped: an ordinary reveal');
  const { move } = play(s, Reads.fresh(), sc);
  assert.ok(move && s.open[sc]);
  const range = C.ring2Of(s.cols, s.rows)[sc];
  assert.deepEqual(Reads.moveAt(s, sc), { type: 'sweep', cell: sc, targets: range.filter((j) => !s.open[j]) }, 'uncapped: a sweep over its range');
  const g = C.ring2Of(s.cols, s.rows)[sc].find((j) => s.cells[j] === C.G);
  assert.equal(Reads.sentence(s, sc, g, C.GUARD), null);
});

test('Sunflower Field: a solver-driven clear is Pure, every move clean', () => {
  for (const seed of [3, 11, 29]) {
    const s = C.newGame('sunflower', seed);
    let reads = Reads.fresh();
    while (s.phase === 'play') {
      const [i] = C.provenNow(s).safe;
      assert.ok(i !== undefined, `sunflower/${seed}: something is always provable`);
      ({ reads } = play(s, reads, i));
    }
    assert.equal(s.phase, 'won');
    assert.ok(Reads.isPure(reads));
  }
});
