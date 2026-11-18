import React, { useEffect, useRef, useState } from 'react';
import { CompassRose, CornersOut, CornersIn, CrownSimple, ArrowCounterClockwise } from '@phosphor-icons/react';
import { RAIDER, GUARD, KING, CORNERS, THRONE, LETTERS, sideOf, coord } from './engine.js';
import { BoardMotion, SelectionSeal } from './BoardMotion.jsx';
import { asset } from './assets.js';

export const PIECES = {
  [RAIDER]: ['Нападающий', 'raider.webp'],
  [GUARD]: ['Защитник', 'guard.webp'],
  [KING]: ['Король', 'king.webp'],
};
export function Token({ piece }) {
  return <img className="token" draggable="false" alt="" src={asset(PIECES[piece][1])} />;
}

export function Board({ state, human, selected, options, onSquare, prefs, onUndo, canUndo, motion, children }) {
  const frame = useRef(null), grid = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [focusAt, setFocusAt] = useState(3);
  useEffect(() => {
    function change() { setExpanded(document.fullscreenElement === frame.current); }
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const close = e => { if (e.key === 'Escape' && !document.fullscreenElement) setExpanded(false); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [expanded]);
  async function enlarge() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (expanded) setExpanded(false);
    else if (frame.current.requestFullscreen) {
      try { await frame.current.requestFullscreen(); } catch { setExpanded(true); }
    } else setExpanded(true);
  }
  function keyboard(e, i) {
    let next = i;
    if (e.key === 'ArrowLeft' && i % 11 > 0) next--;
    else if (e.key === 'ArrowRight' && i % 11 < 10) next++;
    else if (e.key === 'ArrowUp' && i >= 11) next -= 11;
    else if (e.key === 'ArrowDown' && i < 110) next += 11;
    else if (e.key === 'Home') next = i - i % 11;
    else if (e.key === 'End') next = i - i % 11 + 10;
    else if (e.key === 'Escape' && selected !== null) { onSquare(selected); return; }
    else return;
    e.preventDefault(); setFocusAt(next); grid.current.children[next].focus();
  }

  return <section ref={frame} className={'board-frame' + (expanded ? ' expanded' : '')} aria-label="Игровое поле">
    {children}
    <div className="scene">
      <svg className="ink-def" width="0" height="0" aria-hidden="true"><defs><filter id="fjeld-ink" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" result="density" type="matrix" values=".28 .59 .13 0 0  .28 .59 .13 0 0  .28 .59 .13 0 0  0 0 0 1 0"/>
        <feComponentTransfer in="density" result="slate">
          <feFuncR type="table" tableValues=".035 .10 .20 .33 .48 .64 .80 .91 1"/>
          <feFuncG type="table" tableValues=".055 .15 .265 .40 .535 .66 .79 .88 .97"/>
          <feFuncB type="table" tableValues=".085 .22 .355 .49 .585 .66 .735 .81 .90"/>
        </feComponentTransfer>
        <feComponentTransfer in="density" result="ochre">
          <feFuncR type="table" tableValues=".05 .14 .29 .47 .62 .76 .89 .97 1"/>
          <feFuncG type="table" tableValues=".055 .14 .235 .355 .49 .63 .775 .89 .97"/>
          <feFuncB type="table" tableValues=".07 .15 .17 .235 .32 .43 .595 .76 .9"/>
        </feComponentTransfer>
        <feColorMatrix in="SourceGraphic" result="lichen" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 6.5 -6.5 0 -.16"/>
        <feComposite in="ochre" in2="lichen" operator="in" result="warm-stone"/>
        <feMerge><feMergeNode in="slate"/><feMergeNode in="warm-stone"/></feMerge>
      </filter></defs></svg>
      <div className="world">
        <img className="forest" src={asset('sanctuary.webp')} alt="" fetchPriority="high" draggable="false"/>
        <div className="stone-field">
          {prefs.coords && <><div className="axis x-axis" aria-hidden="true">{[...LETTERS].map(l => <span key={l}>{l}</span>)}</div>
          <div className="axis y-axis" aria-hidden="true">{Array.from({length: 11}, (_, i) => <span key={i}>{11 - i}</span>)}</div></>}
          <div className="grid" ref={grid} role="group" aria-label="Клетки поля. Стрелки для перемещения, ввод для выбора.">
            {Array.from(state.board, (piece, i) => {
              const valid = options.includes(i), corner = CORNERS.has(i);
              const center = Math.abs(i % 11 - 5) + Math.abs(Math.floor(i / 11) - 5) <= 2;
              const classes = ['cell', center && 'moss-cell', i === selected && 'selected',
                valid && prefs.hints && 'legal', corner && 'refuge', piece && 'occupied',
                !state.result && state.turn === human && sideOf(piece) === human && 'mine',
                state.last?.to === i && 'last-to', state.last?.from === i && 'last-from'].filter(Boolean).join(' ');
              const label = [coord(i), PIECES[piece]?.[0] || (corner ? 'Убежище' : i === THRONE ? 'Трон' : 'Пусто'), valid ? 'Разрешённый ход' : ''].filter(Boolean).join(', ');
              return <button key={i} type="button" className={classes} data-square={i} tabIndex={focusAt === i ? 0 : -1}
                aria-label={label} aria-pressed={i === selected} onFocus={() => setFocusAt(i)} onKeyDown={e => keyboard(e, i)}
                onClick={() => onSquare(i)}>
                {corner && <span className="refuge-mark"><CompassRose weight="regular"/></span>}
                {i === THRONE && !piece && <CrownSimple className="throne-mark" />}
                {selected === i && <SelectionSeal piece={piece}/>}
                {piece ? <Token piece={piece}/> : null}
                {valid && prefs.hints && <span className="move-dot"/>}
              </button>;
            })}
          </div>
          <BoardMotion gridRef={grid} motion={motion} Token={Token}/>
        </div>
      </div>
    </div>
    <div className="board-bar">
      {expanded ? <strong aria-live="polite">{state.result ? (state.result.winner ? (state.result.winner === human ? 'Вы победили' : 'Победа бота') : 'Ничья') :
        state.turn === human ? 'Ваш ход' : 'Ход бота'}</strong> :
        <div className="legend"><span><Token piece={KING}/> Король</span><span><CompassRose/> Убежище</span></div>}
      <div className="board-actions"><button type="button" className="expand" onClick={enlarge} aria-label={expanded ? 'Свернуть доску' : 'Развернуть доску'}>{expanded ? <CornersIn/> : <CornersOut/>}<span>{expanded ? 'Свернуть' : 'Во весь экран'}</span></button>
      <button type="button" className="undo" disabled={!canUndo} onClick={onUndo}><ArrowCounterClockwise size={16}/>Отменить ход</button></div>
    </div>
  </section>;
}
