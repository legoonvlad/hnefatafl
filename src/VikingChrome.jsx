import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { asset } from './assets.js';

/**
 * Renders the custom Raven-Knot emblem + spurred Norse blackletter HNEFATAFL wordmark
 * inline with currentColor so it stays crisp on both dark obsidian and light parchment.
 */
export function LogoBrand({ small = false }) {
  return (
    <span className={'brand' + (small ? ' brand-small' : '')}>
      <svg
        className="brand-crest-svg"
        viewBox="0 0 256 256"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M 128 12 L 152 36 L 198 36 L 198 82 L 244 128 L 198 174 L 198 220 L 152 220 L 128 244 L 104 220 L 58 220 L 58 174 L 12 128 L 58 82 L 58 36 L 104 36 Z M 128 32 L 110 50 L 72 50 L 72 88 L 34 128 L 72 168 L 72 206 L 110 206 L 128 224 L 146 206 L 184 206 L 184 168 L 222 128 L 184 88 L 184 50 L 146 50 Z"
        />
        <circle cx="72" cy="50" r="6" />
        <circle cx="184" cy="50" r="6" />
        <circle cx="72" cy="206" r="6" />
        <circle cx="184" cy="206" r="6" />
        <path
          fillRule="evenodd"
          d="M 114 64 C 129 60, 146 66, 152 78 L 168 82 L 155 92 C 150 96, 143 96, 139 94 C 143 108, 154 124, 168 144 L 154 146 L 164 162 L 146 158 L 132 174 L 122 160 L 108 176 L 104 164 L 114 152 C 94 146, 86 126, 92 104 C 96 86, 102 68, 114 64 Z M 134 74 A 5 5 0 1 0 134 84 A 5 5 0 1 0 134 74 Z M 106 102 C 112 122, 126 134, 144 140 C 130 130, 118 118, 112 100 Z M 118 98 C 124 114, 134 124, 148 130 C 136 120, 128 110, 122 96 Z"
        />
        <path d="M 114 164 L 106 188 L 96 192 L 116 194 L 122 166 Z" />
        <path d="M 132 166 L 138 188 L 128 194 L 152 190 L 140 164 Z" />
        <rect x="86" y="192" width="84" height="8" rx="2" />
        <path d="M 176 92 L 181 105 L 194 110 L 181 115 L 176 128 L 171 115 L 158 110 L 171 105 Z" />
      </svg>
      <svg
        className="brand-wordmark-svg"
        viewBox="0 0 680 116"
        fill="currentColor"
        role="img"
        aria-label="Hnefatafl"
      >
        <path d="M 0 4 L 22 4 L 22 48 L 46 48 L 46 4 L 68 4 L 60 112 L 46 112 L 46 66 L 22 66 L 22 112 L 0 112 L 8 14 Z" />
        <path d="M 84 4 L 104 4 L 130 72 L 130 4 L 150 4 L 150 112 L 130 112 L 104 42 L 104 112 L 84 112 Z" />
        <path d="M 168 4 L 226 4 L 218 22 L 190 22 L 190 48 L 216 48 L 210 66 L 190 66 L 190 94 L 220 94 L 226 112 L 168 112 Z" />
        <path d="M 242 4 L 298 4 L 290 22 L 264 22 L 264 50 L 288 50 L 282 68 L 264 68 L 264 112 L 242 112 Z" />
        <path fillRule="evenodd" d="M 332 4 L 354 4 L 378 112 L 356 112 L 350 82 L 328 82 L 322 112 L 300 112 Z M 339 32 L 331 66 L 347 66 Z" />
        <path d="M 384 4 L 448 4 L 442 22 L 427 22 L 427 112 L 405 112 L 405 22 L 390 22 Z" />
        <path fillRule="evenodd" d="M 482 4 L 504 4 L 528 112 L 506 112 L 500 82 L 478 82 L 472 112 L 450 112 Z M 489 32 L 481 66 L 497 66 Z" />
        <path d="M 542 4 L 598 4 L 590 22 L 564 22 L 564 50 L 588 50 L 582 68 L 564 68 L 564 112 L 542 112 Z" />
        <path d="M 612 4 L 634 4 L 634 94 L 664 94 L 658 112 L 612 112 Z" />
      </svg>
    </span>
  );
}

export function ForgedCrest({ className = '' }) {
  return (
    <img
      className={'forged-crest ' + className}
      src={asset('logo-crest.webp')}
      alt=""
      aria-hidden="true"
    />
  );
}

export function OrnatePanel({ children, className = '', ...rest }) {
  return (
    <div className={'ornate-panel ' + className} {...rest}>
      <svg className="ornate-corners" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M 1 10 L 1 1 L 10 1" className="corner-line" />
        <path d="M 90 1 L 99 1 L 99 10" className="corner-line" />
        <path d="M 1 90 L 1 99 L 10 99" className="corner-line" />
        <path d="M 90 99 L 99 99 L 99 90" className="corner-line" />
      </svg>
      {children}
    </div>
  );
}

export function TornEdge({ position = 'bottom', className = '' }) {
  return (
    <svg
      className={`torn-edge torn-edge-${position} ${className}`}
      viewBox="0 0 1440 24"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d={
          position === 'top'
            ? 'M0,24 L0,14 L38,16 L76,9 L118,15 L164,8 L208,14 L254,7 L296,13 L342,6 L390,14 L438,8 L484,15 L530,7 L578,13 L626,6 L674,14 L720,8 L768,15 L816,7 L864,13 L912,6 L960,14 L1008,8 L1056,15 L1104,7 L1152,13 L1200,6 L1248,14 L1296,8 L1344,15 L1392,9 L1440,14 L1440,24 Z'
            : 'M0,0 L1440,0 L1440,10 L1392,15 L1344,9 L1296,16 L1248,10 L1200,18 L1152,11 L1104,17 L1056,9 L1008,16 L960,10 L912,18 L864,11 L816,17 L768,9 L720,16 L674,10 L626,18 L578,11 L530,17 L484,9 L438,16 L390,10 L342,18 L296,11 L254,17 L208,10 L164,16 L118,9 L76,15 L38,8 L0,10 Z'
        }
      />
    </svg>
  );
}

export function ForgedButton({
  variant = 'primary',
  className = '',
  children,
  onClick,
  disabled = false,
  type = 'button',
  title,
  ...rest
}) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      title={title}
      onClick={onClick}
      whileTap={disabled ? undefined : { scale: 0.965 }}
      transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
      className={`forged-btn forged-${variant} ${className}`}
      {...rest}
    >
      <span className="forged-cap forged-cap-l" aria-hidden="true" />
      <span className="forged-btn-inner">{children}</span>
      <span className="forged-cap forged-cap-r" aria-hidden="true" />
    </motion.button>
  );
}

const FINALE_COPY = {
  escape: {
    title: 'Король спасён!',
    sub: 'Конунг достиг углового убежища и вырвался из осады.',
  },
  edgefort: {
    title: 'Крепость на краю!',
    sub: 'Защитники возвели неприступную твердыню у края поля.',
  },
  capture: {
    title: 'Король повержен!',
    sub: 'Нападающие сомкнули строй и пленили конунга.',
  },
  encircled: {
    title: 'Войско в кольце!',
    sub: 'Защитники полностью отрезаны от краёв доски.',
  },
  blocked_guard: {
    title: 'Победа защитников',
    sub: 'У нападающих не осталось ни одного допустимого хода.',
  },
  blocked_raider: {
    title: 'Победа нападающих',
    sub: 'У защитников не осталось ни одного допустимого хода.',
  },
};

export function FinaleOverlay({
  result,
  humanSide,
  mode,
  onNewGame,
  onSwapSides,
  onChooseMode,
  onDismiss,
}) {
  if (!result) return null;
  const guardWon = result.winner === 2;
  const copyKey =
    result.reason === 'blocked' ? (guardWon ? 'blocked_guard' : 'blocked_raider') : result.reason;
  const copy = FINALE_COPY[copyKey] || (guardWon ? FINALE_COPY.escape : FINALE_COPY.capture);
  const showSwords = !guardWon && result.reason === 'capture';
  const sideNote =
    mode === 'ai'
      ? result.winner === humanSide
        ? 'Вы одержали победу'
        : 'ИИ одержал победу'
      : guardWon
        ? 'Верх одержала дружина'
        : 'Верх одержали нападающие';

  return (
    <div
      className={`finale-overlay ${guardWon ? 'is-guard-win' : 'is-raider-win'}`}
      role="dialog"
      aria-modal="false"
      aria-label={copy.title}
    >
      <div className="finale-card">
        <TornEdge position="top" className="finale-torn-top" />
        <div className="finale-emblem-wrap">
          <div className="finale-shockwave" aria-hidden="true" />
          <div className="finale-aura" aria-hidden="true" />
          <img
            className="finale-king-token"
            src={asset('token-king.webp')}
            alt=""
            aria-hidden="true"
          />
          {showSwords && (
            <div className="finale-swords-frame" aria-hidden="true">
              <div
                className="finale-swords-strip"
                style={{ backgroundImage: `url("${asset('swords-clash.webp')}")` }}
              />
            </div>
          )}
        </div>
        <p className="finale-kicker">{sideNote}</p>
        <h2 className="finale-title">{copy.title}</h2>
        <p className="finale-sub">{copy.sub}</p>
        <div className="finale-actions">
          <ForgedButton variant="primary" onClick={onNewGame}>
            Новая игра
          </ForgedButton>
          {mode === 'ai' && (
            <ForgedButton variant="ghost" onClick={onSwapSides}>
              Сменить сторону
            </ForgedButton>
          )}
          <ForgedButton variant="ghost" onClick={onChooseMode}>
            Выбрать режим
          </ForgedButton>
        </div>
        <button type="button" className="finale-dismiss-link" onClick={onDismiss}>
          Посмотреть поле
        </button>
        <TornEdge position="bottom" className="finale-torn-bottom" />
      </div>
    </div>
  );
}

export function BannerFrame({ active = false, className = '', children, ...rest }) {
  return (
    <div className={`banner-frame${active ? ' is-active' : ''} ${className}`} {...rest}>
      <span className="banner-corner banner-corner-tl" aria-hidden="true" />
      <span className="banner-corner banner-corner-br" aria-hidden="true" />
      <div className="banner-inner">{children}</div>
    </div>
  );
}

export function ShieldCounter({ count, active = false, side = 'raider' }) {
  const prevRef = useRef(count);
  const [impact, setImpact] = useState(null);

  useEffect(() => {
    const prev = prevRef.current;
    if (count < prev) {
      setImpact({ key: `${count}-${Date.now()}`, delta: prev - count });
      const timer = setTimeout(() => setImpact(null), 900);
      prevRef.current = count;
      return () => clearTimeout(timer);
    }
    prevRef.current = count;
  }, [count]);

  const rimGradId = `shield-rim-${side}`;
  const fieldGradId = `shield-field-${side}`;

  return (
    <motion.div
      className={`shield-counter is-${side}${active ? ' is-active' : ''}`}
      aria-label={`Фигур на поле ${count}`}
      animate={
        impact
          ? {
              x: [0, -5, 4, -3, 1, 0],
              rotate: [0, -7, 5, -2, 0],
              scale: active ? 1.07 : 1,
            }
          : {
              x: 0,
              rotate: 0,
              scale: active ? 1.07 : 1,
            }
      }
      transition={{
        x: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        rotate: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        scale: { type: 'spring', stiffness: 320, damping: 24 },
      }}
    >
      {active && (
        <motion.span
          className="shield-ember-aura"
          aria-hidden="true"
          animate={{ opacity: [0.45, 0.85, 0.45], scale: [0.96, 1.05, 0.96] }}
          transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
        />
      )}

      {impact && (
        <motion.span
          key={impact.key}
          className="shield-delta"
          aria-hidden="true"
          initial={{ opacity: 0.98, y: 2, scale: 0.8 }}
          animate={{ opacity: 0, y: -22, scale: 1.15 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        >
          −{impact.delta}
        </motion.span>
      )}

      <svg className="shield-svg" viewBox="0 0 64 72" aria-hidden="true">
        <defs>
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {active ? (
              <>
                <stop offset="0%" stopColor="#ffdf9c" />
                <stop offset="48%" stopColor="#f08f3c" />
                <stop offset="100%" stopColor="#c44415" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#c4cdd4" />
                <stop offset="50%" stopColor="#7f8892" />
                <stop offset="100%" stopColor="#484f58" />
              </>
            )}
          </linearGradient>
          <radialGradient id={fieldGradId} cx="50%" cy="42%" r="62%">
            <stop offset="0%" stopColor={active ? '#5b2112' : '#411815'} />
            <stop offset="100%" stopColor={active ? '#2b0d09' : '#1e0b0c'} />
          </radialGradient>
        </defs>

        {/* Outer forged beveled shield silhouette with subtle battle nicks */}
        <path
          d="M 32 3 L 57 12 L 59 17 L 57 20 L 58 34 C 58 50 46 61 32 69 C 18 61 6 50 6 34 L 7 20 L 5 17 L 7 12 Z"
          fill={`url(#${rimGradId})`}
          stroke="#0e0507"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Inner beveled facet line */}
        <path
          d="M 32 9 L 51 16 L 52 34 C 52 46 42 56 32 62 C 22 56 12 46 12 34 L 13 16 Z"
          fill={`url(#${fieldGradId})`}
          stroke={active ? '#ffb364' : '#3a4149'}
          strokeWidth="1.6"
        />
        {/* Subtle top rim nick & highlight */}
        <path
          d="M 16 14 L 32 8 L 48 14"
          fill="none"
          stroke={active ? '#fff0c4' : '#e4ecf2'}
          strokeOpacity="0.6"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      {impact && (
        <motion.span
          key={`flash-${impact.key}`}
          className="shield-impact-flash"
          aria-hidden="true"
          initial={{ opacity: 0.9, scale: 0.85 }}
          animate={{ opacity: 0, scale: 1.35 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />
      )}

      <span className="shield-num-wrap">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={count}
            className="shield-num"
            initial={{ y: -14, opacity: 0, scale: 1.25 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 14, opacity: 0, scale: 0.78 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          >
            {count}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.div>
  );
}

export function RuneDiamond({ active = false, tone = 'cyan', size = 18, children }) {
  return (
    <span
      className={`rune-diamond tone-${tone}${active ? ' is-active' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="rune-diamond-core">{children}</span>
    </span>
  );
}

export function AstrolabeBackdrop() {
  return (
    <svg className="astrolabe-backdrop" viewBox="0 0 800 800" aria-hidden="true">
      <g stroke="currentColor" fill="none">
        <circle cx="400" cy="400" r="370" strokeWidth="0.8" strokeDasharray="3 6" />
        <circle cx="400" cy="400" r="330" strokeWidth="0.6" />
        <circle cx="400" cy="400" r="285" strokeWidth="0.7" strokeDasharray="10 5" />
        <path d="M 400 20 L 400 780 M 20 400 L 780 400" strokeWidth="0.5" opacity="0.55" />
        <path d="M 138 138 L 662 662 M 662 138 L 138 662" strokeWidth="0.4" opacity="0.35" />
      </g>
    </svg>
  );
}
