/**
 * Right-hand Inspector Drawer replacing hover cards.
 * Shows inputs, APIs, outputs, rules, latest event payload, and latency.
 */

import { AGENT_INFO } from "../data/agents.js";

export function initInspectorPanel({ store, onFocusNode }) {
  const drawerEl = document.getElementById("inspectorDrawer");
  const bodyEl = document.getElementById("inspectorBody");
  const closeBtn = document.getElementById("closeInspectorBtn");

  closeBtn.addEventListener("click", () => {
    store.setState({ inspectorOpen: false });
  });

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderList(title, items) {
    if (!items || !items.length) return "";
    return `
      <div class="insp-sec">
        <h4>${esc(title)}</h4>
        <ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>`;
  }

  function render(state) {
    const id = state.selectedNodeId;
    if (!id || !state.inspectorOpen) {
      drawerEl.classList.add("collapsed");
      return;
    }
    drawerEl.classList.remove("collapsed");
    const info = AGENT_INFO[id] || {};
    const ns = state.nodeStates[id] || { status: "waiting", message: "Not started", data: {}, durationMs: 0 };
    const latText = ns.durationMs ? `${(ns.durationMs / 1000).toFixed(2)}s` : "--";
    const logos = (info.logos || [])
      .map(
        ([label, src]) =>
          `<span class="insp-logo"><img src="${src}" alt="${esc(label)}"><span>${esc(label)}</span></span>`
      )
      .join("");

    bodyEl.innerHTML = `
      <div class="insp-head">
        <div>
          <div class="insp-kicker">${esc(id)}</div>
          <h3>${esc(info.display_name || id)}</h3>
          <p class="muted">${esc(info.role || "")}</p>
        </div>
        <button type="button" id="inspFocusBtn" class="btn-sm" title="Center canvas on this node">Focus</button>
      </div>
      <div class="pill-row">
        <span class="r-pill info">Status: ${esc(ns.status || "waiting")}</span>
        <span class="r-pill">Latency: ${esc(latText)}</span>
      </div>
      <p class="insp-explain">${esc(info.explain || "")}</p>
      ${logos ? `<div class="insp-logos">${logos}</div>` : ""}
      ${renderList("Inputs", info.inputs)}
      ${renderList("APIs / Tools", info.apis)}
      ${renderList("Outputs", info.outputs)}
      ${renderList("Rules / Guardrails", info.rules)}
      ${renderList("Behavior", info.behavior)}
      <div class="insp-sec">
        <h4>Latest Event</h4>
        <div class="insp-msg">${esc(ns.message || "Waiting...")}</div>
        <pre class="insp-json">${esc(JSON.stringify(ns.data || {}, null, 2))}</pre>
      </div>
    `;

    const focusBtn = document.getElementById("inspFocusBtn");
    if (focusBtn) {
      focusBtn.addEventListener("click", () => {
        if (onFocusNode) onFocusNode(id);
      });
    }
  }

  return { render };
}
