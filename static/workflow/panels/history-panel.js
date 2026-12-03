/**
 * SQLite Run History panel with "inspect stored run" support.
 */

import { fetchStoredRunDetail, fetchStoredRuns } from "../runtime/api.js";

export function initHistoryPanel({ store }) {
  const statusEl = document.getElementById("historyStatus");
  const listEl = document.getElementById("historyList");
  const refreshBtn = document.getElementById("refreshHistoryBtn");

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function refresh() {
    statusEl.textContent = "Loading SQLite runs...";
    try {
      const data = await fetchStoredRuns(25);
      const runs = Array.isArray(data.runs) ? data.runs : [];
      store.setState({ historyRuns: runs });
      statusEl.textContent = `Showing ${runs.length} stored runs`;
    } catch {
      statusEl.textContent = "Backend offline — SQLite history unavailable.";
    }
  }

  async function inspectRun(runId) {
    if (!runId) return;
    try {
      const data = await fetchStoredRunDetail(runId);
      const run = data.run || {};
      let parsed = {};
      try {
        parsed = run.result_json ? JSON.parse(run.result_json) : {};
      } catch {}
      if (!parsed.sources && Array.isArray(data.evidence)) parsed.sources = data.evidence;
      if (!parsed.stage_metrics && run.stage_metrics_json) {
        try {
          parsed.stage_metrics = JSON.parse(run.stage_metrics_json);
        } catch {}
      }
      if (!parsed.verdict) parsed.verdict = run.verdict;
      if (parsed.confidence === undefined) parsed.confidence = run.confidence;

      store.setState({
        selectedHistoryId: runId,
        runId,
        runStatus: "completed",
        result: parsed,
        fullPipeline: true,
      });
    } catch {
      statusEl.textContent = `Failed to load run ${runId}`;
    }
  }

  refreshBtn.addEventListener("click", refresh);

  function render(state) {
    const runs = state.historyRuns || [];
    if (!runs.length) {
      listEl.innerHTML = `<div class="muted">No stored runs in SQLite yet.</div>`;
      return;
    }
    listEl.innerHTML = runs
      .map((r) => {
        const v = String(r.verdict || "unknown");
        const vCls = v.includes("support") ? "ok" : v.includes("refut") ? "bad" : "warn";
        const ts = r.ended_at || r.started_at;
        const when = ts ? new Date(Number(ts) * 1000).toLocaleString() : "";
        const sel = state.selectedHistoryId === r.run_id ? "selected" : "";
        return `
          <button type="button" class="history-item ${sel}" data-run-id="${esc(r.run_id)}">
            <div class="history-claim">${esc(r.claim_raw || r.claim_normalized || r.run_id)}</div>
            <div class="history-meta">
              <span class="r-pill ${vCls}">${esc(v)} (${Number(r.confidence || 0)}%)</span>
              <span>${esc(when)}</span>
            </div>
          </button>`;
      })
      .join("");

    listEl.querySelectorAll(".history-item").forEach((item) => {
      item.addEventListener("click", () => inspectRun(item.dataset.runId));
    });
  }

  return { refresh, render };
}
