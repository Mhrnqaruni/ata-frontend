// Overview's first answer, "Is anything wrong?" (design §3.19, C3): the latest problems listed first, at most 5, and the
// Needs attention tile's line, which reads "Nothing needs attention" when there are none.
// Area: owner

export const ATTENTION_TOP = 5;
export const ALL_CLEAR = 'Nothing needs attention';

// `latest` is the overview's latest_problems, `total` the range's problem count and `line` its words by kind.
export function attentionFirst(latest, total, line) {
  return { list: (latest || []).slice(0, ATTENTION_TOP), context: total > 0 && line ? line : ALL_CLEAR };
}
