# FactLens Workflow Map — Modular Architecture

## How to Run
Start the FastAPI server from the repository root:
```bash
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
```
Then open `http://127.0.0.1:8000/workflow.html` (or click **Demo** in the sidebar to run without the backend).

---

## Module Diagram

```text
static/workflow.html (App Shell)
 └── static/workflow/main.js (Bootstrap, Keyboard Shortcuts, Stepper)
      ├── data/
      │    ├── stages.js         # Swimlanes, stage colors, stepper groups, parent/sub-agent map
      │    ├── agents.js         # Verbatim AGENT_INFO + SUB_SYNTH from original workflow.html
      │    ├── edges.js          # Verbatim EDGES + RAG/loop edge classifier
      │    └── demo-script.js    # Scripted end-to-end demo run (events + result)
      ├── layout/
      │    └── layered-layout.js # Automatic left-to-right layered layout (240x84 cards, swimlanes)
      ├── state/
      │    └── store.js          # Single reactive store (getState, setState, subscribe)
      ├── canvas/
      │    ├── viewport.js       # Pan, wheel-zoom-to-cursor, pinch, fitToView, focusNode
      │    ├── node-renderer.js  # Swimlanes + compact cards + collapsible sub-agents
      │    ├── edge-renderer.js  # Cubic bezier + loop arc SVG edges with active pulse
      │    └── minimap.js        # Live scaled minimap with click/drag-to-pan
      ├── runtime/
      │    ├── api.js            # Exact FastAPI contract (/api/verify/start, /events, /status, /cancel, /storage/*)
      │    ├── normalizer.js     # normAgent(), SUB_SYNTH expansion, memory flow events
      │    ├── replay.js         # Reconstructs node/edge state at any timeline index
      │    └── poller.js         # Live run polling loop + scripted Demo Mode runner
      ├── panels/
      │    ├── run-controls.js   # Claim, input kind, simplified cache (Auto/Off/Update), Run/Demo/Cancel/Reset
      │    ├── scoring-panel.js  # Verdict banner + scoring snapshot table
      │    ├── evidence-panel.js # Evidence cards + trust/diversity pills + stance filters
      │    ├── skeptic-panel.js  # Skeptic assessment, retry badge, stage latencies, decision trace
      │    ├── history-panel.js  # SQLite run history + inspect stored run
      │    ├── inspector.js      # Right-hand drawer (inputs, APIs, outputs, rules, latest payload, latency)
      │    ├── timeline-scrubber.js # Bottom scrub-able timeline + step back/forward
      │    └── command-bar.js    # Search/jump modal (/ or Ctrl+K)
      └── styles/
           ├── tokens.css, layout.css, canvas.css, panels.css
```

---

## Event Flow

```text
Backend (/api/runs/{id}/events) or demo-script.js
  │
  ▼
runtime/poller.js
  │  calls runtime/normalizer.js (normAgent + SUB_SYNTH sub-agent synthesis)
  ▼
runtime/replay.js (computes nodeStates, discoveredNodes, discoveredEdges, activeEdges)
  │
  ▼
state/store.js (setState -> notifies all subscribers)
  │
  ├──► canvas/node-renderer.js   (updates 240x84 card status dots, step badges, latencies)
  ├──► canvas/edge-renderer.js   (updates discovered opacity, active animated flow, loop/RAG dashes)
  ├──► canvas/minimap.js         (redraws node dots & viewport rect)
  ├──► canvas/viewport.js        (auto-focuses activeNodeId when Follow Active is enabled)
  └──► panels/*                  (updates Stepper, Verdict, Scoring, Evidence, Skeptic, Inspector, Scrubber)
```

---

## Parity Checklist (`workflow.html` → Modular `static/workflow/`)

| Original Feature | New Module |
|---|---|
| `AGENT_INFO` & `SUB_SYNTH` | `data/agents.js` (verbatim) |
| `EDGES` & RAG/loop edge types | `data/edges.js` (verbatim) |
| `normAgent()` & synthetic sub-agent events | `runtime/normalizer.js` |
| Input types (`text`, `image`, `pdf`) & file upload | `panels/run-controls.js` + `runtime/api.js` |
| Cache modes (simplified to `auto`, `off`, `update`) + Force Live | `panels/run-controls.js` |
| Cancel run (`POST /api/runs/{id}/cancel`) | `runtime/poller.js` + `panels/run-controls.js` |
| Evidence tab + stance filters | `panels/evidence-panel.js` |
| Skeptic, bounded retry loop, latencies, decision trace | `panels/skeptic-panel.js` |
| SQLite run history + inspect stored run | `panels/history-panel.js` |
| Verdict banner & Scoring Snapshot table | `panels/scoring-panel.js` |
| Links to `/backend-live.html` & `/storage-live.html` | `static/workflow.html` topbar |
| Node details (replaced hover cards) | `panels/inspector.js` (right-hand drawer) |
| Step-by-step replay | `panels/timeline-scrubber.js` + `runtime/replay.js` |
