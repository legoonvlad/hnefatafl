import React, { useLayoutEffect, useRef } from 'react';
import { RAIDER, SIZE } from './engine.js';
import { getCellRectPct } from './session.js';
import { asset } from './assets.js';
import './board-motion.css';

const reducedQuery = '(prefers-reduced-motion: reduce)';
const glideCurve = 'cubic-bezier(0.22, 0.9, 0.32, 1)';
const settleCurve = 'cubic-bezier(0.19, 0.85, 0.3, 1)';
const shockCurve = 'cubic-bezier(0.08, 0.85, 0.2, 1)';
export const IMPACT_RATIO = 0.78;
const SWORD_FRAMES = 20;
const SWORD_STEP_END = -((SWORD_FRAMES - 1) / SWORD_FRAMES) * 100;
const CAPTURE_DURATION = 680;
const SWORD_PLAY_MS = 520;

function coordinates(square) {
  return [square % SIZE, Math.floor(square / SIZE)];
}

function cellPosition(theme, square) {
  const r = getCellRectPct(theme, square);
  return {
    left: `${r.left}%`,
    top: `${r.top}%`,
    width: `${r.width}%`,
    height: `${r.height}%`,
  };
}

export function glideDuration(motion) {
  if (motion?.releaseOffset) {
    const speed = Math.hypot(motion.releaseOffset.vx || 0, motion.releaseOffset.vy || 0);
    return speed > 700 ? 170 : 220;
  }
  const [x, y] = coordinates(motion.from);
  const [endX, endY] = coordinates(motion.to);
  const steps = Math.abs(endX - x) + Math.abs(endY - y);
  return Math.min(540, 330 + 22 * Math.max(0, steps - 1));
}

export function motionDuration(motion, reduced = typeof window !== 'undefined' && window.matchMedia(reducedQuery).matches) {
  if (!motion) return 0;
  if (reduced) return motion.captures?.length ? 260 : 90;
  return glideDuration(motion) + (motion.captures?.length ? CAPTURE_DURATION : 120);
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

function pathGeometry(theme, from, to) {
  const fromR = getCellRectPct(theme, from);
  const toR = getCellRectPct(theme, to);
  const horizontal = Math.floor(from / SIZE) === Math.floor(to / SIZE);
  const minX = Math.min(fromR.cx, toR.cx);
  const minY = Math.min(fromR.cy, toR.cy);
  const spanX = Math.abs(toR.cx - fromR.cx);
  const spanY = Math.abs(toR.cy - fromR.cy);
  return {
    horizontal,
    dx: ((fromR.cx - toR.cx) / toR.width) * 100,
    dy: ((fromR.cy - toR.cy) / toR.height) * 100,
    style: {
      left: `${minX}%`,
      top: `${minY}%`,
      [horizontal ? 'width' : 'height']: `${horizontal ? spanX : spanY}%`,
      transformOrigin: horizontal ? (toR.cx > fromR.cx ? 'left' : 'right') : (toR.cy > fromR.cy ? 'top' : 'bottom'),
    },
  };
}

/**
 * Renders animated flight, drag-release spring settle, arrival ring, and capture fade
 * over the 11x11 grid. Fully interruptible on undo.
 */
export function BoardMotion({ gridRef, motion, Token, theme }) {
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
    const thud = overlay.querySelector('.impact-thud');
    const shock = overlay.querySelector('.tectonic-shock');
    const trail = overlay.querySelector('.flight-trail');
    const { dx, dy, horizontal } = pathGeometry(theme, motion.from, motion.to);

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
      animate(thud, [{ opacity: 0.75 }, { opacity: 0 }], { duration: total });
      if (shock) shock.hidden = true;
    } else {
      actor.hidden = false;
      realToken.classList.add('in-flight');
      if (shock) shock.hidden = false;
      const impactMs = Math.max(0, Math.round(flight * IMPACT_RATIO));

      if (motion.releaseOffset) {
        // Drag-released move: snap to cell then slam vertically onto stone
        trail.hidden = true;
        const { dx: ox, dy: oy } = motion.releaseOffset;
        animate(
          actor,
          [
            { transform: `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0)` },
            { transform: 'translate3d(0px, 0px, 0)', offset: 0.58 },
            { transform: 'translate3d(0px, 0px, 0)' },
          ],
          { duration: flight, easing: glideCurve }
        );
        animate(
          actor.querySelector('.medallion'),
          [
            {
              transform: 'translateY(-10%) scale(1.14)',
              filter: 'drop-shadow(0 12px 10px rgb(6 10 14 / 0.72))',
            },
            {
              transform: 'translateY(-8%) scale(1.12)',
              filter: 'drop-shadow(0 10px 9px rgb(6 10 14 / 0.7))',
              offset: 0.45,
            },
            {
              transform: 'translateY(2%) scale(1.07, 0.92)',
              filter: 'drop-shadow(0 2px 3px rgb(6 10 14 / 0.86))',
              offset: IMPACT_RATIO,
            },
            {
              transform: 'translateY(0%) scale(1)',
              filter: 'drop-shadow(0 2px 3px rgb(12 18 26 / 0.65))',
            },
          ],
          { duration: flight, easing: 'linear' }
        );
      } else {
        // Click / AI move: glide along path, lift heavy, then slam vertically into stone
        trail.hidden = false;
        animate(
          actor,
          [
            { transform: `translate(${dx}%, ${dy}%)` },
            { transform: 'translate(0%, 0%)', offset: 0.68 },
            { transform: 'translate(0%, 0%)' },
          ],
          { duration: flight, easing: glideCurve }
        );
        animate(
          actor.querySelector('.medallion'),
          [
            {
              transform: 'translateY(0%) scale(1)',
              filter: 'drop-shadow(0 2px 3px rgb(12 18 26 / 0.65))',
            },
            {
              transform: 'translateY(-18%) scale(1.16)',
              filter: 'drop-shadow(0 14px 12px rgb(6 10 14 / 0.72))',
              offset: 0.16,
            },
            {
              transform: 'translateY(-18%) scale(1.16)',
              filter: 'drop-shadow(0 14px 12px rgb(6 10 14 / 0.72))',
              offset: 0.64,
            },
            {
              transform: 'translateY(2%) scale(1.08, 0.91)',
              filter: 'drop-shadow(0 2px 3px rgb(6 10 14 / 0.86))',
              offset: IMPACT_RATIO,
            },
            {
              transform: 'translateY(0%) scale(1)',
              filter: 'drop-shadow(0 2px 3px rgb(12 18 26 / 0.65))',
            },
          ],
          { duration: flight, easing: 'linear' }
        );
        const axis = horizontal ? 'scaleX' : 'scaleY';
        animate(
          trail,
          [
            { opacity: 0, transform: `${axis}(0.02)` },
            { opacity: 0.78, transform: `${axis}(0.18)`, offset: 0.14 },
            { opacity: 0.55, transform: `${axis}(1)`, offset: 0.68 },
            { opacity: 0, transform: `${axis}(1)` },
          ],
          { duration: flight }
        );
      }

      animate(
        actor.querySelector('.drop-shadow-disc'),
        [
          { opacity: 0.45, transform: 'scale(1.22)' },
          { opacity: 0.48, transform: 'scale(1.18)', offset: 0.58 },
          { opacity: 0.85, transform: 'scale(0.86)', offset: IMPACT_RATIO },
          { opacity: 0, transform: 'scale(0.95)' },
        ],
        { duration: flight, easing: 'linear' }
      );

      animate(
        thud,
        [
          { opacity: 0, transform: 'scale(0.84)' },
          { opacity: 0.86, transform: 'scale(1.0)', offset: 0.25 },
          { opacity: 0, transform: 'scale(1.16)' },
        ],
        { delay: impactMs, duration: 220, easing: settleCurve }
      );

      animate(
        shock,
        [
          { opacity: 0, transform: 'scale(0.68)' },
          { opacity: 0.78, transform: 'scale(1.02)', offset: 0.2 },
          { opacity: 0.36, transform: 'scale(1.26)', offset: 0.62 },
          { opacity: 0, transform: 'scale(1.42)' },
        ],
        { delay: impactMs, duration: 340, easing: shockCurve }
      );
    }

    const captureDelay = reduced ? 0 : Math.max(0, flight - 30);
    for (const ghost of overlay.querySelectorAll('.capture-ghost')) {
      const tokenEl = ghost.querySelector('.medallion');
      const swordsWrap = ghost.querySelector('.capture-swords');
      const swordsStrip = ghost.querySelector('.capture-swords-strip');

      animate(
        tokenEl,
        reduced
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 1, transform: 'scale(1)', offset: 0.48 },
              { opacity: 0.92, transform: 'scale(1.06)', offset: 0.58 },
              { opacity: 0, transform: 'scale(0.68)', offset: 0.88 },
              { opacity: 0, transform: 'scale(0.68)' },
            ],
        {
          delay: captureDelay,
          duration: reduced ? total : CAPTURE_DURATION,
          easing: settleCurve,
        }
      );

      animate(
        swordsWrap,
        reduced
          ? [
              { opacity: 0 },
              { opacity: 1, offset: 0.18 },
              { opacity: 1, offset: 0.72 },
              { opacity: 0 },
            ]
          : [
              { opacity: 0, transform: 'scale(0.88)' },
              { opacity: 1, transform: 'scale(1)', offset: 0.08 },
              { opacity: 1, transform: 'scale(1.07)', offset: 0.58 },
              { opacity: 1, transform: 'scale(1)', offset: 0.78 },
              { opacity: 0, transform: 'scale(0.95)' },
            ],
        {
          delay: captureDelay,
          duration: reduced ? total : CAPTURE_DURATION,
          easing: 'ease-out',
        }
      );

      animate(
        swordsStrip,
        reduced
          ? [
              { transform: `translate3d(${SWORD_STEP_END}%, 0, 0)` },
              { transform: `translate3d(${SWORD_STEP_END}%, 0, 0)` },
            ]
          : [
              { transform: 'translate3d(0%, 0, 0)' },
              { transform: `translate3d(${SWORD_STEP_END}%, 0, 0)` },
            ],
        {
          delay: captureDelay,
          duration: reduced ? total : SWORD_PLAY_MS,
          easing: reduced ? 'linear' : `steps(${SWORD_FRAMES - 1}, end)`,
        }
      );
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
  const { horizontal, style } = pathGeometry(theme, motion.from, motion.to);
  const destination = cellPosition(theme, motion.to);

  return (
    <div ref={layer} className={'board-motion ' + sealTone(motion.piece)} aria-hidden="true" hidden>
      <i className={'flight-trail ' + (horizontal ? 'across' : 'along')} style={style} />
      {(motion.captures || []).map(({ square, piece }) => (
        <span key={square} className="motion-square capture-ghost" style={cellPosition(theme, square)}>
          <Token piece={piece} />
          <span className="capture-swords" aria-hidden="true">
            <img className="capture-swords-strip" src={asset('swords-clash.webp')} alt="" draggable="false" />
          </span>
        </span>
      ))}
      <span className="motion-square" style={destination}>
        <i className="impact-thud" />
        <i className="tectonic-shock" />
      </span>
      <span className="motion-square flight-piece" style={destination}>
        <i className="drop-shadow-disc" />
        <Token piece={motion.piece} />
      </span>
    </div>
  );
}
