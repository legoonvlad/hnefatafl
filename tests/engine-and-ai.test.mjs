import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIZE,
  CELLS,
  EMPTY,
  RAIDER,
  GUARD,
  KING,
  THRONE,
  CORNERS,
  opening,
  targets,
  playPosition,
  analyzeThreats,
  encodePosition,
  decodePosition,
  encodeSaga,
  decodeSaga,
} from '../src/engine.js';
import { chooseMove, chooseHint, evalToWinProb } from '../src/ai.js';

test('opening position has 24 raiders, 12 guards and 1 king on throne', () => {
  const s = opening();
  assert.equal(s.board.length, CELLS);
  assert.equal(s.board[THRONE], KING);
  assert.equal(s.turn, RAIDER);
  let r = 0;
  let g = 0;
  let k = 0;
  for (const p of s.board) {
    if (p === RAIDER) r++;
    else if (p === GUARD) g++;
    else if (p === KING) k++;
  }
  assert.equal(r, 24);
  assert.equal(g, 12);
  assert.equal(k, 1);
});

test('raider cannot land on throne or corners', () => {
  const s = opening();
  const b1 = 1;
  const moves = targets(s.board, b1);
  for (const c of CORNERS) {
    assert.equal(moves.includes(c), false);
  }
  assert.equal(moves.includes(THRONE), false);
});

test('custodial capture removes enemy piece and records capture', () => {
  const board = new Uint8Array(CELLS);
  board[THRONE] = KING;
  const gCell = 4 * SIZE + 4;
  const rLeft = 4 * SIZE + 3;
  const rRight = 4 * SIZE + 6;
  const rDest = 4 * SIZE + 5;
  board[gCell] = GUARD;
  board[rLeft] = RAIDER;
  board[rRight] = RAIDER;
  const s = { board, turn: RAIDER, last: null, result: null };
  const next = playPosition(s, { from: rRight, to: rDest });
  assert.ok(next);
  assert.ok(next.last.captures.includes(gCell));
  assert.equal(next.board[gCell], EMPTY);
});

test('king reaching corner wins for guards', () => {
  const board = new Uint8Array(CELLS);
  board[1] = KING; // b1
  board[11] = RAIDER;
  const s = { board, turn: GUARD, last: null, result: null };
  const next = playPosition(s, { from: 1, to: 0 }); // a1 corner
  assert.ok(next);
  assert.equal(next.result?.winner, GUARD);
});

test('saga and compact p1 position encode/decode roundtrip', () => {
  const s0 = opening();
  const m1 = chooseMove(s0, 'easy', []);
  assert.ok(m1);
  const r1 = playPosition(s0, m1);
  const code = encodeSaga([{ from: m1.from, to: m1.to }], RAIDER, 'easy', 'ai');
  const parsed = decodeSaga(code);
  assert.equal(parsed.moves.length, 1);
  assert.equal(parsed.moves[0].from, m1.from);
  assert.equal(parsed.moves[0].to, m1.to);
  assert.equal(r1.turn, GUARD);

  const posCode = encodePosition(r1, GUARD, 'master', 'local');
  assert.ok(posCode.startsWith('p1.') && posCode.length === 45);
  const posDecoded = decodePosition(posCode);
  assert.ok(posDecoded);
  assert.equal(posDecoded.human, GUARD);
  assert.equal(posDecoded.level, 'master');
  assert.equal(posDecoded.mode, 'local');
  assert.equal(posDecoded.state.turn, GUARD);
  assert.deepEqual(Array.from(posDecoded.state.board), Array.from(r1.board));
});

test('chooseHint and evalToWinProb return valid tactical output', () => {
  const s0 = opening();
  const hint = chooseHint(s0, []);
  assert.ok(hint && hint.move && typeof hint.move.from === 'number' && typeof hint.move.to === 'number');
  const prob = evalToWinProb(0);
  assert.equal(prob, 50);
  const threats = analyzeThreats(s0);
  assert.ok(threats && Array.isArray(threats.kingEscapePaths) && typeof threats.kingSurroundCount === 'number');
});

test('Copenhagen shield-wall captures edge group on flank or inward close, sparing king', () => {
  // Case A: edge-flanking move captures 2 guards on top edge
  const b1 = new Uint8Array(CELLS);
  b1[THRONE] = KING;
  b1[1] = GUARD;
  b1[2] = GUARD;
  b1[3] = RAIDER;
  b1[SIZE + 1] = RAIDER;
  b1[SIZE + 2] = RAIDER;
  b1[11] = RAIDER; // a10 moves to a11 (0) or actually a11 is corner! Let's use col 0 (corner) as hostile bracket:
  // Top edge: 0 is corner (hostile!), 1=GUARD, 2=GUARD, 3=EMPTY, 4=RAIDER moving to 3!
  b1[0] = EMPTY;
  b1[3] = EMPTY;
  b1[4] = RAIDER;
  b1[11] = EMPTY;
  const s1 = { board: b1, turn: RAIDER, last: null, result: null };
  const n1 = playPosition(s1, { from: 4, to: 3 });
  assert.ok(n1);
  assert.ok(n1.last.captures.includes(1));
  assert.ok(n1.last.captures.includes(2));
  assert.equal(n1.board[1], EMPTY);
  assert.equal(n1.board[2], EMPTY);

  // Case B: inward-closing move captures 2 guards while sparing KING in the wall
  const b2 = new Uint8Array(CELLS);
  b2[0] = EMPTY; // corner bracket
  b2[1] = GUARD;
  b2[2] = KING;
  b2[3] = GUARD;
  b2[4] = RAIDER; // right bracket
  b2[SIZE + 1] = RAIDER;
  b2[SIZE + 2] = RAIDER;
  b2[2 * SIZE + 3] = RAIDER; // moves up to SIZE + 3
  const s2 = { board: b2, turn: RAIDER, last: null, result: null };
  const n2 = playPosition(s2, { from: 2 * SIZE + 3, to: SIZE + 3 });
  assert.ok(n2);
  assert.ok(n2.last.captures.includes(1));
  assert.ok(n2.last.captures.includes(3));
  assert.equal(n2.last.captures.includes(2), false);
  assert.equal(n2.board[2], KING);
});

test('Copenhagen King capture requires 4 raiders or 3 + empty throne, never board edge', () => {
  // King on top edge (sq 5) surrounded by 3 raiders -> safe! (guard at sq 90 keeps white mobile)
  const bEdge = new Uint8Array(CELLS);
  bEdge[5] = KING;
  bEdge[4] = RAIDER;
  bEdge[6] = RAIDER;
  bEdge[2 * SIZE + 5] = RAIDER;
  bEdge[90] = GUARD;
  const sEdge = { board: bEdge, turn: RAIDER, last: null, result: null };
  const nEdge = playPosition(sEdge, { from: 2 * SIZE + 5, to: SIZE + 5 });
  assert.ok(nEdge);
  assert.equal(nEdge.result, null);
  assert.equal(nEdge.board[5], KING);

  // King adjacent to empty throne (sq 49, above THRONE=60) surrounded on 3 sides -> captured!
  const bThrone = new Uint8Array(CELLS);
  bThrone[49] = KING;
  bThrone[48] = RAIDER;
  bThrone[50] = RAIDER;
  bThrone[37] = RAIDER;
  const sThrone = { board: bThrone, turn: RAIDER, last: null, result: null };
  const nThrone = playPosition(sThrone, { from: 37, to: 38 });
  assert.ok(nThrone);
  assert.equal(nThrone.result?.winner, RAIDER);
  assert.equal(nThrone.result?.reason, 'capture');
});

test('Copenhagen edgefort and encircled victory conditions trigger accurately', () => {
  // Edge fort on top edge: King at 2, empty pocket at 1, guards at 3, 12, 13, 14, 15?
  // Wait: pocket {1, 2}, neighbors of 1: {0(need guard or wall!), 2, 12}; neighbors of 2: {1, 3, 13}.
  // If 0=GUARD, 1=EMPTY, 2=KING, 3=GUARD, 12=GUARD, 13=GUARD:
  // Wait: wall = {0, 3, 12, 13}. Are all wall guards safe?
  // 0: up=undef, left=undef -> safeV & safeH? Wait: left=undef, right=1(pocket) -> safeH=true!
  // 3: left=2(pocket), right=4(empty) -> not safeH; up=undef, down=14(if 14=GUARD) -> safeV=true!
  // 12: left=11(if 11=GUARD) & right=13(GUARD) -> safeH=true!
  // 13: left=12(GUARD) & right=14(GUARD) -> safeH=true!
  // Edge fort on top edge (away from corner): pocket {5=KING, 6=EMPTY}, wall {4, 7, 16, 17}
  const bFort = new Uint8Array(CELLS);
  bFort[4] = GUARD;
  bFort[5] = KING;
  bFort[6] = EMPTY;
  bFort[8] = GUARD; // moves to 7 to seal the fort
  bFort[14] = GUARD;
  bFort[15] = GUARD;
  bFort[16] = GUARD;
  bFort[17] = GUARD;
  bFort[18] = GUARD;
  bFort[19] = GUARD;
  bFort[90] = RAIDER;
  const sFort = { board: bFort, turn: GUARD, last: null, result: null };
  const nFort = playPosition(sFort, { from: 8, to: 7 });
  assert.ok(nFort);
  assert.equal(nFort.result?.winner, GUARD);
  assert.equal(nFort.result?.reason, 'edgefort');

  // Encircled: all white pieces surrounded inside a ring of raiders
  const bEnc = new Uint8Array(CELLS);
  bEnc[THRONE] = KING;
  bEnc[49] = RAIDER;
  bEnc[71] = RAIDER;
  bEnc[59] = RAIDER;
  bEnc[61] = GUARD;
  // Ring around {60, 61} = {49, 71, 59} + {50, 72, 62}:
  bEnc[50] = RAIDER;
  bEnc[72] = RAIDER;
  bEnc[63] = RAIDER; // moves to 62 to seal enclosure
  const sEnc = { board: bEnc, turn: RAIDER, last: null, result: null };
  const nEnc = playPosition(sEnc, { from: 63, to: 62 });
  assert.ok(nEnc);
  assert.equal(nEnc.result?.winner, RAIDER);
  assert.equal(nEnc.result?.reason, 'encircled');
});
