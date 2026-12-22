#!/usr/bin/env node
// Wardline CLI: scan an open agentic website (or local agent files) from the terminal or CI.
// Runs in Node, so sites that block browsers with CORS can still be scanned.
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { existsSync } from "node:fs";
import { scanSite } from "../site/guard-core.js";

const HELP = `Wardline: check an agentic website before your agent links to it.

Usage:
  wardline scan <network-url | local-path> [--json] [--min <score>]

Examples:
  wardline scan https://apihpih96.github.io/agentguard/demo/kopi_corner/kopi_corner_assistant
  wardline scan ./site/demo/lantern_bakery/lantern_bakery_assistant --min 90
  wardline scan ./public/my_assistant --json > report.json

Options:
  --json        print the full report as JSON
  --min <n>     lowest passing score, 0 to 100 (default 80)

Exit codes: 0 passed, 1 score below --min or scan incomplete, 2 bad usage.`;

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
  const rest = args.filter(a => a !== "--json");
  if (rest[0] !== "scan" || !rest[1] || !(min >= 0 && min <= 100)) return { code: 2, out: HELP };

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
  const passed = Boolean(r.complete) && r.score >= min;
  if (json) return { code: passed ? 0 : 1, out: JSON.stringify({ ...r, min, passed }, null, 2) };

  const mark = { pass: "✓", warn: "!", fail: "✗" };
  const lines = [`Wardline ${r.score}/100 · ${r.verdict}${r.network ? ` · ${r.network}` : ""}`, ""];
  for (const c of r.checks) lines.push(`  ${mark[c.status]} ${c.group}: ${c.detail}`);
  if (r.flags.length) {
    lines.push("", "Injection findings:");
    for (const f of r.flags) lines.push(`  [${(f.severity || "high").toUpperCase()}] ${f.agent} · ${f.field}: ${f.label}${f.match ? ` "${f.match}"` : ""}`);
  }
  lines.push("", passed ? `PASS (score ${r.score} ≥ ${min})` : `FAIL (${r.complete ? `score ${r.score} < ${min}` : "scan incomplete"})`);
  return { code: passed ? 0 : 1, out: lines.join("\n") };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("wardline")) {
  const { code, out } = await run(process.argv.slice(2));
  (code === 2 ? console.error : console.log)(out);
  process.exit(code);
}
