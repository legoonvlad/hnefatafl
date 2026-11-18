export const SIZE = 11;
export const EMPTY = 0, RAIDER = 1, GUARD = 2, KING = 3;
export const THRONE = 60;
export const CORNERS = new Set([0, 10, 110, 120]);
export const LETTERS = 'ABCDEFGHIJK';
const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const rays = Array.from({ length: SIZE * SIZE }, (_, square) =>
  directions.map(([dx, dy]) => {
    const line = [];
    let x = square % SIZE + dx, y = Math.floor(square / SIZE) + dy;
    while (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
      line.push(y * SIZE + x);
      x += dx; y += dy;
    }
    return line;
  })
);

export function sideOf(piece) { return piece === KING ? GUARD : piece; }
export function other(side) { return side === RAIDER ? GUARD : RAIDER; }
export function coord(square) { return LETTERS[square % SIZE] + (SIZE - Math.floor(square / SIZE)); }
// Three 2-bit cells per character. This is an exact position, not a probabilistic hash.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function positionKey({ board, turn }) {
  let key = String(turn);
  for (let i = 0; i < board.length; i += 3)
    key += alphabet[board[i] | (board[i + 1] << 2) | (board[i + 2] << 4)];
  return key;
}

export function opening() {
  const board = new Uint8Array(SIZE * SIZE);
  for (let i = 3; i <= 7; i++) {
    for (const s of [i, 110 + i, i * SIZE, i * SIZE + 10]) board[s] = RAIDER;
  }
  for (const s of [16, 56, 64, 104]) board[s] = RAIDER;
  for (let i = 0; i < board.length; i++) {
    const radius = Math.abs(i % SIZE - 5) + Math.abs(Math.floor(i / SIZE) - 5);
    if (radius > 0 && radius <= 2) board[i] = GUARD;
  }
  board[THRONE] = KING;
  return { board, turn: RAIDER, last: null, result: null };
}

export function targets(board, from) {
  const moves = [];
  const piece = board[from];
  if (!piece) return moves;
  for (const line of rays[from]) {
    for (const to of line) {
      if (board[to]) break;
      if (piece === KING || (to !== THRONE && !CORNERS.has(to))) moves.push(to);
    }
  }
  return moves;
}

export function allMoves(board, turn) {
  const moves = [];
  for (let from = 0; from < board.length; from++) {
    if (sideOf(board[from]) !== turn) continue;
    for (const to of targets(board, from)) moves.push({ from, to });
  }
  return moves;
}

// The caller has already checked the move. The search uses the same captures as the UI.
export function advance(state, move) {
  const { from, to } = move;
  const board = state.board.slice();
  const piece = board[from], turn = state.turn;
  board[to] = piece;
  board[from] = EMPTY;
  const captures = [];
  for (const [victim, support] of rays[to]) {
    if (support === undefined || board[victim] !== other(turn)) continue;
    const hostileSquare = !board[support] && (support === THRONE || CORNERS.has(support));
    if (sideOf(board[support]) === turn || hostileSquare) captures.push(victim);
  }
  for (const victim of captures) board[victim] = EMPTY;
  let result = null;
  if (piece === KING && CORNERS.has(to)) result = { winner: GUARD, reason: 'escape' };
  if (turn === RAIDER) {
    const king = board.indexOf(KING);
    // On the edge, only the three on-board directions have to be closed.
    if (king >= 0 && rays[king].some(line => line[0] === to) && rays[king].every(([n]) =>
      n === undefined || board[n] === RAIDER || (n === THRONE && !board[n]))) {
      board[king] = EMPTY;
      captures.push(king);
      result = { winner: RAIDER, reason: 'capture' };
    }
  }
  return { board, turn: other(turn), result, last: { from, to, piece, captures } };
}

export function playPosition(state, move) {
  if (!move || state.result || sideOf(state.board[move.from]) !== state.turn ||
      !targets(state.board, move.from).includes(move.to)) return null;
  const next = advance(state, move);
  if (!next.result && !allMoves(next.board, next.turn).length)
    next.result = { winner: state.turn, reason: 'blocked' };
  return next;
}
