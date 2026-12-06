import {
  GUARD,
  KING,
  RAIDER,
  decodeSaga,
  encodeSaga,
  formatMove,
  opening,
  playPosition,
  positionKey,
} from './engine.js';

export const LEVELS = [
  { id: 'easy', name: 'Лёгкий', title: 'Разведчик', description: 'Играет быстро и живо, иногда оставляя тактические лазейки.' },
  { id: 'medium', name: 'Средний', title: 'Воин', description: 'Видит двойные взятия и перекрывает прямые коридоры короля.' },
  { id: 'hard', name: 'Сложный', title: 'Ярл', description: 'Глубокий поиск до 5 полуходов с таблицей перестановок.' },
  { id: 'master', name: 'Мастер', title: 'Конунг', description: 'Сильнейший просчёт до 7 полуходов, сторожевая блокада и форсированные вилки.' },
];

const KEY_V3 = 'hnefatafl.sanctuary.v3';
const KEY_V2 = 'hnefatafl.sanctuary.v2';
const KEY_V1 = 'hnefatafl.sanctuary.v1';

export const defaults = {
  music: true,
  sound: true,
  ambient: true,
  particles: true,
  hints: true,
  coords: true,
  evalBar: true,
  threatRadar: false,
  zen: false,
  volume: 32,
  sfxVolume: 65,
};

export function freshSession(human = RAIDER, level = 'medium', prefs = { ...defaults }, mode = 'ai') {
  const state = opening();
  const counts = { [positionKey(state)]: 1 };
  return {
    mode,
    human,
    level,
    prefs: { ...defaults, ...prefs },
    history: [{ state, counts }],
    moves: [],
    cursor: 0,
  };
}

export function activeFrame(session) {
  return session.history[session.cursor] ?? session.history[session.history.length - 1];
}

export function activeState(session) {
  return activeFrame(session).state;
}

export function currentCounts(session) {
  return activeFrame(session).counts;
}

export function activeSideController(session) {
  if (session.mode === 'local') return 'human';
  return activeState(session).turn === session.human ? 'human' : 'ai';
}

export function lastOpponentMove(session) {
  if (session.cursor === 0) return null;
  if (session.mode === 'local') return session.moves[session.cursor - 1] ?? null;
  for (let i = session.cursor - 1; i >= 0; i--) {
    const m = session.moves[i];
    const moverSide = m.piece === KING ? GUARD : m.piece;
    if (moverSide !== session.human) return m;
  }
  return null;
}

export function applyMove(session, move) {
  const frame = session.history[session.cursor];
  if (!frame) return null;
  const nextState = playPosition(frame.state, move);
  if (!nextState) return null;

  const reset = nextState.last.captures.length > 0;
  const key = positionKey(nextState);
  const nextCounts = reset ? { [key]: 1 } : { ...frame.counts, [key]: (frame.counts[key] ?? 0) + 1 };

  if (!nextState.result && !reset && nextCounts[key] >= 3) {
    nextState.result = { winner: 0, reason: 'repeat' };
  }

  const entry = {
    from: nextState.last.from,
    to: nextState.last.to,
    piece: nextState.last.piece,
    captures: nextState.last.captures,
    notation: formatMove(nextState.last),
  };

  const baseHistory = session.history.slice(0, session.cursor + 1);
  const baseMoves = session.moves.slice(0, session.cursor);

  return {
    ...session,
    history: [...baseHistory, { state: nextState, counts: nextCounts }],
    moves: [...baseMoves, entry],
    cursor: baseMoves.length + 1,
  };
}

export function canUndoSession(session) {
  if (session.cursor === 0) return false;
  if (session.mode === 'local') return session.cursor > 0;
  // In AI mode, if human is Guard, ply 0->1 is AI's opening move, so cannot undo past ply 1.
  if (session.human === GUARD) return session.cursor >= 2;
  return session.cursor >= 1;
}

export function stepUndo(session) {
  if (!canUndoSession(session)) return session;
  if (session.mode === 'local') {
    return { ...session, cursor: session.cursor - 1 };
  }
  const st = activeState(session);
  // If it's currently human's turn (or game just ended after AI's reply), rewind 2 plies to human's previous turn;
  // otherwise (AI thinking or game ended on human's winning move), rewind 1 ply.
  const back = (st.turn === session.human || (st.result && st.turn === session.human)) ? 2 : 1;
  const minCursor = session.human === GUARD ? 1 : 0;
  const target = Math.max(minCursor, session.cursor - back);
  return { ...session, cursor: target };
}

export function jumpToPly(session, targetPly) {
  const clamped = Math.max(0, Math.min(session.moves.length, targetPly));
  return { ...session, cursor: clamped };
}

export function exportSagaUrl(session) {
  const activeMoves = session.moves.slice(0, session.cursor);
  const encoded = encodeSaga(activeMoves, session.human, session.level, session.mode);
  const base = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
  return `${base}#saga=${encoded}`;
}

export function importSagaString(raw, prefs = defaults) {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.match(/(?:saga=)?([A-Za-z0-9_-]+)/);
  const token = raw.includes('saga=') ? raw.split('saga=').pop().split('&')[0] : match?.[1];
  const decoded = decodeSaga(token);
  if (!decoded) return null;

  let session = freshSession(decoded.human, decoded.level, prefs, decoded.mode);
  for (const m of decoded.moves) {
    const next = applyMove(session, m);
    if (!next) return null;
    session = next;
  }
  return session;
}

function sanitizePrefs(raw) {
  const prefs = { ...defaults };
  for (const k of ['music', 'sound', 'ambient', 'particles', 'hints', 'coords', 'evalBar', 'threatRadar', 'zen']) {
    if (typeof raw?.[k] === 'boolean') prefs[k] = raw[k];
  }
  if (Number.isFinite(raw?.volume)) prefs.volume = Math.max(0, Math.min(100, Math.round(raw.volume)));
  if (Number.isFinite(raw?.sfxVolume)) prefs.sfxVolume = Math.max(0, Math.min(100, Math.round(raw.sfxVolume)));
  return prefs;
}

export function readSession(storage) {
  try {
    storage ??= window.localStorage;
    const rawV3 = storage.getItem(KEY_V3);
    if (rawV3) {
      const data = JSON.parse(rawV3);
      if (data && (data.human === RAIDER || data.human === GUARD) && LEVELS.some((l) => l.id === data.level)) {
        const mode = data.mode === 'local' ? 'local' : 'ai';
        const prefs = sanitizePrefs(data.prefs);
        let session = freshSession(data.human, data.level, prefs, mode);
        if (Array.isArray(data.moves)) {
          for (const m of data.moves) {
            const next = applyMove(session, m);
            if (!next) return session;
            session = next;
          }
          if (Number.isInteger(data.cursor) && data.cursor >= 0 && data.cursor <= session.moves.length) {
            session = { ...session, cursor: data.cursor };
          }
          return session;
        }
      }
    }

    // Non-destructive read-only fallback migration from v1/v2 if v3 doesn't exist yet
    const rawLegacy = storage.getItem(KEY_V2) || storage.getItem(KEY_V1);
    if (rawLegacy) {
      const data = JSON.parse(rawLegacy);
      if (data && (data.human === RAIDER || data.human === GUARD)) {
        const level = LEVELS.some((l) => l.id === data.level) ? data.level : 'medium';
        const prefs = sanitizePrefs(data.prefs);
        const session = freshSession(data.human, level, prefs, 'ai');
        if (Array.isArray(data.moves)) {
          let migrated = session;
          for (const m of data.moves) {
            const next = applyMove(migrated, m);
            if (!next) break;
            migrated = next;
          }
          return migrated;
        }
        return session;
      }
    }
  } catch {
    // Fall back to fresh session
  }
  return freshSession();
}

export function storeSession(session, storage) {
  try {
    storage ??= window.localStorage;
    const payload = {
      mode: session.mode,
      human: session.human,
      level: session.level,
      prefs: session.prefs,
      cursor: session.cursor,
      moves: session.moves.map((m) => ({ from: m.from, to: m.to })),
    };
    storage.setItem(KEY_V3, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
