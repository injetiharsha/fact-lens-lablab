/**
 * Backend API client preserving the exact FastAPI contract.
 */

export async function startVerifyRun({ text, inputType, cacheMode, forceRecheck, file }) {
  const body = new FormData();
  body.append("text", text);
  body.append("input_type", inputType);
  body.append("cache_mode", cacheMode);
  body.append("force_live_recheck", forceRecheck ? "1" : "0");
  if (file) body.append("file", file);

  const res = await fetch("/api/verify/start", { method: "POST", body });
  if (!res.ok) throw new Error(`Start failed (${res.status})`);
  return res.json();
}

export async function runVerifySync({ text, inputType, cacheMode, forceRecheck, file }) {
  const body = new FormData();
  body.append("text", text);
  body.append("input_type", inputType);
  body.append("cache_mode", cacheMode);
  body.append("force_live_recheck", forceRecheck ? "1" : "0");
  if (file) body.append("file", file);

  const res = await fetch("/api/verify", { method: "POST", body });
  if (!res.ok) throw new Error(`Verify failed (${res.status})`);
  return res.json();
}

export async function fetchRunEvents(runId) {
  const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/events`);
  if (!res.ok) throw new Error(`Events failed (${res.status})`);
  return res.json();
}

export async function fetchRunStatus(runId) {
  const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/status`);
  if (!res.ok) throw new Error(`Status failed (${res.status})`);
  return res.json();
}

export async function cancelRun(runId) {
  const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/cancel`, { method: "POST" });
  if (!res.ok) throw new Error(`Cancel failed (${res.status})`);
  return res.json();
}

export async function fetchStoredRuns(limit = 25) {
  const res = await fetch(`/api/storage/runs?limit=${limit}`);
  if (!res.ok) throw new Error(`Storage runs failed (${res.status})`);
  return res.json();
}

export async function fetchStoredRunDetail(runId) {
  const res = await fetch(`/api/storage/run/${encodeURIComponent(runId)}`);
  if (!res.ok) throw new Error(`Storage detail failed (${res.status})`);
  return res.json();
}
