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
    triggerBurst({ xPct, yPct, kind = 'capture', side = 'guard' }) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.matches) return;
      const now = performance.now();

      if (kind === 'settle') {
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.65;
          const spd = 0.000018 + Math.random() * 0.000024;
          burstsRef.current.push({
            kind: 'dust',
            xPct: xPct + Math.cos(ang) * 0.006,
            yPct: yPct + Math.sin(ang) * 0.006,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.000008,
            start: now + i * 16,
            dur: 520 + Math.random() * 200,
            r: 10 + Math.random() * 12,
            alpha: 0.18 + Math.random() * 0.08,
            color: '196, 186, 158',
          });
        }
        for (let i = 0; i < 4; i++) {
          burstsRef.current.push({
            kind: 'wisp',
            xPct: xPct + (Math.random() - 0.5) * 0.022,
            yPct: yPct + (Math.random() - 0.5) * 0.014,
            vx: (Math.random() - 0.5) * 0.000012,
            vy: -0.000024 - Math.random() * 0.000018,
            phase: Math.random() * Math.PI * 2,
            start: now + 30 + i * 35,
            dur: 580 + Math.random() * 220,
            r: 2.2 + Math.random() * 1.4,
            color: side === 'raider' ? 'rgba(154, 214, 248, 0.85)' : 'rgba(242, 204, 124, 0.85)',
          });
        }
      } else if (kind === 'capture') {
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI * 2 * i) / 4 + Math.random() * 0.5;
          burstsRef.current.push({
            kind: 'dust',
            xPct,
            yPct,
            vx: Math.cos(ang) * 0.000028,
            vy: Math.sin(ang) * 0.000028 - 0.00001,
            start: now + i * 20,
            dur: 560 + Math.random() * 180,
            r: 14 + Math.random() * 12,
            alpha: 0.24,
            color: '54, 28, 32',
          });
        }
        for (let i = 0; i < 16; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 0.00009 + Math.random() * 0.00017;
          burstsRef.current.push({
            kind: 'slashSpark',
            xPct,
            yPct,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.00002,
            start: now + Math.random() * 50,
            dur: 420 + Math.random() * 220,
            len: 9 + Math.random() * 11,
            color: i % 2 === 0 ? '#f4f8fc' : '#f4a261',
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
          } else if (b.kind === 'dust') {
            b.vx *= 0.93;
            b.vy *= 0.93;
            b.xPct += b.vx * dt;
            b.yPct += b.vy * dt;
            const rad = b.r * (0.65 + p * 0.75);
            const a = b.alpha * Math.sin(Math.min(1, p) * Math.PI) * (1 - p * 0.35);
            const cx = b.xPct * w;
            const cy = b.yPct * h;
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
            grad.addColorStop(0, `rgba(${b.color}, ${a.toFixed(3)})`);
            grad.addColorStop(1, `rgba(${b.color}, 0)`);
            ctx.fillStyle = grad;
            ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
          } else if (b.kind === 'wisp') {
            b.phase += dt * 0.006;
            b.xPct += (b.vx + Math.sin(b.phase) * 0.000006) * dt;
            b.yPct += b.vy * dt;
            ctx.save();
            ctx.globalAlpha = Math.sin(Math.min(1, p) * Math.PI) * 0.85;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(b.xPct * w, b.yPct * h, b.r * (1 - p * 0.45), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (b.kind === 'slashSpark') {
            b.vx *= 0.94;
            b.vy *= 0.94;
            const px = b.xPct * w;
            const py = b.yPct * h;
            b.xPct += b.vx * dt;
            b.yPct += b.vy * dt;
            const nx = b.xPct * w;
            const ny = b.yPct * h;
            const ang = Math.atan2(ny - py, nx - px);
            const len = b.len * (1 - p * 0.65);
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - p);
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 2 * (1 - p * 0.5);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(nx - Math.cos(ang) * len, ny - Math.sin(ang) * len);
            ctx.lineTo(nx, ny);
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
