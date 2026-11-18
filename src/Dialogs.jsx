import React, { useEffect, useRef, useState } from 'react';
import { CaretRight, Check, SlidersHorizontal, Sword, X } from '@phosphor-icons/react';
import { RAIDER, GUARD } from './engine.js';
import { asset } from './assets.js';
import { LEVELS } from './session.js';

export function LevelPicker({ level, onChange }) {
  return <div className="levels" role="group" aria-label="Сложность бота">
    {LEVELS.map((l, index) => <button type="button" className={level === l.id ? 'active' : ''} key={l.id}
      aria-pressed={level === l.id} title={l.title + '. ' + l.description} onClick={() => onChange(l.id)}>
      <span className={'rank rank-' + index} aria-hidden="true"><i/><i/><i/></span>{l.name}
    </button>)}
  </div>;
}

export function Dialogs({ type, close, session, onStart, onPref, onLevel, onVolume }) {
  const dialog = useRef(null);
  const [side, setSide] = useState(session.human), [level, setLevel] = useState(session.level);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const { ply, prefs } = session;
  const titles = { new: 'Новая партия', settings: 'Настройки' };
  const Icon = type === 'new' ? Sword : SlidersHorizontal;
  return <dialog ref={dialog} aria-labelledby="dialog-title" className="dialog" onCancel={close}
    onClick={e => { if (e.target !== dialog.current) return; const r = dialog.current.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); }}>
    <div className="dialog-top"><Icon size={23} weight="duotone"/><button className="icon-button" aria-label="Закрыть" onClick={close} autoFocus><X size={20}/></button></div>
    <h2 id="dialog-title">{titles[type]}</h2>
    {type === 'new' && <>
      <h3>Ваша сторона</h3>
      <div className="side-choice">{[[RAIDER, 'Нападающие', 'Окружить короля'], [GUARD, 'Защитники', 'Вывести короля']].map(([id, title, goal]) =>
        <button key={id} aria-pressed={side === id} className={side === id ? 'chosen' : ''} onClick={() => setSide(id)}>
          <img className="choice-portrait" src={asset(id === RAIDER ? 'raider-portrait.webp' : 'guard-portrait.webp')} alt=""/><b>{title}</b><small>{goal}</small>{side === id && <Check className="chosen-check" size={15}/>}</button>)}</div>
      <h3>Сложность бота</h3><LevelPicker level={level} onChange={setLevel}/>
      <p className="caption">{LEVELS.find(l => l.id === level).description}</p>
      {ply > 0 && <p className="replacement">Новая партия заменит текущую на этом устройстве.</p>}
      <button className="primary dialog-action" onClick={() => onStart(side, level)}>Начать партию <CaretRight/></button>
    </>}
    {type === 'settings' && <>
      <h3>Сложность бота</h3><LevelPicker level={session.level} onChange={onLevel}/>
      <p className="caption">{LEVELS.find(l => l.id === session.level).description}</p>
      <div className="settings-list">{[
        ['music', 'Музыка', '«Через перевал» · северная лира и свирель'],
        ['sound', 'Звук фигур', 'Тихий стук при ходе и взятии'],
        ['hints', 'Подсветка ходов', 'Показывать доступные клетки'],
        ['coords', 'Координаты поля', 'Буквы и цифры по краям доски'],
      ].map(([key, title, desc]) => <label key={key} className="setting" data-audio-control={key === 'music' ? true : undefined}><span><b>{title}</b><small>{desc}</small></span>
        <input type="checkbox" checked={prefs[key]} onChange={() => onPref(key)}/><span className="switch" aria-hidden="true"/></label>)}</div>
      <label className="volume"><span>Громкость музыки <output>{prefs.volume}%</output></span><input type="range" min="0" max="100" aria-label="Громкость музыки" value={prefs.volume} onChange={e => onVolume(Number(e.target.value))}/></label>
      <button className="secondary wide" onClick={close}>Готово</button>
    </>}
  </dialog>;
}
