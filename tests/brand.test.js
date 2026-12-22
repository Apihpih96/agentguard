import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("the app is called Wardline everywhere people see it", async () => {
  const html = await read("site/index.html");
  assert.match(html, /<title>Wardline/);
  assert.match(html, /logo\.svg/);
  for (const f of ["site/index.html", "site/ui.js", "site/site.js", "README.md"]) {
    assert.doesNotMatch(await read(f), /AgentGuard(?! \(the old name\))/, `${f} still says AgentGuard`);
  }
  assert.equal(JSON.parse(await read("site/agent-manifest.json")).brand, "Wardline");
});

test("old links keep working: the agent network URL is still /agentguard", async () => {
  const m = JSON.parse(await read("site/agent-manifest.json"));
  assert.ok(m.networks.some(n => n.name === "agentguard"));
});
