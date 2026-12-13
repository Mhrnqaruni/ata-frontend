// Overview's first answer, "Is anything wrong?" (design §3.19, C3): the latest problems listed first, at most 5, the
// Needs attention tile's line ("Nothing needs attention" with none), and the emails waiting to leave (Phase 1.65).
// Area: owner

import { count, time } from '../format.js';

export const ATTENTION_TOP = 5;
export const ALL_CLEAR = 'Nothing needs attention';
// The tile's line while the emails row shows and the range has no problems, which the row would contradict (QD, §3.8).
export const NO_PROBLEMS = 'No problems';

// `latest` is the overview's latest_problems, `total` the range's problem count, `line` its words by kind and
// `emailsWaiting` whether the emails row shows. The tile still counts problems only.
export function attentionFirst(latest, total, line, emailsWaiting = false) {
  const context = total > 0 && line ? line : emailsWaiting ? NO_PROBLEMS : ALL_CLEAR;
  return { list: (latest || []).slice(0, ATTENTION_TOP), context };
}

// The card's first row while emails have waited over 2 minutes to leave (Phase 1.65, design §3.8, §5): the overview's
// `emails_waiting` ({count, oldest_at}) as { words, when }, or null without a count. Its time is the problem rows' own
// format, "since 11 Dec, 21:26" (QD). It has no chip and opens nothing.
export function emailsWaitingRow(waiting) {
  const n = waiting?.count;
  if (!Number.isInteger(n) || n < 1) return null;
  return {
    words: n === 1 ? '1 email waiting to send' : `${count(n)} emails waiting to send`,
    when: waiting.oldest_at ? `since ${time(waiting.oldest_at)}` : '',
  };
}
