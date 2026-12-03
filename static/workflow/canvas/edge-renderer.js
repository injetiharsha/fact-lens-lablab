/**
 * Hybrid edge router:
 * - Straight lines for aligned same-row horizontal flows
 * - Crisp rounded orthogonal L-paths for parent->sub-agent trees & vertical RAG taps
 * - Smooth cubic beziers for fan-out / fan-in connections
 * - Dedicated top gutter for the Moderator -> Web Research retry loop
 */

import { classifyEdgeKind } from "../data/edges.js";

function computeEdgePath(src, dst, kind) {
  // 1. Retry loop: clean overhead arc above the main swimlane
  if (kind === "loop") {
    const sx = src.x + src.w * 0.5;
    const sy = src.y;
    const dx = dst.x + dst.w * 0.5;
    const dy = dst.y;
    const topY = Math.min(sy, dy) - 72;
    return `M ${sx} ${sy} L ${sx} ${topY + 14} Q ${sx} ${topY} ${sx - 14} ${topY} L ${dx + 14} ${topY} Q ${dx} ${topY} ${dx} ${topY + 14} L ${dx} ${dy}`;
  }

  // 2. Parent -> Sub-agent stacked below: clean orthogonal tree branch on left edge
  if (dst.isSub && dst.parentId === src.id) {
    const trunkX = src.x + 12;
    const sy = src.y + src.h;
    const dy = dst.y + dst.h / 2;
    const r = 8;
    return `M ${trunkX} ${sy} L ${trunkX} ${dy - r} Q ${trunkX} ${dy} ${trunkX + r} ${dy} L ${dst.x} ${dy}`;
  }

  // 3. Vertical / inter-lane orthogonal taps (System -> Cache Policy, Similar Claims -> Domain Router, Moderator -> Run Store, Run Store -> Similar Claims)
  const isCrossLane = src.stage !== dst.stage && (src.stage === "memory" || dst.stage === "memory");
  if (isCrossLane) {
    const sx = src.x + src.w * 0.5;
    const dx = dst.x + dst.w * 0.5;
    if (src.stage !== "memory" && dst.stage === "memory") {
      // Top-to-bottom into Memory lane
      const sy = src.y + src.h;
      const dy = dst.y;
      if (Math.abs(sx - dx) < 8) return `M ${sx} ${sy} L ${dx} ${dy}`;
      const midY = (sy + dy) / 2;
      return `M ${sx} ${sy} L ${sx} ${midY} L ${dx} ${midY} L ${dx} ${dy}`;
    }
    if (src.stage === "memory" && dst.stage !== "memory") {
      // Bottom-to-top from Memory lane
      const sy = src.y;
      const dy = dst.y + dst.h;
      if (Math.abs(sx - dx) < 8) return `M ${sx} ${sy} L ${dx} ${dy}`;
      const midY = (sy + dy) / 2;
      return `M ${sx} ${sy} L ${sx} ${midY} L ${dx} ${midY} L ${dx} ${dy}`;
    }
    // Backward inside memory lane (Run Store -> Similar Claims)
    if (dx < sx) {
      const sy = src.y + src.h;
      const dy = dst.y + dst.h;
      const botY = Math.max(sy, dy) + 32;
      return `M ${sx} ${sy} L ${sx} ${botY} L ${dx} ${botY} L ${dx} ${dy}`;
    }
  }

  // 4. Standard left-to-right flow
  const sx = src.x + src.w;
  const sy = src.y + src.h / 2;
  const dx = dst.x;
  const dy = dst.y + dst.h / 2;

  // Straight line when aligned on the same row
  if (Math.abs(sy - dy) < 3) {
    return `M ${sx} ${sy} L ${dx} ${dy}`;
  }

  // Smooth cubic bezier for fan-out / fan-in
  const span = Math.max(48, (dx - sx) * 0.48);
  return `M ${sx} ${sy} C ${sx + span} ${sy}, ${dx - span} ${dy}, ${dx} ${dy}`;
}

export function createEdgeRenderer({ svgEl }) {
  const pathByKey = new Map();

  function renderStructure(layout) {
    svgEl.setAttribute("viewBox", `0 0 ${layout.worldW} ${layout.worldH}`);
    svgEl.setAttribute("width", String(layout.worldW));
    svgEl.setAttribute("height", String(layout.worldH));
    svgEl.innerHTML = `
      <defs>
        <marker id="wf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="context-stroke"></path>
        </marker>
      </defs>
    `;
    pathByKey.clear();

    for (const edge of layout.edges) {
      const src = layout.nodes.get(edge.from);
      const dst = layout.nodes.get(edge.to);
      if (!src || !dst) continue;

      const kindClass = classifyEdgeKind(edge.from, edge.to, edge.kind);
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", computeEdgePath(src, dst, edge.kind));
      path.setAttribute("marker-end", "url(#wf-arrow)");
      path.classList.add("edge", `kind-${kindClass}`);
      if (src.isSub || dst.isSub) path.classList.add("kind-sub");
      path.dataset.edgeKey = edge.key;

      svgEl.appendChild(path);
      pathByKey.set(edge.key, path);
    }
  }

  function updateStates(state) {
    for (const [key, path] of pathByKey.entries()) {
      const discovered = state.fullPipeline || state.discoveredEdges.has(key);
      const active = state.activeEdges.has(key);
      path.classList.toggle("discovered", discovered);
      path.classList.toggle("active", active);
    }
  }

  return { renderStructure, updateStates };
}
