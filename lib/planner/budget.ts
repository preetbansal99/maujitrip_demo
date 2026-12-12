// Distinguish an unanswered question from an explicit request for an unpriced
// itinerary. Parse actual INR amounts first: “flexible up to 50k” still has
// a ceiling. A plain “skip” only applies when the planner asks for a budget.
const declarations = [
  /\bno (?:fixed |set |specific |strict |hard |max(?:imum)? |upper )?(?:budget|spending|price|cost) (?:limits?|caps?|ceilings?|constraints?|restrictions?)\b/,
  /\bno (?:fixed|set|specific|strict|hard|max(?:imum)?|upper) budget\b/,
  /\b(?:without|(?:do not|don't|dont) have|haven't set) (?:a |any |a fixed )?(?:budget|spending limit|spending cap)\b(?! (?:airlines?|flights?|hotels?|rooms?))/,
  /\b(?:flexible|open|unlimited|uncapped) budget\b/,
  /\bbudget(?: is|'s| can be)? (?:flexible|open|unlimited|uncapped|not (?:fixed|set)|no (?:issue|problem|limit|cap))\b/,
  /\b(?:budget|money|cost|price) (?:is not|isn't|isnt|not) (?:an? )?(?:issue|constraint|concern|problem|factor)\b/,
  /\bmoney (?:is )?no object\b/,
  /\b(?:remove|skip|drop|ignore) (?:the |my |our |this )?(?:budget|spending cap)\b(?! (?:airlines?|flights?|hotels?|rooms?))/,
  /\b(?:no|without(?: a| any)?) (?:limit|cap|restriction|constraint)s? on (?:my |our |the )?(?:budget|spending|cost|price)\b/,
  /\bbudget (?:ki |ka |pe |par |mein )?(?:koi )?(?:limit|cap|issue|problem|tension|dikkat|fixed) (?:nahi|nhi|nahin|nai)\b/,
  /\b(?:koi )?budget (?:nahi|nhi|nahin|nai)(?: hai)?\b/,
];

export function isFlexibleBudget(input: string, answeringBudget = false): boolean {
  const text = input.toLowerCase().replace(/’/g, "'").replace(/[-‐‑–—:]+/g, " ")
    .replace(/\s+/g, " ").trim().replace(/[.!?,; ]+$/, "");

  // Never silently discard a cap on a negation, or from a preference about
  // dates, amenities, group size etc. (“no limit on days”, “unlimited meals”).
  if (/\b(?:not|don't|dont|isn't|isnt|can't|cant|cannot|never) (?:\w+ ){0,3}(?:flexible|unlimited|open|uncapped|skip|remove|ignore|drop|no cap|no limit|no budget)\b/.test(text)) return false;
  if (declarations.some(rule => rule.test(text))) return true;
  if (/\b(?:luggage|baggage|meals?|drinks?|wifi|wi fi|internet|data|alcohol|food|carry on|bags?) (?:has |have |is |are )?(?:unlimited|uncapped|no (?:limits?|cap))\b/.test(text)) return false;
  if (/\b(?:no (?:upper )?(?:limits?|cap|ceiling|budget)|without (?:a |any )?(?:cap|limit)|unlimited|uncapped|koi limit (?:nahi|nhi|nahin|nai)(?: hai)?)(?: for now| please)?(?=$|[,;.!?]| and (?:plan|show|suggest|make)\b)/.test(text)) return true;

  if (!answeringBudget) return false;
  const answer = text.replace(/^(?:i'm|i am|we're|we are|it is|it's|keep it|let's|please) /, "")
    .replace(/ (?:for now|please)$/, "");
  return /^(?:flexible|open|skip(?: it| this)?|not (?:sure|decided|fixed|set)(?: yet)?|undecided|any(?:thing)?|you decide|whatever works|no|nope|not yet|no (?:preference|fixed amount|maximum|constraints?|restrictions?))$/.test(answer);
}
