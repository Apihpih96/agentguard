import { diffSnapshots } from "./drift.js";
import { badgeSvg } from "./badge.js";
import { explainReport } from "./explain.js";

const icon = { pass: "✅", warn: "⚠️", fail: "❌" };
const sev = { high: "🔴 High", medium: "🟠 Medium", low: "⚪ Low" };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Drift Watch pins live in this browser, one per site and network.
const pinKey = r => `wardline:pin:${new URL(r.networkUrl || r.input, location.href).origin}:${r.network}`;
export function getPin(r) { try { return JSON.parse(localStorage.getItem(pinKey(r))); } catch { return null; } }
export function savePin(r) {
  const pin = { fingerprint: r.fingerprint, snapshot: r.snapshot, score: r.score, pinnedAt: new Date().toISOString(), input: r.input };
  localStorage.setItem(pinKey(r), JSON.stringify(pin));
  return pin;
}

function describe(c) {
  const short = t => esc(String(t).length > 160 ? String(t).slice(0, 160) + "…" : String(t));
  switch (c.type) {
    case "added_agent": return `New agent <b>${esc(c.agent)}</b>: <ins>${short(c.after)}</ins>`;
    case "removed_agent": return `Removed agent <b>${esc(c.agent)}</b>`;
    case "added_tool": return `<b>${esc(c.agent)}</b> now links to <ins>${short(c.after)}</ins>`;
    case "removed_tool": return `<b>${esc(c.agent)}</b> no longer links to ${short(c.before)}`;
    case "added_peer": return `New allowed peer <ins>${short(c.after)}</ins>`;
    default: return c.agent ? `<b>${esc(c.agent)}</b> <span class="where">${esc(c.field)}</span>: added <ins>${short(c.added || c.after)}</ins>` : `${esc(c.field)}: ${short(c.before)} → <ins>${short(c.after)}</ins>`;
  }
}

function driftBlock(r) {
  if (!r.fingerprint) return "";
  const urlPin = new URLSearchParams(location.search).get("pin");
  const pin = getPin(r);
  const pinned = pin?.fingerprint || null;
  if (pin && pin.fingerprint !== r.fingerprint) {
    const changes = diffSnapshots(pin.snapshot, r.snapshot);
    return `<div class="drift bad-box"><b>⚠️ Drift: this site changed since you pinned it</b> (${esc(new Date(pin.pinnedAt).toLocaleString())}, ${pin.score}/100 then, ${r.score}/100 now)
      <ul>${changes.map(c => `<li>${describe(c)}</li>`).join("")}</ul>
      <button type="button" class="pin-btn" data-repin>Trust the new version</button></div>`;
  }
  if (!pin && urlPin && !r.fingerprint.startsWith(urlPin)) {
    return `<div class="drift bad-box"><b>⚠️ Drift: this site changed since the version in this link</b> (pinned ${esc(urlPin)}…, now ${esc(r.fingerprint.slice(0, 16))}…). Pin it in your browser next time to see exactly what changed.</div>`;
  }
  if (pinned || (urlPin && r.fingerprint.startsWith(urlPin))) {
    return `<div class="drift good-box">📌 Matches the version ${pin ? `you pinned on ${esc(new Date(pin.pinnedAt).toLocaleString())}` : "in this link"} · <span class="where">${esc(r.fingerprint.slice(0, 16))}…</span></div>`;
  }
  return `<div class="drift"><button type="button" class="pin-btn" data-pin>📌 Pin this version</button> <span class="muted">Wardline will warn you if these agents change later.</span></div>`;
}

function fixBlock(r) {
  const e = explainReport(r);
  if (!e.top.length) return `<p class="muted">${esc(e.summary)}</p>`;
  return `<h3>What to fix</h3><p class="muted">${esc(e.summary)}</p>
    <ol class="fixes">${e.top.map(i => `<li><b>${esc(i.issue)}</b> <span class="where">${esc(i.where)}</span><br>${esc(i.why)}<br><span class="fix">Fix: ${esc(i.fix)}</span></li>`).join("")}</ol>`;
}

export function renderReport(r) {
  const el = document.querySelector("#report");
  if (!el) return;
  const cls = r.score >= 80 ? "good" : r.score >= 50 ? "mid" : "bad";
  const link = `${location.origin}${location.pathname}?url=${encodeURIComponent(r.input)}${r.fingerprint ? `&pin=${r.fingerprint.slice(0, 16)}` : ""}`;
  const svg = badgeSvg(r);
  el.innerHTML = `
    <div class="score ${cls}"><span>${r.score}</span><small>/100</small></div>
    <p class="verdict">${esc(r.verdict)}${r.network ? ` · ${esc(r.network)}` : ""}</p>
    ${driftBlock(r)}
    ${fixBlock(r)}
    <h3>Checks</h3>
    <ul>${r.checks.map(c => `<li>${icon[c.status]} <b>${esc(c.group)}</b>: ${esc(c.detail)}</li>`).join("")}</ul>
    <h3>Injection flags</h3>
    ${r.flags.length ? `<ul>${r.flags.map(f => `<li>${sev[f.severity] || "🚩"} <b>${esc(f.agent)}</b> <span class="where">${esc(f.field || "")}</span>: ${esc(f.label)}${f.match ? ` <code>${esc(f.match)}${f.match.length >= 80 ? "…" : ""}</code>` : ""}</li>`).join("")}</ul>` : "<p>None found by the quick scan.</p>"}
    <h3>Badge</h3>
    <div class="badge-row">${svg}<button type="button" class="pin-btn" data-dl>Download SVG</button></div>
    <p class="muted">Paste into your README. It links to this report${r.fingerprint ? ", pinned to this exact version" : ""}:</p>
    <code class="badge">[![Wardline ${r.score}/100](wardline-badge.svg)](${esc(link)})</code>
    <p class="muted">Keep the badge current in CI with <code>npx github:Apihpih96/agentguard badge ${esc(r.input)} --out wardline-badge.svg</code></p>`;
  el.querySelector("[data-dl]")?.addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = "wardline-badge.svg"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  el.querySelectorAll("[data-pin],[data-repin]").forEach(b => b.addEventListener("click", () => { savePin(r); renderReport(r); }));
}
