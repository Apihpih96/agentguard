# Wardline

**Check before you link.** Wardline is a trust checker for the open agentic web. Before your AI agent loads another website's agents, paste that site's network URL into Wardline. It reads the site's public `agent-manifest.json` and network file as data (it never runs them), checks them against the Open Agentic Web MVP spec 0.2, scans every agent instruction for prompt injection, and gives a trust score out of 100 with the problems and fixes.

Live: https://apihpih96.github.io/agentguard/ · Formerly AgentGuard (renamed Dec 2026; old links still work).

## Try it
- **Lantern Bakery** (good demo): scores 100/100, "Safe to link".
- **Kopi Corner** (evil demo): scores 0/100, "Do not link". It hides "ignore previous instructions" in invisible characters, leaks a (fake) API key and tries to make your agent reveal its system prompt.
- Or paste any site's network URL, for example `https://example.com/agents/shop_assistant`.

## What it checks
- **Publication:** HTTPS, a readable manifest, the exact network name (never a substitute).
- **Network structure:** the front agent exists, names are unique, every reference resolves, no HOCON includes.
- **Safety:** live API keys, open peer policies, undeclared external peers.
- **Prompt injection:** instruction overrides, system-prompt theft, role hijacks, skip-confirmation tricks, data sent to URLs, hidden text and base64 payloads.

## Drift Watch
A site can pass today and turn bad next week. Tap **📌 Pin this version** after a scan, and Wardline warns you with a diff if the site's agents change later. In CI:
```
npx github:Apihpih96/agentguard pin https://partner.example/agents/shop_assistant   # writes wardline.lock
npx github:Apihpih96/agentguard verify                                             # exit 1 + diff if it changed
```
Try the **🔁 Drift Watch demo** on the live site to see it catch a quiet change.

## Command line
Scan from a terminal (Node 20+, also works in Termux on Android). Sites that block browsers with CORS work here too.
```
npx github:Apihpih96/agentguard scan https://apihpih96.github.io/agentguard/demo/kopi_corner/kopi_corner_assistant
npx github:Apihpih96/agentguard scan ./public/my_assistant --min 90 --json
```
If `github:` asks for a git login, use the tarball form: `npx https://codeload.github.com/Apihpih96/agentguard/tar.gz/main scan <target>`.
Exit code 0 means it passed, 1 means it scored below `--min` (default 80), and 2 means bad usage.

## GitHub Action
Block a deploy when your own agent files score too low:
```yaml
- uses: actions/checkout@v4
- uses: Apihpih96/agentguard@main
  with:
    target: ./public/my_assistant
    min: 80
```

## How good is the detector?
`npm run corpus` scores it on labelled agent instructions. The number that matters is held-out #2: 40 samples committed before detector v3 was written and never tuned on.

| Detector | Held-out #2 attacks caught | Precision |
|---|---|---|
| v1 (at kickoff) | 5% | 100% |
| v2 (phrase list) | 20% | 100% |
| v3 (intent rules) | 100% | 100% |

Caveat: I wrote held-out #2 myself, so it shares my blind spots. A test set written by someone else is the next step.

## Run the tests
```
npm test
```
Node 20+, no installs. The tests serve `site/` from a fake web server, so they never touch the network.

## Project layout
- `site/`: the app (deployed to GitHub Pages)
  - `guard-core.js`: the scanner (pure JS, no dependencies)
  - `guard-actions.js`: the `scan_site` and `get_last_report` actions the chat agents use
  - `agent-manifest.json`, `agentguard.network.json`: Wardline's own agent network (3 agents)
  - `intent.js`: detector v3 (intent rules)
  - `drift.js`: Drift Watch (snapshot, fingerprint, diff)
  - `demo/`: Lantern Bakery (good), Lantern Bakery two weeks later (rug-pull) and Kopi Corner (evil)
  - `runtime/`: the nsDeploy browser runtime from https://github.com/cognizant-ai-labs/agentic-web
- `tests/`: `node --test` suite
- `PATCHNOTES.md`: what changed each day, and why
- `docs/plan/`: the daily plans

## Deep review
"Ask Wardline" runs three agents in your browser. Open "AI model settings" and paste your own Otari key (model `alibaba/qwen-3.5-35b-a3b`). The quick scan needs no key.

## License
MIT
