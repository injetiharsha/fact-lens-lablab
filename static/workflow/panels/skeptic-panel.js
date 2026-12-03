/**
 * Skeptic & Rebuttal loop panel, stage latency bars, and decision trace log.
 */

export function initSkepticPanel() {
  const skEl = document.getElementById("skepticSummary");
  const latEl = document.getElementById("stageLatencies");
  const trEl = document.getElementById("decisionTrace");

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render(state) {
    const out = state.result;
    if (!out) {
      skEl.innerHTML = `<div class="muted">No run loaded.</div>`;
      latEl.innerHTML = `<div class="muted">No stage metrics yet.</div>`;
      trEl.innerHTML = `<div class="muted">No trace logs yet.</div>`;
      return;
    }

    const reports = Array.isArray(out.agent_reports) ? out.agent_reports : [];
    const skeptic = reports.find((r) => String(r.agent || "").toLowerCase().includes("skeptic"));
    const retryCount = Number(out?.state?.retry_count ?? 0);
    const retryEv = (state.events || []).find((e) => String(e.status || "").toLowerCase() === "retry");
    const disagreements = Array.isArray(out.disagreements) ? out.disagreements : [];
    const theTurn = out.the_turn || out?.state?.the_turn || "";

    const retryBadge =
      retryCount > 0 || retryEv
        ? `<span class="r-pill warn">Bounded Retry Fired (${Math.max(1, retryCount)}/1)</span>`
        : `<span class="r-pill ok">Single Pass (0 retries)</span>`;

    const findings = Array.isArray(skeptic?.findings) ? skeptic.findings : [];
    skEl.innerHTML = `
      <div class="pill-row">
        ${retryBadge}
        ${skeptic ? `<span class="r-pill info">Skeptic Conf: ${Number(skeptic.confidence || 0)}%</span>` : ""}
      </div>
      <div class="skeptic-box">
        <h3>Skeptic Assessment</h3>
        <p class="ev-snippet">${esc(skeptic?.summary || "No skeptic summary recorded.")}</p>
        ${findings.length ? `<ul class="skeptic-list">${findings.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
        ${
          disagreements.length
            ? `<div class="sub-label">Disagreements</div><ul class="skeptic-list">${disagreements
                .map((d) => `<li>${esc(d)}</li>`)
                .join("")}</ul>`
            : ""
        }
        ${theTurn ? `<div class="turn-note"><strong>The Turn:</strong> ${esc(theTurn)}</div>` : ""}
      </div>`;

    const metrics = out.stage_metrics || {};
    const entries = Object.entries(metrics).filter(([, v]) => typeof v === "number" || !isNaN(Number(v)));
    if (!entries.length) {
      latEl.innerHTML = `<div class="muted">No stage metrics recorded.</div>`;
    } else {
      const maxVal = Math.max(0.1, ...entries.map(([, v]) => Number(v) || 0));
      latEl.innerHTML = entries
        .map(([k, v]) => {
          const num = Number(v) || 0;
          const pct = Math.min(100, Math.round((num / maxVal) * 100));
          return `<div class="latency-row"><span>${esc(k)}</span><div class="latency-track"><div class="latency-fill" style="width:${pct}%"></div></div><span>${num.toFixed(2)}s</span></div>`;
        })
        .join("");
    }

    const traces = Array.isArray(out.decision_trace) ? out.decision_trace : [];
    if (!traces.length) {
      trEl.innerHTML = `<div class="muted">No decision trace logs recorded.</div>`;
    } else {
      trEl.innerHTML = traces
        .map(
          (t) => `
          <div class="ev-card">
            <div class="ev-head">
              <strong class="ev-title">${esc(t.agent_name || "Agent")}</strong>
              <span class="r-pill">${esc(t.action_taken || "step")}</span>
            </div>
            <p class="ev-snippet">${esc(t.rationale || "")}</p>
            ${t.tool_used ? `<div class="tool-tag">Tool: ${esc(t.tool_used)}</div>` : ""}
          </div>`
        )
        .join("");
    }
  }

  return { render };
}
