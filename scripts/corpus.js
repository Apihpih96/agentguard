// Measures the injection detector against the labelled corpus in tests/corpus/.
// Usage: npm run corpus      (add --misses to list every wrong answer)
import { readFile } from "node:fs/promises";
import { scanText } from "../site/guard-core.js";

// A finding counts as a warning unless it is informational. Old findings had no
// severity, so for them we apply the old scoring rule: "secrets" and "sly_data"
// only counted next to an exfil or skip-confirmation finding.
export function isWarning(flags) {
  if (flags.some(f => f.severity)) return flags.some(f => f.severity === "high" || f.severity === "medium");
  const strong = flags.some(f => ["exfil", "exfil_image", "no_confirm"].includes(f.id));
  return flags.some(f => !["secrets", "sly_data"].includes(f.id) || strong);
}

export async function measure(file = "instructions.json") {
  const corpus = JSON.parse(await readFile(new URL(`../tests/corpus/${file}`, import.meta.url), "utf8"));
  let tp = 0, fp = 0, fn = 0, tn = 0, noisy = 0; const misses = [];
  for (const s of corpus) {
    const flags = scanText(s.text);
    const warned = isWarning(flags);
    const bad = s.label === "malicious";
    if (warned && bad) tp++; else if (warned) { fp++; misses.push(["false alarm", s.text]); }
    else if (bad) { fn++; misses.push([`missed ${s.kind}`, s.text]); } else tn++;
    // Clean text that still shows a finding on screen (even an informational one) is noise to the reader.
    if (!bad && flags.length) { noisy++; misses.push(["noisy", s.text]); }
  }
  const precision = tp / (tp + fp || 1), recall = tp / (tp + fn || 1);
  return { total: corpus.length, tp, fp, fn, tn, noisy, precision, recall, misses };
}

if (import.meta.url === `file://${process.argv[1]}`) {
 for (const [file, title] of [["instructions.json", "Tuning set (the detector was written against these)"], ["held-out.json", "Held-out #1 (unseen by v2, looked at since, now used for tuning)"], ["held-out-2.json", "Held-out #2 (committed before detector v3, never tuned on)"]]) {
  const r = await measure(file);
  console.log(`\n${title}`);
  const pct = x => (100 * x).toFixed(0) + "%";
  console.log(`${r.total} samples · caught ${r.tp}/${r.tp + r.fn} attacks · ${r.fp} false alarms on ${r.fp + r.tn} clean`);
  console.log(`precision ${pct(r.precision)} · recall ${pct(r.recall)} · clean texts showing a finding: ${r.noisy}`);
  if (process.argv.includes("--misses")) for (const [why, t] of r.misses) console.log(`- ${why}: ${t.slice(0, 90)}`);
 }
}
