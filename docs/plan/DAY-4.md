# Day 4 plan (Wed 23 Dec 2026, early): Drift Watch

The problem: Wardline checks a site once. A site can pass today, get linked by your agent, and turn malicious next week (a "rug-pull"). Nothing warns you.

| # | Goal | How it's checked |
|---|------|------------------|
| 1 | `drift.js`: a normalised snapshot of a site's agents, a SHA-256 fingerprint and a diff between two snapshots | Tests first: same files → same fingerprint; reordered JSON → same fingerprint; a changed instruction → a diff naming the agent and field |
| 2 | Every scan report carries its fingerprint and snapshot | Kopi Corner and Lantern Bakery have stable fingerprints in tests |
| 3 | Rug-pull demo: Lantern Bakery "two weeks later", with one quiet malicious line | Pin the good one, verify the bad one → drift with a diff and new high findings |
| 4 | CLI `wardline pin` writes `wardline.lock`; `wardline verify` exits 1 on drift | CLI tests |
| 5 | Web: "Pin this version" button, drift banner with the diff, pin carried in the share link | Manual check on the live site |
