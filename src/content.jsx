import React, { useEffect, useState } from 'react';
import { ArrowUp, ArrowUpRight, CompassRose } from '@phosphor-icons/react';
import { asset } from './assets.js';

function MiniBoard({ cells, arrows = [] }) {
  // 5x5 tactical diagram: cell types: '' | 'throne' | 'refuge' | 'raider' | 'guard' | 'king' | 'target' | 'captured'
  return (
    <svg className="mini-diagram" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <marker id="diag-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#8b3b2e" />
        </marker>
      </defs>
      <rect x="2" y="2" width="116" height="116" rx="4" fill="#c9bea4" stroke="#85775e" strokeWidth="1.5" />
      {Array.from({ length: 25 }, (_, i) => {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const x = 5 + col * 22;
        const y = 5 + row * 22;
        const kind = cells[i] || '';
        const isSpecial = kind === 'throne' || kind === 'refuge';
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width="20"
              height="20"
              rx="2"
              fill={isSpecial ? '#9d8f72' : (col + row) % 2 === 0 ? '#ded5be' : '#d2c8ae'}
              stroke="#9a8d75"
              strokeWidth="0.7"
            />
            {kind === 'refuge' && (
              <path d={`M ${x + 10} ${y + 4} L ${x + 16} ${y + 10} L ${x + 10} ${y + 16} L ${x + 4} ${y + 10} Z`} fill="none" stroke="#5c4428" strokeWidth="1.3" />
            )}
            {kind === 'throne' && (
              <circle cx={x + 10} cy={y + 10} r="4.5" fill="none" stroke="#6f532c" strokeWidth="1.4" />
            )}
            {kind === 'target' && (
              <circle cx={x + 10} cy={y + 10} r="3" fill="#3a6b86" />
            )}
            {kind === 'raider' && (
              <circle cx={x + 10} cy={y + 10} r="6.8" fill="#2c3745" stroke="#161c24" strokeWidth="1.2" />
            )}
            {kind === 'guard' && (
              <circle cx={x + 10} cy={y + 10} r="6.8" fill="#f2e6cc" stroke="#6c593e" strokeWidth="1.2" />
            )}
            {kind === 'king' && (
              <g>
                <circle cx={x + 10} cy={y + 10} r="7.2" fill="#d9a54c" stroke="#5c3e18" strokeWidth="1.3" />
                <path d={`M ${x + 6.5} ${y + 12} L ${x + 7.5} ${y + 8} L ${x + 10} ${y + 10.5} L ${x + 12.5} ${y + 8} L ${x + 13.5} ${y + 12} Z`} fill="#493112" />
              </g>
            )}
            {kind === 'captured' && (
              <g opacity="0.5">
                <circle cx={x + 10} cy={y + 10} r="6.5" fill="#f2e6cc" stroke="#8b3b2e" strokeDasharray="2 2" strokeWidth="1.2" />
                <path d={`M ${x + 6} ${y + 6} L ${x + 14} ${y + 14} M ${x + 14} ${y + 6} L ${x + 6} ${y + 14}`} stroke="#8b3b2e" strokeWidth="1.6" />
              </g>
            )}
          </g>
        );
      })}
      {arrows.map(([from, to], idx) => {
        const x1 = 15 + (from % 5) * 22;
        const y1 = 15 + Math.floor(from / 5) * 22;
        const x2 = 15 + (to % 5) * 22;
        const y2 = 15 + Math.floor(to / 5) * 22;
        return <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#8b3b2e" strokeWidth="2.1" markerEnd="url(#diag-arrow)" />;
      })}
    </svg>
  );
}

export const RULES = [
  {
    title: 'Цель и асимметричная расстановка',
    body: '24 нападающих окружают 12 защитников и короля на доске 11 × 11. Нападающие всегда ходят первыми. Защитники побеждают, если король доберётся до любого из четырёх угловых убежищ. Нападающие побеждают, если полностью окружат короля.',
    diagram: {
      cells: { 0: 'refuge', 4: 'refuge', 2: 'raider', 10: 'raider', 14: 'raider', 22: 'raider', 7: 'guard', 11: 'guard', 12: 'king', 13: 'guard', 17: 'guard', 20: 'refuge', 24: 'refuge' },
      arrows: [[12, 4]],
    },
  },
  {
    title: 'Ход ладьи и особые камни',
    body: 'Любая фигура ходит на любое число свободных клеток по вертикали или горизонтали, не перепрыгивая через другие фигуры. Останавливаться на центральном троне (F6) и в четырёх угловых убежищах может только король — обычные воины могут лишь проходить через пустой трон.',
    diagram: {
      cells: { 0: 'refuge', 12: 'throne', 11: 'guard', 13: 'target', 14: 'target', 6: 'target', 16: 'target', 21: 'target' },
      arrows: [[11, 14]],
    },
  },
  {
    title: 'Захват «наковальней» и безопасный вход',
    body: 'Завершите ход рядом с вражеской фигурой так, чтобы с противоположной стороны её подпирала ваша фигура, пустой трон или пустое угловое убежище — враг снимается с доски. Одним ходом можно взять до трёх фигур. Добровольный шаг между двумя врагами не приводит к потере фигуры.',
    diagram: {
      cells: { 5: 'raider', 11: 'raider', 12: 'captured', 13: 'raider', 17: 'target' },
      arrows: [[5, 11]],
    },
  },
  {
    title: 'Пленение короля в поле и у края',
    body: 'Внутри доски короля нужно зажать нападающими с четырёх сторон (пустой трон F6 засчитывается как одна из сторон). Если король прижат к краю доски, достаточно закрыть три соседние клетки. Пустое угловое убежище при окружении короля не заменяет фигуру.',
    diagram: {
      cells: { 7: 'raider', 11: 'raider', 12: 'king', 13: 'raider', 22: 'raider', 17: 'target' },
      arrows: [[22, 17]],
    },
  },
  {
    title: 'Блокада и троекратное повторение',
    body: 'Если у стороны в её очередь не остаётся ни одного разрешённого хода, она проигрывает. Если одна и та же позиция с той же очередью хода повторяется на доске в третий раз, партия завершается вничью.',
    diagram: null,
  },
];

export function Brand({ small = false }) {
  return (
    <span className={'brand' + (small ? ' brand-small' : '')}>
      <span className="brand-flag" aria-hidden="true">
        <CompassRose weight="duotone" />
      </span>
      <span className="brand-text">Hnefatafl</span>
    </span>
  );
}

export function Footer() {
  const [author, setAuthor] = useState(window.__HNEFATAFL_OFFLINE__?.author ?? null);
  const [allOpen, setAllOpen] = useState(false);

  useEffect(() => {
    if (window.__HNEFATAFL_OFFLINE__) return;
    let live = true;
    fetch(import.meta.env.BASE_URL + 'author.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((a) => {
        if (live) setAuthor(a);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const links = (author?.links ?? []).filter((link) => /^https?:\/\//i.test(link.url));

  function toggleAllRules() {
    const next = !allOpen;
    setAllOpen(next);
    const list = document.querySelectorAll('#rules .rule-list details');
    list.forEach((d) => {
      d.open = next;
    });
  }

  return (
    <footer>
      <div className="footer-content shell">
        <section id="rules" className="rule-section" aria-labelledby="rules-title">
          <div className="section-head">
            <h2 id="rules-title">Как играть и побеждать</h2>
            <button
              type="button"
              className="toggle-all-btn"
              aria-expanded={allOpen}
              onClick={toggleAllRules}
            >
              {allOpen ? 'Свернуть все' : 'Развернуть все'}
            </button>
          </div>

          <div className="rule-list">
            {RULES.map((rule, i) => (
              <details
                key={rule.title}
                open={i === 0}
                onToggle={() => {
                  const items = [...document.querySelectorAll('#rules .rule-list details')];
                  if (items.length) setAllOpen(items.every((d) => d.open));
                }}
              >
                <summary>{rule.title}</summary>
                <div className="rule-body">
                  <p>{rule.body}</p>
                  {rule.diagram && <MiniBoard cells={rule.diagram.cells} arrows={rule.diagram.arrows} />}
                </div>
              </details>
            ))}
          </div>
        </section>

        <section id="author" className="author-section" aria-labelledby="author-title">
          <h2 id="author-title">{author?.name || 'О проекте «Лесное святилище»'}</h2>
          <p>
            {author?.bio ||
              'В основе игры — авторский эскиз каменной доски на лесной поляне. Во второй редакции поляна ожила: фишки перетаскиваются за указателем по законам физики, ИИ просчитывает угрозы до 7 полуходов и объясняет ходы, а всю партию можно пролистать или передать по ссылке.'}
          </p>
          {links.length > 0 && (
            <div className="author-links">
              {links.map((link) => (
                <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
                  {link.label}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
          <figure className="sketch-detail">
            <img
              src={asset('northern-march.webp')}
              alt="Северный отряд с алым стягом на горном перевале"
              loading="lazy"
            />
            <figcaption>Северный поход · заглавная панорама перевала</figcaption>
          </figure>
          <figure className="sketch-detail">
            <img
              src={asset('sanctuary.webp')}
              alt="Авторский эскиз — каменная доска среди деревьев и рунических камней"
              loading="lazy"
            />
            <figcaption>Авторский эскиз каменной доски</figcaption>
          </figure>
        </section>
      </div>

      <div className="footer-tail shell">
        <Brand small />
        <span className="shortcuts-note">
          Клавиши: Z — отмена · [ ] — летопись · H — совет · T — радар · F — весь экран
        </span>
        <a href="#top">
          К полю <ArrowUp size={15} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
