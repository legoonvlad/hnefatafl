import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CaretDown, CheckCircle, CircleDashed, Diamond, List, MusicNotes, SpeakerSlash, SlidersHorizontal, Sword, X } from '@phosphor-icons/react';
import { Board } from './Board.jsx';
import { Dialogs } from './Dialogs.jsx';
import { Brand, Footer } from './content.jsx';
import { RAIDER, GUARD, sideOf, targets, coord } from './engine.js';
import { LEVELS, freshSession, readSession, storeSession, currentCounts, takeTurn, undoTurn } from './session.js';
import { motionDuration } from './BoardMotion.jsx';
import { useSoundtrack, unlockEffects, stoneSound } from './audio.js';
import { chooseMove } from './bot.js';
import { asset } from './assets.js';

const objective = { [RAIDER]: 'Окружите короля, пока он не достиг углового убежища.', [GUARD]: 'Проведите короля сквозь осаду в любое из четырёх убежищ.' };
const resultText = { escape: 'Король достиг убежища.', capture: 'Король окружён.', blocked: 'У соперника не осталось ходов.', repeat: 'Позиция повторилась трижды.' };

function usePreload() {
  useEffect(() => {
    let active = true, exitTimer;
    const loader = document.getElementById('voyage');
    if (!loader) return;
    function reveal() {
      if (!active || exitTimer) return;
      const minimum = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 780;
      exitTimer = setTimeout(() => {
        loader.classList.add('arrived'); loader.setAttribute('aria-hidden', 'true');
        document.getElementById('root').removeAttribute('inert');
      }, Math.max(0, minimum-performance.now()));
    }
    const files = ['sanctuary.webp','northern-march.webp','raider.webp','guard.webp','king.webp','raider-portrait.webp','guard-portrait.webp'];
    Promise.all([...files.map(file => { const img = new Image(); img.src = asset(file); return img.decode().catch(() => {}); }), document.fonts.ready]).then(reveal);
    const timeout = setTimeout(reveal, 4500);
    return () => { active = false; clearTimeout(exitTimer); clearTimeout(timeout); };
  }, []);
}
function Army({ side, human, board, motion }) {
  const raid = side === RAIDER;
  const count = board.reduce((n, p) => n + (sideOf(p) === side ? 1 : 0), 0) +
    (motion?.captures.filter(c => sideOf(c.piece) === side).length || 0);
  return <div className={'army-standard ' + (raid ? 'raid' : 'guard')}>
    <span className="portrait-frame"><img src={asset(raid ? 'raider-portrait.webp' : 'guard-portrait.webp')} alt=""/></span>
    <div className="army-name"><small>{side === human ? 'Ваша сторона' : 'Соперник'}</small><b>{raid ? 'Нападающие' : 'Защитники'}</b></div>
    <strong aria-label={'Фигур на поле ' + count}>{count}</strong>
  </div>;
}
export function App() {
  usePreload();
  const [session,setSession] = useState(readSession);
  const { state, human, level, prefs, motion, lastOpponent, ply } = session;
  const [selected,setSelected] = useState(null), [modal,setModal] = useState(null);
  const [saved,setSaved] = useState(true), [menu,setMenu] = useState(false), [feedback,setFeedback] = useState('');
  const [section,setSection] = useState(location.hash.slice(1) || 'top');
  const track = useSoundtrack(prefs);
  const soundEnabled = useRef(prefs.sound);
  soundEnabled.current = prefs.sound;
  const options = useMemo(() => selected === null ? [] : targets(state.board,selected), [selected,state]);
  const humanTurn = !state.result && state.turn === human;
  const busy = !!motion;
  useEffect(() => {
    const nav = () => { setSection(location.hash.slice(1) || 'top'); setMenu(false); };
    window.addEventListener('hashchange',nav);
    return () => window.removeEventListener('hashchange',nav);
  }, []);
  useEffect(() => { setSaved(storeSession(session)); }, [state, human, level, prefs]);
  const commit = useCallback((expected,move) => {
    setSelected(null); setFeedback('');
    setSession(prev => {
      if (prev.state !== expected || prev.motion) return prev;
      const next = takeTurn(prev,move);
      if (!next) return prev;
      const last = next.state.last;
      return { ...next, motion: { ...last, captures: last.captures.map(square => ({ square,piece:expected.board[square] })) } };
    });
  }, []);
  useEffect(() => {
    if (!motion) return;
    const duration = motionDuration(motion);
    const hit = setTimeout(() => { if (soundEnabled.current) stoneSound(!!motion.captures.length); }, Math.max(0,duration-120));
    const end = setTimeout(() => setSession(prev => prev.motion === motion ? { ...prev, motion:null } : prev),duration);
    return () => { clearTimeout(hit); clearTimeout(end); };
  }, [motion]);
  useEffect(() => {
    if (busy || state.result || state.turn === human) return;
    let active = true, worker;
    const recent = Object.keys(currentCounts(session));
    const deliver = move => { if (active && move) commit(state,move); };
    const fallback = () => { if (active) deliver(chooseMove(state, level, recent)); };
    const timer = setTimeout(() => {
      try {
        worker = window.__HNEFATAFL_OFFLINE__ ? new Worker(window.__HNEFATAFL_OFFLINE__.workerUrl) :
          new Worker(new URL('./bot.worker.js',import.meta.url),{type:'module'});
        worker.onmessage = e => deliver(e.data);
        worker.onerror = () => { worker.terminate(); fallback(); };
        worker.postMessage({ state, level, recent });
      } catch { fallback(); }
    }, 280);
    return () => { active = false; clearTimeout(timer); worker?.terminate(); };
  }, [state,busy,human,level,commit]);

  function select(i) {
    if (!humanTurn || busy) return;
    if (prefs.sound) unlockEffects();
    if (sideOf(state.board[i]) === human) {
      setSelected(selected === i ? null : i); setFeedback(''); return;
    }
    if (options.includes(i)) { commit(state,{from:selected,to:i}); return; }
    setFeedback(selected === null ? 'Выберите свою фигуру.' : 'Выберите свободную клетку по прямой.');
  }
  function undo() { setSelected(null); setFeedback(''); setSession(undoTurn); }
  function preference(key, value) { setSession(p => ({ ...p, prefs:{ ...p.prefs, [key]:value } })); }
  function changePref(key) {
    const enable = !prefs[key];
    if (key === 'sound' && enable) unlockEffects();
    if (key === 'music' && enable) track.activate();
    preference(key,enable);
  }
  function toggleMusic() {
    if (track.enabled) preference('music',false);
    else { track.activate(); preference('music',true); }
  }
  function newGame(side,difficulty) {
    setSession(prev => freshSession(side,difficulty,prev.prefs));
    setModal(null); setSelected(null); setFeedback('');
  }
  function show(type) { setMenu(false); setModal(type); }
  const result = busy ? null : state.result;
  const headline = result ? (result.winner ? result.winner === human ? 'Вы победили' : 'Победа бота' : 'Ничья') :
    busy ? (sideOf(motion.piece) === human ? 'Ход сделан' : 'Ход соперника') : humanTurn ? 'Ваш ход' : 'Ход бота';
  const last = lastOpponent && (coord(lastOpponent.from) + ' → ' + coord(lastOpponent.to) +
    (lastOpponent.captures.length ? ' · взято ' + lastOpponent.captures.length : ''));
  const hint = result ? resultText[result.reason] : busy ? coord(motion.from) + ' → ' + coord(motion.to) : feedback || (selected !== null ?
    (options.length ? 'Выберите клетку для хода.' : 'У этой фигуры нет хода.') : last ? 'Последний ход бота · ' + last :
    humanTurn ? 'Выберите фигуру на доске.' : 'Соперник выбирает ход…');
  const nav = [['top','Игра'],['rules','Правила'],['author','Об авторе']].map(([id,label]) =>
    <a key={id} className={section === id ? 'current' : ''} href={'#'+id} onClick={() => {setSection(id);setMenu(false);}}>{label}</a>);

  return <>
    <a className="skip" href="#game-title">К игровому полю</a>
    <header id="top"><div className="shell mast">
      <a className="home" href="#top" aria-label="Hnefatafl — к игре"><Brand/></a>
      <nav aria-label="Основное меню" className="desktop-nav">{nav}</nav>
      <div className="mast-actions">
        <button type="button" data-audio-control className="music-button" aria-label={track.enabled ? 'Выключить музыку' : 'Включить музыку'} aria-pressed={track.playing} onClick={toggleMusic}>
          {track.enabled ? <MusicNotes weight="duotone"/> : <SpeakerSlash/>}<span>Музыка</span></button>
        <button className="settings-button" aria-label="Настройки" onClick={() => show('settings')}><SlidersHorizontal/><span>Настройки</span></button>
        <button className="mobile-menu icon-button" aria-label="Меню сайта" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu?<X/>:<List/>}</button>
      </div>
      {menu && <nav aria-label="Разделы сайта" className="mobile-nav">{nav}</nav>}
    </div></header>
    <main>
      <section className="chapter" aria-labelledby="game-title">
        <img className="chapter-art" src={asset('northern-march.webp')} alt="" fetchPriority="high"/>
        <div className="chapter-inner shell"><div className="chapter-copy">
          <div className="eyebrow"><span/>Хнефатафл <Diamond weight="fill"/> 11 × 11</div>
          <h1 id="game-title" tabIndex="-1">Лесное святилище</h1>
          <p>{objective[human]}</p>
        </div><div className="chapter-actions"><button className="primary" onClick={() => show('new')}><Sword weight="duotone"/>Новая партия</button>
          <button className="level-link" aria-label="Изменить сложность бота" onClick={() => show('settings')}>Бот · {LEVELS.find(l => l.id === level).title}<CaretDown size={13}/></button></div></div>
      </section>
      <Board state={state} human={human} selected={selected} options={options} prefs={prefs} motion={motion} onSquare={select} canUndo={!!session.undo} onUndo={undo}>
        <div className="battle-rail"><div className="duel shell">
          <Army side={RAIDER} human={human} board={state.board} motion={motion}/>
          <div className="turn-info" aria-live="polite"><div className="turn-heading"><span className="turn-no">Ход {String(result || busy ? ply : ply+1).padStart(2,'0')}</span><h2>{headline}</h2></div><p>{hint}</p></div>
          <Army side={GUARD} human={human} board={state.board} motion={motion}/>
        </div></div>
      </Board>
      <div className="arena-foot shell"><span>{saved ? <CheckCircle size={15}/> : <CircleDashed size={15}/>} {saved ? 'Партия сохранена на устройстве' : 'Партия в этом окне'}</span></div>
    </main>
    <Footer/>
    {modal && <Dialogs key={modal} type={modal} close={() => setModal(null)} session={session} onStart={newGame} onPref={changePref}
      onLevel={value => setSession(p => ({...p,level:value}))} onVolume={value => preference('volume',value)}/>}
  </>;
}

