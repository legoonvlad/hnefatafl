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
  finaleOverlay,
  children,
}) {
  const localFrame = useRef(null);
  const frame = frameRef ?? localFrame;
  const grid = useRef(null);
  const ghost = useRef(null);
  const worldRef = useRef(null);
  const [focusAt, setFocusAt] = useState(THRONE);

  const theme = BOARD_THEME;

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

  function handleWorldMove(e) {
    if (!worldRef.current) return;
    const rect = worldRef.current.getBoundingClientRect();
    const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
    const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
    worldRef.current.style.setProperty('--torch-x', `${x}%`);
    worldRef.current.style.setProperty('--torch-y', `${y}%`);
  }

  const hintFrom = hint?.move ? cellCenterPct(theme, hint.move.from) : null;
  const hintTo = hint?.move ? cellCenterPct(theme, hint.move.to) : null;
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
      aria-label="Игровое поле"
    >
      <svg className="world-mask-defs" width="0" height="0" aria-hidden="true">
        <defs>
          <filter id="world-torn-feather" x="-12%" y="-5%" width="124%" height="110%">
            <feGaussianBlur stdDeviation="0.018" />
          </filter>
          <mask id="world-torn-mask" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox">
            <g filter="url(#world-torn-feather)">
              <path
                fill="white"
                d="M 0.022,0 L 0.976,0 C 0.955,0.14 0.922,0.22 0.946,0.36 C 0.968,0.49 0.988,0.58 0.952,0.72 C 0.928,0.82 0.964,0.92 0.982,1 L 0.018,1 C 0.048,0.89 0.074,0.78 0.042,0.64 C 0.014,0.51 0.022,0.40 0.056,0.27 C 0.078,0.17 0.040,0.08 0.022,0 Z"
              />
              <ellipse cx="0.014" cy="0.21" rx="0.028" ry="0.11" fill="black" opacity="0.6" />
              <ellipse cx="0.024" cy="0.69" rx="0.036" ry="0.14" fill="black" opacity="0.55" />
              <ellipse cx="0.986" cy="0.33" rx="0.034" ry="0.13" fill="black" opacity="0.6" />
              <ellipse cx="0.972" cy="0.81" rx="0.026" ry="0.09" fill="black" opacity="0.5" />
            </g>
          </mask>
        </defs>
      </svg>
      <div className="scene">
        <div
          className="arena-ambient-bg"
          style={{ backgroundImage: `url("${asset(theme.file)}")` }}
          aria-hidden="true"
        />
        <div ref={worldRef} className="world" onPointerMove={handleWorldMove}>
          <img
            className="forest theme-barrow"
            src={asset(theme.file)}
            alt=""
            fetchPriority="high"
            draggable="false"
          />
          <div className="torch-sheen" aria-hidden="true" />
          <BattleVFX ref={vfxRef} enabled={atmosphereRunning} />

          <div className="stone-field" style={theme.box}>
            <div
              className="grid"
              style={gridStyle}
              ref={grid}
              data-selected-side={selected !== null ? (sideOf(state.board[selected]) === RAIDER ? 'raider' : 'guard') : ''}
              role="group"
              aria-label="Клетки поля 11 на 11. Стрелки для перемещения, ввод или пробел для выбора."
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
                  PIECES[piece]?.[0] || (corner ? 'Убежище' : i === THRONE ? 'Трон' : 'Пусто'),
                  valid ? 'Разрешённый ход' : '',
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
          </div>
        </div>
        {finaleOverlay}
      </div>

      {(hudLeft || hudRight) && (
        <div className="arena-hud-dock">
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
