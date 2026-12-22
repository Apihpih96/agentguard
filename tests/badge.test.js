import { test } from "node:test";
import assert from "node:assert/strict";
import { badgeSvg } from "../site/badge.js";

test("badge is an SVG with the score and a colour per verdict", () => {
  const good = badgeSvg({ score: 100, verdict: "Safe to link" });
  assert.match(good, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(good, /Wardline/);
  assert.match(good, /100\/100/);
  assert.match(good, /#16a34a/);
  assert.match(badgeSvg({ score: 60, verdict: "Use with caution" }), /#d97706/);
  assert.match(badgeSvg({ score: 0, verdict: "Do not link" }), /#dc2626/);
  assert.match(badgeSvg({ score: 0, verdict: "Could not verify: scan stopped at a failed check" }), /unverified/);
});

test("badge escapes text so it can't inject markup", () => {
  const svg = badgeSvg({ score: "<script>", verdict: "Safe to link" });
  assert.doesNotMatch(svg, /<script>/);
});
