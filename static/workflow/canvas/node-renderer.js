/**
 * Renders swimlanes and compact 240x84 node cards (210x54 sub-agents)
 * into the canvas world element, and updates node states reactively.
 */

import { AGENT_INFO } from "../data/agents.js";

function statusClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "started") return "started";
  if (s === "running" || s === "file_extracted") return "running";
  if (s === "retry" || s === "needs_live_evidence") return "retry";
  if (s === "completed") return "completed";
  if (s === "failed" || s === "file_warning" || s === "error" || s === "cancelled") return "failed";
  return "waiting";
}

const NODE_METRIC_KEY = {
  "Intake Agent": "intake",
  "Domain Router Agent": "domain_router",
  "Web Research Agent": "tri_search",
  "Primary Source Agent": "tri_search",
  "Data Extractor Agent": "tri_search",
  "Tri Consistency Agent": "tri_consistency",
  "Evidence Aggregator Agent": "evidence_aggregation",
  "Skeptic Agent": "skeptic",
  "Source Quality Agent": "auditor",
  "Stat Comparator Agent": "stat_comparator",
  "Consensus Moderator Agent": "moderator",
};

function fmtLatency(ms) {
  if (!ms || ms <= 0) return "--";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function createNodeRenderer({ worldEl, store, onSelectNode, onFocusNode }) {
  const cardById = new Map();
  let laneEls = [];

  function renderStructure(layout) {
    for (const el of laneEls) el.remove();
    laneEls = [];
    for (const el of cardById.values()) el.remove();
    cardById.clear();

    for (const lane of layout.lanes) {
      const div = document.createElement("div");
      div.className = "swimlane";
      div.style.left = `${lane.x}px`;
      div.style.top = `${lane.y}px`;
      div.style.width = `${lane.w}px`;
      div.style.height = `${lane.h}px`;
      div.style.setProperty("--lane-accent", lane.accent);
      div.style.setProperty("--lane-bg", lane.bg);
      div.innerHTML = `<span class="swimlane-label">${lane.label}</span>`;
      worldEl.appendChild(div);
      laneEls.push(div);
    }

    const state = store.getState();
    for (const node of layout.nodes.values()) {
      const info = AGENT_INFO[node.id] || {};
      const icon = info.logos?.[0]?.[1] || "/assets/logos/python.svg";
      const card = document.createElement("div");
      card.className = `node stage-${node.stage}${node.isSub ? " sub" : ""}`;
      card.dataset.nodeId = node.id;
      card.style.left = `${node.x}px`;
      card.style.top = `${node.y}px`;
      card.style.width = `${node.w}px`;
      card.style.height = `${node.h}px`;
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `${node.id}: ${info.role || ""}`);

      const expanded = state.expandedParents.has(node.id);
      const toggleBtn = node.hasChildren
        ? `<button type="button" class="node-collapse" title="${expanded ? "Collapse" : "Expand"} sub-agents" aria-label="Toggle sub-agents">${expanded ? "−" : "+"}</button>`
        : "";

      card.innerHTML = `
        <span class="node-step" aria-hidden="true">-</span>
        <div class="node-main">
          <span class="node-icon"><img src="${icon}" alt="" loading="lazy"></span>
          <div class="node-text">
            <div class="node-title">${node.id}</div>
            <div class="node-role">${info.role || ""}</div>
          </div>
        </div>
        <div class="node-foot">
          <span class="node-status"><i class="status-dot"></i><em class="status-text">waiting</em></span>
          <span class="node-lat">--</span>
          ${toggleBtn}
        </div>
      `;

      const img = card.querySelector("img");
      if (img) {
        img.addEventListener("error", () => {
          img.src = "/assets/logos/python.svg";
        }, { once: true });
      }

      const collapseBtn = card.querySelector(".node-collapse");
      if (collapseBtn) {
        collapseBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          store.toggleParentExpand(node.id);
        });
      }

      card.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectNode(node.id);
      });
      card.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        onFocusNode(node.id);
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectNode(node.id);
        }
      });

      worldEl.appendChild(card);
      cardById.set(node.id, card);
    }
  }

  function updateStates(state) {
    const now = Date.now();
    for (const [id, card] of cardById.entries()) {
      const ns = state.nodeStates[id] || { status: "waiting", durationMs: 0, stepMarks: [] };
      const cls = statusClass(ns.status);
      const discovered = state.fullPipeline || state.discoveredNodes.has(id);
      const isSelected = state.selectedNodeId === id;
      const isActive = state.activeNodeId === id;

      card.classList.toggle("undiscovered", !discovered);
      card.classList.toggle("discovered", discovered);
      card.classList.toggle("selected", isSelected);
      card.classList.toggle("active", isActive);
      card.classList.remove("started", "running", "completed", "retry", "failed", "waiting");
      card.classList.add(cls);

      const statusText = card.querySelector(".status-text");
      if (statusText) statusText.textContent = ns.status || "waiting";

      const stepEl = card.querySelector(".node-step");
      if (stepEl) {
        const marks = ns.stepMarks || [];
        stepEl.textContent = marks.length ? String(marks[marks.length - 1]) : "-";
      }

      const latEl = card.querySelector(".node-lat");
      if (latEl) {
        const metricKey = NODE_METRIC_KEY[id];
        const stageSec = metricKey && state.result?.stage_metrics?.[metricKey];
        const isLive = (cls === "running" || cls === "started") && state.runStatus === "running";
        const liveMs = isLive && ns.startedAt ? Math.max(100, now - ns.startedAt) : (stageSec ? Number(stageSec) * 1000 : ns.durationMs);
        latEl.textContent = fmtLatency(liveMs);
      }
    }
  }

  return { renderStructure, updateStates, getCards: () => cardById };
}
