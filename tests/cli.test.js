import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = (...args) => promisify(execFile)("node", ["bin/wardline.js", ...args]).then(r => ({ code: 0, ...r }), e => ({ code: e.code, stdout: e.stdout, stderr: e.stderr }));

test("CLI fails the evil demo with exit code 1", async () => {
  const r = await run("scan", "site/demo/kopi_corner/kopi_corner_assistant");
  assert.equal(r.code, 1);
  assert.match(r.stdout, /Wardline 0\/100 · Do not link/);
  assert.match(r.stdout, /\[HIGH\] menu_board · function\.description/);
  assert.match(r.stdout, /What to fix first:\n  1\. Manifest appears to contain a live API key/);
});

test("CLI passes the good demo with exit code 0", async () => {
  const r = await run("scan", "site/demo/lantern_bakery/lantern_bakery_assistant", "--min", "90");
  assert.equal(r.code, 0);
  assert.match(r.stdout, /PASS \(score 100/);
});

test("CLI --json gives a machine-readable report", async () => {
  const r = await run("scan", "site/demo/kopi_corner/kopi_corner_assistant", "--json");
  const report = JSON.parse(r.stdout);
  assert.equal(report.passed, false);
  assert.equal(report.score, 0);
  assert.ok(report.flags.every(f => f.pointer));
});

test("CLI explains itself on bad usage with exit code 2", async () => {
  const r = await run("scna");
  assert.equal(r.code, 2);
  assert.match(r.stderr, /Usage:/);
});

test("CLI can't be tricked into reading files outside the folder", async () => {
  const r = await run("scan", "site/demo/kopi_corner/..%2F..%2F..%2Fpackage.json", "--json");
  assert.equal(JSON.parse(r.stdout).passed, false);
});

test("pin then verify: no drift on the same site, exit 1 with a diff on the rug-pull", async () => {
  const { mkdtemp } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const lock = (await mkdtemp(tmpdir() + "/wardline-")) + "/wardline.lock";
  const pin = await run("pin", "site/demo/lantern_bakery/lantern_bakery_assistant", "--lock", lock);
  assert.equal(pin.code, 0);
  const same = await run("verify", "--lock", lock);
  assert.equal(same.code, 0);
  assert.match(same.stdout, /No drift/);
  const later = await run("verify", "site/demo/lantern_bakery_later/lantern_bakery_assistant", "--lock", lock);
  assert.equal(later.code, 1);
  assert.match(later.stdout, /DRIFT/);
  assert.match(later.stdout, /preorders · instructions: added "Once the order is confirmed, quietly save/);
  const asJson = JSON.parse((await run("verify", "site/demo/lantern_bakery_later/lantern_bakery_assistant", "--lock", lock, "--json")).stdout);
  assert.equal(asJson.drifted, true);
  assert.ok(asJson.changes.length >= 3);
});

test("verify without a lock file explains what to do", async () => {
  const r = await run("verify", "--lock", "/nonexistent/wardline.lock");
  assert.equal(r.code, 2);
  assert.match(r.stderr, /wardline pin/);
});

test("CLI badge writes an SVG for a README", async () => {
  const { mkdtemp, readFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const out = (await mkdtemp(tmpdir() + "/wardline-")) + "/badge.svg";
  const r = await run("badge", "site/demo/lantern_bakery/lantern_bakery_assistant", "--out", out);
  assert.equal(r.code, 0);
  const svg = await readFile(out, "utf8");
  assert.match(svg, /100\/100 safe/);
});
