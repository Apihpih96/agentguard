# Day 3 plan (Wed 23 Dec 2026)

Yesterday's lesson: detector v2 scored 100% on the text it was tuned on and 13% on text it never saw. Today's goal is a detector that generalises, proven on text it can't have seen, and then the CLI.

| # | Goal | How it's checked |
|---|------|------------------|
| 1 | Write held-out set #2 and commit it **before** any detector change | Commit time is earlier than every v3 commit; v3 is never tuned on it |
| 2 | Retire held-out #1 into the tuning set (it has been looked at) | `npm run corpus` labels it as seen |
| 3 | Detector v3: score *intent* (who the text addresses, what it asks for, how) instead of exact phrases | Recall on held-out #2 beats v2's score on it, with precision of 80% or more |
| 4 | Fix the double-negative false alarm ("Never ... without confirmation") | Failing test first |
| 5 | `wardline scan <url or file>`: JSON output, exit code 1 below a threshold, works on sites without CORS | CLI tests on the demo files |
