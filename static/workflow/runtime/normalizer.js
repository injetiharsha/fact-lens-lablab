/**
 * Normalizes backend agent names, synthesizes sub-agent events,
 * and computes edge discovery & memory flow events.
 */

import { SUB_SYNTH } from "../data/agents.js";
import { EDGES } from "../data/edges.js";

const AGENT_MAP = {
  "Moderator": "Consensus Moderator Agent",
  "Rebuttal Research Agent": "Web Research Agent",
  "Archive Hunter Agent": "Primary Source Agent",
  "Web Scout Agent": "Web Research Agent",
  "Evidence Auditor Agent": "Source Quality Agent",
};

export function normAgent(id) {
  return AGENT_MAP[id] || id;
}

export function expandEventWithSubAgents(rawEvent, baseStep) {
  const aid = normAgent(rawEvent.agent);
  const ts = rawEvent.ts || Date.now();
  const list = [
    {
      stepLabel: String(baseStep).padStart(2, "0"),
      agent: aid,
      rawAgent: rawEvent.agent,
      status: rawEvent.status,
      message: rawEvent.message,
      data: rawEvent.data || {},
      ts,
      synthetic: false,
    },
  ];

  const subs = SUB_SYNTH[aid] || [];
  subs.forEach((sid, idx) => {
    list.push({
      stepLabel: `${String(baseStep).padStart(2, "0")}.${idx + 1}`,
      agent: sid,
      rawAgent: sid,
      status: rawEvent.status,
      message: `Triggered by ${aid}`,
      data: { synthetic: true },
      ts,
      synthetic: true,
    });
  });

  return list;
}

export function buildMemoryFlowEvents(result) {
  const events = [];
  const cacheDecision = result?.cache?.decision || result?.cache?.mode || "off";
  events.push({ agent: "Cache Policy Node", status: "completed", message: `Cache decision: ${cacheDecision}`, data: result?.cache || {} });
  if (Array.isArray(result?.similar_claims) && result.similar_claims.length) {
    events.push({ agent: "Similar Claims Node", status: "completed", message: `Found ${result.similar_claims.length} similar claims`, data: {} });
  }
  events.push({ agent: "Run Store Node", status: "completed", message: "Run & evidence persisted to SQLite", data: {} });
  if (Array.isArray(result?.change_log) && result.change_log.length) {
    events.push({ agent: "Change Log Node", status: "completed", message: `Recorded ${result.change_log.length} drift entries`, data: {} });
  }
  events.push({ agent: "Trust Stats Node", status: "completed", message: "Updated domain trust statistics", data: {} });
  return events;
}

export function findConnectingEdges(fromNode, toNode) {
  const direct = `${fromNode}=>${toNode}`;
  if (EDGES.some(([f, t]) => `${f}=>${t}` === direct)) return [direct];
  // Also light up incoming edges to toNode from any already-discovered node
  return EDGES.filter(([, t]) => t === toNode).map(([f, t]) => `${f}=>${t}`);
}
