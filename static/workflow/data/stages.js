/**
 * Stage & swimlane definitions, color tokens, and node-to-stage mapping.
 * Pure data module (no DOM access).
 */

export const STAGE_DEFS = [
  { id: "input", label: "Input & Intake", order: 0, accent: "#6ea8ff", bg: "rgba(110, 168, 255, 0.04)" },
  { id: "retrieval", label: "Parallel Retrieval", order: 1, accent: "#68d9b3", bg: "rgba(104, 217, 179, 0.04)" },
  { id: "reasoning", label: "Reasoning & Audit", order: 2, accent: "#f2c66d", bg: "rgba(242, 198, 109, 0.04)" },
  { id: "decision", label: "Consensus Decision", order: 3, accent: "#d2a8ff", bg: "rgba(210, 168, 255, 0.04)" },
  { id: "memory", label: "Memory & RAG", order: 4, accent: "#48e6ff", bg: "rgba(72, 230, 255, 0.04)" },
];

export const NODE_STAGE = {
  "System": "input",
  "Text Input Node": "input",
  "Image OCR Node": "input",
  "PDF Extract Node": "input",
  "Intake Agent": "input",
  "Domain Router Agent": "input",
  "Web Research Agent": "retrieval",
  "Primary Source Agent": "retrieval",
  "Data Extractor Agent": "retrieval",
  "Query Planner": "retrieval",
  "API Retriever": "retrieval",
  "Scrape Retriever": "retrieval",
  "Tri Consistency Agent": "retrieval",
  "Evidence Aggregator Agent": "retrieval",
  "Skeptic Agent": "reasoning",
  "Source Quality Agent": "reasoning",
  "Relevance Scorer": "reasoning",
  "Temporal Scorer": "reasoning",
  "Diversity Filter": "reasoning",
  "Stat Comparator Agent": "reasoning",
  "Consensus Moderator Agent": "decision",
  "Cache Policy Node": "memory",
  "Similar Claims Node": "memory",
  "Run Store Node": "memory",
  "Change Log Node": "memory",
  "Trust Stats Node": "memory",
};

export const SUB_PARENT = {
  "Query Planner": "Web Research Agent",
  "API Retriever": "Primary Source Agent",
  "Scrape Retriever": "Data Extractor Agent",
  "Relevance Scorer": "Source Quality Agent",
  "Temporal Scorer": "Source Quality Agent",
  "Diversity Filter": "Source Quality Agent",
};

export const STEPPER_GROUPS = [
  { key: "intake", label: "Intake", nodeId: "Intake Agent", agents: ["Intake Agent"] },
  { key: "router", label: "Router", nodeId: "Domain Router Agent", agents: ["Domain Router Agent"] },
  {
    key: "retrieval",
    label: "Retrieval",
    nodeId: "Web Research Agent",
    agents: [
      "Web Research Agent",
      "Primary Source Agent",
      "Data Extractor Agent",
      "Tri Consistency Agent",
      "Evidence Aggregator Agent",
    ],
  },
  {
    key: "skeptic",
    label: "Skeptic",
    nodeId: "Skeptic Agent",
    agents: ["Skeptic Agent", "Source Quality Agent", "Stat Comparator Agent"],
  },
  { key: "moderator", label: "Moderator", nodeId: "Consensus Moderator Agent", agents: ["Consensus Moderator Agent"] },
];
