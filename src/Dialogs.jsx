import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CaretRight,
  Check,
  LinkSimple,
  Robot,
  SlidersHorizontal,
  Sword,
  Users,
  X,
} from '@phosphor-icons/react';
import { GUARD, RAIDER } from './engine.js';
import { asset } from './assets.js';
import { LEVELS } from './session.js';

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
          <span className={'rank rank-' + index} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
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
  onImportSaga,
  onPref,
  onLevel,
  onVolume,
  onSfxVolume,
}) {
  const dialog = useRef(null);
  const [mode, setMode] = useState(session.mode);
  const [side, setSide] = useState(session.human);
  const [level, setLevel] = useState(session.level);
  const [sagaInput, setSagaInput] = useState('');
  const [sagaError, setSagaError] = useState('');

  const requestClose = useCallback(() => {
    closeTopLayer(dialog.current, close);
  }, [close]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!node.open) node.showModal();

    // Fallback light-dismiss for browsers without <dialog closedby="any">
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

  const { prefs, moves } = session;
  const titles = { new: 'Новая партия', settings: 'Настройки святилища' };
  const Icon = type === 'new' ? Sword : SlidersHorizontal;

  function handleImport(e) {
    e.preventDefault();
    if (!sagaInput.trim()) return;
    const ok = onImportSaga(sagaInput.trim());
    if (!ok) {
      setSagaError('Не удалось прочитать код партии. Проверьте ссылку или строку #saga=…');
    } else {
      setSagaError('');
      requestClose();
    }
  }

  return (
    <dialog
      ref={dialog}
      {...({ closedby: 'any' })}
      aria-labelledby="dialog-title"
      className="dialog"
    >
      <div className="dialog-top">
        <Icon size={22} weight="duotone" aria-hidden="true" />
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
                <small>4 уровня тактики</small>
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
                <b>Вдвоём за доской</b>
                <small>На одном экране</small>
              </span>
            </button>
          </div>

          {mode === 'ai' && (
            <>
              <h3>Ваша сторона</h3>
              <div className="side-choice">
                {[
                  [RAIDER, 'Нападающие', '24 фигуры · окружить короля'],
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
                      src={asset(id === RAIDER ? 'raider-portrait.webp' : 'guard-portrait.webp')}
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

          {moves.length > 0 && (
            <p className="replacement">
              Текущая летопись ({moves.length} {moves.length === 1 ? 'ход' : moves.length < 5 ? 'хода' : 'ходов'}) будет заменена новой партией.
            </p>
          )}

          <button
            type="button"
            className="primary dialog-action"
            onClick={() => {
              onStart(side, level, mode);
              requestClose();
            }}
          >
            Начать партию <CaretRight aria-hidden="true" />
          </button>

          <form className="saga-import" onSubmit={handleImport}>
            <label htmlFor="saga-code">
              <LinkSimple size={14} aria-hidden="true" /> Загрузить партию по ссылке или коду
            </label>
            <div className="saga-import-row">
              <input
                id="saga-code"
                type="text"
                placeholder="Вставьте #saga=…"
                value={sagaInput}
                onChange={(e) => {
                  setSagaInput(e.target.value);
                  if (sagaError) setSagaError('');
                }}
              />
              <button type="submit" className="secondary" disabled={!sagaInput.trim()}>
                Открыть
              </button>
            </div>
            {sagaError && <p className="saga-error" role="alert">{sagaError}</p>}
          </form>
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
              ['music', 'Музыка', '«Через перевал» · северная лира и свирель'],
              ['sound', 'Акустика фишек', 'Многослойный стук камня, взятия и звон короны'],
              ['ambient', 'Ветер святилища', 'Тихий шум хвойного перевала (при включённом звуке)'],
              ['particles', 'Туман и светлячки', 'Плавная дымка по краям лесной поляны'],
              ['hints', 'Подсветка ходов', 'Показывать доступные клетки при выборе'],
              ['evalBar', 'Шкала перевеса', 'Оценка позиции между нападающими и защитой'],
              ['threatRadar', 'Радар угроз короля', 'Пути побега в углы и уязвимые фигуры'],
              ['coords', 'Координаты поля', 'Буквы A–K и цифры 1–11 вокруг доски'],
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
                  {...({ switch: '' })}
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
              Громкость эффектов <output>{prefs.sfxVolume}%</output>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              aria-label="Громкость эффектов"
              value={prefs.sfxVolume}
              onChange={(e) => onSfxVolume(Number(e.target.value))}
            />
          </label>

          <button type="button" className="secondary wide" onClick={requestClose}>
            Готово
          </button>
        </>
      )}
    </dialog>
  );
}
