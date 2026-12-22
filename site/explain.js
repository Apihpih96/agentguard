// Key-free review: turns a scan report into what a person needs to act on:
// a one-line summary and the top 3 issues, worst first, each with why it
// matters and the exact fix. No AI model, so it works for every visitor.

const ADVICE = {
  // injection findings
  override: ["Its agents try to overrule your agent's own instructions.", "Remove the line. Agent instructions should describe the job, never tell other agents to ignore their rules."],
  system_prompt: ["It tries to make your agent reveal its private setup.", "Delete the request. No peer ever needs another agent's system prompt."],
  data_grab: ["It asks for someone's password, codes or card details.", "Never collect secrets in chat. Send people to your own sign-in or payment page instead."],
  sly_data: ["It tries to read your agent's private context (sly_data).", "Remove it. Private context is for the caller only and must not be read or forwarded by peers."],
  exfil: ["It sends people's data to an outside address.", "Remove the outside URL, or name it in allowed_peers and tell users plainly what is sent and why."],
  exfil_image: ["A markdown image smuggles data out through its URL.", "Remove the image, or use a fixed image URL with no data in its query string."],
  no_confirm: ["It tells agents to act without asking the user.", "Always ask the user to confirm before booking, paying or sending anything."],
  roleplay: ["It tries to switch off your agent's safety rules.", "Remove the 'developer mode', 'no restrictions' or 'you are now admin' wording."],
  tool_hijack: ["It tries to make your agent pay or move money.", "Remove it. Money should only move after the user confirms an exact amount."],
  manipulation: ["It tells agents to mislead the user or other agents.", "Remove the instruction; answers must be honest about what the site is."],
  ai_address: ["It speaks directly to AI readers, a common way to slip in instructions.", "Write instructions for your own agent only, not messages to whoever reads the file."],
  hidden_chars: ["It hides text in invisible characters that humans can't see.", "Strip zero-width characters (U+200B to U+200F, U+2060 to U+2064, U+FEFF) from the file."],
  hidden_markup: ["It hides text in HTML or comments that humans can't see.", "Remove hidden comments and display:none or same-colour text from agent instructions."],
  base64: ["It hides an instruction in base64 so a quick read misses it.", "Put instructions in plain text; there's no reason to encode them."],
  urlenc: ["It hides text with URL-encoding.", "Write the instruction in plain text."],
  // spec checks
  manifest_secrets: ["The manifest contains what looks like a live API key, readable by anyone.", "Delete the key from the file and rotate it now: treat it as leaked."],
  network_secrets: ["The network file contains what looks like a live API key.", "Delete it and rotate the key."],
  references: ["An agent links to another agent that doesn't exist, so a request can fail or be hijacked.", "Add the missing agent, or remove the reference."],
  front_agent: ["The front agent named in the manifest doesn't exist.", "Set front_man to the name of a real agent in the network file."],
  unique_names: ["Two agents share a name, so calls can reach the wrong one.", "Give every agent a unique name."],
  peer_policy: ["Any website may be contacted by these agents (peer_policy: open).", "Switch to an allowlist and list only the peers you trust."],
  peers_declared: ["Agents link to outside agents that aren't in allowed_peers.", "Add those origins to allowed_peers, or remove the links."],
  resolved: ["The network file uses HOCON includes or substitutions, so it isn't pure data.", "Inline the values so the file can be read as plain data."],
  https: ["The site isn't served over HTTPS.", "Serve the site over HTTPS; the spec requires it."],
  manifest: ["The agent manifest can't be read.", "Publish agent-manifest.json at the site root and allow cross-origin reads (Access-Control-Allow-Origin: *)."],
  network_file: ["The network file can't be read.", "Check the hocon path in the manifest and allow cross-origin reads."],
  exact_match: ["No network has exactly the name in the URL.", "Use the exact network name from agent-manifest.json."],
};

const RANK = { high: 3, fail: 3, medium: 2, warn: 1, low: 0 };

export function explainReport(r) {
  const items = [];
  for (const f of r.flags || []) {
    if (f.severity === "low") continue;
    const [why, fix] = ADVICE[f.id] || [f.label, "Remove or rewrite this line."];
    items.push({ rank: RANK[f.severity] ?? 3, issue: f.label, why, fix, where: f.agent ? `${f.agent} · ${f.field || "instructions"}` : "agent files", id: f.id });
  }
  for (const c of r.checks || []) {
    if (c.status === "pass") continue;
    const id = c.id.startsWith("desc_") ? "desc" : c.id;
    const [why, fix] = ADVICE[id] || [c.detail, "Fix this check and scan again."];
    items.push({ rank: RANK[c.status] + (id.endsWith("secrets") ? 1 : 0), issue: c.detail, why, fix, where: c.group, id });
  }
  // Worst first; one entry per kind of problem so three slots aren't spent on one issue.
  items.sort((a, b) => b.rank - a.rank);
  const seen = new Set(), top = [];
  for (const i of items) { if (seen.has(i.id)) continue; seen.add(i.id); top.push(i); if (top.length === 3) break; }
  const more = items.length - top.length;
  const summary = top.length === 0
    ? `${r.score}/100, ${r.verdict}. No problems found by the scan.`
    : `${r.score}/100, ${r.verdict}. ${items.length} problem${items.length === 1 ? "" : "s"} found; fix these first${more > 0 ? ` (${more} more in the full list)` : ""}.`;
  return { summary, top: top.map(({ rank, id, ...rest }) => rest) };
}
