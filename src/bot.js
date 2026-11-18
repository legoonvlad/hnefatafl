import { RAIDER, GUARD, KING, CORNERS, rays, allMoves, advance, positionKey } from './engine.js';

const MATE = 100000;
const cornerDistance = Array.from({ length: 121 }, (_, i) => {
  const x = i % 11, y = Math.floor(i / 11);
  return Math.min(x, 10 - x) + Math.min(y, 10 - y);
});

// Positive values favour the defenders. Escape lanes matter even before a capture.
function evaluate(state) {
  if (state.result) return state.result.winner === GUARD ? MATE : -MATE;
  const { board } = state;
  const king = board.indexOf(KING);
  const kx = king % 11, ky = Math.floor(king / 11);
  let score = -cornerDistance[king] * 15;
  for (let i = 0; i < 121; i++) {
    const piece = board[i];
    if (!piece) continue;
    if (piece === GUARD) score += 105;
    if (piece === RAIDER) {
      const x = i % 11, y = Math.floor(i / 11);
      const distance = Math.abs(x - kx) + Math.abs(y - ky);
      score -= 54 + Math.max(0, 6 - distance) * 2;
      if (cornerDistance[i] === 1) score -= 10;
      if ((kx === x || ky === y) && distance <= 4) score -= 4;
    }
  }
  let exits = 0;
  for (const line of rays[king]) {
    if (!line.length) score += 8;
    if (board[line[0]] === RAIDER) score -= 28;
    for (const square of line) {
      if (board[square]) break;
      score += 2;
      if (CORNERS.has(square)) exits++;
    }
  }
  if (exits) score += state.turn === GUARD ? 3300 : exits > 1 ? 1900 : 150;
  return score;
}

function ranked(state, noise = 0) {
  const sign = state.turn === GUARD ? 1 : -1;
  return allMoves(state.board, state.turn).map(move => {
    const next = advance(state, move);
    const score = sign * evaluate(next) + (noise ? Math.random() * noise : 0);
    return { move, next, score };
  }).sort((a, b) => b.score - a.score);
}

export function chooseMove(state, level, recent = []) {
  const root = ranked(state, level === 'easy' ? 58 : 3);
  if (!root.length) return null;
  if (root[0].next.result) return root[0].move;
  if (level === 'easy') {
    const n = Math.min(7, root.length);
    return root[Math.floor(Math.random() * Math.random() * n)].move;
  }
  const hard = level === 'hard';
  const deadline = performance.now() + (hard ? 1250 : 550);
  const seen = new Set(recent);
  const horizon = Symbol('time limit');
  function search(node, depth, alpha, beta) {
    if (performance.now() >= deadline) throw horizon;
    if (node.result || depth === 0) {
      const value = evaluate(node) * (node.turn === GUARD ? 1 : -1);
      return value + (node.result ? Math.sign(value) * depth : 0);
    }
    const replies = ranked(node);
    if (!replies.length) return -MATE;
    if (depth === 1) return replies[0].score;
    let best = -Infinity;
    for (const reply of replies.slice(0, 10)) {
      best = Math.max(best, -search(reply.next, depth - 1, -beta, -alpha));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  // Iterative deepening retains a completed, comparable pass when time runs out.
  let candidates = root.slice(0, hard ? 26 : 16);
  let best = candidates[0].move;
  try {
    for (let depth = 2; depth <= (hard ? 4 : 2); depth++) {
      const scored = [];
      for (const candidate of candidates) {
        const penalty = seen.has(positionKey(candidate.next)) ? 18 : 0;
        const value = -search(candidate.next, depth - 1, -Infinity, Infinity) - penalty;
        scored.push({ ...candidate, value: value + candidate.score * 0.0001 });
      }
      scored.sort((a, b) => b.value - a.value);
      best = scored[0].move;
      candidates = scored.slice(0, 10);
    }
  } catch (err) { if (err !== horizon) throw err; }
  return best;
}
