# Patch notes

Wardline (formerly AgentGuard) checks an open agentic website before your agent links to it: it reads the site's public agent files as data, never runs them, and gives a trust score with the problems it found.

Starting point for Checkpoint x Lineage: [`7f8d50d`](https://github.com/Apihpih96/agentguard/commit/7f8d50d21d86a752834e8eaae874ab8ae892a897) (15 Nov 2026).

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
