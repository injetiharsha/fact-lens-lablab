/**
 * Left-rail run controls: claim input, input kind (text/image/pdf),
 * simplified cache options (Auto / Off / Update), force recheck, Run/Demo/Cancel/Reset.
 */

export function initRunControls({ store, runner, onReset }) {
  const claimEl = document.getElementById("claimInput");
  const kindEl = document.getElementById("inputKind");
  const fileEl = document.getElementById("wfFile");
  const cacheEl = document.getElementById("cacheMode");
  const forceEl = document.getElementById("forceRecheck");
  const runBtn = document.getElementById("runBtn");
  const demoBtn = document.getElementById("demoBtn");
  const cancelBtn = document.getElementById("cancelBtn");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("runStatusLine");

  runBtn.addEventListener("click", () => {
    const kind = (kindEl.value || "text").toLowerCase();
    const cacheMode = (cacheEl.value || "auto").toLowerCase();
    const forceRecheck = Boolean(forceEl.checked);
    const file = fileEl.files?.[0] || null;
    runner.startLive({
      text: claimEl.value,
      inputType: kind === "image" ? "image" : kind === "pdf" ? "pdf" : "text",
      cacheMode,
      forceRecheck,
      file,
    });
  });

  demoBtn.addEventListener("click", () => {
    runner.startDemo();
  });

  cancelBtn.addEventListener("click", () => {
    runner.cancelActive();
  });

  resetBtn.addEventListener("click", () => {
    runner.stopTimers();
    store.resetRun();
    if (onReset) onReset();
  });

  function render(state) {
    const isRunning = state.runStatus === "running";
    runBtn.disabled = isRunning;
    cancelBtn.disabled = !isRunning;

    if (state.runStatus === "idle") {
      statusEl.textContent = "Status: idle — ready for live or demo run.";
    } else if (state.runStatus === "running") {
      statusEl.textContent = `Status: running${state.isDemo ? " (Demo)" : ""} — ${state.events.length} events`;
    } else if (state.runStatus === "completed") {
      const v = state.result?.verdict || "n/a";
      const c = state.result?.confidence ?? 0;
      const srcLen = (state.result?.sources || []).length;
      statusEl.textContent = `Status: completed | Verdict=${v} (${c}%) | Sources=${srcLen}`;
    } else {
      statusEl.textContent = `Status: ${state.runStatus}`;
    }
  }

  return { render };
}
