/**
 * Single reactive state store for FactLens Workflow Map.
 * No global mutable variables; UI modules subscribe via store.subscribe().
 */

function createInitialState() {
  return {
    runId: "",
    runStatus: "idle", // idle | running | completed | failed | cancelled
    isDemo: false,
    startedAt: 0,
    endedAt: 0,
    selectedNodeId: "Intake Agent",
    sidebarOpen: true,
    inspectorOpen: true,
    activeNodeId: "",
    followActive: true,
    fullPipeline: false,
    expandedParents: new Set(["Web Research Agent", "Primary Source Agent", "Data Extractor Agent", "Source Quality Agent"]),
    events: [],          // [{ index, agent, rawAgent, status, message, data, ts, synthetic }]
    scrubIndex: -1,      // -1 means live / latest
    nodeStates: {},      // { [nodeId]: { status, message, data, stepMarks:[], startedAt, durationMs } }
    discoveredNodes: new Set(["System"]),
    discoveredEdges: new Set(),
    activeEdges: new Set(),
    result: null,        // final run result payload
    activeTab: "live",   // live | evidence | skeptic | history
    evidenceFilter: "all",
    historyRuns: [],
    selectedHistoryId: "",
  };
}

export function createStore() {
  let state = createInitialState();
  const listeners = new Set();

  function getState() {
    return state;
  }

  function setState(updater) {
    const patch = typeof updater === "function" ? updater(state) : updater;
    if (!patch || typeof patch !== "object") return;
    state = { ...state, ...patch };
    for (const fn of listeners) {
      try {
        fn(state);
      } catch (err) {
        console.error("Store listener error:", err);
      }
    }
  }

  function resetRun() {
    setState((prev) => ({
      runId: "",
      runStatus: "idle",
      isDemo: false,
      startedAt: 0,
      endedAt: 0,
      activeNodeId: "",
      events: [],
      scrubIndex: -1,
      nodeStates: {},
      discoveredNodes: new Set(["System"]),
      discoveredEdges: new Set(),
      activeEdges: new Set(),
      result: null,
      selectedNodeId: prev.selectedNodeId || "Intake Agent",
    }));
  }

  function toggleParentExpand(parentId) {
    setState((prev) => {
      const next = new Set(prev.expandedParents);
      if (next.has(parentId)) next.delete(parentId);
      else next.add(parentId);
      return { expandedParents: next };
    });
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { getState, setState, resetRun, toggleParentExpand, subscribe };
}
