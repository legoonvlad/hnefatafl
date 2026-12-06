import test from 'node:test';
import assert from 'node:assert/strict';
import { GUARD, RAIDER, opening } from '../src/engine.js';
import {
  activeState,
  applyMove,
  canUndoSession,
  currentCounts,
  freshSession,
  importSagaString,
  exportSagaUrl,
  jumpToPly,
  readSession,
  stepUndo,
  storeSession,
} from '../src/session.js';

function memory() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
}

test('full chronicle supports scrubbing, branching, and undo in ai and local modes', () => {
  let s = freshSession(RAIDER, 'hard', undefined, 'ai');
  s = applyMove(s, { from: 3, to: 14 });
  s = applyMove(s, { from: 50, to: 51 });
  s = applyMove(s, { from: 113, to: 102 });
  assert.equal(s.cursor, 3);
  assert.equal(s.moves.length, 3);

  // Scrub back to ply 1 and branch with a different Guard move
  const scrubbed = jumpToPly(s, 1);
  assert.equal(scrubbed.cursor, 1);
  assert.equal(activeState(scrubbed).turn, GUARD);

  const branched = applyMove(scrubbed, { from: 50, to: 52 });
  assert.equal(branched.moves.length, 2);
  assert.equal(branched.cursor, 2);
  assert.equal(branched.moves[1].to, 52);

  // Undo in AI mode rewinds 2 plies when at human's turn
  const undoneAi = stepUndo(branched);
  assert.equal(undoneAi.cursor, 0);

  // Undo in local mode rewinds 1 ply
  let local = freshSession(RAIDER, 'medium', undefined, 'local');
  local = applyMove(local, { from: 3, to: 14 });
  local = applyMove(local, { from: 50, to: 51 });
  assert.equal(stepUndo(local).cursor, 1);
});

test('guard player cannot undo AI opening move at ply 1', () => {
  let s = freshSession(GUARD, 'medium', undefined, 'ai');
  s = applyMove(s, { from: 3, to: 14 }); // AI opening
  assert.equal(canUndoSession(s), false);
  s = applyMove(s, { from: 50, to: 51 }); // Human move
  assert.equal(canUndoSession(s), true);
  const undone = stepUndo(s);
  assert.equal(undone.cursor, 1);
});

test('persistence stores and restores full chronicle and migrates legacy v1 storage', () => {
  const storage = memory();
  storage.setItem(
    'hnefatafl.sanctuary.v1',
    JSON.stringify({
      human: RAIDER,
      level: 'hard',
      prefs: { sound: false },
      moves: [
        { from: 3, to: 14 },
        { from: 50, to: 51 },
      ],
    })
  );

  const migrated = readSession(storage);
  assert.equal(migrated.cursor, 2);
  assert.equal(migrated.level, 'hard');
  assert.equal(migrated.prefs.sound, false);
  assert.ok(storeSession(migrated, storage));

  const restored = readSession(storage);
  assert.equal(restored.moves.length, 2);
  assert.deepEqual(activeState(restored).board, activeState(migrated).board);
});

test('exportSagaUrl and importSagaString preserve entire game', () => {
  let s = freshSession(RAIDER, 'master', undefined, 'ai');
  s = applyMove(s, { from: 3, to: 14 });
  s = applyMove(s, { from: 50, to: 51 });
  const url = exportSagaUrl(s);
  const imported = importSagaString(url);
  assert.ok(imported);
  assert.equal(imported.moves.length, 2);
  assert.equal(imported.level, 'master');
  assert.deepEqual(activeState(imported).board, activeState(s).board);
  assert.ok(currentCounts(imported));
  assert.notEqual(activeState(imported).board, opening().board);
});
