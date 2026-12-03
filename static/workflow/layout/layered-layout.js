/**
 * Automatic left-to-right layered layout with sub-agents stacked cleanly
 * below their parent main agents, plus an aligned Memory/RAG swimlane.
 */

import { AGENT_INFO, SUB_SYNTH } from "../data/agents.js";
import { EDGES } from "../data/edges.js";
import { NODE_STAGE, STAGE_DEFS, SUB_PARENT } from "../data/stages.js";

export const CARD_W = 240;
export const CARD_H = 84;
export const SUB_W = 216;
export const SUB_H = 54;

const COL_GAP = 110;
const ROW_GAP = 42;
const SUB_GAP = 14;
const SUB_INDENT = 24;
const LANE_PAD_X = 40;
const LANE_PAD_Y = 58;
const LANE_GAP = 54;

// Logical column rank for top-level agents (sub-agents live directly under their parent)
const MAIN_RANK = {
  "System": 0,
  "Text Input Node": 1,
  "Image OCR Node": 1,
  "PDF Extract Node": 1,
  "Intake Agent": 2,
  "Domain Router Agent": 3,
  "Web Research Agent": 4,
  "Primary Source Agent": 4,
  "Data Extractor Agent": 4,
  "Tri Consistency Agent": 5,
  "Evidence Aggregator Agent": 6,
  "Skeptic Agent": 7,
  "Source Quality Agent": 7,
  "Stat Comparator Agent": 7,
  "Consensus Moderator Agent": 8,
  // Memory / RAG lane aligned beneath corresponding pipeline columns
  "Cache Policy Node": 0,
  "Similar Claims Node": 3,
  "Run Store Node": 6,
  "Change Log Node": 7,
  "Trust Stats Node": 7,
};

export function computeLayout({ expandedParents = new Set(), showSubAgents = true } = {}) {
  const mainStages = STAGE_DEFS.filter((s) => s.id !== "memory");
  const memoryStage = STAGE_DEFS.find((s) => s.id === "memory");

  const mainCols = new Map();
  const memCols = new Map();

  for (const id of Object.keys(AGENT_INFO)) {
    if (SUB_PARENT[id]) continue; // placed directly below parent
    const stage = NODE_STAGE[id] || "input";
    const rank = MAIN_RANK[id] ?? 0;
    const bucket = stage === "memory" ? memCols : mainCols;
    if (!bucket.has(rank)) bucket.set(rank, []);
    bucket.get(rank).push(id);
  }

  // Compute height of each main node block (parent + expanded children stacked below)
  function blockHeight(id) {
    const children = showSubAgents && expandedParents.has(id) ? (SUB_SYNTH[id] || []) : [];
    if (!children.length) return CARD_H;
    return CARD_H + children.length * (SUB_H + SUB_GAP);
  }

  let maxColHeight = CARD_H;
  for (const list of mainCols.values()) {
    const h = list.reduce((acc, id) => acc + blockHeight(id), 0) + (list.length - 1) * ROW_GAP;
    maxColHeight = Math.max(maxColHeight, h);
  }
  const mainBandH = LANE_PAD_Y + maxColHeight + 28;

  // Map rank -> X coordinate
  const rankX = new Map();
  let curX = LANE_PAD_X;
  for (let r = 0; r <= 8; r++) {
    rankX.set(r, curX);
    curX += CARD_W + COL_GAP;
  }

  const nodes = new Map();
  for (const [r, list] of mainCols.entries()) {
    const colH = list.reduce((acc, id) => acc + blockHeight(id), 0) + (list.length - 1) * ROW_GAP;
    let y = LANE_PAD_Y + Math.max(0, (mainBandH - LANE_PAD_Y - colH) / 2);
    const x = rankX.get(r);

    for (const id of list) {
      nodes.set(id, {
        id,
        stage: NODE_STAGE[id] || "input",
        isSub: false,
        parentId: null,
        hasChildren: Boolean(SUB_SYNTH[id]?.length),
        x,
        y,
        w: CARD_W,
        h: CARD_H,
      });

      const children = showSubAgents && expandedParents.has(id) ? (SUB_SYNTH[id] || []) : [];
      let subY = y + CARD_H + SUB_GAP;
      for (const cid of children) {
        nodes.set(cid, {
          id: cid,
          stage: NODE_STAGE[cid] || NODE_STAGE[id] || "retrieval",
          isSub: true,
          parentId: id,
          hasChildren: false,
          x: x + SUB_INDENT,
          y: subY,
          w: SUB_W,
          h: SUB_H,
        });
        subY += SUB_H + SUB_GAP;
      }

      y += blockHeight(id) + ROW_GAP;
    }
  }

  // Place Memory / RAG swimlane cleanly below the main pipeline
  const memTopY = mainBandH + LANE_GAP;
  let maxMemRows = 1;
  for (const list of memCols.values()) maxMemRows = Math.max(maxMemRows, list.length);
  const memBandH = LANE_PAD_Y + maxMemRows * (CARD_H + ROW_GAP) + 12;

  for (const [r, list] of memCols.entries()) {
    const totalH = list.length * CARD_H + (list.length - 1) * ROW_GAP;
    let y = memTopY + LANE_PAD_Y + Math.max(0, (memBandH - LANE_PAD_Y - totalH) / 2);
    const x = rankX.get(r) ?? LANE_PAD_X;
    for (const id of list) {
      nodes.set(id, {
        id,
        stage: "memory",
        isSub: false,
        parentId: null,
        hasChildren: false,
        x,
        y,
        w: CARD_W,
        h: CARD_H,
      });
      y += CARD_H + ROW_GAP;
    }
  }

  // Swimlane bounding boxes
  const lanes = [];
  for (const st of mainStages) {
    const stNodes = [...nodes.values()].filter((n) => n.stage === st.id);
    if (!stNodes.length) continue;
    const minX = Math.min(...stNodes.map((n) => n.x)) - 18;
    const maxX = Math.max(...stNodes.map((n) => n.x + n.w)) + 18;
    lanes.push({ ...st, x: minX, y: 16, w: maxX - minX, h: mainBandH - 16 });
  }
  if (memoryStage) {
    const memNodes = [...nodes.values()].filter((n) => n.stage === "memory");
    if (memNodes.length) {
      const minX = Math.min(...memNodes.map((n) => n.x)) - 18;
      const maxX = Math.max(...memNodes.map((n) => n.x + n.w)) + 18;
      lanes.push({ ...memoryStage, x: minX, y: memTopY, w: maxX - minX, h: memBandH });
    }
  }

  const worldW = Math.max(1800, ...[...nodes.values()].map((n) => n.x + n.w + 60));
  const worldH = memTopY + memBandH + 48;

  // Deduplicate & keep clean non-redundant edges for visual clarity
  const visibleEdges = [];
  const seenEdge = new Set();
  for (const [rawFrom, rawTo, kind] of EDGES) {
    // Route sub-agent outputs through their parent main agent so edges don't tangle
    const from = SUB_PARENT[rawFrom] ? SUB_PARENT[rawFrom] : rawFrom;
    const to = nodes.has(rawTo) ? rawTo : (SUB_PARENT[rawTo] || rawTo);
    if (from === to || !nodes.has(from) || !nodes.has(to)) continue;

    // Skip sub->parent return wires (parent already sits above sub-agent)
    if (SUB_PARENT[rawFrom] === rawTo) continue;
    // Skip direct Retrieval Trio -> Aggregator & Tri Consistency -> Source Quality bypasses
    // that would cut straight through intermediate column nodes
    if (
      ["Web Research Agent", "Primary Source Agent", "Data Extractor Agent"].includes(from) &&
      to === "Evidence Aggregator Agent"
    ) {
      continue;
    }
    if (from === "Tri Consistency Agent" && to === "Source Quality Agent") continue;
    // Consolidate Similar Claims -> Retrieval to a single clean bus into Domain Router
    if (rawFrom === "Similar Claims Node" && rawTo !== "Domain Router Agent") continue;

    const key = `${from}=>${to}`;
    if (seenEdge.has(key)) continue;
    seenEdge.add(key);
    visibleEdges.push({ from, to, kind: kind || "flow", key });
  }

  return { nodes, lanes, edges: visibleEdges, worldW, worldH };
}
