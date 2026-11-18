import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowUp, BookOpen, CaretDown, CompassRose } from '@phosphor-icons/react';
import { asset } from './assets.js';

export const RULES = [
  ['Цель и расстановка', '24 нападающих окружают 12 защитников и короля. Нападающие ходят первыми. Защитники побеждают, если король доберётся до любого из четырёх угловых убежищ. Задача нападающих — окружить короля.'],
  ['Как ходят фигуры', 'Выберите свою фигуру, затем свободную клетку в том же ряду или столбце. Дальность любая. Перепрыгивать через фигуры нельзя. Только король может останавливаться на троне в центре и в углах. Через пустой трон может пройти любая фигура.'],
  ['Как взять фигуру', 'Завершите ход рядом с противником так, чтобы с противоположной стороны его подпирала ваша фигура, пустой трон или угловое убежище. Враг снимается с доски. За один ход можно взять несколько фигур. Добровольный вход между двумя врагами безопасен. Король тоже участвует во взятиях.'],
  ['Как окружить короля', 'Завершите ход нападающим рядом с королём и замкните окружение с четырёх сторон. Пустой трон заменяет одного нападающего. На краю требуется закрыть три соседние клетки доски. Пустое угловое убежище при окружении короля не заменяет фигуру.'],
  ['Конец партии и ничья', 'Сторона без разрешённого хода проигрывает. Если одна и та же позиция с той же очередью хода встречается трижды, партия заканчивается вничью.'],
];
export function Brand({ small = false }) {
  return <span className={'brand' + (small ? ' brand-small' : '')}><span className="brand-flag"><CompassRose weight="duotone" aria-hidden="true" /></span><span>Hnefatafl</span></span>;
}
export function Footer() {
  const [author, setAuthor] = useState(window.__HNEFATAFL_OFFLINE__?.author ?? null);
  useEffect(() => {
    if (window.__HNEFATAFL_OFFLINE__) return;
    let live = true;
    fetch(import.meta.env.BASE_URL + 'author.json').then(r => r.ok ? r.json() : null)
      .then(a => { if (live) setAuthor(a); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const links = (author?.links ?? []).filter(link => /^https?:\/\//i.test(link.url));
  return <footer>
    <div className="footer-content shell">
      <section id="rules" className="rule-section" aria-labelledby="rules-title">
        <div className="section-kicker"><BookOpen size={15} /> Правила</div>
        <h2 id="rules-title">Как играть</h2>
        
        <div className="rule-list">{RULES.map(([title, description], i) => <details key={title} open={i === 0}>
          <summary>{title}<CaretDown size={16} /></summary><p>{description}</p>
        </details>)}</div>
      </section>
      <section id="author" className="author-section" aria-labelledby="author-title">
        <div className="section-kicker"><CompassRose size={15} /> Об авторе</div>
        <h2 id="author-title">{author?.name || 'О проекте'}</h2>
        <p>{author?.bio || '«Лесное святилище» выросло из авторского эскиза доски для хнефатафла.'}</p>
        {links.length > 0 && <div className="author-links">{links.map(link =>
          <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label}<ArrowUpRight size={15}/></a>)}</div>}
        <figure className="sketch-detail"><img src={asset('sanctuary.webp')} alt="Авторский эскиз — каменная доска среди деревьев и рунических камней" loading="lazy" /><figcaption>Авторский эскиз доски</figcaption></figure>
      </section>
    </div>
    <div className="footer-tail shell"><Brand small/><a href="#top">К игре <ArrowUp size={15}/></a></div>
  </footer>;
}
