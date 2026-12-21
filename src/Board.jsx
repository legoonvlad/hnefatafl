import React, { useMemo, useRef, useState } from 'react';
import {
  CORNERS,
  GUARD,
  KING,
  RAIDER,
  SIZE,
  THRONE,
  analyzeThreats,
  coord,
  sideOf,
} from './engine.js';
import { BOARD_THEME, getCellRectPct } from './session.js';
import { BoardMotion, SelectionSeal } from './BoardMotion.jsx';
import { BattleVFX } from './BattleVFX.jsx';
import { TornEdge } from './VikingChrome.jsx';
import { useBoardDrag } from './useBoardDrag.js';
import { asset } from './assets.js';
import { getStrings } from './i18n.js';

export const PIECES = {
  [RAIDER]: ['Нападающий', 'token-raider.webp'],
  [GUARD]: ['Защитник', 'token-guard.webp'],
  [KING]: ['Король', 'token-king.webp'],
};

export function Token({ piece, danger = false }) {
  const roleClass = piece === KING ? 'is-king' : piece === GUARD ? 'is-guard' : 'is-raider';
  return (
    <span className={`medallion ${roleClass}${danger ? ' is-danger' : ''}`}>
      <img className="token" draggable="false" alt="" src={asset(PIECES[piece][1])} />
    </span>
  );
}

function cellCenterPct(theme, sq) {
  const r = getCellRectPct(theme, sq);
  return { x: r.cx, y: r.cy };
}

export function Board({
  frameRef,
  expanded = false,
  lang = 'ru',
  state,
  activeTurn,
  canInteract,
  selected,
  options,
  prefs,
  motion,
  hint,
  vfxRef,
  onSquare,
  onCommitMove,
  onPickup,
  onGlideCell,
  atmosphereRunning,
  hudLeft,
  hudRight,
  hudHidden = false,
  mobileTop = null,
  mobileBottom = null,
  startOverlay = null,
  finaleOverlay,
  children,
}) {
  const localFrame = useRef(null);
  const frame = frameRef ?? localFrame;
  const grid = useRef(null);
  const ghost = useRef(null);
  const [focusAt, setFocusAt] = useState(THRONE);

  const theme = BOARD_THEME;
  const pt = getStrings(lang).pieces;
  const pieceNames = {
    [RAIDER]: pt.raider,
    [GUARD]: pt.guard,
    [KING]: pt.king,
  };

  const threats = useMemo(() => {
    if (!hint) return null;
    return analyzeThreats(state);
  }, [state, hint]);

  const dragHandlers = useBoardDrag({
    gridRef: grid,
    ghostRef: ghost,
    board: state.board,
    activeTurn,
    canInteract,
    onSelect: onSquare,
    onCommitMove,
    onPickup,
    onGlideCell,
  });

  function keyboard(e, i) {
    let next = i;
    if (e.key === 'ArrowLeft' && i % SIZE > 0) next--;
    else if (e.key === 'ArrowRight' && i % SIZE < SIZE - 1) next++;
    else if (e.key === 'ArrowUp' && i >= SIZE) next -= SIZE;
    else if (e.key === 'ArrowDown' && i < SIZE * (SIZE - 1)) next += SIZE;
    else if (e.key === 'Home') next = i - (i % SIZE);
    else if (e.key === 'End') next = i - (i % SIZE) + SIZE - 1;
    else if (e.key === 'Escape' && selected !== null) {
      onSquare(selected);
      return;
    } else return;

    e.preventDefault();
    setFocusAt(next);
    grid.current?.children[next]?.focus();
  }

  const hintFrom = hint?.move ? cellCenterPct(theme, hint.move.from) : null;
  const hintTo = hint?.move ? cellCenterPct(theme, hint.move.to) : null;
  const lastFrom = state.last ? cellCenterPct(theme, state.last.from) : null;
  const lastTo = state.last ? cellCenterPct(theme, state.last.to) : null;
  const lastIsRaider = state.last?.piece === RAIDER;
  const gridStyle = useMemo(
    () => ({
      gridTemplateColumns: theme.colWeights.map((w) => `${w}fr`).join(' '),
      gridTemplateRows: theme.rowWeights.map((w) => `${w}fr`).join(' '),
    }),
    [theme]
  );

  return (
    <section
      ref={frame}
      className={'board-frame' + (expanded ? ' expanded' : '')}
      aria-label={pt.boardAria}
    >
      {mobileTop}
      <div className="scene">
        <div className="arena-ambient-bg" aria-hidden="true" />
        <div className="world">
          <img
            className="forest theme-barrow"
            src={asset(theme.file)}
            alt=""
            fetchPriority="high"
            draggable="false"
          />
          <BattleVFX ref={vfxRef} enabled={atmosphereRunning} />

          <div className="stone-field" style={theme.box}>
            {lastFrom && lastTo && (
              <svg className="last-move-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient
                    id="last-move-grad"
                    gradientUnits="userSpaceOnUse"
                    x1={lastFrom.x}
                    y1={lastFrom.y}
                    x2={lastTo.x}
                    y2={lastTo.y}
                  >
                    <stop offset="0%" stopColor={lastIsRaider ? '#f27480' : '#f2d492'} stopOpacity="0.14" />
                    <stop offset="100%" stopColor={lastIsRaider ? '#f27480' : '#f2d492'} stopOpacity="0.34" />
                  </linearGradient>
                </defs>
                <circle
                  cx={lastFrom.x}
                  cy={lastFrom.y}
                  r="1.15"
                  className="last-move-origin"
                  stroke={lastIsRaider ? '#f27480' : '#f2d492'}
                />
                <line
                  x1={lastFrom.x}
                  y1={lastFrom.y}
                  x2={lastTo.x}
                  y2={lastTo.y}
                  className="last-move-line"
                  stroke="url(#last-move-grad)"
                />
              </svg>
            )}

            <div
              className="grid"
              style={gridStyle}
              ref={grid}
              data-selected-side={selected !== null ? (sideOf(state.board[selected]) === RAIDER ? 'raider' : 'guard') : ''}
              role="group"
              aria-label={pt.gridAria}
              onPointerMove={dragHandlers.onPointerMove}
              onPointerUp={dragHandlers.onPointerUp}
              onPointerCancel={dragHandlers.onPointerCancel}
            >
              {Array.from(state.board, (piece, i) => {
                const valid = options.includes(i);
                const corner = CORNERS.has(i);
                const center = Math.abs((i % SIZE) - 5) + Math.abs(Math.floor(i / SIZE) - 5) <= 2;
                const isMine = canInteract && sideOf(piece) === activeTurn;

                const classes = [
                  'cell',
                  center && 'moss-cell',
                  i === selected && 'selected',
                  valid && prefs.hints && 'legal',
                  corner && 'refuge',
                  piece && 'occupied',
                  isMine && 'mine',
                  state.last?.to === i && 'last-to',
                  state.last?.from === i && 'last-from',
                  hint?.move?.from === i && 'hint-from',
                  hint?.move?.to === i && 'hint-to',
                ]
                  .filter(Boolean)
                  .join(' ');

                const label = [
                  coord(i),
                  pieceNames[piece] || (corner ? pt.refuge : i === THRONE ? pt.throne : pt.empty),
                  valid ? pt.legalMove : '',
                ]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <button
                    key={i}
                    type="button"
                    className={classes}
                    data-square={i}
                    tabIndex={focusAt === i ? 0 : -1}
                    aria-label={label}
                    aria-pressed={i === selected}
                    onFocus={() => setFocusAt(i)}
                    onKeyDown={(e) => keyboard(e, i)}
                    onPointerDown={(e) => dragHandlers.onPointerDown(e, i)}
                    onClick={() => onSquare(i)}
                  >
                    {selected === i && <SelectionSeal piece={piece} />}
                    {piece ? <Token piece={piece} /> : null}
                    {valid && prefs.hints && <span className="runic-target" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {hint && (
              <svg className="tactical-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <marker id="hint-arrow-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#9de3b0" />
                  </marker>
                </defs>
                {hintFrom && hintTo && (
                  <line
                    x1={hintFrom.x}
                    y1={hintFrom.y}
                    x2={hintTo.x}
                    y2={hintTo.y}
                    className="hint-vector"
                    markerEnd="url(#hint-arrow-head)"
                  />
                )}
              </svg>
            )}

            <div ref={ghost} className="drag-ghost" aria-hidden="true" hidden />
            <BoardMotion gridRef={grid} motion={motion} Token={Token} theme={theme} />
            {startOverlay}
          </div>
        </div>
        {finaleOverlay}
      </div>

      {mobileBottom}

      {(hudLeft || hudRight) && (
        <div
          className={'arena-hud-dock' + (hudHidden ? ' is-hidden' : '')}
          aria-hidden={hudHidden || undefined}
        >
          <div className="arena-hud-slot arena-hud-left">{hudLeft}</div>
          <div className="arena-hud-slot arena-hud-right">{hudRight}</div>
        </div>
      )}

      {children}

      <div className="arena-seam" aria-hidden="true">
        <TornEdge position="top" className="footer-torn-edge" />
      </div>
    </section>
  );
}
