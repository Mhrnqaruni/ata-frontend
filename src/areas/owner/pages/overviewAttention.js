// Overview's first answer, "Is anything wrong?" (design §3.19, C3): the latest problems listed first, at most 5, the
// Needs attention tile's line ("Nothing needs attention" with none), and the emails waiting to leave (Phase 1.65).
// Area: owner

import { count, time } from '../format.js';

export const ATTENTION_TOP = 5;
export const ALL_CLEAR = 'Nothing needs attention';
// The tile's line while the emails row shows and the range has no problems, which the row would contradict (QD, §3.8).
export const NO_PROBLEMS = 'No problems';
// Its line while the card's only system rows ask nothing of anybody (info), which "nothing" would contradict (1.70).
export const NOTHING_NOW = 'Nothing to do now';

// `latest` is the overview's latest_problems, `total` the range's problem count, `line` its words by kind and
// `emailsWaiting` whether the emails row shows. `system` is the number of open system problems (Phase 1.69, design.md
// §3.3): the tile adds them to its count and names them first, so it can't say nothing needs attention in an outage.
// Those that ask nothing of anybody (Phase 1.70, §3.9) aren't among them: `info` says whether one shows.
// The words join with a no-break space before the dot, so " · " never starts the tile's line (Phase 1.69).
export function attentionFirst(latest, total, line, emailsWaiting = false, system = 0, info = false) {
  const named = [systemWords(system), total > 0 && line ? line : null].filter(Boolean).join('\u00a0· ');
  const quiet = emailsWaiting ? NO_PROBLEMS : ALL_CLEAR;
  const context = named || (info ? NOTHING_NOW : quiet);
  return { list: (latest || []).slice(0, ATTENTION_TOP), context };
}

// "1 system problem", "2 system problems", the number kept with its word; nothing with none.
export const systemWords = (n) => (n > 0 ? `${count(n)}\u00a0system ${n === 1 ? 'problem' : 'problems'}` : null);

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
