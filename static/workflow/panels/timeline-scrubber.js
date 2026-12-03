/**
 * Bottom scrub-able timeline: click any event or drag slider to replay
 * the canvas state at that exact step, plus prev/next step buttons.
 */

import { replayEventsAt } from "../runtime/replay.js";

export function initTimelineScrubber({ store }) {
  const listEl = document.getElementById("scrubberTrack");
  const rangeEl = document.getElementById("scrubberRange");
  const counterEl = document.getElementById("scrubberCounter");
  const prevBtn = document.getElementById("prevStepBtn");
  const nextBtn = document.getElementById("nextStepBtn");
  const liveBtn = document.getElementById("jumpLiveBtn");

  function scrubTo(index) {
    const { events } = store.getState();
    if (!events.length) return;
    const clamped = Math.max(0, Math.min(events.length - 1, index));
    const replayed = replayEventsAt(events, clamped);
    const isLatest = clamped === events.length - 1;
    store.setState({
      scrubIndex: isLatest ? -1 : clamped,
      ...replayed,
      selectedNodeId: replayed.activeNodeId || store.getState().selectedNodeId,
    });
  }

  prevBtn.addEventListener("click", () => {
    const { events, scrubIndex } = store.getState();
    if (!events.length) return;
    const cur = scrubIndex < 0 ? events.length - 1 : scrubIndex;
    scrubTo(cur - 1);
  });

  nextBtn.addEventListener("click", () => {
    const { events, scrubIndex } = store.getState();
    if (!events.length) return;
    const cur = scrubIndex < 0 ? events.length - 1 : scrubIndex;
    scrubTo(cur + 1);
  });

  liveBtn.addEventListener("click", () => {
    const { events } = store.getState();
    if (!events.length) return;
    scrubTo(events.length - 1);
  });

  rangeEl.addEventListener("input", () => {
    scrubTo(Number(rangeEl.value));
  });

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render(state) {
    const events = state.events || [];
    const cur = state.scrubIndex < 0 ? events.length - 1 : state.scrubIndex;

    rangeEl.max = String(Math.max(0, events.length - 1));
    rangeEl.value = String(Math.max(0, cur));
    rangeEl.disabled = events.length === 0;
    counterEl.textContent = events.length ? `${cur + 1} / ${events.length}` : "0 / 0";
    liveBtn.classList.toggle("active", state.scrubIndex === -1 && events.length > 0);

    if (!events.length) {
      listEl.innerHTML = `<span class="muted">Timeline empty — run a claim or Demo Mode to scrub steps.</span>`;
      return;
    }

    listEl.innerHTML = events
      .map((ev, i) => {
        const activeCls = i === cur ? "active" : "";
        return `<button type="button" class="scrub-chip ${activeCls}" data-idx="${i}" title="${esc(ev.agent)}: ${esc(ev.message)}">
          <span class="scrub-no">${esc(ev.stepLabel)}</span>
          <span class="scrub-agent">${esc(ev.agent)}</span>
        </button>`;
      })
      .join("");

    listEl.querySelectorAll(".scrub-chip").forEach((btn) => {
      btn.addEventListener("click", () => scrubTo(Number(btn.dataset.idx)));
    });
  }

  return { render, scrubTo };
}
