/**
 * Verbatim EDGES extracted from workflow.html + RAG/loop metadata.
 * Pure data module (no DOM access, no hard-coded coordinates).
 */

export const EDGES = [
  ["System", "Text Input Node"],
  ["System", "Image OCR Node"],
  ["System", "PDF Extract Node"],
  ["Text Input Node", "Intake Agent"],
  ["Image OCR Node", "Intake Agent"],
  ["PDF Extract Node", "Intake Agent"],
  ["Intake Agent", "Domain Router Agent"],
  ["Domain Router Agent", "Web Research Agent"],
  ["Domain Router Agent", "Primary Source Agent"],
  ["Domain Router Agent", "Data Extractor Agent"],
  ["Web Research Agent", "Query Planner"],
  ["Primary Source Agent", "API Retriever"],
  ["Data Extractor Agent", "Scrape Retriever"],
  ["Query Planner", "Tri Consistency Agent"],
  ["API Retriever", "Tri Consistency Agent"],
  ["Scrape Retriever", "Tri Consistency Agent"],
  ["Query Planner", "Evidence Aggregator Agent"],
  ["API Retriever", "Evidence Aggregator Agent"],
  ["Scrape Retriever", "Evidence Aggregator Agent"],
  ["Web Research Agent", "Evidence Aggregator Agent"],
  ["Primary Source Agent", "Evidence Aggregator Agent"],
  ["Data Extractor Agent", "Evidence Aggregator Agent"],
  ["Tri Consistency Agent", "Evidence Aggregator Agent"],
  ["Evidence Aggregator Agent", "Source Quality Agent"],
  ["Tri Consistency Agent", "Source Quality Agent"],
  ["Source Quality Agent", "Relevance Scorer"],
  ["Source Quality Agent", "Temporal Scorer"],
  ["Source Quality Agent", "Diversity Filter"],
  ["Relevance Scorer", "Source Quality Agent"],
  ["Temporal Scorer", "Source Quality Agent"],
  ["Diversity Filter", "Source Quality Agent"],
  ["Evidence Aggregator Agent", "Stat Comparator Agent"],
  ["Evidence Aggregator Agent", "Skeptic Agent"],
  ["Source Quality Agent", "Consensus Moderator Agent"],
  ["Stat Comparator Agent", "Consensus Moderator Agent"],
  ["Skeptic Agent", "Consensus Moderator Agent"],
  ["System", "Cache Policy Node"],
  ["Cache Policy Node", "Similar Claims Node"],
  ["Similar Claims Node", "Domain Router Agent"],
  ["Similar Claims Node", "Web Research Agent"],
  ["Similar Claims Node", "Primary Source Agent"],
  ["Similar Claims Node", "Data Extractor Agent"],
  ["Consensus Moderator Agent", "Run Store Node"],
  ["Run Store Node", "Similar Claims Node"],
  ["Run Store Node", "Change Log Node"],
  ["Run Store Node", "Trust Stats Node"],
  ["Consensus Moderator Agent", "Web Research Agent", "loop"],
];

export const RAG_NODES = new Set([
  "Cache Policy Node",
  "Similar Claims Node",
  "Run Store Node",
  "Change Log Node",
  "Trust Stats Node",
]);

export function classifyEdgeKind(from, to, kind) {
  if (kind === "loop") return "loop";
  if (from === "System" && to === "Cache Policy Node") return "rag-cache";
  if (from === "Cache Policy Node" && to === "Similar Claims Node") return "rag-cache";
  if (from === "Similar Claims Node") return "rag-similar";
  if (from === "Consensus Moderator Agent" && to === "Run Store Node") return "rag-store";
  if (from === "Run Store Node" && to === "Similar Claims Node") return "rag-store";
  if (from === "Run Store Node" && to === "Change Log Node") return "rag-change";
  if (from === "Run Store Node" && to === "Trust Stats Node") return "rag-trust";
  return "flow";
}
