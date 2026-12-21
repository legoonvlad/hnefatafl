import {
  CELLS,
  CORNERS,
  CORNER_LIST,
  EMPTY,
  GUARD,
  KING,
  RAIDER,
  SIZE,
  THRONE,
  allMoves,
  advance,
  coord,
  other,
  positionKey,
  rays,
  sideOf,
} from './engine.js';

const MATE = 100000;
const TT_SIZE = 1 << 16; // 65,536 entries
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;

const cornerDistance = Array.from({ length: CELLS }, (_, i) => {
  const x = i % SIZE;
  const y = Math.floor(i / SIZE);
  return Math.min(x, 10 - x) + Math.min(y, 10 - y);
});

// Corner sentinel squares (adjacent diagonally or 1-step knight-like blockade around corners)
const SENTINELS = new Set([1, 9, 11, 21, 99, 109, 111, 119, 12, 20, 100, 108]);

// Deterministic dual-32-bit Zobrist tables
const zobristHi = new Uint32Array(CELLS * 4);
const zobristLo = new Uint32Array(CELLS * 4);
let zobristTurnHi = 0;
let zobristTurnLo = 0;

(function initZobrist() {
  let seed = 0x9e3779b9;
  const next32 = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
  for (let i = 0; i < zobristHi.length; i++) {
    zobristHi[i] = next32();
    zobristLo[i] = next32();
  }
  zobristTurnHi = next32();
  zobristTurnLo = next32();
})();

export function zobristHash(board, turn) {
  let hi = turn === GUARD ? zobristTurnHi : 0;
  let lo = turn === GUARD ? zobristTurnLo : 0;
  for (let i = 0; i < CELLS; i++) {
    const p = board[i];
    if (p) {
      const idx = i * 4 + p;
      hi ^= zobristHi[idx];
      lo ^= zobristLo[idx];
    }
  }
  return [hi >>> 0, lo >>> 0];
}

// Positive values favour Defenders (GUARD/KING); negative values favour Raiders.
export function evaluatePosition(state) {
  if (state.result) {
    return state.result.winner === GUARD ? MATE : state.result.winner === RAIDER ? -MATE : 0;
  }
  const { board } = state;
  const king = board.indexOf(KING);
  if (king < 0) return -MATE;

  const kx = king % SIZE;
  const ky = Math.floor(king / SIZE);
  let score = -cornerDistance[king] * 18;

  // Center control bonus for King out of throne in midgame
  if (king !== THRONE) score += 16;

  let guardCount = 0;
  let raiderCount = 0;
  let sentinelRaiders = 0;

  for (let i = 0; i < CELLS; i++) {
    const piece = board[i];
    if (!piece) continue;
    if (piece === GUARD) {
      guardCount++;
      score += 115;
      const distToKing = Math.abs((i % SIZE) - kx) + Math.abs(Math.floor(i / SIZE) - ky);
      if (distToKing <= 3) score += 4;
    } else if (piece === RAIDER) {
      raiderCount++;
      const x = i % SIZE;
      const y = Math.floor(i / SIZE);
      const distToKing = Math.abs(x - kx) + Math.abs(y - ky);
      score -= 56 + Math.max(0, 6 - distToKing) * 2.2;
      if (SENTINELS.has(i)) sentinelRaiders++;
      if ((kx === x || ky === y) && distToKing <= 4) score -= 5;
    }
  }

  score -= sentinelRaiders * 11;

  // King open rays, corner exits, and encirclement danger
  let exits = 0;
  let kingMobility = 0;
  let surround = 0;

  for (const line of rays[king]) {
    if (!line.length) {
      surround++; // Edge counts as closed side
      score -= 6;
      continue;
    }
    const adj = board[line[0]];
    if (adj === RAIDER || (line[0] === THRONE && !adj)) {
      surround++;
      score -= 26;
    }
    for (const sq of line) {
      if (board[sq]) break;
      kingMobility++;
      score += 2.5;
      if (CORNERS.has(sq)) exits++;
    }
  }

  if (surround === 3) score -= state.turn === RAIDER ? 2400 : 280;
  else if (surround === 2) score -= 85;

  if (exits > 0) {
    score += state.turn === GUARD ? 4200 : exits > 1 ? 2600 : 180;
  } else if (kingMobility >= 6) {
    // Check 2-move corner fork potential
    let twoMoveExits = 0;
    for (const line of rays[king]) {
      for (const step of line) {
        if (board[step]) break;
        if (CORNERS.has(step)) continue;
        for (const subLine of rays[step]) {
          for (const sq of subLine) {
            if (board[sq] && sq !== king) break;
            if (CORNERS.has(sq)) {
              twoMoveExits++;
              break;
            }
          }
        }
      }
    }
    if (twoMoveExits >= 2) score += state.turn === GUARD ? 220 : 85;
  }

  // Material imbalance scaling
  score += (guardCount - 12) * 8 - (raiderCount - 24) * 5;
  return Math.round(score);
}

/**
 * Convert raw evaluation score (positive = Defenders, negative = Raiders)
 * into a smooth win probability percentage [4..96] for Defenders.
 */
export function evalToWinProb(score) {
  if (score >= MATE - 500) return 99;
  if (score <= -MATE + 500) return 1;
  const prob = 100 / (1 + Math.exp(-score / 340));
  return Math.max(4, Math.min(96, Math.round(prob)));
}

function searchMoves(state, level, recent = [], deadlineMs = null) {
  const rootMoves = allMoves(state.board, state.turn);
  if (!rootMoves.length) return null;

  const isEasy = level === 'easy';
  const maxDepth = level === 'master' ? 7 : level === 'hard' ? 5 : level === 'medium' ? 3 : 2;
  const timeBudget = deadlineMs ?? (level === 'master' ? 1450 : level === 'hard' ? 850 : level === 'medium' ? 350 : 120);
  const deadline = performance.now() + timeBudget;
  const seen = new Set(recent);
  const kingSq = state.board.indexOf(KING);

  // Transposition table arrays (flat typed arrays for zero GC)
  const ttKeyHi = new Uint32Array(TT_SIZE);
  const ttKeyLo = new Uint32Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE);
  const ttFlag = new Uint8Array(TT_SIZE);
  const ttScore = new Int32Array(TT_SIZE);
  const ttMove = new Int16Array(TT_SIZE); // packed (from << 7) | to, -1 if none
  ttDepth.fill(-1);
  ttMove.fill(-1);

  const killers = Array.from({ length: 16 }, () => [-1, -1]);
  const history = new Int32Array(CELLS * CELLS);
  const horizon = Symbol('time limit');
  let nodes = 0;

  function packMove(m) {
    return (m.from << 7) | m.to;
  }

  function orderMoves(node, moves, ply, ttPacked) {
    const scored = new Array(moves.length);
    const turn = node.turn;
    const sign = turn === GUARD ? 1 : -1;
    const kSq = node.board.indexOf(KING);
    const kx = kSq % SIZE;
    const ky = Math.floor(kSq / SIZE);

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const packed = packMove(m);
      let order = 0;

      if (packed === ttPacked) {
        order = 1_000_000;
      } else {
        const piece = node.board[m.from];
        if (piece === KING && CORNERS.has(m.to)) {
          order = 900_000;
        } else {
          // Fast tactical heuristics without full board copy where possible
          if (piece === KING) {
            order += (cornerDistance[m.from] - cornerDistance[m.to]) * 180;
          }
          // Check likely custodial captures on rays[m.to]
          let estCaps = 0;
          for (const [vic, sup] of rays[m.to]) {
            if (sup === undefined) continue;
            if (node.board[vic] === other(turn)) {
              const supHostile =
                (sup !== m.from && sideOf(node.board[sup]) === turn) ||
                (!node.board[sup] && (sup === THRONE || CORNERS.has(sup)));
              if (supHostile) estCaps++;
            }
          }
          if (estCaps > 0) order += 20_000 + estCaps * 8_000;
          if (turn === RAIDER && kSq >= 0) {
            const tx = m.to % SIZE;
            const ty = Math.floor(m.to / SIZE);
            if (Math.abs(tx - kx) + Math.abs(ty - ky) === 1) order += 12_000;
            if (SENTINELS.has(m.to)) order += 600;
          }
          if (packed === killers[ply]?.[0]) order += 9_000;
          else if (packed === killers[ply]?.[1]) order += 7_500;
          order += history[m.from * CELLS + m.to] * 0.1;
          if (isEasy) order += (Math.random() - 0.5) * 2400;
        }
      }
      scored[i] = { move: m, packed, order: order * sign * sign };
    }
    scored.sort((a, b) => b.order - a.order);
    return scored;
  }

  function quiesce(node, alpha, beta, qDepth) {
    nodes++;
    if ((nodes & 255) === 0 && performance.now() >= deadline) throw horizon;

    const sign = node.turn === GUARD ? 1 : -1;
    const standPat = sign * evaluatePosition(node);
    if (node.result || qDepth <= 0) return standPat;
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const moves = allMoves(node.board, node.turn);
    const tactical = [];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (node.board[m.from] === KING && CORNERS.has(m.to)) {
        tactical.push(m);
        continue;
      }
      // Only include captures in quiescence
      for (const [vic, sup] of rays[m.to]) {
        if (sup !== undefined && node.board[vic] === other(node.turn)) {
          const supHostile =
            (sup !== m.from && sideOf(node.board[sup]) === node.turn) ||
            (!node.board[sup] && (sup === THRONE || CORNERS.has(sup)));
          if (supHostile) {
            tactical.push(m);
            break;
          }
        }
      }
    }

    const limit = Math.min(tactical.length, 8);
    for (let i = 0; i < limit; i++) {
      const next = advance(node, tactical[i]);
      const score = -quiesce(next, -beta, -alpha, qDepth - 1);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(node, depth, ply, alpha, beta) {
    nodes++;
    if ((nodes & 255) === 0 && performance.now() >= deadline) throw horizon;

    const sign = node.turn === GUARD ? 1 : -1;
    if (node.result) {
      const val = sign * evaluatePosition(node);
      return val - Math.sign(val) * ply;
    }
    if (depth <= 0) {
      return isEasy ? sign * evaluatePosition(node) : quiesce(node, alpha, beta, 2);
    }

    const [hi, lo] = zobristHash(node.board, node.turn);
    const idx = (hi ^ lo) & TT_MASK;
    let ttBest = -1;
    if (ttKeyHi[idx] === hi && ttKeyLo[idx] === lo) {
      ttBest = ttMove[idx];
      if (ttDepth[idx] >= depth) {
        const cached = ttScore[idx];
        if (ttFlag[idx] === TT_EXACT) return cached;
        if (ttFlag[idx] === TT_LOWER && cached >= beta) return cached;
        if (ttFlag[idx] === TT_UPPER && cached <= alpha) return cached;
      }
    }

    const moves = allMoves(node.board, node.turn);
    if (!moves.length) return -MATE + ply;

    const ordered = orderMoves(node, moves, ply, ttBest);
    const beam = depth >= 4 ? 18 : depth >= 2 ? 14 : 12;
    const cap = Math.min(ordered.length, beam);

    let bestScore = -Infinity;
    let bestPacked = ordered[0].packed;
    const origAlpha = alpha;

    for (let i = 0; i < cap; i++) {
      const { move, packed } = ordered[i];
      const next = advance(node, move);
      let score;
      if (i === 0) {
        score = -negamax(next, depth - 1, ply + 1, -beta, -alpha);
      } else {
        score = -negamax(next, depth - 1, ply + 1, -alpha - 1, -alpha);
        if (score > alpha && score < beta) {
          score = -negamax(next, depth - 1, ply + 1, -beta, -alpha);
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestPacked = packed;
      }
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) {
          if (killers[ply] && killers[ply][0] !== packed) {
            killers[ply][1] = killers[ply][0];
            killers[ply][0] = packed;
          }
          history[move.from * CELLS + move.to] += depth * depth;
          break;
        }
      }
    }

    ttKeyHi[idx] = hi;
    ttKeyLo[idx] = lo;
    ttDepth[idx] = depth;
    ttScore[idx] = bestScore;
    ttMove[idx] = bestPacked;
    ttFlag[idx] = bestScore <= origAlpha ? TT_UPPER : bestScore >= beta ? TT_LOWER : TT_EXACT;
    return bestScore;
  }

  // Immediate win shortcut
  for (const m of rootMoves) {
    const next = advance(state, m);
    if (next.result?.winner === state.turn) {
      const rawScore = evaluatePosition(next);
      return {
        move: m,
        score: rawScore,
        winProb: evalToWinProb(rawScore),
        depth: 1,
        nodes: 1,
      };
    }
  }

  const orderedRoot = orderMoves(state, rootMoves, 0, -1);
  let bestMove = orderedRoot[0].move;
  let bestEval = evaluatePosition(advance(state, bestMove));
  let completedDepth = 1;

  try {
    for (let depth = 1; depth <= maxDepth; depth++) {
      let iterBest = orderedRoot[0].move;
      let iterScore = -Infinity;
      let alpha = -Infinity;
      const beta = Infinity;
      const rootCap = Math.min(orderedRoot.length, isEasy ? 12 : 28);

      for (let i = 0; i < rootCap; i++) {
        const { move } = orderedRoot[i];
        const next = advance(state, move);
        const repPenalty = seen.has(positionKey(next)) ? 28 : 0;
        const noise = isEasy ? (Math.random() - 0.5) * 65 : 0;
        const score = -negamax(next, depth - 1, 1, -beta, -alpha) - repPenalty + noise;
        orderedRoot[i].lastScore = score;
        if (score > iterScore) {
          iterScore = score;
          iterBest = move;
        }
        if (score > alpha) alpha = score;
      }

      orderedRoot.sort((a, b) => (b.lastScore ?? -Infinity) - (a.lastScore ?? -Infinity));
      bestMove = iterBest;
      bestEval = state.turn === GUARD ? iterScore : -iterScore;
      completedDepth = depth;

      if (Math.abs(iterScore) >= MATE - 100) break;
    }
  } catch (err) {
    if (err !== horizon) throw err;
  }

  // For easy level, occasionally pick 2nd best from top 3 to keep play approachable
  if (isEasy && orderedRoot.length >= 3 && Math.random() < 0.35) {
    bestMove = orderedRoot[Math.floor(Math.random() * 3)].move;
  }

  return {
    move: bestMove,
    score: Math.round(bestEval),
    winProb: evalToWinProb(bestEval),
    depth: completedDepth,
    nodes,
  };
}

export function chooseMove(state, level = 'medium', recent = []) {
  const res = searchMoves(state, level, recent);
  return res ? res.move : null;
}

export function describeMoveReason(state, move, lang = 'ru') {
  const en = lang === 'en';
  const next = advance(state, move);
  const piece = state.board[move.from];
  if (next.result?.winner === GUARD) {
    return en
      ? `Winning King escape to corner refuge ${coord(move.to)}.`
      : 'Победный выход короля в угловое убежище ' + coord(move.to) + '.';
  }
  if (next.result?.winner === RAIDER) {
    return en ? 'Surrounds the King and ends the siege.' : 'Окружает короля и завершает осаду.';
  }
  if (next.last.captures.length >= 2) {
    return en
      ? `Double strike: captures ${next.last.captures.length} enemy pieces at once.`
      : `Двойной удар: снимает сразу ${next.last.captures.length} фигуры противника.`;
  }
  if (next.last.captures.length === 1) {
    return en
      ? `Captures the enemy piece at ${coord(next.last.captures[0])} via custodian pinch.`
      : `Берёт вражескую фигуру на ${coord(next.last.captures[0])} захватом («наковальня»).`;
  }
  if (piece === KING) {
    // Check if king now has a 1-move corner exit
    for (const line of rays[move.to]) {
      for (const sq of line) {
        if (next.board[sq]) break;
        if (CORNERS.has(sq)) {
          return en
            ? `Opens a direct lane for the King to refuge ${coord(sq)}.`
            : `Открывает королю прямой путь к убежищу ${coord(sq)}.`;
        }
      }
    }
    return en
      ? `Moves the King to ${coord(move.to)}, closer to open corners.`
      : `Переводит короля на ${coord(move.to)}, ближе к свободным углам.`;
  }
  if (state.turn === RAIDER) {
    const kSq = next.board.indexOf(KING);
    if (kSq >= 0) {
      const dist = Math.abs((kSq % SIZE) - (move.to % SIZE)) + Math.abs(Math.floor(kSq / SIZE) - Math.floor(move.to / SIZE));
      if (dist === 1) {
        return en
          ? `Tightens the siege ring right next to the King (${coord(move.to)}).`
          : `Сжимает кольцо осады вплотную к королю (${coord(move.to)}).`;
      }
    }
    if (SENTINELS.has(move.to)) {
      return en
        ? `Claims sentinel square ${coord(move.to)}, blocking a corner escape lane.`
        : `Занимает сторожевую клетку ${coord(move.to)}, перекрывая выход к углу.`;
    }
    return en
      ? `Repositions the raiding line to ${coord(move.to)}.`
      : `Перестраивает строй нападающих на ${coord(move.to)}.`;
  }
  return en
    ? `Reinforces the defense corridor and frees a maneuver at ${coord(move.to)}.`
    : `Укрепляет коридор защиты и освобождает манёвр на ${coord(move.to)}.`;
}

export function chooseHint(state, recent = [], lang = 'ru') {
  const res = searchMoves(state, 'hard', recent, 650);
  if (!res) return null;
  return {
    ...res,
    reason: describeMoveReason(state, res.move, lang),
  };
}
