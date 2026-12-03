/**
 * Canvas viewport controller: drag-pan, wheel-zoom-to-cursor, pinch-zoom,
 * fitToView, focusNode, and follow-active-agent auto-panning.
 */

export function createViewport({ container, worldEl, store, onTransform }) {
  let tx = 20;
  let ty = 20;
  let scale = 0.72;
  let worldW = 2400;
  let worldH = 900;
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startTx = 0;
  let startTy = 0;
  let pinchDist = 0;

  function apply() {
    worldEl.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    if (onTransform) onTransform({ tx, ty, scale, worldW, worldH });
  }

  function setWorldBounds(w, h) {
    worldW = w;
    worldH = h;
    worldEl.style.width = `${w}px`;
    worldEl.style.height = `${h}px`;
  }

  function fitToView() {
    const vw = container.clientWidth || 1000;
    const vh = container.clientHeight || 700;
    const pad = 44;
    const s = Math.min((vw - pad * 2) / worldW, (vh - pad * 2) / worldH);
    scale = Math.max(0.22, Math.min(1.35, s));
    tx = (vw - worldW * scale) / 2;
    ty = Math.max(48, (vh - worldH * scale) / 2);
    apply();
  }

  function focusNode(node, targetScale = null) {
    if (!node) return;
    const vw = container.clientWidth || 1000;
    const vh = container.clientHeight || 700;
    if (targetScale !== null) {
      scale = Math.max(0.25, Math.min(1.6, targetScale));
    }
    const cx = node.x + node.w / 2;
    const cy = node.y + node.h / 2;
    tx = vw / 2 - cx * scale;
    ty = vh / 2 - cy * scale;
    apply();
  }

  function zoomAt(clientX, clientY, factor) {
    const rect = container.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const wx = (cx - tx) / scale;
    const wy = (cy - ty) / scale;
    scale = Math.max(0.2, Math.min(2.0, scale * factor));
    tx = cx - wx * scale;
    ty = cy - wy * scale;
    apply();
  }

  function zoomBy(factor) {
    const rect = container.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  function panBy(dx, dy) {
    tx += dx;
    ty += dy;
    apply();
  }

  function panToWorldPoint(wx, wy) {
    const vw = container.clientWidth || 1000;
    const vh = container.clientHeight || 700;
    tx = vw / 2 - wx * scale;
    ty = vh / 2 - wy * scale;
    apply();
  }

  container.addEventListener("mousedown", (e) => {
    if (e.target.closest(".node") || e.target.closest(".hud-interactive")) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startTx = tx;
    startTy = ty;
    container.classList.add("dragging");
    if (store.getState().followActive) {
      store.setState({ followActive: false });
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    tx = startTx + (e.clientX - dragStartX);
    ty = startTy + (e.clientY - dragStartY);
    apply();
  });

  window.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    container.classList.remove("dragging");
  });

  container.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      zoomAt(e.clientX, e.clientY, factor);
    },
    { passive: false }
  );

  container.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDist = Math.hypot(dx, dy);
      }
    },
    { passive: true }
  );

  container.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2 && pinchDist > 0) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const nextDist = Math.hypot(dx, dy);
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        zoomAt(cx, cy, nextDist / pinchDist);
        pinchDist = nextDist;
      }
    },
    { passive: true }
  );

  return {
    apply,
    setWorldBounds,
    fitToView,
    focusNode,
    zoomBy,
    panBy,
    panToWorldPoint,
    getTransform: () => ({ tx, ty, scale, worldW, worldH }),
  };
}
