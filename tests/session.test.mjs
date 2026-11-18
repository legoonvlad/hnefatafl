import test from 'node:test';
import assert from 'node:assert/strict';
import { RAIDER, GUARD, KING, opening, positionKey } from '../src/engine.js';
import { freshSession, takeTurn, currentCounts, undoTurn, readSession, storeSession } from '../src/session.js';

const v1 = 'hnefatafl.sanctuary.v1', v2 = 'hnefatafl.sanctuary.v2';
function memory() {
  const values = new Map();
  return { getItem:k => values.get(k) ?? null, setItem:(k,v) => values.set(k,v), removeItem:k => values.delete(k) };
}
function fixture(raiders, guards, king) {
  const board = new Uint8Array(121);
  for (const n of raiders) board[n] = RAIDER;
  for (const n of guards) board[n] = GUARD;
  board[king] = KING;
  const state = { ...opening(), board };
  return { ...freshSession(), state, seen:{[positionKey(state)]:1} };
}
test('migrates legacy games and keeps only one undo point and the last enemy move', () => {
  const storage = memory(), moves = [{from:3,to:14},{from:50,to:51}];
  storage.setItem(v1,JSON.stringify({human:RAIDER,level:'hard',prefs:{sound:true},moves}));
  const migrated = readSession(storage);
  assert.equal(migrated.ply,2);
  assert.equal(migrated.lastOpponent.from,50);
  assert.equal(migrated.prefs.sound,true);
  assert.equal(migrated.level,'hard');
  assert(storeSession(migrated,storage)); assert.equal(storage.getItem(v1),null);
  const data = JSON.parse(storage.getItem(v2));
  assert(!('moves' in data) && !('history' in data) && !('undo' in data.undo));
  assert(Object.keys(data.seen).every(k => k.length === 42));
  const restored = readSession(storage);
  assert.deepEqual(restored,migrated);
  const before = undoTurn(restored);
  assert.equal(before.ply,0); assert.equal(before.undo,null); assert.equal(before.lastOpponent,null);
  assert.deepEqual(before.state.board,opening().board);
});
test('a capture resets repetition counts and undo restores the pre-capture counts', () => {
  const game = fixture([15,35,39],[36,38],85);
  const key = positionKey(game.state); game.seen[key] = 2;
  const capture = takeTurn(game,{from:15,to:37});
  assert.equal(capture.state.last.captures.length,2);
  assert.deepEqual(currentCounts(capture),{ [positionKey(capture.state)]:1 });
  const reply = takeTurn(capture,{from:85,to:84});
  const storage = memory();storeSession(reply,storage);
  const back = undoTurn(readSession(storage));
  assert.deepEqual(back.state,game.state);
  assert.deepEqual(currentCounts(back),{[key]:2});
});
test('threefold repetition survives save, reload and taking back the final reply', () => {
  const storage = memory();
  let game = fixture([12],[90],60);
  for (const [from,to] of [[12,13],[90,91],[13,12],[91,90],[12,13],[90,91],[13,12],[91,90]]) {
    game = takeTurn(game,{from,to}); assert(game); assert(game.tail.length<=2);
    storeSession(game,storage);game=readSession(storage);
  }
  assert.equal(game.state.result.reason,'repeat');
  const undone=undoTurn(game);assert.equal(undone.state.result,null);
  const replay=takeTurn(takeTurn(undone,{from:13,to:12}),{from:91,to:90});
  assert.equal(replay.state.result.reason,'repeat');
});
test('a defender cannot undo the bot opening, and their move preserves that reply', () => {
  const game=takeTurn(freshSession(GUARD),{from:3,to:14});
  assert.equal(game.undo,null); assert.equal(game.lastOpponent.from,3);
  const moved=takeTurn(game,{from:50,to:51});
  assert.deepEqual(moved.lastOpponent,game.lastOpponent);
  assert.deepEqual(undoTurn(moved).state,game.state);
});
