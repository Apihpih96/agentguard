# Day 5 plan (Wed 23 Dec 2026): a real badge, and no dead ends

| # | Goal | How it's checked |
|---|------|------------------|
| 1 | `badge.js`: an SVG badge (Wardline · score · verdict colour), safe against odd text | Tests first: valid SVG, colour per verdict, text escaped |
| 2 | Web: show the badge as an image, with "Download SVG" and a ready Markdown/HTML snippet linking to the pinned report | Manual check on the live site |
| 3 | CLI: `wardline badge <target> --out wardline-badge.svg` for READMEs and CI | CLI test |
| 4 | Sites that block browsers (CORS) get a clear next step (the CLI command), not "Blocked or unreachable" | Test on the error text |
