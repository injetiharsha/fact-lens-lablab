/**
 * Orchestrates live backend polling runs and scripted demo runs,
 * pushing normalized events into the single store.
 */

import { DEMO_EVENTS, DEMO_RESULT } from "../data/demo-script.js";
import { cancelRun, fetchRunEvents, fetchRunStatus, runVerifySync, startVerifyRun } from "./api.js";
import { buildMemoryFlowEvents, expandEventWithSubAgents } from "./normalizer.js";
import { replayEventsAt } from "./replay.js";

export function createRunner({ store, onRunFinished }) {
  let abortFlag = false;
  let demoTimer = null;

  function stopTimers() {
    abortFlag = true;
    if (demoTimer) {
      clearTimeout(demoTimer);
      demoTimer = null;
    }
  }

  function appendEventsToStore(rawEvents, baseCounterStart) {
    let counter = baseCounterStart;
    const expanded = [];
    for (const raw of rawEvents) {
      counter += 1;
      expanded.push(...expandEventWithSubAgents(raw, counter));
    }
    store.setState((prev) => {
      const nextEvents = [...prev.events, ...expanded];
      const replayed = prev.scrubIndex === -1 ? replayEventsAt(nextEvents, -1) : null;
      return {
        events: nextEvents,
        ...(replayed || {}),
      };
    });
    return counter;
  }

  async function startLive({ text, inputType, cacheMode, forceRecheck, file }) {
    stopTimers();
    abortFlag = false;
    store.resetRun();

    const inputNode =
      inputType === "image" ? "Image OCR Node" : inputType === "pdf" ? "PDF Extract Node" : "Text Input Node";

    let counter = 0;
    store.setState({ runStatus: "running", isDemo: false, startedAt: Date.now() });
    counter = appendEventsToStore(
      [
        { agent: "System", status: "started", message: `Input route: ${inputType} | cache=${cacheMode}`, data: { inputType, cacheMode } },
        { agent: inputNode, status: "started", message: "Input branch active", data: {} },
      ],
      counter
    );

    // Vercel serverless freezes background threads after /api/verify/start returns;
    // use synchronous /api/verify on *.vercel.app hosts so live runs complete reliably.
    if (window.location.hostname.endsWith(".vercel.app")) {
      try {
        const out = await runVerifySync({ text, inputType, cacheMode, forceRecheck, file });
        if (abortFlag) return;
        const evs = Array.isArray(out.events) ? out.events : [];
        if (evs.length) counter = appendEventsToStore(evs, counter);
        counter = appendEventsToStore(buildMemoryFlowEvents(out), counter);
        store.setState({
          runId: out.run_id || "",
          runStatus: "completed",
          endedAt: Date.now(),
          result: out,
          activeEdges: new Set(),
        });
        if (onRunFinished) onRunFinished(out, "completed");
      } catch (err) {
        appendEventsToStore([{ agent: "System", status: "failed", message: err.message || "Verify failed", data: {} }], counter);
        store.setState({ runStatus: "failed", endedAt: Date.now() });
      }
      return;
    }

    let runId = "";
    try {
      const res = await startVerifyRun({ text, inputType, cacheMode, forceRecheck, file });
      runId = res.run_id || "";
      store.setState({ runId });
    } catch (err) {
      appendEventsToStore([{ agent: "System", status: "failed", message: err.message || "Failed to start run", data: {} }], counter);
      store.setState({ runStatus: "failed", endedAt: Date.now() });
      return;
    }

    const seen = new Set();
    while (!abortFlag) {
      try {
        const evPayload = await fetchRunEvents(runId);
        const fresh = [];
        for (const [i, e] of (evPayload.events || []).entries()) {
          const key = `${i}-${e.agent}-${e.status}-${e.message}`;
          if (seen.has(key)) continue;
          seen.add(key);
          fresh.push(e);
        }
        if (fresh.length) counter = appendEventsToStore(fresh, counter);

        const st = await fetchRunStatus(runId);
        if (st.status === "completed" || st.status === "failed" || st.status === "cancelled") {
          const out = st.result || {};
          if (st.status === "completed") {
            counter = appendEventsToStore(buildMemoryFlowEvents(out), counter);
          }
          store.setState({
            runStatus: st.status,
            endedAt: Date.now(),
            result: out,
            activeEdges: new Set(),
          });
          if (onRunFinished) onRunFinished(out, st.status);
          return;
        }
      } catch {
        // transient polling hiccup; retry
      }
      await new Promise((r) => setTimeout(r, 450));
    }
  }

  function startDemo() {
    stopTimers();
    abortFlag = false;
    store.resetRun();
    store.setState({ runId: DEMO_RESULT.run_id, runStatus: "running", isDemo: true, startedAt: Date.now() });

    let idx = 0;
    let counter = 0;
    const allSteps = [
      { agent: "Text Input Node", status: "completed", message: "Normalized demo claim text", data: {} },
      ...DEMO_EVENTS,
      ...buildMemoryFlowEvents(DEMO_RESULT),
    ];

    function step() {
      if (abortFlag) return;
      if (idx >= allSteps.length) {
        store.setState({
          runStatus: "completed",
          endedAt: Date.now(),
          result: DEMO_RESULT,
          activeEdges: new Set(),
        });
        if (onRunFinished) onRunFinished(DEMO_RESULT, "completed");
        return;
      }
      counter = appendEventsToStore([allSteps[idx]], counter);
      idx += 1;
      demoTimer = setTimeout(step, 260);
    }
    step();
  }

  async function cancelActive() {
    const { runId, runStatus, isDemo } = store.getState();
    if (runStatus !== "running") return;
    stopTimers();
    if (runId && !isDemo) {
      try {
        await cancelRun(runId);
      } catch {
        // ignore
      }
    }
    store.setState({ runStatus: "cancelled", endedAt: Date.now(), activeEdges: new Set() });
  }

  return { startLive, startDemo, cancelActive, stopTimers };
}
