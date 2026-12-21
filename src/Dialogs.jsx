import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  SlidersHorizontal,
  Sword,
  X,
} from '@phosphor-icons/react';
import { GUARD, RAIDER } from './engine.js';
import { asset } from './assets.js';
import { getLevelMeta, getStrings } from './i18n.js';
import { LEVELS } from './session.js';
import { ForgedButton, ForgedCrest, ModeEmblem, RuneActionButton } from './VikingChrome.jsx';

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

const ROMAN_TIERS = ['I', 'II', 'III', 'IV'];

export function LevelPicker({ level, onChange, lang = 'ru' }) {
  const t = getStrings(lang);
  const activeIdx = Math.max(0, LEVELS.findIndex((l) => l.id === level));
  const activeLevel = getLevelMeta(LEVELS[activeIdx]?.id || LEVELS[0].id, lang);
  const radius = 38;
  const circ = 2 * Math.PI * radius;

  return (
    <div className="sigil-picker">
      <div className="sigil-levels" role="group" aria-label={t.dialogs.aiDifficulty}>
        {LEVELS.map((l, index) => {
          const meta = getLevelMeta(l.id, lang);
          const isActive = level === l.id;
          const pct = (index + 1) / LEVELS.length;
          const dash = `${(circ * pct).toFixed(1)} ${circ.toFixed(1)}`;
          return (
            <button
              type="button"
              className={'sigil-tier' + (isActive ? ' is-active' : '')}
              key={l.id}
              aria-pressed={isActive}
              title={`${meta.title}. ${meta.description}`}
              onClick={() => onChange(l.id)}
            >
              <svg className="sigil-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
                <circle className="sigil-bg-ring" cx="50" cy="50" r={radius} />
                <g className="sigil-geo">
                  <polygon points="50,12 83,31 83,69 50,88 17,69 17,31" />
                  <polygon points="50,12 88,50 50,88 12,50" />
                </g>
                <circle
                  className="sigil-arc"
                  cx="50"
                  cy="50"
                  r={radius}
                  strokeDasharray={dash}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <span className="sigil-roman">{ROMAN_TIERS[index]}</span>
            </button>
          );
        })}
      </div>
      <div className="sigil-meta">
        <span className="sigil-active-title">· {activeLevel.title} ·</span>
        <p className="sigil-active-desc">{activeLevel.description}</p>
      </div>
    </div>
  );
}

export function Dialogs({
  type,
  close,
  session,
  lang = 'ru',
  onLangChange,
  onStart,
  onPref,
  onLevel,
  onVolume,
  onSfxVolume,
  onSfxPreview,
}) {
  const dialog = useRef(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  const [mode, setMode] = useState(session.mode);
  const [side, setSide] = useState(session.human);
  const [level, setLevel] = useState(session.level);

  const requestClose = useCallback(() => {
    closeTopLayer(dialog.current, () => closeRef.current?.());
  }, []);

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
      closeRef.current?.();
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
  }, [requestClose]);

  const { prefs } = session;
  const t = getStrings(lang);
  const d = t.dialogs;
  const titles = { new: d.newTitle, settings: d.settingsTitle };
  const Icon = type === 'new' ? Sword : SlidersHorizontal;

  return (
    <dialog
      ref={dialog}
      {...({ closedby: 'any' })}
      aria-labelledby="dialog-title"
      className="dialog"
    >
      <div className="dialog-body">
        <div className="dialog-top">
          <span className="dialog-emblem">
            <ForgedCrest className="dialog-crest-img" />
            <Icon size={20} weight="duotone" aria-hidden="true" />
          </span>
          <button type="button" className="icon-button" aria-label={d.close} onClick={requestClose} autoFocus>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <h2 id="dialog-title">{titles[type]}</h2>

        {type === 'new' && (
          <>
            <h3>{d.gameMode}</h3>
            <div className="mode-choice" role="group" aria-label={d.gameMode}>
              <button
                type="button"
                className={mode === 'ai' ? 'chosen' : ''}
                aria-pressed={mode === 'ai'}
                onClick={() => setMode('ai')}
              >
                <ModeEmblem mode="ai" />
                <span>
                  <b>{d.vsAi}</b>
                  <small>{d.vsAiSub}</small>
                </span>
              </button>
              <button
                type="button"
                className={mode === 'local' ? 'chosen' : ''}
                aria-pressed={mode === 'local'}
                onClick={() => setMode('local')}
              >
                <ModeEmblem mode="local" />
                <span>
                  <b>{d.local}</b>
                  <small>{d.localSub}</small>
                </span>
              </button>
            </div>

            {mode === 'ai' && (
              <>
                <h3>{d.yourSide}</h3>
                <div className="side-choice">
                  {[
                    [RAIDER, t.factions.raiders, d.raidersGoal],
                    [GUARD, t.factions.guards, d.guardsGoal],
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
                        src={asset(id === RAIDER ? 'token-raider.webp' : 'token-guard.webp')}
                        alt=""
                      />
                      <b>{title}</b>
                      <small>{goal}</small>
                      {side === id && <Check className="chosen-check" size={15} aria-hidden="true" />}
                    </button>
                  ))}
                </div>

                <h3>{d.aiDifficulty}</h3>
                <LevelPicker level={level} onChange={setLevel} lang={lang} />
              </>
            )}

            <RuneActionButton
              className="dialog-action wide"
              onClick={() => {
                onStart(side, level, mode);
                requestClose();
              }}
            >
              {d.startMatch}
            </RuneActionButton>
          </>
        )}

        {type === 'settings' && (
          <>
            {session.mode === 'ai' && (
              <>
                <h3>{d.aiDifficulty}</h3>
                <LevelPicker level={session.level} onChange={onLevel} lang={lang} />
              </>
            )}

            <div className="settings-list">
              <div className="setting-switch setting-lang-row">
                <span>
                  <b>{d.language}</b>
                  <small>Русский / English</small>
                </span>
                <div className="lang-segmented" role="group" aria-label={d.language}>
                  <button
                    type="button"
                    className={lang === 'ru' ? 'is-active' : ''}
                    aria-pressed={lang === 'ru'}
                    onClick={() => onLangChange?.('ru')}
                  >
                    RU
                  </button>
                  <button
                    type="button"
                    className={lang === 'en' ? 'is-active' : ''}
                    aria-pressed={lang === 'en'}
                    onClick={() => onLangChange?.('en')}
                  >
                    EN
                  </button>
                </div>
              </div>

              {[
                ['music', d.musicTitle, d.musicDesc],
                ['sound', d.soundTitle, d.soundDesc],
                ['hints', d.hintsTitle, d.hintsDesc],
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
                {d.musicVolume} <output>{prefs.volume}%</output>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                aria-label={d.musicVolume}
                value={prefs.volume}
                onChange={(e) => onVolume(Number(e.target.value))}
              />
            </label>

            <label className="volume">
              <span>
                {d.sfxVolume} <output>{prefs.sfxVolume}%</output>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                aria-label={d.sfxVolume}
                value={prefs.sfxVolume}
                onChange={(e) => onSfxVolume(Number(e.target.value))}
                onPointerUp={(e) => onSfxPreview?.(Number(e.currentTarget.value))}
                onKeyUp={(e) => onSfxPreview?.(Number(e.currentTarget.value))}
              />
            </label>

            <ForgedButton variant="primary" className="wide" onClick={requestClose}>
              {d.done}
            </ForgedButton>
          </>
        )}
      </div>
    </dialog>
  );
}
