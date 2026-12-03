/**
 * Renders the top/floating verdict banner and the Scoring Snapshot table.
 */

export function initScoringPanel() {
  const tableEl = document.getElementById("scoreTable");
  const verdictBanner = document.getElementById("verdictBanner");

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render(state) {
    const out = state.result;
    if (!out) {
      if (verdictBanner) {
        verdictBanner.className = "verdict-banner";
        verdictBanner.textContent =
          state.runStatus === "running" ? "Verdict: analyzing..." : "Verdict: waiting | Confidence: 0%";
      }
      if (tableEl) {
        tableEl.innerHTML = `<tr><td colspan="2" class="muted">No run completed yet</td></tr>`;
      }
      return;
    }

    const v = String(out.verdict || "n/a");
    const conf = Number(out.confidence || 0);
    const rel = String(out.stance_reliability || "").replaceAll("_", " ");
    const vCls = v.includes("support") ? "ok" : v.includes("refut") ? "bad" : "warn";

    if (verdictBanner) {
      verdictBanner.className = `verdict-banner ${vCls}`;
      verdictBanner.textContent = `Verdict: ${v}${rel ? ` (${rel})` : ""} | Confidence: ${conf}%`;
    }

    const src = Array.isArray(out.sources) ? out.sources : [];
    const avgCred = src.length ? Math.round(src.reduce((a, s) => a + (Number(s.credibility) || 0), 0) / src.length) : 0;
    const trusted = src.filter(
      (s) => (Number(s.credibility) || 0) >= 80 || ["trusted", "reference"].includes(String(s.source_type || "").toLowerCase())
    ).length;
    const domains = new Set(
      src
        .map((s) => {
          try {
            return new URL(s.url || "").hostname.replace(/^www\./, "");
          } catch {
            return "";
          }
        })
        .filter(Boolean)
    ).size;
    const rej = out.evidence_rejections || {};

    const rows = [
      ["Verdict", v],
      ["Confidence", `${conf}%`],
      ["Stance Score (-1..1)", String(out.stance_score ?? 0)],
      ["Stance Reliability", String(out.stance_reliability || "n/a")],
      ["Confidence Band", String(out.confidence_band || "n/a")],
      ["Evidence Count", String(src.length)],
      ["Trusted Sources", String(trusted)],
      ["Domain Diversity", String(domains)],
      ["Avg Credibility", `${avgCred}/100`],
      ["Rejected: low_score", String(rej.low_score ?? rej.low_relevance ?? 0)],
      ["Rejected: duplicate_penalty", String(rej.duplicate_penalty ?? rej.duplicate ?? 0)],
      ["Rejected: blacklist", String(rej.blacklist ?? rej.low_weight ?? 0)],
    ];

    if (tableEl) {
      tableEl.innerHTML = rows.map(([k, val]) => `<tr><td>${esc(k)}</td><td>${esc(val)}</td></tr>`).join("");
    }
  }

  return { render };
}
