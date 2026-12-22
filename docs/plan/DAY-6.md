# Day 6 plan (Wed 23 Dec 2026): a review that needs no AI key

Judges (and most visitors) don't have an Otari key, so "Ask Wardline" deep review never runs for them. They only see raw checks.

| # | Goal | How it's checked |
|---|------|------------------|
| 1 | `explain.js`: turn any report into a plain-language review: one-line summary, top 3 issues ranked by risk, each with why it matters and the exact fix | Tests first on Kopi Corner, Lantern Bakery and the rug-pull |
| 2 | Show "What to fix" on every report, no key needed; CLI prints it too | Manual check; CLI test |
| 3 | Stop reporting the same leaking image twice (exfil + exfil_image) | Failing test first |
