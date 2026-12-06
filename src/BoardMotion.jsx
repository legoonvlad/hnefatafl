import React, { useLayoutEffect, useRef } from 'react';
import { RAIDER, SIZE } from './engine.js';
import './board-motion.css';

const reducedQuery = '(prefers-reduced-motion: reduce)';
const glideCurve = 'cubic-bezier(0.22, 1, 0.36, 1)';
const settleCurve = 'cubic-bezier(0.19, 0.85, 0.3, 1)';
const squareSize = 100 / SIZE;

function coordinates(square) {
  return [square % SIZE, Math.floor(square / SIZE)];
}

function cellPosition(square) {
  const [column, row] = coordinates(square);
  return { left: column * squareSize + '%', top: row * squareSize + '%' };
}

function glideDuration(motion) {
  if (motion?.releaseOffset) {
    const speed = Math.hypot(motion.releaseOffset.vx || 0, motion.releaseOffset.vy || 0);
    return speed > 700 ? 150 : 210;
  }
  const [x, y] = coordinates(motion.from);
  const [endX, endY] = coordinates(motion.to);
  const steps = Math.abs(endX - x) + Math.abs(endY - y);
  return Math.min(540, 320 + 22 * Math.max(0, steps - 1));
}

export function motionDuration(motion, reduced = typeof window !== 'undefined' && window.matchMedia(reducedQuery).matches) {
  if (!motion) return 0;
  if (reduced) return 90;
  return glideDuration(motion) + (motion.captures?.length ? 160 : 90);
}

function sealTone(piece) {
  return piece === RAIDER ? 'seal-ice' : 'seal-gold';
}

export function SelectionSeal({ piece }) {
  return (
    <span className={'selection-seal ' + sealTone(piece)} aria-hidden="true">
      <span className="seal-notches" />
    </span>
  );
}

function pathGeometry(from, to) {
  const [x, y] = coordinates(from);
  const [endX, endY] = coordinates(to);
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
 * Renders animated flight, drag-release spring settle, arrival ring, and capture fade
 * over the 11x11 grid. Fully interruptible on undo or chronicle scrub.
 */
export function BoardMotion({ gridRef, motion, Token }) {
  const layer = useRef(null);

  useLayoutEffect(() => {
    if (!motion) return;
    const overlay = layer.current;
    const realToken = gridRef.current?.querySelector(`[data-square="${motion.to}"] .medallion`);
    if (!overlay || !realToken || typeof realToken.animate !== 'function') return;

    const preference = window.matchMedia(reducedQuery);
    const reduced = preference.matches;
    const flight = glideDuration(motion);
    const total = motionDuration(motion, reduced);
    const animations = [];
    const actor = overlay.querySelector('.flight-piece');
    const impact = overlay.querySelector('.arrival-ring');
    const trail = overlay.querySelector('.flight-trail');
    const { dx, dy, horizontal } = pathGeometry(motion.from, motion.to);

    function animate(node, frames, timing) {
      if (!node) return;
      animations.push(node.animate(frames, { fill: 'both', ...timing }));
    }

    function finish() {
      overlay.hidden = true;
      realToken.classList.remove('in-flight');
      for (const a of animations) a.cancel();
    }

    overlay.hidden = false;

    if (reduced) {
      actor.hidden = true;
      trail.hidden = true;
      animate(impact, [{ opacity: 0.75 }, { opacity: 0 }], { duration: total });
    } else {
      actor.hidden = false;
      realToken.classList.add('in-flight');

      if (motion.releaseOffset) {
        // Drag-released move: settle seamlessly from exact pointer release offset
        trail.hidden = true;
        const { dx: ox, dy: oy } = motion.releaseOffset;
        animate(
          actor,
          [
            { transform: `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) scale(1.08)` },
            { transform: 'translate3d(0px, 0px, 0) scale(0.98)', offset: 0.72 },
            { transform: 'translate3d(0px, 0px, 0) scale(1)' },
          ],
          { duration: flight, easing: glideCurve }
        );
      } else {
        // Click / AI move: glide along the stone path with subtle lift arc
        trail.hidden = false;
        animate(
          actor,
          [
            { transform: `translate(${dx}%, ${dy}%)` },
            { transform: 'translate(0%, 0%)' },
          ],
          { duration: flight, easing: glideCurve }
        );
        animate(
          actor.querySelector('.medallion'),
          [
            { transform: 'translateY(0%) scale(1)' },
            { transform: 'translateY(-6%) scale(1.06)', offset: 0.32 },
            { transform: 'translateY(0%) scale(1)' },
          ],
          { duration: flight, easing: settleCurve }
        );
        const axis = horizontal ? 'scaleX' : 'scaleY';
        animate(
          trail,
          [
            { opacity: 0, transform: `${axis}(0.02)` },
            { opacity: 0.85, transform: `${axis}(0.15)`, offset: 0.14 },
            { opacity: 0.65, transform: `${axis}(1)`, offset: flight / total },
            { opacity: 0, transform: `${axis}(1)` },
          ],
          { duration: total }
        );
      }

      animate(
        actor.querySelector('.flight-aura'),
        [
          { opacity: 0.55 },
          { opacity: 0.95, offset: 0.25 },
          { opacity: 0.65, offset: flight / total },
          { opacity: 0 },
        ],
        { duration: total }
      );

      animate(
        impact,
        [
          { opacity: 0, transform: 'scale(0.82)' },
          { opacity: 0.9, transform: 'scale(0.96)', offset: 0.28 },
          { opacity: 0, transform: 'scale(1.16)' },
        ],
        { delay: Math.max(0, flight - 35), duration: Math.max(80, total - flight + 35), easing: settleCurve }
      );
    }

    for (const ghost of overlay.querySelectorAll('.capture-ghost')) {
      const fade = reduced
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0.88, transform: 'scale(1.04)', offset: 0.22 },
            { opacity: 0, transform: 'scale(0.76)' },
          ];
      animate(ghost, fade, {
        delay: reduced ? 0 : Math.max(0, flight - 20),
        duration: reduced ? total : 175,
        easing: settleCurve,
      });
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

  return (
    <div ref={layer} className={'board-motion ' + sealTone(motion.piece)} aria-hidden="true" hidden>
      <i className={'flight-trail ' + (horizontal ? 'across' : 'along')} style={style} />
      {(motion.captures || []).map(({ square, piece }) => (
        <span key={square} className="motion-square capture-ghost" style={cellPosition(square)}>
          <Token piece={piece} />
        </span>
      ))}
      <span className="motion-square" style={destination}>
        <i className="arrival-ring" />
      </span>
      <span className="motion-square flight-piece" style={destination}>
        <i className="flight-aura" />
        <Token piece={motion.piece} />
      </span>
    </div>
  );
}
