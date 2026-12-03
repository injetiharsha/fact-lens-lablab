/**
 * Command bar / quick node search (`/` or `Ctrl+K`) to jump to any node.
 */

import { AGENT_INFO } from "../data/agents.js";

export function initCommandBar({ onJumpToNode }) {
  const modal = document.getElementById("commandModal");
  const input = document.getElementById("commandInput");
  const resultsEl = document.getElementById("commandResults");
  const triggerBtn = document.getElementById("commandTriggerBtn");

  const allNodes = Object.entries(AGENT_INFO).map(([id, info]) => ({
    id,
    displayName: info.display_name || id,
    role: info.role || "",
  }));

  let filtered = allNodes;
  let cursor = 0;

  function open() {
    modal.classList.remove("hidden");
    input.value = "";
    filter("");
    input.focus();
  }

  function close() {
    modal.classList.add("hidden");
  }

  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function filter(q) {
    const query = q.trim().toLowerCase();
    filtered = allNodes.filter(
      (n) =>
        !query ||
        n.id.toLowerCase().includes(query) ||
        n.displayName.toLowerCase().includes(query) ||
        n.role.toLowerCase().includes(query)
    );
    cursor = 0;
    renderList();
  }

  function renderList() {
    if (!filtered.length) {
      resultsEl.innerHTML = `<div class="muted" style="padding:10px;">No matching nodes.</div>`;
      return;
    }
    resultsEl.innerHTML = filtered
      .slice(0, 10)
      .map(
        (n, i) => `
        <button type="button" class="cmd-item ${i === cursor ? "active" : ""}" data-node-id="${esc(n.id)}">
          <strong>${esc(n.id)}</strong>
          <span>${esc(n.role)}</span>
        </button>`
      )
      .join("");
    resultsEl.querySelectorAll(".cmd-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        onJumpToNode(btn.dataset.nodeId);
        close();
      });
    });
  }

  triggerBtn.addEventListener("click", open);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  input.addEventListener("input", () => filter(input.value));
  input.addEventListener("keydown", (e) => {
    const visibleCount = Math.min(10, filtered.length);
    if (e.key === "ArrowDown" && visibleCount) {
      e.preventDefault();
      cursor = (cursor + 1) % visibleCount;
      renderList();
    } else if (e.key === "ArrowUp" && visibleCount) {
      e.preventDefault();
      cursor = (cursor - 1 + visibleCount) % visibleCount;
      renderList();
    } else if (e.key === "Enter" && filtered[cursor]) {
      e.preventDefault();
      onJumpToNode(filtered[cursor].id);
      close();
    } else if (e.key === "Escape") {
      close();
    }
  });

  return { open, close, isOpen: () => !modal.classList.contains("hidden") };
}
