/**
 * Client-side research intent detection.
 *
 * This mirrors `backend/app/pipelines/chat_engine.py` so the dashboard can
 * show the right loading state ("Thinking…" vs "Scouting Reddit, Quora & web
 * sources…") before the request is even sent. Keep both lists in sync.
 */

const RESEARCH_PATTERNS: readonly RegExp[] = [
  // --- English: research verbs ------------------------------------------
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
  // --- Sources and platforms --------------------------------------------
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
  // --- Trends and demand --------------------------------------------------
  /\btrending\b/i,
  /\bviral\b/i,
  /\buser\s+(?:needs?|pain|complaints?)\b/i,
  /\bwhat\s+(?:are\s+)?users?\s+(?:asking|want|need|complain(?:ing)?)/i,
  /\bpain\s+points?\b/i,
  // --- Tool discovery -----------------------------------------------------
  /\bfind\s+(?:me\s+)?(?:some\s+)?(?:new\s+|fresh\s+|niche\s+)?(?:tools?|ideas?|opportunit(?:y|ies))\b/i,
  /\bnew\s+tool\s+ideas?\b/i,
  /\btool\s+ideas?\b/i,
  /\bideas?\s+(?:to\s+build|for\s+the\s+site|for\s+toolpika)\b/i,
  /\bwhat\s+(?:should\s+we|can\s+we)\s+build\b/i,
  /\bsuggest(?:ions?)?\s+(?:for\s+)?(?:new\s+)?(?:tools?|ideas?)\b/i,
  /\bsearch\s+(?:for\s+)?(?:tools?|ideas?)\b/i,
  // --- Roman Urdu and casual phrasing -------------------------------------
  /\b(?:research|search|scout|talash|dhundh\w*|look)\s*(?:karo|kar\s*do|kardo|karein|karna|kare|kr)\b/i,
  /\bideas?\s+(?:do|dedo|de\s*do|dikhao|dikha\s*do|batao|bata\s*do)\b/i,
  /\b(?:batao|dikhao)\b[^.?!]{0,30}\bideas?\b/i,
  /\bnet\s+se\b/i,
  /\bonline\s+(?:dhundho|search|talash)\b/i,
  /\bgoogle\s+(?:it|karo|par)\b/i,
  /\b(?:ab|abhi|haan|ok|okay|chalo|phir|then)\b[^.?!]{0,60}\b(?:research|search|scout|talash|dhundh\w*|reddit|quora|twitter|forums?|ideas?|tools?)\b/i,
];

/** Whether the message asks for a web research run. */
export function isResearchRequest(message: string): boolean {
  const text = (message || "").trim();
  if (!text) return false;
  return RESEARCH_PATTERNS.some((pattern) => pattern.test(text));
}
