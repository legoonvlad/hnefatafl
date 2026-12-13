import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUp, Pause, Play } from '@phosphor-icons/react';
import { asset } from './assets.js';
import { ForgedCrest, LogoBrand } from './VikingChrome.jsx';

export const RULES = [
  {
    num: '01',
    title: 'Цель игры',
    sub: 'Прорыв конунга в угол',
    body: 'Король в центре стремится добраться до любого из четырёх угловых убежищ. Нападающие ходят первыми и пытаются окружить и пленить конунга.',
    note: 'Угловые клетки и трон открыты только для короля.',
    refuges: [0, 4, 20, 24],
    thrones: [12],
    pieces: [
      { id: 'k', kind: 'king', sq: [12, 4, 4] },
      { id: 'g1', kind: 'guard', sq: [11, 11, 11] },
      { id: 'g2', kind: 'guard', sq: [17, 17, 17] },
      { id: 'r1', kind: 'raider', sq: [2, 2, 2] },
      { id: 'r2', kind: 'raider', sq: [14, 14, 14] },
      { id: 'r3', kind: 'raider', sq: [22, 22, 22] },
    ],
    rays: [[], [4], []],
    effect: { sq: 4, kind: 'escape' },
  },
  {
    num: '02',
    title: 'Ход фигур',
    sub: 'Прямой путь как ладья',
    body: 'Все фишки ходят по горизонтали или вертикали на любое число свободных клеток, не перепрыгивая через других. Обычные воины не могут останавливаться на троне, но проходят сквозь пустой трон.',
    note: 'Нападающие и защитники двигаются одинаково.',
    refuges: [0],
    thrones: [12],
    pieces: [
      { id: 'g1', kind: 'guard', sq: [11, 14, 14] },
      { id: 'r1', kind: 'raider', sq: [2, 2, 2] },
      { id: 'k1', kind: 'king', sq: [17, 17, 17] },
    ],
    rays: [[12, 13, 14, 6, 16, 21], [12, 13, 14], []],
    effect: null,
  },
  {
    num: '03',
    title: 'Захват воинов',
    sub: 'Зажим с двух сторон',
    body: 'Вражеский воин снимается с поля, если зажать его с двух противоположных сторон по прямой. Пустой трон и угловые убежища враждебны обеим сторонам и заменяют вторую фишку.',
    note: 'Добровольный шаг между двумя врагами безопасен.',
    refuges: [0],
    thrones: [],
    pieces: [
      { id: 'r1', kind: 'raider', sq: [5, 11, 11] },
      { id: 'r2', kind: 'raider', sq: [13, 13, 13] },
      { id: 'g1', kind: 'guard', sq: [12, 12, null] },
    ],
    rays: [[11], [11], []],
    effect: { sq: 12, kind: 'slash' },
  },
  {
    num: '04',
    title: 'Стена щитов',
    sub: 'Массовый захват у края',
    body: 'Группа из двух и более воинов у края поля погибает разом, если замкнуть её с обоих флангов и перекрыть все клетки спереди. Одним точным ходом можно снять весь строй.',
    note: 'Король в стене щитов неуязвим — снимаются только воины.',
    refuges: [0],
    thrones: [],
    pieces: [
      { id: 'r1', kind: 'raider', sq: [0, 0, 0] },
      { id: 'r2', kind: 'raider', sq: [6, 6, 6] },
      { id: 'r3', kind: 'raider', sq: [7, 7, 7] },
      { id: 'r4', kind: 'raider', sq: [13, 3, 3] },
      { id: 'g1', kind: 'guard', sq: [1, 1, null] },
      { id: 'g2', kind: 'guard', sq: [2, 2, null] },
    ],
    rays: [[3], [3], []],
    effect: { sq: 1, sq2: 2, kind: 'wall' },
  },
  {
    num: '05',
    title: 'Пленение короля и кольцо',
    sub: 'Четыре стороны или осада',
    body: 'Король проигрывает, если окружён нападающими со всех 4 сторон (или с 3 сторон у пустого трона). Нападающие также побеждают, полностью отрезав всех защитников от краёв поля.',
    note: 'Край доски НЕ помогает пленить короля — нужны именно 4 фишки.',
    refuges: [],
    thrones: [],
    pieces: [
      { id: 'k', kind: 'king', sq: [12, 12, null] },
      { id: 'r1', kind: 'raider', sq: [7, 7, 7] },
      { id: 'r2', kind: 'raider', sq: [11, 11, 11] },
      { id: 'r3', kind: 'raider', sq: [13, 13, 13] },
      { id: 'r4', kind: 'raider', sq: [22, 17, 17] },
    ],
    rays: [[17], [17], []],
    effect: { sq: 12, kind: 'kingCapture' },
  },
  {
    num: '06',
    title: 'Крепость на краю',
    sub: 'Неприступная твердыня',
    body: 'Защитники мгновенно побеждают, если выстроят у края поля неуязвимую крепость, внутри которой король может свободно перемещаться, а нападающие не могут пробить стену.',
    note: 'Королю нужна хотя бы одна свободная клетка внутри крепости.',
    refuges: [],
    thrones: [],
    pieces: [
      { id: 'k', kind: 'king', sq: [2, 2, 2] },
      { id: 'g1', kind: 'guard', sq: [1, 1, 1] },
      { id: 'g2', kind: 'guard', sq: [11, 11, 11] },
      { id: 'g3', kind: 'guard', sq: [12, 12, 12] },
      { id: 'g4', kind: 'guard', sq: [13, 13, 13] },
      { id: 'g5', kind: 'guard', sq: [18, 3, 3] },
    ],
    rays: [[3], [3], [2, 3]],
    effect: { sq: 2, kind: 'fort' },
  },
];

const TOKEN_SRC = {
  raider: 'token-raider.webp',
  guard: 'token-guard.webp',
  king: 'token-king.webp',
};

const STEP_LABELS = ['Позиция', 'Ход', 'Итог'];

function CodexBoard({ rule, step }) {
  const refuges = new Set(rule.refuges || []);
  const thrones = new Set(rule.thrones || []);
  const raySquares = new Set(rule.rays?.[step] || []);

  return (
    <div className="codex-board-wrap">
      <div className="codex-board" role="img" aria-label={`Схема: ${rule.title}`}>
        {Array.from({ length: 25 }, (_, sq) => {
          const isRefuge = refuges.has(sq);
          const isThrone = thrones.has(sq);
          const isRay = raySquares.has(sq);
          const showFort =
            step === 2 && rule.effect?.kind === 'fort' && (sq === 2 || sq === 3);
          return (
            <div
              key={sq}
              className={
                'codex-cell' +
                (isRefuge ? ' is-refuge' : '') +
                (isThrone ? ' is-throne' : '') +
                (isRay ? ' is-ray' : '') +
                (showFort ? ' is-fort' : '')
              }
            >
              {isRefuge && <span className="codex-rune-corner" aria-hidden="true">◆</span>}
              {isThrone && <span className="codex-rune-throne" aria-hidden="true">◎</span>}
              {isRay && <span className="codex-ray-dot" aria-hidden="true" />}
            </div>
          );
        })}

        {/* Animated real tokens */}
        <AnimatePresence>
          {rule.pieces.map((p) => {
            const targetSq = p.sq[step];
            if (targetSq === null || targetSq === undefined) return null;
            const col = targetSq % 5;
            const row = Math.floor(targetSq / 5);
            return (
              <motion.div
                key={`${rule.num}-${p.id}`}
                className="codex-token"
                initial={false}
                animate={{
                  left: `${col * 20 + 10}%`,
                  top: `${row * 20 + 10}%`,
                  opacity: 1,
                  scale: 1,
                }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              >
                <img src={asset(TOKEN_SRC[p.kind])} alt="" draggable="false" />
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Step 2 effect overlay (swords / escape aura / king capture) */}
        <AnimatePresence>
          {step === 2 && rule.effect && (
            <motion.div
              key={`${rule.num}-fx`}
              className={`codex-effect is-${rule.effect.kind}`}
              style={{
                left: `${(rule.effect.sq % 5) * 20 + 10}%`,
                top: `${Math.floor(rule.effect.sq / 5) * 20 + 10}%`,
              }}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              {(rule.effect.kind === 'slash' || rule.effect.kind === 'wall') && (
                <div
                  className="codex-swords-strip"
                  style={{ backgroundImage: `url("${asset('swords-clash.webp')}")` }}
                />
              )}
              {rule.effect.kind === 'escape' && <span className="codex-aura-gold" />}
              {rule.effect.kind === 'kingCapture' && <span className="codex-aura-crimson" />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function Footer() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  const rule = RULES[activeIdx];

  useEffect(() => {
    if (!playing) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = setInterval(() => {
      setStep((s) => (s + 1) % 3);
    }, 2200);
    return () => clearInterval(timer);
  }, [playing, activeIdx]);

  function selectRule(idx) {
    setActiveIdx(idx);
    setStep(0);
  }

  return (
    <footer id="rules">
      <div className="footer-content shell">
        <div className="rules-header">
          <ForgedCrest className="rules-crest" />
          <h2 id="rules-title">Правила Хнефатафла</h2>
          <p className="rules-subtitle">Копенгагенский кодекс · 11×11</p>
        </div>

        <article className="codex-folio" aria-label="Интерактивный кодекс правил">
          <div className="codex-grid">
            {/* Left Column: Table of Contents */}
            <nav className="codex-toc" aria-label="Разделы правил">
              {RULES.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={item.num}
                    type="button"
                    className={'codex-toc-item' + (isActive ? ' is-active' : '')}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => selectRule(idx)}
                  >
                    <span className="codex-seal">{item.num}</span>
                    <span className="codex-toc-copy">
                      <b>{item.title}</b>
                      <small>{item.sub}</small>
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Right Column: Live Interactive Animated Folio */}
            <div className="codex-stage">
              <div className="codex-stage-head">
                <div>
                  <span className="codex-chapter-tag">Глава {rule.num}</span>
                  <h3>{rule.title}</h3>
                </div>
                <div className="codex-nav-arrows">
                  <button
                    type="button"
                    aria-label="Предыдущее правило"
                    onClick={() => selectRule((activeIdx + RULES.length - 1) % RULES.length)}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Следующее правило"
                    onClick={() => selectRule((activeIdx + 1) % RULES.length)}
                  >
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <CodexBoard rule={rule} step={step} />

              <div className="codex-controls">
                <div className="codex-steps" role="group" aria-label="Шаги демонстрации">
                  {STEP_LABELS.map((label, sIdx) => (
                    <button
                      key={label}
                      type="button"
                      className={'codex-step-pill' + (step === sIdx ? ' is-active' : '')}
                      aria-pressed={step === sIdx}
                      onClick={() => {
                        setPlaying(false);
                        setStep(sIdx);
                      }}
                    >
                      {sIdx + 1}. {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="codex-play-btn"
                  aria-label={playing ? 'Пауза анимации' : 'Воспроизвести анимацию'}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                  <span>{playing ? 'Пауза' : 'Повтор'}</span>
                </button>
              </div>

              <p className="codex-body">{rule.body}</p>
              <p className="codex-note">
                <b>Важно:</b> {rule.note}
              </p>
            </div>
          </div>
        </article>
      </div>

      <div className="footer-tail shell">
        <LogoBrand small />
        <span className="shortcuts-note">Esc · Z · H · F</span>
        <a href="#top" className="back-to-top">
          Наверх <ArrowUp size={15} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
