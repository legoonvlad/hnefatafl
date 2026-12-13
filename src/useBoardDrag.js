import { useCallback, useEffect, useRef } from 'react';
import { SIZE, sideOf, targets } from './engine.js';

/**
 * Direct-manipulation 1:1 pointer drag hook for Hnefatafl tokens.
 * - Track phase writes `transform` directly on the ghost element (zero React re-renders).
 * - Release phase hands exact offset & velocity to BoardMotion for velocity-seeded spring settle.
 */
export function useBoardDrag({
  gridRef,
  ghostRef,
  board,
  activeTurn,
  canInteract,
  onSelect,
  onCommitMove,
  onPickup,
  onGlideCell,
}) {
  const drag = useRef(null);
  const stateRef = useRef({ board, activeTurn, canInteract, onSelect, onCommitMove, onPickup, onGlideCell });
  stateRef.current = { board, activeTurn, canInteract, onSelect, onCommitMove, onPickup, onGlideCell };

  const clearAim = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    for (const el of grid.querySelectorAll('[data-drop-aim]')) {
      el.removeAttribute('data-drop-aim');
    }
    for (const el of grid.querySelectorAll('[data-dragging]')) {
      el.removeAttribute('data-dragging');
    }
  }, [gridRef]);

  const finishDrag = useCallback((cancelled) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const ghost = ghostRef.current;
    clearAim();
    if (ghost) {
      ghost.hidden = true;
      ghost.style.transform = '';
      ghost.innerHTML = '';
    }
    if (d.captured && d.sourceEl) {
      try {
        if (d.sourceEl.hasPointerCapture(d.pointerId)) {
          d.sourceEl.releasePointerCapture(d.pointerId);
        }
      } catch { /* ignore */ }
    }
    if (cancelled) return;
  }, [clearAim, ghostRef]);

  useEffect(() => () => finishDrag(true), [finishDrag]);

  const onPointerDown = useCallback((e, square) => {
    const { board: curBoard, activeTurn: turn, canInteract: allowed, onPickup: pickup } = stateRef.current;
    if (!allowed || drag.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const piece = curBoard[square];
    if (!piece || sideOf(piece) !== turn) return;

    const grid = gridRef.current;
    if (!grid) return;
    const gridRect = grid.getBoundingClientRect();
    const cellRects = Array.from(grid.children, (el) => el.getBoundingClientRect());
    const sourceRect = cellRects[square] || e.currentTarget.getBoundingClientRect();
    const cellW = sourceRect.width || gridRect.width / SIZE;
    const cellH = sourceRect.height || gridRect.height / SIZE;
    const legal = new Set(targets(curBoard, square));

    drag.current = {
      pointerId: e.pointerId,
      square,
      piece,
      legal,
      sourceEl: e.currentTarget,
      sourceRect,
      cellRects,
      startX: e.clientX,
      startY: e.clientY,
      gridRect,
      cellW,
      cellH,
      active: false,
      captured: false,
      aimSquare: null,
      samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }],
    };
    if (legal.size > 0) pickup?.(piece);
  }, [gridRef]);

  const onPointerMove = useCallback((e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;

    const dxRaw = e.clientX - d.startX;
    const dyRaw = e.clientY - d.startY;
    const dist = Math.hypot(dxRaw, dyRaw);

    if (!d.active) {
      if (dist < 6) return;
      d.active = true;
      // Select origin square once drag engages
      stateRef.current.onSelect(d.square, { forceSelect: true });
      try {
        d.sourceEl.setPointerCapture(d.pointerId);
        d.captured = true;
      } catch { /* ignore */ }

      const tokenEl = d.sourceEl.querySelector('.medallion');
      const ghost = ghostRef.current;
      if (tokenEl && ghost) {
        d.sourceEl.setAttribute('data-dragging', 'true');
        ghost.innerHTML = '';
        const clone = tokenEl.cloneNode(true);
        ghost.appendChild(clone);
        ghost.style.left = `${(d.sourceRect.left - d.gridRect.left).toFixed(1)}px`;
        ghost.style.top = `${(d.sourceRect.top - d.gridRect.top).toFixed(1)}px`;
        ghost.style.width = `${d.sourceRect.width.toFixed(1)}px`;
        ghost.style.height = `${d.sourceRect.height.toFixed(1)}px`;
        ghost.hidden = false;
      }
    }

    // Track velocity ring buffer (last 90ms)
    const now = performance.now();
    d.samples.push({ t: now, x: e.clientX, y: e.clientY });
    while (d.samples.length > 2 && now - d.samples[0].t > 90) d.samples.shift();

    // Softly damp perpendicular drift beyond 0.65 cell width to convey orthogonal rook rails
    let dx = dxRaw;
    let dy = dyRaw;
    const absX = Math.abs(dxRaw);
    const absY = Math.abs(dyRaw);
    const railLimit = d.cellW * 0.65;
    if (absX > absY && absY > railLimit) {
      dy = Math.sign(dyRaw) * (railLimit + (absY - railLimit) * 0.32);
    } else if (absY >= absX && absX > railLimit) {
      dx = Math.sign(dxRaw) * (railLimit + (absX - railLimit) * 0.32);
    }

    // Rubber-band slightly outside the board perimeter
    const originX = (d.square % SIZE + 0.5) * d.cellW;
    const originY = (Math.floor(d.square / SIZE) + 0.5) * d.cellH;
    const targetX = originX + dx;
    const targetY = originY + dy;
    const pad = d.cellW * 0.45;
    if (targetX < -pad) dx = -originX - pad + (targetX + pad) * 0.25;
    else if (targetX > d.gridRect.width + pad) dx = d.gridRect.width + pad - originX + (targetX - d.gridRect.width - pad) * 0.25;
    if (targetY < -pad) dy = -originY - pad + (targetY + pad) * 0.25;
    else if (targetY > d.gridRect.height + pad) dy = d.gridRect.height + pad - originY + (targetY - d.gridRect.height - pad) * 0.25;

    d.lastDx = dx;
    d.lastDy = dy;

    const ghost = ghostRef.current;
    if (ghost) {
      ghost.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.08)`;
    }

    // Determine hovered legal square using exact measured cell rects
    let hovered = null;
    for (let idx = 0; idx < d.cellRects.length; idx++) {
      const r = d.cellRects[idx];
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        hovered = idx;
        break;
      }
    }
    const validAim = hovered !== null && d.legal.has(hovered) ? hovered : null;

    if (validAim !== d.aimSquare) {
      const grid = gridRef.current;
      if (d.aimSquare !== null) {
        grid?.querySelector(`[data-square="${d.aimSquare}"]`)?.removeAttribute('data-drop-aim');
      }
      if (validAim !== null) {
        grid?.querySelector(`[data-square="${validAim}"]`)?.setAttribute('data-drop-aim', 'true');
        stateRef.current.onGlideCell?.();
      }
      d.aimSquare = validAim;
    }
  }, [ghostRef, gridRef]);

  const onPointerUp = useCallback((e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;

    const wasActive = d.active;
    const aim = d.aimSquare;
    const from = d.square;

    // Compute release velocity
    let vx = 0;
    let vy = 0;
    if (d.samples.length >= 2) {
      const first = d.samples[0];
      const last = d.samples[d.samples.length - 1];
      const dt = Math.max(12, last.t - first.t) / 1000;
      vx = (last.x - first.x) / dt;
      vy = (last.y - first.y) / dt;
    }

    let releaseOffset = null;
    if (wasActive && aim !== null) {
      const srcR = d.sourceRect;
      const dstR = d.cellRects[aim] || srcR;
      const dxFromCenter = (d.lastDx ?? 0) - ((dstR.left + dstR.width / 2) - (srcR.left + srcR.width / 2));
      const dyFromCenter = (d.lastDy ?? 0) - ((dstR.top + dstR.height / 2) - (srcR.top + srcR.height / 2));
      releaseOffset = { dx: dxFromCenter, dy: dyFromCenter, vx, vy };
    }

    finishDrag(false);

    if (!wasActive) {
      // Let standard click handler toggle selection cleanly
      return;
    }

    if (aim !== null) {
      stateRef.current.onCommitMove({ from, to: aim }, releaseOffset);
    }
  }, [finishDrag]);

  const onPointerCancel = useCallback((e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    finishDrag(true);
  }, [finishDrag]);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
  };
}
