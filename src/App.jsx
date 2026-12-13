import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CornersIn,
  CornersOut,
  Lightbulb,
  List,
  SpeakerHigh,
  SpeakerSlash,
  X,
} from '@phosphor-icons/react';
import { Board } from './Board.jsx';
import { Dialogs } from './Dialogs.jsx';
import { Footer } from './content.jsx';
import { BannerFrame, FinaleOverlay, LogoBrand, ShieldCounter, TornEdge } from './VikingChrome.jsx';
import {
  GUARD,
  KING,
  RAIDER,
  coord,
  sideOf,
  targets,
} from './engine.js';
import { chooseHint, chooseMove } from './ai.js';
import {
  BOARD_THEME,
  LEVELS,
  activeState,
  applyMove,
  canUndoSession,
  currentCounts,
  freshSession,
  getCellRectPct,
  importSagaString,
  readSession,
  stepUndo,
  storeSession,
} from './session.js';
import { glideDuration, motionDuration } from './BoardMotion.jsx';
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
  escape: 'Конунг вырвался в угловое убежище.',
  edgefort: 'Защитники возвели неприступную крепость у края поля.',
  capture: 'Конунг окружён и взят в плен.',
  encircled: 'Все защитники отрезаны от краёв поля.',
  blocked: 'У противника не осталось свободных путей.',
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
      const minimum = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3200;
      exitTimer = setTimeout(() => {
        loader.classList.add('arrived');
        loader.setAttribute('aria-hidden', 'true');
        document.getElementById('root')?.removeAttribute('inert');
      }, Math.max(0, minimum - performance.now()));
    }
    const files = [
      'saga-panorama.webp',
      'board-barrow.webp',
      'token-raider.webp',
      'token-guard.webp',
      'token-king.webp',
      'logo-crest.webp',
      'swords-clash.webp',
    ];
    Promise.all([
      ...files.map((file) => {
        const img = new Image();
        img.src = asset(file);
        return img.decode().catch(() => {});
      }),
      document.fonts.ready,
    ]).then(reveal);
    const timeout = setTimeout(reveal, 5500);
    return () => {
      active = false;
      clearTimeout(exitTimer);
      clearTimeout(timeout);
    };
  }, []);
}

function sqToWorldPct(sq, theme) {
  const box = theme.box;
  const left = parseFloat(box.left) / 100;
  const top = parseFloat(box.top) / 100;
  const width = parseFloat(box.width) / 100;
  const height = parseFloat(box.height) / 100;
  const cell = getCellRectPct(theme, sq);
  return {
    xPct: left + (cell.cx / 100) * width,
    yPct: top + (cell.cy / 100) * height,
  };
}

function FactionCard({ side, session, board, motion }) {
  const isRaider = side === RAIDER;
  const onBoard =
    board.reduce((n, p) => n + (sideOf(p) === side ? 1 : 0), 0) +
    (motion?.captures?.filter((c) => sideOf(c.piece) === side).length || 0);

  const roleLabel =
    session.mode === 'local'
      ? isRaider
        ? 'Игрок 1'
        : 'Игрок 2'
      : side === session.human
        ? 'Вы'
        : 'ИИ · ' + (LEVELS.find((l) => l.id === session.level)?.title || 'Воин');

  const isTurn = !activeState(session).result && activeState(session).turn === side;

  return (
    <div className={'faction-card ' + (isRaider ? 'raid' : 'guard') + (isTurn ? ' active-turn' : '')}>
      <img
        className="faction-token-icon"
        src={asset(isRaider ? 'token-raider.webp' : 'token-guard.webp')}
        alt=""
      />
      <div className="faction-meta">
        <small>{roleLabel}</small>
        <b>{isRaider ? 'Нападающие' : 'Защитники'}</b>
      </div>
      <ShieldCounter count={onBoard} active={isTurn} side={isRaider ? 'raider' : 'guard'} />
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
  const [motionState, setMotionState] = useState(null);
  const [hint, setHint] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [finaleDismissed, setFinaleDismissed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const boardFrameRef = useRef(null);

  const { mode, human, level, prefs, ply } = session;
  const state = activeState(session);
  const currentTheme = BOARD_THEME;

  const track = useSoundtrack(prefs);
  useAmbientSound(prefs);

  const soundPrefsRef = useRef({ sound: prefs.sound, sfxVolume: prefs.sfxVolume });
  soundPrefsRef.current = { sound: prefs.sound, sfxVolume: prefs.sfxVolume };
  const themeRef = useRef(currentTheme);
  themeRef.current = currentTheme;

  const workerRef = useRef(null);
  const reqIdRef = useRef(0);
  const vfxRef = useRef(null);

  const options = useMemo(() => (selected === null ? [] : targets(state.board, selected)), [selected, state]);
  const busy = !!motionState;
  const canInteract = !state.result && !busy && (mode === 'local' || state.turn === human);

  useEffect(() => {
    storeSession(session);
  }, [session]);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash.startsWith('#saga=')) {
        const imported = importSagaString(window.location.hash, prefs);
        if (imported) {
          setMotionState(null);
          setSelected(null);
          setHint(null);
          setSession(imported);
        }
      }
      setMenu(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [prefs]);

  const commitMove = useCallback((expectedState, move, releaseOffset = null) => {
    setSelected(null);
    setFeedback('');
    setHint(null);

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
      setMotionState({ ...last, captures, releaseOffset });
      return next;
    });
  }, []);

  // Motion timer, acoustic feedback & BattleVFX particle bursts
  useEffect(() => {
    if (!motionState) return;
    const flight = glideDuration(motionState);
    const duration = motionDuration(motionState);
    const settleAt = motionState.releaseOffset ? 15 : Math.max(0, flight - 20);

    const fxTimer = setTimeout(() => {
      const { sound, sfxVolume } = soundPrefsRef.current;
      if (sound) {
        playSettle(motionState.piece, sfxVolume);
      }
      const theme = themeRef.current;
      const dest = sqToWorldPct(motionState.to, theme);
      const side = motionState.piece === RAIDER ? 'raider' : 'guard';
      vfxRef.current?.triggerBurst({ ...dest, kind: 'settle', side });
    }, settleAt);

    let captureTimer = null;
    if (motionState.captures?.length) {
      captureTimer = setTimeout(() => {
        const { sound, sfxVolume } = soundPrefsRef.current;
        if (sound) {
          playCapture(motionState.captures.length, sfxVolume);
        }
        const theme = themeRef.current;
        for (const cap of motionState.captures) {
          const capPt = sqToWorldPct(cap.square, theme);
          vfxRef.current?.triggerBurst({ ...capPt, kind: 'capture' });
        }
      }, settleAt + 260);
    }

    const endTimer = setTimeout(() => {
      setMotionState((cur) => (cur === motionState ? null : cur));
    }, duration);

    return () => {
      clearTimeout(fxTimer);
      if (captureTimer) clearTimeout(captureTimer);
      clearTimeout(endTimer);
    };
  }, [motionState]);

  const prevResultRef = useRef(state.result);
  useEffect(() => {
    if (state.result && !prevResultRef.current && !busy) {
      setFinaleDismissed(false);
      const outcome =
        state.result.winner === 0
          ? 'draw'
          : mode === 'local' || state.result.winner === human
            ? 'win'
            : 'loss';
      if (soundPrefsRef.current.sound) {
        playFanfare(outcome, soundPrefsRef.current.sfxVolume);
      }
      if (state.result.winner === RAIDER && state.result.reason === 'capture') {
        const kingSq = state.last?.captures?.[state.last.captures.length - 1];
        const pt = kingSq !== undefined ? sqToWorldPct(kingSq, themeRef.current) : { xPct: 0.5, yPct: 0.5 };
        vfxRef.current?.triggerBurst({ ...pt, kind: 'kingCapture' });
      } else {
        vfxRef.current?.triggerBurst({ xPct: 0.5, yPct: 0.5, kind: 'victory' });
      }
    }
    prevResultRef.current = state.result;
  }, [state.result, state.last, busy, human, mode]);

  useEffect(() => {
    if (mode !== 'ai' || busy || state.result || state.turn === human) return;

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
  }, [mode, busy, state, human, level, session, commitMove]);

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

      setFeedback(selected === null ? 'Выберите свою фишку.' : 'Выберите руническую клетку по прямой.');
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
    setMotionState(null);
    setSelected(null);
    setHint(null);
    setFeedback('');
    setSession(stepUndo);
  }, []);

  function preference(key, value) {
    setSession((p) => ({ ...p, prefs: { ...p.prefs, [key]: value } }));
  }

  function togglePref(key) {
    const enable = !prefs[key];
    if (key === 'sound' && enable) unlockEffects();
    if (key === 'music' && enable) track.activate();
    preference(key, enable);
  }

  const audioActive = prefs.music || prefs.sound;
  function toggleAudioMute() {
    if (audioActive) {
      setSession((p) => ({ ...p, prefs: { ...p.prefs, music: false, sound: false } }));
    } else {
      track.activate();
      unlockEffects();
      setSession((p) => ({ ...p, prefs: { ...p.prefs, music: true, sound: true } }));
    }
  }

  function startNewGame(side, difficulty, gameMode = 'ai') {
    setMotionState(null);
    setSelected(null);
    setHint(null);
    setFeedback('');
    setFinaleDismissed(false);
    setSession((prev) => freshSession(side, difficulty, prev.prefs, gameMode));
  }

  const toggleFullscreen = useCallback(async () => {
    const node = boardFrameRef.current;
    if (!node) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setExpanded(false);
    } else if (expanded) {
      setExpanded(false);
    } else if (node.requestFullscreen) {
      try {
        await node.requestFullscreen();
        setExpanded(true);
      } catch {
        setExpanded(true);
      }
    } else {
      setExpanded(true);
    }
  }, [expanded]);

  useEffect(() => {
    const onFsChange = () => {
      setExpanded(document.fullscreenElement === boardFrameRef.current);
    };
    const onFsEsc = (e) => {
      if (e.key === 'Escape' && expanded && !document.fullscreenElement) {
        setExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('keydown', onFsEsc);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('keydown', onFsEsc);
    };
  }, [expanded]);

  useEffect(() => {
    const onKey = (e) => {
      if (modal || e.target?.closest?.('input, textarea, dialog')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'я') {
        if (canUndoSession(session)) handleUndo();
      } else if (k === 'h' || k === 'р') {
        requestHint();
      } else if (k === 'f' || k === 'а') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, session, handleUndo, requestHint, toggleFullscreen]);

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
          ? 'Славная победа'
          : 'Победа ИИ'
    : busy
      ? 'Движение фишки'
      : mode === 'local'
        ? `Ход: ${turnSideName}`
        : state.turn === human
          ? 'Ваш ход'
          : `${LEVELS.find((l) => l.id === level)?.title || 'ИИ'} мыслит…`;

  const statusDetail = result
    ? RESULT_TEXT[result.reason]
    : hint
      ? `Совет: ${coord(hint.move.from)}–${coord(hint.move.to)}. ${hint.reason}`
      : feedback ||
        (selected !== null
          ? options.length
            ? `Доступно ходов: ${options.length}`
            : 'У этой фишки нет свободного пути.'
          : '');

  const hudLeft = (
    <BannerFrame active={!result} className="hud-factions" aria-label="Стороны партии">
      <FactionCard side={RAIDER} session={session} board={state.board} motion={motionState} />
      <FactionCard side={GUARD} session={session} board={state.board} motion={motionState} />
    </BannerFrame>
  );

  const hudRight = (
    <BannerFrame active={!!result} className={'hud-status' + (result ? ' has-result' : '')} aria-live="polite">
      <div className="hud-status-head">
        <span className="turn-no">Ход {String(ply + (result ? 0 : 1)).padStart(2, '0')}</span>
        <h1 id="game-title">{headline}</h1>
      </div>
      {statusDetail && <p className="status-detail">{statusDetail}</p>}
      <div className="hud-actions">
        <button
          type="button"
          className="hud-link"
          disabled={!canUndoSession(session)}
          onClick={handleUndo}
          title="Отменить ход (Z)"
        >
          <ArrowCounterClockwise size={15} aria-hidden="true" />
          <span>Отменить</span>
        </button>
        <button
          type="button"
          className="hud-link"
          disabled={!canInteract || hintLoading}
          onClick={requestHint}
          title="Подсказать ход (H)"
        >
          <Lightbulb size={15} weight="duotone" aria-hidden="true" />
          <span>{hintLoading ? 'Поиск…' : 'Подсказать ход'}</span>
        </button>
        <button
          type="button"
          className="hud-link"
          onClick={toggleFullscreen}
          title={expanded ? 'Свернуть (Esc)' : 'Во весь экран (F)'}
        >
          {expanded ? <CornersIn size={15} aria-hidden="true" /> : <CornersOut size={15} aria-hidden="true" />}
          <span>{expanded ? 'Свернуть' : 'Во весь экран'}</span>
        </button>
        {result && finaleDismissed && (
          <button
            type="button"
            className="hud-link is-highlight"
            onClick={() => setFinaleDismissed(false)}
          >
            <span>Итог партии</span>
          </button>
        )}
      </div>
    </BannerFrame>
  );

  const finaleOverlay =
    result && !finaleDismissed ? (
      <FinaleOverlay
        result={result}
        humanSide={human}
        mode={mode}
        onNewGame={() => startNewGame(human, level, mode)}
        onSwapSides={() => startNewGame(human === RAIDER ? GUARD : RAIDER, level, mode)}
        onChooseMode={() => setModal('new')}
        onDismiss={() => setFinaleDismissed(true)}
      />
    ) : null;

  return (
    <>
      <a className="skip" href="#arena">
        К игровому полю
      </a>

      <header id="top">
        <div className="shell mast">
          <a className="home" href="#top" aria-label="Hnefatafl">
            <LogoBrand />
          </a>

          <nav aria-label="Навигация" className="mast-nav">
            <button type="button" className="nav-link" onClick={() => setModal('new')}>
              Новая сага
            </button>
            <a href="#rules" className="nav-link">
              Правила
            </a>
            <button
              type="button"
              className={'nav-link' + (prefs.hints ? ' is-active' : '')}
              aria-pressed={prefs.hints}
              onClick={() => togglePref('hints')}
            >
              Подсказки
            </button>
            <button type="button" className="nav-link" onClick={() => setModal('settings')}>
              Настройки
            </button>
          </nav>

          <div className="mast-actions">
            <button
              type="button"
              className="audio-icon-btn"
              aria-label={expanded ? 'Свернуть' : 'Во весь экран'}
              aria-pressed={expanded}
              title={expanded ? 'Свернуть (Esc)' : 'Во весь экран (F)'}
              onClick={toggleFullscreen}
            >
              {expanded ? <CornersIn size={19} aria-hidden="true" /> : <CornersOut size={19} aria-hidden="true" />}
            </button>

            <button
              type="button"
              data-audio-control
              className="audio-icon-btn"
              aria-label={audioActive ? 'Выключить звук' : 'Включить звук'}
              aria-pressed={audioActive}
              title={audioActive ? 'Выключить звук' : 'Включить звук'}
              onClick={toggleAudioMute}
            >
              {audioActive ? (
                <SpeakerHigh size={19} weight="duotone" aria-hidden="true" />
              ) : (
                <SpeakerSlash size={19} aria-hidden="true" />
              )}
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
              <button type="button" onClick={() => { setMenu(false); setModal('new'); }}>
                Новая сага
              </button>
              <a href="#rules" onClick={() => setMenu(false)}>
                Правила
              </a>
              <button type="button" onClick={() => { setMenu(false); togglePref('hints'); }}>
                Подсказки: {prefs.hints ? 'вкл' : 'выкл'}
              </button>
              <button type="button" onClick={() => { setMenu(false); setModal('settings'); }}>
                Настройки
              </button>
            </nav>
          )}
        </div>
        <TornEdge position="bottom" className="header-torn-edge" />
      </header>

      <main id="arena">
        <Board
          frameRef={boardFrameRef}
          expanded={expanded}
          state={state}
          activeTurn={state.turn}
          canInteract={canInteract}
          selected={selected}
          options={options}
          prefs={prefs}
          motion={motionState}
          hint={hint}
          vfxRef={vfxRef}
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
          atmosphereRunning={true}
          hudLeft={hudLeft}
          hudRight={hudRight}
          finaleOverlay={finaleOverlay}
        />
      </main>

      <Footer />

      {modal && (
        <Dialogs
          key={modal}
          type={modal}
          close={() => setModal(null)}
          session={session}
          onStart={startNewGame}
          onPref={togglePref}
          onLevel={(value) => setSession((p) => ({ ...p, level: value }))}
          onVolume={(value) => preference('volume', value)}
          onSfxVolume={(value) => preference('sfxVolume', value)}
        />
      )}
    </>
  );
}
