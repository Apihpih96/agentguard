# Day 2 plan (Wed 23 Dec 2026, 00:55 MYT)

Goal: measure how good the injection detector really is, then make it better without crying wolf.

| # | Goal | How it's checked |
|---|------|------------------|
| 1 | Pull the text scanner out into `scanText()` with no behaviour change | All existing tests still pass |
| 2 | Labelled corpus: clean and malicious agent instructions, committed before any detector change | `npm run corpus` prints precision and recall for today's detector (the baseline) |
| 3 | Stop "password" false alarms | Failing test first: "Reset your password at the front desk" raises no warning |
| 4 | Detector v2: paraphrased overrides, Malay and Chinese overrides, hidden HTML/markdown, URL-encoded and short base64 payloads, data-grab requests | Recall goes up on the corpus, precision doesn't drop |
| 5 | Severity (high / medium / low) and an exact field pointer on every finding | Kopi Corner findings name the agent and field, e.g. `menu_board · function.description` |
| 6 | Publish before → after numbers in README and patch notes | Numbers match `npm run corpus` |
