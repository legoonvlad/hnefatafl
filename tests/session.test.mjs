import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_THEMES,
  freshSession,
  activeState,
  applyMove,
  canUndoSession,
  stepUndo,
  getCellRectPct,
  exportSagaUrl,
  importSagaString,
  readSession,
  storeSession,
} from '../src/session.js';
import { RAIDER, GUARD, THRONE } from '../src/engine.js';
import { chooseMove } from '../src/ai.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

test('freshSession has zero history/moves log bloat and supports bounded undo', () => {
  const s0 = freshSession(RAIDER, 'hard', { hints: false });
  assert.equal(s0.prefs.hints, false);
  assert.equal(s0.prefs.volume, 50);
  assert.equal('history' in s0, false);
  assert.equal('moves' in s0, false);
  assert.equal('coords' in s0.prefs, false);
  assert.ok(BOARD_THEMES.barrow);

  let sess = s0;
  for (let i = 0; i < 8; i++) {
    const m = chooseMove(activeState(sess), 'easy', []);
    assert.ok(m);
    sess = applyMove(sess, m);
  }
  assert.equal(sess.ply, 8);
  assert.ok(sess.undoStack.length <= 4);
  assert.equal(canUndoSession(sess), true);

  const sBack = stepUndo(sess);
  assert.ok(sBack.ply < 8);
});

test('prefs and compact v5 board persist without move logs', () => {
  const storage = createMemoryStorage();
  let s0 = freshSession(GUARD, 'master', { volume: 55 });
  const m1 = chooseMove(activeState(s0), 'easy', []);
  s0 = applyMove(s0, m1);
  storeSession(s0, storage);

  const raw = storage.getItem('hnefatafl.sanctuary.v7');
  assert.ok(raw && !raw.includes('"moves"'));
  const loaded = readSession(storage);
  assert.equal(loaded.prefs.volume, 55);
  assert.equal(loaded.human, GUARD);
  assert.equal(loaded.level, 'master');
  assert.equal(loaded.ply, 1);
});

test('exportSagaUrl and importSagaString roundtrip compact p1 position', () => {
  let sess = freshSession(RAIDER, 'easy');
  const m1 = chooseMove(activeState(sess), 'easy', []);
  sess = applyMove(sess, m1);

  const url = exportSagaUrl(sess);
  assert.ok(url.includes('#saga=p1.'));
  const imported = importSagaString(url, { hints: false });
  assert.ok(imported);
  assert.equal(imported.prefs.hints, false);
  assert.deepEqual(Array.from(activeState(imported).board), Array.from(activeState(sess).board));
});

test('getCellRectPct returns non-uniform calibrated stone coordinates', () => {
  const c0 = getCellRectPct(BOARD_THEMES.barrow, 0);
  const cMid = getCellRectPct(BOARD_THEMES.barrow, THRONE);
  const cLast = getCellRectPct(BOARD_THEMES.barrow, 120);
  assert.ok(c0.left === 0 && c0.top === 0);
  assert.ok(cMid.cx > 45 && cMid.cx < 55);
  assert.ok(Math.abs(cLast.left + cLast.width - 100) < 0.01);
  assert.ok(Math.abs(cLast.top + cLast.height - 100) < 0.01);
});
