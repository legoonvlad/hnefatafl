import React, { useEffect, useRef } from 'react';

/**
 * Lightweight 2D canvas atmosphere layer over the forest margins of sanctuary.webp:
 * - Soft mist bands drifting outside the central stone clearing
 * - Subtle warm amber spores / pine motes
 * Automatically halts when disabled, hidden, or under prefers-reduced-motion.
 */
export function SanctuaryAtmosphere({ enabled }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!enabled || mq.matches) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let raf = 0;
    let active = true;

    const motes = Array.from({ length: 28 }, (_, i) => {
      // Keep motes biased toward forest margins while allowing occasional drift
      const side = i % 2 === 0 ? Math.random() * 0.3 : 0.7 + Math.random() * 0.3;
      return {
        x: side,
        y: Math.random(),
        r: 1.2 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.00018,
        vy: -0.00012 - Math.random() * 0.00022,
        phase: Math.random() * Math.PI * 2,
        warm: i % 3 === 0,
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
      if (document.hidden) {
        last = now;
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(48, now - last);
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Soft forest mist wisps along left & right woodland edges
      const t = now * 0.00025;
      for (let b = 0; b < 2; b++) {
        const cx = (b === 0 ? 0.14 : 0.86) * w + Math.sin(t + b * 2.1) * w * 0.035;
        const cy = (b === 0 ? 0.62 : 0.38) * h + Math.cos(t * 0.8 + b) * h * 0.04;
        const rad = w * 0.24;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, 'rgba(182, 208, 214, 0.075)');
        grad.addColorStop(1, 'rgba(182, 208, 214, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }

      // Sanctuary spores & pine dust
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.phase += dt * 0.0016;
        if (m.y < -0.05) m.y = 1.05;
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        const px = m.x * w;
        const py = m.y * h;
        const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(m.phase));
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.warm
          ? `rgba(244, 205, 126, ${alpha.toFixed(3)})`
          : `rgba(205, 226, 224, ${(alpha * 0.72).toFixed(3)})`;
        ctx.fill();
      }

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    const onPrefChange = () => {
      if (mq.matches) {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    mq.addEventListener('change', onPrefChange);

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      mq.removeEventListener('change', onPrefChange);
    };
  }, [enabled]);

  return <canvas ref={canvasRef} className="sanctuary-atmosphere" aria-hidden="true" />;
}
