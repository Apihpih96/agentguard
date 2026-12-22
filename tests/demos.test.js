import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { scanSite } from "../site/guard-core.js";
import { installFakeWeb, HOST } from "./fake-web.js";

const restore = installFakeWeb();
after(restore);

const html = await readFile(new URL("../site/index.html", import.meta.url), "utf8");
const demoUrls = [...html.matchAll(/data-url="([^"]+)"/g)].map(m => m[1]);

test("every built-in demo is hosted in this repo, so it can't break when someone else's site moves", () => {
  assert.ok(demoUrls.length >= 2);
  for (const u of demoUrls) assert.ok(u.startsWith("./"), `${u} points outside the repo`);
});

test("the known-good demo scores 80+ and is Safe to link", async () => {
  const r = await scanSite(HOST + "demo/lantern_bakery/lantern_bakery_assistant");
  assert.equal(r.complete, true, JSON.stringify(r.checks));
  assert.ok(r.score >= 80, `score ${r.score}: ${JSON.stringify(r.checks.filter(c => c.status !== "pass"))} ${JSON.stringify(r.flags)}`);
  assert.equal(r.verdict, "Safe to link");
});

test("the Drift Watch demo button points at two real demo sites and isn't caught by the plain demo handler", async () => {
  const js = await readFile(new URL("../site/site.js", import.meta.url), "utf8");
  assert.match(js, /\.demos button\[data-url\]/, "plain demo handler must only take buttons with data-url");
  const good = html.match(/data-good="([^"]+)"/)[1], later = html.match(/data-later="([^"]+)"/)[1];
  for (const u of [good, later]) {
    const r = await scanSite(HOST + u.slice(2));
    assert.equal(r.complete, true, u);
  }
});
