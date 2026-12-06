import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORNERS,
  GUARD,
  KING,
  RAIDER,
  THRONE,
  analyzeThreats,
  decodeSaga,
  encodeSaga,
  opening,
  playPosition,
  positionKey,
  targets,
} from '../src/engine.js';
import { freshSession, applyMove } from '../src/session.js';
import { chooseHint, chooseMove, evalToWinProb, zobristHash } from '../src/ai.js';

function position(turn, raiders, guards, king) {
  const board = new Uint8Array(121);
  raiders.forEach((i) => {
    board[i] = RAIDER;
  });
  guards.forEach((i) => {
    board[i] = GUARD;
  });
  board[king] = KING;
  return { board, turn, result: null, last: null };
}

function move(state, from, to) {
  const next = playPosition(state, { from, to });
  assert.ok(next, 'expected legal move ' + from + ' -> ' + to);
  return next;
}

test('opening matches the 11x11 Fetlar setup', () => {
  const { board, turn } = opening();
  assert.equal(turn, RAIDER);
  assert.equal(board.filter((p) => p === RAIDER).length, 24);
  assert.equal(board.filter((p) => p === GUARD).length, 12);
  assert.equal(board[THRONE], KING);
  for (const corner of CORNERS) assert.equal(board[corner], 0);
});

test('movement respects blockers, reserved squares and passage through empty throne', () => {
  const s = position(RAIDER, [57, 1], [63], 81);
  const destinations = targets(s.board, 57);
  assert.ok(!destinations.includes(THRONE) && destinations.includes(61));
  assert.ok(!destinations.includes(63) && !destinations.includes(64));
  assert.ok(!targets(s.board, 1).includes(0));
  assert.equal(playPosition(s, { from: 63, to: 62 }), null);
  assert.equal(playPosition(s, { from: 57, to: 69 }), null);
});

test('custodial captures support multi-capture and safe voluntary entry', () => {
  const s = position(RAIDER, [12, 32, 36], [33, 35], 85);
  const one = move(s, 12, 34);
  assert.deepEqual(one.last.captures, [35]);
  assert.equal(one.board[33], GUARD);

  const p = position(RAIDER, [15, 35, 39], [36, 38], 85);
  assert.deepEqual(move(p, 15, 37).last.captures.sort((a, b) => a - b), [36, 38]);

  const entrant = position(GUARD, [36, 38], [15], 85);
  assert.equal(move(entrant, 15, 37).board[37], GUARD);
});

test('vacant corners and throne act as hostile anvils for soldiers', () => {
  assert.equal(move(position(RAIDER, [24], [1], 85), 24, 2).board[1], 0);
  assert.equal(move(position(RAIDER, [36], [59], 85), 36, 58).board[59], 0);
  assert.equal(move(position(RAIDER, [36], [59], 60), 36, 58).board[59], GUARD);
});

test('king captures normally and wins only upon reaching a corner', () => {
  assert.equal(move(position(GUARD, [35], [36], 12), 12, 34).board[35], 0);
  const s = position(GUARD, [25], [], 12);
  const edge = move(s, 12, 1);
  assert.equal(edge.result, null);
  assert.deepEqual(move(position(GUARD, [25], [], 1), 1, 0).result, { winner: GUARD, reason: 'escape' });
});

test('king requires 4 closed sides inland (throne counts) or 3 at the edge', () => {
  assert.equal(move(position(RAIDER, [49, 59, 61, 93], [], 60), 93, 71).result.reason, 'capture');
  assert.equal(move(position(RAIDER, [59, 61, 93], [], 60), 93, 71).result, null);
  assert.equal(move(position(RAIDER, [38, 48, 52], [], 49), 52, 50).result.reason, 'capture');
  assert.equal(move(position(RAIDER, [2, 4, 36], [], 3), 36, 14).result.reason, 'capture');
});

test('side without legal moves loses as blocked', () => {
  const trapped = position(GUARD, [24], [13, 23, 25, 46], 95);
  const next = move(trapped, 46, 35);
  assert.equal(next.result.reason, 'blocked');
  assert.equal(playPosition(next, { from: 24, to: 35 }), null);
});

test('third identical position with same turn is drawn', () => {
  const state = position(RAIDER, [12], [90], 60);
  let session = { ...freshSession(), history: [{ state, counts: { [positionKey(state)]: 1 } }] };
  for (const [from, to] of [
    [12, 13],
    [90, 91],
    [13, 12],
    [91, 90],
    [12, 13],
    [90, 91],
    [13, 12],
    [91, 90],
  ]) {
    session = applyMove(session, { from, to });
    assert.ok(session);
    if (session.cursor < 8) assert.equal(session.history[session.cursor].state.result, null);
  }
  assert.equal(session.history[session.cursor].state.result.reason, 'repeat');
});

test('threat analyzer detects 1-move king escape and 3/4 encirclement critical square', () => {
  const escapeState = position(GUARD, [25], [], 1);
  const t1 = analyzeThreats(escapeState);
  assert.ok(t1.kingEscapePaths.some((p) => p.movesAway === 1 && p.corner === 0));

  const dangerState = position(RAIDER, [49, 59, 61, 93], [], 60);
  const t2 = analyzeThreats(dangerState);
  assert.equal(t2.kingSurroundCount, 3);
  assert.equal(t2.criticalSquare, 71);
});

test('zobrist hash is deterministic and distinguishes side to move', () => {
  const s1 = opening();
  const s2 = { ...s1, turn: GUARD };
  assert.deepEqual(zobristHash(s1.board, s1.turn), zobristHash(s1.board, s1.turn));
  assert.notDeepEqual(zobristHash(s1.board, s1.turn), zobristHash(s2.board, s2.turn));
});

for (const level of ['easy', 'medium', 'hard', 'master']) {
  test(`${level} bot plays legal opening and finds immediate win for both sides`, () => {
    const s = opening();
    assert.ok(playPosition(s, chooseMove(s, level)));
    for (const p of [position(GUARD, [25], [], 1), position(RAIDER, [49, 59, 61, 93], [], 60)]) {
      const next = playPosition(p, chooseMove(p, level));
      assert.equal(next.result.winner, p.turn);
    }
  });
}

test('chooseHint returns a legal move, winProb and Russian explanation', () => {
  const s = position(GUARD, [25], [], 1);
  const hint = chooseHint(s);
  assert.ok(hint);
  assert.equal(hint.move.from, 1);
  assert.ok(CORNERS.has(hint.move.to));
  assert.equal(playPosition(s, hint.move).result.winner, GUARD);
  assert.ok(hint.reason.length > 10);
  assert.ok(evalToWinProb(hint.score) >= 90);
});

test('encodeSaga and decodeSaga round-trip cleanly and reject invalid input', () => {
  const moves = [
    { from: 3, to: 14 },
    { from: 49, to: 48 },
    { from: 113, to: 102 },
  ];
  const encoded = encodeSaga(moves, GUARD, 'master', 'local');
  const decoded = decodeSaga(encoded);
  assert.deepEqual(decoded, { human: GUARD, level: 'master', mode: 'local', moves });
  assert.equal(decodeSaga('!!!invalid!!!'), null);
});
