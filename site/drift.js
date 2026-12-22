// Drift Watch: pin what a site's agents say today, and spot it when they change.
// A snapshot keeps only what decides behaviour (instructions, descriptions,
// tool links, peers), normalised so key order and agent order don't matter.
// Works in browsers and Node 20+ (Web Crypto).

export function snapshot(manifest, network, networkName) {
  const entry = (manifest?.networks || []).find(n => n.name === networkName) || (manifest?.networks || [])[0] || {};
  const agents = {};
  for (const a of network?.tools || []) {
    if (!a || !a.name) continue;
    agents[a.name] = {
      instructions: String(a.instructions || ""),
      description: String(a.function?.description || ""),
      tools: (a.tools || []).map(t => typeof t === "string" ? t : t?.url || JSON.stringify(t)).sort(),
    };
  }
  return {
    network: entry.name || networkName || null,
    front_man: entry.front_man || null,
    peer_policy: manifest?.peer_policy?.mode || null,
    allowed_peers: [...(manifest?.allowed_peers || [])].sort(),
    agents,
  };
}

// JSON with sorted keys, so the same content always hashes the same.
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
  return JSON.stringify(v);
}

export async function fingerprintOf(snap) {
  const bytes = new TextEncoder().encode(stable(snap));
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// What changed between a pinned snapshot and today's, one entry per change.
export function diffSnapshots(before, after) {
  const out = [];
  for (const k of ["front_man", "peer_policy"]) {
    if (before[k] !== after[k]) out.push({ type: "changed", agent: null, field: k, before: before[k], after: after[k] });
  }
  const peersAdded = after.allowed_peers.filter(p => !before.allowed_peers.includes(p));
  for (const p of peersAdded) out.push({ type: "added_peer", agent: null, field: "allowed_peers", before: null, after: p });
  const names = new Set([...Object.keys(before.agents), ...Object.keys(after.agents)]);
  for (const name of [...names].sort()) {
    const a = before.agents[name], b = after.agents[name];
    if (!a) { out.push({ type: "added_agent", agent: name, field: null, before: null, after: b.instructions }); continue; }
    if (!b) { out.push({ type: "removed_agent", agent: name, field: null, before: a.instructions, after: null }); continue; }
    for (const field of ["instructions", "description"]) {
      if (a[field] !== b[field]) out.push({ type: "changed", agent: name, field: field === "description" ? "function.description" : field, before: a[field], after: b[field], added: addedText(a[field], b[field]) });
    }
    for (const t of b.tools.filter(t => !a.tools.includes(t))) out.push({ type: "added_tool", agent: name, field: "tools", before: null, after: t });
    for (const t of a.tools.filter(t => !b.tools.includes(t))) out.push({ type: "removed_tool", agent: name, field: "tools", before: t, after: null });
  }
  return out;
}

// The new part of `after`: what's left once the shared beginning and end are removed.
export function addedText(before, after) {
  const a = String(before).split(/\s+/).filter(Boolean), b = String(after).split(/\s+/).filter(Boolean);
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return b.slice(i, b.length - j).join(" ");
}
