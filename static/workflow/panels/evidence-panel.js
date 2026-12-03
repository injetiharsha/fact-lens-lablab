/**
 * Evidence & Source-Quality cards panel with stance filtering.
 */

export function initEvidencePanel({ store }) {
  const sumEl = document.getElementById("evidenceSummary");
  const listEl = document.getElementById("evidenceList");
  const filterBtns = document.querySelectorAll("#evidenceFilters .filter-btn");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      store.setState({ evidenceFilter: btn.dataset.stance || "all" });
    });
  });

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function render(state) {
    filterBtns.forEach((b) => b.classList.toggle("active", b.dataset.stance === state.evidenceFilter));

    const out = state.result;
    if (!out) {
      sumEl.innerHTML = `<span class="r-pill">No run loaded</span>`;
      listEl.innerHTML = `<div class="muted">Run a claim, try Demo Mode, or select a run from History.</div>`;
      return;
    }

    const src = Array.isArray(out.sources) ? out.sources : [];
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
    const avgCred = src.length ? Math.round(src.reduce((a, s) => a + (Number(s.credibility) || 0), 0) / src.length) : 0;

    sumEl.innerHTML = [
      `<span class="r-pill info">Total: ${src.length}</span>`,
      `<span class="r-pill ok">Trusted: ${trusted}</span>`,
      `<span class="r-pill">Domains: ${domains}</span>`,
      `<span class="r-pill">Avg Cred: ${avgCred}/100</span>`,
    ].join("");

    const filtered = src.filter((s) => {
      if (state.evidenceFilter === "all") return true;
      return String(s.stance_hint || "neutral").toLowerCase() === state.evidenceFilter;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="muted">No sources match "${esc(state.evidenceFilter)}".</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((s) => {
        const cred = Math.max(0, Math.min(100, Number(s.credibility || 0)));
        const stance = String(s.stance_hint || "neutral").toLowerCase();
        const stanceCls = stance === "supporting" ? "ok" : stance === "contradicting" ? "bad" : "info";
        let host = "";
        try {
          host = new URL(s.url || "").hostname.replace(/^www\./, "");
        } catch {}
        return `
          <article class="ev-card">
            <div class="ev-head">
              <div class="ev-title">${esc(s.title || host || "Untitled source")}</div>
              <span class="r-pill ${stanceCls}">${esc(stance)}</span>
            </div>
            <a class="ev-url" href="${esc(s.url || "#")}" target="_blank" rel="noopener noreferrer">${esc(
              host ? `${host} — ${s.url}` : s.url || ""
            )}</a>
            <div class="pill-row">
              <span class="r-pill">Cred: ${cred}/100</span>
              <span class="r-pill">${esc(s.source_type || "web")}</span>
              <span class="r-pill">${esc(s.channel || "web_search")}</span>
            </div>
            <p class="ev-snippet">${esc(s.snippet || "No snippet available.")}</p>
            <div class="cred-track"><div class="cred-fill" style="width:${cred}%"></div></div>
          </article>`;
      })
      .join("");
  }

  return { render };
}
