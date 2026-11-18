import { opening, playPosition, positionKey, RAIDER, GUARD, KING } from './engine.js';

export const LEVELS = [
  { id: 'easy', name: 'Лёгкий', title: 'Разведчик', description: 'Замечает простые взятия, но иногда оставляет проход.' },
  { id: 'medium', name: 'Средний', title: 'Воин', description: 'Проверяет ваш ответ и перекрывает пути к убежищам.' },
  { id: 'hard', name: 'Сложный', title: 'Ярл', description: 'Просчитывает цепочки ходов и борется за пути короля.' },
];
const KEY = 'hnefatafl.sanctuary.v2';
const OLD_KEY = 'hnefatafl.sanctuary.v1';
export const defaults = { sound: false, music: true, volume: 32, hints: true, coords: true };
export function freshSession(human = RAIDER, level = 'medium', prefs = { ...defaults }) {
  const state = opening();
  return { state, ply: 0, lastOpponent: null, undo: null, seen: { [positionKey(state)]: 1 }, tail: [], human, level, prefs };
}

// Counts up to the last undo point + at most two pending position keys. Captures
// permanently change material, so earlier positions cannot recur in this segment.
export function currentCounts(session) {
  let counts = { ...session.seen };
  for (const { key, reset } of session.tail) {
    if (reset) counts = {};
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function takeTurn(session, move) {
  const state = playPosition(session.state, move);
  if (!state) return null;
  const ownMove = session.state.turn === session.human;
  const counts = currentCounts(session);
  const key = positionKey(state), reset = state.last.captures.length > 0;
  if (!state.result && !reset && counts[key] >= 2) state.result = { winner: 0, reason: 'repeat' };
  return {
    ...session, state, ply: session.ply + 1,
    lastOpponent: ownMove ? session.lastOpponent : state.last,
    undo: ownMove ? { state: session.state, ply: session.ply, lastOpponent: session.lastOpponent } : session.undo,
    seen: ownMove ? counts : session.seen,
    tail: [...(ownMove ? [] : session.tail), { key, reset }],
  };
}
export function undoTurn(session) {
  return session.undo ? { ...session, ...session.undo, undo: null, tail: [], motion: null } : session;
}

function preferences(raw) {
  const prefs = { ...defaults };
  for (const k of ['sound','music','hints','coords']) if (typeof raw?.[k] === 'boolean') prefs[k] = raw[k];
  if (Number.isFinite(raw?.volume)) prefs.volume = Math.max(0, Math.min(100, Math.round(raw.volume)));
  return prefs;
}
const validSide = side => side === RAIDER || side === GUARD;
const validSquare = n => Number.isInteger(n) && n >= 0 && n < 121;
const validLast = m => m === null || (m && validSquare(m.from) && validSquare(m.to) &&
  [RAIDER, GUARD, KING].includes(m.piece) && Array.isArray(m.captures) && m.captures.every(validSquare));
const validKey = k => /^[12][A-Za-z0-9_-]{41}$/.test(k);
function unpackState(raw) {
  if (!raw || !/^[0-3]{121}$/.test(raw.board) || !validSide(raw.turn) || !validLast(raw.last)) throw Error('position');
  const result = raw.result;
  if (result !== null && (!result || ![0,RAIDER,GUARD].includes(result.winner) ||
    !['escape','capture','blocked','repeat'].includes(result.reason))) throw Error('result');
  const board = Uint8Array.from(raw.board, Number);
  if (board.filter(x => x === KING).length !== (result?.reason === 'capture' ? 0 : 1)) throw Error('king');
  return { board, turn: raw.turn, last: raw.last, result };
}
function unpackFrame(data) {
  if (!Number.isSafeInteger(data?.ply) || data.ply < 0 || !validLast(data.lastOpponent)) throw Error('turn');
  return { state: unpackState(data.state), ply: data.ply, lastOpponent: data.lastOpponent };
}
export function readSession(storage) {
  try {
    storage ??= window.localStorage;
    const data = JSON.parse(storage.getItem(KEY) || storage.getItem(OLD_KEY));
    if (!data || !validSide(data.human) || !LEVELS.some(l => l.id === data.level)) return freshSession();
    const base = freshSession(data.human, data.level, preferences(data.prefs));
    if (Array.isArray(data.moves)) {
      let migrated = base;
      for (const move of data.moves) {
        migrated = takeTurn(migrated, move);
        if (!migrated) return base;
      }
      return migrated;
    }
    if (!data.seen || Array.isArray(data.seen) || !Object.entries(data.seen).every(([k,v]) =>
      validKey(k) && Number.isInteger(v) && v >= 1 && v <= 3)) return base;
    if (!Array.isArray(data.tail) || data.tail.length > 2 || !data.tail.every(t => validKey(t.key) && typeof t.reset === 'boolean')) return base;
    return { ...base, ...unpackFrame(data), seen: data.seen, tail: data.tail, undo: data.undo ? unpackFrame(data.undo) : null };
  } catch { return freshSession(); }
}
export function storeSession(session, storage) {
  try {
    storage ??= window.localStorage;
    const frame = s => ({ state: { ...s.state, board: s.state.board.join('') }, ply:s.ply, lastOpponent:s.lastOpponent });
    const { human, level, prefs, seen, tail, undo } = session;
    storage.setItem(KEY, JSON.stringify({ ...frame(session), human, level, prefs, seen, tail, undo: undo && frame(undo) }));
    storage.removeItem(OLD_KEY);
    return true;
  } catch { return false; }
}
