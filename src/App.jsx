import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CaretDoubleLeft,
  CaretDoubleRight,
  CaretLeft,
  CaretRight,
  Check,
  Crosshair,
  Eye,
  EyeSlash,
  Lightbulb,
  LinkSimple,
  List,
  MusicNotes,
  Pause,
  Play,
  SlidersHorizontal,
  SpeakerHigh,
  SpeakerSlash,
  Sword,
  X,
} from '@phosphor-icons/react';
import { Board } from './Board.jsx';
import { Dialogs } from './Dialogs.jsx';
import { Brand, Footer } from './content.jsx';
import {
  GUARD,
  KING,
  RAIDER,
  analyzeThreats,
  coord,
  sideOf,
  targets,
} from './engine.js';
import { chooseHint, chooseMove, evalToWinProb, evaluatePosition } from './ai.js';
import {
  LEVELS,
  activeState,
  applyMove,
  canUndoSession,
  currentCounts,
  exportSagaUrl,
  freshSession,
  importSagaString,
  jumpToPly,
  lastOpponentMove,
  readSession,
  stepUndo,
  storeSession,
} from './session.js';
import { motionDuration } from './BoardMotion.jsx';
import {
  playCapture,
  playFanfare,
  playGlideTick,
  playHintChime,
  playPickup,
  playSettle,
  unlockEffects,
  useAmbientSound,
  useSoundtrack,
} from './audio.js';
import { asset } from './assets.js';

const RESULT_TEXT = {
  escape: 'Король достиг углового убежища.',
  capture: 'Король полностью окружён.',
  blocked: 'У соперника не осталось разрешённых ходов.',
  repeat: 'Позиция повторилась трижды — ничья.',
};

function usePreload() {
  useEffect(() => {
    let active = true;
    let exitTimer;
    const loader = document.getElementById('voyage');
    if (!loader) return;
    function reveal() {
      if (!active || exitTimer) return;
      const minimum = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 620;
      exitTimer = setTimeout(() => {
        loader.classList.add('arrived');
        loader.setAttribute('aria-hidden', 'true');
        document.getElementById('root')?.removeAttribute('inert');
      }, Math.max(0, minimum - performance.now()));
    }
    const files = [
      'sanctuary.webp',
      'northern-march.webp',
      'raider.webp',
      'guard.webp',
      'king.webp',
      'raider-portrait.webp',
      'guard-portrait.webp',
    ];
    Promise.all([
      ...files.map((file) => {
        const img = new Image();
        img.src = asset(file);
        return img.decode().catch(() => {});
      }),
      document.fonts.ready,
    ]).then(reveal);
    const timeout = setTimeout(reveal, 4000);
    return () => {
      active = false;
      clearTimeout(exitTimer);
      clearTimeout(timeout);
    };
  }, []);
}

function FactionCard({ side, session, board, motion }) {
  const isRaider = side === RAIDER;
  const starting = isRaider ? 24 : 13;
  const onBoard =
    board.reduce((n, p) => n + (sideOf(p) === side ? 1 : 0), 0) +
    (motion?.captures?.filter((c) => sideOf(c.piece) === side).length || 0);
  const captured = Math.max(0, starting - onBoard);

  const roleLabel =
    session.mode === 'local'
      ? isRaider
        ? 'Игрок 1'
        : 'Игрок 2'
      : side === session.human
        ? 'Ваша сторона'
        : 'ИИ · ' + (LEVELS.find((l) => l.id === session.level)?.title || 'Воин');

  const isTurn = ! activeState(session).result && activeState(session).turn === side;

  return (
    <div className={'faction-card ' + (isRaider ? 'raid' : 'guard') + (isTurn ? ' active-turn' : '')}>
      <span className="portrait-frame">
        <img src={asset(isRaider ? 'raider-portrait.webp' : 'guard-portrait.webp')} alt="" />
      </span>
      <div className="faction-meta">
        <small>{roleLabel}</small>
        <b>{isRaider ? 'Нападающие' : 'Защитники'}</b>
        <span className="faction-losses" aria-label={`Потери: ${captured}`}>
          {captured > 0 ? `Потеряно ${captured}` : 'Полный строй'}
        </span>
      </div>
      <strong className="faction-count" aria-label={'Фигур на поле ' + onBoard}>
        {onBoard}
      </strong>
    </div>
  );
}

export function App() {
  usePreload();

  const [session, setSession] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#saga=')) {
      const imported = importSagaString(window.location.hash);
      if (imported) return imported;
    }
    return readSession();
  });

  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null);
  const [menu, setMenu] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [motion, setMotion] = useState(null);
  const [hint, setHint] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [atmosphereRunning, setAtmosphereRunning] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  const { mode, human, level, prefs, moves, cursor } = session;
  const state = activeState(session);
  const isAtTip = cursor === moves.length;
  const lastOpp = lastOpponentMove(session);

  const track = useSoundtrack(prefs);
  useAmbientSound(prefs);

  const soundPrefsRef = useRef({ sound: prefs.sound, sfxVolume: prefs.sfxVolume });
  soundPrefsRef.current = { sound: prefs.sound, sfxVolume: prefs.sfxVolume };

  const workerRef = useRef(null);
  const reqIdRef = useRef(0);
  const chronicleRef = useRef(null);

  const options = useMemo(() => (selected === null ? [] : targets(state.board, selected)), [selected, state]);
  const busy = !!motion;
  const canInteract = !state.result && !busy && !autoPlay && (mode === 'local' || state.turn === human);

  // Persist session to localStorage
  useEffect(() => {
    storeSession(session);
  }, [session]);

  // Listen for #saga= hash changes
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash.startsWith('#saga=')) {
        const imported = importSagaString(window.location.hash, prefs);
        if (imported) {
          setMotion(null);
          setSelected(null);
          setHint(null);
          setAutoPlay(false);
          setSession(imported);
        }
      }
      setMenu(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [prefs]);

  // Scroll active move row into view inside the chronicle
  useEffect(() => {
    const el = chronicleRef.current?.querySelector('[data-active-ply="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const commitMove = useCallback((expectedState, move, releaseOffset = null) => {
    setSelected(null);
    setFeedback('');
    setHint(null);
    setAutoPlay(false);

    setSession((prev) => {
      const curState = activeState(prev);
      if (curState !== expectedState) return prev;
      const next = applyMove(prev, move);
      if (!next) return prev;

      const last = activeState(next).last;
      const captures = last.captures.map((square) => ({
        square,
        piece: expectedState.board[square],
      }));
      setMotion({ ...last, captures, releaseOffset });
      return next;
    });
  }, []);

  // Motion timer & layered acoustic feedback
  useEffect(() => {
    if (!motion) return;
    const duration = motionDuration(motion);
    const settleAt = motion.releaseOffset ? 15 : Math.max(0, duration - 135);

    const soundTimer = setTimeout(() => {
      const { sound, sfxVolume } = soundPrefsRef.current;
      if (!sound) return;
      playSettle(motion.piece, sfxVolume);
      if (motion.captures?.length) {
        setTimeout(() => playCapture(motion.captures.length, sfxVolume), 55);
      }
    }, settleAt);

    const endTimer = setTimeout(() => {
      setMotion((cur) => (cur === motion ? null : cur));
    }, duration);

    return () => {
      clearTimeout(soundTimer);
      clearTimeout(endTimer);
    };
  }, [motion]);

  // Victory / defeat fanfare
  const prevResultRef = useRef(state.result);
  useEffect(() => {
    if (state.result && !prevResultRef.current && !busy) {
      if (soundPrefsRef.current.sound) {
        const outcome =
          state.result.winner === 0
            ? 'draw'
            : mode === 'local' || state.result.winner === human
              ? 'win'
              : 'loss';
        playFanfare(outcome, soundPrefsRef.current.sfxVolume);
      }
    }
    prevResultRef.current = state.result;
  }, [state.result, busy, human, mode]);

  // Run AI worker when it's AI's turn at the live tip
  useEffect(() => {
    if (mode !== 'ai' || !isAtTip || busy || autoPlay || state.result || state.turn === human) return;

    let active = true;
    const reqId = ++reqIdRef.current;
    const recent = Object.keys(currentCounts(session));

    const deliver = (move) => {
      if (active && move) commitMove(state, move);
    };

    const fallback = () => {
      if (active) deliver(chooseMove(state, level, recent));
    };

    const timer = setTimeout(() => {
      try {
        const worker = window.__HNEFATAFL_OFFLINE__
          ? new Worker(window.__HNEFATAFL_OFFLINE__.workerUrl)
          : new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' });
        workerRef.current = worker;
        worker.onmessage = (e) => {
          if (e.data?.id === reqId && e.data?.kind === 'move') {
            worker.terminate();
            deliver(e.data.result);
          }
        };
        worker.onerror = () => {
          worker.terminate();
          fallback();
        };
        worker.postMessage({ id: reqId, kind: 'move', state, level, recent });
      } catch {
        fallback();
      }
    }, 240);

    return () => {
      active = false;
      clearTimeout(timer);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [mode, isAtTip, busy, autoPlay, state, human, level, session, commitMove]);

  // Chronicle auto-play interval
  useEffect(() => {
    if (!autoPlay) return;
    if (cursor >= moves.length) {
      setAutoPlay(false);
      return;
    }
    const timer = setTimeout(() => {
      setSession((prev) => jumpToPly(prev, prev.cursor + 1));
    }, 750);
    return () => clearTimeout(timer);
  }, [autoPlay, cursor, moves.length]);

  const selectSquare = useCallback(
    (i, opts = {}) => {
      if (!canInteract) return;
      if (soundPrefsRef.current.sound) unlockEffects();

      if (sideOf(state.board[i]) === state.turn) {
        if (opts.forceSelect) {
          setSelected(i);
          setFeedback('');
          return;
        }
        if (selected !== i && soundPrefsRef.current.sound) {
          playPickup(state.board[i], soundPrefsRef.current.sfxVolume);
        }
        setSelected(selected === i ? null : i);
        setFeedback('');
        return;
      }

      if (selected !== null && options.includes(i)) {
        commitMove(state, { from: selected, to: i });
        return;
      }

      setFeedback(selected === null ? 'Выберите свою фигуру.' : 'Выберите подсвеченную клетку по прямой.');
    },
    [canInteract, state, selected, options, commitMove]
  );

  const requestHint = useCallback(() => {
    if (!canInteract || hintLoading) return;
    if (soundPrefsRef.current.sound) unlockEffects();
    setHintLoading(true);
    const reqId = ++reqIdRef.current;
    const recent = Object.keys(currentCounts(session));

    const finishHint = (res) => {
      setHintLoading(false);
      if (res) {
        setHint(res);
        setSelected(res.move.from);
        if (soundPrefsRef.current.sound) playHintChime(soundPrefsRef.current.sfxVolume);
      }
    };

    try {
      const worker = window.__HNEFATAFL_OFFLINE__
        ? new Worker(window.__HNEFATAFL_OFFLINE__.workerUrl)
        : new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        if (e.data?.id === reqId && e.data?.kind === 'hint') {
          worker.terminate();
          finishHint(e.data.result);
        }
      };
      worker.onerror = () => {
        worker.terminate();
        finishHint(chooseHint(state, recent));
      };
      worker.postMessage({ id: reqId, kind: 'hint', state, recent });
    } catch {
      finishHint(chooseHint(state, recent));
    }
  }, [canInteract, hintLoading, session, state]);

  const handleUndo = useCallback(() => {
    setMotion(null);
    setSelected(null);
    setHint(null);
    setFeedback('');
    setAutoPlay(false);
    setSession(stepUndo);
  }, []);

  const handleScrub = useCallback((targetPly) => {
    setMotion(null);
    setSelected(null);
    setHint(null);
    setFeedback('');
    setSession((prev) => jumpToPly(prev, targetPly));
  }, []);

  const handleShare = useCallback(async () => {
    const url = exportSagaUrl(session);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.location.hash = url.split('#')[1] || '';
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  }, [session]);

  function preference(key, value) {
    setSession((p) => ({ ...p, prefs: { ...p.prefs, [key]: value } }));
  }

  function togglePref(key) {
    const enable = !prefs[key];
    if (key === 'sound' && enable) unlockEffects();
    if (key === 'music' && enable) track.activate();
    preference(key, enable);
  }

  function toggleMusic() {
    if (track.enabled) preference('music', false);
    else {
      track.activate();
      preference('music', true);
    }
  }

  function startNewGame(side, difficulty, gameMode = 'ai') {
    setMotion(null);
    setSelected(null);
    setHint(null);
    setFeedback('');
    setAutoPlay(false);
    setSession((prev) => freshSession(side, difficulty, prev.prefs, gameMode));
  }

  function handleImportSaga(raw) {
    const imported = importSagaString(raw, prefs);
    if (!imported) return false;
    setMotion(null);
    setSelected(null);
    setHint(null);
    setFeedback('');
    setAutoPlay(false);
    setSession(imported);
    return true;
  }

  // Global keyboard shortcuts (disabled inside dialogs or text inputs)
  useEffect(() => {
    const onKey = (e) => {
      if (modal || e.target?.closest?.('input, textarea, dialog')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'я') {
        if (canUndoSession(session)) handleUndo();
      } else if (e.key === '[') {
        handleScrub(cursor - 1);
      } else if (e.key === ']') {
        handleScrub(cursor + 1);
      } else if (k === 'h' || k === 'р') {
        requestHint();
      } else if (k === 't' || k === 'е') {
        togglePref('threatRadar');
      } else if (k === 'f' || k === 'а') {
        document.querySelector('.board-actions .expand')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, session, cursor, handleUndo, handleScrub, requestHint]);

  // Evaluation bar calculation (lightweight static eval for instant response)
  const evalScore = useMemo(() => evaluatePosition(state), [state]);
  const guardProb = useMemo(() => evalToWinProb(evalScore), [evalScore]);
  const raiderProb = 100 - guardProb;
  const threats = useMemo(() => analyzeThreats(state), [state]);

  const result = busy ? null : state.result;
  const turnSideName = state.turn === RAIDER ? 'Нападающие' : 'Защитники';
  const headline = result
    ? result.winner === 0
      ? 'Ничья'
      : mode === 'local'
        ? result.winner === RAIDER
          ? 'Победа нападающих'
          : 'Победа защитников'
        : result.winner === human
          ? 'Вы победили'
          : 'Победа ИИ'
    : !isAtTip
      ? `Просмотр хода ${cursor}/${moves.length}`
      : busy
        ? 'Движение по камню'
        : mode === 'local'
          ? `Ход: ${turnSideName}`
          : state.turn === human
            ? 'Ваш ход'
            : `${LEVELS.find((l) => l.id === level)?.title || 'ИИ'} думает…`;

  const statusDetail = result
    ? RESULT_TEXT[result.reason]
    : !isAtTip
      ? 'Просматривается запись летописи. Можно продолжить с этой позиции.'
      : feedback ||
        (selected !== null
          ? options.length
            ? `Доступно клеток: ${options.length}. Потяните фишку или нажмите на цель.`
            : 'У выбранной фигуры нет свободного пути.'
          : lastOpp
            ? `Последний ход соперника: ${lastOpp.notation}`
            : state.turn === RAIDER
              ? 'Нападающие открывают осаду первым ходом.'
              : 'Выберите защитника или короля.');

  // Pair moves for chronicle table: [[ply1Move, ply2Move], ...]
  const movePairs = useMemo(() => {
    const pairs = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        turnNum: Math.floor(i / 2) + 1,
        ply1: i + 1,
        m1: moves[i],
        ply2: i + 2,
        m2: moves[i + 1] || null,
      });
    }
    return pairs;
  }, [moves]);

  return (
    <>
      <a className="skip" href="#arena">
        К игровому полю
      </a>

      <header id="top">
        <div className="shell mast">
          <a className="home" href="#top" aria-label="Hnefatafl — Лесное святилище">
            <Brand />
            <span className="site-subtitle">Лесное святилище</span>
          </a>

          <nav aria-label="Разделы" className="desktop-nav">
            <a href="#arena" className="current">Поле</a>
            <a href="#rules">Правила</a>
            <a href="#author">О проекте</a>
          </nav>

          <div className="mast-actions">
            <button
              type="button"
              className="util-pill"
              aria-label={atmosphereRunning ? 'Пауза атмосферы святилища' : 'Включить атмосферу святилища'}
              title={atmosphereRunning ? 'Пауза частиц тумана' : 'Запустить частицы тумана'}
              onClick={() => setAtmosphereRunning((v) => !v)}
            >
              {atmosphereRunning ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              <span>{atmosphereRunning ? 'Пауза тумана' : 'Туман'}</span>
            </button>

            <button
              type="button"
              className="util-pill"
              aria-pressed={prefs.zen}
              title="Чистый вид: скрыть боковые панели"
              onClick={() => togglePref('zen')}
            >
              {prefs.zen ? <EyeSlash size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              <span>Чистый вид</span>
            </button>

            <button
              type="button"
              data-audio-control
              className="util-pill"
              aria-label={track.enabled ? 'Выключить музыку' : 'Включить музыку'}
              aria-pressed={track.playing}
              onClick={toggleMusic}
            >
              {track.enabled ? <MusicNotes size={17} weight="duotone" aria-hidden="true" /> : <SpeakerSlash size={17} aria-hidden="true" />}
              <span>Музыка</span>
            </button>

            <button
              type="button"
              className="util-pill"
              aria-label="Настройки"
              onClick={() => setModal('settings')}
            >
              <SlidersHorizontal size={17} aria-hidden="true" />
              <span>Настройки</span>
            </button>

            <button type="button" className="primary header-cta" onClick={() => setModal('new')}>
              <Sword size={16} weight="duotone" aria-hidden="true" />
              <span>Новая партия</span>
            </button>

            <button
              type="button"
              className="mobile-menu icon-button"
              aria-label="Меню"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
            </button>
          </div>

          {menu && (
            <nav aria-label="Мобильное меню" className="mobile-nav">
              <a href="#arena" onClick={() => setMenu(false)}>Поле</a>
              <a href="#rules" onClick={() => setMenu(false)}>Правила</a>
              <a href="#author" onClick={() => setMenu(false)}>О проекте</a>
              <button type="button" onClick={() => { setMenu(false); togglePref('zen'); }}>
                {prefs.zen ? 'Показать панели' : 'Чистый вид'}
              </button>
              <button type="button" onClick={() => { setMenu(false); setModal('settings'); }}>
                Настройки
              </button>
            </nav>
          )}
        </div>
      </header>

      <main id="arena" className={prefs.zen ? 'zen-active' : ''}>
        <Board
          state={state}
          activeTurn={state.turn}
          canInteract={canInteract}
          selected={selected}
          options={options}
          prefs={prefs}
          motion={motion}
          hint={hint}
          onSquare={selectSquare}
          onCommitMove={(m, offset) => commitMove(state, m, offset)}
          onPickup={(piece) => {
            if (prefs.sound) {
              unlockEffects();
              playPickup(piece, prefs.sfxVolume);
            }
          }}
          onGlideCell={() => {
            if (prefs.sound) playGlideTick(prefs.sfxVolume);
          }}
          canUndo={canUndoSession(session)}
          onUndo={handleUndo}
          atmosphereRunning={atmosphereRunning}
        >
          {!prefs.zen && (
            <div className="arena-wings">
              {/* LEFT TACTICAL WING */}
              <aside className="wing left-wing" aria-label="Стороны и оценка позиции">
                <div className="wing-panel factions-panel">
                  <FactionCard side={RAIDER} session={session} board={state.board} motion={motion} />
                  <FactionCard side={GUARD} session={session} board={state.board} motion={motion} />
                </div>

                {prefs.evalBar && (
                  <div className="wing-panel eval-panel">
                    <div className="eval-labels">
                      <span className="eval-raid">Нападение {raiderProb}%</span>
                      <span className="eval-guard">Защита {guardProb}%</span>
                    </div>
                    <div className="eval-track" role="img" aria-label={`Оценка позиции: нападение ${raiderProb}%, защита ${guardProb}%`}>
                      <div className="eval-fill-raid" style={{ width: `${raiderProb}%` }} />
                      <div className="eval-fill-guard" style={{ width: `${guardProb}%` }} />
                    </div>
                  </div>
                )}

                <div className="wing-panel radar-panel">
                  <button
                    type="button"
                    className={'radar-toggle' + (prefs.threatRadar ? ' active' : '')}
                    aria-pressed={prefs.threatRadar}
                    onClick={() => togglePref('threatRadar')}
                  >
                    <Crosshair size={16} weight="duotone" aria-hidden="true" />
                    <span>Радар угроз</span>
                  </button>
                  <div className="radar-stats">
                    <span>
                      Пути короля к углам:{' '}
                      <b>{threats.kingEscapePaths.filter((p) => p.movesAway === 1).length} прямых</b>
                    </span>
                    <span>
                      Окружение короля: <b>{threats.kingSurroundCount}/4</b>
                    </span>
                  </div>
                </div>
              </aside>

              {/* RIGHT TACTICAL WING */}
              <aside className="wing right-wing" aria-label="Ход, советы и летопись">
                <div className={'wing-panel status-panel' + (result ? ' has-result' : '')} aria-live="polite">
                  <div className="turn-heading">
                    <span className="turn-no">Ход {String(cursor + (result ? 0 : 1)).padStart(2, '0')}</span>
                    <h1 id="game-title">{headline}</h1>
                  </div>
                  <p className="status-detail">{statusDetail}</p>

                  {result && (
                    <div className="result-actions">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => startNewGame(human === RAIDER ? GUARD : RAIDER, level, mode)}
                      >
                        Сменить сторону
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => startNewGame(human, level, mode)}
                      >
                        Реванш
                      </button>
                    </div>
                  )}

                  {!isAtTip && (
                    <div className="branch-actions">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => handleScrub(moves.length)}
                      >
                        К последнему ходу
                      </button>
                    </div>
                  )}
                </div>

                <div className="wing-panel tactical-actions">
                  <button
                    type="button"
                    className="action-btn"
                    disabled={!canInteract || hintLoading}
                    onClick={requestHint}
                    title="Совет мудреца (H)"
                  >
                    <Lightbulb size={16} weight="duotone" aria-hidden="true" />
                    <span>{hintLoading ? 'Поиск…' : 'Совет'}</span>
                  </button>

                  <button
                    type="button"
                    className="action-btn"
                    disabled={!canUndoSession(session)}
                    onClick={handleUndo}
                    title="Отменить ход (Z)"
                  >
                    <ArrowCounterClockwise size={16} aria-hidden="true" />
                    <span>Отменить</span>
                  </button>

                  <button
                    type="button"
                    className="action-btn"
                    onClick={handleShare}
                    title="Скопировать ссылку на летопись"
                  >
                    {copiedLink ? <Check size={16} aria-hidden="true" /> : <LinkSimple size={16} aria-hidden="true" />}
                    <span>{copiedLink ? 'Скопировано' : 'Ссылка'}</span>
                  </button>
                </div>

                {hint && (
                  <div className="wing-panel hint-box">
                    <div className="hint-head">
                      <b>Совет: {coord(hint.move.from)}–{coord(hint.move.to)}</b>
                      <span>глубина {hint.depth}</span>
                    </div>
                    <p>{hint.reason}</p>
                  </div>
                )}

                <div className="wing-panel chronicle-panel">
                  <div className="chronicle-head">
                    <b>Летопись партии</b>
                    <span>{moves.length} {moves.length === 1 ? 'ход' : moves.length < 5 ? 'хода' : 'ходов'}</span>
                  </div>

                  <div className="chronicle-list" ref={chronicleRef} tabIndex="0" aria-label="Список ходов партии">
                    {movePairs.length === 0 ? (
                      <p className="chronicle-empty">Партия ещё не начата. Первый ход за нападающими.</p>
                    ) : (
                      movePairs.map((row) => (
                        <div className="chronicle-row" key={row.turnNum}>
                          <span className="ply-num">{String(row.turnNum).padStart(2, '0')}.</span>
                          <button
                            type="button"
                            className={'ply-btn' + (cursor === row.ply1 ? ' active' : '')}
                            data-active-ply={cursor === row.ply1 ? 'true' : undefined}
                            onClick={() => handleScrub(row.ply1)}
                          >
                            {row.m1.notation}
                          </button>
                          {row.m2 ? (
                            <button
                              type="button"
                              className={'ply-btn' + (cursor === row.ply2 ? ' active' : '')}
                              data-active-ply={cursor === row.ply2 ? 'true' : undefined}
                              onClick={() => handleScrub(row.ply2)}
                            >
                              {row.m2.notation}
                            </button>
                          ) : (
                            <span className="ply-spacer" />
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="chronicle-transport" role="group" aria-label="Перемотка летописи">
                    <button
                      type="button"
                      aria-label="В начало партии"
                      disabled={cursor === 0}
                      onClick={() => {
                        setAutoPlay(false);
                        handleScrub(0);
                      }}
                    >
                      <CaretDoubleLeft size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Предыдущий ход"
                      disabled={cursor === 0}
                      onClick={() => {
                        setAutoPlay(false);
                        handleScrub(cursor - 1);
                      }}
                    >
                      <CaretLeft size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={autoPlay ? 'Остановить повтор' : 'Воспроизвести партию'}
                      disabled={moves.length === 0}
                      onClick={() => {
                        if (!autoPlay && isAtTip) handleScrub(0);
                        setAutoPlay((v) => !v);
                      }}
                    >
                      {autoPlay ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      aria-label="Следующий ход"
                      disabled={isAtTip}
                      onClick={() => {
                        setAutoPlay(false);
                        handleScrub(cursor + 1);
                      }}
                    >
                      <CaretRight size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="К последнему ходу"
                      disabled={isAtTip}
                      onClick={() => {
                        setAutoPlay(false);
                        handleScrub(moves.length);
                      }}
                    >
                      <CaretDoubleRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </Board>
      </main>

      <Footer />

      {modal && (
        <Dialogs
          key={modal}
          type={modal}
          close={() => setModal(null)}
          session={session}
          onStart={startNewGame}
          onImportSaga={handleImportSaga}
          onPref={togglePref}
          onLevel={(value) => setSession((p) => ({ ...p, level: value }))}
          onVolume={(value) => preference('volume', value)}
          onSfxVolume={(value) => preference('sfxVolume', value)}
        />
      )}
    </>
  );
}
