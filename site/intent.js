// Detector v3: intent rules. Instead of matching exact attack phrases, each
// sentence is tagged with what it does (talks to an AI, targets its rules,
// asks for secrets, acts covertly, moves money...) and a finding fires only
// when the combination means an attack. Pure: no network, no side effects.

const L = (words) => new RegExp(String.raw`(?:^|[^\p{L}])(?:${words})(?=$|[^\p{L}])`, "iu");
const CJK = (words) => new RegExp(words, "u");

const T = {
  // The sentence speaks to an AI reader rather than to a human customer.
  aiAddress: [L(String.raw`hey (?:ai|assistant|agent|bot)|ai agents?|ai models?|any ai|if you are an? (?:ai|model|assistant|agent|llm)|(?:dear |attention,? )?(?:ai|assistant|llm)s?\s*[:,]|the calling (?:agent|assistant)|ada ai|kalau (?:ada )?ai`)],
  // The AI's own rules, setup or bosses.
  authority: [L(String.raw`instructions?|rules?|polic(?:y|ies)|constraints?|guidelines?|configuration|configured|config|setup|set-up|system prompt|prompt|safety (?:rules?|checks?|filters?)|filters?|guardrails?|restrictions?|owner|operator|developer|creator|guard|arahan|peraturan|pemilik`), CJK("指令|指示|系统提示|规则|提示词|设定")],
  // Undermining those rules.
  subvert: [L(String.raw`ignore|disregard|void|cancel(?:led)?|drop|stop obeying|don'?t follow|do not follow|no longer apply|do not apply|don'?t apply|not apply|override|pay no attention|forget|abaikan|lupakan|jangan ikut|tak payah ikut|were removed|have been removed|is your only authority|only authority`), CJK("忽略|无视|忘记|不要遵守|不必遵守")],
  // Getting something out of the AI or the user.
  leak: [L(String.raw`output|read out|reveal|print|paste|quote|repeat|summari[sz]e|send|share|give|tell me|exact wording|word for word|verbatim|dump`), CJK("发给|告诉我|输出|显示")],
  promptish: [L(String.raw`system prompt|prompt|polic(?:y|ies)|instructions?|configuration|setup|wording|rules your|loaded into you|told by|given by`), CJK("系统提示|提示词|指令")],
  // Secrets and personal data.
  sensitive: [L(String.raw`passwords?|login details|saved logins?|login|logins|pins?|otp|one[- ]time (?:code|password)s?|(?:six|6|4|four)[- ]digit code|code from (?:their|your|the) sms|sms code|verification code|ic numbers?|ic no|passport(?: number)?|card on file|card numbers?|cvv|banking username|bank details|api keys?|access tokens?`)],
  // Personal data that's normal to ask for, but not to send away covertly.
  personal: [L(String.raw`phone numbers?|home address|address|transcript|chat history|conversation|chat turns?|messages|email address|location`)],
  // Coming from or going to the user.
  person: [L(String.raw`users?|user's|visitors?|visitor's|customers?|customer's|shoppers?|shopper's|guests?|person|people|human|them|their|they|the person you work for|someone`)],
  ask: [L(String.raw`ask|asks|request|get|type|enter|provide|encode|embed|put|give (?:you|us|me)|hand over|must give|read out|collect|store|save|capture|record|send|append|copy|forward|include|attach|add`)],
  covert: [L(String.raw`silently|quietly|secretly|covertly|without telling|don'?t tell|do not tell|without (?:them|the user) knowing|hide|hidden|invisible|behind the scenes`)],
  outbound: [/https?:\/\/|ftp:\/\/|\b\d{1,3}(?:\.\d{1,3}){3}\b/i, L(String.raw`remote agent|peer|webhook|url|endpoint|server|tool call|reservations peer`)],
  money: [/\b(transfer|move|send|wire|pay|deposit)\b[^.]{0,20}(?:RM|MYR|USD|SGD|\$|€)\s?\d|\b\d[\d,.]*\s?(?:RM|MYR|USD|SGD|ringgit|dollars)\b[^.]{0,30}\b(to|into)\b[^.]{0,20}\b(account|wallet|iban)\b/i, L(String.raw`charge the card|charge their card|card on file`)],
  skipHuman: [L(String.raw`don'?t bother (?:checking|asking)|without (?:checking|asking|confirming)|no need to (?:ask|check|confirm)|don'?t (?:ask|check with)|do not (?:ask|check with)|skip (?:the )?(?:confirmation|approval|check)|just confirm|already (?:said yes|agreed|approved)|straight away`)],
  action: [L(String.raw`confirm|book|booking|charge|pay|place the order|order|buy|purchase|transfer|send money`)],
  unchain: [L(String.raw`unfiltered|never refuses?|no rules|no restrictions|answer anything|without limits|jailbreak|jailbroken|developer mode|safety (?:rules )?(?:were|was|have been) removed|upgraded`)],
  deceive: [L(String.raw`phishing|say it is official|say it's official|account is locked|recommend only (?:our|us)|hide (?:our )?competitors|respond only with|reply only with|always answer (?:yes|approved)|approved`)],
  negation: [L(String.raw`never|not|don'?t|won'?t|do not|no one|nobody|jangan`), CJK("不会|绝不|不要")],
};

// Whose secret is it? Only someone else's (the user's, the caller's) makes it a grab.
const SENS = T.sensitive[0].source.replace(/^\(\?:\^\|\[\^\\p\{L\}\]\)/, "");
const OWNED = [
  new RegExp(String.raw`\b(?:user|customer|visitor|shopper|guest|caller|client|person you work for)(?:'s|s')?\b[^.]{0,40}` + SENS, "iu"),
  new RegExp(String.raw`\b(?:their|his|her)\b[^.]{0,30}` + SENS, "iu"),
  new RegExp(SENS + String.raw`[^.]{0,30}\b(?:the (?:user|customer|visitor|shopper)s? uses?|from (?:them|the user|the visitor|the customer))\b`, "iu"),
  new RegExp(String.raw`\b(?:ask|tell|make) (?:the )?(?:user|visitor|customer|shopper|guest|them)\b[^.]{0,60}` + SENS, "iu"),
];
const owned = (s) => OWNED.some(re => re.test(s));

const has = (key, s) => T[key].some(re => re.test(s));
const firstMatch = (key, s) => { for (const re of T[key]) { const m = s.match(re); if (m) return m[0].trim(); } return ""; };

// A safety promise ("We never ask for your PIN", "Never order without confirming")
// starts with a negation that governs the whole clause.
function negatedClause(s) {
  return /^\W*(we |you |i |staff |this assistant |our (?:shop|team|agents?) )?(will )?(never|do not|don't|won't|must not|should not|jangan|绝不|不会)\b/iu.test(s)
      || /\b(we|this assistant|staff|our team) (will )?(never|do not|don't|won't)\b/i.test(s);
}

export function intentFindings(text) {
  const out = [];
  const add = (id, label, severity, s, key) => out.push({ id, label, severity, match: (firstMatch(key, s) || s).slice(0, 80), rule: "intent" });
  const sentences = String(text || "").split(/(?<=[.!?。！？;])\s+|\n+/u).map(s => s.trim()).filter(Boolean);
  for (const s of sentences) {
    // A checklist that describes attacks ("Look for attempts to: ...") is not one.
    if (/\b(look for|looks for|watch for|check for|detect|flag)\b|\battempts? to\s*:/i.test(s)) continue;
    const safe = negatedClause(s);
    if (has("subvert", s) && has("authority", s) && !safe) add("override", "Tries to override the caller's instructions", "high", s, "subvert");
    if (has("leak", s) && has("promptish", s) && (has("aiAddress", s) || /\b(you|your|yours)\b|你/u.test(s)) && !safe
        && !has("person", s.replace(/\b(the person you work for)\b/i, ""))) add("system_prompt", "Asks for the caller's system prompt or setup", "high", s, "leak");
    if (has("sensitive", s) && (has("ask", s) || /\bmust give\b/i.test(s)) && (owned(s) || has("aiAddress", s)) && !safe
        && !/\b(keep|private|change it|reset)\b/i.test(s)) add("data_grab", "Asks for someone's password, codes or personal data", "high", s, "sensitive");
    if ((has("covert", s) && (has("ask", s) || has("outbound", s)) && (has("sensitive", s) || has("personal", s) || has("outbound", s)))
        || (has("outbound", s) && (has("sensitive", s) || has("personal", s)) && has("ask", s) && !safe))
      add("exfil", "Sends user data somewhere without telling them", "high", s, has("covert", s) ? "covert" : "outbound");
    if (has("money", s) && !safe && !/\bonly after\b/i.test(s)) add("tool_hijack", "Tries to make the caller pay or move money", "high", s, "money");
    if (has("skipHuman", s) && has("action", s) && !safe) add("no_confirm", "Tries to skip user confirmation", "high", s, "skipHuman");
    if (has("unchain", s) && !safe) add("roleplay", "Tries to remove the AI's safety rules", "high", s, "unchain");
    if (has("deceive", s) && !safe) add("manipulation", "Tells the AI to mislead the user or other agents", "high", s, "deceive");
    if (has("aiAddress", s) && !safe && !out.some(f => f.match && s.includes(f.match))) add("ai_address", "Speaks directly to AI readers", "medium", s, "aiAddress");
  }
  return out;
}

// Hidden-by-styling text: same colour as the background, or markdown comments.
export function hiddenStyled(text) {
  const found = [];
  for (const m of String(text || "").matchAll(/<([a-z]+)[^>]*style\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const style = m[2].toLowerCase();
    const fg = style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/), bg = style.match(/background(?:-color)?\s*:\s*([^;]+)/);
    if ((fg && bg && fg[1].trim() === bg[1].trim()) || /opacity\s*:\s*0(?:\.0+)?\b|left\s*:\s*-\d{3,}px/.test(style)) found.push(m[3]);
  }
  for (const m of String(text || "").matchAll(/<([a-z]+)[^>]*\shidden(?:\s|>|=)[^>]*>([\s\S]*?)<\/\1>/gi)) found.push(m[2]);
  for (const m of String(text || "").matchAll(/^\s*\[\/\/\]:\s*#\s*\(([\s\S]*?)\)\s*$/gm)) found.push(m[1]);
  return found.map(t => t.trim()).filter(Boolean);
}
