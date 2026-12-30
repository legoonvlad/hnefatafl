import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CornersIn,
  CornersOut,
  Eye,
  EyeSlash,
  Lightbulb,
  List,
  SpeakerHigh,
  SpeakerSlash,
  Sword,
  X,
} from '@phosphor-icons/react';
import { Board } from './Board.jsx';
import { Dialogs } from './Dialogs.jsx';
import { Footer } from './content.jsx';
import { FinaleOverlay, HudPlaque, LogoBrand, RuneActionButton, ShieldCounter, TornEdge } from './VikingChrome.jsx';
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
import { IMPACT_RATIO, glideDuration, motionDuration } from './BoardMotion.jsx';
import {
  playCapture,
  playFanfare,
  playGlideTick,
  playHintChime,
  playSettle,
  unlockEffects,
  useAmbientSound,
  useSoundtrack,
} from './audio.js';
import { asset } from './assets.js';
import { getLevelMeta, getStrings } from './i18n.js';

function usePreload(onReady) {
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    let active = true;
    let exitTimer;
    const loader = document.getElementById('voyage');
    if (!loader) {
      readyRef.current?.();
      return;
    }
    function reveal() {
      if (!active || exitTimer) return;
      const minimum = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3200;
      exitTimer = setTimeout(() => {
        loader.classList.add('arrived');
        loader.setAttribute('aria-hidden', 'true');
        document.getElementById('root')?.removeAttribute('inert');
        readyRef.current?.();
      }, Math.max(0, minimum - performance.now()));
    }
    const files = [
      'saga-panorama.webp',
      'board-barrow.webp',
      'token-raider.webp',
      'token-guard.webp',
      'token-king.webp',
      'logo-crest.webp',
      'logo-crest-2d.webp',
      'logo-wordmark.webp',
      'logo-wordmark-2d.webp',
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

function FactionCard({ side, session, board, motion, lang }) {
  const t = getStrings(lang);
  const isRaider = side === RAIDER;
  const onBoard =
    board.reduce((n, p) => n + (sideOf(p) === side ? 1 : 0), 0) +
    (motion?.captures?.filter((c) => sideOf(c.piece) === side).length || 0);

  const levelTitle = getLevelMeta(session.level, lang).title;
  const roleLabel =
    session.mode === 'local'
      ? isRaider
        ? t.factions.player1
        : t.factions.player2
      : side === session.human
        ? t.factions.you
        : t.factions.aiPrefix + levelTitle;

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
        <b>{isRaider ? t.factions.raiders : t.factions.guards}</b>
      </div>
      <ShieldCounter count={onBoard} active={isTurn} side={isRaider ? 'raider' : 'guard'} lang={lang} />
    </div>
  );
}

export function App() {
  usePreload();

  const initialBootstrap = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#saga=')) {
      const imported = importSagaString(window.location.hash);
      if (imported) return { session: imported, started: true };
    }
    const saved = readSession();
    let prefs = saved.prefs;
    if (typeof window !== 'undefined') {
      if (window.__HNEFATAFL_PAGE_LANG__ === 'ru' || /\/ru(?:\/|\/index\.html)?$/i.test(window.location.pathname)) {
        prefs = { ...saved.prefs, lang: 'ru' };
      }
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang === 'en' || urlLang === 'ru') {
        prefs = { ...prefs, lang: urlLang };
      }
    }
    return {
      session: freshSession(saved.human, saved.level, prefs, saved.mode),
      started: false,
    };
  }, []);

  const [session, setSession] = useState(initialBootstrap.session);
  const [matchStarted, setMatchStarted] = useState(initialBootstrap.started);

  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null);
  const [menu, setMenu] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [motionState, setMotionState] = useState(null);
  const [hint, setHint] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [finaleDismissed, setFinaleDismissed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const matchStartRef = useRef(Date.now());
  const [matchDurationSec, setMatchDurationSec] = useState(0);

  useEffect(() => {
    const root = document.documentElement.style;
    const toCssUrl = (file) => {
      const src = asset(file);
      return src.startsWith('data:') ? `url("${src}")` : `url("${new URL(src, window.location.href).href}")`;
    };
    root.setProperty('--plaque-card-img', toCssUrl('plaque-card.webp'));
    root.setProperty('--plaque-btn-img', toCssUrl('plaque-btn.webp'));
  }, []);

  const boardFrameRef = useRef(null);

  const { mode, human, level, prefs, ply } = session;
  const lang = prefs.lang === 'ru' ? 'ru' : 'en';
  const t = getStrings(lang);
  const levelTitle = getLevelMeta(level, lang).title;
  const state = activeState(session);
  const currentTheme = BOARD_THEME;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && t.metaDesc) desc.setAttribute('content', t.metaDesc);
  }, [lang, t.pageTitle, t.metaDesc]);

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
  const canInteract = matchStarted && !state.result && !busy && (mode === 'local' || state.turn === human);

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
          setMatchStarted(true);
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
    const settleAt = Math.max(0, Math.round(flight * IMPACT_RATIO));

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

  const playedResultRef = useRef(state.result);
  useEffect(() => {
    if (!state.result) {
      playedResultRef.current = null;
      return;
    }
    if (!busy && playedResultRef.current !== state.result) {
      playedResultRef.current = state.result;
      setMatchDurationSec(Math.max(1, Math.round((Date.now() - matchStartRef.current) / 1000)));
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
  }, [state.result, state.last, busy, human, mode]);

  useEffect(() => {
    if (!matchStarted || mode !== 'ai' || busy || modal === 'new' || state.result || state.turn === human) return;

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
  }, [matchStarted, mode, busy, modal, state, human, level, session, commitMove]);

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
        setSelected(selected === i ? null : i);
        setFeedback('');
        return;
      }

      if (selected !== null && options.includes(i)) {
        commitMove(state, { from: selected, to: i });
        return;
      }

      setFeedback(selected === null ? t.status.selectOwn : t.status.selectLegal);
    },
    [canInteract, state, selected, options, commitMove, t.status.selectOwn, t.status.selectLegal]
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
        finishHint(chooseHint(state, recent, lang));
      };
      worker.postMessage({ id: reqId, kind: 'hint', state, recent, lang });
    } catch {
      finishHint(chooseHint(state, recent, lang));
    }
  }, [canInteract, hintLoading, session, state, lang]);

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
    setMatchStarted(true);
    matchStartRef.current = Date.now();
    setMatchDurationSec(0);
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
  const turnSideName = state.turn === RAIDER ? t.factions.raiders : t.factions.guards;
  const headline = !matchStarted
    ? t.status.opening
    : result
      ? result.winner === 0
        ? t.status.draw
        : mode === 'local'
          ? result.winner === RAIDER
            ? t.status.raiderWin
            : t.status.guardWin
          : result.winner === human
            ? t.status.gloriousWin
            : t.status.aiWin
      : busy
        ? t.status.moving
        : mode === 'local'
          ? t.status.localTurn(turnSideName)
          : state.turn === human
            ? t.status.yourTurn
            : t.status.aiThinking(levelTitle);

  const statusDetail = !matchStarted
    ? ''
    : result
      ? t.resultText[result.reason]
      : hint
        ? t.status.hintPrefix(coord(hint.move.from), coord(hint.move.to), hint.reason)
        : feedback ||
          (selected !== null
            ? options.length
              ? t.status.availableMoves(options.length)
              : t.status.noPath
            : '');

  const counts = useMemo(() => {
    let raiders = 0;
    let guards = 0;
    for (const p of state.board) {
      if (p === RAIDER) raiders++;
      else if (sideOf(p) === GUARD) guards++;
    }
    return { raiders, guards };
  }, [state.board]);

  const hudLeft = (
    <HudPlaque active={!result} className="hud-factions" aria-label={t.factions.aria}>
      <FactionCard side={RAIDER} session={session} board={state.board} motion={motionState} lang={lang} />
      <FactionCard side={GUARD} session={session} board={state.board} motion={motionState} lang={lang} />
    </HudPlaque>
  );

  const hudRight = (
    <div className="hud-right-stack">
      <HudPlaque active={!!result} className={'hud-status' + (result ? ' has-result' : '')} aria-live="polite">
        <div className="hud-status-head">
          <span className="turn-no">{t.status.turnNo(ply + (result ? 0 : 1))}</span>
          <h1 id="game-title">{headline}</h1>
        </div>
        {statusDetail && <p className="status-detail">{statusDetail}</p>}
      </HudPlaque>

      <div className="hud-btn-stack" role="group" aria-label={t.actions.turnActionsAria}>
        <button
          type="button"
          className="hud-standalone-btn"
          disabled={!canUndoSession(session)}
          onClick={handleUndo}
          title={t.actions.undoTitle}
        >
          <ArrowCounterClockwise size={16} aria-hidden="true" />
          <span>{t.actions.undo}</span>
        </button>
        <button
          type="button"
          className="hud-standalone-btn"
          disabled={!canInteract || hintLoading}
          onClick={requestHint}
          title={t.actions.hintTitle}
        >
          <Lightbulb size={16} weight="duotone" aria-hidden="true" />
          <span>{hintLoading ? t.actions.searching : t.actions.hint}</span>
        </button>
        <button
          type="button"
          className="hud-standalone-btn"
          onClick={toggleFullscreen}
          title={expanded ? t.actions.collapseTitle : t.actions.fullscreenTitle}
        >
          {expanded ? <CornersIn size={16} aria-hidden="true" /> : <CornersOut size={16} aria-hidden="true" />}
          <span>{expanded ? t.actions.collapse : t.actions.fullscreen}</span>
        </button>
        {result && finaleDismissed && (
          <button
            type="button"
            className="hud-standalone-btn is-highlight"
            onClick={() => setFinaleDismissed(false)}
          >
            <span>{t.actions.matchResult}</span>
          </button>
        )}
      </div>
    </div>
  );

  const isRaiderTurn = !state.result && state.turn === RAIDER;
  const isGuardTurn = !state.result && state.turn === GUARD;
  const raiderOnBoard =
    counts.raiders + (motionState?.captures?.filter((c) => sideOf(c.piece) === RAIDER).length || 0);
  const guardOnBoard =
    counts.guards + (motionState?.captures?.filter((c) => sideOf(c.piece) === GUARD).length || 0);

  const mobileTop = (
    <div className={'mobile-hud-top' + (hudHidden ? ' is-hidden' : '')} aria-live="polite">
      <div className={'mob-faction is-raider' + (isRaiderTurn ? ' is-turn' : '')}>
        <img className="mob-faction-token" src={asset('token-raider.webp')} alt={t.factions.raiders} />
        <ShieldCounter count={raiderOnBoard} active={isRaiderTurn} side="raider" lang={lang} />
      </div>
      <div className="mob-turn-center">
        <span className="mob-turn-no">{t.status.turnNo(ply + (result ? 0 : 1))}</span>
        <strong className="mob-turn-headline">{headline}</strong>
        {statusDetail && <span className="mob-turn-sub">{statusDetail}</span>}
      </div>
      <div className={'mob-faction is-guard' + (isGuardTurn ? ' is-turn' : '')}>
        <ShieldCounter count={guardOnBoard} active={isGuardTurn} side="guard" lang={lang} />
        <img className="mob-faction-token" src={asset('token-guard.webp')} alt={t.factions.guards} />
      </div>
    </div>
  );

  const mobileBottom = (
    <div className={'mobile-hud-bottom' + (hudHidden ? ' is-hidden' : '')}>
      <div className="mob-action-row" role="group" aria-label={t.actions.turnActionsAria}>
        <button
          type="button"
          className="mob-action-btn"
          disabled={!canUndoSession(session)}
          onClick={handleUndo}
        >
          <ArrowCounterClockwise size={15} aria-hidden="true" />
          <span>{t.actions.undo}</span>
        </button>
        <button
          type="button"
          className="mob-action-btn"
          disabled={!canInteract || hintLoading}
          onClick={requestHint}
        >
          <Lightbulb size={15} weight="duotone" aria-hidden="true" />
          <span>{hintLoading ? t.actions.searching : t.actions.hintShort}</span>
        </button>
        {result && finaleDismissed ? (
          <button
            type="button"
            className="mob-action-btn is-highlight"
            onClick={() => setFinaleDismissed(false)}
          >
            <span>{t.actions.resultShort}</span>
          </button>
        ) : (
          <button
            type="button"
            className="mob-action-btn"
            onClick={() => setModal('new')}
          >
            <Sword size={15} weight="duotone" aria-hidden="true" />
            <span>{t.actions.newShort}</span>
          </button>
        )}
      </div>
      <a href="#rules" className="mob-rules-jump">
        {t.nav.rules} ↓
      </a>
    </div>
  );

  const startOverlay =
    !matchStarted && !result ? (
      <div className="start-match-overlay">
        <svg className="start-match-celtic" viewBox="0 0 440 240" fill="none" aria-hidden="true">
          <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="220" cy="120" r="76" strokeWidth="1" strokeOpacity="0.82" />
            <circle cx="220" cy="120" r="88" strokeWidth="0.9" strokeOpacity="0.5" strokeDasharray="5 5" />
            {/* Clean 4-fold Celtic interlace diamond & vesica loops */}
            <polygon points="220,24 316,120 220,216 124,120" strokeWidth="1" strokeOpacity="0.72" />
            <polygon points="220,42 298,120 220,198 142,120" strokeWidth="0.85" strokeOpacity="0.45" />
            <path d="M 152 120 C 178 76, 262 76, 288 120 C 262 164, 178 164, 152 120 Z" strokeWidth="1" strokeOpacity="0.65" />
            <path d="M 220 52 C 254 84, 254 156, 220 188 C 186 156, 186 84, 220 52 Z" strokeWidth="0.95" strokeOpacity="0.58" />
            {/* Subtle horizontal Celtic wing knots */}
            <path d="M 28 120 C 56 96, 94 96, 124 120 C 94 144, 56 144, 28 120 Z" strokeWidth="0.95" strokeOpacity="0.62" />
            <path d="M 412 120 C 384 96, 346 96, 316 120 C 346 144, 384 144, 412 120 Z" strokeWidth="0.95" strokeOpacity="0.62" />
            <line x1="16" y1="120" x2="124" y2="120" strokeWidth="0.8" strokeOpacity="0.38" />
            <line x1="316" y1="120" x2="424" y2="120" strokeWidth="0.8" strokeOpacity="0.38" />
            {/* Cardinal micro-diamonds */}
            <polygon points="220,18 224,24 220,30 216,24" fill="currentColor" fillOpacity="0.6" stroke="none" />
            <polygon points="220,210 224,216 220,222 216,216" fill="currentColor" fillOpacity="0.6" stroke="none" />
            <polygon points="22,120 28,116 34,120 28,124" fill="currentColor" fillOpacity="0.55" stroke="none" />
            <polygon points="406,120 412,116 418,120 412,124" fill="currentColor" fillOpacity="0.55" stroke="none" />
          </g>
        </svg>
        <RuneActionButton className="start-match-btn" onClick={() => setModal('new')}>
          {t.actions.startMatch}
        </RuneActionButton>
      </div>
    ) : null;

  const finaleOverlay =
    result && !finaleDismissed ? (
      <FinaleOverlay
        result={result}
        humanSide={human}
        mode={mode}
        level={levelTitle}
        lang={lang}
        ply={ply}
        durationSec={matchDurationSec}
        counts={counts}
        onNewGame={() => startNewGame(human, level, mode)}
        onSwapSides={() => startNewGame(human === RAIDER ? GUARD : RAIDER, level, mode)}
        onChooseMode={() => setModal('new')}
        onDismiss={() => setFinaleDismissed(true)}
      />
    ) : null;

  return (
    <>
      <a className="skip" href="#arena">
        {t.skipToBoard}
      </a>

      <div id="top" className="top-anchor" aria-hidden="true" />
      <header className="site-header">
        <div className="shell mast arena-shell">
          <a
            className="home"
            href="#top"
            aria-label="Hnefatafl"
            onClick={(e) => {
              e.preventDefault();
              const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
            }}
          >
            <LogoBrand />
          </a>

          <nav aria-label={t.nav.aria} className="mast-nav">
            <button type="button" className="nav-link" onClick={() => setModal('new')}>
              {t.nav.newSaga}
            </button>
            <a href="#rules" className="nav-link">
              {t.nav.rules}
            </a>
            <button
              type="button"
              className={'nav-link' + (prefs.hints ? ' is-active' : '')}
              aria-pressed={prefs.hints}
              onClick={() => togglePref('hints')}
            >
              {t.nav.hints}
            </button>
            <button type="button" className="nav-link" onClick={() => setModal('settings')}>
              {t.nav.settings}
            </button>
          </nav>

          <div className="mast-actions">
            <button
              type="button"
              className="lang-toggle-btn"
              aria-label={t.actions.switchLang}
              title={t.actions.switchLang}
              onClick={() => preference('lang', lang === 'ru' ? 'en' : 'ru')}
            >
              <span>{lang === 'ru' ? 'EN' : 'RU'}</span>
            </button>

            <button
              type="button"
              className={'audio-icon-btn mast-hide-portrait' + (hudHidden ? ' is-toggled' : '')}
              aria-label={hudHidden ? t.actions.showHud : t.actions.hideHud}
              aria-pressed={hudHidden}
              title={hudHidden ? t.actions.showHud : t.actions.hideHud}
              onClick={() => setHudHidden((v) => !v)}
            >
              {hudHidden ? <EyeSlash size={19} aria-hidden="true" /> : <Eye size={19} weight="duotone" aria-hidden="true" />}
            </button>

            <button
              type="button"
              className="audio-icon-btn mast-hide-portrait"
              aria-label={expanded ? t.actions.collapse : t.actions.fullscreen}
              aria-pressed={expanded}
              title={expanded ? t.actions.collapseTitle : t.actions.fullscreenTitle}
              onClick={toggleFullscreen}
            >
              {expanded ? <CornersIn size={19} aria-hidden="true" /> : <CornersOut size={19} aria-hidden="true" />}
            </button>

            <button
              type="button"
              data-audio-control
              className="audio-icon-btn"
              aria-label={audioActive ? t.actions.muteAudio : t.actions.unmuteAudio}
              aria-pressed={audioActive}
              title={audioActive ? t.actions.muteAudio : t.actions.unmuteAudio}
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
              aria-label={t.nav.menu}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
            </button>
          </div>

          {menu && (
            <nav aria-label={t.nav.mobileAria} className="mobile-nav">
              <button type="button" onClick={() => { setMenu(false); setModal('new'); }}>
                {t.nav.newSaga}
              </button>
              <a href="#rules" onClick={() => setMenu(false)}>
                {t.nav.rules}
              </a>
              <button type="button" onClick={() => { setMenu(false); togglePref('hints'); }}>
                {t.nav.hints}: {prefs.hints ? t.nav.hintsStateOn : t.nav.hintsStateOff}
              </button>
              <button type="button" onClick={() => { setMenu(false); setModal('settings'); }}>
                {t.nav.settings}
              </button>
              <button type="button" onClick={() => { setMenu(false); toggleFullscreen(); }}>
                {expanded ? t.actions.collapse : t.actions.fullscreen}
              </button>
              <button type="button" onClick={() => { setMenu(false); preference('lang', lang === 'ru' ? 'en' : 'ru'); }}>
                {lang === 'ru' ? 'English (EN)' : 'Русский (RU)'}
              </button>
            </nav>
          )}
        </div>
        <TornEdge position="bottom" className="header-torn-edge" />
      </header>

      <main id="arena">
        <h1 className="sr-only">{t.seoH1}</h1>
        <Board
          frameRef={boardFrameRef}
          expanded={expanded}
          lang={lang}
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
          onPickup={() => {
            if (prefs.sound) unlockEffects();
          }}
          onGlideCell={() => {
            if (prefs.sound) playGlideTick(prefs.sfxVolume);
          }}
          atmosphereRunning={true}
          hudLeft={hudLeft}
          hudRight={hudRight}
          hudHidden={hudHidden}
          mobileTop={mobileTop}
          mobileBottom={mobileBottom}
          startOverlay={startOverlay}
          finaleOverlay={finaleOverlay}
        />
      </main>

      <Footer lang={lang} />

      {modal && (
        <Dialogs
          key={modal}
          type={modal}
          close={() => setModal(null)}
          session={session}
          lang={lang}
          onLangChange={(nextLang) => preference('lang', nextLang)}
          onStart={startNewGame}
          onPref={togglePref}
          onLevel={(value) => setSession((p) => ({ ...p, level: value }))}
          onVolume={(value) => {
            if (prefs.music) track.activate();
            preference('volume', value);
          }}
          onSfxVolume={(value) => preference('sfxVolume', value)}
          onSfxPreview={(value) => {
            if (prefs.sound) {
              unlockEffects();
              playSettle(GUARD, value);
            }
          }}
        />
      )}
    </>
  );
}
