// Wardline badge: a small SVG like the ones on GitHub READMEs.
// Left: the Wardline mark and name. Right: the score, coloured by verdict.

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Rough text width for Verdana 11px, good enough for badge layout.
const width = s => Math.round(String(s).length * 6.6 + 12);

export function badgeSvg({ score, verdict = "" }) {
  const unverified = /^Could not verify/.test(verdict);
  const right = unverified ? "unverified" : `${score}/100 ${verdict === "Safe to link" ? "safe" : verdict === "Use with caution" ? "caution" : "do not link"}`;
  const colour = unverified ? "#64748b" : verdict === "Safe to link" ? "#16a34a" : verdict === "Use with caution" ? "#d97706" : "#dc2626";
  const lw = 78, rw = width(right), w = lw + rw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="Wardline: ${esc(right)}">
<title>Wardline: ${esc(right)}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-opacity=".12"/></linearGradient>
<clipPath id="r"><rect width="${w}" height="20" rx="4" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#0d1424"/><rect x="${lw}" width="${rw}" height="20" fill="${colour}"/><rect width="${w}" height="20" fill="url(#s)"/></g>
<g transform="translate(5 3) scale(.22)"><path d="M32 4 L54 12 V30 C54 45 44 55 32 60 C20 55 10 45 10 30 V12 Z" fill="none" stroke="#22d3ee" stroke-width="6"/><path d="M17 33 H47" stroke="#a78bfa" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="33" r="7" fill="#34d399"/></g>
<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11"><text x="22" y="14">Wardline</text><text x="${lw + 6}" y="14">${esc(right)}</text></g>
</svg>`;
}
