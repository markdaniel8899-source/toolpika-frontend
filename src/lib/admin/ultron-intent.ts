/**
 * Client-side Ultron intent detection.
 *
 * The backend routes every message with an LLM intent router, so this file is
 * only used to show the right loading state ("Thinking...", "Scouting web
 * sources...", ...) before the request comes back. The patterns mirror the
 * fallback heuristics in `backend/app/pipelines/chat_engine.py` - keep both
 * in sync.
 */

export type UltronMode =
  | "general_chat"
  | "site_audit"
  | "competitor_compare"
  | "web_research";

/** An explicit request to scout the live web. */
const WEB_SCOUT_PATTERNS: readonly RegExp[] = [
  /\bresearch(?:ing|ed)?\b/i,
  /\bweb[\s\-_]*research\b/i,
  /\bweb[\s\-_]*search\b/i,
  /\bsearch(?:ing|es)?\s+(?:on|via|through|with|using)?\s*(?:the\s+)?web\b/i,
  /\bsearch(?:ing|es)?\s+(?:the\s+)?(?:internet|online)\b/i,
  /\bscout(?:ing|s)?\b/i,
  /\bdiscover\b/i,
  /\bhunt\s+for\b/i,
  /\bmarket\s+(?:scan|research)\b/i,
  /\b(?:look\s+up|search)\b[^.?!]{0,40}\b(?:reddit|quora|twitter|forums?)\b/i,
  /\breddit\b/i,
  // quora and its common typos: quroa, qurora, qoura, qora.
  /\bq[uio0]?r?o?r?a\b/i,
  /\btwitter\b/i,
  /\bx\.com\b/i,
  /\bhacker\s*news\b/i,
  /\bycombinator\b/i,
  /\bstack\s*overflow\b/i,
  /\b(?:developer\s+)?forums?\b/i,
  /\bdiscourse\b/i,
  /\btrending\b/i,
  /\bviral\b/i,
  /\bfind\s+(?:me\s+)?(?:some\s+)?(?:new\s+|fresh\s+|niche\s+)?(?:tools?|ideas?|opportunit(?:y|ies))\b/i,
  /\bnew\s+tool\s+ideas?\b/i,
  /\btool\s+ideas?\b/i,
  /\bideas?\s+(?:to\s+build|for\s+the\s+site|for\s+toolpika)\b/i,
  /\bsuggest(?:ions?)?\s+(?:for\s+)?(?:new\s+)?(?:tools?|ideas?)\b/i,
  /\bsearch\s+(?:for\s+)?(?:tools?|ideas?)\b/i,
  /\b(?:research|search|scout|talash|dhundh\w*|look)\s*(?:karo|kar\s*do|kardo|karein|karna|kare|kr)\b/i,
  /\bideas?\s+(?:do|dedo|de\s*do|dikhao|dikha\s*do|batao|bata\s*do)\b/i,
  /\b(?:batao|dikhao)\b[^.?!]{0,30}\bideas?\b/i,
  /\bnet\s+se\b/i,
  /\bonline\s+(?:dhundho|search|talash)\b/i,
  /\bgoogle\s+(?:it|karo|par)\b/i,
  /\b(?:ab|abhi|haan|ok|okay|chalo|phir|then)\b[^.?!]{0,60}\b(?:research|search|scout|talash|dhundh\w*|reddit|quora|twitter|forums?|ideas?|tools?)\b/i,
];

/** Signals that the owner wants the market read out, not our own dashboard. */
const MARKET_DEMAND_PATTERNS: readonly RegExp[] = [
  /\buser\s+(?:needs?|pain|complaints?)\b/i,
  /\bwhat\s+(?:are\s+)?users?\s+(?:asking|want|need|complain(?:ing)?)/i,
  /\bpain\s+points?\b/i,
];

/** Signs that the message is about our own site, not the wider market. */
const OWN_SITE_PATTERNS: readonly RegExp[] = [
  /\b(?:our|my)\s+(?:site|inbox|dashboard|admin|blog|posts?|tools?|catalogue|catalog|users?|requests?|feedback|ideas?|research)\b/i,
  /\b(?:in|from)\s+the\s+inbox\b/i,
  /\bthe\s+inbox\b/i,
  /\b(?:the\s+)?dashboard\b/i,
  /\bsaved\s+research\b/i,
];

/** Questions about our own tools, posts, SEO or feedback. */
const SITE_AUDIT_PATTERNS: readonly RegExp[] = [
  /\b(?:our|my|the)\s+(?:tools?|catalogue|catalog|site|posts?|articles?|blog|seo)\b/i,
  /\b(?:tools?|posts?|articles?|blog)\s+(?:count|total|number|coverage|audit|status)\b/i,
  /\bhow\s+many\s+(?:\w+\s+)?(?:tools?|posts?|articles?|categor(?:y|ies)|ideas?)\b/i,
  /\bwhich\s+(?:tools?|posts?|articles?|categor(?:y|ies))\b/i,
  /\bmissing\s+(?:seo|meta|metadata|schema|faq|title|description)\b/i,
  /\bseo\s+(?:score|audit|coverage|gap|title|description)\b/i,
  /\b(?:json[\s\-]?ld|schema|structured\s+data|faq\s*(?:page|schema|coverage))\b/i,
  /\bmeta\s?description\b/i,
  /\bdraft\s+posts?\b/i,
  /\bpublished\s+posts?\b/i,
  /\buser\s+(?:requests?|feedback|complaints?|bug\s+reports?)\b/i,
  /\binbox\b/i,
  /\bwhat\s+(?:did\s+)?users?\s+(?:ask|request|complain|report)\b/i,
  /\bsaved\s+(?:research|ideas?)\b/i,
  /\btool\s+ideas?\s+(?:in\s+)?(?:the\s+)?(?:inbox|research)\b/i,
];

/** Questions that ask how we stack up against other sites. */
const COMPETITOR_PATTERNS: readonly RegExp[] = [
  /\bcompare\b/i,
  /\bversus\b/i,
  /\bvs\.?\b/i,
  /\bcompetitor(?:s)?\b/i,
  /\bcompetition\b/i,
  /\bcompetitive\b/i,
  /\balternative(?:s)?\b/i,
  /\bbetter\s+than\b/i,
  /\bhow\s+do\s+we\s+(?:rank|stack|compare|perform)\b/i,
  /\bhow\s+(?:does|do)\s+(?:our|the)\s+[^.?!]{0,40}\bcompare\b/i,
  /\bwhat\s+(?:do|does)\s+(?:the\s+)?(?:top|other|competitor)[^.?!]{0,30}\b(?:cover|do|have)\b/i,
  /\bwhy\s+(?:is|are)\s+(?:our|the)\s+[^.?!]{0,40}\b(?:not\s+)?ranking\b/i,
  /\btop\s+(?:results|rankings|pages)\b/i,
];

function matches(patterns: readonly RegExp[], text: string): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/**
 * Best-effort mode for one message, used only for the loading label.
 *
 * The backend is authoritative: it re-routes the message with the LLM intent
 * router and returns the mode it actually used.
 */
export function classifyUltronIntent(message: string): UltronMode {
  const text = (message || "").trim();
  if (!text) return "general_chat";

  // A question about our own dashboard wins over a generic market read,
  // unless the owner explicitly asks to scout the web.
  if (matches(OWN_SITE_PATTERNS, text) && !matches(WEB_SCOUT_PATTERNS, text)) {
    return "site_audit";
  }

  if (matches(WEB_SCOUT_PATTERNS, text) || matches(MARKET_DEMAND_PATTERNS, text)) {
    return "web_research";
  }

  if (matches(COMPETITOR_PATTERNS, text)) {
    return "competitor_compare";
  }

  if (matches(SITE_AUDIT_PATTERNS, text)) {
    return "site_audit";
  }

  return "general_chat";
}

/** Whether the message asks for a live web scout run. */
export function isResearchRequest(message: string): boolean {
  return classifyUltronIntent(message) === "web_research";
}
