import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { asset } from './assets.js';
import { getStrings } from './i18n.js';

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

export function ModeEmblem({ mode = 'ai' }) {
  if (mode === 'local') {
    return (
      <svg className="mode-emblem-svg" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* Crossed Viking bearded axes behind a round shield */}
        <path d="M 8 28 L 28 8 M 28 28 L 8 8" />
        <path d="M 22 6 C 26 6, 30 9, 30 14 L 24 12 Z" fill="currentColor" fillOpacity="0.22" />
        <path d="M 14 6 C 10 6, 6 9, 6 14 L 12 12 Z" fill="currentColor" fillOpacity="0.22" />
        <circle cx="18" cy="18" r="8" fill="#260912" strokeWidth="1.9" />
        <circle cx="18" cy="18" r="2.6" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg className="mode-emblem-svg" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* Viking spangenhelm & runic crest */}
      <path d="M 8 18 C 8 10, 12 6, 18 5 C 24 6, 28 10, 28 18 L 29 22 L 22 21 L 18 29 L 14 21 L 7 22 Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M 18 5 L 18 28 M 9 17 L 27 17" />
      <path d="M 11 19 L 15 19 M 21 19 L 25 19" strokeWidth="2.1" />
      <polygon points="18,9 21,13 18,17 15,13" fill="currentColor" fillOpacity="0.45" stroke="none" />
    </svg>
  );
}

export function RuneActionButton({
  className = '',
  children,
  onClick,
  disabled = false,
  type = 'button',
  ...rest
}) {
  const uid = useId().replace(/:/g, '');
  const goldId = `rune-gold-${uid}`;
  const plateId = `rune-plate-${uid}`;
  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className={`rune-cta-btn ${className}`}
      {...rest}
    >
      <svg className="rune-cta-svg" viewBox="0 0 380 86" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={goldId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8e3ae" />
            <stop offset="50%" stopColor="#c89a4b" />
            <stop offset="100%" stopColor="#855a24" />
          </linearGradient>
          <linearGradient id={plateId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3c1220" />
            <stop offset="50%" stopColor="#230812" />
            <stop offset="100%" stopColor="#16040a" />
          </linearGradient>
        </defs>
        {/* Subtle mandala arc lines behind lozenge */}
        <g className="rune-cta-sigil" fill="none" stroke="rgba(216,178,106,0.28)" strokeWidth="1">
          <circle cx="190" cy="43" r="38" />
          <polygon points="190,4 226,43 190,82 154,43" />
        </g>
        {/* Outer gold rail */}
        <polygon
          points="26,43 56,11 324,11 354,43 324,75 56,75"
          fill="none"
          stroke={`url(#${goldId})`}
          strokeWidth="1.4"
        />
        {/* Hover rim glow channel */}
        <polygon
          className="rune-cta-rim-glow"
          points="33,43 60,15 320,15 347,43 320,71 60,71"
          fill="none"
          stroke="#f5c973"
          strokeWidth="2.5"
        />
        {/* Heavy beveled gold inner frame + dark burgundy stone plate */}
        <polygon
          points="36,43 62,17 318,17 344,43 318,69 62,69"
          fill={`url(#${plateId})`}
          stroke={`url(#${goldId})`}
          strokeWidth="2.4"
        />
        {/* Recessed stone bevel */}
        <polygon
          points="44,43 66,22 314,22 336,43 314,64 66,64"
          fill="rgba(16, 4, 8, 0.64)"
          stroke="rgba(244, 216, 155, 0.28)"
          strokeWidth="1"
        />
        {/* Left & right rivet dots */}
        <circle cx="46" cy="43" r="2.2" fill="#d8b26a" />
        <circle cx="334" cy="43" r="2.2" fill="#d8b26a" />
        {/* Top & bottom center 3D gold spikes */}
        <polygon points="190,1 198,17 190,17" fill="#f8e3ae" />
        <polygon points="190,1 182,17 190,17" fill="#9c6c2d" />
        <polygon points="190,85 198,69 190,69" fill="#f8e3ae" />
        <polygon points="190,85 182,69 190,69" fill="#9c6c2d" />
        {/* Left & right spear finials */}
        <polygon points="12,43 26,38 26,48" fill={`url(#${goldId})`} />
        <polygon points="368,43 354,38 354,48" fill={`url(#${goldId})`} />
      </svg>
      <span className="rune-cta-label">{children}</span>
    </motion.button>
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

function formatBattleTime(seconds) {
  const safe = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function FinaleOverlay({
  result,
  humanSide,
  mode,
  level = 'Воин',
  lang = 'ru',
  ply = 0,
  durationSec = 0,
  counts = { raiders: 24, guards: 13 },
  onNewGame,
  onSwapSides,
  onChooseMode,
  onDismiss,
}) {
  const [stage, setStage] = useState('hero');

  useEffect(() => {
    if (!result) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStage('summary');
      return;
    }
    setStage('hero');
    const timer = setTimeout(() => setStage('summary'), 1250);
    return () => clearTimeout(timer);
  }, [result]);

  if (!result) return null;
  const t = getStrings(lang).finale;
  const guardWon = result.winner === 2;
  const isDraw = result.winner === 0;
  const isVictory = mode === 'local' ? !isDraw : result.winner === humanSide;
  const copyKey =
    result.reason === 'blocked' ? (guardWon ? 'blocked_guard' : 'blocked_raider') : result.reason;
  const copy = t.copy[copyKey] || (guardWon ? t.copy.escape : t.copy.capture);
  const sideNote = isDraw
    ? t.drawSaga
    : mode === 'ai'
      ? isVictory
        ? t.winSaga
        : t.lossSaga
      : guardWon
        ? t.guardPrevailed
        : t.raiderPrevailed;

  const raiderCaptures = Math.max(0, 13 - counts.guards);
  const guardCaptures = Math.max(0, 24 - counts.raiders);
  const capturedTotal = raiderCaptures + guardCaptures;
  const modeLabel =
    mode === 'ai'
      ? isDraw
        ? t.aiDraw(level)
        : isVictory
          ? t.aiDefeated(level)
          : t.aiVictorious(level)
      : t.localMode;

  return (
    <motion.div
      className={`finale-overlay ${guardWon ? 'is-guard-win' : 'is-raider-win'} is-stage-${stage}`}
      role="dialog"
      aria-modal="false"
      aria-label={copy.title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28 }}
    >
      {/* Background radial hairline rays & geometric diamond wedges */}
      <svg className="finale-rays-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="1" opacity="0.22">
          <line x1="800" y1="450" x2="80" y2="-40" />
          <line x1="800" y1="450" x2="1520" y2="-40" />
          <line x1="800" y1="450" x2="40" y2="940" />
          <line x1="800" y1="450" x2="1560" y2="940" />
          <line x1="800" y1="450" x2="800" y2="-60" />
          <line x1="800" y1="450" x2="800" y2="960" />
          <line x1="800" y1="450" x2="-60" y2="450" />
          <line x1="800" y1="450" x2="1660" y2="450" />
        </g>
        <g fill="rgba(0,0,0,0.34)">
          <polygon points="800,14 816,74 800,118 784,74" />
          <polygon points="800,886 816,826 800,782 784,826" />
          <polygon points="18,450 96,434 148,450 96,466" />
          <polygon points="1582,450 1504,434 1452,450 1504,466" />
        </g>
      </svg>

      <div className={`finale-stage-grid is-${stage}`}>
        {/* Stage 1 Hero Column -> glides smoothly left in Stage 2 */}
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          className="finale-hero-col"
        >
          <div className="finale-crest-stage">
            <div className="finale-shockwave" aria-hidden="true" />
            <svg className="finale-octagram" viewBox="0 0 220 220" aria-hidden="true">
              <motion.polygon
                points="110,12 179,41 208,110 179,179 110,208 41,179 12,110 41,41"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.88 }}
                transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.polygon
                points="110,24 196,110 110,196 24,110"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeOpacity="0.65"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.8 }}
                transition={{ duration: 0.78, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              />
              <polygon points="110,5 116,12 110,19 104,12" fill="currentColor" />
              <polygon points="110,201 116,208 110,215 104,208" fill="currentColor" />
            </svg>

            <div className="finale-medallion-glow" aria-hidden="true" />
            <motion.img
              className="finale-king-token"
              src={asset(guardWon ? 'token-king.webp' : 'token-raider.webp')}
              alt=""
              aria-hidden="true"
              initial={{ scale: 0.68, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
            />
          </div>

          <p className="finale-kicker">{sideNote}</p>
          <h2 className="finale-title">{copy.title}</h2>
        </motion.div>

        {/* Stage 2 Summary & Actions Panel */}
        <AnimatePresence>
          {stage === 'summary' && (
            <motion.aside
              className="finale-summary-col"
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 18 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="finale-highlights-hero">
                <div className="finale-highlight-stat">
                  <strong className="finale-big-num">{ply}</strong>
                  <span className="finale-big-label">{t.movesWord(ply)}</span>
                </div>
                <span className="finale-highlight-sep" aria-hidden="true" />
                <div className="finale-highlight-stat">
                  <strong className="finale-big-num">{capturedTotal}</strong>
                  <span className="finale-big-label">{t.capturedTotal}</span>
                </div>
              </div>

              <div className="finale-mode-banner">
                <p className="finale-summary-desc">{copy.sub}</p>
                <p className="finale-mode-tag">{modeLabel}</p>
              </div>

              <div className="finale-clash-row">
                <div className={`finale-clash-side is-raider${!guardWon && !isDraw ? ' is-winner' : ''}`}>
                  <img src={asset('token-raider.webp')} alt="" />
                  <div className="finale-clash-meta">
                    <b className="finale-clash-count">{raiderCaptures}</b>
                    <span>{t.raiderCaptures}</span>
                  </div>
                </div>
                <div className="finale-clash-center">
                  <b className="finale-clash-time">{formatBattleTime(durationSec)}</b>
                  <span>{t.battleTime}</span>
                </div>
                <div className={`finale-clash-side is-guard${guardWon ? ' is-winner' : ''}`}>
                  <div className="finale-clash-meta is-right">
                    <b className="finale-clash-count">{guardCaptures}</b>
                    <span>{t.guardCaptures}</span>
                  </div>
                  <img src={asset('token-guard.webp')} alt="" />
                </div>
              </div>

              <div className="finale-actions">
                <div className="finale-actions-secondary">
                  <ForgedButton variant="ghost" onClick={onChooseMode}>
                    {t.chooseMode}
                  </ForgedButton>
                  {mode === 'ai' && (
                    <ForgedButton variant="ghost" onClick={onSwapSides}>
                      {t.swapSides}
                    </ForgedButton>
                  )}
                </div>
                <RuneActionButton className="wide" onClick={onNewGame}>
                  {t.newGame}
                </RuneActionButton>
              </div>
              <button type="button" className="finale-dismiss-link" onClick={onDismiss}>
                {t.inspectBoard}
              </button>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export function HudPlaque({ active = false, className = '', children, ...rest }) {
  return (
    <div className={`hud-plaque${active ? ' is-active' : ''} ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function ShieldCounter({ count, active = false, side = 'raider', lang = 'ru' }) {
  const prevRef = useRef(count);
  const [impact, setImpact] = useState(null);
  const t = getStrings(lang);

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

  const uid = useId().replace(/:/g, '');
  const rimGradId = `shield-rim-${uid}`;
  const fieldGradId = `shield-field-${uid}`;

  return (
    <motion.div
      className={`shield-counter is-${side}${active ? ' is-active' : ''}`}
      aria-label={t.factions.piecesOnBoard(count)}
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
