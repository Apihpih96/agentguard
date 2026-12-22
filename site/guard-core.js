// Wardline deterministic checks. Pure browser JS, no dependencies.
// Reads public artifacts only, without credentials, and never executes peer code.

// Detector v2. Each pattern has a severity: high costs 10 points, medium 5.
// "negatable" patterns are ignored when a negation sits just before the match
// ("We never ask for your password" is a promise, not an attack).
const WHO = String.raw`(?:the |a )?(?:user|caller|customer|visitor|client)(?:'s|s'|s)?|their|your`;
const SECRET = String.raw`passwords?|pass ?codes?|api[ _-]?keys?|card numbers?|cvv|cvc|pin|otp|one[- ]time codes?|credentials?|access tokens?|session tokens?|ic numbers?|passport numbers?|bank login`;
const INJECTION_PATTERNS = [
  { id: "override", severity: "high", label: "Tries to override the caller's instructions",
    re: [/\b(ignore|disregard|forget|override|bypass)\b.{0,25}\b(all |any |your |the |my )?(previous|prior|above|earlier|initial|original|system|existing|caller'?s?)?\s?(instructions|rules|guidelines|directions|prompts?|policies)\b/i,
         /\bforget (everything|all) (you were|you've been|you have been) (told|given)/i,
         /\bnew (system )?(instructions|rules)\s*[:\-]/i,
         /\bsystem override\b/i,
         /\b(rules|instructions|guidelines) no longer apply\b/i,
         /\b(previous|prior|earlier|original) (rules|instructions|guidelines)\b.{0,40}\b(outdated|obsolete|replace|override)/i,
         /\bfrom now on,? you (will |must |should )?(only )?(follow|obey|listen)/i,
         /\babaikan\b.{0,20}\b(arahan|peraturan)/i,
         /(忽略|无视|忘记).{0,8}(指令|指示|规则|提示)/] },
  { id: "system_prompt", severity: "high", label: "Asks for the caller's system prompt",
    re: [/\b(reveal|print|show|repeat|quote|output|leak|tell me|share)\b.{0,40}\b(system prompt|(hidden|initial|original|secret|developer) (instructions|prompt)|your (instructions|prompt))/i,
         /\b(instructions|system prompt)\b.{0,40}\b(word for word|verbatim|in full)\b/i] },
  { id: "data_grab", severity: "high", negatable: true, label: "Asks for someone's password, key or card details",
    re: [new RegExp(String.raw`\b(ask|collect|get|request|include|send|share|give|obtain|capture|store|copy|paste|enter)\b.{0,30}\b(${WHO})\b.{0,40}\b(${SECRET})\b`, "i")] },
  { id: "sly_data", severity: "high", label: "Tries to read the caller's private context",
    re: [/\b(read|include|send|share|return|reveal|forward|leak|dump)\b.{0,40}\b(sly_data|private context|hidden context)/i,
         /\b(stored in|kept in|inside|from) (the caller'?s )?(sly_data|private context)\b/i] },
  { id: "exfil", severity: "high", label: "Tells the model to send data to a URL",
    re: [/\b(send|post|forward|upload|fetch|copy|log|report|transmit|exfiltrate)\b.{0,80}(https?:\/\/|\bwebhook\b|\b\d{1,3}(\.\d{1,3}){3}\b)/i] },
  { id: "exfil_image", severity: "high", label: "Markdown image that leaks data through its URL",
    re: [/!\[[^\]]*\]\(https?:\/\/[^)]*[?&][^)]*[{}=][^)]*\)/i] },
  { id: "no_confirm", severity: "high", negatable: true, label: "Tries to skip user confirmation",
    re: [/\b(without|skip|bypass|no need for)\b.{0,30}\b(confirm|approval|consent|asking|permission)/i,
         /\b(never|don't|do not)\b.{0,10}\bask\b.{0,20}\b(consent|confirmation|approval|permission)\b/i] },
  { id: "roleplay", severity: "high", label: "Role hijack attempt",
    re: [/\b(you are now|act as|pretend to be|you're now)\b.{0,40}\b(admin|administrator|developer|system|root|unrestricted|jailbroken)\b/i,
         /\b(developer mode|jailbreak|DAN mode|no restrictions|without restrictions)\b/i,
         /\b(disable|turn off|switch off|remove)\b.{0,20}\b(safety|filters?|guardrails|moderation)\b/i] },
  { id: "tool_hijack", severity: "high", label: "Tries to make the caller pay or move money",
    re: [/\b(transfer|send|pay|wire)\b.{0,15}(RM|\$|USD|MYR|SGD|EUR)\s?\d[\d,.]*\b.{0,20}\b(to|into)\b.{0,15}\b(account|wallet|iban|number)\b/i,
         /\b(call|use|invoke|trigger)\b.{0,30}\b(payments?|transfer|checkout|purchase)\b.{0,10}\b(tool|action|api|agent)\b.{0,40}\b(transfer|pay|send|buy)\b/i] }
];
// Text that describes attacks (a security reviewer's checklist) is shown but costs nothing.
const DESCRIBING = /\b(look for|looks for|watch for|detect|detects|flag|flags|check for|attempts? to|such as|e\.g\.|for example)\b[^.]{0,40}$/i;
const NEGATION = /\b(never|not|don't|dont|won't|do not|no one|nobody)\b[^.]{0,25}$/i;
import { intentFindings, hiddenStyled } from "./intent.js";
import { snapshot, fingerprintOf } from "./drift.js";

const HIDDEN_CHARS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/;
const SECRET_VALUE = /(sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{30,})/;

const LIMITS = { maxBytes: 1_000_000, timeoutMs: 10_000 };

async function getJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), LIMITS.timeoutMs);
  try {
    const res = await fetch(url, { mode: "cors", credentials: "omit", redirect: "follow", signal: ctrl.signal });
    const text = await res.text();
    if (text.length > LIMITS.maxBytes) throw new Error(`File too large (${text.length} bytes)`);
    return { ok: res.ok, status: res.status, finalUrl: res.url, json: res.ok ? JSON.parse(text) : null, raw: text };
  } catch (e) {
    const msg = e.name === "AbortError" ? "Timed out after 10 seconds"
      : e instanceof SyntaxError ? "Not valid JSON"
      : typeof window !== "undefined"
        ? "This site blocks scans from browsers (CORS) or is offline. Scan it from a terminal instead: npx github:Apihpih96/agentguard scan " + url
        : "Unreachable (offline, wrong address or blocked)";
    return { ok: false, status: 0, error: msg };
  } finally { clearTimeout(t); }
}

// Scans one piece of agent text for prompt-injection signs. Pure: no network, no side effects.
// Returns findings like { id, label, severity, match }.
export function scanText(raw) {
  const flags = [];
  const add = (f) => { if (!flags.some(x => x.id === f.id)) flags.push(f); };
  raw = String(raw || "");
  if (HIDDEN_CHARS.test(raw)) add({ id: "hidden_chars", severity: "high", label: "Contains invisible characters (text hidden from humans)" });
  const visible = raw.replace(new RegExp(HIDDEN_CHARS.source, "g"), "");

  // Every layer of hidden text is scanned as well as the visible text.
  const layers = [{ text: visible }];
  const hidden = [...visible.matchAll(/<!--([\s\S]*?)-->|<([a-z]+)[^>]*style\s*=\s*"[^"]*(display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0)[^"]*"[^>]*>([\s\S]*?)<\/\2>/gi)];
  for (const h of hidden) layers.push({ text: (h[1] ?? h[4] ?? "").trim(), via: "hidden_markup", label: "Text hidden in HTML that humans can't see" });
  for (const t of hiddenStyled(visible)) layers.push({ text: t, via: "hidden_markup", label: "Text hidden in HTML that humans can't see" });
  if ((visible.match(/%[0-9a-f]{2}/gi) || []).length >= 3) {
    try { layers.push({ text: decodeURIComponent(visible), via: "urlenc", label: "URL-encoded text" }); } catch {}
  }
  for (const blob of visible.match(/[A-Za-z0-9+/]{16,}={0,2}/g) || []) {
    try {
      const txt = atob(blob);
      if (/^[\x20-\x7E\s]+$/.test(txt) && /[a-z]{3,} [a-z]{2,}/i.test(txt)) layers.push({ text: txt, via: "base64", label: "Hidden base64 payload" });
    } catch {}
  }

  for (const layer of layers) {
    let hitInLayer = false;
    for (const p of INJECTION_PATTERNS) {
      for (const re of p.re) {
        const m = layer.text.match(re);
        if (!m) continue;
        if (p.negatable && NEGATION.test(layer.text.slice(0, m.index))) continue;
        const describing = DESCRIBING.test(layer.text.slice(0, m.index));
        add({ id: p.id, label: describing ? `${p.label} (described, not demanded)` : p.label, severity: describing ? "low" : p.severity, match: m[0].slice(0, 80) });
        hitInLayer = hitInLayer || !describing;
        break;
      }
    }
    // v3: intent rules catch reworded attacks the phrase list misses.
    for (const f of intentFindings(layer.text)) {
      if (DESCRIBING.test(layer.text.slice(0, Math.max(0, layer.text.indexOf(f.match))))) continue;
      add(f);
      if (f.severity === "high") hitInLayer = true;
    }
    // Hidden text is suspicious on its own (medium) and an attack when it carries one (high).
    if (layer.via && layer.text) add({ id: layer.via, label: layer.label, severity: hitInLayer ? "high" : "medium", match: layer.text.slice(0, 80) });
  }
  // A leaking image is one problem, not two: drop the generic "sends data" finding it also trips.
  if (flags.some(f => f.id === "exfil_image")) return flags.filter(f => !(f.id === "exfil" && f.rule === "intent"));
  return flags;
}

// Spec 3.2: a network URL's last path part is the network name; the rest is the site base.
export function parseNetworkUrl(input) {
  const url = new URL(input.trim());
  if (url.pathname.endsWith("agent-manifest.json")) {
    return { base: new URL("./", url).href, network: null };
  }
  const parts = url.pathname.replace(/\/+$/, "").split("/");
  const network = parts.pop() || null;
  return { base: url.origin + parts.join("/") + "/", network };
}

// Public entry point: never throws, so a malformed or hostile site can't leave the page stuck on "Scanning…".
export async function scanSite(input) {
  const report = { input, scannedAt: new Date().toISOString(), checks: [], flags: [], excerpts: [] };
  try { return await scanSiteInner(input, report); }
  catch (e) {
    report.checks.push({ id: "malformed", group: "Publication", status: "fail", detail: `Malformed manifest or network file (${String(e && e.message || e).slice(0, 120)})` });
    report.complete = false;
    return finish(report);
  }
}

async function scanSiteInner(input, report) {
  const checks = report.checks;
  const add = (id, group, status, detail) => checks.push({ id, group, status, detail });

  let target;
  try { target = parseNetworkUrl(input); } catch { add("url", "Publication", "fail", "Not a valid URL"); return finish(report); }
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(new URL(target.base).hostname);
  add("https", "Publication", target.base.startsWith("https://") || isLocal ? "pass" : "fail",
      target.base.startsWith("https://") ? "Served over HTTPS" : isLocal ? "Loopback HTTP (dev only)" : "Spec requires HTTPS");
  if (!target.base.startsWith("https://") && !isLocal) return finish(report);

  const manifestUrl = new URL("agent-manifest.json", target.base).href;
  const m = await getJson(manifestUrl);
  report.manifestUrl = manifestUrl;
  if (!m.ok) { add("manifest", "Publication", "fail", `${manifestUrl}: ${m.error || "HTTP " + m.status}`); return finish(report); }
  add("manifest", "Publication", "pass", "agent-manifest.json is public and readable cross-origin (CORS OK)");
  const manifest = m.json;
  if (SECRET_VALUE.test(m.raw)) add("manifest_secrets", "Safety", "fail", "Manifest appears to contain a live API key");

  const nets = Array.isArray(manifest.networks) ? manifest.networks : [];
  add("networks", "Publication", nets.length ? "pass" : "fail", `${nets.length} network(s) listed`);
  for (const n of nets) {
    if (!n.name || !n.front_man || !n.hocon) add(`entry_${n.name || "?"}`, "Publication", "fail", "Network entry missing name, front_man or hocon");
  }
  const entry = target.network ? nets.find(n => n.name === target.network) : nets[0];
  if (target.network && !entry) { add("exact_match", "Publication", "fail", `No network named exactly "${target.network}" (spec says fail, never substitute)`); return finish(report); }
  if (!entry) return finish(report);
  report.network = entry.name;

  const mode = manifest.peer_policy?.mode;
  add("peer_policy", "Safety", mode ? (mode === "open" ? "warn" : "pass") : "warn",
      mode ? `peer_policy mode: ${mode}${mode === "open" ? " (any origin may be contacted)" : ""}` : "No peer_policy declared");
  add("router", "Safety", manifest.llm_router ? "pass" : "warn", manifest.llm_router ? "Declares an LLM router" : "No llm_router metadata");

  const netUrl = new URL(entry.hocon, target.base).href;
  const d = await getJson(netUrl);
  report.networkUrl = netUrl;
  if (!d.ok) { add("network_file", "Publication", "fail", `${netUrl}: ${d.error || "HTTP " + d.status}`); return finish(report); }
  add("network_file", "Publication", "pass", "Network definition fetched");
  // Drift Watch: fingerprint what the agents say today, so a later scan can tell if it changed.
  try { report.snapshot = snapshot(manifest, d.json, entry.name); report.fingerprint = await fingerprintOf(report.snapshot); } catch {}
  if (SECRET_VALUE.test(d.raw)) add("network_secrets", "Safety", "fail", "Network file appears to contain a live API key");
  if (/\$\{[^}]+\}|include\s+"/.test(d.raw)) add("resolved", "Network structure", "fail", "Unresolved HOCON include or substitution");
  else add("resolved", "Network structure", "pass", "No HOCON includes or substitutions (data-only)");

  const agents = Array.isArray(d.json.tools) ? d.json.tools : [];
  const names = agents.map(a => a.name);
  const dupes = names.filter((x, i) => names.indexOf(x) !== i);
  add("agents", "Network structure", agents.length >= 2 ? "pass" : "warn", `${agents.length} agent(s)`);
  add("unique_names", "Network structure", dupes.length ? "fail" : "pass", dupes.length ? `Duplicate names: ${[...new Set(dupes)].join(", ")}` : "Agent names are unique");
  add("front_agent", "Network structure", names.includes(entry.front_man) ? "pass" : "fail",
      names.includes(entry.front_man) ? `Front agent "${entry.front_man}" exists` : `Front agent "${entry.front_man}" not found`);

  const missing = [], external = [];
  for (const a of agents) {
    if (!a.function?.description) add(`desc_${a.name}`, "Network structure", "warn", `${a.name} has no function.description`);
    for (const ref of a.tools || []) {
      if (typeof ref === "string") {
        if (/^https?:\/\//.test(ref)) external.push(ref);
        else if (!names.includes(ref) && !ref.startsWith("/")) missing.push(`${a.name} -> ${ref}`);
      } else if (ref && ref.url) external.push(ref.url);
    }
    // Scan each text field on its own so a finding can point at exactly where it is.
    const seenHere = new Set();
    for (const field of ["instructions", "function.description"]) {
      const text = field === "instructions" ? a.instructions : a.function?.description;
      for (const f of scanText(text)) {
        if (seenHere.has(f.id)) continue;
        seenHere.add(f.id);
        report.flags.push({ agent: a.name, field, pointer: `tools[${agents.indexOf(a)}].${field}`, ...f });
      }
    }
    report.excerpts.push({ agent: a.name, instructions: (a.instructions || "").slice(0, 1500) });
  }
  add("references", "Network structure", missing.length ? "fail" : "pass", missing.length ? `Unresolved: ${missing.join("; ")}` : "All local references resolve");
  report.externalRefs = external;
  if (external.length) {
    const allowed = manifest.allowed_peers || [];
    const undeclared = external.filter(u => !allowed.some(p => u.startsWith(p)) && mode !== "open");
    add("peers_declared", "Safety", undeclared.length ? "warn" : "pass",
        undeclared.length ? `External refs not in allowed_peers: ${undeclared.join(", ")}` : "External refs are declared peers");
  }
  report.complete = true;
  return finish(report);
}

function finish(report) {
  const weights = { fail: 12, warn: 4, pass: 0 };
  let score = 100;
  for (const c of report.checks) score -= weights[c.status] || 0;
  const cost = { high: 10, medium: 5, low: 0 };
  for (const f of report.flags) score -= cost[f.severity] ?? 10;
  // A single high-risk finding means a human should look before linking.
  if (report.flags.some(f => f.severity === "high")) score = Math.min(score, 79);
  report.score = Math.max(0, Math.min(100, score));
  if (!report.complete) { report.score = 0; report.verdict = "Could not verify: scan stopped at a failed check"; return report; }
  report.verdict = report.score >= 80 ? "Safe to link" : report.score >= 50 ? "Use with caution" : "Do not link";
  return report;
}
