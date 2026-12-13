import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CaretRight,
  Check,
  Robot,
  SlidersHorizontal,
  Sword,
  Users,
  X,
} from '@phosphor-icons/react';
import { GUARD, RAIDER } from './engine.js';
import { asset } from './assets.js';
import { LEVELS } from './session.js';
import { ForgedButton, ForgedCrest, RuneDiamond, TornEdge } from './VikingChrome.jsx';

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return typeof window !== 'undefined' && window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

async function closeTopLayer(element, onClosed) {
  if (!element || !element.open) {
    onClosed?.();
    return;
  }
  if (!supportsTopLayerExit()) {
    element.setAttribute('data-closing', '');
    const animations = element.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 420)),
      ]);
    }
    element.removeAttribute('data-closing');
  }
  if (element.open) element.close();
  onClosed?.();
}

export function LevelPicker({ level, onChange }) {
  return (
    <div className="levels" role="group" aria-label="Сложность ИИ">
      {LEVELS.map((l, index) => (
        <button
          type="button"
          className={level === l.id ? 'active' : ''}
          key={l.id}
          aria-pressed={level === l.id}
          title={`${l.title}. ${l.description}`}
          onClick={() => onChange(l.id)}
        >
          <span className="rank-diamonds" aria-hidden="true">
            {Array.from({ length: 4 }, (_, d) => (
              <RuneDiamond
                key={d}
                active={d <= index}
                tone={level === l.id ? 'gold' : 'crimson'}
                size={10}
              />
            ))}
          </span>
          <span>{l.title}</span>
          <small className="level-sub">{l.name}</small>
        </button>
      ))}
    </div>
  );
}

export function Dialogs({
  type,
  close,
  session,
  onStart,
  onPref,
  onLevel,
  onVolume,
  onSfxVolume,
}) {
  const dialog = useRef(null);
  const [mode, setMode] = useState(session.mode);
  const [side, setSide] = useState(session.human);
  const [level, setLevel] = useState(session.level);

  const requestClose = useCallback(() => {
    closeTopLayer(dialog.current, close);
  }, [close]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!node.open) node.showModal();

    const handleBackdropClick = (event) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== node) return;
      const rect = node.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) requestClose();
    };

    const handleCancel = (event) => {
      event.preventDefault();
      requestClose();
    };

    const handleNativeClose = () => {
      close();
    };

    node.addEventListener('click', handleBackdropClick);
    node.addEventListener('cancel', handleCancel);
    node.addEventListener('close', handleNativeClose);

    return () => {
      node.removeEventListener('click', handleBackdropClick);
      node.removeEventListener('cancel', handleCancel);
      node.removeEventListener('close', handleNativeClose);
      if (node.open) node.close();
    };
  }, [close, requestClose]);

  const { prefs } = session;
  const titles = { new: 'Новая сага', settings: 'Настройки' };
  const Icon = type === 'new' ? Sword : SlidersHorizontal;

  return (
    <dialog
      ref={dialog}
      {...({ closedby: 'any' })}
      aria-labelledby="dialog-title"
      className="dialog"
    >
      <TornEdge position="top" className="dialog-torn-top" />

      <div className="dialog-body">
        <div className="dialog-top">
          <span className="dialog-emblem">
            <ForgedCrest className="dialog-crest-img" />
            <Icon size={20} weight="duotone" aria-hidden="true" />
          </span>
          <button type="button" className="icon-button" aria-label="Закрыть окно" onClick={requestClose} autoFocus>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <h2 id="dialog-title">{titles[type]}</h2>

        {type === 'new' && (
          <>
            <h3>Режим игры</h3>
            <div className="mode-choice" role="group" aria-label="Режим игры">
              <button
                type="button"
                className={mode === 'ai' ? 'chosen' : ''}
                aria-pressed={mode === 'ai'}
                onClick={() => setMode('ai')}
              >
                <Robot size={18} weight="duotone" aria-hidden="true" />
                <span>
                  <b>Против ИИ</b>
                  <small>4 уровня сложности</small>
                </span>
              </button>
              <button
                type="button"
                className={mode === 'local' ? 'chosen' : ''}
                aria-pressed={mode === 'local'}
                onClick={() => setMode('local')}
              >
                <Users size={18} weight="duotone" aria-hidden="true" />
                <span>
                  <b>Вдвоём</b>
                  <small>На одном экране</small>
                </span>
              </button>
            </div>

            {mode === 'ai' && (
              <>
                <h3>Ваша сторона</h3>
                <div className="side-choice">
                  {[
                    [RAIDER, 'Нападающие', '24 фишки · окружить короля'],
                    [GUARD, 'Защитники', '12 + король · прорыв в угол'],
                  ].map(([id, title, goal]) => (
                    <button
                      type="button"
                      key={id}
                      aria-pressed={side === id}
                      className={side === id ? 'chosen' : ''}
                      onClick={() => setSide(id)}
                    >
                      <img
                        className="choice-portrait"
                        src={asset(id === RAIDER ? 'portrait-raider.webp' : 'portrait-guard.webp')}
                        alt=""
                      />
                      <b>{title}</b>
                      <small>{goal}</small>
                      {side === id && <Check className="chosen-check" size={15} aria-hidden="true" />}
                    </button>
                  ))}
                </div>

                <h3>Сложность ИИ</h3>
                <LevelPicker level={level} onChange={setLevel} />
                <p className="caption">{LEVELS.find((l) => l.id === level)?.description}</p>
              </>
            )}

            <ForgedButton
              variant="primary"
              className="dialog-action"
              onClick={() => {
                onStart(side, level, mode);
                requestClose();
              }}
            >
              Начать партию <CaretRight aria-hidden="true" />
            </ForgedButton>
          </>
        )}

        {type === 'settings' && (
          <>
            {session.mode === 'ai' && (
              <>
                <h3>Сложность ИИ</h3>
                <LevelPicker level={session.level} onChange={onLevel} />
                <p className="caption">{LEVELS.find((l) => l.id === session.level)?.description}</p>
              </>
            )}

            <div className="settings-list">
              {[
                ['music', 'Музыка', 'Северная лира и фоновая мелодия'],
                ['sound', 'Звуки игры', 'Фишки, столкновения клинков и фанфары'],
                ['hints', 'Подсветка ходов', 'Показывать доступные клетки при выборе'],
              ].map(([key, title, desc]) => (
                <label
                  key={key}
                  className="setting-switch"
                  data-audio-control={key === 'music' ? true : undefined}
                >
                  <span>
                    <b>{title}</b>
                    <small>{desc}</small>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-checked={!!prefs[key]}
                    checked={!!prefs[key]}
                    onChange={() => onPref(key)}
                  />
                </label>
              ))}
            </div>

            <label className="volume">
              <span>
                Громкость музыки <output>{prefs.volume}%</output>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                aria-label="Громкость музыки"
                value={prefs.volume}
                onChange={(e) => onVolume(Number(e.target.value))}
              />
            </label>

            <label className="volume">
              <span>
                Громкость звуков <output>{prefs.sfxVolume}%</output>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                aria-label="Громкость звуков"
                value={prefs.sfxVolume}
                onChange={(e) => onSfxVolume(Number(e.target.value))}
              />
            </label>

            <ForgedButton variant="primary" className="wide" onClick={requestClose}>
              Готово
            </ForgedButton>
          </>
        )}
      </div>

      <TornEdge position="bottom" className="dialog-torn-bottom" />
    </dialog>
  );
}
