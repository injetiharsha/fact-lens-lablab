/**
 * Reconstructs canvas nodeStates, discoveredNodes, and edges at any timeline index
 * so the bottom scrubber and live runner track per-node start & elapsed times accurately.
 */

import { EDGES } from "../data/edges.js";

export function replayEventsAt(events, upToIndex) {
  const limit = upToIndex < 0 ? events.length - 1 : Math.min(upToIndex, events.length - 1);
  const nodeStates = {};
  const discoveredNodes = new Set(["System"]);
  const discoveredEdges = new Set();
  let activeEdges = new Set();
  let activeNodeId = "";
  let prevAgent = "";
  let lastEventTs = events[0]?.ts || Date.now();

  for (let i = 0; i <= limit; i++) {
    const ev = events[i];
    if (!ev) continue;
    const aid = ev.agent;
    const evTs = ev.ts || Date.now();
    discoveredNodes.add(aid);

    const prev = nodeStates[aid] || { stepMarks: [], startedAt: 0, durationMs: 0 };
    const stLower = String(ev.status || "").toLowerCase();
    let startedAt = prev.startedAt;
    let durationMs = prev.durationMs;

    if (stLower === "started" || stLower === "running") {
      if (!startedAt) startedAt = evTs;
    } else if (stLower === "completed" || stLower === "failed" || stLower === "cancelled" || stLower === "retry") {
      if (startedAt) {
        durationMs = Math.max(50, evTs - startedAt);
      } else {
        // Stage emitted only a completion event; estimate from previous event timestamp
        durationMs = Math.max(50, evTs - lastEventTs);
        startedAt = evTs - durationMs;
      }
    }

    const marks = prev.stepMarks.includes(ev.stepLabel) ? prev.stepMarks : [...prev.stepMarks, ev.stepLabel];
    nodeStates[aid] = {
      status: ev.status,
      message: ev.message,
      data: ev.data || {},
      stepMarks: marks,
      startedAt,
      durationMs,
    };

    activeEdges = new Set();
    if (prevAgent && prevAgent !== aid) {
      const directKey = `${prevAgent}=>${aid}`;
      if (EDGES.some(([f, t]) => `${f}=>${t}` === directKey)) {
        discoveredEdges.add(directKey);
        activeEdges.add(directKey);
      }
    }
    for (const [f, t] of EDGES) {
      if (t === aid && discoveredNodes.has(f)) {
        const k = `${f}=>${t}`;
        discoveredEdges.add(k);
        activeEdges.add(k);
      }
    }

    activeNodeId = aid;
    if (!ev.synthetic) {
      prevAgent = aid;
      lastEventTs = evTs;
    }
  }

  if (limit === events.length - 1 && events[limit]?.agent === "System" && events[limit]?.status === "completed") {
    activeEdges = new Set();
  }

  return { nodeStates, discoveredNodes, discoveredEdges, activeEdges, activeNodeId };
}
