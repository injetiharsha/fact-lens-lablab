/**
 * Entry point for the modular FactLens Workflow Map.
 * Bootstraps store, layout, canvas, runtime, panels, and keyboard shortcuts.
 */

import { STEPPER_GROUPS } from "./data/stages.js";
import { computeLayout } from "./layout/layered-layout.js";
import { createStore } from "./state/store.js";
import { createViewport } from "./canvas/viewport.js";
import { createNodeRenderer } from "./canvas/node-renderer.js";
import { createEdgeRenderer } from "./canvas/edge-renderer.js";
import { createMinimap } from "./canvas/minimap.js";
import { createRunner } from "./runtime/poller.js";
import { initRunControls } from "./panels/run-controls.js";
import { initScoringPanel } from "./panels/scoring-panel.js";
import { initEvidencePanel } from "./panels/evidence-panel.js";
import { initSkepticPanel } from "./panels/skeptic-panel.js";
import { initHistoryPanel } from "./panels/history-panel.js";
import { initInspectorPanel } from "./panels/inspector.js";
import { initTimelineScrubber } from "./panels/timeline-scrubber.js";
import { initCommandBar } from "./panels/command-bar.js";

const store = createStore();
const canvasEl = document.getElementById("canvas");
const worldEl = document.getElementById("world");
const svgEl = document.getElementById("edgesSvg");
const minimapEl = document.getElementById("minimapCanvas");
const followBtn = document.getElementById("followBtn");
const fullBtn = document.getElementById("fullBtn");
const fitBtn = document.getElementById("fitBtn");
const timerEl = document.getElementById("totalTimer");
const appShell = document.getElementById("appShell");
const leftSidebar = document.getElementById("leftSidebar");
const toggleSidebarBtn = document.getElementById("toggleSidebarBtn");
const toggleInspectorBtn = document.getElementById("toggleInspectorBtn");

let currentLayout = null;
let lastExpandedKey = "";

let minimap = null;
const viewport = createViewport({
  container: canvasEl,
  worldEl,
  store,
  onTransform: () => minimap?.draw(),
});

minimap = createMinimap({ canvasEl: minimapEl, viewport, store });

function selectAndFocus(nodeId, focus = false) {
  store.setState({ selectedNodeId: nodeId, inspectorOpen: true });
  if (focus && currentLayout?.nodes.has(nodeId)) {
    viewport.focusNode(currentLayout.nodes.get(nodeId));
  }
}

const nodeRenderer = createNodeRenderer({
  worldEl,
  store,
  onSelectNode: (id) => selectAndFocus(id, false),
  onFocusNode: (id) => selectAndFocus(id, true),
});
const edgeRenderer = createEdgeRenderer({ svgEl });

const historyPanel = initHistoryPanel({ store });
const runner = createRunner({
  store,
  onRunFinished: (_out, status) => {
    if (status === "completed") historyPanel.refresh();
  },
});

const runControls = initRunControls({
  store,
  runner,
  onReset: () => viewport.fitToView(),
});
const scoringPanel = initScoringPanel();
const evidencePanel = initEvidencePanel({ store });
const skepticPanel = initSkepticPanel();
const inspectorPanel = initInspectorPanel({
  store,
  onFocusNode: (id) => selectAndFocus(id, true),
});
const scrubber = initTimelineScrubber({ store });
const commandBar = initCommandBar({
  onJumpToNode: (id) => selectAndFocus(id, true),
});

function rebuildLayoutIfNeeded(state) {
  const key = [...state.expandedParents].sort().join("|");
  if (key === lastExpandedKey && currentLayout) return;
  lastExpandedKey = key;
  currentLayout = computeLayout({ expandedParents: state.expandedParents, showSubAgents: true });
  viewport.setWorldBounds(currentLayout.worldW, currentLayout.worldH);
  nodeRenderer.renderStructure(currentLayout);
  edgeRenderer.renderStructure(currentLayout);
  minimap.setLayout(currentLayout);
}

function updateStepper(state) {
  const m = state.result?.stage_metrics || {};
  for (const grp of STEPPER_GROUPS) {
    const chip = document.querySelector(`#pipelineStepper .step-chip[data-step="${grp.key}"]`);
    if (!chip) continue;
    let bestStatus = "waiting";
    for (const a of grp.agents) {
      const st = String(state.nodeStates[a]?.status || "").toLowerCase();
      if (st === "failed" || st === "error") { bestStatus = "failed"; break; }
      if (st === "retry") { bestStatus = "retry"; break; }
      if (st === "running" || st === "started") { bestStatus = "running"; }
      else if (st === "completed" && bestStatus === "waiting") { bestStatus = "completed"; }
    }
    chip.classList.remove("started", "running", "completed", "retry", "failed");
    if (bestStatus !== "waiting") chip.classList.add(bestStatus);

    const latEl = chip.querySelector(".lat");
    const latVal = m[grp.key] ?? (grp.key === "retrieval" ? m.parallel_retrieval || m.aggregate : undefined);
    if (latEl) latEl.textContent = latVal !== undefined ? `${Number(latVal).toFixed(1)}s` : "";
  }
}

let lastFollowedNode = "";
function renderAll(state) {
  rebuildLayoutIfNeeded(state);
  nodeRenderer.updateStates(state);
  edgeRenderer.updateStates(state);
  minimap.draw();
  updateStepper(state);
  runControls.render(state);
  scoringPanel.render(state);
  evidencePanel.render(state);
  skepticPanel.render(state);
  historyPanel.render(state);
  inspectorPanel.render(state);
  scrubber.render(state);

  followBtn.classList.toggle("active", state.followActive);
  fullBtn.classList.toggle("active", state.fullPipeline);
  fullBtn.textContent = state.fullPipeline ? "Full Map: On" : "Full Map: Off";

  leftSidebar.classList.toggle("collapsed", !state.sidebarOpen);
  appShell.classList.toggle("left-collapsed", !state.sidebarOpen);
  appShell.classList.toggle("right-collapsed", !state.inspectorOpen || !state.selectedNodeId);
  toggleSidebarBtn.classList.toggle("active", state.sidebarOpen);
  toggleInspectorBtn.classList.toggle("active", state.inspectorOpen && Boolean(state.selectedNodeId));

  if (state.followActive && state.activeNodeId && state.activeNodeId !== lastFollowedNode) {
    lastFollowedNode = state.activeNodeId;
    const node = currentLayout?.nodes.get(state.activeNodeId);
    if (node) viewport.focusNode(node);
  }
}

store.subscribe(renderAll);

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
    if (tab === "history") historyPanel.refresh();
  });
});

// Stepper click-to-focus
document.querySelectorAll("#pipelineStepper .step-chip").forEach((chip) => {
  chip.addEventListener("click", () => selectAndFocus(chip.dataset.node, true));
});

// HUD controls
toggleSidebarBtn.addEventListener("click", () => {
  store.setState((s) => ({ sidebarOpen: !s.sidebarOpen }));
  setTimeout(() => minimap.draw(), 200);
});
toggleInspectorBtn.addEventListener("click", () => {
  store.setState((s) => ({
    inspectorOpen: !s.inspectorOpen,
    selectedNodeId: s.selectedNodeId || "Intake Agent",
  }));
  setTimeout(() => minimap.draw(), 200);
});
followBtn.addEventListener("click", () => store.setState((s) => ({ followActive: !s.followActive })));
fullBtn.addEventListener("click", () => store.setState((s) => ({ fullPipeline: !s.fullPipeline })));
fitBtn.addEventListener("click", () => viewport.fitToView());
document.getElementById("zoomInBtn").addEventListener("click", () => viewport.zoomBy(1.15));
document.getElementById("zoomOutBtn").addEventListener("click", () => viewport.zoomBy(0.87));

// Keyboard navigation
window.addEventListener("keydown", (e) => {
  const tag = (e.target?.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || tag === "select";

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    commandBar.open();
    return;
  }
  if (typing) return;

  if (e.key === "/") {
    e.preventDefault();
    commandBar.open();
  } else if (e.key === "Escape") {
    if (commandBar.isOpen()) commandBar.close();
    else store.setState({ selectedNodeId: "" });
  } else if (e.key.toLowerCase() === "f") {
    viewport.fitToView();
  } else if (e.key === "+" || e.key === "=") {
    viewport.zoomBy(1.15);
  } else if (e.key === "-") {
    viewport.zoomBy(0.87);
  } else if (e.key === "[") {
    document.getElementById("prevStepBtn").click();
  } else if (e.key === "]") {
    document.getElementById("nextStepBtn").click();
  } else if (e.key === "ArrowLeft") {
    viewport.panBy(80, 0);
  } else if (e.key === "ArrowRight") {
    viewport.panBy(-80, 0);
  } else if (e.key === "ArrowUp") {
    viewport.panBy(0, 80);
  } else if (e.key === "ArrowDown") {
    viewport.panBy(0, -80);
  }
});

// Live elapsed timer + per-node live timer tick
setInterval(() => {
  const st = store.getState();
  if (st.runStatus === "running" && st.startedAt) {
    timerEl.textContent = `Elapsed: ${((Date.now() - st.startedAt) / 1000).toFixed(1)}s`;
    if (st.scrubIndex === -1) {
      nodeRenderer.updateStates(st);
    }
  } else if (st.startedAt && st.endedAt) {
    timerEl.textContent = `Elapsed: ${((st.endedAt - st.startedAt) / 1000).toFixed(1)}s`;
  } else {
    timerEl.textContent = "Elapsed: 0.0s";
  }
}, 150);

// Initial render + fit
renderAll(store.getState());
viewport.fitToView();
historyPanel.refresh();
window.addEventListener("resize", () => viewport.fitToView());
