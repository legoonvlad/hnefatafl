import {
  CELLS,
  GUARD,
  KING,
  RAIDER,
  SIZE,
  decodePosition,
  decodeSaga,
  encodePosition,
  formatMove,
  opening,
  playPosition,
  positionKey,
} from './engine.js';

export const LEVELS = [
  { id: 'easy', name: 'Лёгкий', title: 'Разведчик', description: 'Играет живо и смело, иногда оставляя тактические просветы.' },
  { id: 'medium', name: 'Средний', title: 'Воин', description: 'Видит двойные взятия и перекрывает прямые коридоры короля.' },
  { id: 'hard', name: 'Сложный', title: 'Ярл', description: 'Глубокий поиск до 5 полуходов с таблицей перестановок.' },
  { id: 'master', name: 'Мастер', title: 'Конунг', description: 'Сильнейший просчёт до 7 полуходов, сторожевая блокада и форсированные вилки.' },
];

export const BOARD_THEME = {
  id: 'barrow',
  name: 'Туманный курган',
  short: 'Курган',
  file: 'board-barrow.webp',
  description: 'Холодный рассветный туман, седые камни и бирюзовые руны.',
  box: { left: '29.84%', top: '12.48%', width: '41.04%', height: '75.28%' },
  colWeights: [74, 72, 67, 77, 66, 74, 67, 75, 69, 76, 71],
  rowWeights: [70, 79, 70, 75, 73, 69, 71, 72, 81, 78, 75],
};

export const BOARD_THEMES = { barrow: BOARD_THEME };

export function getCellRectPct(theme, sq) {
  const colWeights = theme?.colWeights || Array(SIZE).fill(1);
  const rowWeights = theme?.rowWeights || Array(SIZE).fill(1);
  const totalW = colWeights.reduce((a, b) => a + b, 0);
  const totalH = rowWeights.reduce((a, b) => a + b, 0);
  const col = sq % SIZE;
  const row = Math.floor(sq / SIZE);
  let xBefore = 0;
  for (let c = 0; c < col; c++) xBefore += colWeights[c];
  let yBefore = 0;
  for (let r = 0; r < row; r++) yBefore += rowWeights[r];
  const left = (xBefore / totalW) * 100;
  const top = (yBefore / totalH) * 100;
  const width = (colWeights[col] / totalW) * 100;
  const height = (rowWeights[row] / totalH) * 100;
  return {
    left,
    top,
    width,
    height,
    cx: left + width / 2,
    cy: top + height / 2,
  };
}

const KEY_V7 = 'hnefatafl.sanctuary.v7';
const KEY_LEGACY = ['hnefatafl.sanctuary.v4', 'hnefatafl.sanctuary.v3', 'hnefatafl.sanctuary.v2', 'hnefatafl.sanctuary.v1'];
const MAX_UNDO = 4;

export const defaults = {
  music: true,
  sound: true,
  hints: true,
  threatRadar: false,
  volume: 50,
  sfxVolume: 70,
  lang: 'en',
};

export function freshSession(human = RAIDER, level = 'medium', prefs = { ...defaults }, mode = 'ai') {
  const state = opening();
  const counts = { [positionKey(state)]: 1 };
  return {
    mode,
    human,
    level,
    prefs: { ...defaults, ...prefs },
    state,
    counts,
    ply: 0,
    lastOpponent: null,
    undoStack: [],
  };
}

export function activeState(session) {
  return session.state;
}

export function currentCounts(session) {
  return session.counts;
}

export function lastOpponentMove(session) {
  return session.lastOpponent;
}

export function applyMove(session, move) {
  const nextState = playPosition(session.state, move);
  if (!nextState) return null;

  const reset = nextState.last.captures.length > 0;
  const key = positionKey(nextState);
  const nextCounts = reset ? { [key]: 1 } : { ...session.counts, [key]: (session.counts[key] ?? 0) + 1 };

  if (!nextState.result && !reset && nextCounts[key] >= 3) {
    nextState.result = { winner: 0, reason: 'repeat' };
  }

  const moverSide = nextState.last.piece === KING ? GUARD : nextState.last.piece;
  const isOpponent = session.mode === 'local' || moverSide !== session.human;
  const nextLastOpponent = isOpponent
    ? {
        from: nextState.last.from,
        to: nextState.last.to,
        piece: nextState.last.piece,
        notation: formatMove(nextState.last),
      }
    : session.lastOpponent;

  const snapshot = {
    state: session.state,
    counts: session.counts,
    ply: session.ply,
    lastOpponent: session.lastOpponent,
  };

  return {
    ...session,
    state: nextState,
    counts: nextCounts,
    ply: session.ply + 1,
    lastOpponent: nextLastOpponent,
    undoStack: [...session.undoStack.slice(-(MAX_UNDO - 1)), snapshot],
  };
}

export function canUndoSession(session) {
  if (!session.undoStack || session.undoStack.length === 0) return false;
  if (session.mode === 'local') return true;
  if (session.human === GUARD && session.ply < 2) return false;
  return true;
}

export function stepUndo(session) {
  if (!canUndoSession(session)) return session;
  const stack = session.undoStack;
  let steps = 1;
  if (session.mode !== 'local') {
    const want = session.state.turn === session.human ? 2 : 1;
    const minPly = session.human === GUARD ? 1 : 0;
    const maxAllowed = Math.min(stack.length, Math.max(0, session.ply - minPly));
    steps = Math.min(want, maxAllowed || 1);
  }
  const targetIdx = stack.length - steps;
  if (targetIdx < 0) return session;
  const snap = stack[targetIdx];
  return {
    ...session,
    state: snap.state,
    counts: snap.counts,
    ply: snap.ply,
    lastOpponent: snap.lastOpponent,
    undoStack: stack.slice(0, targetIdx),
  };
}

export function exportSagaUrl(session) {
  const encoded = encodePosition(session.state, session.human, session.level, session.mode);
  const base = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
  return `${base}#saga=${encoded}`;
}

export function importSagaString(raw, prefs = defaults) {
  if (!raw || typeof raw !== 'string') return null;
  const token = raw.includes('saga=') ? raw.split('saga=').pop().split('&')[0].trim() : raw.trim();
  const pos = decodePosition(token);
  if (pos) {
    return {
      mode: pos.mode,
      human: pos.human,
      level: pos.level,
      prefs: sanitizePrefs(prefs),
      state: pos.state,
      counts: { [positionKey(pos.state)]: 1 },
      ply: 0,
      lastOpponent: null,
      undoStack: [],
    };
  }
  const decoded = decodeSaga(token);
  if (!decoded) return null;

  let session = freshSession(decoded.human, decoded.level, sanitizePrefs(prefs), decoded.mode);
  for (const m of decoded.moves) {
    const next = applyMove(session, m);
    if (!next) return null;
    session = next;
  }
  return { ...session, undoStack: [] };
}

function sanitizePrefs(raw) {
  const prefs = { ...defaults };
  for (const k of ['music', 'sound', 'hints', 'threatRadar']) {
    if (typeof raw?.[k] === 'boolean') prefs[k] = raw[k];
  }
  if (Number.isFinite(raw?.volume)) prefs.volume = Math.max(0, Math.min(100, Math.round(raw.volume)));
  if (Number.isFinite(raw?.sfxVolume)) prefs.sfxVolume = Math.max(0, Math.min(100, Math.round(raw.sfxVolume)));
  if (raw?.lang === 'ru' || raw?.lang === 'en') prefs.lang = raw.lang;
  return prefs;
}

export function readSession(storage) {
  try {
    storage ??= window.localStorage;
    const rawV7 = storage.getItem(KEY_V7);
    if (rawV7) {
      const data = JSON.parse(rawV7);
      if (data && (data.human === RAIDER || data.human === GUARD) && LEVELS.some((l) => l.id === data.level)) {
        const mode = data.mode === 'local' ? 'local' : 'ai';
        const prefs = sanitizePrefs(data.prefs);
        if (data.v === 5 && Array.isArray(data.board) && data.board.length === CELLS) {
          const board = Uint8Array.from(data.board);
          const turn = data.turn === GUARD ? GUARD : RAIDER;
          const state = { board, turn, last: null, result: data.result ?? null };
          return {
            mode,
            human: data.human,
            level: data.level,
            prefs,
            state,
            counts: { [positionKey(state)]: 1 },
            ply: Number.isInteger(data.ply) && data.ply >= 0 ? data.ply : 0,
            lastOpponent: null,
            undoStack: [],
          };
        }
        let session = freshSession(data.human, data.level, prefs, mode);
        if (Array.isArray(data.moves)) {
          for (const m of data.moves) {
            const next = applyMove(session, m);
            if (!next) return session;
            session = next;
          }
          return { ...session, undoStack: [] };
        }
      }
    }

    for (const key of KEY_LEGACY) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw);
      if (data && (data.human === RAIDER || data.human === GUARD)) {
        const level = LEVELS.some((l) => l.id === data.level) ? data.level : 'medium';
        const prefs = { ...sanitizePrefs(data.prefs), volume: defaults.volume };
        let session = freshSession(data.human, level, prefs, data.mode === 'local' ? 'local' : 'ai');
        if (Array.isArray(data.moves)) {
          for (const m of data.moves) {
            const next = applyMove(session, m);
            if (!next) break;
            session = next;
          }
        }
        return { ...session, undoStack: [] };
      }
    }
  } catch {
    // Fallback
  }
  return freshSession();
}

export function storeSession(session, storage) {
  try {
    storage ??= window.localStorage;
    const payload = {
      v: 5,
      mode: session.mode,
      human: session.human,
      level: session.level,
      prefs: session.prefs,
      ply: session.ply,
      turn: session.state.turn,
      result: session.state.result ?? null,
      board: Array.from(session.state.board),
    };
    storage.setItem(KEY_V7, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
