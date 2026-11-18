import test from 'node:test';
import assert from 'node:assert/strict';
import { opening, targets, playPosition, RAIDER, GUARD, KING, THRONE, CORNERS, positionKey } from '../src/engine.js';
import { freshSession, takeTurn } from '../src/session.js';
import { chooseMove } from '../src/bot.js';

function position(turn, raiders, guards, king) {
  const board = new Uint8Array(121);
  raiders.forEach(i => { board[i] = RAIDER; });
  guards.forEach(i => { board[i] = GUARD; });
  board[king] = KING;
  return { board, turn, result: null, last: null };
}
function move(state, from, to) {
  const next = playPosition(state, { from, to });
  assert.ok(next, 'expected legal move ' + from + ' → ' + to);
  return next;
}
test('opening matches the 11 × 11 drawing', () => {
  const { board, turn } = opening();
  assert.equal(turn, RAIDER);
  assert.equal(board.filter(p => p === RAIDER).length, 24);
  assert.equal(board.filter(p => p === GUARD).length, 12);
  assert.equal(board[THRONE], KING);
  for (const corner of CORNERS) assert.equal(board[corner], 0);
});
test('movement respects blockers, reserved end squares and passage through the throne', () => {
  const s = position(RAIDER, [57, 1], [63], 81);
  const destinations = targets(s.board, 57);
  assert.ok(!destinations.includes(THRONE) && destinations.includes(61));
  assert.ok(!destinations.includes(63) && !destinations.includes(64));
  assert.ok(!targets(s.board, 1).includes(0));
  assert.equal(playPosition(s, { from: 63, to: 62 }), null);
  assert.equal(playPosition(s, { from: 57, to: 69 }), null);
});
test('one move can capture multiple soldiers, while stepping between enemies is safe', () => {
  const s = position(RAIDER, [12, 32, 36], [33, 35], 85);
  // Move down the B-file to B8 (34), trapping C8 against D8.
  // The A-file has no support beyond the edge, so A8 survives.
  const one = move(s, 12, 34);
  assert.deepEqual(one.last.captures, [35]);
  assert.equal(one.board[33], GUARD);
  const p = position(RAIDER, [15, 35, 39], [36, 38], 85);
  assert.deepEqual(move(p, 15, 37).last.captures.sort((a,b) => a-b), [36,38]);
  const entrant = position(GUARD, [36,38], [15], 85);
  assert.equal(move(entrant,15,37).board[37], GUARD);
});
test('vacant corners and throne support a soldier capture, the bare edge does not', () => {
  assert.equal(move(position(RAIDER,[24],[1],85),24,2).board[1],0);
  assert.equal(move(position(RAIDER,[36],[59],85),36,58).board[59],0);
  assert.equal(move(position(RAIDER,[36],[59],60),36,58).board[59],GUARD);
});
test('armed king captures and wins only upon reaching a corner', () => {
  assert.equal(move(position(GUARD,[35],[36],12),12,34).board[35],0);
  const s = position(GUARD,[25],[],12);
  const edge = move(s,12,1);
  assert.equal(edge.result,null);
  assert.deepEqual(move(position(GUARD,[25],[],1),1,0).result,{winner:GUARD,reason:'escape'});
});
test('king needs four directions inland, including a vacant throne, or three at the edge', () => {
  assert.equal(move(position(RAIDER,[49,59,61,93],[],60),93,71).result.reason,'capture');
  assert.equal(move(position(RAIDER,[59,61,93],[],60),93,71).result,null);
  assert.equal(move(position(RAIDER,[38,48,52],[],49),52,50).result.reason,'capture');
  assert.equal(move(position(RAIDER,[2,4,36],[],3),36,14).result.reason,'capture');
});
test('a side without moves loses and finished positions reject further input', () => {
  // The defender's move removes the last available attacker.
  const trapped = position(GUARD, [24], [13,23,25,46], 95);
  const next = move(trapped,46,35);
  assert.equal(next.result.reason,'blocked');
  assert.equal(playPosition(next, {from:24,to:35}),null);
});
test('third identical position with the same side to move is drawn', () => {
  const state = position(RAIDER,[12],[90],60);
  let session = { ...freshSession(), state, seen: { [positionKey(state)]: 1 } };
  for (const [from,to] of [[12,13],[90,91],[13,12],[91,90],[12,13],[90,91],[13,12],[91,90]]) {
    session = takeTurn(session,{from,to});
    assert.ok(session);
    if (session.ply < 8) assert.equal(session.state.result, null);
  }
  assert.equal(positionKey(state),positionKey(session.state));
  assert.equal(session.state.result.reason,'repeat');
});
for (const level of ['easy','medium','hard']) {
  test(level + ' bot plays legal openings and resolves immediate wins for both sides', () => {
    const s = opening(); assert.ok(playPosition(s, chooseMove(s,level)));
    for (const p of [position(GUARD,[25],[],1), position(RAIDER,[49,59,61,93],[],60)]) {
      const next = playPosition(p,chooseMove(p,level));
      assert.equal(next.result.winner,p.turn);
    }
  });
}
