export const SIZE = 11;
export const CELLS = SIZE * SIZE;
export const EMPTY = 0;
export const RAIDER = 1;
export const GUARD = 2;
export const KING = 3;
export const THRONE = 60;
export const CORNERS = new Set([0, 10, 110, 120]);
export const CORNER_LIST = [0, 10, 110, 120];
export const LETTERS = 'ABCDEFGHIJK';

const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export const rays = Array.from({ length: CELLS }, (_, square) =>
  DIRECTIONS.map(([dx, dy]) => {
    const line = [];
    let x = (square % SIZE) + dx;
    let y = Math.floor(square / SIZE) + dy;
    while (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
      line.push(y * SIZE + x);
      x += dx;
      y += dy;
    }
    return line;
  })
);

export function sideOf(piece) {
  return piece === KING ? GUARD : piece;
}

export function other(side) {
  return side === RAIDER ? GUARD : RAIDER;
}

export function coord(square) {
  return LETTERS[square % SIZE] + (SIZE - Math.floor(square / SIZE));
}

export function formatMove(move) {
  if (!move) return '';
  const prefix = move.piece === KING ? '♔' : '';
  const cap = move.captures?.length ? `×${move.captures.length}` : '';
  return `${prefix}${coord(move.from)}–${coord(move.to)}${cap}`;
}

// Three 2-bit cells per character. This is an exact position, not a probabilistic hash.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function positionKey({ board, turn }) {
  let key = String(turn);
  for (let i = 0; i < board.length; i += 3) {
    key += ALPHABET[board[i] | (board[i + 1] << 2) | (board[i + 2] << 4)];
  }
  return key;
}

export function opening() {
  const board = new Uint8Array(CELLS);
  for (let i = 3; i <= 7; i++) {
    for (const s of [i, 110 + i, i * SIZE, i * SIZE + 10]) board[s] = RAIDER;
  }
  for (const s of [16, 56, 64, 104]) board[s] = RAIDER;
  for (let i = 0; i < board.length; i++) {
    const radius = Math.abs((i % SIZE) - 5) + Math.abs(Math.floor(i / SIZE) - 5);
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
  const piece = board[from];
  const turn = state.turn;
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
  if (piece === KING && CORNERS.has(to)) {
    result = { winner: GUARD, reason: 'escape' };
  }
  if (turn === RAIDER) {
    const king = board.indexOf(KING);
    // On the edge, only the three on-board directions have to be closed.
    if (
      king >= 0 &&
      rays[king].some((line) => line[0] === to) &&
      rays[king].every(([n]) => n === undefined || board[n] === RAIDER || (n === THRONE && !board[n]))
    ) {
      board[king] = EMPTY;
      captures.push(king);
      result = { winner: RAIDER, reason: 'capture' };
    }
  }
  return { board, turn: other(turn), result, last: { from, to, piece, captures } };
}

export function playPosition(state, move) {
  if (
    !move ||
    state.result ||
    sideOf(state.board[move.from]) !== state.turn ||
    !targets(state.board, move.from).includes(move.to)
  ) {
    return null;
  }
  const next = advance(state, move);
  if (!next.result && !allMoves(next.board, next.turn).length) {
    next.result = { winner: state.turn, reason: 'blocked' };
  }
  return next;
}

/**
 * Analyze current tactical threats on the board:
 * - Direct (1-move) and 2-move King escape corridors to corners
 * - King encirclement count (out of 4 directions) and single remaining critical square
 * - Pieces currently vulnerable to a 1-move custodial capture
 */
export function analyzeThreats(state) {
  const { board } = state;
  const kingSquare = board.indexOf(KING);
  const kingEscapePaths = [];
  let kingSurroundCount = 0;
  let criticalSquare = null;

  if (kingSquare >= 0) {
    const openDirs = [];
    for (const line of rays[kingSquare]) {
      const adj = line[0];
      if (adj === undefined || board[adj] === RAIDER || (adj === THRONE && !board[adj])) {
        kingSurroundCount++;
      } else if (!board[adj]) {
        openDirs.push(adj);
      }
      // Check 1-move corner escape along this ray
      const raySquares = [];
      for (const sq of line) {
        if (board[sq]) break;
        raySquares.push(sq);
        if (CORNERS.has(sq)) {
          kingEscapePaths.push({
            corner: sq,
            via: null,
            movesAway: 1,
            raySquares: [kingSquare, ...raySquares],
          });
          break;
        }
      }
    }
    if (kingSurroundCount === 3 && openDirs.length === 1) {
      criticalSquare = openDirs[0];
    }

    // Check 2-move escapes only if no 1-move escape on that corner yet
    const oneMoveCorners = new Set(kingEscapePaths.map((p) => p.corner));
    for (const step of targets(board, kingSquare)) {
      if (CORNERS.has(step)) continue;
      for (const line of rays[step]) {
        const raySquares = [];
        for (const sq of line) {
          if (board[sq] && sq !== kingSquare) break;
          raySquares.push(sq);
          if (CORNERS.has(sq) && !oneMoveCorners.has(sq)) {
            kingEscapePaths.push({
              corner: sq,
              via: step,
              movesAway: 2,
              raySquares: [kingSquare, step, ...raySquares],
            });
            break;
          }
        }
      }
    }
  }

  // Find pieces that can be captured in 1 move by the opponent of their side
  const vulnerableSet = new Set();
  for (const attackerSide of [RAIDER, GUARD]) {
    const victimSide = other(attackerSide);
    for (let sq = 0; sq < CELLS; sq++) {
      if (board[sq] !== victimSide) continue; // King requires 3/4-sided surround, handled above
      for (const [adj, opp] of rays[sq]) {
        if (adj === undefined || opp === undefined) continue;
        const adjHostile =
          sideOf(board[adj]) === attackerSide || (!board[adj] && (adj === THRONE || CORNERS.has(adj)));
        if (!adjHostile || board[opp] !== EMPTY) continue;
        // Can an attacker reach `opp` in one orthogonal slide?
        for (const line of rays[opp]) {
          let blocked = false;
          for (const src of line) {
            if (src === sq) {
              blocked = true;
              break;
            }
            if (board[src]) {
              if (sideOf(board[src]) === attackerSide && (attackerSide === GUARD || (opp !== THRONE && !CORNERS.has(opp)))) {
                vulnerableSet.add(sq);
              }
              blocked = true;
              break;
            }
          }
          if (vulnerableSet.has(sq)) break;
        }
        if (vulnerableSet.has(sq)) break;
      }
    }
  }

  return {
    kingSquare,
    kingEscapePaths,
    kingSurroundCount,
    criticalSquare,
    vulnerablePieces: [...vulnerableSet],
  };
}

// Compact URL-safe base64url saga codec:
// Byte 0: version (1) | (human === GUARD ? 8 : 0) | (levelIndex << 4)
// Following pairs: 2 bytes per move [from (0..120), to (0..120)]
const LEVEL_IDS = ['easy', 'medium', 'hard', 'master'];

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function encodeSaga(moves, human = RAIDER, level = 'medium', mode = 'ai') {
  const levelIdx = Math.max(0, LEVEL_IDS.indexOf(level));
  const header = 1 | (human === GUARD ? 8 : 0) | (mode === 'local' ? 16 : 0) | ((levelIdx & 3) << 5);
  const bytes = new Uint8Array(1 + moves.length * 2);
  bytes[0] = header;
  for (let i = 0; i < moves.length; i++) {
    bytes[1 + i * 2] = moves[i].from;
    bytes[2 + i * 2] = moves[i].to;
  }
  return toBase64Url(bytes);
}

export function decodeSaga(encoded) {
  if (!encoded || typeof encoded !== 'string' || encoded.length > 4096) return null;
  try {
    const bytes = fromBase64Url(encoded.trim());
    if (bytes.length < 1 || (bytes.length - 1) % 2 !== 0) return null;
    const header = bytes[0];
    if ((header & 7) !== 1) return null;
    const human = (header & 8) ? GUARD : RAIDER;
    const mode = (header & 16) ? 'local' : 'ai';
    const level = LEVEL_IDS[(header >> 5) & 3] || 'medium';
    const moves = [];
    for (let i = 1; i < bytes.length; i += 2) {
      const from = bytes[i];
      const to = bytes[i + 1];
      if (from >= CELLS || to >= CELLS) return null;
      moves.push({ from, to });
    }
    return { human, mode, level, moves };
  } catch {
    return null;
  }
}
