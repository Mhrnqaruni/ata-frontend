// Which AI did a task, and why the fallback stepped in, in design.md §3.7, §3.8 and §5.6's words (Phase 1.70): the line
// under a task's job, the sentence and the calls' line on its page, and the words of every reason the server can send.
// Area: owner

import { count, model } from '../format.js';

// Why an AI's answer wasn't used, by the server's own word (ai_failure.py): what the AI did, and its call's chip. A
// `lasting` reason isn't about single calls, so a sentence doesn't count it: nobody "was switched off 3 times".
export const FAILURES = {
  busy: { did: 'was too busy', chip: 'AI busy' },
  full: { did: 'had no free place', chip: 'No free place' },
  unreachable: { did: "wasn't answering", chip: 'No answer' },
  too_slow: { did: 'took too long', chip: 'Timed out' },
  credit: { did: 'had no credit left in its account', chip: 'No credit', lasting: true }, // "credits" are the teachers'
  limit: { did: "refused MST's calls", chip: 'Refused' },
  key: { did: "refused MST's key", chip: 'Refused' },
  signed_out: { did: "wasn't signed in", chip: 'Not signed in', lasting: true },
  declined: { did: "wouldn't answer", chip: 'Declined' },
  cut_off: { did: 'stopped before the end', chip: 'Cut short' },
  unusable: { did: 'gave no usable answer', chip: 'Not usable' },
  cannot_take: { did: "couldn't take the request", chip: 'Refused' },
  too_big: { did: "can't take so much at once", lasting: true }, // MST knows it, and sends nothing: "Not sent"
  gone: { did: 'has ended', chip: 'Model ended', lasting: true },
  resting: { did: "wasn't answering" }, // it was in trouble a moment ago, so it wasn't asked: no call, no chip
  switched_off: { did: 'was switched off', lasting: true },
};
const did = (reason) => FAILURES[reason]?.did || 'failed';

const times = (n) => `${count(n)} ${n === 1 ? 'time' : 'times'}`;
const answered = (call) => call.outcome === 'response' && !call.failure;
const modelsOf = (calls) => [...new Set(calls.map((call) => call.model).filter(Boolean))];
const listed = (models) => new Intl.ListFormat('en-GB').format(models.map(model));
const otherAi = (calls) => (calls[0]?.model?.startsWith('claude') ? 'Gemini' : 'Claude');

// The line under a task's job, in parts: "Claude Sonnet 5.6," and "fallback used 2 times". When the fallback did all of it,
// only its name: the page adds the tag "Fallback". Empty when no model is known (some older records).
export function whoLine({ model: name, fallback_used: used, by_fallback: all }) {
  if (!name) return [];
  return used && !all ? [`${model(name)},`, `fallback used ${times(used)}`] : [model(name)];
}

// The most frequent reason for the fallback's work, and whether there were others. After a few failures MST stops asking for
// a while, so most parts of a big task only say `resting`: that never hides the reason, and it can't be counted in times.
function mostly(calls) {
  const known = calls.filter((call) => call.fallback_reason !== 'resting');
  const found = new Map();
  (known.length ? known : calls).forEach(({ fallback_reason: why }) => found.set(why, (found.get(why) || 0) + 1));
  const [reason] = [...found].sort((a, b) => b[1] - a[1])[0];
  return {
    why: found.size > 1 ? `${did(reason)} or failed` : did(reason),
    lasting: FAILURES[reason]?.lasting || known.length < calls.length,
  };
}

// "What happened"'s last sentence, from the task's own calls: [plain words, the fallback's part in bold]. Empty while it
// runs, and when it failed without a fallback: the problem above it says why.
export function whoDidIt({ outcome, timeline }) {
  const fallback = timeline.filter((call) => call.role === 'fallback');
  const main = modelsOf(timeline.filter((call) => call.role === 'main'));
  // An AI that wasn't even asked, or was asked as several models, goes by its own name.
  const asked = main.length === 1 ? model(main[0]) : otherAi(fallback);
  if (outcome === 'running') return [];
  if (outcome === 'failed') {
    const last = fallback.filter((call) => call.failure).at(-1);
    if (!last) return [];
    const { why } = mostly(last.fallback_reason === 'resting' ? fallback : [last]);
    return [`Neither AI could do it: ${asked} ${why}, and ${model(last.model)} ${did(last.failure)}.`];
  }
  const own = timeline.filter((call) => call.role !== 'fallback' && answered(call));
  const workers = modelsOf(own);
  const helped = fallback.filter(answered);
  if (!helped.length) return workers.length ? [`${listed(workers)} did the work.`] : [];
  const { why, lasting } = mostly(helped);
  const helper = listed(modelsOf(helped));
  if (!workers.length) return [`${asked} ${why}, so `, `${helper} did the work as the fallback`];
  const it = main.length === 1 && workers.length === 1 && workers[0] === main[0] ? 'It' : asked;
  const n = helped.length;
  const those = n === 1 ? 'that part' : 'those parts';
  const parts = lasting ? `${count(n)} ${n === 1 ? 'part' : 'parts'}` : those;
  const work = n < own.length ? 'the work' : 'part of the work'; // the fallback did half of it, or more
  return [
    `${listed(workers)} did ${work}. ${it} ${why}${lasting ? '' : ` ${times(n)}`}, so `,
    `${helper} did ${parts} as the fallback`,
  ];
}

// The AI calls tile's line: "2 busy, done by the fallback", "1 busy, re-sent" when the same AI did it after all, or how
// many calls gave nothing that could be used.
export function callsLine({ outcome, timeline }) {
  const helped = timeline.filter((call) => call.role === 'fallback' && answered(call));
  if (helped.length) {
    const busy = helped.every((call) => call.fallback_reason === 'busy');
    return `${count(helped.length)}${busy ? ' busy,' : ''} done by the fallback`;
  }
  const busy = timeline.filter((call) => call.failure === 'busy' || call.http_status === 429).length;
  if (outcome === 'recovered' && busy) return `${count(busy)} busy, re-sent`;
  const failed = timeline.filter((call) => !answered(call)).length;
  return failed ? `${count(failed)} without a usable answer` : 'All answered';
}
