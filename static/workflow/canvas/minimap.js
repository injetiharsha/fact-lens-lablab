/**
 * Live scaled minimap with node status dots, viewport indicator, and click/drag-to-pan.
 */

const STATUS_COLORS = {
  completed: "#66e08a",
  running: "#52c7ff",
  started: "#52c7ff",
  retry: "#f2b84b",
  failed: "#ff6b6b",
  waiting: "#4b5563",
};

export function createMinimap({ canvasEl, viewport, store }) {
  const ctx = canvasEl.getContext("2d");
  let latestLayout = null;
  let dragging = false;

  function setLayout(layout) {
    latestLayout = layout;
    draw();
  }

  function draw() {
    if (!latestLayout || !ctx) return;
    const w = canvasEl.width;
    const h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);

    const { worldW, worldH, nodes, lanes } = latestLayout;
    const s = Math.min((w - 8) / worldW, (h - 8) / worldH);
    const ox = (w - worldW * s) / 2;
    const oy = (h - worldH * s) / 2;

    // Swimlanes
    for (const lane of lanes) {
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1;
      ctx.fillRect(ox + lane.x * s, oy + lane.y * s, lane.w * s, lane.h * s);
      ctx.strokeRect(ox + lane.x * s, oy + lane.y * s, lane.w * s, lane.h * s);
    }

    // Nodes
    const state = store.getState();
    for (const node of nodes.values()) {
      const ns = state.nodeStates[node.id]?.status || "waiting";
      ctx.fillStyle = STATUS_COLORS[ns] || STATUS_COLORS.waiting;
      if (!state.fullPipeline && !state.discoveredNodes.has(node.id)) {
        ctx.globalAlpha = 0.25;
      } else {
        ctx.globalAlpha = 0.95;
      }
      ctx.fillRect(ox + node.x * s, oy + node.y * s, Math.max(3, node.w * s), Math.max(2, node.h * s));
    }
    ctx.globalAlpha = 1;

    // Viewport box
    const tf = viewport.getTransform();
    const container = canvasEl.closest(".canvas");
    const vw = container ? container.clientWidth : 1000;
    const vh = container ? container.clientHeight : 700;
    const vx = (-tf.tx / tf.scale) * s + ox;
    const vy = (-tf.ty / tf.scale) * s + oy;
    const vbw = (vw / tf.scale) * s;
    const vbh = (vh / tf.scale) * s;

    ctx.strokeStyle = "#7ec8ff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, vy, vbw, vbh);
  }

  function panFromPointer(e) {
    if (!latestLayout) return;
    const rect = canvasEl.getBoundingClientRect();
    const w = canvasEl.width;
    const h = canvasEl.height;
    const { worldW, worldH } = latestLayout;
    const s = Math.min((w - 8) / worldW, (h - 8) / worldH);
    const ox = (w - worldW * s) / 2;
    const oy = (h - worldH * s) / 2;
    const px = ((e.clientX - rect.left) * (w / rect.width) - ox) / s;
    const py = ((e.clientY - rect.top) * (h / rect.height) - oy) / s;
    if (store.getState().followActive) store.setState({ followActive: false });
    viewport.panToWorldPoint(px, py);
  }

  canvasEl.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    dragging = true;
    panFromPointer(e);
  });
  window.addEventListener("mousemove", (e) => {
    if (dragging) panFromPointer(e);
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
  });

  return { setLayout, draw };
}
