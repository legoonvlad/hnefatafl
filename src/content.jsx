import React from 'react';
import { ArrowUp } from '@phosphor-icons/react';
import { ForgedCrest, LogoBrand } from './VikingChrome.jsx';

function MiniBoard({ cells, arrows = [] }) {
  return (
    <svg className="mini-diagram" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <marker id="diag-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#e5b869" />
        </marker>
      </defs>
      <rect x="2" y="2" width="116" height="116" rx="4" fill="#1e0c12" stroke="#7d5336" strokeWidth="1.5" />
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
              fill={isSpecial ? '#361922' : (col + row) % 2 === 0 ? '#4d3a32' : '#3d2c27'}
              stroke="#6a4b3c"
              strokeWidth="0.7"
            />
            {kind === 'refuge' && (
              <path d={`M ${x + 10} ${y + 4} L ${x + 16} ${y + 10} L ${x + 10} ${y + 16} L ${x + 4} ${y + 10} Z`} fill="none" stroke="#e5b869" strokeWidth="1.3" />
            )}
            {kind === 'throne' && (
              <circle cx={x + 10} cy={y + 10} r="4.5" fill="none" stroke="#e5b869" strokeWidth="1.4" />
            )}
            {kind === 'target' && <circle cx={x + 10} cy={y + 10} r="3" fill="#e5b869" opacity="0.85" />}
            {kind === 'raider' && (
              <circle cx={x + 10} cy={y + 10} r="6.8" fill="#5c1b25" stroke="#dfd1b6" strokeWidth="1.2" />
            )}
            {kind === 'guard' && (
              <circle cx={x + 10} cy={y + 10} r="6.8" fill="#efe4ce" stroke="#705844" strokeWidth="1.4" />
            )}
            {kind === 'king' && (
              <g>
                <circle cx={x + 10} cy={y + 10} r="7.2" fill="#d9a54c" stroke="#361e09" strokeWidth="1.3" />
                <path d={`M ${x + 6.5} ${y + 12} L ${x + 7.5} ${y + 8} L ${x + 10} ${y + 10.5} L ${x + 12.5} ${y + 8} L ${x + 13.5} ${y + 12} Z`} fill="#361e09" />
              </g>
            )}
            {kind === 'captured' && (
              <g opacity="0.65">
                <circle cx={x + 10} cy={y + 10} r="6.5" fill="#efe4ce" stroke="#dc4855" strokeDasharray="2 2" strokeWidth="1.2" />
                <path d={`M ${x + 6} ${y + 6} L ${x + 14} ${y + 14} M ${x + 14} ${y + 6} L ${x + 6} ${y + 14}`} stroke="#dc4855" strokeWidth="1.6" />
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
        return <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e5b869" strokeWidth="2.1" markerEnd="url(#diag-arrow)" />;
      })}
    </svg>
  );
}

export const RULES = [
  {
    title: 'Цель игры',
    body: 'Король в центре стремится добраться до любого угла поля; нападающие пытаются окружить и пленить его.',
    diagram: {
      cells: { 0: 'refuge', 4: 'refuge', 2: 'raider', 10: 'raider', 14: 'raider', 22: 'raider', 7: 'guard', 11: 'guard', 12: 'king', 13: 'guard', 17: 'guard', 20: 'refuge', 24: 'refuge' },
      arrows: [[12, 4]],
    },
  },
  {
    title: 'Ход фигур',
    body: 'Все фишки ходят как ладья в шахматах на любое число свободных клеток по прямой. На трон и углы может вставать только король (проходить через пустой трон могут все).',
    diagram: {
      cells: { 0: 'refuge', 12: 'throne', 11: 'guard', 13: 'target', 14: 'target', 6: 'target', 16: 'target', 21: 'target' },
      arrows: [[11, 14]],
    },
  },
  {
    title: 'Захват воинов',
    body: 'Вражеский воин снимается с поля, если зажать его с двух сторон по горизонтали или вертикали. Пустой трон и угловые клетки враждебны всем и помогают в захвате.',
    diagram: {
      cells: { 5: 'raider', 11: 'raider', 12: 'captured', 13: 'raider', 17: 'target' },
      arrows: [[5, 11]],
    },
  },
  {
    title: 'Стена щитов',
    body: 'Группа из двух и более воинов у края поля погибает разом, если замкнуть её с обоих флангов и перекрыть все клетки спереди. Король стеной щитов не берётся.',
    diagram: {
      cells: { 0: 'raider', 1: 'captured', 2: 'captured', 3: 'raider', 6: 'raider', 7: 'raider', 13: 'target' },
      arrows: [[13, 3]],
    },
  },
  {
    title: 'Пленение короля и кольцо',
    body: 'Король проигрывает, если окружён нападающими со всех 4 сторон (или с 3 сторон у пустого трона; край поля не помогает). Нападающие также побеждают, полностью отрезав всех защитников от краёв поля.',
    diagram: {
      cells: { 7: 'raider', 11: 'raider', 12: 'king', 13: 'raider', 22: 'raider', 17: 'target' },
      arrows: [[22, 17]],
    },
  },
  {
    title: 'Крепость на краю',
    body: 'Защитники сразу побеждают, если выстроят у края поля неуязвимую крепость, в которой король может свободно двигаться.',
    diagram: {
      cells: { 1: 'guard', 2: 'king', 3: 'guard', 7: 'target', 11: 'guard', 12: 'guard', 13: 'guard' },
      arrows: [[2, 7]],
    },
  },
];

export function Footer() {
  return (
    <footer id="rules">
      <div className="footer-content shell">
        <div className="rules-header">
          <ForgedCrest className="rules-crest" />
          <h2 id="rules-title">Правила Хнефатафла</h2>
          <p className="rules-subtitle">Копенгагенские правила · 11×11</p>
        </div>

        <div className="rules-grid">
          {RULES.map((rule) => (
            <article key={rule.title} className="rule-card">
              <div className="rule-card-text">
                <h3>{rule.title}</h3>
                <p>{rule.body}</p>
              </div>
              {rule.diagram && <MiniBoard cells={rule.diagram.cells} arrows={rule.diagram.arrows} />}
            </article>
          ))}
        </div>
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
