import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CompassRose,
  CornersIn,
  CornersOut,
  CrownSimple,
} from '@phosphor-icons/react';
import {
  CORNERS,
  GUARD,
  KING,
  LETTERS,
  RAIDER,
  SIZE,
  THRONE,
  analyzeThreats,
  coord,
  sideOf,
} from './engine.js';
import { BoardMotion, SelectionSeal } from './BoardMotion.jsx';
import { SanctuaryAtmosphere } from './SanctuaryAtmosphere.jsx';
import { useBoardDrag } from './useBoardDrag.js';
import { asset } from './assets.js';

export const PIECES = {
  [RAIDER]: ['Нападающий', 'raider.webp'],
  [GUARD]: ['Защитник', 'guard.webp'],
  [KING]: ['Король', 'king.webp'],
};

export function Token({ piece, danger = false }) {
  const roleClass = piece === KING ? 'is-king' : piece === GUARD ? 'is-guard' : 'is-raider';
  return (
    <span className={`medallion ${roleClass}${danger ? ' is-danger' : ''}`}>
      <img className="token" draggable="false" alt="" src={asset(PIECES[piece][1])} />
    </span>
  );
}

function cellCenterPct(sq) {
  return {
    x: ((sq % SIZE) + 0.5) * (100 / SIZE),
    y: (Math.floor(sq / SIZE) + 0.5) * (100 / SIZE),
  };
}

export function Board({
  state,
  activeTurn,
  canInteract,
  selected,
  options,
  prefs,
  motion,
  hint,
  onSquare,
  onCommitMove,
  onPickup,
  onGlideCell,
  canUndo,
  onUndo,
  atmosphereRunning,
  children,
}) {
  const frame = useRef(null);
  const grid = useRef(null);
  const ghost = useRef(null);
  const worldRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [focusAt, setFocusAt] = useState(THRONE);

  const threats = useMemo(() => {
    if (!prefs.threatRadar && !hint) return null;
    return analyzeThreats(state);
  }, [state, prefs.threatRadar, hint]);

  const vulnerableSet = useMemo(
    () => new Set(threats?.vulnerablePieces ?? []),
    [threats]
  );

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

  useEffect(() => {
    function change() {
      setExpanded(document.fullscreenElement === frame.current);
    }
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const close = (e) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setExpanded(false);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [expanded]);

  async function enlarge() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (expanded) setExpanded(false);
    else if (frame.current?.requestFullscreen) {
      try {
        await frame.current.requestFullscreen();
      } catch {
        setExpanded(true);
      }
    } else setExpanded(true);
  }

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

  const hintFrom = hint?.move ? cellCenterPct(hint.move.from) : null;
  const hintTo = hint?.move ? cellCenterPct(hint.move.to) : null;

  return (
    <section
      ref={frame}
      className={'board-frame' + (expanded ? ' expanded' : '')}
      aria-label="Игровое поле"
    >
      <div className="scene">
        <svg className="ink-def" width="0" height="0" aria-hidden="true">
          <defs>
            <filter id="fjeld-ink" colorInterpolationFilters="sRGB">
              <feColorMatrix
                in="SourceGraphic"
                result="density"
                type="matrix"
                values=".28 .59 .13 0 0  .28 .59 .13 0 0  .28 .59 .13 0 0  0 0 0 1 0"
              />
              <feComponentTransfer in="density" result="slate">
                <feFuncR type="table" tableValues=".035 .10 .20 .33 .48 .64 .80 .91 1" />
                <feFuncG type="table" tableValues=".055 .15 .265 .40 .535 .66 .79 .88 .97" />
                <feFuncB type="table" tableValues=".085 .22 .355 .49 .585 .66 .735 .81 .90" />
              </feComponentTransfer>
              <feComponentTransfer in="density" result="ochre">
                <feFuncR type="table" tableValues=".05 .14 .29 .47 .62 .76 .89 .97 1" />
                <feFuncG type="table" tableValues=".055 .14 .235 .355 .49 .63 .775 .89 .97" />
                <feFuncB type="table" tableValues=".07 .15 .17 .235 .32 .43 .595 .76 .9" />
              </feComponentTransfer>
              <feColorMatrix
                in="SourceGraphic"
                result="lichen"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 6.5 -6.5 0 -.16"
              />
              <feComposite in="ochre" in2="lichen" operator="in" result="warm-stone" />
              <feMerge>
                <feMergeNode in="slate" />
                <feMergeNode in="warm-stone" />
              </feMerge>
            </filter>
          </defs>
        </svg>

        <div ref={worldRef} className="world" onPointerMove={handleWorldMove}>
          <img
            className="forest"
            src={asset('sanctuary.webp')}
            alt=""
            fetchPriority="high"
            draggable="false"
          />
          <div className="torch-sheen" aria-hidden="true" />
          <SanctuaryAtmosphere enabled={prefs.particles && atmosphereRunning} />

          <div className="stone-field">
            {prefs.coords && (
              <>
                <div className="axis x-axis" aria-hidden="true">
                  {[...LETTERS].map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                </div>
                <div className="axis y-axis" aria-hidden="true">
                  {Array.from({ length: SIZE }, (_, i) => (
                    <span key={i}>{SIZE - i}</span>
                  ))}
                </div>
              </>
            )}

            <div
              className="grid"
              ref={grid}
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
                const isDanger =
                  prefs.threatRadar &&
                  ((piece === KING && (threats?.kingSurroundCount ?? 0) >= 3) || vulnerableSet.has(i));
                const isCritical = prefs.threatRadar && threats?.criticalSquare === i;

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
                  isCritical && 'critical-square',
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
                    {corner && (
                      <span className="refuge-mark" aria-hidden="true">
                        <CompassRose weight="regular" />
                      </span>
                    )}
                    {i === THRONE && !piece && <CrownSimple className="throne-mark" aria-hidden="true" />}
                    {selected === i && <SelectionSeal piece={piece} />}
                    {piece ? <Token piece={piece} danger={isDanger} /> : null}
                    {valid && prefs.hints && <span className="move-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {(prefs.threatRadar || hint) && (
              <svg className="tactical-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <marker id="hint-arrow-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#9de3b0" />
                  </marker>
                </defs>
                {prefs.threatRadar &&
                  threats?.kingEscapePaths.map((p, idx) => {
                    const pts = p.raySquares.map((sq) => {
                      const c = cellCenterPct(sq);
                      return `${c.x},${c.y}`;
                    }).join(' ');
                    return (
                      <polyline
                        key={`${p.corner}-${idx}`}
                        points={pts}
                        className={p.movesAway === 1 ? 'escape-ray urgent' : 'escape-ray watch'}
                      />
                    );
                  })}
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
            <BoardMotion gridRef={grid} motion={motion} Token={Token} />
          </div>
        </div>

      </div>

      {children}

      <div className="board-bar">
        <div className="legend">
          <span>
            <Token piece={KING} /> Король
          </span>
          <span>
            <CompassRose aria-hidden="true" /> Убежище
          </span>
        </div>
        <div className="board-actions">
          <button
            type="button"
            className="expand"
            onClick={enlarge}
            aria-label={expanded ? 'Свернуть доску' : 'Во весь экран'}
          >
            {expanded ? <CornersIn aria-hidden="true" /> : <CornersOut aria-hidden="true" />}
            <span>{expanded ? 'Свернуть' : 'Во весь экран'}</span>
          </button>
          <button type="button" className="undo" disabled={!canUndo} onClick={onUndo}>
            <ArrowCounterClockwise size={16} aria-hidden="true" />
            <span>Отменить</span>
          </button>
        </div>
      </div>
    </section>
  );
}
