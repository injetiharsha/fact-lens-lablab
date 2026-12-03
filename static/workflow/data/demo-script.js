/**
 * Scripted demo run so the Workflow Map can be tested end-to-end without the backend.
 * Pure data module (no DOM access).
 */

export const DEMO_CLAIM = "India is the 4th largest economy in 2026";

export const DEMO_EVENTS = [
  { agent: "System", status: "started", message: "FactLens Crew run started (Demo Mode)", data: { demo: true } },
  { agent: "Intake Agent", status: "running", message: "Extracting checkable claim from input", data: {} },
  { agent: "Intake Agent", status: "completed", message: "Claim checkable=True (macroeconomics)", data: { claim: DEMO_CLAIM } },
  { agent: "Domain Router Agent", status: "running", message: "Selecting retrieval domain & budget", data: {} },
  { agent: "Domain Router Agent", status: "completed", message: "Routed to macroeconomics / statistical", data: { domain: "economics" } },
  { agent: "Web Research Agent", status: "running", message: "Running 5-query web retrieval pack", data: {} },
  { agent: "Primary Source Agent", status: "running", message: "Querying IMF & World Bank archives", data: {} },
  { agent: "Data Extractor Agent", status: "running", message: "Extracting structured GDP rank series", data: {} },
  { agent: "Web Research Agent", status: "completed", message: "Collected 5 web evidence items", data: { count: 5 } },
  { agent: "Primary Source Agent", status: "completed", message: "Collected 3 institutional records", data: { count: 3 } },
  { agent: "Data Extractor Agent", status: "completed", message: "Normalized 2 API/scrape tables", data: { count: 2 } },
  { agent: "Tri Consistency Agent", status: "completed", message: "Cross-channel overlap score 0.84", data: { consistency: 0.84 } },
  { agent: "Evidence Aggregator Agent", status: "completed", message: "Merged & MMR-reranked 8 canonical sources", data: { pool: 8 } },
  { agent: "Skeptic Agent", status: "running", message: "Auditing nominal vs PPP GDP definitions", data: {} },
  { agent: "Skeptic Agent", status: "completed", message: "Flagged IMF nominal projection vs 2025 actuals", data: { objections: 1 } },
  { agent: "Source Quality Agent", status: "completed", message: "Audited 6 high-trust items (avg cred 88)", data: { avg_cred: 88 } },
  { agent: "Stat Comparator Agent", status: "completed", message: "Nominal GDP rank = 4th in 2026 IMF WEO", data: { rank: 4 } },
  { agent: "Moderator", status: "retry", message: "One rebuttal loop triggered to verify 2026 IMF WEO revision", data: { reason: "Verify nominal vs PPP" } },
  { agent: "Web Research Agent", status: "completed", message: "Rebuttal pass confirmed IMF WEO Apr 2026", data: { count: 2 } },
  { agent: "Consensus Moderator Agent", status: "completed", message: "Verdict=supported (87% confidence)", data: { verdict: "supported", confidence: 87 } },
  { agent: "System", status: "completed", message: "Demo run completed", data: { demo: true } },
];

export const DEMO_RESULT = {
  run_id: "demo-run-2026",
  verdict: "supported",
  confidence: 87,
  stance_score: 0.74,
  stance_reliability: "high_consensus",
  confidence_band: "high",
  final_explanation: "IMF World Economic Outlook projections place India as the 4th largest economy by nominal GDP in 2026, overtaking Japan.",
  the_turn: "Skeptic flagged nominal vs. PPP distinction; rebuttal pass confirmed the claim matches nominal GDP rankings.",
  disagreements: ["PPP GDP ranking differs from nominal GDP ranking (India ranks 3rd by PPP)."],
  state: { retry_count: 1 },
  stage_metrics: { intake: 0.42, router: 0.31, retrieval: 1.85, skeptic: 0.94, moderator: 0.78 },
  evidence_rejections: { low_relevance: 1, low_weight: 1, duplicate: 2 },
  agent_reports: [
    {
      agent: "Skeptic Agent",
      confidence: 76,
      summary: "Challenged whether the claim refers to nominal USD GDP or PPP-adjusted GDP.",
      findings: [
        "By PPP, India is already the 3rd largest economy.",
        "IMF WEO nominal GDP projections put India at #4 in 2026.",
      ],
    },
  ],
  decision_trace: [
    { agent_name: "Intake Agent", action_taken: "extract_claim", rationale: "Isolated checkable macroeconomic rank claim.", tool_used: "Gemini 3 Flash" },
    { agent_name: "Evidence Aggregator Agent", action_taken: "mmr_rerank", rationale: "Balanced institutional + web sources with domain diversity.", tool_used: "Local MMR" },
    { agent_name: "Skeptic Agent", action_taken: "challenge_definition", rationale: "Requested nominal vs PPP clarification.", tool_used: "Kaggle Proxy (Claude Sonnet 5)" },
    { agent_name: "Consensus Moderator Agent", action_taken: "rebuttal_and_verdict", rationale: "Confirmed nominal GDP #4 after bounded retry.", tool_used: "Gemini 3 Flash" },
  ],
  sources: [
    {
      title: "IMF World Economic Outlook — Nominal GDP Projections",
      url: "https://www.imf.org/en/Publications/WEO",
      snippet: "India's nominal GDP is projected to surpass Japan's in 2026, making it the world's fourth-largest economy.",
      source_type: "trusted",
      channel: "primary_source",
      stance_hint: "supporting",
      credibility: 95,
    },
    {
      title: "World Bank — GDP (Current US$) Country Profiles",
      url: "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
      snippet: "Historical and current nominal GDP series showing India's rapid convergence toward #4.",
      source_type: "reference",
      channel: "api_data",
      stance_hint: "supporting",
      credibility: 93,
    },
    {
      title: "Reuters — India set to become fourth-largest economy",
      url: "https://www.reuters.com/world/india/economy-rank-2026",
      snippet: "Economists cite IMF projections placing India behind only the US, China, and Germany in 2026.",
      source_type: "trusted",
      channel: "web_search",
      stance_hint: "supporting",
      credibility: 88,
    },
    {
      title: "IMF DataMapper — GDP, PPP (Current International $)",
      url: "https://www.imf.org/external/datamapper/PPPGDP",
      snippet: "On a purchasing-power-parity basis, India already ranks 3rd globally.",
      source_type: "reference",
      channel: "primary_source",
      stance_hint: "contradicting",
      credibility: 92,
    },
    {
      title: "OECD Economic Outlook Summary",
      url: "https://www.oecd.org/economic-outlook/",
      snippet: "Real GDP growth projections for major G20 economies through 2026.",
      source_type: "trusted",
      channel: "web_scrape",
      stance_hint: "neutral",
      credibility: 86,
    },
  ],
};
