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
