# Day 1–2 catch-up plan (Wed 23 Dec 2026, 00:15 MYT)

Kickoff was Mon 21 Dec, 8 pm MYT. Nothing was committed on Monday or Tuesday, so this plan folds Day 1 and Day 2 together. Starting point: commit 7f8d50d (15 Nov 2026).

## Why the project stopped
Wardline (still called AgentGuard on the site) worked for its demo video and then sat still. All of its code lives inside one 502 KB `site.zip`, so no change can be read in a diff, there are no tests, and the built-in pizza demo broke when the upstream example moved.

## Tonight (Wed 00:15 → ~02:00)
| # | Goal | How it's checked |
|---|------|------------------|
| 1 | Unpack `site.zip` into `site/` with no edits | File list and sizes match the zip; the live site still loads |
| 2 | Deploy Pages from `site/`, delete `site.zip` | Pages workflow run passes; https://apihpih96.github.io/agentguard/ returns 200 |
| 3 | Test harness (`node --test`, no dependencies) pinning today's behaviour | Kopi Corner still scores 0/100 "Do not link"; URL parsing; non-HTTPS stop; malformed files never throw |
| 4 | CI runs the tests on every push and pull request | CI workflow is green |
| 5 | Fix the broken demo: replace the dead pizza link with a known-good example hosted in the repo | Failing test first, then fix: the good demo scores 80+ "Safe to link" |

## Wednesday daytime (Day 2 goals)
| # | Goal | How it's checked |
|---|------|------------------|
| 6 | Labelled corpus of clean and malicious agent files, committed before any engine change | Corpus test prints precision and recall for the current engine (the baseline) |
| 7 | Stop "password" false alarms (failing test first) | A clean "reset your password at the counter" instruction raises no flag |
| 8 | Detection v2: role overrides, exfil URLs, hidden text, severity, exact field pointers | Recall on the corpus goes up, precision does not drop |
| 9 | Rebrand to Wardline in the app (name, logo, README); repo URL stays | Waits for Apih's yes before it goes live |

## Every day
- Plan file first, then small commits: failing test → fix → passing test.
- PATCHNOTES.md entry at night, written for users, with commit links.
