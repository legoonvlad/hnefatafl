import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';

/**
 * Interactive 2D Canvas VFX layer over the 16:9 sanctuary world:
 * - Ambient forest mist wisps & golden firefly spores (pausable via `enabled`)
 * - Imperative battle bursts (`settle` dust, `capture` forged-ember sparks + shockwave, `victory` aurora embers)
 */
export const BattleVFX = forwardRef(function BattleVFX({ enabled }, ref) {
  const canvasRef = useRef(null);
  const burstsRef = useRef([]);

  useImperativeHandle(ref, () => ({
    triggerBurst({ xPct, yPct, kind = 'capture' }) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.matches) return;
      const now = performance.now();

      if (kind === 'settle') {
        burstsRef.current.push({
          kind: 'ring',
          xPct,
          yPct,
          start: now,
          dur: 420,
          color: 'rgba(226, 198, 138, 0.55)',
          maxR: 0.032,
        });
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
          const spd = 0.00004 + Math.random() * 0.00005;
          burstsRef.current.push({
            kind: 'spark',
            xPct,
            yPct,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            start: now,
            dur: 380,
            r: 1.5 + Math.random() * 1.3,
            color: 'rgba(232, 214, 178, 0.75)',
          });
        }
      } else if (kind === 'capture') {
        burstsRef.current.push({
          kind: 'ring',
          xPct,
          yPct,
          start: now,
          dur: 560,
          color: 'rgba(255, 168, 72, 0.85)',
          maxR: 0.055,
        });
        for (let i = 0; i < 20; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 0.00006 + Math.random() * 0.00014;
          burstsRef.current.push({
            kind: 'spark',
            xPct,
            yPct,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.00003,
            start: now,
            dur: 520 + Math.random() * 240,
            r: 1.8 + Math.random() * 2.2,
            color: i % 3 === 0 ? 'rgba(255, 224, 140, 0.95)' : 'rgba(244, 114, 62, 0.92)',
          });
        }
      } else if (kind === 'kingCapture') {
        burstsRef.current.push({
          kind: 'ring',
          xPct,
          yPct,
          start: now,
          dur: 820,
          color: 'rgba(220, 46, 62, 0.92)',
          maxR: 0.14,
        });
        burstsRef.current.push({
          kind: 'ring',
          xPct,
          yPct,
          start: now + 90,
          dur: 640,
          color: 'rgba(240, 194, 112, 0.72)',
          maxR: 0.09,
        });
        for (let i = 0; i < 42; i++) {
          const ang = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.2;
          const spd = 0.00007 + Math.random() * 0.00018;
          burstsRef.current.push({
            kind: 'spark',
            xPct,
            yPct,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.00002,
            start: now + Math.random() * 140,
            dur: 720 + Math.random() * 480,
            r: 2 + Math.random() * 2.6,
            color:
              i % 3 === 0
                ? 'rgba(240, 194, 112, 0.95)'
                : i % 2 === 0
                  ? 'rgba(220, 46, 62, 0.95)'
                  : 'rgba(255, 112, 84, 0.9)',
          });
        }
      } else if (kind === 'victory') {
        for (let i = 0; i < 36; i++) {
          burstsRef.current.push({
            kind: 'spark',
            xPct: 0.28 + Math.random() * 0.44,
            yPct: 0.55 + Math.random() * 0.35,
            vx: (Math.random() - 0.5) * 0.00006,
            vy: -0.00009 - Math.random() * 0.00012,
            start: now + Math.random() * 350,
            dur: 1400 + Math.random() * 600,
            r: 2 + Math.random() * 2.4,
            color: i % 2 === 0 ? 'rgba(255, 216, 128, 0.92)' : 'rgba(138, 220, 245, 0.85)',
          });
        }
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let active = true;

    const motes = Array.from({ length: 34 }, (_, i) => {
      const side = i % 2 === 0 ? Math.random() * 0.29 : 0.71 + Math.random() * 0.29;
      return {
        x: side,
        y: Math.random(),
        r: 1.3 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.00016,
        vy: -0.0001 - Math.random() * 0.00022,
        phase: Math.random() * Math.PI * 2,
        warm: i % 3 !== 0,
      };
    });

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(320, Math.round(rect.width * dpr));
      canvas.height = Math.max(180, Math.round(rect.height * dpr));
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let last = performance.now();
    function frame(now) {
      if (!active) return;
      const dt = Math.min(48, now - last);
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!document.hidden && !mq.matches) {
        if (enabled) {
          const t = now * 0.00024;
          for (let b = 0; b < 2; b++) {
            const cx = (b === 0 ? 0.13 : 0.87) * w + Math.sin(t + b * 2.1) * w * 0.035;
            const cy = (b === 0 ? 0.6 : 0.36) * h + Math.cos(t * 0.8 + b) * h * 0.04;
            const rad = w * 0.24;
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
            grad.addColorStop(0, 'rgba(164, 206, 216, 0.085)');
            grad.addColorStop(1, 'rgba(164, 206, 216, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
          }

          for (const m of motes) {
            m.x += m.vx * dt;
            m.y += m.vy * dt;
            m.phase += dt * 0.0018;
            if (m.y < -0.04) m.y = 1.04;
            if (m.x < -0.04) m.x = 1.04;
            if (m.x > 1.04) m.x = -0.04;

            const alpha = 0.25 + 0.42 * (0.5 + 0.5 * Math.sin(m.phase));
            ctx.beginPath();
            ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
            ctx.fillStyle = m.warm
              ? `rgba(248, 202, 114, ${alpha.toFixed(3)})`
              : `rgba(176, 224, 232, ${(alpha * 0.72).toFixed(3)})`;
            ctx.fill();
          }
        }

        // Render imperative battle bursts
        const nextBursts = [];
        for (const b of burstsRef.current) {
          const age = now - b.start;
          if (age < 0) {
            nextBursts.push(b);
            continue;
          }
          const p = age / b.dur;
          if (p >= 1) continue;
          nextBursts.push(b);

          if (b.kind === 'ring') {
            const rad = w * b.maxR * (0.25 + 0.75 * (1 - Math.pow(1 - p, 2)));
            ctx.save();
            ctx.globalAlpha = 1 - p;
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 2.2 * (1 - p * 0.6);
            ctx.beginPath();
            ctx.arc(b.xPct * w, b.yPct * h, rad, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (b.kind === 'spark') {
            b.xPct += b.vx * dt;
            b.yPct += b.vy * dt;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - p);
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(b.xPct * w, b.yPct * h, b.r * (1 - p * 0.4), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        burstsRef.current = nextBursts;
      }

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [enabled]);

  return <canvas ref={canvasRef} className="battle-vfx" aria-hidden="true" />;
});
