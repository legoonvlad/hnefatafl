import React, { useLayoutEffect, useRef } from 'react';
import { RAIDER, SIZE } from './engine.js';
import './board-motion.css';

const reducedQuery = '(prefers-reduced-motion: reduce)';
const glideCurve = 'cubic-bezier(.32,.08,.21,1)';
const settleCurve = 'cubic-bezier(.19,.8,.3,1)';
const squareSize = 100 / SIZE;

function coordinates(square) {
  return [square % SIZE, Math.floor(square / SIZE)];
}

function cellPosition(square) {
  const [column, row] = coordinates(square);
  return { left: column * squareSize + '%', top: row * squareSize + '%' };
}

function glideDuration({ from, to }) {
  const [x, y] = coordinates(from), [endX, endY] = coordinates(to);
  const steps = Math.abs(endX - x) + Math.abs(endY - y);
  return Math.min(600, 430 + 19 * Math.max(0, steps - 1));
}

export function motionDuration(motion, reduced = window.matchMedia(reducedQuery).matches) {
  if (!motion) return 0;
  if (reduced) return 100;
  return glideDuration(motion) + (motion.captures.length ? 170 : 120);
}

function sealTone(piece) {
  return piece === RAIDER ? 'seal-ice' : 'seal-gold';
}

export function SelectionSeal({ piece }) {
  return <span className={'selection-seal ' + sealTone(piece)} aria-hidden="true">
    <span className="seal-notches"/>
  </span>;
}

function pathGeometry(from, to) {
  const [x, y] = coordinates(from), [endX, endY] = coordinates(to);
  const horizontal = y === endY;
  return {
    horizontal,
    dx: (x - endX) * 100,
    dy: (y - endY) * 100,
    style: {
      left: (Math.min(x, endX) + 0.5) * squareSize + '%',
      top: (Math.min(y, endY) + 0.5) * squareSize + '%',
      [horizontal ? 'width' : 'height']: (Math.abs(x - endX) + Math.abs(y - endY)) * squareSize + '%',
      transformOrigin: horizontal ? (endX > x ? 'left' : 'right') : (endY > y ? 'top' : 'bottom'),
    },
  };
}

/**
 * Render next to the grid inside its positioning container. The grid remains the
 * accessible source of truth. This layer holds only visuals for a committed move.
 */
export function BoardMotion({ gridRef, motion, Token }) {
  const layer = useRef(null);
  useLayoutEffect(() => {
    if (!motion) return;
    const overlay = layer.current;
    const realToken = gridRef.current?.querySelector('[data-square="' + motion.to + '"] img.token');
    if (!overlay || !realToken || typeof realToken.animate !== 'function') return;

    const preference = window.matchMedia(reducedQuery);
    const reduced = preference.matches;
    const flight = glideDuration(motion), total = motionDuration(motion, reduced);
    const animations = [];
    const actor = overlay.querySelector('.flight-piece');
    const impact = overlay.querySelector('.arrival-ring');
    const trail = overlay.querySelector('.flight-trail');
    const { dx, dy, horizontal } = pathGeometry(motion.from, motion.to);
    function animate(node, frames, timing) {
      animations.push(node.animate(frames, { fill: 'both', ...timing }));
    }
    function finish() {
      overlay.hidden = true;
      realToken.classList.remove('in-flight');
      for (const animation of animations) animation.cancel();
    }

    overlay.hidden = false;
    if (reduced) {
      actor.hidden = true;
      trail.hidden = true;
      animate(impact, [{ opacity: .8 }, { opacity: 0 }], { duration: total });
    } else {
      actor.hidden = false;
      trail.hidden = false;
      realToken.classList.add('in-flight');
      // Translation is in cell widths, so zooming or resizing preserves the path.
      animate(actor, [
        { transform: 'translate(' + dx + '%,' + dy + '%)' },
        { transform: 'translate(0%,0%)' },
      ], { duration: flight, easing: glideCurve });
      animate(actor.querySelector('.token'), [
        { transform: 'translateY(0%) scale(1)' },
        { transform: 'translateY(-4%) scale(1.045)', offset: .32 },
        { transform: 'translateY(0%) scale(1)' },
      ], { duration: flight, easing: settleCurve });
      animate(actor.querySelector('.flight-aura'), [
        { opacity: .65 },
        { opacity: 1, offset: .22 },
        { opacity: .78, offset: flight / total },
        { opacity: 0 },
      ], { duration: total });
      const axis = horizontal ? 'scaleX' : 'scaleY';
      animate(trail, [
        { opacity: 0, transform: axis + '(.01)' },
        { opacity: .82, transform: axis + '(.1)', offset: .13 },
        { opacity: .72, transform: axis + '(1)', offset: flight / total },
        { opacity: 0, transform: axis + '(1)' },
      ], { duration: total });
      animate(impact, [
        { opacity: 0, transform: 'scale(.83)' },
        { opacity: .9, transform: 'scale(.94)', offset: .26 },
        { opacity: 0, transform: 'scale(1.14)' },
      ], { delay: flight - 40, duration: total - flight + 40, easing: settleCurve });
    }
    for (const ghost of overlay.querySelectorAll('.capture-ghost')) {
      const fade = reduced ? [{ opacity: 1 }, { opacity: 0 }] : [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: .85, transform: 'scale(.98)', offset: .25 },
        { opacity: 0, transform: 'scale(.84)' },
      ];
      animate(ghost, fade, { delay: reduced ? 0 : flight, duration: reduced ? total : 170, easing: settleCurve });
    }

    const timer = window.setTimeout(finish, total);
    preference.addEventListener('change', finish);
    return () => {
      window.clearTimeout(timer);
      preference.removeEventListener('change', finish);
      finish();
    };
  }, [gridRef, motion]);

  if (!motion) return null;
  const { horizontal, style } = pathGeometry(motion.from, motion.to);
  const destination = cellPosition(motion.to);
  return <div ref={layer} className={'board-motion ' + sealTone(motion.piece)} aria-hidden="true" hidden>
    <i className={'flight-trail ' + (horizontal ? 'across' : 'along')} style={style}/>
    {motion.captures.map(({ square, piece }) => <span key={square} className="motion-square capture-ghost" style={cellPosition(square)}>
      <Token piece={piece}/>
    </span>)}
    <span className="motion-square" style={destination}><i className="arrival-ring"/></span>
    <span className="motion-square flight-piece" style={destination}><i className="flight-aura"/><Token piece={motion.piece}/></span>
  </div>;
}
