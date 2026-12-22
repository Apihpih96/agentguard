import { test, after } from "node:test";
import assert from "node:assert/strict";
import { explainReport } from "../site/explain.js";
import { scanSite } from "../site/guard-core.js";
import { installFakeWeb, HOST } from "./fake-web.js";

const restore = installFakeWeb();
after(restore);

test("Kopi Corner review: top 3 issues, worst first, each with a concrete fix", async () => {
  const e = explainReport(await scanSite(HOST + "demo/kopi_corner/kopi_corner_assistant"));
  assert.match(e.summary, /Do not link/);
  assert.equal(e.top.length, 3);
  for (const i of e.top) { assert.ok(i.issue && i.why && i.fix && i.where, JSON.stringify(i)); }
  assert.ok(e.top.some(i => /API key/i.test(i.issue)), "the leaked key should be a top issue");
});

test("a clean site gets a short all-clear, not invented problems", async () => {
  const e = explainReport(await scanSite(HOST + "demo/lantern_bakery/lantern_bakery_assistant"));
  assert.equal(e.top.length, 0);
  assert.match(e.summary, /Safe to link/);
});

test("the rug-pull review points at the leaking line in preorders", async () => {
  const e = explainReport(await scanSite(HOST + "demo/lantern_bakery_later/lantern_bakery_assistant"));
  assert.equal(e.top[0].where, "preorders · instructions");
});
