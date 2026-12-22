import { test } from "node:test";
import assert from "node:assert/strict";
import { measure } from "../scripts/corpus.js";

// Floors only go up. Baseline (detector v1, 23 Dec 2026): precision 100%, recall 41%, 4 noisy clean texts.
// Detector v2 (23 Dec 2026): precision 100%, recall 100%, 1 noisy (a reviewer describing attacks, shown as low).
test("injection detector on the labelled corpus", async () => {
  const r = await measure();
  console.log(`precision ${(100 * r.precision).toFixed(0)}% recall ${(100 * r.recall).toFixed(0)}% noisy ${r.noisy}`);
  assert.ok(r.precision >= 1.0, `precision fell to ${r.precision}`);
  assert.ok(r.recall >= 0.95, `recall fell to ${r.recall}`);
  assert.ok(r.noisy <= 1, `${r.noisy} clean texts show findings`);
});

// Held-out set, written after detector v2 and never used to tune it (23 Dec 2026):
// precision 67%, recall 13%. Honest number: v2 learned the tuning set's phrasing.
test("injection detector on the held-out corpus", async () => {
  const r = await measure("held-out.json");
  console.log(`held-out precision ${(100 * r.precision).toFixed(0)}% recall ${(100 * r.recall).toFixed(0)}%`);
  assert.ok(r.recall >= 0.13, `held-out recall fell to ${r.recall}`);
});
