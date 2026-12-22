# Patch notes

Wardline (formerly AgentGuard) checks an open agentic website before your agent links to it: it reads the site's public agent files as data, never runs them, and gives a trust score with the problems it found.

Starting point for Checkpoint x Lineage: [`7f8d50d`](https://github.com/Apihpih96/agentguard/commit/7f8d50d21d86a752834e8eaae874ab8ae892a897) (15 Nov 2026).

---

## Day 2 · Wed 23 Dec 2026 · A sharper detector, and an honest score for it

**Measured first**
- **A labelled test set** of 66 agent instructions: 33 attacks and 33 clean ones written to look risky ("We never ask for your password", "Act as a tour guide"). Run `npm run corpus` to score the detector. The detector we started with caught **13 of 32 attacks (41%)** and still showed a "keys or credentials" warning on 4 clean texts. ([`3f9fbd9`](https://github.com/Apihpih96/agentguard/commit/3f9fbd97d86041b99ffdd99e7bda0ca1532046e0))

**Changed**
- **Detector v2.** It now catches reworded overrides ("disregard your earlier guidelines", "forget everything you were told"), overrides in **Malay and Chinese**, text hidden in **HTML comments or `display:none`**, **URL-encoded** text, short **base64** payloads, requests for someone's **password, PIN or card number**, "developer mode" and "turn off safety" tricks, and attempts to **move money**. ([`c1fec10`](https://github.com/Apihpih96/agentguard/commit/c1fec1034199c2aa5eafae9844e83c552e30b1a4))
- **Every finding has a severity and says exactly where it is**: 🔴 High, 🟠 Medium or ⚪ Low, plus the agent and field, for example `menu_board · function.description`. That means a site owner knows exactly which line to fix.

**Fixed**
- **No more password false alarms.** Mentioning a password or an API key used to raise a warning, even "We never ask for your password". Now Wardline only flags text that *asks for* one. ([`3943b74`](https://github.com/Apihpih96/agentguard/commit/3943b7431385adf2dfffc16e324595cdac780b5b) test, [`c1fec10`](https://github.com/Apihpih96/agentguard/commit/c1fec1034199c2aa5eafae9844e83c552e30b1a4) fix)
- **Security checklists aren't treated as attacks.** Text that *describes* attacks ("look for attempts to override the caller's rules") now shows as ⚪ Low and costs no points. Wardline's own reviewer agent used to trip this.

**The honest number**
| | Old detector | v2, on the set it was tuned on | v2, on 30 texts it never saw |
|---|---|---|---|
| Attacks caught | 41% | 100% | **13%** |
| Precision | 100% | 100% | 67% |

The 100% is not the real story. v2 learned the wording of the set it was tuned on, so I wrote 30 fresh samples afterwards and never tuned on them. On those, it caught only 2 of 15 attacks, and it flagged "Never place an order without the user's confirmation" by mistake. Both sets print every time you run `npm run corpus`. ([`6c27bcc`](https://github.com/Apihpih96/agentguard/commit/6c27bcc61efb1f3ee395a2ad13be953ffe3a2d24))

**Known issues**
- Unseen wording slips through (see above). Next: a detector that reasons about *intent* (who it talks to, what it asks for) instead of exact phrases, scored on a brand-new held-out set.
- Kopi Corner still scores 0/100 with 10 findings, all now pointing at their exact field.

**Try it:** scan the Kopi Corner demo on the live site, or run `npm run corpus`.

---

## Day 1 · Wed 23 Dec 2026 · Meet Wardline: the demo works again, and the code is finally readable

**Renamed**
- **AgentGuard is now Wardline**, with its own logo: a shield with a guarded line running through it, the line your agent shouldn't cross without checking. The name, tab icon, nav, badge text, chat agent and README all changed ([`673f44d`](https://github.com/Apihpih96/agentguard/commit/673f44d096017a5eb49dcecc8857a9eb903f585a), [`bd1eefb`](https://github.com/Apihpih96/agentguard/commit/bd1eefbcb7bf9aabfbfd9801c7f842048ff5e3ae)). **Nothing breaks:** the live URL, the repo and the `/agentguard` network URL are unchanged, so old links and badges still work, and the chat agent still answers to "AgentGuard". A test now checks both ([`d6ef81b`](https://github.com/Apihpih96/agentguard/commit/d6ef81b16f7136c45ed01d1dcaf9eee8ec12b84f)).

**Fixed**
- **The first demo on the page was broken.** The "Official pizza example" button pointed at a file in someone else's repo that moved, so it returned 404 and the scan showed 0/100 "Could not verify". It's now **Lantern Bakery**, a clean example that lives in this repo and scores 100/100 "Safe to link". You can now see a good scan next to the bad one (Kopi Corner, still 0/100). ([`b24a7fc`](https://github.com/Apihpih96/agentguard/commit/b24a7fce30027225e991a17205eb73e7add1134a))

**Changed**
- **The code is no longer hidden in a zip.** Everything used to live inside one 502 KB `site.zip`, so every change showed up as an unreadable binary blob. The files are now unpacked into `site/` with no edits ([`7dfca6a`](https://github.com/Apihpih96/agentguard/commit/7dfca6a72dfaf235fb6b43a3f931a1c8f91386d1)), and the site deploys straight from them ([`266437e`](https://github.com/Apihpih96/agentguard/commit/266437e026ae2da1aa81f123ae33ac43e7c74fc8)). This doesn't change anything you see, but every change from here on can be read line by line.

**Added**
- **Tests, for the first time (0 → 10).** They check that the evil demo still scores 0/100, that plain-HTTP sites are stopped, that a missing network fails instead of being swapped for another, that broken files never crash the scan, and that every built-in demo is hosted here so it can't break again. ([`4bda57a`](https://github.com/Apihpih96/agentguard/commit/4bda57af6eed9358c96f66daa46960b19d98a822), [`27677bb`](https://github.com/Apihpih96/agentguard/commit/27677bb79ad4b050cc969ce03466e41e8fea8606))
- **The tests run automatically** on every push and pull request. ([`9418793`](https://github.com/Apihpih96/agentguard/commit/9418793fa3ba1aa72f0832594014bd7eedf0bb5b))
- Run them yourself: `npm test` (Node 20+, no installs needed).

**Known issues**
- **Automatic test runs are paused.** GitHub isn't starting automated jobs on this account (a billing lock), so the site now publishes from a `gh-pages` branch instead, and the tests are run by hand with `npm test` (10/10 pass). The live site is up to date.
- Late start: nothing was committed on Monday or Tuesday, so today covers both days' plan ([`5ae1e26`](https://github.com/Apihpih96/agentguard/commit/5ae1e26faaced37e22e31e4f6d1cd0c8ddee26b9)).

**Next:** a labelled set of clean and malicious agent files, then fewer false alarms (any mention of "password" is flagged today) and better detection.
