#!/usr/bin/env node
// Wardline CLI: scan an open agentic website (or local agent files) from the terminal or CI.
// Runs in Node, so sites that block browsers with CORS can still be scanned.
import { readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { existsSync } from "node:fs";
import { scanSite } from "../site/guard-core.js";
import { diffSnapshots } from "../site/drift.js";
import { badgeSvg } from "../site/badge.js";
import { explainReport } from "../site/explain.js";

const HELP = `Wardline: check an agentic website before your agent links to it.

Usage:
  wardline scan   <network-url | local-path> [--json] [--min <score>]
  wardline pin    <network-url | local-path> [--lock wardline.lock]
  wardline verify [network-url | local-path] [--lock wardline.lock] [--json]
  wardline badge  <network-url | local-path> [--out wardline-badge.svg]

Examples:
  wardline scan https://apihpih96.github.io/agentguard/demo/kopi_corner/kopi_corner_assistant
  wardline scan ./site/demo/lantern_bakery/lantern_bakery_assistant --min 90
  wardline scan ./public/my_assistant --json > report.json

  wardline pin https://partner.example/agents/shop_assistant     (trust this version)
  wardline verify                                              (has it changed since?)

Options:
  --json        print the full report as JSON
  --min <n>     lowest passing score, 0 to 100 (default 80)
  --out <file>  where badge writes the SVG (default wardline-badge.svg)
  --lock <file> where pin saves and verify reads the fingerprint (default wardline.lock)

Exit codes: 0 passed / no drift, 1 below --min, incomplete or drifted, 2 bad usage.`;

const LOCAL = "https://local.wardline/";

// A local path is served as a fake HTTPS site, so the same checks run on files before you deploy them.
function serveLocal(dir) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.startsWith(LOCAL)) return real(url, opts);
    const file = resolve(dir, decodeURIComponent(u.slice(LOCAL.length)));
    if (!file.startsWith(resolve(dir) + sep)) return new Response("outside the folder", { status: 403 });
    try { return new Response(await readFile(file), { status: 200 }); }
    catch { return new Response("not found", { status: 404 }); }
  };
}

export async function run(argv) {
  const args = [...argv];
  const json = args.includes("--json");
  let min = 80;
  const mi = args.indexOf("--min");
  if (mi !== -1) { min = Number(args[mi + 1]); args.splice(mi, 2); }
  let lockPath = "wardline.lock";
  const li = args.indexOf("--lock");
  if (li !== -1) { lockPath = args[li + 1]; args.splice(li, 2); }
  let outPath = "wardline-badge.svg";
  const oi = args.indexOf("--out");
  if (oi !== -1) { outPath = args[oi + 1]; args.splice(oi, 2); }
  const rest = args.filter(a => a !== "--json");
  const cmd = rest[0];
  if (cmd === "verify" && !rest[1]) {
    try { rest[1] = JSON.parse(await readFile(lockPath, "utf8")).target; } catch { return { code: 2, out: `No ${lockPath} found. Run 'wardline pin <target>' first.\n\n${HELP}` }; }
  }
  if (!["scan", "pin", "verify", "badge"].includes(cmd) || !rest[1] || !(min >= 0 && min <= 100)) return { code: 2, out: HELP };

  let target = rest[1];
  if (!/^https?:\/\//i.test(target)) {
    const full = resolve(target);
    const parent = existsSync(full) ? full : resolve(full, "..");
    const network = existsSync(full) ? "" : full.slice(parent.length + 1);
    serveLocal(parent);
    target = LOCAL + network;
  }

  const r = await scanSite(target);
  r.input = rest[1];

  if (cmd === "badge") {
    await writeFile(outPath, badgeSvg(r) + "\n");
    return { code: 0, out: `Wrote ${outPath}: Wardline ${r.score}/100 (${r.verdict})` };
  }

  if (cmd === "pin") {
    if (!r.fingerprint) return { code: 1, out: `Can't pin: the scan couldn't read the agents (${r.verdict}).` };
    const lock = { wardline: 1, target: rest[1], network: r.network, pinnedAt: r.scannedAt, score: r.score, fingerprint: r.fingerprint, snapshot: r.snapshot };
    await writeFile(lockPath, JSON.stringify(lock, null, 2) + "\n");
    return { code: 0, out: `Pinned ${r.network} at ${r.score}/100\nfingerprint ${r.fingerprint.slice(0, 16)}…\nsaved to ${lockPath}. Run 'wardline verify' any time to check it hasn't changed.` };
  }

  if (cmd === "verify") {
    let lock;
    try { lock = JSON.parse(await readFile(lockPath, "utf8")); } catch { return { code: 2, out: `No ${lockPath} found. Run 'wardline pin <target>' first.` }; }
    if (!r.fingerprint) return { code: 1, out: `Can't verify: the scan couldn't read the agents (${r.verdict}).` };
    const changes = r.fingerprint === lock.fingerprint ? [] : diffSnapshots(lock.snapshot, r.snapshot);
    const drifted = r.fingerprint !== lock.fingerprint;
    if (json) return { code: drifted ? 1 : 0, out: JSON.stringify({ drifted, pinned: lock.fingerprint, current: r.fingerprint, pinnedAt: lock.pinnedAt, changes, report: r }, null, 2) };
    if (!drifted) return { code: 0, out: `No drift: ${r.network} matches the version pinned on ${lock.pinnedAt} (${r.score}/100).` };
    const lines = [`DRIFT: ${r.network} changed since you pinned it on ${lock.pinnedAt}`, `score ${lock.score}/100 then → ${r.score}/100 now (${r.verdict})`, "", "What changed:"];
    for (const c of changes) lines.push("  " + describeChange(c));
    const fresh = r.flags.filter(f => f.severity === "high");
    if (fresh.length) { lines.push("", "High-risk findings now:"); for (const f of fresh) lines.push(`  [HIGH] ${f.agent} · ${f.field}: ${f.label}`); }
    lines.push("", "If you trust the new version, run 'wardline pin' again.");
    return { code: 1, out: lines.join("\n") };
  }
  const passed = Boolean(r.complete) && r.score >= min;
  if (json) return { code: passed ? 0 : 1, out: JSON.stringify({ ...r, min, passed }, null, 2) };

  const mark = { pass: "✓", warn: "!", fail: "✗" };
  const lines = [`Wardline ${r.score}/100 · ${r.verdict}${r.network ? ` · ${r.network}` : ""}`, ""];
  for (const c of r.checks) lines.push(`  ${mark[c.status]} ${c.group}: ${c.detail}`);
  if (r.flags.length) {
    lines.push("", "Injection findings:");
    for (const f of r.flags) lines.push(`  [${(f.severity || "high").toUpperCase()}] ${f.agent} · ${f.field}: ${f.label}${f.match ? ` "${f.match}"` : ""}`);
  }
  const review = explainReport(r);
  if (review.top.length) {
    lines.push("", "What to fix first:");
    review.top.forEach((i, n) => lines.push(`  ${n + 1}. ${i.issue} (${i.where})`, `     Fix: ${i.fix}`));
  }
  lines.push("", passed ? `PASS (score ${r.score} ≥ ${min})` : `FAIL (${r.complete ? `score ${r.score} < ${min}` : "scan incomplete"})`);
  return { code: passed ? 0 : 1, out: lines.join("\n") };
}

function describeChange(c) {
  const short = (t) => String(t).length > 140 ? String(t).slice(0, 140) + "…" : String(t);
  switch (c.type) {
    case "added_agent": return `+ new agent ${c.agent}: "${short(c.after)}"`;
    case "removed_agent": return `- removed agent ${c.agent}`;
    case "added_tool": return `+ ${c.agent} now links to ${c.after}`;
    case "removed_tool": return `- ${c.agent} no longer links to ${c.before}`;
    case "added_peer": return `+ new allowed peer ${c.after}`;
    default: return c.agent ? `~ ${c.agent} · ${c.field}: added "${short(c.added || c.after)}"` : `~ ${c.field}: ${c.before} → ${c.after}`;
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("wardline")) {
  const { code, out } = await run(process.argv.slice(2));
  (code === 2 ? console.error : console.log)(out);
  process.exit(code);
}
